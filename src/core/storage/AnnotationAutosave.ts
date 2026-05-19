import { useStore } from '@/stores';
import { DocumentStore } from './DocumentStore';
import { debounce } from '@/lib/debounce';

let unsubscribe: (() => void) | null = null;
let currentHash: string | null = null;

/** Start autosaving the active document's annotations to IndexedDB, keyed by content hash. */
export function startAnnotationAutosave(contentHash: string) {
  stopAnnotationAutosave();
  currentHash = contentHash;

  const save = debounce(async () => {
    if (!currentHash) return;
    const state = useStore.getState();
    const doc = state.doc;
    if (!doc) return;
    const map = state.annotations.byDoc[doc.id] ?? {};
    // Flatten to a JSON-able structure
    const flat: any[] = [];
    for (const [pageIdx, pageMap] of Object.entries(map)) {
      for (const a of Object.values(pageMap)) flat.push(a);
    }
    try {
      await DocumentStore.saveAnnotSnapshot({ contentHash: currentHash, annotsJSON: JSON.stringify(flat), savedAt: Date.now() });
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn('Annotation autosave failed', e);
    }
  }, 800);

  unsubscribe = useStore.subscribe(
    (s) => (s.doc ? s.annotations.byDoc[s.doc.id] : null),
    () => save()
  );
}

export function stopAnnotationAutosave() {
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
  currentHash = null;
}

/** Restore previously autosaved annotations if the same file is opened again. */
export async function restoreAnnotationSnapshot(contentHash: string): Promise<void> {
  const snap = await DocumentStore.getAnnotSnapshot(contentHash);
  if (!snap) return;
  try {
    const flat = JSON.parse(snap.annotsJSON) as any[];
    for (const a of flat) {
      useStore.getState().addAnnotation(a);
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('Annotation snapshot restore failed', e);
  }
}
