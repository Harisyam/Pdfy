import { useState } from 'react';
import { Dialog } from '@/ui/Dialog';
import { Button } from '@/ui/Button';
import { useStore } from '@/stores';
import { PdfDocument } from '@/core/pdf/PdfDocument';
import { diffDocuments, type PageDiff } from './DocumentDiffer';
import { newId } from '@/lib/id';

export function CompareDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const doc = useStore((s) => s.doc);
  const toast = useStore((s) => s.toast);
  const [other, setOther] = useState<File | null>(null);
  const [diffs, setDiffs] = useState<PageDiff[] | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!doc || !other) return;
    setBusy(true);
    try {
      const bytes = new Uint8Array(await other.arrayBuffer());
      const otherDoc = await PdfDocument.open(newId('cmp'), bytes);
      const result = await diffDocuments(doc.doc, otherDoc);
      setDiffs(result);
      await otherDoc.destroy().catch(() => undefined);
      toast(`Compared ${result.length} pages.`, 'success');
    } catch (e: any) {
      toast(`Compare failed: ${e?.message ?? e}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Compare documents"
      description={`Diff "${doc?.name ?? ''}" against another PDF.`}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button variant="primary" disabled={!other || busy} onClick={run}>
            {busy ? 'Comparing…' : 'Compare'}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <input type="file" accept="application/pdf" onChange={(e) => setOther(e.target.files?.[0] ?? null)} className="block w-full text-[12px]" />
        {diffs && (
          <div className="mt-2 max-h-80 overflow-y-auto border border-ink-700 rounded">
            <table className="w-full text-[12px]">
              <thead className="bg-ink-800 sticky top-0">
                <tr>
                  <th className="px-2 py-1 text-left">Page</th>
                  <th className="px-2 py-1 text-left">Match</th>
                  <th className="px-2 py-1 text-left">Diff ratio</th>
                  <th className="px-2 py-1 text-left">Added</th>
                  <th className="px-2 py-1 text-left">Removed</th>
                </tr>
              </thead>
              <tbody>
                {diffs.map((d) => (
                  <tr key={d.pageIndex} className="border-t border-ink-700">
                    <td className="px-2 py-1">{d.pageIndex + 1}</td>
                    <td className="px-2 py-1">{d.same ? '✓ same' : '✗ different'}</td>
                    <td className="px-2 py-1">{Math.round(d.textDiffRatio * 100)}%</td>
                    <td className="px-2 py-1 text-emerald-400 truncate max-w-[200px]">{d.addedTokens.join(' ')}</td>
                    <td className="px-2 py-1 text-red-400 truncate max-w-[200px]">{d.removedTokens.join(' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Dialog>
  );
}
