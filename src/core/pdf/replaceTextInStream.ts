import { PDFDocument, PDFName, PDFRef, PDFRawStream, PDFArray, decodePDFRawStream, PDFContentStream } from 'pdf-lib';

/**
 * Best-effort replacement of literal text in a page's content stream.
 *
 * Looks for `(originalText) Tj` and `(originalText) '` patterns in the decoded
 * stream bytes and substitutes them with the new text. The new text is PDF-
 * escaped (parens / backslashes). Note: this assumes the page's font has
 * glyphs for the new characters via the font's encoding — works for most
 * standard fonts and Identity-H CIDs whose subset includes ASCII; may fail
 * for subsetted custom fonts that lack the new characters.
 *
 * Returns true if at least one replacement happened.
 */
export interface TextEdit {
  pageIndex: number;
  original: string;
  replacement: string;
}

function escapePdfString(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export async function applyTextEdits(doc: PDFDocument, edits: TextEdit[]): Promise<{ replaced: number; missed: TextEdit[] }> {
  const pages = doc.getPages();
  const missed: TextEdit[] = [];
  let replaced = 0;
  const byPage = new Map<number, TextEdit[]>();
  for (const e of edits) {
    if (!byPage.has(e.pageIndex)) byPage.set(e.pageIndex, []);
    byPage.get(e.pageIndex)!.push(e);
  }
  for (const [pageIdx, pageEdits] of byPage) {
    const page = pages[pageIdx];
    if (!page) {
      missed.push(...pageEdits);
      continue;
    }
    // Get content stream(s)
    const contentsEntry = page.node.lookup(PDFName.of('Contents'));
    const streamRefs: PDFRef[] = [];
    if (contentsEntry instanceof PDFArray) {
      for (let i = 0; i < contentsEntry.size(); i++) {
        const r = contentsEntry.get(i);
        if (r instanceof PDFRef) streamRefs.push(r);
      }
    } else {
      const ref = page.node.get(PDFName.of('Contents'));
      if (ref instanceof PDFRef) streamRefs.push(ref);
    }

    for (const ref of streamRefs) {
      const stream = doc.context.lookup(ref);
      if (!stream) continue;
      let bytes: Uint8Array | null = null;
      try {
        if (stream instanceof PDFRawStream) {
          bytes = decodePDFRawStream(stream).decode();
        } else if (stream instanceof PDFContentStream) {
          bytes = stream.getContents();
        }
      } catch {
        continue;
      }
      if (!bytes) continue;
      let text = new TextDecoder('latin1').decode(bytes);
      let changed = false;
      for (const edit of pageEdits) {
        const escapedOriginal = escapePdfString(edit.original);
        const escapedNew = escapePdfString(edit.replacement);
        const tj = new RegExp(`\\(${escapedOriginal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)\\s*(Tj|TJ|\\)|\\\")`, 'g');
        const before = text;
        text = text.replace(tj, `(${escapedNew}) $1`);
        if (text !== before) { changed = true; replaced++; }
      }
      if (changed) {
        const newBytes = new TextEncoder().encode(text);
        // Replace the stream's content
        const ctx = doc.context;
        const newStream = ctx.stream(newBytes);
        ctx.assign(ref, newStream);
      } else {
        missed.push(...pageEdits);
      }
    }
  }
  return { replaced, missed };
}
