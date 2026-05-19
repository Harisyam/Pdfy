import { useState } from 'react';
import { useStore } from '@/stores';
import { Trash2, Search, Layers, Eye, EyeOff, Lock, Unlock } from 'lucide-react';
import type { AnyAnnotation } from '../types/annotation';

const TYPE_COLORS: Record<string, string> = {
  sticky: 'bg-amber-500/20 text-amber-300',
  freetext: 'bg-blue-500/20 text-blue-300',
  highlight: 'bg-yellow-500/20 text-yellow-300',
  underline: 'bg-sky-500/20 text-sky-300',
  strikeout: 'bg-red-500/20 text-red-300',
  squiggly: 'bg-purple-500/20 text-purple-300',
  rect: 'bg-emerald-500/20 text-emerald-300',
  ellipse: 'bg-emerald-500/20 text-emerald-300',
  line: 'bg-fuchsia-500/20 text-fuchsia-300',
  arrow: 'bg-fuchsia-500/20 text-fuchsia-300',
  polygon: 'bg-violet-500/20 text-violet-300',
  polyline: 'bg-violet-500/20 text-violet-300',
  ink: 'bg-cyan-500/20 text-cyan-300',
  stamp: 'bg-red-500/20 text-red-300',
  attachment: 'bg-orange-500/20 text-orange-300',
  callout: 'bg-blue-500/20 text-blue-300',
  'redact-mark': 'bg-red-700/30 text-red-200',
  'measure-distance': 'bg-pink-500/20 text-pink-300',
  'measure-perimeter': 'bg-pink-500/20 text-pink-300',
  'measure-area': 'bg-pink-500/20 text-pink-300',
};

export function AnnotationListPanel() {
  const doc = useStore((s) => s.doc);
  const annots = useStore((s) => (doc ? s.annotations.byDoc[doc.id] ?? {} : {}));
  const removeAnnotation = useStore((s) => s.removeAnnotation);
  const goToPage = useStore((s) => s.goToPage);
  const updateAnn = useStore((s) => s.updateAnnotation);
  const setSelection = (id: string) => useStore.setState((s) => { s.selection.annotationIds = [id]; });
  const [filter, setFilter] = useState('');
  const [hideEmpty, setHideEmpty] = useState(true);

  if (!doc) return <div className="p-3 text-center text-ink-400 text-sm">Open a PDF.</div>;

  const flat: Array<{ pageIdx: number; a: AnyAnnotation }> = [];
  for (const [page, m] of Object.entries(annots)) {
    for (const a of Object.values(m)) flat.push({ pageIdx: parseInt(page, 10), a });
  }
  flat.sort((a, b) => a.pageIdx - b.pageIdx || a.a.createdAt - b.a.createdAt);
  const filtered = filter
    ? flat.filter(({ a }) => (a.contents || '').toLowerCase().includes(filter.toLowerCase()) || a.type.toLowerCase().includes(filter.toLowerCase()))
    : flat;

  const byPage = new Map<number, { pageIdx: number; a: AnyAnnotation }[]>();
  for (const item of filtered) {
    if (!byPage.has(item.pageIdx)) byPage.set(item.pageIdx, []);
    byPage.get(item.pageIdx)!.push(item);
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-3 py-2 border-b border-ink-700 flex items-center gap-2">
        <Search size={11} className="text-ink-400" />
        <input
          type="text"
          className="flex-1 bg-ink-800 border border-ink-700 rounded px-2 py-1 text-[11px] outline-none focus:border-accent-500"
          placeholder="Filter…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <span className="text-[10px] text-ink-500">{flat.length}</span>
      </div>
      <div className="flex-1 overflow-y-auto text-[12px]">
        {byPage.size === 0 && <div className="p-4 text-center text-ink-500">No annotations.</div>}
        {Array.from(byPage.entries()).map(([page, items]) => (
          <div key={page}>
            <div className="px-3 py-1.5 bg-ink-800/70 text-[10px] uppercase tracking-wider text-ink-400 sticky top-0">
              Page {page + 1} <span className="text-ink-500">· {items.length}</span>
            </div>
            <ul>
              {items.map(({ a }) => (
                <li
                  key={a.id}
                  className="px-3 py-1.5 hover:bg-ink-800 cursor-pointer flex items-center gap-2 group"
                  onClick={() => {
                    goToPage(page);
                    setSelection(a.id);
                  }}
                >
                  <span className={`px-1.5 py-0.5 rounded text-[10px] ${TYPE_COLORS[a.type] ?? 'bg-ink-700 text-ink-200'}`}>{a.type}</span>
                  <span className="flex-1 truncate text-ink-100">
                    {(a.contents || (a as any).text || '').slice(0, 40) || <span className="text-ink-500 italic">no content</span>}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      updateAnn(a.id, (x) => { x.opacity = x.opacity > 0 ? 0 : 1; });
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:bg-ink-700 rounded text-ink-400"
                    title="Toggle visibility"
                  >
                    {a.opacity > 0 ? <Eye size={11} /> : <EyeOff size={11} />}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      updateAnn(a.id, (x) => { x.locked = !x.locked; });
                    }}
                    className={`p-1 hover:bg-ink-700 rounded ${a.locked ? 'text-amber-400' : 'opacity-0 group-hover:opacity-100 text-ink-400'}`}
                    title={a.locked ? 'Unlock' : 'Lock'}
                  >
                    {a.locked ? <Lock size={11} /> : <Unlock size={11} />}
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); if (!a.locked) removeAnnotation(a.id); }}
                    disabled={!!a.locked}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:bg-red-700 rounded text-ink-400 disabled:opacity-30 disabled:cursor-not-allowed"
                    title={a.locked ? 'Unlock first to delete' : 'Delete'}
                  >
                    <Trash2 size={11} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
