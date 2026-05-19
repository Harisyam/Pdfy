import { useStore } from '@/stores';
import { Sliders, Target, Lock, Unlock } from 'lucide-react';
import type { AnyAnnotation } from '../types/annotation';
import { ColorPalette } from '@/ui/ColorPalette';
import { FontPicker } from '@/ui/FontPicker';

export function PropertiesPanel() {
  const tool = useStore((s) => s.tool.active);
  const opts = useStore((s) => s.tool.options);
  const setToolOption = useStore((s) => s.setToolOption);
  const selected = useStore((s) => {
    const ids = s.selection.annotationIds;
    if (!ids.length || !s.doc) return null;
    const pages = s.annotations.byDoc[s.doc.id] ?? {};
    for (const pageMap of Object.values(pages)) {
      const a = pageMap[ids[0]!];
      if (a) return a;
    }
    return null;
  });
  const updateAnn = useStore((s) => s.updateAnnotation);
  const removeAnn = useStore((s) => s.removeAnnotation);

  // The values displayed: if an annotation is selected, show ITS properties (and edit those).
  // Otherwise show the tool's default options (for the next annotation).
  const live = !!selected;
  const color = (selected?.color as string | undefined) ?? ((opts.color as string) ?? '#ffeb3b');
  const opacity = (selected?.opacity as number | undefined) ?? ((opts.opacity as number) ?? 1);
  const strokeWidth = ((selected as any)?.strokeWidth as number | undefined) ?? ((opts.strokeWidth as number) ?? 2);
  const fontSize = ((selected as any)?.fontSize as number | undefined) ?? ((opts.fontSize as number) ?? 12);

  function setColor(v: string) {
    if (live && selected) updateAnn(selected.id, (a) => { a.color = v; });
    else setToolOption('color', v);
  }
  function setOpacity(v: number) {
    if (live && selected) updateAnn(selected.id, (a) => { a.opacity = v; });
    else setToolOption('opacity', v);
  }
  function setStroke(v: number) {
    if (live && selected) updateAnn(selected.id, (a: any) => { if ('strokeWidth' in a) a.strokeWidth = v; });
    else setToolOption('strokeWidth', v);
  }
  function setFont(v: number) {
    if (live && selected) updateAnn(selected.id, (a: any) => { if ('fontSize' in a) a.fontSize = v; });
    else setToolOption('fontSize', v);
  }

  return (
    <div className="p-3 space-y-3 text-[12px]">
      <div className="flex items-center gap-2 text-ink-400">
        {live ? <Target size={12} className="text-emerald-400" /> : <Sliders size={12} />}
        {live ? (
          <>
            Editing: <span className="text-emerald-300 capitalize">{(selected as AnyAnnotation).type}</span>
          </>
        ) : (
          <>
            Tool: <span className="text-ink-100 capitalize">{tool}</span>
          </>
        )}
      </div>

      <Row label="Color">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-10 h-7 bg-transparent rounded" />
        <input type="text" className="bg-ink-800 border border-ink-700 rounded px-2 py-1 flex-1 outline-none" value={color} onChange={(e) => setColor(e.target.value)} />
      </Row>
      <div className="-mt-1">
        <ColorPalette value={color} onChange={setColor} />
      </div>

      <Row label="Opacity">
        <input type="range" min={0.05} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(parseFloat(e.target.value))} className="flex-1" />
        <span className="w-10 text-right text-ink-300">{Math.round(opacity * 100)}%</span>
      </Row>

      <Row label="Stroke width">
        <input type="range" min={0.5} max={12} step={0.5} value={strokeWidth} onChange={(e) => setStroke(parseFloat(e.target.value))} className="flex-1" />
        <span className="w-10 text-right text-ink-300">{strokeWidth.toFixed(1)}</span>
      </Row>

      <Row label="Font family">
        <FontPicker
          value={((selected as any)?.fontFamily as string | undefined) ?? ((opts.fontFamily as string) ?? 'Helvetica')}
          onChange={(family) => {
            if (live && selected) updateAnn(selected.id, (a: any) => { if ('fontFamily' in a) a.fontFamily = family; });
            else setToolOption('fontFamily', family);
          }}
        />
      </Row>
      <Row label="Font size">
        <input type="number" min={6} max={72} value={fontSize} onChange={(e) => setFont(parseFloat(e.target.value))} className="bg-ink-800 border border-ink-700 rounded px-2 py-1 w-20 outline-none" />
        <span className="text-ink-400">pt</span>
      </Row>

      {live && selected && (
        <div className="pt-2 border-t border-ink-700 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-ink-400">Selected ID</span>
            <span className="font-mono text-[10px] text-ink-300">{selected.id.slice(0, 12)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-400">Page</span>
            <span className="text-ink-200">{selected.pageIndex + 1}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-400">Rect</span>
            <span className="font-mono text-[10px] text-ink-300">
              {selected.rect.x.toFixed(0)},{selected.rect.y.toFixed(0)} · {selected.rect.width.toFixed(0)}×{selected.rect.height.toFixed(0)}
            </span>
          </div>
          <button
            onClick={() => updateAnn(selected.id, (a) => { a.locked = !a.locked; })}
            className={`w-full flex items-center justify-center gap-1.5 border rounded px-2 py-1.5 ${
              selected.locked ? 'bg-amber-900/40 hover:bg-amber-900/60 border-amber-700 text-amber-100' : 'bg-ink-800 hover:bg-ink-700 border-ink-700 text-ink-100'
            }`}
          >
            {selected.locked ? <Unlock size={12} /> : <Lock size={12} />}
            {selected.locked ? 'Unlock' : 'Lock'}
          </button>
          <button
            onClick={() => { if (!selected.locked) removeAnn(selected.id); }}
            disabled={!!selected.locked}
            className="w-full bg-red-900/50 hover:bg-red-900 border border-red-800 rounded px-2 py-1.5 text-red-100 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Delete annotation
          </button>
        </div>
      )}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-ink-400 mb-1">{label}</div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}
