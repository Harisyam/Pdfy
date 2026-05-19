import { useState } from 'react';
import { Dialog } from '@/ui/Dialog';
import { Button } from '@/ui/Button';
import { useStore } from '@/stores';
import { signPdfPades } from './PadesProfile';
import { exportCurrentDocument } from '@/core/pdf/exportDocument';

export function SignatureDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const doc = useStore((s) => s.doc);
  const toast = useStore((s) => s.toast);
  const currentPage = useStore((s) => s.viewport.currentPage);
  const [p12, setP12] = useState<File | null>(null);
  const [pwd, setPwd] = useState('');
  const [reason, setReason] = useState('I approve this document');
  const [location, setLocation] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  async function sign() {
    if (!doc || !p12) return;
    setBusy(true);
    try {
      const p12Bytes = new Uint8Array(await p12.arrayBuffer());
      const src = await exportCurrentDocument();
      const srcBytes = new Uint8Array(await src.arrayBuffer());
      const sourcePageIdx = doc.pageOrder[currentPage] ?? 0;
      // Visible signature rect — bottom-right of the page area
      const pageSize = await doc.doc.pageSize(sourcePageIdx);
      const rect = {
        x: pageSize.width - 220 - 24,
        y: pageSize.height - 64 - 24,
        width: 220,
        height: 64,
      };
      const signed = await signPdfPades(srcBytes, {
        p12Bytes,
        passphrase: pwd,
        page: currentPage,
        rect,
        reason: reason || undefined,
        location: location || undefined,
        name: name || undefined,
      });
      const url = URL.createObjectURL(new Blob([signed as BlobPart], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.name.replace(/\.pdf$/i, '') + '-signed.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Document signed (PAdES-B-B).', 'success');
      onOpenChange(false);
    } catch (e: any) {
      toast(`Sign failed: ${e?.message ?? e}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Sign with certificate (PAdES-B-B)"
      description="Soft-cert signing using a PKCS#12 (.pfx / .p12) bundle."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!p12 || !pwd || busy} onClick={sign}>
            {busy ? 'Signing…' : 'Sign'}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <label className="block">
          <span className="text-ink-300">PKCS#12 file</span>
          <input
            type="file"
            accept=".p12,.pfx"
            onChange={(e) => setP12(e.target.files?.[0] ?? null)}
            className="mt-1 block w-full text-[12px]"
          />
        </label>
        <label className="block">
          <span className="text-ink-300">Passphrase</span>
          <input
            type="password"
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none focus:border-accent-500"
          />
        </label>
        <label className="block">
          <span className="text-ink-300">Reason</span>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none focus:border-accent-500"
          />
        </label>
        <label className="block">
          <span className="text-ink-300">Location</span>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none focus:border-accent-500"
          />
        </label>
        <label className="block">
          <span className="text-ink-300">Name (overrides cert CN)</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none focus:border-accent-500"
          />
        </label>
        <div className="text-[11px] text-ink-400">
          Signature will land on page <span className="text-ink-100">{currentPage + 1}</span> in the bottom-right corner.
        </div>
      </div>
    </Dialog>
  );
}
