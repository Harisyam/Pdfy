import { useRef, useState, useEffect } from 'react';
import { Upload, Download, Save, FileText, Undo2, Redo2, Search, Type, Menu, Sun, Moon, Settings, MoreHorizontal, Printer, Image as ImageIcon, FileImage } from 'lucide-react';
import { printCurrentDocument, exportAllPagesAsPng } from '@/core/pdf/printDocument';
import { useStore } from '@/stores';
import { Button } from '@/ui/Button';
import { Tooltip } from '@/ui/Tooltip';
import { openFileAndLoad, finishDocumentHydration } from '@/core/pdf/openDocument';
import { undoAnnotation, redoAnnotation } from '@/core/history/AnnotationHistory';
import { exportCurrentDocument } from '@/core/pdf/exportDocument';
import { PageNavigator } from '@/pillars/1-viewing/components/PageNavigator';
import { ZoomControl } from '@/pillars/1-viewing/components/ZoomControl';

export function TopBar({ onFind }: { onFind?: () => void } = {}) {
  const doc = useStore((s) => s.doc);
  const closeDocument = useStore((s) => s.closeDocument);
  const openDocument = useStore((s) => s.openDocument);
  const toast = useStore((s) => s.toast);
  const theme = useStore((s) => s.ui.theme);
  const setTheme = useStore((s) => s.setTheme);
  const canUndo = useStore((s) => s.history.canUndo);
  const canRedo = useStore((s) => s.history.canRedo);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function onOpen(file: File) {
    setBusy(true);
    try {
      const { doc, bytes, contentHash } = await openFileAndLoad(file);
      openDocument(doc, file.name, file.size);
      await finishDocumentHydration(bytes, contentHash);
      toast(`Opened ${file.name}`, 'success');
    } catch (e: any) {
      // eslint-disable-next-line no-console
      console.error(e);
      toast(`Failed to open: ${e?.message ?? e}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function onSave() {
    if (!doc) return;
    setBusy(true);
    try {
      const blob = await exportCurrentDocument();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.name.replace(/\.pdf$/i, '') + '-edited.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast('Saved.', 'success');
    } catch (e: any) {
      toast(`Save failed: ${e?.message ?? e}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className="h-12 shrink-0 border-b border-ink-700 bg-ink-900 flex items-center px-3 gap-2" data-testid="topbar">
      <div className="flex items-center gap-2 mr-2">
        <div className="grid place-items-center w-7 h-7 rounded bg-gradient-to-br from-accent-500 to-accent-700 text-white text-sm font-bold">P</div>
        <span className="font-semibold text-ink-50">Pdfy</span>
      </div>

      <div className="flex items-center gap-1">
        <Tooltip label="Open file (Cmd/Ctrl+O)">
          <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()} disabled={busy}>
            <Upload size={14} /> Open
          </Button>
        </Tooltip>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onOpen(f);
            e.target.value = '';
          }}
        />
        <Tooltip label="Save / download (Cmd/Ctrl+S)">
          <Button size="sm" variant="ghost" onClick={onSave} disabled={!doc || busy}>
            <Save size={14} /> Save
          </Button>
        </Tooltip>
        <span className="h-5 w-px bg-ink-700 mx-1" />
        <Tooltip label="Undo (Cmd/Ctrl+Z)">
          <Button size="icon" variant="ghost" disabled={!canUndo} onClick={() => undoAnnotation()}>
            <Undo2 size={14} />
          </Button>
        </Tooltip>
        <Tooltip label="Redo (Cmd/Ctrl+Shift+Z)">
          <Button size="icon" variant="ghost" disabled={!canRedo} onClick={() => redoAnnotation()}>
            <Redo2 size={14} />
          </Button>
        </Tooltip>
      </div>

      <div className="flex-1 flex items-center justify-center gap-2 min-w-0">
        {doc && (
          <>
            <div className="flex items-center gap-2 px-2 py-1 rounded bg-ink-800/70 max-w-[40ch] truncate" title={doc.name}>
              <FileText size={13} className="text-accent-400 shrink-0" />
              <span className="truncate text-[13px] text-ink-100">{doc.name}</span>
              {doc.dirty && <span className="text-amber-400 text-[10px]">●</span>}
            </div>
            <PageNavigator />
            <ZoomControl />
          </>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Tooltip label="Find (Cmd/Ctrl+F)">
          <Button size="icon" variant="ghost" onClick={() => onFind?.()}>
            <Search size={14} />
          </Button>
        </Tooltip>
        <Tooltip label="Print (Cmd/Ctrl+P)">
          <Button size="icon" variant="ghost" disabled={!doc} onClick={() => printCurrentDocument().catch((e) => toast(`Print failed: ${e?.message ?? e}`, 'error'))}>
            <Printer size={14} />
          </Button>
        </Tooltip>
        <Tooltip label="Toggle theme">
          <Button size="icon" variant="ghost" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </Button>
        </Tooltip>
        <MoreMenu doc={doc} toast={toast} />
      </div>
    </header>
  );
}

function MoreMenu({ doc, toast }: { doc: any; toast: (msg: string, kind?: any) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  async function exportPng() {
    if (!doc) return;
    setOpen(false);
    toast('Exporting pages to PNG…', 'info');
    try {
      await exportAllPagesAsPng(doc.doc, doc.name.replace(/\.pdf$/i, ''), 150);
      toast('Exported PNG files.', 'success');
    } catch (e: any) {
      toast(`Export failed: ${e?.message ?? e}`, 'error');
    }
  }

  return (
    <div className="relative" ref={ref}>
      <Tooltip label="More">
        <Button size="icon" variant="ghost" onClick={() => setOpen((v) => !v)}>
          <MoreHorizontal size={14} />
        </Button>
      </Tooltip>
      {open && (
        <div className="absolute right-0 top-9 z-50 min-w-[220px] bg-ink-900 border border-ink-700 rounded-md shadow-2xl py-1 text-[13px] animate-slide-up">
          <button
            onClick={exportPng}
            disabled={!doc}
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-ink-700 disabled:opacity-40 text-ink-100 disabled:cursor-not-allowed"
          >
            <FileImage size={13} /> Export all pages as PNG
          </button>
          <a
            href="https://github.com/Harisyam/Pdfy"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-ink-700 text-ink-100"
          >
            <ImageIcon size={13} /> View on GitHub
          </a>
        </div>
      )}
    </div>
  );
}
