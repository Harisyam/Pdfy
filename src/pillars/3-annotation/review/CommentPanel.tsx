import { useState, useMemo } from 'react';
import { MessageSquare, Reply, CheckCircle2, XCircle, Filter, Download } from 'lucide-react';
import { useStore } from '@/stores';
import type { AnnotationStatus } from '../types/annotation';
import { Button } from '@/ui/Button';
import { exportAnnotationsToXfdf } from '@/pillars/3-annotation/review/CommentExporter';

const STATUS_LABEL: Record<AnnotationStatus, string> = {
  none: 'None',
  accepted: 'Accepted',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  completed: 'Completed',
};

const STATUS_COLOR: Record<AnnotationStatus, string> = {
  none: 'text-ink-300',
  accepted: 'text-emerald-400',
  rejected: 'text-red-400',
  cancelled: 'text-amber-400',
  completed: 'text-accent-300',
};

export function CommentPanel() {
  const doc = useStore((s) => s.doc);
  const annMap = useStore((s) => (doc ? s.annotations.byDoc[doc.id] ?? {} : {}));
  const statuses = useStore((s) => s.comments.statuses);
  const replies = useStore((s) => s.comments.replies);
  const setStatus = useStore((s) => s.setAnnotationStatus);
  const reply = useStore((s) => s.replyToAnnotation);
  const remove = useStore((s) => s.removeAnnotation);
  const filter = useStore((s) => s.annotations.filter);
  const setFilter = useStore((s) => s.setAnnotationFilter);
  const update = useStore((s) => s.updateAnnotation);
  const [draftReply, setDraftReply] = useState<Record<string, string>>({});

  const list = useMemo(() => {
    const all: Array<{ pageIdx: number; a: any }> = [];
    for (const [p, m] of Object.entries(annMap)) {
      for (const a of Object.values(m)) all.push({ pageIdx: parseInt(p, 10), a });
    }
    all.sort((a, b) => a.pageIdx - b.pageIdx || a.a.createdAt - b.a.createdAt);
    return all.filter(({ a }) => {
      if (filter.status && (statuses[a.id] ?? 'none') !== filter.status) return false;
      if (filter.type && a.type !== filter.type) return false;
      if (filter.author && a.author && !a.author.toLowerCase().includes(filter.author.toLowerCase())) return false;
      return true;
    });
  }, [annMap, statuses, filter]);

  if (!doc) return <Empty />;
  if (list.length === 0)
    return (
      <div className="p-3">
        <FilterBar filter={filter} setFilter={setFilter} />
        <Empty />
      </div>
    );

  return (
    <div className="flex flex-col h-full">
      <FilterBar filter={filter} setFilter={setFilter} />
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
        {list.map(({ pageIdx, a }) => {
          const st = statuses[a.id] ?? 'none';
          const repList = replies[a.id] ?? [];
          return (
            <div key={a.id} className="rounded-md border border-ink-700 bg-ink-800/60 p-2.5">
              <div className="flex items-center justify-between mb-1">
                <div className="text-[11px] text-ink-400">
                  Page {pageIdx + 1} • <span className="capitalize">{a.type}</span>
                </div>
                <span className={`text-[10px] ${STATUS_COLOR[st]}`}>{STATUS_LABEL[st]}</span>
              </div>
              {a.type === 'freetext' || a.type === 'sticky' ? (
                <textarea
                  value={a.contents ?? a.text ?? ''}
                  onChange={(e) =>
                    update(a.id, (ann: any) => {
                      if ('text' in ann) ann.text = e.target.value;
                      ann.contents = e.target.value;
                    })
                  }
                  className="w-full bg-ink-900 rounded p-1.5 text-[12px] outline-none border border-ink-700 focus:border-accent-500"
                  rows={2}
                />
              ) : (
                <div className="text-[12px] text-ink-200">{a.contents || '(no comment)'}</div>
              )}

              {repList.length > 0 && (
                <div className="mt-2 space-y-1 border-l-2 border-ink-700 pl-2">
                  {repList.map((r) => (
                    <div key={r.id} className="text-[11px] text-ink-200">
                      <span className="text-accent-400">{r.author}</span>: {r.body}
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-2 flex items-center gap-1">
                <input
                  className="flex-1 bg-ink-900 border border-ink-700 rounded px-2 py-1 text-[11px] outline-none focus:border-accent-500"
                  placeholder="Reply..."
                  value={draftReply[a.id] ?? ''}
                  onChange={(e) => setDraftReply((d) => ({ ...d, [a.id]: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && draftReply[a.id]?.trim()) {
                      reply(a.id, draftReply[a.id]!.trim(), 'You');
                      setDraftReply((d) => ({ ...d, [a.id]: '' }));
                    }
                  }}
                />
                <button
                  title="Reply"
                  className="p-1 hover:bg-ink-700 rounded text-ink-300"
                  onClick={() => {
                    const body = draftReply[a.id]?.trim();
                    if (body) {
                      reply(a.id, body, 'You');
                      setDraftReply((d) => ({ ...d, [a.id]: '' }));
                    }
                  }}
                >
                  <Reply size={12} />
                </button>
                <button title="Accept" className="p-1 hover:bg-emerald-700 rounded text-emerald-400" onClick={() => setStatus(a.id, 'accepted')}>
                  <CheckCircle2 size={12} />
                </button>
                <button title="Reject" className="p-1 hover:bg-red-700 rounded text-red-400" onClick={() => setStatus(a.id, 'rejected')}>
                  <XCircle size={12} />
                </button>
                <button title="Delete" className="p-1 hover:bg-red-700 rounded text-ink-400" onClick={() => remove(a.id)}>
                  ×
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="p-2 border-t border-ink-700 flex gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={async () => {
            const blob = await exportAnnotationsToXfdf();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${doc.name.replace(/\.pdf$/i, '')}-annotations.xfdf`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
        >
          <Download size={12} /> Export XFDF
        </Button>
      </div>
    </div>
  );
}

function FilterBar({
  filter,
  setFilter,
}: {
  filter: { author?: string; status?: AnnotationStatus; type?: string };
  setFilter: (f: any) => void;
}) {
  return (
    <div className="px-3 py-2 border-b border-ink-700 flex items-center gap-1 text-[11px]">
      <Filter size={11} className="text-ink-400" />
      <select
        className="bg-ink-800 border border-ink-700 rounded px-1 py-0.5 text-[11px]"
        value={filter.status ?? ''}
        onChange={(e) => setFilter({ status: e.target.value || undefined })}
      >
        <option value="">All statuses</option>
        <option value="none">None</option>
        <option value="accepted">Accepted</option>
        <option value="rejected">Rejected</option>
        <option value="completed">Completed</option>
        <option value="cancelled">Cancelled</option>
      </select>
      <input
        type="text"
        className="bg-ink-800 border border-ink-700 rounded px-1.5 py-0.5 text-[11px] flex-1"
        placeholder="Filter by type"
        value={filter.type ?? ''}
        onChange={(e) => setFilter({ type: e.target.value || undefined })}
      />
    </div>
  );
}

function Empty() {
  return (
    <div className="text-center text-ink-400 text-sm p-6 flex flex-col items-center gap-2">
      <MessageSquare size={26} className="opacity-40" />
      <div>No comments yet.</div>
      <div className="text-[11px]">Pick an annotation tool from the rail to add one.</div>
    </div>
  );
}
