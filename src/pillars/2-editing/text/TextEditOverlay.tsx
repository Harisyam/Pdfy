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

/**
 * Word-style inline text edit. When the Edit Text tool is active:
 * - Hovering text shows a faint cyan outline (no permanent boxes).
 * - Clicking a text run opens a contenteditable INPUT that sits exactly where the
 *   text is, matching font-family / font-size / color of the original — so it
 *   looks like you're typing into the page itself.
 * - On commit the original is fully covered (using the merged bounds of all
 *   textLayer spans on the same baseline) and a FreeText with the same style
 *   replaces it.
 */
interface EditingState {
  run: TextRun;
  /** Merged bounds of all line-mates in PDF user units (top-left origin). */
  bounds: { x: number; y: number; width: number; height: number };
  /** Sampled background color from underneath the run (used to mask original glyphs). */
  bg: string;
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

  async function sampleColors(rect: { x: number; y: number; width: number; height: number }): Promise<{ fg: string; bg: string }> {
    try {
      const page = await doc.getPage(pageIndex);
      const k = 1.5;
      const vp = page.getViewport({ scale: k });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(vp.width);
      canvas.height = Math.ceil(vp.height);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return { fg: '#000000', bg: '#ffffff' };
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const sx = Math.max(0, Math.floor(rect.x * k));
      const sy = Math.max(0, Math.floor(rect.y * k));
      const sw = Math.min(canvas.width - sx, Math.ceil(rect.width * k));
      const sh = Math.min(canvas.height - sy, Math.ceil(rect.height * k * 1.4));
      if (sw <= 0 || sh <= 0) return { fg: '#000000', bg: '#ffffff' };
      const img = ctx.getImageData(sx, sy, sw, sh).data;
      const bucket = new Map<string, { r: number; g: number; b: number; n: number }>();
      let bgR = 0, bgG = 0, bgB = 0, bgN = 0;
      for (let i = 0; i < img.length; i += 4) {
        const r = img[i]!;
        const g = img[i + 1]!;
        const b = img[i + 2]!;
        const a = img[i + 3]!;
        if (a < 128) continue;
        const brightness = r * 0.299 + g * 0.587 + b * 0.114;
        if (brightness > 220) {
          // background candidate
          bgR += r; bgG += g; bgB += b; bgN += 1;
          continue;
        }
        const qk = `${Math.round(r / 16)}-${Math.round(g / 16)}-${Math.round(b / 16)}`;
        const e = bucket.get(qk);
        if (e) { e.r += r; e.g += g; e.b += b; e.n += 1; }
        else bucket.set(qk, { r, g, b, n: 1 });
      }
      let best: { r: number; g: number; b: number; n: number } | null = null;
      for (const v of bucket.values()) if (!best || v.n > best.n) best = v;
      const hex = (n: number, denom: number) => Math.round(n / denom).toString(16).padStart(2, '0');
      const fg = best ? `#${hex(best.r, best.n)}${hex(best.g, best.n)}${hex(best.b, best.n)}` : '#000000';
      const bg = bgN > 0 ? `#${hex(bgR, bgN)}${hex(bgG, bgN)}${hex(bgB, bgN)}` : '#ffffff';
      return { fg, bg };
    } catch {
      return { fg: '#000000', bg: '#ffffff' };
    }
  }

  /** Find all textLayer spans visually adjacent to the clicked one (same baseline + similar height). */
  function lineSpans(clicked: HTMLSpanElement, pageEl: HTMLElement): HTMLSpanElement[] {
    const all = Array.from(pageEl.querySelectorAll('.textLayer span')) as HTMLSpanElement[];
    const cr = clicked.getBoundingClientRect();
    const cy = cr.top + cr.height / 2;
    const ch = cr.height;
    return all.filter((s) => {
      const r = s.getBoundingClientRect();
      const sy = r.top + r.height / 2;
      return Math.abs(sy - cy) < ch * 0.5 && Math.abs(r.height - ch) < ch * 0.35;
    });
  }

