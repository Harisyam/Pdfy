import { LRUCache } from '@/lib/lru';

export interface RenderedPage {
  pageIndex: number;
  bitmap: ImageBitmap;
  scale: number;
  width: number;
  height: number;
  ts: number;
}

const evictBitmap = (_k: string, v: RenderedPage) => {
  try {
    v.bitmap.close();
  } catch {
    /* noop */
  }
};

// Capacity tuned for 8-12 pages at typical viewport. Eviction frees the bitmap.
export const pageCache = new LRUCache<string, RenderedPage>(24, evictBitmap);

export function pageCacheKey(docId: string, pageIndex: number, scale: number) {
  return `${docId}:${pageIndex}:${scale.toFixed(3)}`;
}
