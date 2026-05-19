import { runFieldScript } from './QuickJsSandbox';
import { buildDependencyGraph, topologicalOrder } from './CalculationGraph';
import { useStore } from '@/stores';

export async function recomputeAllCalculations() {
  const state = useStore.getState();
  const { fields, values } = state.forms;
  const graph = buildDependencyGraph(fields);
  let order: string[];
  try {
    order = topologicalOrder(graph);
  } catch (e: any) {
    state.toast(e?.message ?? 'Calculation cycle', 'error');
    return;
  }
  for (const id of order) {
    const f = fields[id];
    if (!f?.actions?.calculate) continue;
    const result = await runFieldScript(f.actions.calculate, id, { fields, values });
    if (result !== null) state.setFieldValue(id, String(result));
  }
}
