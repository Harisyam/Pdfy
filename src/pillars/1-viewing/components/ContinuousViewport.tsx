import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/stores';
import { PageRenderer } from '../rendering/PageRenderer';
import { TextLayer } from '../rendering/TextLayerBuilder';
import { useFitZoom } from '../hooks/useFitZoom';
import { pickCurrentPage } from '../utils/pickCurrentPage';
import { AnnotationOverlay } from '@/pillars/3-annotation/overlay/AnnotationOverlay';
import { TextSelectionHighlight } from '@/pillars/3-annotation/overlay/TextSelectionHighlight';
import { FormFieldsOverlay } from '@/pillars/4-forms/builder/FormFieldsOverlay';
import { RedactionOverlay } from '@/pillars/6-security/redaction/RedactionOverlay';
import { TextEditOverlay } from '@/pillars/2-editing/text/TextEditOverlay';
import { FreeTextEditor } from '@/pillars/2-editing/text/FreeTextEditor';
import { TransformHandles } from '@/pillars/2-editing/objects/TransformHandles';
import { ImageEditOverlay } from '@/pillars/2-editing/objects/ImageEditOverlay';
import { InsertImageOverlay } from '@/pillars/2-editing/objects/InsertImageOverlay';
import { CropOverlay } from '@/pillars/5-pages/components/CropOverlay';
import { MeasureOverlay } from '@/pillars/8-production/measure/MeasureOverlay';
import { cn } from '@/lib/cn';
import type { PdfDocument } from '@/core/pdf/PdfDocument';

interface PageMeta {
  pageIndex: number;
  width: number;
  height: number;
  rotation: 0 | 90 | 180 | 270;
  crop?: { x: number; y: number; width: number; height: number };
}