  async function openEditorFromSpan(span: HTMLSpanElement, pageEl: HTMLElement) {
    const pr = pageEl.getBoundingClientRect();
    const sr = span.getBoundingClientRect();
    const cs = getComputedStyle(span);

    // Merge bounds across line-mates
    const mates = lineSpans(span, pageEl);
    let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
    let mergedText = '';
    const sortedMates = [...mates].sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    for (const m of sortedMates) {
      const mr = m.getBoundingClientRect();
      xMin = Math.min(xMin, mr.left);
      xMax = Math.max(xMax, mr.right);
      yMin = Math.min(yMin, mr.top);
      yMax = Math.max(yMax, mr.bottom);
      mergedText += (mergedText ? ' ' : '') + (m.textContent || '');
    }
    // If we couldn't find mates, fall back to the clicked span alone
    if (xMin === Infinity) {
      xMin = sr.left; xMax = sr.right; yMin = sr.top; yMax = sr.bottom;
      mergedText = span.textContent || '';
    }
    const bounds = {
      x: (xMin - pr.left) / scale,
      y: (yMin - pr.top) / scale,
      width: (xMax - xMin) / scale,
      height: (yMax - yMin) / scale,
    };

    // Best-effort guess of font-size from CSS (textLayer scales fontSize via transform)
    let cssFontSize = parseFloat(cs.fontSize) || 12;
    // textLayer typically applies a CSS transform: scale(...) — read that to get effective size
    const transform = cs.transform;
    if (transform && transform !== 'none') {
      const m = /matrix\(([^)]+)\)/.exec(transform);
      if (m) {
        const parts = m[1]!.split(',').map((p) => parseFloat(p.trim()));
        const sx = Math.hypot(parts[0]!, parts[1]!);
        cssFontSize = cssFontSize * sx;
      }
    }
    const fontFamilyCss = cs.fontFamily;

    // Find an extractTextRuns run nearest by position so we can store editor context
    const allRuns = runs ?? [];
    let best: TextRun | null = null;
    let bestD = Infinity;
    for (const rn of allRuns) {
      const d = Math.abs(rn.y - bounds.y) + Math.abs(rn.x - bounds.x);
      if (d < bestD) { bestD = d; best = rn; }
    }
    const run: TextRun = best ?? {
      pageIndex,
      text: mergedText,
      fontName: 'sans-serif',
      fontSize: cssFontSize / scale,
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      itemIndex: -1,
    };

    const style: TextStyle = {
      fontFamily: fontFamilyCss || resolveFontFromName(run.fontName).family,
      fontSize: Math.round(cssFontSize / scale),
      bold: /bold|700|800|900/i.test(cs.fontWeight) || /bold/i.test(run.fontName),
      italic: cs.fontStyle === 'italic' || /italic|oblique/i.test(run.fontName),
      underline: false,
      strikethrough: false,
      align: 'left',
      color: '#000000',
    };

