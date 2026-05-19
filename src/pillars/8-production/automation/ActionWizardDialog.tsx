import { useState } from 'react';
import { Dialog } from '@/ui/Dialog';
import { Button } from '@/ui/Button';
import { useStore } from '@/stores';
import { exportCurrentDocument } from '@/core/pdf/exportDocument';
import { listRecipes, saveRecipe, deleteRecipe, runRecipe, type Recipe, type ActionStep } from './ActionWizard';
import { newId } from '@/lib/id';
import { Plus, Play, Save, Trash2 } from 'lucide-react';

const STEP_TEMPLATES: ActionStep[] = [
  { kind: 'header', config: { template: 'Page <<Page#>> of <<N>>', position: 'top-center' } },
  { kind: 'footer', config: { template: '<<Date: YYYY-MM-DD>>', position: 'bottom-right' } },
  { kind: 'watermark', config: { text: 'DRAFT', opacity: 0.2, rotation: -30 } },
  { kind: 'bates', config: { prefix: 'PDFY-', digits: 6 } },
  { kind: 'pdfa', level: '1B' },
];

export function ActionWizardDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const doc = useStore((s) => s.doc);
  const toast = useStore((s) => s.toast);
  const [recipes, setRecipes] = useState<Recipe[]>(() => listRecipes());
  const [recipe, setRecipe] = useState<Recipe>(() => ({ id: newId('rec'), name: 'Untitled recipe', steps: [] }));
  const [busy, setBusy] = useState(false);

  function addStep(s: ActionStep) {
    setRecipe((r) => ({ ...r, steps: [...r.steps, s] }));
  }
  function removeStep(i: number) {
    setRecipe((r) => ({ ...r, steps: r.steps.filter((_, idx) => idx !== i) }));
  }

  async function run() {
    if (!doc) return;
    setBusy(true);
    try {
      const src = await exportCurrentDocument();
      const result = await runRecipe(await src.arrayBuffer(), recipe, doc.name);
      if (Array.isArray(result)) {
        for (const part of result) {
          const url = URL.createObjectURL(part.blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = part.name;
          a.click();
          await new Promise((r) => setTimeout(r, 80));
          URL.revokeObjectURL(url);
        }
      } else {
        const url = URL.createObjectURL(result);
        const a = document.createElement('a');
        a.href = url;
        a.download = doc.name.replace(/\.pdf$/i, '') + '-recipe.pdf';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      toast(`Recipe "${recipe.name}" complete (${recipe.steps.length} steps).`, 'success');
      onOpenChange(false);
    } catch (e: any) {
      toast(`Recipe failed: ${e?.message ?? e}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Action Wizard"
      description="Chain operations into a reusable batch recipe."
      size="lg"
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              saveRecipe(recipe);
              setRecipes(listRecipes());
              toast('Recipe saved.', 'success');
            }}
          >
            <Save size={12} /> Save
          </Button>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!doc || !recipe.steps.length || busy} onClick={run}>
            <Play size={12} /> {busy ? 'Running…' : 'Run'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <input
            value={recipe.name}
            onChange={(e) => setRecipe((r) => ({ ...r, name: e.target.value }))}
            className="w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none focus:border-accent-500 mb-2"
          />
          <div className="text-[11px] uppercase tracking-wider text-ink-400 mb-1">Steps</div>
          {recipe.steps.length === 0 && <div className="text-ink-500 text-[12px]">No steps yet.</div>}
          <ol className="space-y-1">
            {recipe.steps.map((s, i) => (
              <li key={i} className="flex items-center justify-between rounded border border-ink-700 bg-ink-800 px-2 py-1 text-[12px]">
                <span>
                  <span className="text-ink-400">{i + 1}.</span> <span className="font-medium">{s.kind}</span>
                </span>
                <button className="text-ink-400 hover:text-red-400" onClick={() => removeStep(i)}>
                  <Trash2 size={11} />
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wider text-ink-400 mb-1">Add step</div>
          <div className="space-y-1">
            {STEP_TEMPLATES.map((s, i) => (
              <button key={i} onClick={() => addStep(s)} className="w-full text-left rounded border border-ink-700 bg-ink-800 hover:border-accent-400 px-2 py-1 text-[12px]">
                <Plus size={10} className="inline mr-1" /> {s.kind}
              </button>
            ))}
          </div>
          <div className="text-[11px] uppercase tracking-wider text-ink-400 mt-3 mb-1">Saved recipes</div>
          <ul className="space-y-1">
            {recipes.length === 0 && <li className="text-ink-500 text-[12px]">No recipes saved.</li>}
            {recipes.map((r) => (
              <li key={r.id} className="flex items-center justify-between text-[12px]">
                <button className="text-accent-300 hover:underline" onClick={() => setRecipe(r)}>
                  {r.name} <span className="text-ink-500">({r.steps.length})</span>
                </button>
                <button
                  className="text-ink-400 hover:text-red-400"
                  onClick={() => {
                    deleteRecipe(r.id);
                    setRecipes(listRecipes());
                  }}
                >
                  <Trash2 size={11} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Dialog>
  );
}
