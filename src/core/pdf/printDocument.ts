import { exportCurrentDocument } from './exportDocument';

/** Renders the current document and opens it in a new tab for the browser's print dialog. */
export async function printCurrentDocument(): Promise<void> {
  const blob = await exportCurrentDocument();
  const url = URL.createObjectURL(blob);
  const w = window.open(url, '_blank');
  if (w) {
    w.addEventListener('load', () => {
      try { w.print(); } catch { /* user-initiated only in some browsers */ }
    });
  }
  // Revoke after a generous delay so the open tab has time to render
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Render a specific page to a PNG dataURL at the given DPI. */
export async function pageToPng(doc: any /* PdfDocument */, pageIndex: number, dpi = 150): Promise<Blob> {
  const page = await doc.getPage(pageIndex);
  const scale = dpi / 72;
  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(vp.width);
  canvas.height = Math.ceil(vp.height);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png');
  });
}

/** Export ALL pages as a ZIP of PNGs. (Uses the JSZip library if available; fallback: download each PNG.) */
export async function exportAllPagesAsPng(doc: any, prefix: string, dpi = 150): Promise<void> {
  for (let i = 0; i < doc.pageCount; i++) {
    const blob = await pageToPng(doc, i, dpi);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${prefix}-page-${String(i + 1).padStart(2, '0')}.png`;
    a.click();
    await new Promise((r) => setTimeout(r, 80));
    URL.revokeObjectURL(url);
  }
}
