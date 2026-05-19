import { describe, it, expect } from 'vitest';
import { buildDependencyGraph, topologicalOrder } from '@/pillars/4-forms/calc/CalculationGraph';
import type { TextField } from '@/pillars/4-forms/types';

const mk = (id: string, name: string, calc?: string): TextField => ({
  id,
  name,
  type: 'text',
  pageIndex: 0,
  rect: { x: 0, y: 0, width: 10, height: 10 },
  actions: calc ? { calculate: calc } : undefined,
});

describe('CalculationGraph', () => {
  it('detects direct getField dependencies', () => {
    const fields = {
      a: mk('a', 'a'),
      b: mk('b', 'b'),
      sum: mk('sum', 'sum', 'event.value = this.getField("a").value + this.getField("b").value'),
    };
    const g = buildDependencyGraph(fields);
    expect(g.sum?.sort()).toEqual(['a', 'b']);
  });

  it('detects AFSimple_Calculate references', () => {
    const fields = {
      a: mk('a', 'a'),
      b: mk('b', 'b'),
      sum: mk('sum', 'sum', 'AFSimple_Calculate("SUM", "a,b");'),
    };
    const g = buildDependencyGraph(fields);
    expect(g.sum?.sort()).toEqual(['a', 'b']);
  });

  it('topological order places deps first', () => {
    const g = { a: [], b: [], sum: ['a', 'b'], total: ['sum'] };
    const order = topologicalOrder(g);
    expect(order.indexOf('sum')).toBeGreaterThan(order.indexOf('a'));
    expect(order.indexOf('total')).toBeGreaterThan(order.indexOf('sum'));
  });

  it('throws on cycles', () => {
    const g = { a: ['b'], b: ['a'] };
    expect(() => topologicalOrder(g)).toThrow();
  });
});
