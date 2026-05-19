import { describe, it, expect } from 'vitest';
import { LRUCache } from '@/lib/lru';

describe('LRUCache', () => {
  it('evicts oldest entry when over capacity', () => {
    const evicted: [string, number][] = [];
    const c = new LRUCache<string, number>(2, (k, v) => evicted.push([k, v]));
    c.set('a', 1);
    c.set('b', 2);
    c.set('c', 3);
    expect(c.has('a')).toBe(false);
    expect(c.has('b')).toBe(true);
    expect(c.has('c')).toBe(true);
    expect(evicted).toEqual([['a', 1]]);
  });

  it('re-orders on get', () => {
    const c = new LRUCache<string, number>(2);
    c.set('a', 1);
    c.set('b', 2);
    c.get('a');
    c.set('c', 3);
    expect(c.has('a')).toBe(true);
    expect(c.has('b')).toBe(false);
  });
});
