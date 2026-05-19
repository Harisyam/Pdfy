import { useEffect, useState } from 'react';
import { ChevronRight, BookOpen } from 'lucide-react';
import { useStore } from '@/stores';
import type { OutlineNode } from '@/core/pdf/types';
import { cn } from '@/lib/cn';

function Node({ node, depth, onGo }: { node: OutlineNode; depth: number; onGo: (p: number) => void }) {
  const [open, setOpen] = useState(depth < 1);
  const hasKids = node.children.length > 0;
  return (
    <div className="select-none">
      <div
        className="flex items-center gap-1 px-2 py-1 hover:bg-ink-700 rounded cursor-pointer text-[13px]"
        style={{ paddingLeft: 8 + depth * 12 }}
        onClick={() => {
          if (node.pageIndex !== null) onGo(node.pageIndex);
        }}
      >
        {hasKids ? (
          <button
            className="text-ink-300 hover:text-ink-100"
            onClick={(e) => {
              e.stopPropagation();
              setOpen((o) => !o);
            }}
          >
            <ChevronRight size={12} className={cn('transition-transform', open && 'rotate-90')} />
          </button>
        ) : (
          <span className="w-3" />
        )}
        <span className="truncate flex-1">{node.title}</span>
        {node.pageIndex !== null && <span className="text-ink-400 text-[10px]">{node.pageIndex + 1}</span>}
      </div>
      {open && hasKids && (
        <div>
          {node.children.map((c, i) => (
            <Node key={i} node={c} depth={depth + 1} onGo={onGo} />
          ))}
        </div>
      )}
    </div>
  );
}

export function OutlinePanel() {
  const doc = useStore((s) => s.doc);
  const goToPage = useStore((s) => s.goToPage);
  const [outline, setOutline] = useState<OutlineNode[]>([]);

  useEffect(() => {
    if (!doc) return;
    doc.doc.getOutline().then(setOutline);
  }, [doc]);

  if (!doc) return null;

  return (
    <div className="h-full overflow-y-auto py-1">
      {outline.length === 0 ? (
        <div className="text-center text-ink-400 text-sm p-6 flex flex-col items-center gap-2">
          <BookOpen size={28} className="opacity-40" />
          <div>This document has no bookmarks.</div>
        </div>
      ) : (
        outline.map((n, i) => <Node key={i} node={n} depth={0} onGo={goToPage} />)
      )}
    </div>
  );
}
