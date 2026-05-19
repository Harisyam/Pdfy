import { useState } from 'react';
import { Button } from '@/ui/Button';
import { Scissors, Combine, RotateCw, RotateCcw, Trash2, Crop, FilePlus2, ListOrdered } from 'lucide-react';
import { useStore } from '@/stores';
import { PagesDialog } from './PagesDialog';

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
          onClick={() => {
            // Insert blank page
            // We simply trigger reorder/insertion via store: append a blank slot by recreating order with a null-like marker is complex.
            // For now: surface that this command will be wired with mupdf engine; v1 supports rotate/delete/reorder.
            useStore.getState().toast('Insert blank page is available in the Pages dialog (coming next).', 'info');
          }}
        >
          <FilePlus2 size={12} /> Insert blank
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
