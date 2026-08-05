import { useRef, useState, useCallback, useEffect } from 'react';
import {
  Upload, FileText, Sparkles, ShieldCheck, ScanLine, Edit3, ListChecks, Layers,
  Stamp, FileSignature, Type, Image as ImageIcon, Combine, Diff, Workflow, Ruler, Crop, Highlighter,
  Clock, Trash2,
} from 'lucide-react';
import { Button } from '@/ui/Button';
import { useStore } from '@/stores';
import { openFileAndLoad, finishDocumentHydration, reopenFromStore } from '@/core/pdf/openDocument';
import { DocumentStore, type DocRecord } from '@/core/storage/DocumentStore';

const FEATURES: Array<{ icon: any; label: string; sub: string }> = [
  { icon: Edit3, label: 'Edit text & images', sub: 'Click any text run, replace any image' },
  { icon: Type, label: 'Annotations & stamps', sub: '14+ shapes, ink, highlights, stamps' },
  { icon: ListChecks, label: 'Fillable AcroForms', sub: 'Detect, fill, XFDF/FDF import/export' },
  { icon: ShieldCheck, label: 'Sign & encrypt', sub: 'PAdES-B-T with PKCS#12, AES-256' },
  { icon: ScanLine, label: 'Redact & OCR', sub: 'Tesseract pipeline, byte-level wipe' },
  { icon: Layers, label: 'Reorder & merge', sub: 'Split, merge, rotate, crop, insert blank' },
  { icon: Stamp, label: 'Bates / H&F / Watermark', sub: 'Token expander, batch decorate' },
  { icon: Diff, label: 'Compare documents', sub: 'Page-by-page LCS text diff' },
  { icon: Workflow, label: 'Action Wizard', sub: 'Chain ops into reusable recipes' },
  { icon: Ruler, label: 'Measure tools', sub: 'Distance, perimeter, area with calib' },
  { icon: Highlighter, label: 'Tagged PDF / UA', sub: 'Auto-tag for accessibility' },
  { icon: Combine, label: 'Combine to PDF', sub: 'Images, more formats coming' },
];

