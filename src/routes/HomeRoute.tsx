import { useRef, useState, useCallback } from 'react';
import {
  Upload, FileText, Sparkles, ShieldCheck, ScanLine, Edit3, ListChecks, Layers,
  Stamp, FileSignature, Type, Image as ImageIcon, Combine, Diff, Workflow, Ruler, Crop, Highlighter,
} from 'lucide-react';
import { Button } from '@/ui/Button';
import { useStore } from '@/stores';
import { openFileAndLoad, finishDocumentHydration } from '@/core/pdf/openDocument';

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
              <Button variant="primary" onClick={() => fileRef.current?.click()} disabled={busy} className="h-11 px-5 text-[14px]">
                <Upload size={16} /> {busy ? 'Loading…' : 'Open file'}
              </Button>
              <span className="text-[12px] text-ink-400">or drag &amp; drop anywhere</span>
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
          >
            <div className="mx-auto mb-4 grid place-items-center w-20 h-20 rounded-2xl bg-gradient-to-br from-accent-500/30 to-fuchsia-500/30 border border-accent-500/40 shadow-lg shadow-accent-500/20">
              <FileText size={36} className="text-accent-300" />
            </div>
            <h2 className="text-xl font-semibold text-ink-50 mb-2">Drop your PDF here</h2>
            <p className="text-ink-300 text-[13px] mb-5">
              Everything runs locally in your browser. Your file never leaves your device.
            </p>
            <input
              ref={fileRef}
              type="file"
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
