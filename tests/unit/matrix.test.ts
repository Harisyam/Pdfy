import { describe, it, expect } from 'vitest';
import { compose, translate, scale, rotate, apply, invert, identity } from '@/core/geometry/Matrix';

describe('Matrix', () => {
  it('compose with identity is identity', () => {
    const m = translate(10, 20);
    expect(compose(m, identity)).toEqual(m);
  });
  it('translate then scale moves and scales a point', () => {
    const m = compose(translate(5, 0), scale(2));
    const [x, y] = apply(m, 1, 1);
    // translate first: (1+5, 1+0) = (6, 1); scale 2: (12, 2)
    expect(x).toBe(12);
    expect(y).toBe(2);
  });
  it('invert(rotate(theta)) ~ rotate(-theta)', () => {
    const m = rotate(Math.PI / 3);
    const inv = invert(m);
    const out = compose(m, inv);
    expect(out.a).toBeCloseTo(1, 6);
    expect(out.d).toBeCloseTo(1, 6);
    expect(out.b).toBeCloseTo(0, 6);
    expect(out.c).toBeCloseTo(0, 6);
  });
});
