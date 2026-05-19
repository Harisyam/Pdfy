import { useEffect, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useStore } from '@/stores';
import { Trash2, RotateCw, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/cn';

function Thumb({ sourceIdx, displayIdx, isCurrent, dataUrl }: { sourceIdx: number; displayIdx: number; isCurrent: boolean; dataUrl?: string }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: String(sourceIdx) });
  const goToPage = useStore((s) => s.goToPage);
  const rotatePage = useStore((s) => s.rotatePage);
  const deletePages = useStore((s) => s.deletePages);

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'group relative rounded-md border bg-ink-800/60 p-2 cursor-grab',
        isDragging ? 'opacity-50 border-accent-500' : isCurrent ? 'border-accent-500' : 'border-ink-700',
        'hover:border-accent-400'
      )}
      {...attributes}
      {...listeners}
      onDoubleClick={() => goToPage(displayIdx)}
    >
      <div className="aspect-[3/4] w-full overflow-hidden rounded bg-page flex items-center justify-center text-[10px] text-ink-500">
        {dataUrl ? <img src={dataUrl} alt={`page ${sourceIdx + 1}`} className="w-full h-full object-contain" /> : `Page ${sourceIdx + 1}`}
      </div>
      <div className="flex justify-between items-center mt-1.5 text-[11px] text-ink-200">
        <span>{displayIdx + 1}</span>
        <span className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            className="p-1 rounded hover:bg-ink-600"
            onClick={(e) => {
              e.stopPropagation();
              rotatePage(sourceIdx, -90);
            }}
            title="Rotate left"
          >
            <RotateCcw size={11} />
          </button>
          <button
            className="p-1 rounded hover:bg-ink-600"
            onClick={(e) => {
              e.stopPropagation();
              rotatePage(sourceIdx, 90);
            }}
            title="Rotate right"
          >
            <RotateCw size={11} />
          </button>
          <button
            className="p-1 rounded hover:bg-red-700"
            onClick={(e) => {
              e.stopPropagation();
              deletePages([sourceIdx]);
            }}
            title="Delete"
          >
            <Trash2 size={11} />
          </button>
        </span>
      </div>
    </div>
  );
}

export function PageThumbnailList() {
  const doc = useStore((s) => s.doc);
  const pageOrder = useStore((s) => s.doc?.pageOrder ?? []);
  const pageRotations = useStore((s) => s.doc?.pageRotations ?? {});
  const currentPage = useStore((s) => s.viewport.currentPage);
  const reorderPages = useStore((s) => s.reorderPages);
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    if (!doc) return;
    let cancelled = false;
    (async () => {
      const out: Record<number, string> = {};
      for (let i = 0; i < pageOrder.length; i++) {
        if (cancelled) return;
        const sourceIdx = pageOrder[i]!;
        if (out[sourceIdx]) continue;
        try {
          const page = await doc.doc.getPage(sourceIdx);
          const additional = pageRotations[sourceIdx] ?? 0;
          const baseRot = page.rotate;
          const rotation = (baseRot + additional) % 360;
          const vp = page.getViewport({ scale: 0.18, rotation });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(vp.width));
          canvas.height = Math.max(1, Math.floor(vp.height));
          const ctx = canvas.getContext('2d')!;
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
          out[sourceIdx] = canvas.toDataURL('image/png', 0.7);
          if (!cancelled) setThumbnails((prev) => ({ ...prev, [sourceIdx]: out[sourceIdx]! }));
        } catch {
          /* skip */
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [doc, pageOrder, pageRotations]);

  function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    if (!e.over || e.active.id === e.over.id) return;
    const from = pageOrder.indexOf(Number(e.active.id));
    const to = pageOrder.indexOf(Number(e.over.id));
    if (from < 0 || to < 0) return;
    const next = arrayMove(pageOrder, from, to);
    reorderPages(next);
  }

  if (!doc) return null;

  return (
    <div ref={listRef} className="h-full overflow-y-auto p-3">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={(e) => setActiveId(String(e.active.id))} onDragEnd={onDragEnd}>
        <SortableContext items={pageOrder.map(String)} strategy={verticalListSortingStrategy}>
          <div className="grid grid-cols-2 gap-2">
            {pageOrder.map((sourceIdx, displayIdx) => (
              <Thumb
                key={sourceIdx}
                sourceIdx={sourceIdx}
                displayIdx={displayIdx}
                isCurrent={displayIdx === currentPage}
                dataUrl={thumbnails[sourceIdx]}
              />
            ))}
          </div>
        </SortableContext>
        <DragOverlay>{activeId ? <div className="aspect-[3/4] bg-page rounded shadow-lg w-32" /> : null}</DragOverlay>
      </DndContext>
    </div>
  );
}
