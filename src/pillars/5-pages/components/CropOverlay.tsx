import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/stores';

interface Props {
  pageIndex: number;
  width: number;
  height: number;
  scale: number;
}

export function CropOverlay({ pageIndex, width, height, scale }: Props) {
  const tool = useStore((s) => s.tool.active);
  const existing = useStore((s) => s.doc?.pageCrops[pageIndex]);
  const elRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const dragRef = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [preview, setPreview] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const isCrop = () => useStore.getState().tool.active === 'crop';
    const localXY = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      return { x: (e.clientX - r.left) / scaleRef.current, y: (e.clientY - r.top) / scaleRef.current };
    };
    const onDown = (e: MouseEvent) => {
      if (!isCrop()) return;
      const p = localXY(e);
      dragRef.current = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
      setPreview(dragRef.current);
    };
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const p = localXY(e);
      dragRef.current = { ...dragRef.current, x1: p.x, y1: p.y };
      setPreview(dragRef.current);
    };
    const onUp = () => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      setPreview(null);
      const x = Math.min(d.x0, d.x1);
      const y = Math.min(d.y0, d.y1);
      const w = Math.abs(d.x1 - d.x0);
      const h = Math.abs(d.y1 - d.y0);
      if (w > 10 && h > 10) useStore.getState().setPageCrop(pageIndex, { x, y, width: w, height: h });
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
      style={{ width, height, pointerEvents: tool === 'crop' ? 'auto' : 'none', cursor: tool === 'crop' ? 'crosshair' : 'default', zIndex: 8 }}
      data-overlay="crop"
    >
      {existing && (
        <div
          className="absolute border-2 border-amber-400 bg-transparent pointer-events-none"
          style={{
            left: existing.x * scale,
            top: existing.y * scale,
            width: existing.width * scale,
            height: existing.height * scale,
            boxShadow: '0 0 0 9999px rgba(0,0,0,0.4)',
          }}
        />
      )}
      {preview && (
        <div
          className="absolute border-2 border-amber-400 border-dashed pointer-events-none"
          style={{
            left: Math.min(preview.x0, preview.x1) * scale,
            top: Math.min(preview.y0, preview.y1) * scale,
            width: Math.abs(preview.x1 - preview.x0) * scale,
            height: Math.abs(preview.y1 - preview.y0) * scale,
          }}
        />
      )}
    </div>
  );
}
