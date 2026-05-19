import { useEffect, useState } from 'react';
import { Dialog } from '@/ui/Dialog';
import { Button } from '@/ui/Button';
import { useStore } from '@/stores';
import { PDFDocument } from 'pdf-lib';
import { exportCurrentDocument } from '@/core/pdf/exportDocument';

interface Meta {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
}

export function MetadataDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const doc = useStore((s) => s.doc);
  const toast = useStore((s) => s.toast);
  const [meta, setMeta] = useState<Meta>({ title: '', author: '', subject: '', keywords: '', creator: '', producer: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!doc || !open) return;
    const s = doc.summary;
    setMeta({
      title: s.title ?? '',
      author: s.author ?? '',
      subject: s.subject ?? '',
      keywords: s.keywords ?? '',
      creator: s.creator ?? 'Pdfy',
      producer: s.producer ?? 'Pdfy',
    });
  }, [doc, open]);

  async function save() {
    if (!doc) return;
    setBusy(true);
    try {
      const blob = await exportCurrentDocument();
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
      pdf.setTitle(meta.title);
      pdf.setAuthor(meta.author);
      pdf.setSubject(meta.subject);
      pdf.setKeywords(meta.keywords.split(',').map((s) => s.trim()).filter(Boolean));
      pdf.setCreator(meta.creator);
      pdf.setProducer(meta.producer);
      pdf.setModificationDate(new Date());
      const out = await pdf.save();
      const url = URL.createObjectURL(new Blob([out as BlobPart], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.name.replace(/\.pdf$/i, '') + '-meta.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Metadata updated.', 'success');
      onOpenChange(false);
    } catch (e: any) {
      toast(`Metadata save failed: ${e?.message ?? e}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Document properties"
      description="Edit title, author and other XMP metadata."
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="primary" disabled={!doc || busy} onClick={save}>{busy ? 'Saving…' : 'Save & download'}</Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        {(['title', 'author', 'subject', 'keywords', 'creator', 'producer'] as const).map((k) => (
          <label key={k} className="block">
            <span className="text-ink-300 capitalize">{k}</span>
            <input
              value={meta[k]}
              onChange={(e) => setMeta({ ...meta, [k]: e.target.value })}
              className="mt-1 w-full bg-ink-800 border border-ink-700 rounded px-2 py-1.5 outline-none focus:border-accent-500"
            />
          </label>
        ))}
        <div className="text-[11px] text-ink-400 pt-2 border-t border-ink-700">
          {doc?.summary.pdfVersion && <>PDF version: <span className="text-ink-200">{doc.summary.pdfVersion}</span> · </>}
          {doc?.summary.pageCount && <>{doc.summary.pageCount} pages · </>}
          {doc?.size && <>{(doc.size / 1024).toFixed(1)} KB</>}
        </div>
      </div>
    </Dialog>
  );
}
