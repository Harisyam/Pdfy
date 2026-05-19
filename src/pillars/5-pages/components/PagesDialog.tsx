import { useState } from 'react';
import { Dialog } from '@/ui/Dialog';
import { Button } from '@/ui/Button';
import { useStore } from '@/stores';
import { splitByRanges, splitEveryN } from '../operations/PageSplitter';
import { mergeDocuments } from '../operations/DocumentMerger';
import { exportCurrentDocument } from '@/core/pdf/exportDocument';
import { Scissors, Combine, FileInput } from 'lucide-react';

type Mode = 'split' | 'merge';

export function PagesDialog({ open, mode, onOpenChange }: { open: boolean; mode: Mode; onOpenChange: (open: boolean) => void }) {
  const doc = useStore((s) => s.doc);
  const toast = useStore((s) => s.toast);
  const [pagesPerFile, setPagesPerFile] = useState(1);
  const [extraFiles, setExtraFiles] = useState<File[]>([]);
  const [working, setWorking] = useState(false);

  if (mode === 'split')
    return (
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        title="Split document"
        description={`Split "${doc?.name ?? ''}" into multiple PDFs.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!doc || working}
              onClick={async () => {
                if (!doc) return;
                setWorking(true);
                try {
                  const blob = await exportCurrentDocument();
                  const parts = await splitEveryN(new Uint8Array(await blob.arrayBuffer()), pagesPerFile, doc.name.replace(/\.pdf$/i, ''));
                  for (const p of parts) {
                    const url = URL.createObjectURL(p.blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = p.name;
                    a.click();
                    await new Promise((r) => setTimeout(r, 80));
                    URL.revokeObjectURL(url);
                  }
                  toast(`Split into ${parts.length} files.`, 'success');
                  onOpenChange(false);
                } catch (e: any) {
                  toast(`Split failed: ${e?.message ?? e}`, 'error');
                } finally {
                  setWorking(false);
                }
              }}
            >
              <Scissors size={12} /> Split
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <label className="block">
            <span className="text-ink-300">Pages per file</span>
            <input
              type="number"
              min={1}
              max={500}
              value={pagesPerFile}
              onChange={(e) => setPagesPerFile(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none"
            />
          </label>
          <div className="text-[12px] text-ink-400">{doc ? `Source has ${doc.pageOrder.length} pages.` : ''}</div>
        </div>
      </Dialog>
    );

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Merge documents"
      description={`Append other PDFs to the end of "${doc?.name ?? ''}".`}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!doc || !extraFiles.length || working}
            onClick={async () => {
              if (!doc) return;
              setWorking(true);
              try {
                const base = await exportCurrentDocument();
                const blobs = await Promise.all(extraFiles.map((f) => f.arrayBuffer()));
                const merged = await mergeDocuments([await base.arrayBuffer(), ...blobs]);
                const url = URL.createObjectURL(merged);
                const a = document.createElement('a');
                a.href = url;
                a.download = doc.name.replace(/\.pdf$/i, '') + '-merged.pdf';
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                toast(`Merged with ${extraFiles.length} files.`, 'success');
                onOpenChange(false);
              } catch (e: any) {
                toast(`Merge failed: ${e?.message ?? e}`, 'error');
              } finally {
                setWorking(false);
              }
            }}
          >
            <Combine size={12} /> Merge
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <input
          type="file"
          accept="application/pdf"
          multiple
          onChange={(e) => setExtraFiles(Array.from(e.target.files ?? []))}
          className="block w-full text-[12px]"
        />
        <ul className="text-[12px] text-ink-300 list-disc pl-4">
          {extraFiles.map((f) => (
            <li key={f.name}>
              {f.name} <span className="text-ink-500">({Math.round(f.size / 1024)} KB)</span>
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  );
}
