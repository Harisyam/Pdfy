import { useEffect, useRef, useState } from 'react';
import type { PdfDocument } from '@/core/pdf/PdfDocument';
import { pageCache, pageCacheKey, type RenderedPage } from './PageCache';
import { cn } from '@/lib/cn';

interface Props {
  doc: PdfDocument;
  pageIndex: number;
  zoom: number;
  rotation: number;
  highDpi: boolean;
  onMeasure?: (size: { width: number; height: number }) => void;
  children?: (state: { width: number; height: number; scale: number }) => React.ReactNode;
  className?: string;
}

export function PageRenderer({ doc, pageIndex, zoom, rotation, highDpi, onMeasure, children, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [renderToken, setRenderToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const dpr = highDpi ? Math.min(window.devicePixelRatio || 1, 2.5) : 1;
    const scale = zoom * dpr;
    let task: { cancel: () => void } | null = null;

    (async () => {
      const page = await doc.getPage(pageIndex);
      const viewport = page.getViewport({ scale, rotation });
      const cssWidth = viewport.width / dpr;
      const cssHeight = viewport.height / dpr;
      if (!cancelled) {
        setSize({ width: cssWidth, height: cssHeight });
        onMeasure?.({ width: cssWidth, height: cssHeight });
      }

      const cacheKey = pageCacheKey(doc.id, pageIndex, scale);
      const cached = pageCache.get(cacheKey);
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      if (cached) {
        ctx.drawImage(cached.bitmap, 0, 0);
        return;
      }

      const renderTask = page.render({ canvasContext: ctx, viewport, intent: 'display' });
      task = { cancel: () => renderTask.cancel?.() };
      try {
        await renderTask.promise;
        if (cancelled) return;
        const bitmap = await createImageBitmap(canvas);
        const rec: RenderedPage = {
          pageIndex,
          bitmap,
          scale,
          width: viewport.width,
          height: viewport.height,
          ts: Date.now(),
        };
        pageCache.set(cacheKey, rec);
      } catch (e: any) {
        if (e?.name !== 'RenderingCancelledException') {
          // eslint-disable-next-line no-console
          console.warn('page render failed', pageIndex, e);
        }
      }
    })();

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, pageIndex, zoom, rotation, highDpi, renderToken, onMeasure]);

  // Trigger re-render on DPR changes
  useEffect(() => {
    const onResize = () => setRenderToken((t) => t + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <div
      className={cn('relative bg-page shadow-page', className)}
      style={size ? { width: size.width, height: size.height } : undefined}
    >
      <canvas ref={canvasRef} className="block" />
      {size && children?.({ width: size.width, height: size.height, scale: zoom })}
    </div>
  );
}
