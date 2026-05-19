import { PDFDocument, PDFName, PDFRef, PDFRawStream, PDFArray, PDFDict, decodePDFRawStream, PDFContentStream } from 'pdf-lib';

/**
 * Best-effort replacement of literal text in a page's content stream — INCLUDING
 * recursing into Form XObjects referenced by `/Name Do` operators (very common
 * in resume-style PDFs where the whole layout is wrapped in a Form XObject).
 *
 * Looks for `(originalText) Tj/'/"/TJ` patterns and substitutes the new text.
 */
export interface TextEdit {
  id?: string;
  pageIndex: number;
  original: string;
  replacement: string;
}

export interface ApplyResult {
  successfulIds: Set<string>;
  missed: TextEdit[];
  replaced: number;
}

function escapePdfString(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getStreamBytes(stream: any): Uint8Array | null {
  try {
    if (stream instanceof PDFRawStream) return decodePDFRawStream(stream).decode();
    if (stream instanceof PDFContentStream) return stream.getContents();
  } catch {
    /* ignore */
  }
  return null;
}

function replaceStreamBytes(doc: PDFDocument, ref: PDFRef, newBytes: Uint8Array) {
  const ctx = doc.context;
  const newStream = ctx.stream(newBytes);
  ctx.assign(ref, newStream);
}

interface Context {
  doc: PDFDocument;
  visited: Set<PDFRef>;
  edits: TextEdit[];
  successfulIds: Set<string>;
  replaced: number;
}

function tryReplaceInBytes(bytes: Uint8Array, edits: TextEdit[], successfulIds: Set<string>): { text: string; changed: boolean; replaced: number } {
  let text = new TextDecoder('latin1').decode(bytes);
  let changed = false;
  let replaced = 0;
  for (const edit of edits) {
    const escapedOrig = escapePdfString(edit.original);
    const escapedNew = escapePdfString(edit.replacement);
    const tj = new RegExp(`\\(${escapeRegExp(escapedOrig)}\\)\\s*(Tj|TJ|'|")`, 'g');
    const before = text;
    text = text.replace(tj, `(${escapedNew}) $1`);
    if (text !== before) {
      changed = true;
      replaced++;
      if (edit.id) successfulIds.add(edit.id);
    }
  }
  return { text, changed, replaced };
}

function walkStream(ctx: Context, ref: PDFRef): void {
  if (ctx.visited.has(ref)) return;
  ctx.visited.add(ref);
  const stream = ctx.doc.context.lookup(ref);
  if (!stream) return;
  const bytes = getStreamBytes(stream);
  if (!bytes) return;
  const { text, changed, replaced } = tryReplaceInBytes(bytes, ctx.edits, ctx.successfulIds);
  if (changed) {
    replaceStreamBytes(ctx.doc, ref, new TextEncoder().encode(text));
    ctx.replaced += replaced;
  }
  // Walk into nested Form XObjects via Resources/XObject
  try {
    const dict = (stream as any).dict as PDFDict | undefined;
    const resources = dict?.lookup(PDFName.of('Resources')) as PDFDict | undefined;
    if (resources instanceof PDFDict) {
      const xobj = resources.lookup(PDFName.of('XObject')) as PDFDict | undefined;
      if (xobj instanceof PDFDict) {
        for (const [, v] of xobj.entries()) {
          if (v instanceof PDFRef) {
            const target = ctx.doc.context.lookup(v);
            if (target && (target as any).dict) {
              const subtype = (target as any).dict.lookup(PDFName.of('Subtype'));
              if (subtype && subtype.toString() === '/Form') walkStream(ctx, v);
            }
          }
        }
      }
    }
  } catch {
    /* skip if shape is unexpected */
  }
}

export async function applyTextEdits(doc: PDFDocument, edits: TextEdit[]): Promise<ApplyResult> {
  const pages = doc.getPages();
  const successfulIds = new Set<string>();
  const byPage = new Map<number, TextEdit[]>();
  for (const e of edits) {
    if (!byPage.has(e.pageIndex)) byPage.set(e.pageIndex, []);
    byPage.get(e.pageIndex)!.push(e);
  }
  let totalReplaced = 0;
  for (const [pageIdx, pageEdits] of byPage) {
    const page = pages[pageIdx];
    if (!page) continue;
    const ctx: Context = { doc, visited: new Set(), edits: pageEdits, successfulIds, replaced: 0 };
    // First walk the page's Contents
    const contentsEntry = page.node.lookup(PDFName.of('Contents'));
    const refs: PDFRef[] = [];
    if (contentsEntry instanceof PDFArray) {
      for (let i = 0; i < contentsEntry.size(); i++) {
        const r = contentsEntry.get(i);
        if (r instanceof PDFRef) refs.push(r);
      }
    } else {
      const r = page.node.get(PDFName.of('Contents'));
      if (r instanceof PDFRef) refs.push(r);
    }
    for (const ref of refs) walkStream(ctx, ref);
    // Then also walk the page's Resources/XObject directly (some PDFs have content via XObject Do)
    try {
      const pageResources = page.node.lookup(PDFName.of('Resources')) as PDFDict | undefined;
      const xobj = pageResources?.lookup(PDFName.of('XObject')) as PDFDict | undefined;
      if (xobj instanceof PDFDict) {
        for (const [, v] of xobj.entries()) {
          if (v instanceof PDFRef) {
            const target = doc.context.lookup(v);
            if (target && (target as any).dict) {
              const subtype = (target as any).dict.lookup(PDFName.of('Subtype'));
              if (subtype && subtype.toString() === '/Form') walkStream(ctx, v);
            }
          }
        }
      }
    } catch {
      /* skip */
    }
    totalReplaced += ctx.replaced;
  }
  const missed = edits.filter((e) => !e.id || !successfulIds.has(e.id));
  return { replaced: totalReplaced, missed, successfulIds };
}
