import { useStore } from '@/stores';
import { Button } from '@/ui/Button';
import { ScanLine, ShieldCheck, Trash2 } from 'lucide-react';

export function RedactionPanel() {
  const setActive = useStore((s) => s.setActiveTool);
  const markers = useStore((s) => s.security.redactionMarkers);
  const unmark = useStore((s) => s.unmarkRedaction);
  const toast = useStore((s) => s.toast);

  return (
    <div className="p-3 space-y-3 text-[12px]">
      <p className="text-ink-300">
        Pick the redact tool, then draw rectangles over content to mark for removal. On Save, marked areas are overlaid with opaque black.
        True byte-level stream wiping is performed when MuPDF WASM is loaded (Phase 7).
      </p>
      <Button size="sm" variant="primary" onClick={() => setActive('redact')}>
        <ScanLine size={12} /> Activate redact tool
      </Button>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          toast('All marked redactions will be applied on Save.', 'info');
        }}
      >
        <ShieldCheck size={12} /> Apply on save
      </Button>

      <div className="mt-2 text-[11px] uppercase tracking-wider text-ink-400">Marks ({markers.length})</div>
      <ul className="space-y-1 text-[11px]">
        {markers.map((m) => (
          <li key={m.id} className="flex items-center justify-between rounded bg-ink-800 px-2 py-1 border border-ink-700">
            <span>
              Page {m.pageIndex + 1} — {Math.round(m.rect.width)}×{Math.round(m.rect.height)}
            </span>
            <button onClick={() => unmark(m.id)} className="text-ink-300 hover:text-red-400">
              <Trash2 size={11} />
            </button>
          </li>
        ))}
        {markers.length === 0 && <li className="text-ink-400">No marks yet.</li>}
      </ul>
    </div>
  );
}
