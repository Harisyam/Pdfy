import { useEffect, useState } from 'react';
import { useStore } from '@/stores';
import { Trash2, Copy, ArrowUp, ArrowDown, Palette, BringToFront, SendToBack, Lock, Unlock } from 'lucide-react';
import { newId } from '@/lib/id';
import type { AnyAnnotation } from '../types/annotation';

interface ContextMenuState {
  x: number;
  y: number;
  annotationId: string;
}

/** Listens for right-click events on the page; shows context menu with annotation actions. */
export function AnnotationContextMenu() {
  const [state, setState] = useState<ContextMenuState | null>(null);

  useEffect(() => {
    const onContext = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const pageEl = target.closest('[data-page-source]') as HTMLElement | null;
      if (!pageEl) return;
      const sourceIdx = parseInt(pageEl.dataset.pageSource ?? '-1', 10);
      if (sourceIdx < 0) return;
      const rect = pageEl.getBoundingClientRect();
      const scaleRef = useStore.getState().viewport.zoom;
      const x = (e.clientX - rect.left) / scaleRef;
      const y = (e.clientY - rect.top) / scaleRef;
      const map = useStore.getState().annotations.byDoc[useStore.getState().doc?.id ?? '']?.[sourceIdx] ?? {};
      // Pick top-most hit
      let hit: AnyAnnotation | null = null;
      for (const a of Object.values(map)) {
        if (x >= a.rect.x && x <= a.rect.x + a.rect.width && y >= a.rect.y && y <= a.rect.y + a.rect.height) {
          hit = a;
          break;
        }
      }
      if (!hit) return;
      e.preventDefault();
      setState({ x: e.clientX, y: e.clientY, annotationId: hit.id });
      useStore.setState((s) => {
        s.selection.annotationIds = [hit!.id];
      });
    };
    const onClick = () => setState(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setState(null);
    };
    document.addEventListener('contextmenu', onContext);
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('contextmenu', onContext);
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  if (!state) return null;
  const s = useStore.getState();
  const removeAnn = s.removeAnnotation;
  const addAnn = s.addAnnotation;
  const updateAnn = s.updateAnnotation;
  const docId = s.doc?.id;
  const findAnn = (): AnyAnnotation | null => {
    if (!docId) return null;
    for (const pageMap of Object.values(s.annotations.byDoc[docId] ?? {})) {
      const a = pageMap[state.annotationId];
      if (a) return a;
    }
    return null;
  };
  const ann = findAnn();

  function duplicate() {
    if (!ann) return;
    const copy = JSON.parse(JSON.stringify(ann)) as AnyAnnotation;
    copy.id = newId('a');
    copy.rect.x += 12;
    copy.rect.y += 12;
    addAnn(copy);
    setState(null);
  }

  function nudge(dx: number, dy: number) {
    if (!ann) return;
    updateAnn(ann.id, (a) => {
      a.rect.x += dx;
      a.rect.y += dy;
    });
  }

  function setOpacity(v: number) {
    if (!ann) return;
    updateAnn(ann.id, (a) => { a.opacity = v; });
  }

  return (
    <div
      className="fixed z-[80] bg-ink-900 border border-ink-700 rounded-md shadow-2xl py-1 text-[13px] min-w-[180px]"
      style={{ left: state.x, top: state.y }}
      onClick={(e) => e.stopPropagation()}
    >
      <MenuItem onClick={duplicate} icon={Copy}>Duplicate <span className="ml-auto text-[10px] text-ink-500 font-mono">⌘D</span></MenuItem>
      <MenuItem onClick={() => { nudge(0, -8); }} icon={ArrowUp}>Nudge up</MenuItem>
      <MenuItem onClick={() => { nudge(0, 8); }} icon={ArrowDown}>Nudge down</MenuItem>
      <Sep />
      <MenuItem
        onClick={() => {
          if (!ann || !docId) return;
          useStore.setState((s) => {
            const pages = s.annotations.byDoc[docId];
            if (!pages) return;
            // Re-insert at end to bring forward (Object key insertion order)
            for (const pageMap of Object.values(pages)) {
              if (pageMap[ann.id]) {
                const copy = { ...pageMap[ann.id] };
                delete pageMap[ann.id];
                pageMap[ann.id] = copy as any;
                break;
              }
            }
          });
          setState(null);
        }}
        icon={BringToFront}
      >
        Bring to front
      </MenuItem>
      <MenuItem
        onClick={() => {
          if (!ann || !docId) return;
          useStore.setState((s) => {
            const pages = s.annotations.byDoc[docId];
            if (!pages) return;
            for (const pageMap of Object.values(pages)) {
              if (pageMap[ann.id]) {
                const order = Object.entries(pageMap);
                const target = order.find(([k]) => k === ann.id);
                if (target) {
                  pageMap[ann.id] = undefined as any;
                  delete pageMap[ann.id];
                  const rest = order.filter(([k]) => k !== ann.id);
                  const next: any = {};
                  next[ann.id] = target[1];
                  for (const [k, v] of rest) next[k] = v;
                  for (const k of Object.keys(pageMap)) delete pageMap[k];
                  Object.assign(pageMap, next);
                }
                break;
              }
            }
          });
          setState(null);
        }}
        icon={SendToBack}
      >
        Send to back
      </MenuItem>
      <Sep />
      <MenuItem
        onClick={() => {
          if (!ann) return;
          updateAnn(ann.id, (a) => { a.locked = !a.locked; });
          setState(null);
        }}
        icon={ann?.locked ? Unlock : Lock}
      >
        {ann?.locked ? 'Unlock' : 'Lock'}
      </MenuItem>
      <Sep />
      <div className="px-3 py-1.5 text-[11px] text-ink-400 flex items-center gap-1.5"><Palette size={11} /> Opacity</div>
      <div className="px-3 pb-2 flex gap-1">
        {[1, 0.75, 0.5, 0.25].map((v) => (
          <button
            key={v}
            onClick={() => setOpacity(v)}
            className="flex-1 py-1 bg-ink-800 hover:bg-accent-500/30 border border-ink-700 rounded text-[10px]"
          >
            {Math.round(v * 100)}%
          </button>
        ))}
      </div>
      <Sep />
      <MenuItem
        onClick={() => {
          if (!ann) return;
          removeAnn(ann.id);
          setState(null);
        }}
        icon={Trash2}
        danger
      >
        Delete <span className="ml-auto text-[10px] text-ink-500 font-mono">⌫</span>
      </MenuItem>
    </div>
  );
}

function Sep() {
  return <div className="my-1 h-px bg-ink-700" />;
}

function MenuItem({ children, onClick, icon: Icon, danger }: { children: React.ReactNode; onClick: () => void; icon: any; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2 px-3 py-1.5 hover:bg-ink-700 ${danger ? 'text-red-300' : 'text-ink-100'}`}
    >
      <Icon size={13} />
      {children}
    </button>
  );
}
