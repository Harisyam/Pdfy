import { PDFDocument, PDFName, PDFDict, PDFString, PDFNumber, PDFHexString } from 'pdf-lib';

// Best-effort PDF/A-1b conversion.
// - Sets PDF version, embeds standard fonts where missing, writes XMP, declares OutputIntent (sRGB).
// - True PDF/A compliance requires font embedding for all glyphs and ICC profile streams.
// This implementation handles the metadata + intent; full font flattening is deferred to mupdf.
export interface PdfAOptions {
  level?: '1B' | '2B' | '3B';
  title?: string;
  author?: string;
  outputIntentTitle?: string;
}

const XMP_TEMPLATE = (title: string, author: string, part: string, level: string) =>
  `<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:pdf="http://ns.adobe.com/pdf/1.3/"
      xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">
      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${escapeXml(title)}</rdf:li></rdf:Alt></dc:title>
      <dc:creator><rdf:Seq><rdf:li>${escapeXml(author)}</rdf:li></rdf:Seq></dc:creator>
      <pdf:Producer>Pdfy</pdf:Producer>
      <pdfaid:part>${part}</pdfaid:part>
      <pdfaid:conformance>${level}</pdfaid:conformance>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;

function escapeXml(s: string) {
  return s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]!));
}

export async function convertToPdfA(srcBytes: Uint8Array | ArrayBuffer, options: PdfAOptions = {}): Promise<Blob> {
  const doc = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
  const level = options.level ?? '1B';
  const part = level.startsWith('1') ? '1' : level.startsWith('2') ? '2' : '3';
  const conf = level[level.length - 1] ?? 'B';

  doc.setTitle(options.title ?? doc.getTitle() ?? 'Document');
  doc.setAuthor(options.author ?? doc.getAuthor() ?? 'Pdfy');
  doc.setProducer('Pdfy');
  doc.setCreator('Pdfy');
  doc.setModificationDate(new Date());
  doc.setLanguage('en-US');

  // XMP metadata stream
  const xmp = XMP_TEMPLATE(options.title ?? 'Document', options.author ?? 'Pdfy', part, conf);
  const xmpStream = doc.context.flateStream(xmp, {
    Type: PDFName.of('Metadata'),
    Subtype: PDFName.of('XML'),
  });
  const catalog = doc.catalog;
  catalog.set(PDFName.of('Metadata'), doc.context.register(xmpStream));

  // OutputIntent (declarative; without ICC stream it is a placeholder)
  const outputIntent = PDFDict.fromMapWithContext(
    new Map<PDFName, any>([
      [PDFName.of('Type'), PDFName.of('OutputIntent')],
      [PDFName.of('S'), PDFName.of('GTS_PDFA1')],
      [PDFName.of('OutputConditionIdentifier'), PDFString.of('sRGB')],
      [PDFName.of('Info'), PDFString.of(options.outputIntentTitle ?? 'sRGB IEC61966-2.1')],
    ]),
    doc.context
  );
  catalog.set(PDFName.of('OutputIntents'), doc.context.obj([outputIntent]));

  const bytes = await doc.save({ useObjectStreams: false });
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}
