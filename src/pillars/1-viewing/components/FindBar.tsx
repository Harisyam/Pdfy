import { useEffect, useRef, useState } from 'react';
import { Search, X, ChevronUp, ChevronDown, Replace } from 'lucide-react';
import { useStore } from '@/stores';

interface Match {
  pageIndex: number;
  start: number;
  text: string;
}

export function FindBar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const doc = useStore((s) => s.doc);
  const goToPage = useStore((s) => s.goToPage);
  const addTextEdit = useStore((s) => s.addTextEdit);
  const toast = useStore((s) => s.toast);
  const [query, setQuery] = useState('');
  const [replaceValue, setReplaceValue] = useState('');
  const [showReplace, setShowReplace] = useState(false);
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
          for (const it of tc.items as any[]) {
            const t = (it.str ?? '').toLowerCase();
            let i = t.indexOf(needle);
            while (i !== -1) {
              out.push({ pageIndex: pi, start: i, text: it.str });
              i = t.indexOf(needle, i + needle.length);
            }
          }
        } catch { /* skip */ }
      }
      if (cancelled) return;
      setMatches(out);
      setCursor(0);
      setSearching(false);
      if (out.length) goToPage(out[0]!.pageIndex);
    })();
    return () => { cancelled = true; };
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

  function replaceOne() {
    if (!matches[cursor] || !replaceValue) return;
    const m = matches[cursor]!;
    addTextEdit(m.pageIndex, m.text, replaceValue);
    toast(`Replaced 1 occurrence on page ${m.pageIndex + 1}.`, 'success');
    next();
  }

  function replaceAll() {
    if (!matches.length || !replaceValue) return;
    const uniq = new Map<string, number>();
    for (const m of matches) uniq.set(`${m.pageIndex}|${m.text}`, m.pageIndex);
    for (const [k, pi] of uniq) {
      const [, t] = k.split('|');
      addTextEdit(pi, t!, replaceValue);
    }
    toast(`Replaced ${matches.length} occurrence(s). Save the PDF to materialize the edits.`, 'success');
    setMatches([]);
  }

  if (!open) return null;
  return (
    <div className="fixed top-14 right-4 z-50 bg-ink-900 border border-ink-700 rounded-lg shadow-2xl px-3 py-2 animate-slide-up min-w-[420px]">
      <div className="flex items-center gap-2">
        <Search size={14} className="text-ink-400" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find in document"
          className="bg-ink-800 border border-ink-700 rounded px-2 py-1 text-[12px] outline-none focus:border-accent-500 flex-1"
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.shiftKey ? prev : next)();
            if (e.key === 'Escape') onClose();
          }}
        />
        <span className="text-[11px] text-ink-400 min-w-[60px] text-right">
          {searching ? '…' : matches.length ? `${cursor + 1} / ${matches.length}` : 'no match'}
        </span>
        <button onClick={prev} className="p-1 hover:bg-ink-700 rounded text-ink-300" disabled={!matches.length} title="Previous (Shift+Enter)">
          <ChevronUp size={14} />
        </button>
        <button onClick={next} className="p-1 hover:bg-ink-700 rounded text-ink-300" disabled={!matches.length} title="Next (Enter)">
          <ChevronDown size={14} />
        </button>
        <button
          onClick={() => setShowReplace((v) => !v)}
          className={`p-1 hover:bg-ink-700 rounded ${showReplace ? 'text-accent-300 bg-ink-700' : 'text-ink-300'}`}
          title="Replace"
        >
          <Replace size={14} />
        </button>
        <button onClick={onClose} className="p-1 hover:bg-ink-700 rounded text-ink-300" title="Close (Esc)">
          <X size={14} />
        </button>
      </div>
      {showReplace && (
        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-ink-700">
          <Replace size={14} className="text-ink-400" />
          <input
            type="text"
            value={replaceValue}
            onChange={(e) => setReplaceValue(e.target.value)}
            placeholder="Replace with…"
            className="bg-ink-800 border border-ink-700 rounded px-2 py-1 text-[12px] outline-none focus:border-accent-500 flex-1"
          />
          <button
            onClick={replaceOne}
            disabled={!matches.length || !replaceValue}
            className="px-3 py-1 text-[11px] rounded bg-ink-700 hover:bg-ink-600 text-ink-100 disabled:opacity-50"
          >
            Replace
          </button>
          <button
            onClick={replaceAll}
            disabled={!matches.length || !replaceValue}
            className="px-3 py-1 text-[11px] rounded bg-accent-500 hover:bg-accent-600 text-white disabled:opacity-50"
          >
            Replace all
          </button>
        </div>
      )}
    </div>
  );
}
