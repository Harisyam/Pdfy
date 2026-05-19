import { useStore } from '@/stores';
import { Button } from '@/ui/Button';
import { FileSearch, Play, Languages, Accessibility } from 'lucide-react';
import { ocrEntireDocument, injectOcrTextLayer } from './OcrOrchestrator';
import { exportCurrentDocument } from '@/core/pdf/exportDocument';
import { autoTagDocument } from '../tagging/StructTreeBuilder';
import { useState } from 'react';

export function OcrPanel() {
  const lang = useStore((s) => s.ocr.language);
  const setLang = useStore((s) => s.setOcrLanguage);
  const jobs = useStore((s) => s.ocr.jobs);
  const toast = useStore((s) => s.toast);

  return (
    <div className="p-3 space-y-3 text-[12px]">
      <p className="text-ink-300">Recognize text in scanned pages and inject a searchable text layer. Powered by Tesseract.js running in a worker pool.</p>
      <div>
        <div className="flex items-center gap-1 text-ink-400 mb-1">
          <Languages size={12} /> Language
        </div>
        <select className="w-full bg-ink-800 border border-ink-700 rounded px-2 py-1 outline-none" value={lang} onChange={(e) => setLang(e.target.value)}>
          <option value="eng">English</option>
          <option value="spa">Spanish</option>
          <option value="fra">French</option>
          <option value="deu">German</option>
          <option value="chi_sim">Chinese (Simplified)</option>
          <option value="jpn">Japanese</option>
          <option value="kor">Korean</option>
          <option value="ara">Arabic</option>
          <option value="hin">Hindi</option>
          <option value="rus">Russian</option>
        </select>
      </div>

      <RunOcrButton lang={lang} />


      <div className="mt-2 text-[11px] uppercase tracking-wider text-ink-400">Jobs</div>
      <ul className="text-[11px] space-y-1">
        {Object.entries(jobs).length === 0 && <li className="text-ink-400">No OCR jobs.</li>}
        {Object.entries(jobs).map(([page, j]) => (
          <li key={page} className="flex items-center justify-between rounded bg-ink-800 px-2 py-1 border border-ink-700">
            <span>Page {parseInt(page, 10) + 1}</span>
            <span className="text-ink-300">
              {j.state} {j.progress ? `${Math.round(j.progress * 100)}%` : ''}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-3 pt-3 border-t border-ink-700">
        <div className="flex items-center gap-2 text-ink-200 mb-1">
          <Accessibility size={13} /> Accessibility
        </div>
        <p className="text-[11px] text-ink-400 mb-2">Generate Tagged PDF structure (PDF/UA) and validate alt-text + reading order.</p>
        <AutoTagButton />

      </div>
    </div>
  );
}

function AutoTagButton() {
  const doc = useStore((s) => s.doc);
  const toast = useStore((s) => s.toast);
  const [busy, setBusy] = useState(false);
  async function tag() {
    if (!doc) return;
    setBusy(true);
    try {
      const src = await exportCurrentDocument();
      const out = await autoTagDocument(doc.doc, await src.arrayBuffer());
      const url = URL.createObjectURL(out);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.name.replace(/\.pdf$/i, '') + '-tagged.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Tagged PDF (PDF/UA-1) saved.', 'success');
    } catch (e: any) {
      toast(`Auto-tag failed: ${e?.message ?? e}`, 'error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button size="sm" variant="secondary" disabled={!doc || busy} onClick={tag}>
      <FileSearch size={12} /> {busy ? 'Tagging…' : 'Auto-tag'}
    </Button>
  );
}

function RunOcrButton({ lang }: { lang: string }) {
  const doc = useStore((s) => s.doc);
  const toast = useStore((s) => s.toast);
  const setOcrJob = useStore((s) => s.setOcrJob);
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!doc) return;
    setBusy(true);
    try {
      toast('Loading language pack — this is a one-time download.', 'info');
      const recs = await ocrEntireDocument(doc.doc, lang);
      const src = await exportCurrentDocument();
      const out = await injectOcrTextLayer(await src.arrayBuffer(), recs);
      const url = URL.createObjectURL(out);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.name.replace(/\.pdf$/i, '') + '-ocr.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(`OCR complete: ${recs.length} pages.`, 'success');
    } catch (e: any) {
      // eslint-disable-next-line no-console
      console.error(e);
      toast(`OCR failed: ${e?.message ?? e}`, 'error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button size="sm" variant="primary" disabled={!doc || busy} onClick={run}>
      <Play size={12} /> {busy ? 'Running…' : 'Run OCR on document'}
    </Button>
  );
}
