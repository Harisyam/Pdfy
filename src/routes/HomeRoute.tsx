import { useRef, useState, useCallback } from 'react';
import { Upload, FileText, Sparkles, ShieldCheck, ScanLine, Stamp, Edit3, ListChecks, Layers } from 'lucide-react';
import { Button } from '@/ui/Button';
import { useStore } from '@/stores';
import { openFileAndLoad, finishDocumentHydration } from '@/core/pdf/openDocument';

const FEATURES = [
  { icon: Edit3, label: 'Edit text & objects' },
  { icon: Sparkles, label: 'Annotations & stamps' },
  { icon: ListChecks, label: 'Fillable forms' },
  { icon: ShieldCheck, label: 'Sign & encrypt' },
  { icon: ScanLine, label: 'Redact & OCR' },
  { icon: Layers, label: 'Reorder & merge' },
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
      className="flex-1 grid place-items-center p-8 bg-canvas overflow-y-auto"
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
      <div className="w-full max-w-2xl">
        <div
          className={`relative rounded-2xl border-2 border-dashed transition-colors p-12 text-center ${
            dragging ? 'border-accent-400 bg-accent-500/5' : 'border-ink-700 bg-ink-900/50'
          }`}
          data-testid="home-dropzone"
        >
          <div className="mx-auto mb-4 grid place-items-center w-16 h-16 rounded-2xl bg-gradient-to-br from-accent-500/30 to-accent-700/40 border border-accent-500/30">
            <FileText size={28} className="text-accent-300" />
          </div>
          <h1 className="text-2xl font-semibold text-ink-50 mb-2">Open a PDF to begin</h1>
          <p className="text-ink-300 mb-6 text-sm">
            Drag &amp; drop a PDF anywhere, or click below. Everything runs locally in your browser — your file never leaves your device.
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
          <Button variant="primary" onClick={() => fileRef.current?.click()} disabled={busy} className="px-6 h-10">
            <Upload size={14} /> {busy ? 'Loading…' : 'Open file'}
          </Button>
          <div className="text-[11px] text-ink-400 mt-3">PDF • Up to 500MB on modern browsers</div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-6">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.label} className="rounded-lg border border-ink-700 bg-ink-900/60 px-3 py-2.5 flex items-center gap-2 text-[12px] text-ink-200">
                <Icon size={14} className="text-accent-300" />
                {f.label}
              </div>
            );
          })}
        </div>

        <div className="mt-6 text-center text-[11px] text-ink-400">
          Pdfy is open-source PDF editing for the web. Powered by PDF.js, pdf-lib, Konva, and Tesseract.js.
        </div>
      </div>
    </div>
  );
}