    setEditing({
      run,
      bounds,
      bg: '#ffffff',
      value: mergedText,
      style,
      anchor: { x: sr.left, y: sr.top },
    });
    requestAnimationFrame(() => inputRef.current?.focus());
    // Async-sample fg + bg color from rendered canvas
    const { fg, bg } = await sampleColors(bounds);
    setEditing((cur) => (cur && cur.run.x === run.x && cur.run.y === run.y ? { ...cur, bg, style: { ...cur.style, color: fg } } : cur));
  }

  function commitEdit() {
    if (!editing) return;
    const { bounds, value: newText, style, run, bg } = editing;
    if (newText === run.text && !styleDiffersFromDefault(style, run)) {
      setEditing(null);
      return;
    }
    const now = Date.now();
    const coverId = newId('a');
    const freetextId = newId('a');
    useStore.getState().addTextEdit(pageIndex, run.text, newText, coverId, freetextId);
    // Tight padding — the merged bounds already contain everything visually.
    const padX = Math.max(2, bounds.height * 0.15);
    const padTop = Math.max(2, bounds.height * 0.1);
    const padBottom = Math.max(2, bounds.height * 0.15);
    const cover: ShapeAnnot = {
      id: coverId,
      type: 'rect',
      pageIndex,
      createdAt: now,
      modifiedAt: now,
      color: bg,
      opacity: 1,
      rect: {
        x: bounds.x - padX,
        y: bounds.y - padTop,
        width: bounds.width + padX * 2,
        height: bounds.height + padTop + padBottom,
      },
      strokeWidth: 0,
      fill: bg,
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
        rect: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height + padTop + padBottom },
        text: newText,
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        bold: style.bold,
        italic: style.italic,
        underline: style.underline,
        strikethrough: style.strikethrough,
        align: style.align,
        border: 0,
        background: 'transparent',
      };
      addAnnotation(ft);
    }
    setEditing(null);
  }

  if (tool !== 'edit-text') return null;

  return (
    <>
      {/* Click capture layer over the whole page — invisible. Picks the textLayer span at click. */}
      {!editing && (
        <div
          className="absolute inset-0"
          style={{ width, height, pointerEvents: 'auto', zIndex: 6, cursor: 'text' }}
          onMouseDown={(e) => {
            const tgt = e.target as HTMLElement;
            // Find the textLayer span under the pointer
            const pageEl = (e.currentTarget as HTMLElement).closest('[data-page-source]') as HTMLElement | null;
            if (!pageEl) return;
            // Temporarily disable pointer-events on this overlay to do an elementFromPoint lookup
            (e.currentTarget as HTMLElement).style.pointerEvents = 'none';
            const under = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
            (e.currentTarget as HTMLElement).style.pointerEvents = 'auto';
            const span = under?.closest('.textLayer span') as HTMLSpanElement | null;
            if (span) openEditorFromSpan(span, pageEl);
            // else: clicked on whitespace — do nothing (Word-like)
          }}
        />
      )}
      {editing && (
        <div
          className="absolute"
          style={{
            left: editing.bounds.x * scale,
            top: editing.bounds.y * scale,
            width: editing.bounds.width * scale,
            height: editing.bounds.height * scale,
            zIndex: 8,
          }}
        >
          {/* Opaque mask covering the original text */}
          <div
            className="absolute"
            style={{
              inset: `-${Math.max(2, editing.bounds.height * 0.1) * scale}px -${Math.max(2, editing.bounds.height * 0.15) * scale}px`,
              background: editing.bg,
              borderRadius: 2,
            }}
          />
          <input
            ref={inputRef}
            value={editing.value}
            spellCheck
            autoCorrect="on"
            autoCapitalize="sentences"
            onChange={(e) => setEditing({ ...editing, value: e.target.value })}
            onBlur={(e) => {
              const next = e.relatedTarget as HTMLElement | null;
              if (next && next.closest('[data-text-toolbar]')) return;
              commitEdit();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit();
              if (e.key === 'Escape') setEditing(null);
            }}
            style={{
              position: 'relative',
              fontSize: editing.style.fontSize * scale,
              fontFamily: editing.style.fontFamily,
              fontWeight: editing.style.bold ? 700 : 400,
              fontStyle: editing.style.italic ? 'italic' : 'normal',
              textDecoration: [editing.style.underline && 'underline', editing.style.strikethrough && 'line-through']
                .filter(Boolean).join(' '),
              textAlign: editing.style.align as any,
              color: editing.style.color,
              padding: 0,
              border: 'none',
              outline: `2px solid rgba(59,130,246,0.6)`,
              outlineOffset: 2,
              borderRadius: 2,
              background: 'transparent',
              width: '100%',
              height: '100%',
              lineHeight: 1,
              caretColor: editing.style.color,
            }}
          />
        </div>
      )}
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
