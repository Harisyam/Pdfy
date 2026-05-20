import React, { useRef } from 'react';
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

  const fileRef = useRef<HTMLInputElement>(null);
  const pendingClickRef = useRef<{ px: number; py: number } | null>(null);

  function onOverlayClick(e: React.MouseEvent) {
    const el = elRef.current;
    if (!el || !fileRef.current) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / scaleRef.current;
    const py = (e.clientY - r.top) / scaleRef.current;
    pendingClickRef.current = { px, py };
    fileRef.current.value = '';
    fileRef.current.click(); // synchronous in click handler — opens picker
  }

  async function onFileChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const at = pendingClickRef.current;
    pendingClickRef.current = null;
    if (!file || !at) return;
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const img = new Image();
      const ready = new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(); });
      img.src = dataUrl;
      await ready;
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
        rect: { x: at.px, y: at.py, width: w, height: h },
      };
      useStore.getState().addAnnotation(ann);
      useStore.getState().toast(`Inserted ${file.name}`, 'success');
      useStore.getState().setActiveTool('select');
      useStore.setState((s) => { s.selection.annotationIds = [ann.id]; });
    } catch (err: any) {
      useStore.getState().toast(`Insert failed: ${err?.message ?? err}`, 'error');
    }
  }

  if (tool !== 'insert-image') return null;

  return (
    <>
      <div
        ref={elRef}
        className="absolute inset-0"
        style={{ width, height, pointerEvents: 'auto', cursor: 'copy', zIndex: 7 }}
        data-overlay="insert-image"
        onClick={onOverlayClick}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={onFileChosen}
      />
    </>
  );
}
