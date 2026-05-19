import { useStore } from '@/stores';
import type { AnyAnnotation } from '@/pillars/3-annotation/types/annotation';

interface Props {
  pageIndex: number;
  width: number;
  height: number;
  scale: number;
}

/**
 * 8-handle bounding-box overlay for the currently selected annotation on this page.
 * Drag a corner to scale, drag the body to move. Rotation handle TBD (Phase 6 follow-up).
 */
export function TransformHandles({ pageIndex, width, height, scale }: Props) {
  const tool = useStore((s) => s.tool.active);
  const selectedIds = useStore((s) => s.selection.annotationIds);
  const doc = useStore((s) => s.doc);
  const allAnnots = useStore((s) => (doc ? s.annotations.byDoc[doc.id]?.[pageIndex] ?? {} : {}));
  const updateAnnotation = useStore((s) => s.updateAnnotation);

  if (tool !== 'edit-object' && tool !== 'select') return null;
  const annot = selectedIds.length === 1 ? (allAnnots[selectedIds[0]!] as AnyAnnotation | undefined) : undefined;
  if (!annot) return null;

  const r = annot.rect;
  const left = r.x * scale;
  const top = r.y * scale;
  const w = r.width * scale;
  const h = r.height * scale;
  const handle = (cx: number, cy: number, cursor: string, onMove: (dx: number, dy: number) => void) => (
    <div
      style={{
        position: 'absolute',
        left: cx - 4,
        top: cy - 4,
        width: 8,
        height: 8,
        background: '#3b82f6',
        border: '1px solid #fff',
        cursor,
        pointerEvents: 'auto',
        zIndex: 7,
      }}
      onMouseDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const startX = e.clientX;
        const startY = e.clientY;
        const move = (ev: MouseEvent) => {
          onMove((ev.clientX - startX) / scale, (ev.clientY - startY) / scale);
        };
        const up = () => {
          window.removeEventListener('mousemove', move);
          window.removeEventListener('mouseup', up);
        };
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
      }}
    />
  );

  return (
    <div className="absolute inset-0" style={{ width, height, pointerEvents: 'none', zIndex: 5 }}>
      <div
        style={{
          position: 'absolute',
          left,
          top,
          width: w,
          height: h,
          border: '1px dashed #3b82f6',
          background: 'rgba(59,130,246,0.06)',
          pointerEvents: 'auto',
          cursor: 'move',
        }}
        onMouseDown={(e) => {
          e.preventDefault();
          const startX = e.clientX;
          const startY = e.clientY;
          const origX = r.x;
          const origY = r.y;
          const move = (ev: MouseEvent) => {
            updateAnnotation(annot.id, (a) => {
              a.rect.x = origX + (ev.clientX - startX) / scale;
              a.rect.y = origY + (ev.clientY - startY) / scale;
            });
          };
          const up = () => {
            window.removeEventListener('mousemove', move);
            window.removeEventListener('mouseup', up);
          };
          window.addEventListener('mousemove', move);
          window.addEventListener('mouseup', up);
        }}
      />
      {/* corners */}
      {handle(left, top, 'nwse-resize', (dx, dy) =>
        updateAnnotation(annot.id, (a) => {
          a.rect.x += dx;
          a.rect.y += dy;
          a.rect.width = Math.max(8, a.rect.width - dx);
          a.rect.height = Math.max(8, a.rect.height - dy);
        })
      )}
      {handle(left + w, top, 'nesw-resize', (dx, dy) =>
        updateAnnotation(annot.id, (a) => {
          a.rect.y += dy;
          a.rect.width = Math.max(8, a.rect.width + dx);
          a.rect.height = Math.max(8, a.rect.height - dy);
        })
      )}
      {handle(left, top + h, 'nesw-resize', (dx, dy) =>
        updateAnnotation(annot.id, (a) => {
          a.rect.x += dx;
          a.rect.width = Math.max(8, a.rect.width - dx);
          a.rect.height = Math.max(8, a.rect.height + dy);
        })
      )}
      {handle(left + w, top + h, 'nwse-resize', (dx, dy) =>
        updateAnnotation(annot.id, (a) => {
          a.rect.width = Math.max(8, a.rect.width + dx);
          a.rect.height = Math.max(8, a.rect.height + dy);
        })
      )}
      {/* sides */}
      {handle(left + w / 2, top, 'ns-resize', (_dx, dy) =>
        updateAnnotation(annot.id, (a) => {
          a.rect.y += dy;
          a.rect.height = Math.max(8, a.rect.height - dy);
        })
      )}
      {handle(left + w / 2, top + h, 'ns-resize', (_dx, dy) =>
        updateAnnotation(annot.id, (a) => {
          a.rect.height = Math.max(8, a.rect.height + dy);
        })
      )}
      {handle(left, top + h / 2, 'ew-resize', (dx, _dy) =>
        updateAnnotation(annot.id, (a) => {
          a.rect.x += dx;
          a.rect.width = Math.max(8, a.rect.width - dx);
        })
      )}
      {handle(left + w, top + h / 2, 'ew-resize', (dx, _dy) =>
        updateAnnotation(annot.id, (a) => {
          a.rect.width = Math.max(8, a.rect.width + dx);
        })
      )}
    </div>
  );
}
