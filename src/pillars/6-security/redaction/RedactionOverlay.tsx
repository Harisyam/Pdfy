import { useEffect, useRef, useState } from 'react';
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
  const unmark = useStore((s) => s.unmarkRedaction);
  const [dragPreview, setDragPreview] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const dragRef = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const elRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;

  // Attach listeners once. Read `tool` and `scale` live from refs/store inside the handlers.
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const localXY = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      return { x: (e.clientX - r.left) / scaleRef.current, y: (e.clientY - r.top) / scaleRef.current };
    };
    const isRedact = () => useStore.getState().tool.active === 'redact';
    const onDown = (e: MouseEvent) => {
      if (!isRedact()) return;
      const p = localXY(e);
      dragRef.current = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
      setDragPreview(dragRef.current);
    };
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const p = localXY(e);
      dragRef.current = { ...dragRef.current, x1: p.x, y1: p.y };
      setDragPreview(dragRef.current);
    };
    const onUp = () => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      setDragPreview(null);
      const x = Math.min(d.x0, d.x1);
      const y = Math.min(d.y0, d.y1);
      const w = Math.abs(d.x1 - d.x0);
      const h = Math.abs(d.y1 - d.y0);
      if (w > 4 && h > 4) useStore.getState().markRedaction({ x, y, width: w, height: h }, pageIndex);
    };
    el.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      el.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [pageIndex]);

  return (
    <div
      ref={elRef}
      className="absolute inset-0"
      style={{ width, height, pointerEvents: tool === 'redact' ? 'auto' : 'none', cursor: tool === 'redact' ? 'crosshair' : 'default', zIndex: 4 }}
      data-overlay="redact"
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
      {dragPreview && (
        <div
          className="absolute border-2 border-red-400 border-dashed bg-red-500/20 pointer-events-none"
          style={{
            left: Math.min(dragPreview.x0, dragPreview.x1) * scale,
            top: Math.min(dragPreview.y0, dragPreview.y1) * scale,
            width: Math.abs(dragPreview.x1 - dragPreview.x0) * scale,
            height: Math.abs(dragPreview.y1 - dragPreview.y0) * scale,
          }}
        />
      )}
    </div>
  );
}
