import { useEffect } from 'react';
import { useStore } from '@/stores';

export function useFitZoom(viewportSize: { width: number; height: number } | null, firstPage: { width: number; height: number } | null) {
  const fit = useStore((s) => s.viewport.fit);
  const setZoom = useStore((s) => {
    return (z: number) => {
      // Direct set without flipping fit back to custom
      useStore.setState((st) => {
        st.viewport.zoom = Math.max(0.1, Math.min(64, z));
      });
    };
  });
  const pageGap = useStore((s) => s.viewport.pageGap);

  useEffect(() => {
    if (!viewportSize || !firstPage || fit === 'custom') return;
    const padding = 32;
    if (fit === 'width') {
      const z = (viewportSize.width - padding) / firstPage.width;
      setZoom(z);
    } else if (fit === 'page') {
      const zw = (viewportSize.width - padding) / firstPage.width;
      const zh = (viewportSize.height - pageGap - padding) / firstPage.height;
      setZoom(Math.min(zw, zh));
    }
  }, [viewportSize, firstPage, fit, pageGap, setZoom]);
}
