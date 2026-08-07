import { createWorker, type Worker } from 'tesseract.js';
import type { PdfDocument } from '@/core/pdf/PdfDocument';
import { useStore } from '@/stores';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface RecognizedWord {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
  confidence: number;
}

/**
 * Flattens tesseract.js's nested recognition result into a flat word list.
 *
 * Up to v5 the result carried a flat `data.words` array. From v6 onward word
 * output is opt-in (`{ blocks: true }`, see `recognizePage`) and arrives nested
 * as blocks → paragraphs → lines → words, so this walk replaces what used to be
 * a single property read.
 *
 * Every level is defensive: `blocks` is typed `Block[] | null` and is null
 * whenever word output was not requested, and a page that recognises no text
 * yields empty arrays rather than absent ones on some builds.
 *
 * Exported separately from `recognizePage` so it can be tested without a real
 * OCR engine, language pack or network access.
 */
export function flattenRecognizedWords(blocks: unknown): RecognizedWord[] {
  if (!Array.isArray(blocks)) return [];
  const words: RecognizedWord[] = [];
  for (const block of blocks) {
    for (const paragraph of block?.paragraphs ?? []) {
      for (const line of paragraph?.lines ?? []) {
        for (const word of line?.words ?? []) {
          if (!word) continue;
          words.push({
            text: word.text ?? '',
            bbox: word.bbox,
            confidence: word.confidence ?? 0,
          });
        }
      }
    }
  }
  return words;
}

interface PageRecognition {
  pageIndex: number;
  words: RecognizedWord[];
  rasterWidth: number;
  rasterHeight: number;
  text: string;
}

// Tesseract.js v5 manages its own worker pool internally for createWorker(lang, oem, options).
let activeWorker: Worker | null = null;

export async function ensureWorker(lang: string): Promise<Worker> {
  if (activeWorker) return activeWorker;
  activeWorker = await createWorker(lang, 1, {
    logger: () => undefined,
  });
  return activeWorker;
}

export async function terminateWorker() {
  if (activeWorker) {
    await activeWorker.terminate();
    activeWorker = null;
  }
}

export async function recognizePage(doc: PdfDocument, pageIndex: number, lang: string, dpi = 200): Promise<PageRecognition> {
  const page = await doc.getPage(pageIndex);
  const scale = dpi / 72;
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext('2d')!;
  await page.render({ canvasContext: ctx, viewport }).promise;
  const setJob = useStore.getState().setOcrJob;
  setJob(pageIndex, { state: 'running', progress: 0.5 });
  const worker = await ensureWorker(lang);
  // `blocks` must be requested explicitly: tesseract.js defaults it to false
  // from v6 onward, and without it `data.blocks` comes back null and the
  // invisible text layer below would silently be written with no words.
  const result = await worker.recognize(canvas, undefined, { blocks: true });
  setJob(pageIndex, { state: 'done', progress: 1, text: result.data.text });
  const words = flattenRecognizedWords(result.data.blocks);
  return { pageIndex, words, rasterWidth: canvas.width, rasterHeight: canvas.height, text: result.data.text };
}

export async function ocrEntireDocument(doc: PdfDocument, lang: string): Promise<PageRecognition[]> {
  const out: PageRecognition[] = [];
  for (let i = 0; i < doc.pageCount; i++) {
    useStore.getState().setOcrJob(i, { state: 'queued', progress: 0 });
    const r = await recognizePage(doc, i, lang);
    out.push(r);
  }
  return out;
}

/** Write an invisible text layer onto an existing PDF using OCR results. */
export async function injectOcrTextLayer(srcBytes: Uint8Array | ArrayBuffer, recognitions: PageRecognition[]): Promise<Blob> {
  const doc = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const rec of recognitions) {
    const page = doc.getPages()[rec.pageIndex];
    if (!page) continue;
    const { width: pw, height: ph } = page.getSize();
    const sx = pw / rec.rasterWidth;
    const sy = ph / rec.rasterHeight;
    for (const w of rec.words) {
      const x = w.bbox.x0 * sx;
      const wPdfHeight = (w.bbox.y1 - w.bbox.y0) * sy;
      // pdf-lib origin is bottom-left
      const y = ph - w.bbox.y1 * sy;
      const wWidthPdf = (w.bbox.x1 - w.bbox.x0) * sx;
      const naturalWidth = font.widthOfTextAtSize(w.text, wPdfHeight);
      const fontSize = naturalWidth > 0 ? (wPdfHeight * (wWidthPdf / naturalWidth)) : wPdfHeight;
      try {
        page.drawText(w.text, {
          x,
          y,
          size: Math.max(2, fontSize),
          font,
          color: rgb(0, 0, 0),
          opacity: 0,
        });
      } catch {
        /* skip undrawable glyphs */
      }
    }
  }
  const bytes = await doc.save();
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}
