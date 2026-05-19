import { Copy, Trash2, Lock, Unlock, Group, AlignLeft, AlignCenter, AlignRight, X, Palette } from 'lucide-react';
import { useStore } from '@/stores';
import { newId } from '@/lib/id';

/**
 * Floating toolbar that appears when 2+ annotations are selected.
 * Provides bulk: delete, duplicate, lock/unlock, align.
 */
export function SelectionToolbar() {
  const docId = useStore((s) => s.doc?.id);
  const selIds = useStore((s) => s.selection.annotationIds);
  const byDoc = useStore((s) => s.annotations.byDoc);
  if (!docId || selIds.length < 2) return null;
  const pageMap = byDoc[docId] ?? {};
  const picked: any[] = [];
  for (const pm of Object.values(pageMap)) for (const a of Object.values(pm)) if (selIds.includes(a.id)) picked.push(a);
  if (picked.length < 2) return null;
  const allLocked = picked.every((a) => a.locked);

  function clear() {
    useStore.setState((s) => { s.selection.annotationIds = []; });
  }

  function bulkDelete() {
    const removeAnnotation = useStore.getState().removeAnnotation;
    for (const a of picked) if (!a.locked) removeAnnotation(a.id);
    clear();
    useStore.getState().toast(`Deleted ${picked.filter((a) => !a.locked).length} annotation(s).`, 'success');
  }

  function bulkDuplicate() {
    const addAnnotation = useStore.getState().addAnnotation;
    const newIds: string[] = [];
    for (const a of picked) {
      const copy = JSON.parse(JSON.stringify(a));
      copy.id = newId('a');
      copy.rect.x += 14;
      copy.rect.y += 14;
      addAnnotation(copy);
      newIds.push(copy.id);
    }
    useStore.setState((s) => { s.selection.annotationIds = newIds; });
    useStore.getState().toast(`Duplicated ${picked.length} annotation(s).`, 'success');
  }

  function bulkLock(lock: boolean) {
    const updateAnnotation = useStore.getState().updateAnnotation;
    for (const a of picked) updateAnnotation(a.id, (x) => { x.locked = lock; });
    useStore.getState().toast(lock ? `Locked ${picked.length}.` : `Unlocked ${picked.length}.`, 'info');
  }

  function bulkColor(c: string) {
    const updateAnnotation = useStore.getState().updateAnnotation;
    for (const a of picked) if (!a.locked) updateAnnotation(a.id, (x) => { x.color = c; });
  }

  function align(axis: 'left' | 'center-h' | 'right' | 'top' | 'middle-v' | 'bottom') {
    const updateAnnotation = useStore.getState().updateAnnotation;
    const xs = picked.map((a) => a.rect.x);
    const rights = picked.map((a) => a.rect.x + a.rect.width);
    const ys = picked.map((a) => a.rect.y);
    const bottoms = picked.map((a) => a.rect.y + a.rect.height);
    const minX = Math.min(...xs);
    const maxR = Math.max(...rights);
    const minY = Math.min(...ys);
    const maxB = Math.max(...bottoms);
    for (const a of picked) {
      if (a.locked) continue;
      updateAnnotation(a.id, (x) => {
        switch (axis) {
          case 'left': x.rect.x = minX; break;
          case 'right': x.rect.x = maxR - x.rect.width; break;
          case 'center-h': x.rect.x = (minX + maxR) / 2 - x.rect.width / 2; break;
          case 'top': x.rect.y = minY; break;
          case 'bottom': x.rect.y = maxB - x.rect.height; break;
          case 'middle-v': x.rect.y = (minY + maxB) / 2 - x.rect.height / 2; break;
        }
      });
    }
  }

  return (
    <div className="fixed bottom-12 left-1/2 -translate-x-1/2 z-40 bg-ink-900/95 border border-ink-700 rounded-xl shadow-2xl px-3 py-2 flex items-center gap-1 backdrop-blur animate-slide-up">
      <span className="text-[11px] text-ink-300 px-2 font-semibold">{picked.length} selected</span>
      <span className="h-5 w-px bg-ink-700 mx-1" />
      <ToolButton title="Align left" onClick={() => align('left')}><AlignLeft size={14} /></ToolButton>
      <ToolButton title="Align center" onClick={() => align('center-h')}><AlignCenter size={14} /></ToolButton>
      <ToolButton title="Align right" onClick={() => align('right')}><AlignRight size={14} /></ToolButton>
      <span className="h-5 w-px bg-ink-700 mx-1" />
      <ToolButton title="Align top" onClick={() => align('top')}><AlignLeft size={14} className="rotate-90" /></ToolButton>
      <ToolButton title="Middle" onClick={() => align('middle-v')}><AlignCenter size={14} className="rotate-90" /></ToolButton>
      <ToolButton title="Align bottom" onClick={() => align('bottom')}><AlignRight size={14} className="rotate-90" /></ToolButton>
      <span className="h-5 w-px bg-ink-700 mx-1" />
      <label className="relative p-1.5 rounded hover:bg-ink-700 cursor-pointer text-ink-200 inline-flex items-center" title="Recolor all">
        <Palette size={14} />
        <input
          type="color"
          defaultValue={picked[0]?.color ?? '#ffeb3b'}
          onChange={(e) => bulkColor(e.target.value)}
          className="absolute inset-0 opacity-0 cursor-pointer"
        />
      </label>
      <ToolButton title="Duplicate (⌘D)" onClick={bulkDuplicate}><Copy size={14} /></ToolButton>
      <ToolButton title={allLocked ? 'Unlock all' : 'Lock all'} onClick={() => bulkLock(!allLocked)}>
        {allLocked ? <Unlock size={14} /> : <Lock size={14} />}
      </ToolButton>
      <ToolButton title="Delete" onClick={bulkDelete} danger><Trash2 size={14} /></ToolButton>
      <span className="h-5 w-px bg-ink-700 mx-1" />
      <ToolButton title="Clear selection (Esc)" onClick={clear}><X size={14} /></ToolButton>
    </div>
  );
}

function ToolButton({ children, onClick, title, danger }: { children: React.ReactNode; onClick: () => void; title: string; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`p-1.5 rounded hover:bg-ink-700 transition-colors ${danger ? 'text-red-300 hover:bg-red-700/40' : 'text-ink-200'}`}
    >
      {children}
    </button>
  );
}
