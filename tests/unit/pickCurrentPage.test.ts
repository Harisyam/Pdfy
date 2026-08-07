import { describe, expect, it } from 'vitest';

import { pickCurrentPage, type PageBox } from '@/pillars/1-viewing/utils/pickCurrentPage';

/** Builds a uniform stack of pages laid out with a gap, like ContinuousViewport does. */
function stack(count: number, size: number, gap = 16): PageBox[] {
  const pages: PageBox[] = [];
  let start = gap;
  for (let i = 0; i < count; i++) {
    pages.push({ start, size });
    start += size + gap;
  }
  return pages;
}

describe('pickCurrentPage', () => {
  it('returns -1 for an empty document', () => {
    expect(pickCurrentPage([], 0, 800)).toBe(-1);
  });

  it('picks the first page when scrolled to the top', () => {
    const pages = stack(5, 792);
    expect(pickCurrentPage(pages, 0, 900)).toBe(0);
  });

  it('picks the page that fills most of the viewport', () => {
    const pages = stack(5, 792);
    // Viewport straddles pages 0 and 1, but mostly shows page 1.
    const boundary = pages[1]!.start;
    expect(pickCurrentPage(pages, boundary - 100, boundary + 700)).toBe(1);
    // ...and mostly page 0 when the split favours it.
    expect(pickCurrentPage(pages, boundary - 700, boundary + 100)).toBe(0);
  });

  it('keeps the lower index when two pages are equally visible', () => {
    const pages = stack(3, 400, 0);
    // Exactly 200px of page 0 and 200px of page 1.
    expect(pickCurrentPage(pages, 200, 600)).toBe(0);
  });

  /**
   * Regression: pages taller than the viewport.
   *
   * ContinuousViewport scrolls page N's top edge to `start - gap` whenever
   * currentPage changes. The old nearest-centre rule then reported N-1 for tall
   * pages, so PageDown moved forward and immediately snapped back. These cases
   * pin the behaviour that breaks that loop.
   */
  describe('pages taller than the viewport', () => {
    const gap = 16;
    const pageH = 2000;
    const viewH = 900;
    const pages = stack(5, pageH, gap);

    it('reports the page whose top edge was just scrolled into view', () => {
      for (let n = 0; n < pages.length; n++) {
        const scrollTop = pages[n]!.start - gap;
        expect(pickCurrentPage(pages, scrollTop, scrollTop + viewH)).toBe(n);
      }
    });

    it('is a fixed point: re-running on its own scroll position does not move', () => {
      let current = 0;
      // Simulate PageDown: goToPage(1) → programmatic scroll → scroll handler.
      current = 1;
      const scrollTop = pages[current]!.start - gap;
      const reported = pickCurrentPage(pages, scrollTop, scrollTop + viewH);
      expect(reported).toBe(current);
      // Feeding the result back in must not drift.
      const scrollTop2 = pages[reported]!.start - gap;
      expect(pickCurrentPage(pages, scrollTop2, scrollTop2 + viewH)).toBe(reported);
    });

    it('stays on the page while scrolling through its middle', () => {
      const mid = pages[2]!.start + pageH / 2;
      expect(pickCurrentPage(pages, mid - viewH / 2, mid + viewH / 2)).toBe(2);
    });
  });

  it('handles a page exactly the size of the viewport', () => {
    const pages = stack(3, 900, 16);
    const scrollTop = pages[1]!.start - 16;
    expect(pickCurrentPage(pages, scrollTop, scrollTop + 900)).toBe(1);
  });

  it('falls back to the nearest page when the viewport is in a gutter', () => {
    const pages = stack(3, 100, 500);
    // Deep in the gap between page 1 and page 2, touching neither.
    const gutter = pages[1]!.start + 100 + 200;
    expect(pickCurrentPage(pages, gutter, gutter + 50)).toBe(1);
  });

  it('clamps to the last page when scrolled past the end', () => {
    const pages = stack(3, 400);
    const past = pages[2]!.start + 400 + 300;
    expect(pickCurrentPage(pages, past, past + 200)).toBe(2);
  });

  it('works identically on the horizontal axis', () => {
    // The caller projects left/width instead of top/height; the maths is the same.
    const pages = stack(4, 612, 16);
    const scrollLeft = pages[3]!.start - 16;
    expect(pickCurrentPage(pages, scrollLeft, scrollLeft + 500)).toBe(3);
  });
});
