import { PdfDocument } from './PdfDocument';
import { sha256Hex, DocumentStore } from '@/core/storage/DocumentStore';
import { newId } from '@/lib/id';
import { detectAcroForm } from '@/pillars/4-forms/detection/AcroFormParser';
import { useStore } from '@/stores';
import { rehydrateAnnotations } from './rehydrateAnnots';
import { startAnnotationAutosave, restoreAnnotationSnapshot, stopAnnotationAutosave } from '@/core/storage/AnnotationAutosave';
import { startAnnotationHistory } from '@/core/history/AnnotationHistory';

/** Side-effecting bag passed back so callers can finish hydration AFTER they call openDocument(store action). */
export interface LoadResult {
  doc: PdfDocument;
  bytes: Uint8Array;
  contentHash: string;
}

export async function openFileAndLoad(file: File, password?: string): Promise<LoadResult> {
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

  return { doc, bytes: new Uint8Array(buf), contentHash: hash };
}

/** Reopen a previously stored document by id. Returns null if not found. */
export async function reopenFromStore(docId: string): Promise<{ doc: PdfDocument; bytes: Uint8Array; contentHash: string; name: string; size: number } | null> {
  const rec = await DocumentStore.getDoc(docId);
  if (!rec) return null;
  const blob = await DocumentStore.latestBlob(docId);
  if (!blob) return null;
  const buf = await blob.blob.arrayBuffer();
  const doc = await PdfDocument.open(docId, buf);
  await DocumentStore.putDoc({ ...rec, lastOpenedAt: Date.now() });
  return { doc, bytes: new Uint8Array(buf), contentHash: rec.contentHash, name: rec.name, size: rec.size };
}

/** Run after the store's openDocument action has set state.doc. */
export async function finishDocumentHydration(bytes: Uint8Array, contentHash: string): Promise<void> {
  // Stop any prior autosave subscription
  stopAnnotationAutosave();
  // Auto-detect AcroForm fields and hydrate forms slice
  try {
    const fields = await detectAcroForm(bytes);
    for (const f of fields) useStore.getState().upsertField(f);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('AcroForm detection failed', e);
  }
  try {
    const perPage = await rehydrateAnnotations(bytes);
    for (const [pageIdxStr, anns] of Object.entries(perPage)) {
      for (const a of anns) {
        a.pageIndex = parseInt(pageIdxStr, 10);
        useStore.getState().addAnnotation(a);
      }
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('Annotation rehydration failed', e);
  }
  // Restore any prior autosaved snapshot (unsaved edits)
  try {
    await restoreAnnotationSnapshot(contentHash);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('Snapshot restore failed', e);
  }
  // Begin autosaving + history tracking going forward
  startAnnotationAutosave(contentHash);
  startAnnotationHistory();
}
