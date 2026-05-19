import { useEffect, useState } from 'react';
import { useStore } from '@/stores';
import { Save, Pencil, CircleDot } from 'lucide-react';

export function StatusBar() {
  const doc = useStore((s) => s.doc);
  const cur = useStore((s) => s.viewport.currentPage);
  const zoom = useStore((s) => s.viewport.zoom);
  const mode = useStore((s) => s.viewport.mode);
  const tool = useStore((s) => s.tool.active);
  const dirty = useStore((s) => !!s.doc?.dirty);
  const annotCount = useStore((s) => {
    if (!s.doc) return 0;
    const map = s.annotations.byDoc[s.doc.id] ?? {};
    return Object.values(map).reduce((acc, m) => acc + Object.keys(m).length, 0);
  });
  const fieldCount = useStore((s) => Object.keys(s.forms.fields).length);
  const editCount = useStore((s) => s.textEdits.edits.length);
  const [cursor, setCursor] = useState<{ x: number; y: number; page: number } | null>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      const pageEl = t.closest('[data-page-source]') as HTMLElement | null;
      if (!pageEl) {
        setCursor(null);
        return;
      }
      const r = pageEl.getBoundingClientRect();
      const z = useStore.getState().viewport.zoom;
      const page = parseInt(pageEl.dataset.pageIndex ?? '0', 10);
      setCursor({ x: (e.clientX - r.x) / z, y: (e.clientY - r.y) / z, page });
    };
    document.addEventListener('mousemove', onMove);
    return () => document.removeEventListener('mousemove', onMove);
  }, []);

  return (
    <footer className="h-7 shrink-0 border-t border-ink-700 bg-ink-900 px-3 flex items-center text-[11px] text-ink-300 gap-4" data-testid="statusbar">
      <span>Page <span className="text-ink-100">{cur + 1}</span> of {doc?.pageOrder.length ?? 0}</span>
      <span>Zoom {Math.round(zoom * 100)}%</span>
      <span>Mode {mode}</span>
      <span>Tool <span className="text-accent-300">{tool}</span></span>
      <span>Annotations {annotCount}</span>
      <span>Fields {fieldCount}</span>
      {editCount > 0 && (
        <span className="flex items-center gap-1 text-amber-300" title="Text edits awaiting save">
          <Pencil size={11} /> {editCount} edit{editCount > 1 ? 's' : ''}
        </span>
      )}
      {cursor && (
        <span className="text-ink-400 font-mono">
          x {cursor.x.toFixed(0)} · y {cursor.y.toFixed(0)} pt
        </span>
      )}
      <span className="ml-auto flex items-center gap-2">
        {doc?.summary.pdfVersion && <span>PDF {doc.summary.pdfVersion}</span>}
        {doc && (
          dirty ? (
            <span className="flex items-center gap-1 text-amber-300" title="Unsaved changes">
              <CircleDot size={10} /> unsaved
            </span>
          ) : (
            <span className="flex items-center gap-1 text-emerald-400" title="Saved (autosaved to IndexedDB)">
              <Save size={10} /> saved
            </span>
          )
        )}
      </span>
    </footer>
  );
}
