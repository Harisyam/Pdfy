import { useState } from 'react';
import { useStore } from '@/stores';

interface Props {
  pageIndex: number;
  width: number;
  height: number;
  scale: number;
}

export function RedactionOverlay({ pageIndex, width, height, scale }: Props) {
  const tool = useStore((s) => s.tool.active);
  const markers = useStore((s) => s.security.redactionMarkers.filter((m) => m.pageIndex === pageIndex));
  const mark = useStore((s) => s.markRedaction);
  const unmark = useStore((s) => s.unmarkRedaction);
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);

  const onMouseDown = (e: React.MouseEvent) => {
    if (tool !== 'redact') return;
    const target = e.currentTarget as HTMLDivElement;
    const rect = target.getBoundingClientRect();
    const x = (e.clientX - rect.left) / scale;
    const y = (e.clientY - rect.top) / scale;
    setDrag({ x0: x, y0: y, x1: x, y1: y });
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!drag) return;
    const target = e.currentTarget as HTMLDivElement;
    const rect = target.getBoundingClientRect();
    const x = (e.clientX - rect.left) / scale;
    const y = (e.clientY - rect.top) / scale;
    setDrag({ ...drag, x1: x, y1: y });
  };
  const onMouseUp = () => {
    if (!drag) return;
    const x = Math.min(drag.x0, drag.x1);
    const y = Math.min(drag.y0, drag.y1);
    const w = Math.abs(drag.x1 - drag.x0);
    const h = Math.abs(drag.y1 - drag.y0);
    if (w > 4 && h > 4) mark({ x, y, width: w, height: h }, pageIndex);
    setDrag(null);
  };

  return (
    <div
      className="absolute inset-0"
      style={{ width, height, pointerEvents: tool === 'redact' ? 'auto' : 'none', cursor: tool === 'redact' ? 'crosshair' : 'default', zIndex: 4 }}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
    >
      {markers.map((m) => (
        <div
          key={m.id}
          className="absolute border-2 border-red-500 bg-red-500/30 group"
          style={{ left: m.rect.x * scale, top: m.rect.y * scale, width: m.rect.width * scale, height: m.rect.height * scale }}
          onDoubleClick={() => unmark(m.id)}
          title="Double-click to remove"
        />
      ))}
      {drag && (
        <div
          className="absolute border-2 border-red-400 border-dashed bg-red-500/20 pointer-events-none"
          style={{
            left: Math.min(drag.x0, drag.x1) * scale,
            top: Math.min(drag.y0, drag.y1) * scale,
            width: Math.abs(drag.x1 - drag.x0) * scale,
            height: Math.abs(drag.y1 - drag.y0) * scale,
          }}
        />
      )}
    </div>
  );
}
