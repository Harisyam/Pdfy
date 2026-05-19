import { PdfDocument } from './PdfDocument';
import { sha256Hex, DocumentStore } from '@/core/storage/DocumentStore';
import { newId } from '@/lib/id';
import { detectAcroForm } from '@/pillars/4-forms/detection/AcroFormParser';
import { useStore } from '@/stores';

export async function openFileAndLoad(file: File, password?: string): Promise<PdfDocument> {
  const buf = await file.arrayBuffer();
  const hash = await sha256Hex(buf);
  const id = `doc_${hash.slice(0, 12)}_${newId('')}`;
  const doc = await PdfDocument.open(id, buf, password);

  // Persist a copy
  try {
    await DocumentStore.putDoc({
      id,
      name: file.name,
      contentHash: hash,
      lastOpenedAt: Date.now(),
      size: file.size,
    });
    await DocumentStore.putBlob({
      docId: id,
      version: 0,
      blob: new Blob([buf], { type: 'application/pdf' }),
      createdAt: Date.now(),
      label: 'original',
    });
  } catch {
    /* storage best-effort */
  }

  // Auto-detect AcroForm fields and hydrate forms slice
  try {
    const fields = await detectAcroForm(new Uint8Array(buf));
    for (const f of fields) useStore.getState().upsertField(f);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('AcroForm detection failed', e);
  }

  return doc;
}
