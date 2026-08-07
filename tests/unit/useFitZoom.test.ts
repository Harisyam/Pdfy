import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { useFitZoom } from '@/pillars/1-viewing/hooks/useFitZoom';
import { useStore } from '@/stores';

function setViewport(partial: Partial<ReturnType<typeof useStore.getState>['viewport']>) {
  useStore.setState({
    viewport: {
      ...useStore.getState().viewport,
      ...partial,
    },
  });
}

describe('useFitZoom', () => {
  beforeEach(() => {
    setViewport({ fit: 'page', pageGap: 16, zoom: 1 });
  });

  it('fits width on a normal viewport', () => {
    setViewport({ fit: 'width' });
    renderHook(() => useFitZoom({ width: 800, height: 600 }, { width: 612, height: 792 }));
    expect(useStore.getState().viewport.zoom).toBeCloseTo(768 / 612, 4);
  });

  it('fits width on a narrow viewport', () => {
    setViewport({ fit: 'width' });
    renderHook(() => useFitZoom({ width: 300, height: 400 }, { width: 612, height: 792 }));
    expect(useStore.getState().viewport.zoom).toBeCloseTo(268 / 612, 4);
  });

  it('caps fit-width on ultrawide viewports', () => {
    setViewport({ fit: 'width' });
    renderHook(() => useFitZoom({ width: 4000, height: 1000 }, { width: 612, height: 792 }));
    expect(useStore.getState().viewport.zoom).toBe(2.5);
  });

  it('fits whole page using the smaller dimension', () => {
    renderHook(() => useFitZoom({ width: 800, height: 600 }, { width: 612, height: 792 }));
    const expected = Math.min(768 / 612, (600 - 16 - 32) / 792);
    expect(useStore.getState().viewport.zoom).toBeCloseTo(expected, 4);
  });

  it('fits page in a narrow container', () => {
    renderHook(() => useFitZoom({ width: 200, height: 1000 }, { width: 612, height: 792 }));
    const expected = Math.min(168 / 612, 952 / 792);
    expect(useStore.getState().viewport.zoom).toBeCloseTo(expected, 4);
  });

  it('fits an unusually tall page', () => {
    renderHook(() => useFitZoom({ width: 800, height: 600 }, { width: 100, height: 2000 }));
    const expected = Math.min(768 / 100, 552 / 2000);
    expect(useStore.getState().viewport.zoom).toBeCloseTo(expected, 4);
  });

  it('does not change zoom in custom mode', () => {
    setViewport({ fit: 'custom', zoom: 2 });
    renderHook(() => useFitZoom({ width: 800, height: 600 }, { width: 612, height: 792 }));
    expect(useStore.getState().viewport.zoom).toBe(2);
  });

  it('does nothing when viewport or page dimensions are missing', () => {
    setViewport({ fit: 'width', zoom: 1.5 });
    renderHook(() => useFitZoom(null, { width: 612, height: 792 }));
    expect(useStore.getState().viewport.zoom).toBe(1.5);
    renderHook(() => useFitZoom({ width: 800, height: 600 }, null));
    expect(useStore.getState().viewport.zoom).toBe(1.5);
  });
});
