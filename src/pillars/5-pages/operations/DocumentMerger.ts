import { PDFDocument } from 'pdf-lib';

export async function mergeDocuments(parts: Array<Uint8Array | ArrayBuffer | Blob>): Promise<Blob> {
  const out = await PDFDocument.create();
  for (const part of parts) {
    const bytes = part instanceof Blob ? new Uint8Array(await part.arrayBuffer()) : part;
    const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const indices = src.getPageIndices();
    const pages = await out.copyPages(src, indices);
    pages.forEach((p) => out.addPage(p));
  }
  const final = await out.save({ useObjectStreams: true });
  return new Blob([final as BlobPart], { type: 'application/pdf' });
}
