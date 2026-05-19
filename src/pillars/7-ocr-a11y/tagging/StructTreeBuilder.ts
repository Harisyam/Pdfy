import { PDFDocument, PDFName, PDFDict, PDFString, PDFNumber, PDFArray, PDFRef } from 'pdf-lib';
import type { PdfDocument } from '@/core/pdf/PdfDocument';
import { pdfjs } from '@/core/pdf/pdfjsSetup';

export interface TaggedNode {
  type: 'Document' | 'Sect' | 'P' | 'H1' | 'H2' | 'H3' | 'H4' | 'Figure' | 'Table' | 'TR' | 'TH' | 'TD' | 'L' | 'LI';
  pageIndex?: number;
  altText?: string;
  children?: TaggedNode[];
  text?: string;
}

/**
 * Best-effort auto-tagger.
 * Scans every page's text content, clusters runs by relative font size to infer headings vs body,
 * builds a /StructTreeRoot tree, marks the doc as Tagged, and writes /Lang.
 */
export async function autoTagDocument(doc: PdfDocument, srcBytes: Uint8Array | ArrayBuffer): Promise<Blob> {
  const out = await PDFDocument.load(srcBytes, { ignoreEncryption: true });

  // Probe font sizes across the document to find a body baseline
  const allSizes: number[] = [];
  for (let i = 0; i < doc.pageCount; i++) {
    const page = await doc.getPage(i);
    const v = page.getViewport({ scale: 1 });
    const c = await page.getTextContent();
    for (const it of c.items as any[]) {
      const tx = pdfjs.Util.transform(v.transform, it.transform);
      allSizes.push(Math.hypot(tx[2], tx[3]));
    }
  }
  allSizes.sort((a, b) => a - b);
  const bodySize = allSizes[Math.floor(allSizes.length / 2)] ?? 12;
  const h1Threshold = bodySize * 1.8;
  const h2Threshold = bodySize * 1.4;
  const h3Threshold = bodySize * 1.15;

  // Walk pages and emit a flat structure of P / Hn entries
  const ctx = out.context;
  const structRoot = PDFDict.fromMapWithContext(
    new Map<PDFName, any>([
      [PDFName.of('Type'), PDFName.of('StructTreeRoot')],
    ]),
    ctx
  );
  const structRootRef = ctx.register(structRoot);
  const documentEl = PDFDict.fromMapWithContext(
    new Map<PDFName, any>([
      [PDFName.of('Type'), PDFName.of('StructElem')],
      [PDFName.of('S'), PDFName.of('Document')],
      [PDFName.of('P'), structRootRef],
    ]),
    ctx
  );
  const docElRef = ctx.register(documentEl);
  structRoot.set(PDFName.of('K'), docElRef);

  const docChildren: PDFRef[] = [];

  for (let i = 0; i < doc.pageCount; i++) {
    const page = await doc.getPage(i);
    const v = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    for (const it of tc.items as any[]) {
      const tx = pdfjs.Util.transform(v.transform, it.transform);
      const sz = Math.hypot(tx[2], tx[3]);
      const tag = sz >= h1Threshold ? 'H1' : sz >= h2Threshold ? 'H2' : sz >= h3Threshold ? 'H3' : 'P';
      const el = PDFDict.fromMapWithContext(
        new Map<PDFName, any>([
          [PDFName.of('Type'), PDFName.of('StructElem')],
          [PDFName.of('S'), PDFName.of(tag)],
          [PDFName.of('P'), docElRef],
          [PDFName.of('Pg'), out.getPages()[i]!.ref],
          [PDFName.of('Alt'), PDFString.of(it.str.slice(0, 200))],
        ]),
        ctx
      );
      docChildren.push(ctx.register(el));
    }
  }
  documentEl.set(PDFName.of('K'), ctx.obj(docChildren));

  // Wire into catalog
  out.catalog.set(PDFName.of('StructTreeRoot'), structRootRef);
  out.catalog.set(
    PDFName.of('MarkInfo'),
    PDFDict.fromMapWithContext(new Map<PDFName, any>([[PDFName.of('Marked'), out.context.obj(true)]]), ctx)
  );
  if (!out.catalog.lookup(PDFName.of('Lang'))) {
    out.catalog.set(PDFName.of('Lang'), PDFString.of('en-US'));
  }

  // XMP: declare PDF/UA-1
  const xmp = `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:pdfuaid="http://www.aiim.org/pdfua/ns/id/">
      <pdfuaid:part>1</pdfuaid:part>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
  const xmpStream = ctx.flateStream(xmp, { Type: PDFName.of('Metadata'), Subtype: PDFName.of('XML') });
  out.catalog.set(PDFName.of('Metadata'), ctx.register(xmpStream));

  const bytes = await out.save({ useObjectStreams: false });
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}

export interface ValidationIssue {
  rule: string;
  page?: number;
  message: string;
  severity: 'error' | 'warn';
}

/** Minimal PDF/UA-1 (ISO 14289-1) static checks. */
export function validatePdfUa(taggedTree: TaggedNode): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const walk = (n: TaggedNode) => {
    if (n.type === 'Figure' && !n.altText) {
      issues.push({ rule: '7.3 / 14.8.4.18', message: 'Figure without alt-text', severity: 'error' });
    }
    if (n.type === 'Table' && (!n.children || !n.children.some((c) => c.type === 'TR'))) {
      issues.push({ rule: '7.5 / 14.8.4.18', message: 'Table with no rows', severity: 'error' });
    }
    for (const c of n.children ?? []) walk(c);
  };
  walk(taggedTree);
  return issues;
}
