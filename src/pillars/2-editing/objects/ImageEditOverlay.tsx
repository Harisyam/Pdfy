import { useEffect, useState } from 'react';
import { useStore } from '@/stores';
import type { PdfDocument } from '@/core/pdf/PdfDocument';
import { pdfjs } from '@/core/pdf/pdfjsSetup';
import { newId } from '@/lib/id';
import type { ShapeAnnot } from '@/pillars/3-annotation/types/annotation';

interface Props {
  doc: PdfDocument;
  pageIndex: number;
  width: number;
  height: number;
  scale: number;
}

interface ImageRect {
  x: number;
  y: number;
  width: number;
  height: number;
  ref: string;
}

/**
 * Edit-object tool: highlights every embedded image region. Clicking one shows
 * inline actions: Replace (file picker), Cover with white, Delete.
 * For replace: we drop a "cover white" shape annotation + an image annotation
 * with the new file (rendered as a freetext with the image as background, or
 * a future ImageAnnot type for true round-trip).
 */
export function ImageEditOverlay({ doc, pageIndex, width, height, scale }: Props) {
  const tool = useStore((s) => s.tool.active);
  const addAnnotation = useStore((s) => s.addAnnotation);
  const toast = useStore((s) => s.toast);
  const [rects, setRects] = useState<ImageRect[] | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    if (tool !== 'edit-object') {
      setRects(null);
      setSelected(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const page = await doc.getPage(pageIndex);
        const ops = await page.getOperatorList();
        const viewport = page.getViewport({ scale: 1 });
        // Walk the operator list to find Do(image) operations + extract their bounding box
        const FN = (pdfjs as any).OPS;
        const out: ImageRect[] = [];
        // pdfjs provides ops via fnArray + argsArray. Each transform pushes a matrix on a stack;
        // we approximate using the bounding box of each draw image op.
        const fnArray = ops.fnArray;
        const argsArray = ops.argsArray;
        // Track current transform stack
        const stack: number[][] = [];
        let current: number[] = [1, 0, 0, 1, 0, 0];
        const mult = (a: number[], b: number[]) => [
          a[0]! * b[0]! + a[2]! * b[1]!,
          a[1]! * b[0]! + a[3]! * b[1]!,
          a[0]! * b[2]! + a[2]! * b[3]!,
          a[1]! * b[2]! + a[3]! * b[3]!,
          a[0]! * b[4]! + a[2]! * b[5]! + a[4]!,
          a[1]! * b[4]! + a[3]! * b[5]! + a[5]!,
        ];
        for (let i = 0; i < fnArray.length; i++) {
          const fn = fnArray[i];
          const args = argsArray[i];
          if (fn === FN.save) stack.push(current.slice());
          else if (fn === FN.restore) current = stack.pop() ?? current;
          else if (fn === FN.transform) current = mult(current, args as number[]);
          else if (fn === FN.paintImageXObject || fn === FN.paintInlineImageXObject || fn === FN.paintJpegXObject || fn === FN.paintImageMaskXObject) {
            // Image transformed by current. Width/height in PDF user space is |a..d| of current.
            const x = current[4]!;
            const y = current[5]!;
            const w = Math.abs(current[0]!);
            const h = Math.abs(current[3]!);
            // Convert to top-left origin (our model)
            const yTop = viewport.height - y - h;
            out.push({ x, y: yTop, width: w, height: h, ref: String(args?.[0] ?? 'img' + i) });
          }
        }
        if (!cancelled) setRects(out);
      } catch {
        if (!cancelled) setRects([]);
      }
    })();
    return () => { cancelled = true; };
  }, [doc, pageIndex, tool]);

  function coverWhite(r: ImageRect) {
    const cover: ShapeAnnot = {
      id: newId('a'),
      type: 'rect',
      pageIndex,
      createdAt: Date.now(),
      modifiedAt: Date.now(),
      color: '#ffffff',
      opacity: 1,
      rect: r,
      strokeWidth: 0,
      fill: '#ffffff',
    };
    addAnnotation(cover);
    toast(`Covered image (${Math.round(r.width)}×${Math.round(r.height)})`, 'success');
    setSelected(null);
  }

  async function replaceImage(r: ImageRect) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
        // 1. cover the original
        coverWhite(r);
        // 2. stamp annotation with the new image
        addAnnotation({
          id: newId('a'),
          type: 'stamp',
          pageIndex,
          createdAt: Date.now(),
          modifiedAt: Date.now(),
          color: '#3b82f6',
          opacity: 1,
          stampId: dataUrl, // we treat dataUrl as a custom stamp; stamp renderer needs to support this
          rect: r,
        } as any);
        toast(`Replaced image with ${file.name}`, 'success');
      } catch (e: any) {
        toast(`Replace failed: ${e?.message ?? e}`, 'error');
      }
      setSelected(null);
    };
    input.click();
  }

  if (tool !== 'edit-object' || !rects) return null;

  return (
    <div className="absolute inset-0" style={{ width, height, pointerEvents: 'auto', zIndex: 6 }}>
      {rects.map((r, i) => (
        <div key={i} className="absolute" style={{ left: r.x * scale, top: r.y * scale, width: r.width * scale, height: r.height * scale }}>
          <button
            className={`absolute inset-0 border-2 ${selected === i ? 'border-accent-400 bg-accent-500/20' : 'border-emerald-400/50 bg-emerald-500/5 hover:bg-emerald-500/15 border-dashed'}`}
            onClick={() => setSelected(i)}
            title={`Image ${i + 1} (${Math.round(r.width)}×${Math.round(r.height)})`}
          />
          {selected === i && (
            <div className="absolute top-0 right-0 -mt-9 flex gap-1 bg-ink-900 border border-ink-700 rounded shadow-lg p-1 z-10">
              <button onClick={() => replaceImage(r)} className="px-2 py-1 bg-accent-500 hover:bg-accent-600 rounded text-white text-[11px]">Replace</button>
              <button onClick={() => coverWhite(r)} className="px-2 py-1 bg-ink-700 hover:bg-ink-600 rounded text-[11px]">Cover</button>
              <button onClick={() => setSelected(null)} className="px-2 py-1 hover:bg-ink-700 rounded text-[11px]">✕</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
