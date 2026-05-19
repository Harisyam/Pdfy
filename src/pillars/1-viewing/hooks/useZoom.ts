import { useCallback } from 'react';
import { useStore } from '@/stores';

const STEPS = [0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64];

export function useZoom() {
  const zoom = useStore((s) => s.viewport.zoom);
  const setZoom = useStore((s) => s.setZoom);
  const setFit = useStore((s) => s.setFit);
  const fit = useStore((s) => s.viewport.fit);

  const zoomIn = useCallback(() => {
    const next = STEPS.find((s) => s > zoom + 1e-6) ?? 64;
    setZoom(next);
  }, [zoom, setZoom]);

  const zoomOut = useCallback(() => {
    const reversed = [...STEPS].reverse();
    const next = reversed.find((s) => s < zoom - 1e-6) ?? 0.1;
    setZoom(next);
  }, [zoom, setZoom]);

  const setFitToPage = useCallback(() => setFit('page'), [setFit]);
  const setFitToWidth = useCallback(() => setFit('width'), [setFit]);

  return { zoom, fit, setZoom, zoomIn, zoomOut, setFitToPage, setFitToWidth };
}
