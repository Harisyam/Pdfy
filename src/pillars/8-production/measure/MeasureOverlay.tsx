import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/stores';
import { polylineLength, polygonArea, pointsToUnits } from './MeasureCalibration';
import { newId } from '@/lib/id';
import type { MeasureAnnot } from '@/pillars/3-annotation/types/annotation';

interface Props {
  pageIndex: number;
  width: number;
  height: number;
  scale: number;
}

const DEFAULT_CALIB = { pageUnitsPerRealUnit: 72, unit: 'in' as const };

export function MeasureOverlay({ pageIndex, width, height, scale }: Props) {
  const tool = useStore((s) => s.tool.active);
  const addAnnotation = useStore((s) => s.addAnnotation);
  const elRef = useRef<HTMLDivElement>(null);
  const [pts, setPts] = useState<{ x: number; y: number }[]>([]);
  const ptsRef = useRef<{ x: number; y: number }[]>([]);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);

  const isMeasure = tool === 'measure-distance' || tool === 'measure-perimeter' || tool === 'measure-area';

  // Reset when tool changes away
  useEffect(() => {
    if (!isMeasure) setPts([]);
  }, [isMeasure]);

  useEffect(() => {
    const el = elRef.current;
    if (!el || !isMeasure) return;
    const localXY = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
    };
    const onClick = (e: MouseEvent) => {
      const p = localXY(e);
      ptsRef.current = [...ptsRef.current, p];
      setPts(ptsRef.current);
    };
    const onMove = (e: MouseEvent) => setCursor(localXY(e));
    const onDbl = () => {
      // Read current state via ref-like closure: we read from the live captured pts
      // (effect re-runs when pts identity changes via deps, see below).
      const current = ptsRef.current;
      if (current.length < 2) return;
      const xs = current.map((p) => p.x);
      const ys = current.map((p) => p.y);
      const value =
        tool === 'measure-distance' && current.length >= 2
          ? Math.hypot(current[current.length - 1]!.x - current[0]!.x, current[current.length - 1]!.y - current[0]!.y)
          : tool === 'measure-perimeter'
            ? polylineLength(current)
            : tool === 'measure-area' && current.length >= 3
              ? polygonArea(current)
              : 0;
      // Defer the cross-component store mutation so React isn't mid-render
      queueMicrotask(() => {
        addAnnotation({
          id: newId('m'),
          type: tool as MeasureAnnot['type'],
          pageIndex,
          createdAt: Date.now(),
          modifiedAt: Date.now(),
          color: '#ec4899',
          opacity: 1,
          rect: { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) },
          points: current,
          unit: DEFAULT_CALIB.unit,
          scale: { ratio: DEFAULT_CALIB.pageUnitsPerRealUnit, unitFrom: 1, unitTo: 1 },
          value: pointsToUnits(value, DEFAULT_CALIB),
        } as MeasureAnnot);
        setPts([]);
        ptsRef.current = [];
      });
    };
    el.addEventListener('click', onClick);
    el.addEventListener('mousemove', onMove);
    el.addEventListener('dblclick', onDbl);
    return () => {
      el.removeEventListener('click', onClick);
      el.removeEventListener('mousemove', onMove);
      el.removeEventListener('dblclick', onDbl);
    };
  }, [tool, isMeasure, scale, pageIndex, addAnnotation]);

  if (!isMeasure) return null;

  const previewPts = cursor && pts.length ? [...pts, cursor] : pts;
  const pathD = previewPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x * scale} ${p.y * scale}`).join(' ');

  let label = '';
  if (pts.length >= 2) {
    const v = tool === 'measure-area' ? polygonArea(pts) : polylineLength(pts);
    label = `${pointsToUnits(v, DEFAULT_CALIB).toFixed(2)} ${DEFAULT_CALIB.unit}${tool === 'measure-area' ? '²' : ''}`;
  }

  return (
    <div
      ref={elRef}
      className="absolute inset-0"
      style={{ width, height, pointerEvents: 'auto', cursor: 'crosshair', zIndex: 9 }}
      data-overlay="measure"
    >
      <svg width={width} height={height} className="absolute inset-0 pointer-events-none">
        <path d={pathD} stroke="#ec4899" strokeWidth={2} fill={tool === 'measure-area' ? 'rgba(236,72,153,0.15)' : 'none'} strokeDasharray="4 4" />
        {previewPts.map((p, i) => (
          <circle key={i} cx={p.x * scale} cy={p.y * scale} r={4} fill="#ec4899" />
        ))}
        {label && pts.length > 0 && (
          <text x={(pts[0]!.x * scale) + 6} y={(pts[0]!.y * scale) - 6} fill="#ec4899" fontSize={12} fontFamily="Inter" fontWeight="bold">
            {label}
          </text>
        )}
      </svg>
      {pts.length > 0 && (
        <div className="absolute top-2 right-2 rounded bg-pink-900/80 text-pink-50 text-[11px] px-2 py-1 pointer-events-none">
          {tool === 'measure-area' ? 'Click points, double-click to close polygon' : 'Click points, double-click to finish'}
        </div>
      )}
    </div>
  );
}
