import type { AnyAnnotation } from '@/pillars/3-annotation/types/annotation';
import { useStore } from '@/stores';

/**
 * Minimal undo/redo for annotation mutations. Snapshots the full annotation
 * collection on each commit. Coarse-grained but reliable. Replace with
 * immer-patch journal when CommandBus is wired into every store mutator.
 */
type Snapshot = { byDoc: Record<string, Record<number, Record<string, AnyAnnotation>>> };

const undoStack: Snapshot[] = [];
const redoStack: Snapshot[] = [];
let suppressed = false;

function takeSnapshot(): Snapshot {
  const s = useStore.getState();
  // deep clone to detach from immer drafts
  return JSON.parse(JSON.stringify({ byDoc: s.annotations.byDoc }));
}

function applySnapshot(snap: Snapshot) {
  suppressed = true;
  useStore.setState((s) => {
    s.annotations.byDoc = JSON.parse(JSON.stringify(snap.byDoc));
  });
  suppressed = false;
}

let unsub: (() => void) | null = null;

export function startAnnotationHistory() {
  stopAnnotationHistory();
  undoStack.length = 0;
  redoStack.length = 0;
  // initial empty snapshot
  undoStack.push(takeSnapshot());
  let prev = JSON.stringify(useStore.getState().annotations.byDoc);
  unsub = useStore.subscribe(
    (s) => s.annotations.byDoc,
    (cur) => {
      if (suppressed) return;
      const curStr = JSON.stringify(cur);
      if (curStr === prev) return;
      prev = curStr;
      undoStack.push(takeSnapshot());
      if (undoStack.length > 200) undoStack.shift();
      redoStack.length = 0;
      useStore.getState().setHistoryFlags({ canUndo: undoStack.length > 1, canRedo: false });
    }
  );
  useStore.getState().setHistoryFlags({ canUndo: false, canRedo: false });
}

export function stopAnnotationHistory() {
  if (unsub) {
    unsub();
    unsub = null;
  }
  undoStack.length = 0;
  redoStack.length = 0;
}

export function undoAnnotation() {
  if (undoStack.length <= 1) return;
  const current = undoStack.pop()!;
  redoStack.push(current);
  const prev = undoStack[undoStack.length - 1]!;
  applySnapshot(prev);
  useStore.getState().setHistoryFlags({ canUndo: undoStack.length > 1, canRedo: redoStack.length > 0 });
}

export function redoAnnotation() {
  if (!redoStack.length) return;
  const next = redoStack.pop()!;
  undoStack.push(next);
  applySnapshot(next);
  useStore.getState().setHistoryFlags({ canUndo: undoStack.length > 1, canRedo: redoStack.length > 0 });
}
