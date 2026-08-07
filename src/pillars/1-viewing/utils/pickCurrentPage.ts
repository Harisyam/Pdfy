/**
 * Chooses which page the viewport is "on", given the laid-out page boxes and the
 * currently visible scroll window.
 *
 * Uses greatest visible area rather than nearest centre. Nearest-centre breaks
 * whenever a page is taller (or wider) than the viewport: scrolling page N's
 * leading edge to the viewport edge puts N's centre *outside* the window while
 * N-1's centre may still be nearer to it, so the reader reports N-1. Because
 * `ContinuousViewport` also scrolls programmatically whenever `currentPage`
 * changes, that disagreement forms a feedback loop — pressing PageDown moved to
 * page N, the scroll handler reported N-1, and the view snapped straight back.
 *
 * Greatest-visible-area has no such disagreement: the page occupying the most
 * on-screen pixels is the one the user is looking at, and scrolling a page's
 * leading edge to the viewport edge always makes that page the winner. The loop
 * therefore settles on a fixed point after one pass.
 */

export interface PageBox {
  /** Offset of the page's leading edge along the scroll axis. */
  start: number;
  /** Extent of the page along the scroll axis. */
  size: number;
}

/**
 * @param pages   Page boxes projected onto the scroll axis, in document order.
 * @param viewStart Scroll offset of the viewport's leading edge.
 * @param viewEnd   Scroll offset of the viewport's trailing edge.
 * @returns Index of the current page, or -1 when there is nothing to pick from.
 */
export function pickCurrentPage(pages: PageBox[], viewStart: number, viewEnd: number): number {
  if (!pages.length) return -1;

  let bestIdx = -1;
  let bestOverlap = -1;

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i]!;
    const overlap = Math.min(p.start + p.size, viewEnd) - Math.max(p.start, viewStart);
    // Strictly greater keeps the lowest index on a tie, which matches reading order.
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      bestIdx = i;
    }
  }

  // Every page is off-screen (e.g. scrolled into the trailing gutter). Fall back
  // to the page nearest the viewport rather than reporting nothing.
  if (bestOverlap <= 0) {
    let nearestIdx = 0;
    let nearestDist = Infinity;
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i]!;
      const dist = p.start > viewEnd ? p.start - viewEnd : viewStart - (p.start + p.size);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIdx = i;
      }
    }
    return nearestIdx;
  }

  return bestIdx;
}