export function HomeRoute() {
  const fileRef = useRef<HTMLInputElement>(null);
  const openDocument = useStore((s) => s.openDocument);
  const toast = useStore((s) => s.toast);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  const accept = useCallback(
    async (file: File) => {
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
    },
    [openDocument, toast]
  );

  const [recents, setRecents] = useState<DocRecord[]>([]);
  useEffect(() => {
    let cancelled = false;
    DocumentStore.listDocs()
      .then((all) => {
        if (cancelled) return;
        const sorted = [...all].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt).slice(0, 8);
        setRecents(sorted);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const openRecent = useCallback(
    async (id: string, name: string) => {
      setBusy(true);
      try {
        const r = await reopenFromStore(id);
        if (!r) {
          toast(`Could not reopen ${name}.`, 'error');
          return;
        }
        openDocument(r.doc, r.name, r.size);
        await finishDocumentHydration(r.bytes, r.contentHash);
        toast(`Reopened ${r.name}`, 'success');
      } catch (e: any) {
        toast(`Reopen failed: ${e?.message ?? e}`, 'error');
      } finally {
        setBusy(false);
      }
    },
    [openDocument, toast]
  );

  const removeRecent = useCallback(async (id: string) => {
    await DocumentStore.deleteDoc(id);
    setRecents((prev) => prev.filter((r) => r.id !== id));
  }, []);

  return (
    <div
      className="flex-1 grid place-items-center px-8 py-10 bg-canvas/40 overflow-y-auto"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files[0];
        if (file && file.type === 'application/pdf') accept(file);
      }}
    >
      <div className="w-full max-w-7xl">
        {/* Hero */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_minmax(420px,520px)] gap-10 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-500/10 border border-accent-500/30 text-accent-300 text-[12px]">
              <Sparkles size={14} /> Browser-native, 100% local
            </div>
            <h1 className="text-5xl lg:text-6xl font-bold text-ink-50 leading-tight tracking-tight">
              The PDF editor<br />
              <span className="bg-gradient-to-r from-accent-400 to-fuchsia-400 bg-clip-text text-transparent">
                that doesn’t upload your file.
              </span>
            </h1>
            <p className="text-ink-300 text-base max-w-xl leading-relaxed">
              Edit text and images, annotate, sign, redact, run OCR, compare and combine PDFs —
              all client-side, with feature parity to Adobe Acrobat Pro. Your document never leaves
              your device.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                className="h-11 px-5 text-[14px]"
                aria-label={busy ? 'Loading PDF' : 'Open PDF file'}
              >
                <Upload size={16} aria-hidden="true" /> {busy ? 'Loading…' : 'Open file'}
              </Button>
              <span className="text-[12px] text-ink-400" id="home-file-hint">
                or drag &amp; drop anywhere
              </span>
            </div>
            <div className="text-[11px] text-ink-500">
              Supported: PDF 1.4 – 2.0 • Up to ~500 MB on desktop browsers • No account required
            </div>
          </div>

          {/* Dropzone card */}
          <div
            className={`relative rounded-2xl border-2 border-dashed transition-all p-10 text-center backdrop-blur-sm ${
              dragging ? 'border-accent-400 bg-accent-500/10 scale-[1.02]' : 'border-ink-700 bg-ink-900/40'
            }`}
            data-testid="home-dropzone"
            role="button"
            tabIndex={0}
            aria-label="Drop zone: open a PDF file"
            aria-describedby="home-dropzone-desc"
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileRef.current?.click();
              }
            }}
          >
            <div className="mx-auto mb-4 grid place-items-center w-20 h-20 rounded-2xl bg-gradient-to-br from-accent-500/30 to-fuchsia-500/30 border border-accent-500/40 shadow-lg shadow-accent-500/20" aria-hidden="true">
              <FileText size={36} className="text-accent-300" />
            </div>
            <h2 className="text-xl font-semibold text-ink-50 mb-2">Drop your PDF here</h2>
            <p className="text-ink-300 text-[13px] mb-5">
              Everything runs locally in your browser. Your file never leaves your device.
            </p>
            <input
              id="home-file-input"
              ref={fileRef}
              type="file"
              aria-label="Choose PDF file to open"
              aria-describedby="home-file-hint"
              accept="application/pdf"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) accept(f);
                e.target.value = '';
              }}
            />
            <Button variant="primary" onClick={() => fileRef.current?.click()} disabled={busy} className="h-10 px-5">
              <Upload size={14} /> {busy ? 'Loading…' : 'Open file'}
            </Button>
          </div>
        </div>

        {/* Recent files */}
        {recents.length > 0 && (
          <div className="mt-12">
            <div className="flex items-center gap-2 mb-3 text-ink-300">
              <Clock size={14} />
              <h3 className="text-[13px] font-semibold uppercase tracking-wider">Recent files</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
              {recents.map((r) => (
                <div
                  key={r.id}
                  className="group relative rounded-xl border border-ink-700 bg-ink-900/60 px-4 py-3 flex items-center gap-3 hover:border-accent-500/50 hover:bg-ink-900 transition-colors cursor-pointer"
                  onClick={() => !busy && openRecent(r.id, r.name)}
                >
                  <div className="shrink-0 grid place-items-center w-9 h-9 rounded-lg bg-accent-500/15 text-accent-300">
                    <FileText size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-ink-50 truncate" title={r.name}>{r.name}</div>
                    <div className="text-[11px] text-ink-400 mt-0.5">
                      {(r.size / 1024 / 1024).toFixed(1)} MB · {timeAgo(r.lastOpenedAt)}
                    </div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); removeRecent(r.id); }}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded hover:bg-red-700 text-ink-400"
                    title="Remove from recents"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Feature grid */}
        <div className="mt-12 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.label} className="rounded-xl border border-ink-700 bg-ink-900/60 px-4 py-3 flex items-start gap-3 hover:border-accent-500/50 hover:bg-ink-900 transition-colors">
                <div className="shrink-0 grid place-items-center w-9 h-9 rounded-lg bg-accent-500/15 text-accent-300">
                  <Icon size={16} />
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-ink-50">{f.label}</div>
                  <div className="text-[11px] text-ink-400 mt-0.5">{f.sub}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="mt-8 text-center text-[11px] text-ink-500">
          Open-source PDF editing for the web. Powered by PDF.js, pdf-lib, Konva, Tesseract.js, node-forge, QuickJS WASM.
        </div>
      </div>
    </div>
  );
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(ts).toLocaleDateString();
}
