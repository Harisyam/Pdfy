import { useEffect, useRef, useState } from 'react';
import { Search, X, ChevronUp, ChevronDown } from 'lucide-react';
import { useStore } from '@/stores';

interface Match {
  pageIndex: number;
  start: number;
  text: string;
}

export function FindBar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const doc = useStore((s) => s.doc);
  const goToPage = useStore((s) => s.goToPage);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<Match[]>([]);
  const [cursor, setCursor] = useState(0);
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!doc || !query) {
      setMatches([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    (async () => {
      const out: Match[] = [];
      const needle = query.toLowerCase();
      for (let pi = 0; pi < doc.doc.pageCount; pi++) {
        if (cancelled) return;
        try {
          const page = await doc.doc.getPage(pi);
          const tc = await page.getTextContent();
          const pageText = (tc.items as any[]).map((it) => it.str).join(' ').toLowerCase();
          let idx = pageText.indexOf(needle);
          while (idx !== -1) {
            out.push({ pageIndex: pi, start: idx, text: query });
            idx = pageText.indexOf(needle, idx + needle.length);
          }
        } catch {
          /* skip */
        }
      }
      if (cancelled) return;
      setMatches(out);
      setCursor(0);
      setSearching(false);
      if (out.length) goToPage(out[0]!.pageIndex);
    })();
    return () => {
      cancelled = true;
    };
  }, [doc, query, goToPage]);

  const next = () => {
    if (!matches.length) return;
    const n = (cursor + 1) % matches.length;
    setCursor(n);
    goToPage(matches[n]!.pageIndex);
  };
  const prev = () => {
    if (!matches.length) return;
    const n = (cursor - 1 + matches.length) % matches.length;
    setCursor(n);
    goToPage(matches[n]!.pageIndex);
  };

  if (!open) return null;
  return (
    <div className="fixed top-12 right-4 z-50 bg-ink-900 border border-ink-700 rounded-lg shadow-2xl px-3 py-2 flex items-center gap-2 animate-slide-up">
      <Search size={14} className="text-ink-400" />
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Find in document"
        className="bg-ink-800 border border-ink-700 rounded px-2 py-1 text-[12px] outline-none focus:border-accent-500 w-60"
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.shiftKey ? prev : next)();
          if (e.key === 'Escape') onClose();
        }}
      />
      <span className="text-[11px] text-ink-400 min-w-[60px]">
        {searching ? 'Searching…' : matches.length ? `${cursor + 1} / ${matches.length}` : 'no matches'}
      </span>
      <button onClick={prev} className="p-1 hover:bg-ink-700 rounded text-ink-300" disabled={!matches.length} title="Previous (Shift+Enter)">
        <ChevronUp size={14} />
      </button>
      <button onClick={next} className="p-1 hover:bg-ink-700 rounded text-ink-300" disabled={!matches.length} title="Next (Enter)">
        <ChevronDown size={14} />
      </button>
      <button onClick={onClose} className="p-1 hover:bg-ink-700 rounded text-ink-300" title="Close (Esc)">
        <X size={14} />
      </button>
    </div>
  );
}
