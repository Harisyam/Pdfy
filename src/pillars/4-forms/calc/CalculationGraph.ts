import type { FormField } from '../types';

/** Build a dependency graph from script bodies referencing other fields via this.getField("name"). */
export function buildDependencyGraph(fields: Record<string, FormField>): Record<string, string[]> {
  const byName = new Map<string, string>();
  for (const f of Object.values(fields)) byName.set(f.name, f.id);
  const graph: Record<string, string[]> = {};
  for (const f of Object.values(fields)) {
    graph[f.id] = [];
    const calc = f.actions?.calculate;
    if (!calc) continue;
    const re = /getField\(\s*['"]([^'"]+)['"]\s*\)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(calc))) {
      const dep = m[1] && byName.get(m[1]);
      if (dep && dep !== f.id) graph[f.id]!.push(dep);
    }
    // also pick up AFSimple_Calculate("OP","a,b,c")
    const afre = /AFSimple_Calculate\(\s*['"][A-Z]+['"]\s*,\s*['"]([^'"]+)['"]\s*\)/g;
    while ((m = afre.exec(calc))) {
      for (const name of (m[1] ?? '').split(',').map((s) => s.trim())) {
        const dep = byName.get(name);
        if (dep && dep !== f.id) graph[f.id]!.push(dep);
      }
    }
  }
  return graph;
}

/** Topological sort. Returns ordered field ids; throws if a cycle exists. */
export function topologicalOrder(graph: Record<string, string[]>): string[] {
  const visited = new Set<string>();
  const onStack = new Set<string>();
  const out: string[] = [];
  function visit(node: string) {
    if (visited.has(node)) return;
    if (onStack.has(node)) throw new Error(`Calculation cycle detected at ${node}`);
    onStack.add(node);
    for (const d of graph[node] ?? []) visit(d);
    onStack.delete(node);
    visited.add(node);
    out.push(node);
  }
  for (const k of Object.keys(graph)) visit(k);
  return out;
}
