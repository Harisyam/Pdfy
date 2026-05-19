import { useStore } from '@/stores';
import { Sliders } from 'lucide-react';

export function PropertiesPanel() {
  const tool = useStore((s) => s.tool.active);
  const opts = useStore((s) => s.tool.options);
  const set = useStore((s) => s.setToolOption);

  return (
    <div className="p-3 space-y-3 text-[12px]">
      <div className="flex items-center gap-2 text-ink-400">
        <Sliders size={12} /> Tool: <span className="text-ink-100 capitalize">{tool}</span>
      </div>

      <Row label="Color">
        <input
          type="color"
          value={(opts.color as string) ?? '#ffeb3b'}
          onChange={(e) => set('color', e.target.value)}
          className="w-10 h-7 bg-transparent rounded"
        />
        <input
          type="text"
          className="bg-ink-800 border border-ink-700 rounded px-2 py-1 flex-1 outline-none"
          value={(opts.color as string) ?? '#ffeb3b'}
          onChange={(e) => set('color', e.target.value)}
        />
      </Row>

      <Row label="Opacity">
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={(opts.opacity as number) ?? 1}
          onChange={(e) => set('opacity', parseFloat(e.target.value))}
          className="flex-1"
        />
        <span className="w-10 text-right text-ink-300">{Math.round(((opts.opacity as number) ?? 1) * 100)}%</span>
      </Row>

      <Row label="Stroke width">
        <input
          type="range"
          min={0.5}
          max={12}
          step={0.5}
          value={(opts.strokeWidth as number) ?? 2}
          onChange={(e) => set('strokeWidth', parseFloat(e.target.value))}
          className="flex-1"
        />
        <span className="w-10 text-right text-ink-300">{((opts.strokeWidth as number) ?? 2).toFixed(1)}</span>
      </Row>

      <Row label="Font size">
        <input
          type="number"
          min={6}
          max={72}
          value={(opts.fontSize as number) ?? 12}
          onChange={(e) => set('fontSize', parseFloat(e.target.value))}
          className="bg-ink-800 border border-ink-700 rounded px-2 py-1 w-20 outline-none"
        />
        <span className="text-ink-400">pt</span>
      </Row>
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