export function ContinuousViewport({ doc }: { doc: PdfDocument }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const zoom = useStore((s) => s.viewport.zoom);
  const mode = useStore((s) => s.viewport.mode);
  const pageGap = useStore((s) => s.viewport.pageGap);
  const highDpi = useStore((s) => s.viewport.highDpi);
  const pageOrder = useStore((s) => s.doc?.pageOrder ?? []);
  const pageRotations = useStore((s) => s.doc?.pageRotations ?? {});
  const pageCrops = useStore((s) => s.doc?.pageCrops ?? {});
  const showGrid = useStore((s) => s.viewport.showGrid);
  const setVisibleRange = useStore((s) => s.setVisibleRange);
  const goToPage = useStore((s) => s.goToPage);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number } | null>(null);
  const [pageMetas, setPageMetas] = useState<PageMeta[]>([]);

  // Mouse wheel zoom with Ctrl/Cmd
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const cur = useStore.getState().viewport.zoom;
      const factor = Math.exp(-e.deltaY * 0.005);
      const next = Math.max(0.1, Math.min(64, cur * factor));
      useStore.getState().setZoom(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel as any);
  }, []);

  // Hand/Pan tool: drag the viewport
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const isHand = () => useStore.getState().tool.active === 'hand';
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onDown = (e: MouseEvent) => {
      if (!isHand()) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      el.style.cursor = 'grabbing';
      e.preventDefault();
    };
    const onMove = (e: MouseEvent) => {
      if (!dragging) return;
      el.scrollLeft -= e.clientX - lastX;
      el.scrollTop -= e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => {
      if (dragging) {
        dragging = false;
        el.style.cursor = isHand() ? 'grab' : '';
      }
    };
    el.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      el.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  // Cursor reflects tool
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const unsub = useStore.subscribe(
      (s) => s.tool.active,
      (t) => { el.style.cursor = t === 'hand' ? 'grab' : ''; }
    );
    el.style.cursor = useStore.getState().tool.active === 'hand' ? 'grab' : '';
    return unsub;
  }, []);

  // Measure container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setViewportSize({ width: r.width, height: r.height });
    });
    ro.observe(el);
    const r = el.getBoundingClientRect();
    setViewportSize({ width: r.width, height: r.height });
    return () => ro.disconnect();
  }, []);

  // Probe natural page sizes for each ordered page once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const metas: PageMeta[] = [];
      for (const sourceIdx of pageOrder) {
        if (sourceIdx < 0) {
          metas.push({ pageIndex: sourceIdx, width: 612, height: 792, rotation: 0 });
          continue;
        }
        const size = await doc.pageSize(sourceIdx);
        const additionalRotation = pageRotations[sourceIdx] ?? 0;
        const totalRotation = ((size.rotation + additionalRotation) % 360) as 0 | 90 | 180 | 270;
        const rotated = totalRotation % 180 === 0;
        metas.push({
          pageIndex: sourceIdx,
          width: rotated ? size.width : size.height,
          height: rotated ? size.height : size.width,
          rotation: totalRotation,
          crop: pageCrops[sourceIdx],
        });
      }
      if (!cancelled) setPageMetas(metas);
    })();
    return () => {
      cancelled = true;
    };
  }, [doc, pageOrder, pageRotations]);

  useFitZoom(viewportSize, pageMetas[0] ? { width: pageMetas[0].width, height: pageMetas[0].height } : null);

  // Scroll → current page + visible range
  const layout = useMemo(() => {
    let y = pageGap;
    let x = pageGap;
    return pageMetas.map((m) => {
      // If a crop is set, render the page sized to the crop bounds (not full page).
      const displayW = m.crop ? m.crop.width : m.width;
      const displayH = m.crop ? m.crop.height : m.height;
      const w = displayW * zoom;
      const h = displayH * zoom;
      const top = y;
      const left = x;
      if (mode === 'continuousH') x += w + pageGap;
      else y += h + pageGap;
      return { ...m, top, left, w, h, displayW, displayH };
    });
  }, [pageMetas, zoom, pageGap, mode]);

  const totalHeight = layout.length ? (layout[layout.length - 1]!.top + layout[layout.length - 1]!.h + pageGap) : 0;
  const totalWidth = layout.length ? (layout[layout.length - 1]!.left + layout[layout.length - 1]!.w + pageGap) : 0;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !layout.length) return;
    const onScroll = () => {
      const top = el.scrollTop;
      const bottom = top + el.clientHeight;
      const left = el.scrollLeft;
      const right = left + el.clientWidth;
      let first = -1;
      let last = -1;
      for (let i = 0; i < layout.length; i++) {
        const p = layout[i]!;
        const visible = mode === 'continuousH'
          ? p.left + p.w >= left - 200 && p.left <= right + 200
          : p.top + p.h >= top - 400 && p.top <= bottom + 400;
        if (visible) {
          if (first === -1) first = i;
          last = i;
        }
      }
      if (first !== -1) {
        setVisibleRange([first, last]);
        // Current page = the one occupying the most of the viewport. See
        // pickCurrentPage for why nearest-centre is wrong for pages taller than
        // the viewport (it fights the programmatic-scroll effect below).
        const viewStart = mode === 'continuousH' ? left : top;
        const viewEnd = mode === 'continuousH' ? right : bottom;
        const boxes = layout.map((p) =>
          mode === 'continuousH' ? { start: p.left, size: p.w } : { start: p.top, size: p.h }
        );
        const bestIdx = pickCurrentPage(boxes, viewStart, viewEnd);
        if (bestIdx !== -1) goToPage(bestIdx);
      }
    };
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [layout, mode, setVisibleRange, goToPage]);

  // Programmatic goToPage from store
  const currentPage = useStore((s) => s.viewport.currentPage);
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !layout[currentPage]) return;
    const target = layout[currentPage]!;
    if (mode === 'continuousH') {
      el.scrollTo({ left: target.left - pageGap, behavior: 'instant' as ScrollBehavior });
    } else {
      el.scrollTo({ top: target.top - pageGap, behavior: 'instant' as ScrollBehavior });
    }
  }, [currentPage, layout, mode, pageGap]);

  const range = useStore((s) => s.viewport.visibleRange);

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex-1 bg-canvas overflow-auto relative',
        mode === 'continuousH' ? 'overflow-x-auto overflow-y-hidden' : 'overflow-y-auto overflow-x-auto'
      )}
      data-testid="continuous-viewport"
    >
      <div
        className="relative"
        style={{
          width: mode === 'continuousH' ? totalWidth : 'max-content',
          height: mode === 'continuousH' ? '100%' : totalHeight,
          minHeight: '100%',
          minWidth: '100%',
        }}
      >
        {layout.map((p, i) => {
          const inWindow = i >= Math.max(0, range[0] - 2) && i <= Math.min(layout.length - 1, range[1] + 2);
          return (
            <div
              key={p.pageIndex + ':' + i}
              data-page-index={i}
              data-page-source={p.pageIndex}
              className="absolute"
              style={{
                top: p.top,
                left: mode === 'continuousH' ? p.left : `calc(50% - ${p.w / 2}px)`,
                width: p.w,
                height: p.h,
                overflow: p.crop ? 'hidden' : 'visible',
              }}
            >
              {p.pageIndex < 0 ? (
                <div className="w-full h-full bg-page shadow-page grid place-items-center text-ink-400 text-[12px]">
                  Blank page
                </div>
              ) : inWindow ? (
                <div style={p.crop ? { transform: `translate(${-p.crop.x * zoom}px, ${-p.crop.y * zoom}px)` } : undefined}>
                <PageRenderer
                  doc={doc}
                  pageIndex={p.pageIndex}
                  zoom={zoom}
                  rotation={p.rotation}
                  highDpi={highDpi}
                  className={showGrid ? 'outline outline-1 outline-accent-500/30' : ''}
                >
                  {({ width, height, scale }) => (
                    <>
                      <TextLayer doc={doc} pageIndex={p.pageIndex} zoom={scale} rotation={p.rotation} width={width} height={height} />
                      <TextSelectionHighlight pageIndex={p.pageIndex} scale={scale} />
                      <AnnotationOverlay pageIndex={p.pageIndex} width={width} height={height} scale={scale} />
                      <FormFieldsOverlay pageIndex={p.pageIndex} width={width} height={height} scale={scale} />
                      <RedactionOverlay pageIndex={p.pageIndex} width={width} height={height} scale={scale} />
                      <TextEditOverlay doc={doc} pageIndex={p.pageIndex} width={width} height={height} scale={scale} />
                      <FreeTextEditor pageIndex={p.pageIndex} width={width} height={height} scale={scale} />
                      <ImageEditOverlay doc={doc} pageIndex={p.pageIndex} width={width} height={height} scale={scale} />
                      <InsertImageOverlay pageIndex={p.pageIndex} width={width} height={height} scale={scale} />
                      <TransformHandles pageIndex={p.pageIndex} width={width} height={height} scale={scale} />
                      <CropOverlay pageIndex={p.pageIndex} width={width} height={height} scale={scale} />
                      <MeasureOverlay pageIndex={p.pageIndex} width={width} height={height} scale={scale} />
                    </>
                  )}
                </PageRenderer>
                </div>
              ) : (
                <div className="w-full h-full bg-page/40 shadow-page" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
