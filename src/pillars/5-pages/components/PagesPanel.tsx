import { useState } from 'react';
import { Button } from '@/ui/Button';
import { Scissors, Combine, RotateCw, RotateCcw, Trash2, Crop, FilePlus2, ListOrdered, Wand2 } from 'lucide-react';
import { useStore } from '@/stores';
import { PagesDialog } from './PagesDialog';
import { detectContentBounds, autoTrimAllPages } from '../operations/AutoTrim';

export function PagesPanel() {
  const doc = useStore((s) => s.doc);
  const rotatePage = useStore((s) => s.rotatePage);
  const deletePages = useStore((s) => s.deletePages);
  const undoDelete = useStore((s) => s.undoDelete);
  const setActive = useStore((s) => s.setActiveTool);
  const cur = useStore((s) => s.viewport.currentPage);
  const [dialog, setDialog] = useState<null | 'split' | 'merge'>(null);

  if (!doc) return <div className="p-4 text-center text-ink-400 text-sm">Open a PDF.</div>;
  const sourceIdx = doc.pageOrder[cur] ?? -1;

  return (
    <div className="p-3 space-y-3 text-[12px]">
      <div className="text-ink-300">
        Current page <span className="text-ink-100 font-medium">{cur + 1}</span> of {doc.pageOrder.length}.
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button size="sm" variant="secondary" disabled={sourceIdx < 0} onClick={() => rotatePage(sourceIdx, -90)}>
          <RotateCcw size={12} /> Rotate left
        </Button>
        <Button size="sm" variant="secondary" disabled={sourceIdx < 0} onClick={() => rotatePage(sourceIdx, 90)}>
          <RotateCw size={12} /> Rotate right
        </Button>
        <Button size="sm" variant="secondary" disabled={sourceIdx < 0} onClick={() => deletePages([sourceIdx])}>
          <Trash2 size={12} /> Delete page
        </Button>
        <Button size="sm" variant="ghost" onClick={undoDelete}>
          Restore deleted
        </Button>
      </div>
      <div className="h-px bg-ink-700 my-2" />
      <div className="grid grid-cols-1 gap-2">
        <Button size="sm" variant="secondary" onClick={() => setDialog('split')}>
          <Scissors size={12} /> Split document
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setDialog('merge')}>
          <Combine size={12} /> Merge with another PDF
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setActive('crop')}>
          <Crop size={12} /> Crop tool
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={async () => {
            const s = useStore.getState();
            const d = s.doc;
            if (!d || sourceIdx < 0) return;
            s.toast('Detecting content bounds…', 'info');
            const b = await detectContentBounds(d.doc, sourceIdx);
            if (b) {
              s.setPageCrop(sourceIdx, b);
              s.toast(`Trimmed white margins on page ${cur + 1}.`, 'success');
            } else {
              s.toast('Page is empty, nothing to trim.', 'warn');
            }
          }}
        >
          <Wand2 size={12} /> Auto-trim this page
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={async () => {
            const s = useStore.getState();
            const d = s.doc;
            if (!d) return;
            s.toast('Auto-trimming all pages…', 'info');
            const n = await autoTrimAllPages(d.doc, s.setPageCrop);
            s.toast(`Auto-trimmed ${n} page(s).`, 'success');
          }}
        >
          <Wand2 size={12} /> Auto-trim ALL pages
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            const s = useStore.getState();
            s.insertBlankPage(cur + 1);
            s.toast(`Inserted blank page after page ${cur + 1}.`, 'success');
          }}
        >
          <FilePlus2 size={12} /> Insert blank after current
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            const pad = (n: number) => String(n).padStart(2, '0');
            const newOrder = doc.pageOrder.slice().sort((a, b) => a - b);
            useStore.getState().reorderPages(newOrder);
            useStore.getState().toast('Restored natural page order.', 'success');
          }}
        >
          <ListOrdered size={12} /> Reset order
        </Button>
      </div>

      {dialog && <PagesDialog open mode={dialog} onOpenChange={(o) => !o && setDialog(null)} />}
    </div>
  );
}
