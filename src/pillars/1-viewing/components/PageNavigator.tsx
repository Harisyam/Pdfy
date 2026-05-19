import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useStore } from '@/stores';

export function PageNavigator() {
  const currentPage = useStore((s) => s.viewport.currentPage);
  const pageCount = useStore((s) => s.doc?.pageOrder.length ?? 0);
  const goToPage = useStore((s) => s.goToPage);

  return (
    <div className="flex items-center gap-0.5 text-[12px]">
      <button className="p-1.5 hover:bg-ink-700 rounded" onClick={() => goToPage(0)} aria-label="First page" disabled={currentPage === 0}>
        <ChevronsLeft size={14} />
      </button>
      <button className="p-1.5 hover:bg-ink-700 rounded" onClick={() => goToPage(currentPage - 1)} aria-label="Previous page">
        <ChevronLeft size={14} />
      </button>
      <input
        type="number"
        min={1}
        max={Math.max(1, pageCount)}
        value={currentPage + 1}
        onChange={(e) => goToPage(parseInt(e.target.value, 10) - 1)}
        className="w-12 text-center bg-ink-800 border border-ink-700 rounded px-1 py-1 outline-none focus:border-accent-500"
      />
      <span className="text-ink-400 px-1">/ {pageCount}</span>
      <button className="p-1.5 hover:bg-ink-700 rounded" onClick={() => goToPage(currentPage + 1)} aria-label="Next page">
        <ChevronRight size={14} />
      </button>
      <button
        className="p-1.5 hover:bg-ink-700 rounded"
        onClick={() => goToPage(pageCount - 1)}
        aria-label="Last page"
        disabled={currentPage >= pageCount - 1}
      >
        <ChevronsRight size={14} />
      </button>
    </div>
  );
}
