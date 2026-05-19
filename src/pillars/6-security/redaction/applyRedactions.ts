import { PDFDocument, rgb, PDFName } from 'pdf-lib';
import type { SecurityState } from '@/stores';

// Phase 7 (true byte-level wipe) will integrate mupdf. For now we:
// 1) Draw an opaque black box over the marked region.
// 2) Strip /Metadata, /Info, and /Names entries on the doc level.
// This is not bit-perfect redaction. The UI label warns until mupdf integration lands.
export async function applyRedactions(
  srcBytes: Uint8Array | ArrayBuffer,
  markers: SecurityState['redactionMarkers']
): Promise<Blob> {
  const doc = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
  const pages = doc.getPages();
  for (const m of markers) {
    const page = pages[m.pageIndex];
    if (!page) continue;
    const { height } = page.getSize();
    const y = height - m.rect.y - m.rect.height;
    page.drawRectangle({
      x: m.rect.x,
      y,
      width: m.rect.width,
      height: m.rect.height,
      color: rgb(0, 0, 0),
      opacity: 1,
    });
  }

  // Strip metadata + Info dict + Names tree (best-effort)
  try {
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setProducer('');
    doc.setCreator('');
    const catalog = doc.catalog;
    catalog.delete(PDFName.of('Names'));
    catalog.delete(PDFName.of('Metadata'));
  } catch {
    /* noop */
  }

  const bytes = await doc.save();
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}
