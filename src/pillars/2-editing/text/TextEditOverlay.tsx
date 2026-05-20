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

  /**
   * Render the page, then pixel-scan a generous band around the approximate bounds to find
   * the *actual* visible glyph bounding box. Returns matched fg/bg colors AND tight bounds
   * so cover & FreeText hide every original glyph pixel without leakage.
   *
   * For X bounds we scan a HORIZONTAL strip that extends from the click point
   * outwards until we hit pure background — this catches glyphs the textLayer
   * split into separate spans (the textLayer is unreliable for full-line bounds).
   */
  async function analyzeRun(approx: { x: number; y: number; width: number; height: number }): Promise<{
    fg: string; bg: string; tight: { x: number; y: number; width: number; height: number };
    fontSizePt: number; bold: boolean;
  }> {
    const fallback = { fg: '#000000', bg: '#ffffff', tight: approx, fontSizePt: approx.height, bold: false };
    try {
      const page = await doc.getPage(pageIndex);
      const k = 1.5;
      const vp = page.getViewport({ scale: k });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(vp.width);
      canvas.height = Math.ceil(vp.height);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return fallback;
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      // Scan band: take the full line's vertical extent (height * 2.5) and the full page width.
      // The line-finder below trims the X to only the actual glyph run.
      const padBand = approx.height * 1.5;
      const sx = 0;
      const sy = Math.max(0, Math.floor((approx.y - padBand) * k));
      const sw = canvas.width;
      const sh = Math.min(canvas.height - sy, Math.ceil((approx.height + padBand * 2) * k));
      if (sw <= 0 || sh <= 0) return fallback;
      const img = ctx.getImageData(sx, sy, sw, sh).data;

      const bucket = new Map<string, { r: number; g: number; b: number; n: number }>();
      let bgR = 0, bgG = 0, bgB = 0, bgN = 0;
      const isBg = (r: number, g: number, b: number) => {
        const brightness = r * 0.299 + g * 0.587 + b * 0.114;
        return brightness > 215;
      };

      // Build an X-projection (per-column count of fg pixels). Then walk outward from
      // the clicked X to find the run boundaries (gap of >= gapThreshold columns of zero).
      const colCounts = new Int32Array(sw);
      const rowCounts = new Int32Array(sh);
      for (let py = 0; py < sh; py++) {
        for (let px = 0; px < sw; px++) {
          const i = (py * sw + px) * 4;
          const r = img[i]!;
          const g = img[i + 1]!;
          const b = img[i + 2]!;
          const a = img[i + 3]!;
          if (a < 128) continue;
          if (isBg(r, g, b)) {
            bgR += r; bgG += g; bgB += b; bgN += 1;
            continue;
          }
          colCounts[px]! += 1;
          rowCounts[py]! += 1;
          // Sample fg colors only for pixels near the clicked X to avoid color contamination
          // from neighbours.
          const clickPx = Math.round((approx.x + approx.width / 2) * k);
          if (Math.abs(px - clickPx) < approx.width * k) {
            const qk = `${Math.round(r / 16)}-${Math.round(g / 16)}-${Math.round(b / 16)}`;
            const e = bucket.get(qk);
            if (e) { e.r += r; e.g += g; e.b += b; e.n += 1; }
            else bucket.set(qk, { r, g, b, n: 1 });
          }
        }
      }

      let best: { r: number; g: number; b: number; n: number } | null = null;
      for (const v of bucket.values()) if (!best || v.n > best.n) best = v;
      const hex = (n: number, denom: number) => Math.round(n / denom).toString(16).padStart(2, '0');
      const fg = best ? `#${hex(best.r, best.n)}${hex(best.g, best.n)}${hex(best.b, best.n)}` : '#000000';
      const bg = bgN > 0 ? `#${hex(bgR, bgN)}${hex(bgG, bgN)}${hex(bgB, bgN)}` : '#ffffff';

      // Find leftmost/rightmost foreground pixel within a sensible "line zone" around the click.
      // Zone width = 8× the font height (~enough for a full line, but bounded so we don't
      // include text from a multi-column layout's other column). This catches glyphs that
      // were separated from each other by gaps (the previous gap-detection approach missed
      // the leftmost stroke of "H" when there was a decoration bar slightly to its left).
      const clickPxAbs = Math.round((approx.x + approx.width / 2) * k);
      const zoneW = Math.round(approx.height * k * 8);
      const zoneLeft = Math.max(0, clickPxAbs - zoneW);
      const zoneRight = Math.min(sw - 1, clickPxAbs + zoneW);
      let xLeftPx = clickPxAbs;
      let xRightPx = clickPxAbs;
      for (let px = zoneLeft; px <= zoneRight; px++) {
        if (colCounts[px]! > 0) {
          if (px < xLeftPx) xLeftPx = px;
          if (px > xRightPx) xRightPx = px;
        }
      }

      // Find Y bounds — only the contiguous run of fg rows containing the click.
      // First, mark each row in [xLeftPx..xRightPx] as has-fg or not.
      const rowHasFg = new Uint8Array(sh);
      for (let py = 0; py < sh; py++) {
        for (let px = xLeftPx; px <= xRightPx; px++) {
          const i = (py * sw + px) * 4;
          const r = img[i]!;
          const g = img[i + 1]!;
          const b = img[i + 2]!;
          const a = img[i + 3]!;
          if (a >= 128 && !isBg(r, g, b)) { rowHasFg[py] = 1; break; }
        }
      }
      // Find click row (clamp to bounds)
      const clickPyBand = Math.max(0, Math.min(sh - 1, Math.round((approx.y + approx.height / 2 - sy / k) * k)));
      // Allow small gaps inside the run (descender or AA dropout) — gap tolerance ~1/8 of approx.height in px
      const yGapTol = Math.max(2, Math.round(approx.height * k * 0.15));
      let minPy = clickPyBand, maxPy = clickPyBand;
      // Walk up
      let gap = 0;
      for (let py = clickPyBand; py >= 0; py--) {
        if (rowHasFg[py]) { minPy = py; gap = 0; }
        else { gap += 1; if (gap > yGapTol) break; }
      }
      // Walk down
      gap = 0;
      for (let py = clickPyBand; py < sh; py++) {
        if (rowHasFg[py]) { maxPy = py; gap = 0; }
        else { gap += 1; if (gap > yGapTol) break; }
      }
      if (maxPy <= 0 || xRightPx <= xLeftPx) return fallback;

      const tight = {
        x: (sx + xLeftPx) / k,
        y: (sy + minPy) / k,
        width: (xRightPx - xLeftPx + 1) / k,
        height: (maxPy - minPy + 1) / k,
      };

      // Derive font-size from tight cap-height. For most fonts: full em ≈ 1.35-1.45 × cap-height.
      // Use 1.35 since headings rarely have descenders we sampled.
      const fontSizePt = tight.height * 1.35;

      // Detect bold by measuring average stroke thickness. For each row inside the bbox,
      // count "runs" of fg pixels; thickness = totalFg / numRuns. Bolder text has thicker strokes.
      let strokeSum = 0, strokeCount = 0;
      for (let py = minPy; py <= maxPy; py++) {
        let inRun = false;
        let runLen = 0;
        for (let px = xLeftPx; px <= xRightPx; px++) {
          const i = (py * sw + px) * 4;
          const r = img[i]!;
          const g = img[i + 1]!;
          const b = img[i + 2]!;
          const a = img[i + 3]!;
          const isFg = a >= 128 && !isBg(r, g, b);
          if (isFg) {
            inRun = true;
            runLen += 1;
          } else if (inRun) {
            strokeSum += runLen;
            strokeCount += 1;
            inRun = false;
            runLen = 0;
          }
        }
        if (inRun) { strokeSum += runLen; strokeCount += 1; }
      }
      const avgStroke = strokeCount > 0 ? strokeSum / strokeCount : 0;
      // Normalize stroke by font height. A regular weight has stroke ≈ 6-8% of cap-height;
      // a bold has stroke ≈ 12-16% of cap-height.
      const strokeRatio = avgStroke / (maxPy - minPy + 1);
      const bold = strokeRatio > 0.10;

      // Sample bg from FOUR strips around the bbox (above, below, sides) and use the
      // most common color — this prevents picking up adjacent text or graphics.
      const bgVotes = new Map<string, { r: number; g: number; b: number; n: number }>();
      const addBgPx = (px: number, py: number) => {
        if (px < 0 || px >= sw || py < 0 || py >= sh) return;
        const i = (py * sw + px) * 4;
        const r = img[i]!;
        const g = img[i + 1]!;
        const b = img[i + 2]!;
        const a = img[i + 3]!;
        if (a < 128) return;
        const qk = `${Math.round(r / 8)}-${Math.round(g / 8)}-${Math.round(b / 8)}`;
        const e = bgVotes.get(qk);
        if (e) { e.r += r; e.g += g; e.b += b; e.n += 1; }
        else bgVotes.set(qk, { r, g, b, n: 1 });
      };
      const margin = Math.max(3, Math.round((maxPy - minPy) * 0.3));
      // Above strip
      for (let py = Math.max(0, minPy - margin); py < minPy - 1; py++) {
        for (let px = xLeftPx; px <= xRightPx; px++) addBgPx(px, py);
      }
      // Below strip
      for (let py = maxPy + 2; py < Math.min(sh, maxPy + margin); py++) {
        for (let px = xLeftPx; px <= xRightPx; px++) addBgPx(px, py);
      }
      // Left strip
      for (let py = minPy; py <= maxPy; py++) {
        for (let px = Math.max(0, xLeftPx - margin); px < xLeftPx - 1; px++) addBgPx(px, py);
      }
      // Right strip
      for (let py = minPy; py <= maxPy; py++) {
        for (let px = xRightPx + 2; px < Math.min(sw, xRightPx + margin); px++) addBgPx(px, py);
      }
      let bgBest: { r: number; g: number; b: number; n: number } | null = null;
      for (const v of bgVotes.values()) if (!bgBest || v.n > bgBest.n) bgBest = v;
      const bgFinal = bgBest
        ? `#${hex(bgBest.r, bgBest.n)}${hex(bgBest.g, bgBest.n)}${hex(bgBest.b, bgBest.n)}`
        : bg;

      return { fg, bg: bgFinal, tight, fontSizePt, bold };
    } catch {
      return fallback;
    }
  }

  /** Find all textLayer spans visually adjacent to the clicked one (same baseline). */
  function lineSpans(clicked: HTMLSpanElement, pageEl: HTMLElement): HTMLSpanElement[] {
    const all = Array.from(pageEl.querySelectorAll('.textLayer span')) as HTMLSpanElement[];
    const cr = clicked.getBoundingClientRect();
    // Use the BASELINE (bottom of the span) as the primary signal — height can vary
    // span-to-span if PDF.js splits a heading but baseline is stable.
    const cBaseline = cr.bottom;
    const ch = cr.height;
    return all.filter((s) => {
      const r = s.getBoundingClientRect();
      // Match if baseline within 0.4 × clicked height (covers ascender/descender variations).
      return Math.abs(r.bottom - cBaseline) < ch * 0.4;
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
    let prevRight = -Infinity;
    let prevHeight = 0;
    for (const m of sortedMates) {
      const mr = m.getBoundingClientRect();
      xMin = Math.min(xMin, mr.left);
      xMax = Math.max(xMax, mr.right);
      yMin = Math.min(yMin, mr.top);
      yMax = Math.max(yMax, mr.bottom);
      const txt = m.textContent || '';
      // Insert a space between mates only if there's a real visible gap (>= 0.25 × span height).
      // PDF.js splits a single word into multiple spans ("A","ppo","i"); those should be joined
      // without a space, but truly separate words (with a textLayer span containing " ") get one.
      const gap = mr.left - prevRight;
      const needSpace = prevRight > -Infinity && gap > Math.max(prevHeight, mr.height) * 0.25 && !mergedText.endsWith(' ') && !txt.startsWith(' ');
      mergedText += (needSpace ? ' ' : '') + txt;
      prevRight = mr.right;
      prevHeight = mr.height;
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

    // PDF.js loads embedded fonts as `g_d<page>_f<idx>` and registers them in
    // document.fonts, but the textLayer span CSS often shows just "sans-serif".
    // To get a PIXEL-PERFECT font match, look up the loaded PDF.js fonts and use
    // the one most-likely associated with this page (heuristic: first or by size).
    function pickPdfJsFont(approxFontSize: number): string {
      const loaded: string[] = [];
      for (const ff of (document as any).fonts) {
        if (ff.status === 'loaded' && /^g_d\d+_f\d+$/.test(ff.family)) loaded.push(ff.family);
      }
      // For headings (large size), prefer the LAST g_d*_f* (often the heading font);
      // for body, prefer the FIRST. This is a coarse heuristic.
      if (!loaded.length) return 'Inter';
      if (approxFontSize > 18) return loaded[loaded.length - 1]!;
      return loaded[0]!;
    }
    const generatedFontMatch = /^"?(g_d\d+_f\d+)"?/.exec(fontFamilyCss);
    const approxFontSize = cssFontSize / scale;
    const replacementFamily = generatedFontMatch ? generatedFontMatch[1]! : pickPdfJsFont(approxFontSize);
    const style: TextStyle = {
      fontFamily: replacementFamily,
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
    // Pixel-scan for colors, weight, and (sanity-clamped) bounds + font size.
    const { fg, bg, tight, fontSizePt, bold } = await analyzeRun(bounds);
    // Sanity guards: if pixel detection blew up vertically (multi-line bleed), fall back
    // to the textLayer-derived bounds. Width can grow modestly past textLayer (PDF.js
    // split-span case) but cap at 2× of textLayer width.
    const maxFontSize = Math.max(approxFontSize * 1.6, 14);
    const safeFontSize = Math.min(fontSizePt, maxFontSize);
    const heightRatio = tight.height / Math.max(1, bounds.height);
    const widthRatio = tight.width / Math.max(1, bounds.width);
    const safeBounds = (heightRatio > 1.8 || widthRatio > 2.5)
      ? bounds
      : tight;
    setEditing((cur) => {
      if (!cur || cur.run.x !== run.x || cur.run.y !== run.y) return cur;
      return {
        ...cur,
        bg,
        bounds: safeBounds,
        style: {
          ...cur.style,
          color: fg,
          fontSize: Math.max(8, Math.round(safeFontSize)),
          bold: bold || cur.style.bold,
        },
      };
    });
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
    // Very generous padding so subpixel rounding, AA fringes, or detector misses don't
    // leave any glyph stroke peeking through.
    const padX = Math.max(6, bounds.height * 0.5);
    const padTop = Math.max(4, bounds.height * 0.35);
    const padBottom = Math.max(4, bounds.height * 0.35);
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
      // FreeText fills the full cover rect so the text positions consistently with the
      // covered original. Width = cover width to avoid Konva text-wrapping.
      const ft: FreeTextAnnot = {
        id: freetextId,
        type: 'freetext',
        pageIndex,
        createdAt: now,
        modifiedAt: now,
        color: style.color,
        opacity: 1,
        rect: {
          x: bounds.x - padX,
          y: bounds.y - padTop,
          width: bounds.width + padX * 2,
          height: bounds.height + padTop + padBottom,
        },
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
          {/* Opaque mask covering the original text — generous padding to defeat AA fringes */}
          <div
            className="absolute"
            style={{
              top: -Math.max(3, editing.bounds.height * 0.25) * scale,
              bottom: -Math.max(3, editing.bounds.height * 0.25) * scale,
              left: -Math.max(3, editing.bounds.height * 0.2) * scale,
              right: -Math.max(3, editing.bounds.height * 0.2) * scale,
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
