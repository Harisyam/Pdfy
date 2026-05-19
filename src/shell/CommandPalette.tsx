import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '@/stores';
import { TOOL_GROUPS, type Tool } from '@/pillars/1-viewing/tools';
import {
  Upload, Save, Search, ZoomIn, ZoomOut, Maximize2, ArrowLeftRight, Undo2, Redo2,
  RotateCw, RotateCcw, Trash2, Scissors, Combine, Stamp, ScanLine, FileSignature,
  FileSearch, Wand2, MessageSquare, Type, Sliders, Files, BookOpen, Layers,
  Sun, Moon, Keyboard, Command as CommandIcon,
} from 'lucide-react';
import { undoAnnotation, redoAnnotation } from '@/core/history/AnnotationHistory';

interface Cmd {
  id: string;
  label: string;
  hint?: string;
  group: string;
  icon: any;
  shortcut?: string;
  run: () => void;
}

export function CommandPalette({ open, onClose, onFind }: { open: boolean; onClose: () => void; onFind: () => void }) {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const store = useStore.getState;

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const commands: Cmd[] = useMemo(() => {
    const s = store();
    const cs: Cmd[] = [
      { id: 'find', label: 'Find in document…', group: 'Edit', icon: Search, shortcut: '⌘F', run: onFind },
      { id: 'undo', label: 'Undo', group: 'Edit', icon: Undo2, shortcut: '⌘Z', run: () => undoAnnotation() },
      { id: 'redo', label: 'Redo', group: 'Edit', icon: Redo2, shortcut: '⇧⌘Z', run: () => redoAnnotation() },
      { id: 'open', label: 'Open file…', group: 'File', icon: Upload, shortcut: '⌘O', run: () => document.getElementById('global-file-open-btn')?.click() },
      { id: 'save', label: 'Save', group: 'File', icon: Save, shortcut: '⌘S', run: () => document.getElementById('global-save-btn')?.click() },
      { id: 'zoomIn', label: 'Zoom in', group: 'View', icon: ZoomIn, shortcut: '⌘=', run: () => s.setZoom(Math.min(64, s.viewport.zoom * 1.2)) },
      { id: 'zoomOut', label: 'Zoom out', group: 'View', icon: ZoomOut, shortcut: '⌘-', run: () => s.setZoom(Math.max(0.1, s.viewport.zoom / 1.2)) },
      { id: 'fitPage', label: 'Fit page', group: 'View', icon: Maximize2, shortcut: '⌘0', run: () => s.setFit('page') },
      { id: 'fitWidth', label: 'Fit width', group: 'View', icon: ArrowLeftRight, shortcut: '⌘9', run: () => s.setFit('width') },
      { id: 'actualSize', label: 'Actual size (100%)', group: 'View', icon: Maximize2, shortcut: '⌘1', run: () => s.setZoom(1) },
      {
        id: 'zen',
        label: 'Toggle Zen mode',
        group: 'View',
        icon: Maximize2,
        shortcut: '⇧⌘F',
        run: () => {
          const cur = s.ui.panels;
          const anyVisible = !!(cur.left || cur.right);
          useStore.setState((st) => {
            if (anyVisible) {
              (st.ui as any)._zenBackup = { ...st.ui.panels };
              st.ui.panels.left = null;
              st.ui.panels.right = null;
              st.ui.panels.bottom = null;
            } else {
              const backup = (st.ui as any)._zenBackup ?? { left: 'thumbnails', right: 'properties', bottom: null };
              st.ui.panels.left = backup.left ?? 'thumbnails';
              st.ui.panels.right = backup.right ?? 'properties';
              st.ui.panels.bottom = backup.bottom ?? null;
            }
          });
        },
      },
      { id: 'panelPages', label: 'Show Pages thumbnails', group: 'Panels', icon: Files, run: () => s.togglePanel('left', 'thumbnails') },
      { id: 'panelOutline', label: 'Show Bookmarks', group: 'Panels', icon: BookOpen, run: () => s.togglePanel('left', 'outline') },
      { id: 'panelLayers', label: 'Show Layers', group: 'Panels', icon: Layers, run: () => s.togglePanel('left', 'layers') },
      { id: 'panelComments', label: 'Show Comments', group: 'Panels', icon: MessageSquare, run: () => s.togglePanel('right', 'comments') },
      { id: 'panelStamps', label: 'Show Stamps', group: 'Panels', icon: Stamp, run: () => s.togglePanel('right', 'stamps') },
      { id: 'panelSign', label: 'Show Sign panel', group: 'Panels', icon: FileSignature, run: () => s.togglePanel('right', 'signatures') },
      { id: 'panelOCR', label: 'Show OCR & A11y', group: 'Panels', icon: FileSearch, run: () => s.togglePanel('right', 'ocr') },
      { id: 'panelProd', label: 'Show Production', group: 'Panels', icon: Wand2, run: () => s.togglePanel('right', 'production') },
      { id: 'theme', label: 'Toggle theme', group: 'View', icon: s.ui.theme === 'dark' ? Sun : Moon, run: () => s.setTheme(s.ui.theme === 'dark' ? 'light' : 'dark') },
    ];
    // Tool commands
    for (const g of TOOL_GROUPS) {
      for (const t of g.tools) {
        cs.push({
          id: `tool-${t}`,
          label: `Tool · ${humanize(t)}`,
          group: 'Tools',
          icon: Type,
          run: () => s.setActiveTool(t as Tool),
        });
      }
    }
    return cs;
  }, [open, onFind]);

  const filtered = useMemo(() => {
    if (!query.trim()) return commands;
    const q = query.toLowerCase();
    return commands.filter((c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q) || c.id.toLowerCase().includes(q));
  }, [query, commands]);

  useEffect(() => {
    if (cursor >= filtered.length) setCursor(0);
  }, [filtered.length, cursor]);

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-[60] bg-black/60 animate-fade-in" onClick={onClose} />
      <div className="fixed top-[12vh] left-1/2 -translate-x-1/2 z-[61] w-[640px] max-w-[92vw] bg-ink-900 border border-ink-700 rounded-xl shadow-2xl overflow-hidden animate-slide-up">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-ink-700">
          <CommandIcon size={16} className="text-accent-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setCursor(0); }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') { e.preventDefault(); setCursor((c) => Math.min(filtered.length - 1, c + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
              else if (e.key === 'Enter') {
                const cmd = filtered[cursor];
                if (cmd) {
                  cmd.run();
                  onClose();
                }
              }
            }}
            placeholder="Type a command, tool, or panel…"
            className="flex-1 bg-transparent outline-none text-[14px] text-ink-50 placeholder-ink-500"
          />
          <span className="text-[10px] text-ink-500 font-mono">ESC</span>
        </div>
        <div className="max-h-[60vh] overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 text-center text-ink-400 text-[13px]">No matches</div>
          ) : (
            filtered.map((c, i) => {
              const Icon = c.icon;
              const active = i === cursor;
              return (
                <button
                  key={c.id}
                  onMouseEnter={() => setCursor(i)}
                  onClick={() => { c.run(); onClose(); }}
                  className={`w-full flex items-center gap-3 px-4 py-2 text-left ${active ? 'bg-accent-500/15' : 'hover:bg-ink-800'}`}
                >
                  <Icon size={14} className="text-ink-300 shrink-0" />
                  <span className="flex-1 text-[13px] text-ink-50">{c.label}</span>
                  <span className="text-[10px] text-ink-500">{c.group}</span>
                  {c.shortcut && <span className="text-[10px] text-ink-400 font-mono px-1.5 py-0.5 bg-ink-800 rounded ml-2">{c.shortcut}</span>}
                </button>
              );
            })
          )}
        </div>
        <div className="px-4 py-2 border-t border-ink-700 text-[10px] text-ink-500 flex items-center gap-4">
          <span>↑ ↓ to navigate</span>
          <span>↵ to select</span>
          <span>ESC to close</span>
        </div>
      </div>
    </>
  );
}

function humanize(t: string) {
  return t.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
