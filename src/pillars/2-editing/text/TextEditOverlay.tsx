import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/stores';
import type { PdfDocument } from '@/core/pdf/PdfDocument';
import { extractPageTextRuns, type TextRun } from './extractTextRuns';
import { newId } from '@/lib/id';
import type { FreeTextAnnot, ShapeAnnot } from '@/pillars/3-annotation/types/annotation';
import { TextFormatToolbar, type TextStyle } from './TextFormatToolbar';
import { resolveFontFromName } from '@/core/fonts/FontRegistry';

interface Props {
  doc: PdfDocument;
  pageIndex: number;
  width: number;
  height: number;
  scale: number;
}

interface EditingState {
  run: TextRun;
  value: string;
  style: TextStyle;
  anchor: { x: number; y: number };
}

export function TextEditOverlay({ doc, pageIndex, width, height, scale }: Props) {
  const tool = useStore((s) => s.tool.active);
  const addAnnotation = useStore((s) => s.addAnnotation);
  const [runs, setRuns] = useState<TextRun[] | null>(null);
  const [editing, setEditing] = useState<EditingState | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (tool !== 'edit-text') {
      setRuns(null);
      setEditing(null);
      return;
    }
    let cancelled = false;
    extractPageTextRuns(doc, pageIndex).then((r) => {
      if (!cancelled) setRuns(r);
    });
    return () => { cancelled = true; };
  }, [doc, pageIndex, tool]);

  function commitEdit() {
    if (!editing) return;
    const r = editing.run;
    const newText = editing.value;
    const style = editing.style;
    if (newText === r.text && !styleDiffersFromDefault(style, r)) {
      setEditing(null);
      return;
    }
    const now = Date.now();
    const coverId = newId('a');
    const freetextId = newId('a');
    // Record text edit linked to the cover/freetext annotations so export can swap them out
    // when the content-stream replacement succeeds.
    useStore.getState().addTextEdit(pageIndex, r.text, newText, coverId, freetextId);
    // Find all runs on the same visual line (within 0.4*height of this run's y), so a clicked word
    // covers the entire heading/line, not just one PDF text item.
    const allRuns = runs ?? [];
    const sameLine = allRuns.filter((rr) => Math.abs(rr.y - r.y) < r.height * 0.6 && rr.fontSize >= r.fontSize * 0.8 && rr.fontSize <= r.fontSize * 1.2);
    const xMin = sameLine.length ? Math.min(...sameLine.map((rr) => rr.x)) : r.x;
    const xMax = sameLine.length ? Math.max(...sameLine.map((rr) => rr.x + rr.width)) : r.x + r.width;
    // Generous horizontal padding (PDF reporting quirks leave glyphs leaking) but tight
    // vertical padding so adjacent lines aren't eaten.
    const padX = Math.max(40, r.height * 2.0);
    const padTop = Math.min(8, r.height * 0.25);
    const padBottom = Math.min(8, r.height * 0.25);
    const cover: ShapeAnnot = {
      id: coverId,
      type: 'rect',
      pageIndex,
      createdAt: now,
      modifiedAt: now,
      color: '#ffffff',
      opacity: 1,
      rect: {
        x: xMin - padX,
        y: r.y - padTop,
        width: (xMax - xMin) + padX * 2,
        height: r.height + padTop + padBottom,
      },
      strokeWidth: 0,
      fill: '#ffffff',
    };
    addAnnotation(cover);
    if (newText.trim().length) {
      const ft: FreeTextAnnot = {
        id: freetextId,
        type: 'freetext',
        pageIndex,
        createdAt: now,
        modifiedAt: now,
        color: style.color,
        opacity: 1,
        rect: { x: r.x, y: r.y, width: Math.max(80, r.width * 1.1), height: Math.max(r.height * 1.5, 18) },
        text: newText,
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        bold: style.bold,
        italic: style.italic,
        underline: style.underline,
        strikethrough: style.strikethrough,
        align: style.align,
        border: 0,
        background: '#ffffff',
      };
      addAnnotation(ft);
    }
    setEditing(null);
  }

  async function sampleRunColor(run: TextRun): Promise<string> {
    try {
      const page = await doc.getPage(pageIndex);
      const vp = page.getViewport({ scale: 1.5 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(vp.width);
      canvas.height = Math.ceil(vp.height);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return '#000000';
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      // Convert run rect (top-left, page units) to canvas pixels
      const k = 1.5;
      const sx = Math.max(0, Math.floor(run.x * k));
      const sy = Math.max(0, Math.floor(run.y * k));
      const sw = Math.min(canvas.width - sx, Math.ceil(run.width * k));
      const sh = Math.min(canvas.height - sy, Math.ceil(run.height * k * 1.4));
      if (sw <= 0 || sh <= 0) return '#000000';
      const img = ctx.getImageData(sx, sy, sw, sh).data;
      // Collect non-white pixels; bucket by quantized color
      const bucket = new Map<string, { r: number; g: number; b: number; n: number }>();
      for (let i = 0; i < img.length; i += 4) {
        const r = img[i]!;
        const g = img[i + 1]!;
        const b = img[i + 2]!;
        const a = img[i + 3]!;
        if (a < 128) continue;
        // skip near-white
        if (r > 235 && g > 235 && b > 235) continue;
        const qk = `${Math.round(r / 16)}-${Math.round(g / 16)}-${Math.round(b / 16)}`;
        const e = bucket.get(qk);
        if (e) {
          e.r += r; e.g += g; e.b += b; e.n += 1;
        } else {
          bucket.set(qk, { r, g, b, n: 1 });
        }
      }
      if (!bucket.size) return '#000000';
      // Pick the bucket with the most pixels
      let best: { r: number; g: number; b: number; n: number } | null = null;
      for (const v of bucket.values()) if (!best || v.n > best.n) best = v;
      if (!best) return '#000000';
      const hex = (n: number) => Math.round(n / best!.n).toString(16).padStart(2, '0');
      return `#${hex(best.r)}${hex(best.g)}${hex(best.b)}`;
    } catch {
      return '#000000';
    }
  }

  async function openEditor(run: TextRun, anchorEl: HTMLElement) {
    const rect = anchorEl.getBoundingClientRect();
    // Try to find the rendered textLayer span — matching by text AND position closeness — to get pixel-perfect bounds.
    const pageEl = anchorEl.closest('[data-page-source]') as HTMLElement | null;
    if (pageEl) {
      const tl = pageEl.querySelector('.textLayer');
      if (tl) {
        const pr = pageEl.getBoundingClientRect();
        const spans = Array.from(tl.querySelectorAll('span')) as HTMLSpanElement[];
        const candidates = spans.filter((s) => s.textContent === run.text);
        let best: HTMLSpanElement | null = null;
        let bestDist = Infinity;
        for (const s of candidates) {
          const sr = s.getBoundingClientRect();
          const sy = (sr.y - pr.y) / scale;
          const d = Math.abs(sy - run.y);
          if (d < bestDist) { bestDist = d; best = s; }
        }
        if (best) {
          const sr = best.getBoundingClientRect();
          run = {
            ...run,
            x: (sr.x - pr.x) / scale,
            y: (sr.y - pr.y) / scale,
            width: sr.width / scale,
            height: sr.height / scale,
          };
        }
      }
    }
    const baseStyle: TextStyle = {
      fontFamily: resolveFontFromName(run.fontName).family,
      fontSize: Math.round(run.fontSize),
      bold: /bold/i.test(run.fontName),
      italic: /italic|oblique/i.test(run.fontName),
      underline: false,
      strikethrough: false,
      align: 'left',
      color: '#000000',
    };
    // Set the editor immediately so the input opens; sample color async
    setEditing({ run, value: run.text, style: baseStyle, anchor: { x: rect.left, y: rect.top } });
    requestAnimationFrame(() => inputRef.current?.focus());
    const color = await sampleRunColor(run);
    setEditing((cur) => (cur && cur.run === run ? { ...cur, style: { ...cur.style, color } } : cur));
  }

  if (tool !== 'edit-text' || !runs) return null;

  return (
    <>
      <div className="absolute inset-0" style={{ width, height, pointerEvents: 'auto', zIndex: 6 }}>
        {!editing && runs.map((r, i) => (
          <button
            key={i}
            className="absolute border border-transparent hover:border-accent-500 hover:bg-accent-500/20 hover:shadow-[0_0_0_2px_rgba(59,130,246,0.3)] rounded-sm transition-colors"
            style={{
              left: r.x * scale,
              top: r.y * scale,
              width: r.width * scale,
              height: r.height * scale * 1.2,
            }}
            title={`Click to edit: "${r.text}"`}
            onClick={(e) => openEditor(r, e.currentTarget)}
          />
        ))}
        {editing && (
          <div
            className="absolute"
            style={{
              left: editing.run.x * scale,
              top: editing.run.y * scale,
              width: Math.max(160, editing.run.width * scale * 1.2),
              minHeight: editing.run.height * scale * 1.5,
            }}
          >
            <input
              ref={inputRef}
              value={editing.value}
              spellCheck
              autoCorrect="on"
              autoCapitalize="sentences"
              onChange={(e) => setEditing({ ...editing, value: e.target.value })}
              onBlur={(e) => {
                // Don't commit if focus moved into the toolbar
                const next = e.relatedTarget as HTMLElement | null;
                if (next && next.closest('[data-text-toolbar]')) return;
                commitEdit();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitEdit();
                if (e.key === 'Escape') setEditing(null);
              }}
              style={{
                fontSize: editing.style.fontSize * scale,
                fontFamily: editing.style.fontFamily,
                fontWeight: editing.style.bold ? 700 : 400,
                fontStyle: editing.style.italic ? 'italic' : 'normal',
                textDecoration: [editing.style.underline && 'underline', editing.style.strikethrough && 'line-through']
                  .filter(Boolean).join(' '),
                textAlign: editing.style.align as any,
                color: editing.style.color,
                padding: '2px 4px',
                border: '2px solid #3b82f6',
                borderRadius: 3,
                background: '#fff',
                width: '100%',
                outline: 'none',
                boxShadow: '0 4px 16px rgba(59,130,246,0.3)',
              }}
            />
          </div>
        )}
      </div>
      <div data-text-toolbar>
        <TextFormatToolbar
          open={!!editing}
          anchor={editing?.anchor ?? null}
          value={editing?.style ?? defaultStyle}
          onChange={(next) => editing && setEditing({ ...editing, style: next })}
        />
      </div>
    </>
  );
}

const defaultStyle: TextStyle = {
  fontFamily: 'Helvetica',
  fontSize: 12,
  bold: false,
  italic: false,
  underline: false,
  strikethrough: false,
  align: 'left',
  color: '#000000',
};

function styleDiffersFromDefault(s: TextStyle, r: TextRun) {
  return (
    s.bold !== /bold/i.test(r.fontName) ||
    s.italic !== /italic|oblique/i.test(r.fontName) ||
    s.underline ||
    s.strikethrough ||
    s.align !== 'left' ||
    s.color !== '#000000' ||
    Math.round(s.fontSize) !== Math.round(r.fontSize)
  );
}
