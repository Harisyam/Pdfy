import { Minus, Plus, Maximize2, ArrowLeftRight } from 'lucide-react';
import { useStore } from '@/stores';
import { useZoom } from '../hooks/useZoom';
import { cn } from '@/lib/cn';

export function ZoomControl() {
  const { zoom, fit, zoomIn, zoomOut, setFitToPage, setFitToWidth, setZoom } = useZoom();
  const setMode = useStore((s) => s.setMode);
  const mode = useStore((s) => s.viewport.mode);

  return (
    <div className="flex items-center gap-1 text-[12px]">
      <button onClick={zoomOut} className="p-1.5 hover:bg-ink-700 rounded" aria-label="Zoom out">
        <Minus size={14} />
      </button>
      <input
        type="text"
        className="w-14 text-center bg-ink-800 border border-ink-700 rounded px-1 py-1 outline-none focus:border-accent-500"
        value={`${Math.round(zoom * 100)}%`}
        onChange={(e) => {
          const v = parseFloat(e.target.value.replace('%', ''));
          if (!Number.isNaN(v) && v > 0) setZoom(v / 100);
        }}
      />
      <button onClick={zoomIn} className="p-1.5 hover:bg-ink-700 rounded" aria-label="Zoom in">
        <Plus size={14} />
      </button>
      <span className="mx-1 h-5 w-px bg-ink-700" />
      <button
        onClick={setFitToPage}
        className={cn('px-2 py-1 rounded hover:bg-ink-700', fit === 'page' && 'bg-ink-700 text-accent-300')}
        title="Fit page"
      >
        <Maximize2 size={13} />
      </button>
      <button
        onClick={setFitToWidth}
        className={cn('px-2 py-1 rounded hover:bg-ink-700', fit === 'width' && 'bg-ink-700 text-accent-300')}
        title="Fit width"
      >
        <ArrowLeftRight size={13} />
      </button>
      <span className="mx-1 h-5 w-px bg-ink-700" />
      <select
        value={mode}
        onChange={(e) => setMode(e.target.value as any)}
        className="bg-ink-800 border border-ink-700 rounded px-1.5 py-1 text-[11px] outline-none focus:border-accent-500"
        title="View mode"
      >
        <option value="continuousV">Continuous</option>
        <option value="continuousH">Horizontal</option>
        <option value="single">Single page</option>
        <option value="twoUp">Two-up</option>
        <option value="cover">Cover</option>
      </select>
    </div>
  );
}
