import { useEffect, useRef } from 'react';
import { useStore } from '@/stores';
import { newId } from '@/lib/id';
import type { StampAnnot } from '@/pillars/3-annotation/types/annotation';

interface Props {
  pageIndex: number;
  width: number;
  height: number;
  scale: number;
}

/**
 * Insert-image tool: click anywhere on the page → file picker → image is placed
 * at the click point with its natural aspect ratio. We use the Stamp annotation
 * type as the carrier and stash the dataURL in stampId so the existing renderer
 * + writer round-trip it. User can then drag/resize via TransformHandles.
 */
export function InsertImageOverlay({ pageIndex, width, height, scale }: Props) {
  const tool = useStore((s) => s.tool.active);
  const elRef = useRef<HTMLDivElement>(null);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const isInsert = () => useStore.getState().tool.active === 'insert-image';
    const onClick = async (e: MouseEvent) => {
      if (!isInsert()) return;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / scaleRef.current;
      const py = (e.clientY - r.top) / scaleRef.current;
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
        // Load image to get natural dimensions
        const img = new Image();
        const ready = new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(); });
        img.src = dataUrl;
        await ready;
        // Default to ~200pt wide preserving aspect
        const w = 200;
        const h = w * (img.naturalHeight / img.naturalWidth);
        const ann: StampAnnot = {
          id: newId('a'),
          type: 'stamp',
          pageIndex,
          createdAt: Date.now(),
          modifiedAt: Date.now(),
          color: '#3b82f6',
          opacity: 1,
          stampId: dataUrl,
          rect: { x: px, y: py, width: w, height: h },
        };
        useStore.getState().addAnnotation(ann);
        useStore.getState().toast(`Inserted ${file.name}`, 'success');
        // Switch to select tool so user can immediately reposition
        useStore.getState().setActiveTool('select');
        useStore.setState((s) => { s.selection.annotationIds = [ann.id]; });
      };
      input.click();
    };
    el.addEventListener('click', onClick);
    return () => el.removeEventListener('click', onClick);
  }, [pageIndex]);

  if (tool !== 'insert-image') return null;

  return (
    <div
      ref={elRef}
      className="absolute inset-0"
      style={{ width, height, pointerEvents: 'auto', cursor: 'copy', zIndex: 7 }}
      data-overlay="insert-image"
    />
  );
}
