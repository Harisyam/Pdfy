export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const Rect = {
  empty: (): Rect => ({ x: 0, y: 0, width: 0, height: 0 }),

  contains(r: Rect, px: number, py: number) {
    return px >= r.x && py >= r.y && px <= r.x + r.width && py <= r.y + r.height;
  },

  intersects(a: Rect, b: Rect) {
    return !(b.x > a.x + a.width || b.x + b.width < a.x || b.y > a.y + a.height || b.y + b.height < a.y);
  },

  union(a: Rect, b: Rect): Rect {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    const x2 = Math.max(a.x + a.width, b.x + b.width);
    const y2 = Math.max(a.y + a.height, b.y + b.height);
    return { x, y, width: x2 - x, height: y2 - y };
  },

  fromTwoPoints(x1: number, y1: number, x2: number, y2: number): Rect {
    return {
      x: Math.min(x1, x2),
      y: Math.min(y1, y2),
      width: Math.abs(x2 - x1),
      height: Math.abs(y2 - y1),
    };
  },
};
