import { PDFDocument } from 'pdf-lib';

export async function imagesToPdf(files: File[]): Promise<Blob> {
  const doc = await PDFDocument.create();
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let img: import('pdf-lib').PDFImage;
    if (/\.png$/i.test(file.name) || file.type === 'image/png') {
      img = await doc.embedPng(bytes);
    } else if (/\.(jpe?g)$/i.test(file.name) || file.type === 'image/jpeg') {
      img = await doc.embedJpg(bytes);
    } else {
      // Convert via Canvas
      const blob = new Blob([bytes as BlobPart], { type: file.type || 'image/png' });
      const bitmap = await createImageBitmap(blob);
      const cv = new OffscreenCanvas(bitmap.width, bitmap.height);
      cv.getContext('2d')!.drawImage(bitmap, 0, 0);
      const png = await cv.convertToBlob({ type: 'image/png' });
      img = await doc.embedPng(new Uint8Array(await png.arrayBuffer()));
    }
    const page = doc.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  }
  const out = await doc.save();
  return new Blob([out as BlobPart], { type: 'application/pdf' });
}
