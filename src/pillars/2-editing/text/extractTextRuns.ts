import type { PdfDocument } from '@/core/pdf/PdfDocument';
import { pdfjs } from '@/core/pdf/pdfjsSetup';

export interface TextRun {
  pageIndex: number;
  text: string;
  fontName: string;
  fontSize: number;
  /** Glyph baseline origin in PDF user space (origin top-left in our model). */
  x: number;
  y: number;
  /** Width of the run in PDF user space. */
  width: number;
  height: number;
  /** Underlying PDF.js item id for tracing back. */
  itemIndex: number;
}

/**
 * Pull every text-show op on a page as logical runs. Used by the in-place text editor
 * to determine which run the user is double-clicking, and what font + position to render
 * the contenteditable overlay at.
 */
export async function extractPageTextRuns(doc: PdfDocument, pageIndex: number): Promise<TextRun[]> {
  const page = await doc.getPage(pageIndex);
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent({ disableNormalization: false, includeMarkedContent: false } as any);
  const out: TextRun[] = [];
  const items = content.items as any[];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item.str) continue;
    const tx = pdfjs.Util.transform(viewport.transform, item.transform);
    const fontSize = Math.hypot(tx[2], tx[3]);
    const x = tx[4];
    const y = tx[5];
    const widthScale = Math.hypot(tx[0], tx[1]) / Math.max(1e-9, fontSize) * fontSize;
    out.push({
      pageIndex,
      text: item.str,
      fontName: item.fontName ?? 'sans-serif',
      fontSize,
      x,
      // pdf.js viewport.transform is already in css/top-left coords for default viewport,
      // since we use scale: 1 the y is page-height - originalY. Keep as-is for the overlay.
      y: y - fontSize,
      width: item.width ?? widthScale * item.str.length * 0.5,
      height: fontSize,
      itemIndex: i,
    });
  }
  return out;
}
