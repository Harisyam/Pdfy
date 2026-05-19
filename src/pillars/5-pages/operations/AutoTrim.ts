import type { PdfDocument } from '@/core/pdf/PdfDocument';

interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Render the page at low DPI, scan pixels to find the bounding box of
 * non-white (or near-white) content, and return it in PDF user-space units.
 * The returned rect can be passed to setPageCrop().
 */
export async function detectContentBounds(doc: PdfDocument, pageIndex: number, threshold = 245): Promise<Bounds | null> {
  const page = await doc.getPage(pageIndex);
  const scale = 0.5; // low DPI is fine for bounds detection
  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(vp.width));
  canvas.height = Math.max(1, Math.floor(vp.height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp, background: 'white' as any }).promise.catch(() => undefined);

  const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const W = canvas.width;
  const H = canvas.height;
  let minX = W;
  let minY = H;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const r = img[i]!;
      const g = img[i + 1]!;
      const b = img[i + 2]!;
      // Non-white pixel?
      if (r < threshold || g < threshold || b < threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  // Add a small margin so the trim doesn't cut letter strokes off
  const pad = 4;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(W - 1, maxX + pad);
  maxY = Math.min(H - 1, maxY + pad);
  // Convert from screen pixels (at scale 0.5) to PDF user units
  const inv = 1 / scale;
  return {
    x: minX * inv,
    y: minY * inv,
    width: (maxX - minX) * inv,
    height: (maxY - minY) * inv,
  };
}

export async function autoTrimAllPages(doc: PdfDocument, setPageCrop: (pageIndex: number, crop: Bounds) => void): Promise<number> {
  let trimmed = 0;
  for (let i = 0; i < doc.pageCount; i++) {
    const b = await detectContentBounds(doc, i);
    if (b) {
      setPageCrop(i, b);
      trimmed++;
    }
  }
  return trimmed;
}
