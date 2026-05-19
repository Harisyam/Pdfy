import { describe, it, expect } from 'vitest';
import { alignFieldsH, alignFieldsV, distributeFieldsH, matchSize } from '@/pillars/4-forms/align/AlignmentEngine';
import type { TextField } from '@/pillars/4-forms/types';

const mk = (id: string, x: number, y: number, w = 40, h = 20): TextField => ({
  id,
  name: id,
  type: 'text',
  pageIndex: 0,
  rect: { x, y, width: w, height: h },
});

describe('AlignmentEngine', () => {
  it('aligns left edges', () => {
    const out = alignFieldsH([mk('a', 10, 0), mk('b', 50, 0), mk('c', 30, 0)], 'left');
    expect(out.every((f) => f.rect.x === 10)).toBe(true);
  });

  it('aligns vertical centers', () => {
    const out = alignFieldsV([mk('a', 0, 0, 10, 10), mk('b', 0, 50, 10, 20)], 'middle-v');
    const ys = out.map((f) => f.rect.y + f.rect.height / 2);
    expect(ys[0]).toBeCloseTo(ys[1]!, 5);
  });

  it('distributes horizontally with equal gaps', () => {
    const fields = [mk('a', 0, 0, 10), mk('b', 30, 0, 10), mk('c', 100, 0, 10)];
    const out = distributeFieldsH(fields);
    expect(out[0]!.rect.x).toBe(0);
    expect(out[2]!.rect.x).toBe(100);
    const gap1 = out[1]!.rect.x - (out[0]!.rect.x + out[0]!.rect.width);
    const gap2 = out[2]!.rect.x - (out[1]!.rect.x + out[1]!.rect.width);
    expect(gap1).toBeCloseTo(gap2, 5);
  });

  it('matches width to first field', () => {
    const out = matchSize([mk('a', 0, 0, 50, 20), mk('b', 0, 30, 10, 20)], 'width');
    expect(out[1]!.rect.width).toBe(50);
  });
});
