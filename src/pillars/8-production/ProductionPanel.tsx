import { useState } from 'react';
import { Button } from '@/ui/Button';
import { Dialog } from '@/ui/Dialog';
import { useStore } from '@/stores';
import { Stamp, Heading1, AlignHorizontalDistributeCenter, Droplets, Shield, Diff, Workflow, FileImage, Ruler, Tag } from 'lucide-react';
import { applyHeaderFooter, applyWatermark, applyBatesNumbering } from './pagination/PaginationOps';
import { convertToPdfA } from './compliance/PdfAConverter';
import { exportCurrentDocument } from '@/core/pdf/exportDocument';
import { imagesToPdf } from './combine/ImageToPdf';
import { ActionWizardDialog } from './automation/ActionWizardDialog';
import { CompareDialog } from './compare/CompareDialog';
import { MetadataDialog } from './metadata/MetadataDialog';

type Op = null | 'header' | 'footer' | 'watermark' | 'bates' | 'pdfa' | 'combine' | 'wizard' | 'compare' | 'metadata';

export function ProductionPanel() {
  const doc = useStore((s) => s.doc);
  const toast = useStore((s) => s.toast);
  const [op, setOp] = useState<Op>(null);

  return (
    <div className="p-3 space-y-2 text-[12px]">
      <SectionLabel>Pagination & Decorations</SectionLabel>
      <Button size="sm" variant="secondary" disabled={!doc} onClick={() => setOp('header')}>
        <Heading1 size={12} /> Add header
      </Button>
      <Button size="sm" variant="secondary" disabled={!doc} onClick={() => setOp('footer')}>
        <AlignHorizontalDistributeCenter size={12} /> Add footer
      </Button>
      <Button size="sm" variant="secondary" disabled={!doc} onClick={() => setOp('watermark')}>
        <Droplets size={12} /> Add watermark
      </Button>
      <Button size="sm" variant="secondary" disabled={!doc} onClick={() => setOp('bates')}>
        <Stamp size={12} /> Bates numbering
      </Button>

      <SectionLabel>Compliance</SectionLabel>
      <Button size="sm" variant="secondary" disabled={!doc} onClick={() => setOp('pdfa')}>
        <Shield size={12} /> Convert to PDF/A
      </Button>

      <SectionLabel>Compare</SectionLabel>
      <Button size="sm" variant="secondary" disabled={!doc} onClick={() => setOp('compare')}>
        <Diff size={12} /> Compare PDFs
      </Button>

      <SectionLabel>Combine & Convert</SectionLabel>
      <Button size="sm" variant="secondary" onClick={() => setOp('combine')}>
        <FileImage size={12} /> Combine images → PDF
      </Button>

      <SectionLabel>Action Wizard</SectionLabel>
      <Button size="sm" variant="secondary" disabled={!doc} onClick={() => setOp('wizard')}>
        <Workflow size={12} /> Action wizard
      </Button>

      <SectionLabel>Measure</SectionLabel>
      <Button size="sm" variant="secondary" onClick={() => useStore.getState().setActiveTool('measure-distance')}>
        <Ruler size={12} /> Measure tool
      </Button>

      <SectionLabel>Metadata</SectionLabel>
      <Button size="sm" variant="secondary" disabled={!doc} onClick={() => setOp('metadata')}>
        <Tag size={12} /> Edit document properties
      </Button>

      <PaginationDialog open={op === 'header'} title="Add header" position="top-center" onClose={() => setOp(null)} />
      <PaginationDialog open={op === 'footer'} title="Add footer" position="bottom-center" onClose={() => setOp(null)} />
      <WatermarkDialog open={op === 'watermark'} onClose={() => setOp(null)} />
      <BatesDialog open={op === 'bates'} onClose={() => setOp(null)} />
      <PdfADialog open={op === 'pdfa'} onClose={() => setOp(null)} />
      <CombineDialog open={op === 'combine'} onClose={() => setOp(null)} />
      {op === 'wizard' && <ActionWizardDialog open onOpenChange={(o) => !o && setOp(null)} />}
      {op === 'compare' && <CompareDialog open onOpenChange={(o) => !o && setOp(null)} />}
      {op === 'metadata' && <MetadataDialog open onOpenChange={(o) => !o && setOp(null)} />}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="text-[10px] uppercase tracking-wider text-ink-400 mt-3 mb-1">{children}</div>;
}

function PaginationDialog({ open, title, position, onClose }: { open: boolean; title: string; position: 'top-center' | 'bottom-center'; onClose: () => void }) {
  const doc = useStore((s) => s.doc);
  const toast = useStore((s) => s.toast);
  const [template, setTemplate] = useState('Page <<Page#>> of <<N>>');

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={title}
      description="Tokens: <<Page#>>, <<N>>, <<Date>>, <<Date: YYYY-MM-DD>>, <<Filename>>, <<Bates#>>"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!doc}
            onClick={async () => {
              if (!doc) return;
              try {
                const src = await exportCurrentDocument();
                const out = await applyHeaderFooter(await src.arrayBuffer(), { template, position }, doc.name);
                downloadBlob(out, doc.name.replace(/\.pdf$/i, '') + '-stamped.pdf');
                toast(`${title} applied.`, 'success');
                onClose();
              } catch (e: any) {
                toast(`${title} failed: ${e?.message ?? e}`, 'error');
              }
            }}
          >
            Apply
          </Button>
        </>
      }
    >
      <input
        type="text"
        value={template}
        onChange={(e) => setTemplate(e.target.value)}
        className="w-full bg-ink-800 border border-ink-700 rounded px-2 py-2 outline-none focus:border-accent-500"
      />
    </Dialog>
  );
}

function WatermarkDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const doc = useStore((s) => s.doc);
  const toast = useStore((s) => s.toast);
  const [text, setText] = useState('DRAFT');
  const [opacity, setOpacity] = useState(0.25);
  const [rotation, setRotation] = useState(-30);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Add watermark"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!doc}
            onClick={async () => {
              if (!doc) return;
              try {
                const src = await exportCurrentDocument();
                const out = await applyWatermark(await src.arrayBuffer(), { text, opacity, rotation });
                downloadBlob(out, doc.name.replace(/\.pdf$/i, '') + '-watermark.pdf');
                toast('Watermark applied.', 'success');
                onClose();
              } catch (e: any) {
                toast(`Watermark failed: ${e?.message ?? e}`, 'error');
              }
            }}
          >
            Apply
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <label className="block">
          <span className="text-ink-300">Text</span>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none"
          />
        </label>
        <label className="block">
          <span className="text-ink-300">
            Opacity <span className="text-ink-500">({Math.round(opacity * 100)}%)</span>
          </span>
          <input type="range" min={0.05} max={0.6} step={0.05} value={opacity} onChange={(e) => setOpacity(parseFloat(e.target.value))} className="w-full" />
        </label>
        <label className="block">
          <span className="text-ink-300">Rotation</span>
          <input
            type="number"
            value={rotation}
            onChange={(e) => setRotation(parseInt(e.target.value, 10) || 0)}
            className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none"
          />
        </label>
      </div>
    </Dialog>
  );
}

function BatesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const doc = useStore((s) => s.doc);
  const toast = useStore((s) => s.toast);
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');
  const [startAt, setStartAt] = useState(1);
  const [digits, setDigits] = useState(6);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Bates numbering"
      description={`${prefix}${String(startAt).padStart(digits, '0')}${suffix} → ${prefix}${String(startAt + (doc?.pageOrder.length ?? 1) - 1).padStart(digits, '0')}${suffix}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!doc}
            onClick={async () => {
              if (!doc) return;
              try {
                const src = await exportCurrentDocument();
                const out = await applyBatesNumbering(await src.arrayBuffer(), { prefix, suffix, startAt, digits });
                downloadBlob(out, doc.name.replace(/\.pdf$/i, '') + '-bates.pdf');
                toast('Bates numbers applied.', 'success');
                onClose();
              } catch (e: any) {
                toast(`Bates failed: ${e?.message ?? e}`, 'error');
              }
            }}
          >
            Apply
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3 text-sm">
        <label>
          <span className="text-ink-300">Prefix</span>
          <input value={prefix} onChange={(e) => setPrefix(e.target.value)} className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none" />
        </label>
        <label>
          <span className="text-ink-300">Suffix</span>
          <input value={suffix} onChange={(e) => setSuffix(e.target.value)} className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none" />
        </label>
        <label>
          <span className="text-ink-300">Start at</span>
          <input
            type="number"
            value={startAt}
            min={0}
            onChange={(e) => setStartAt(parseInt(e.target.value, 10) || 0)}
            className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none"
          />
        </label>
        <label>
          <span className="text-ink-300">Digits</span>
          <input
            type="number"
            min={1}
            max={12}
            value={digits}
            onChange={(e) => setDigits(parseInt(e.target.value, 10) || 1)}
            className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none"
          />
        </label>
      </div>
    </Dialog>
  );
}

function PdfADialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const doc = useStore((s) => s.doc);
  const toast = useStore((s) => s.toast);
  const [level, setLevel] = useState<'1B' | '2B' | '3B'>('1B');

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Convert to PDF/A"
      description="Writes XMP metadata + output intent. Full font flattening is best-effort in pdf-lib."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!doc}
            onClick={async () => {
              if (!doc) return;
              try {
                const src = await exportCurrentDocument();
                const out = await convertToPdfA(await src.arrayBuffer(), { level, title: doc.name, author: 'Pdfy' });
                downloadBlob(out, doc.name.replace(/\.pdf$/i, '') + `-pdfa-${level.toLowerCase()}.pdf`);
                toast(`Saved as PDF/A-${level}.`, 'success');
                onClose();
              } catch (e: any) {
                toast(`PDF/A failed: ${e?.message ?? e}`, 'error');
              }
            }}
          >
            Convert
          </Button>
        </>
      }
    >
      <div className="flex gap-2 text-sm">
        {(['1B', '2B', '3B'] as const).map((l) => (
          <button
            key={l}
            onClick={() => setLevel(l)}
            className={`flex-1 px-3 py-2 rounded border ${level === l ? 'border-accent-500 bg-accent-500/10 text-accent-300' : 'border-ink-700 hover:border-accent-400 text-ink-200'}`}
          >
            PDF/A-{l}
          </button>
        ))}
      </div>
    </Dialog>
  );
}

function CombineDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useStore((s) => s.toast);
  const [files, setFiles] = useState<File[]>([]);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Combine images → PDF"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!files.length}
            onClick={async () => {
              try {
                const blob = await imagesToPdf(files);
                downloadBlob(blob, 'combined.pdf');
                toast('Combined PDF saved.', 'success');
                onClose();
              } catch (e: any) {
                toast(`Combine failed: ${e?.message ?? e}`, 'error');
              }
            }}
          >
            Combine
          </Button>
        </>
      }
    >
      <input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} className="block w-full text-[12px]" />
      <ul className="mt-2 text-[12px] text-ink-300 list-disc pl-4">
        {files.map((f) => (
          <li key={f.name}>{f.name}</li>
        ))}
      </ul>
    </Dialog>
  );
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
