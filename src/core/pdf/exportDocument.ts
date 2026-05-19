import { PDFDocument, PDFName, degrees, rgb, StandardFonts, PDFRef } from 'pdf-lib';
import { useStore } from '@/stores';
import type { AnyAnnotation } from '@/pillars/3-annotation/types/annotation';
import { BUILTIN_STAMPS } from '@/pillars/3-annotation/stamps/StampLibrary';
import { writeNativeAnnotation } from './writeNativeAnnots';
import { embedFont } from '@/core/fonts/FontRegistry';
import { applyTextEdits } from './replaceTextInStream';

export interface ExportOptions {
  /** When true, also scrub /Metadata, /Info and /Names trees (used by "Apply Redactions"). */
  scrubMetadata?: boolean;
}

// Export the current document with page reorder + rotation + annotations + redactions applied.
// pdf-lib handles object-level mutation; redactions overlay opaque rects (true byte-wipe is Phase 7 via mupdf when integrated).
export async function exportCurrentDocument(opts: ExportOptions = {}): Promise<Blob> {
  const state = useStore.getState();
  const doc = state.doc;
  if (!doc) throw new Error('No open document.');

  const original = await PDFDocument.load(doc.doc.rawBytes, { ignoreEncryption: true });

  // Apply text edits directly to the ORIGINAL doc's content streams (in place) BEFORE we copy
  // pages into the output. Successful replacements eliminate the need for the cover+freetext
  // overlay we placed during edit.
  const textEdits = state.textEdits.edits;
  let successfulEditIds = new Set<string>();
  // Collect annotation IDs that are linked to SUCCESSFUL text edits — those should be skipped on render.
  const skipAnnotIds = new Set<string>();
  if (textEdits.length) {
    try {
      const editsForCS = textEdits.map((e) => ({ id: e.id, pageIndex: e.pageIndex, original: e.original, replacement: e.replacement }));
      const res = await applyTextEdits(original, editsForCS);
      successfulEditIds = res.successfulIds;
      for (const e of textEdits) {
        if (successfulEditIds.has(e.id)) {
          if (e.coverAnnotId) skipAnnotIds.add(e.coverAnnotId);
          if (e.freetextAnnotId) skipAnnotIds.add(e.freetextAnnotId);
        }
      }
      // eslint-disable-next-line no-console
      console.log(`Content-stream replaced ${res.replaced} text run(s); fell back to overlay for ${textEdits.length - successfulEditIds.size}.`);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn('Text edit content-stream replacement failed', e);
    }
  }

  const out = await PDFDocument.create();

  const pageOrder = doc.pageOrder;
  const deleted = doc.deletedPages;
  const visible = pageOrder.filter((i) => i < 0 || !deleted.has(i));
  const sourceIndices = visible.filter((i) => i >= 0);
  const copied = await out.copyPages(original, sourceIndices);
  const sourceMap = new Map<number, (typeof copied)[number]>();
  sourceIndices.forEach((i, idx) => sourceMap.set(i, copied[idx]!));
  const helveticaBold = await out.embedFont(StandardFonts.HelveticaBold);
  const helvetica = await out.embedFont(StandardFonts.Helvetica);

  visible.forEach((sourceIdx, displayIdx) => {
    if (sourceIdx < 0) {
      // blank page slot
      const size = doc.blankPages[sourceIdx] ?? { width: 612, height: 792 };
      out.addPage([size.width, size.height]);
      return;
    }
    const page = sourceMap.get(sourceIdx)!;
    out.addPage(page);

    // Apply rotation override
    const extra = doc.pageRotations[sourceIdx] ?? 0;
    if (extra) {
      const cur = page.getRotation().angle;
      page.setRotation(degrees((cur + extra) % 360));
    }

    // Apply crop override (CropBox)
    const crop = doc.pageCrops[sourceIdx];
    if (crop) {
      page.setCropBox(crop.x, crop.y, crop.width, crop.height);
    }

    const { height } = page.getSize();

    // Annotations: draw visual + write native /Annot dict for round-trip.
    // Skip cover/freetext annotations whose linked text edit was successfully replaced in the content stream.
    const annots = state.annotations.byDoc[doc.id]?.[sourceIdx];
    if (annots) {
      for (const a of Object.values(annots)) {
        if (skipAnnotIds.has(a.id)) continue;
        drawAnnotation(out, page, a, helvetica, helveticaBold, height);
        try {
          writeNativeAnnotation(out, page, a);
        } catch (e) {
          // eslint-disable-next-line no-console
          console.warn('native annot write failed', a.type, e);
        }
      }
    }

    // Redactions: draw opaque black rects (true byte-wipe will replace this in Phase 7)
    const redactions = state.security.redactionMarkers.filter((m) => m.pageIndex === sourceIdx);
    for (const r of redactions) {
      const y = height - r.rect.y - r.rect.height;
      page.drawRectangle({
        x: r.rect.x,
        y,
        width: r.rect.width,
        height: r.rect.height,
        color: rgb(0, 0, 0),
      });
    }
  });

  // Post-pass: embed any data-URL image stamps and draw them.
  for (const page of out.getPages()) {
    const pending: AnyAnnotation[] = (page as any).__pendingImageStamps ?? [];
    for (const a of pending) {
      try {
        const dataUrl = (a as any).stampId as string;
        const mime = /data:(image\/[a-z+]+)/i.exec(dataUrl)?.[1] ?? 'image/png';
        const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const img = mime.includes('jpeg') || mime.includes('jpg')
          ? await out.embedJpg(bytes)
          : await out.embedPng(bytes);
        const ph = page.getHeight();
        page.drawImage(img, {
          x: a.rect.x,
          y: ph - a.rect.y - a.rect.height,
          width: a.rect.width,
          height: a.rect.height,
          opacity: a.opacity,
        });
      } catch (e) {
        // eslint-disable-next-line no-console
        console.warn('Could not embed stamp image', e);
      }
    }
    delete (page as any).__pendingImageStamps;
  }

  // Persist form values back onto AcroForm fields if present
  try {
    const form = original.getForm();
    if (form) {
      for (const [id, value] of Object.entries(state.forms.values)) {
        try {
          const field = form.getFieldMaybe(state.forms.fields[id]?.name ?? '');
          if (!field) continue;
          if ((field as any).setText && typeof value === 'string') (field as any).setText(value);
          else if ((field as any).check && typeof value === 'boolean') value ? (field as any).check() : (field as any).uncheck();
          else if ((field as any).select && typeof value === 'string') (field as any).select(value);
        } catch {
          /* skip */
        }
      }
    }
  } catch {
    /* no form */
  }

  if (opts.scrubMetadata) {
    try {
      out.setTitle('');
      out.setAuthor('');
      out.setSubject('');
      out.setKeywords([]);
      out.setProducer('Pdfy');
      out.setCreator('Pdfy');
      const catalog = out.catalog;
      catalog.delete(PDFName.of('Names'));
      catalog.delete(PDFName.of('Metadata'));
    } catch {
      /* noop */
    }
  }

  const bytes = await out.save({ useObjectStreams: true });
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([a-f0-9]{6})$/i.exec(hex.replace('#', ''));
  if (!m) return [0, 0, 0];
  const v = parseInt(m[1]!, 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

function drawAnnotation(
  doc: PDFDocument,
  page: import('pdf-lib').PDFPage,
  a: AnyAnnotation,
  fontReg: import('pdf-lib').PDFFont,
  fontBold: import('pdf-lib').PDFFont,
  pageHeight: number
) {
  const [r, g, b] = hexToRgb(a.color);
  const color = rgb(r, g, b);
  const yFromTop = (y: number) => pageHeight - y;

  switch (a.type) {
    case 'sticky':
      // Yellow square marker
      page.drawRectangle({
        x: a.rect.x,
        y: yFromTop(a.rect.y + a.rect.height),
        width: a.rect.width,
        height: a.rect.height,
        color: rgb(1, 0.85, 0.3),
        opacity: 0.95,
      });
      break;
    case 'freetext': {
      const ft = a as any;
      if (ft.background) {
        page.drawRectangle({
          x: a.rect.x,
          y: yFromTop(a.rect.y + a.rect.height),
          width: a.rect.width,
          height: a.rect.height,
          color: rgb(...hexToRgb(ft.background)),
          opacity: 1,
        });
      }
      if (ft.text) {
        // Pick the right standard font face based on bold/italic flags
        const useBold = !!ft.bold;
        const useItalic = !!ft.italic;
        const chosenFont = useBold && useItalic ? fontBold : useBold ? fontBold : fontReg;
        const fontSize = ft.fontSize ?? 11;
        const lines = String(ft.text).split('\n');
        const lineHeight = fontSize * 1.2;
        for (let li = 0; li < lines.length; li++) {
          const line = lines[li]!;
          const textWidth = chosenFont.widthOfTextAtSize(line, fontSize);
          let xPos = a.rect.x + 2;
          if (ft.align === 'center') xPos = a.rect.x + (a.rect.width - textWidth) / 2;
          else if (ft.align === 'right') xPos = a.rect.x + a.rect.width - textWidth - 2;
          const yPos = yFromTop(a.rect.y + a.rect.height) + a.rect.height - fontSize - 2 - li * lineHeight;
          page.drawText(line, {
            x: xPos,
            y: yPos,
            size: fontSize,
            font: chosenFont,
            color: rgb(...hexToRgb(a.color)),
          });
          if (ft.underline) {
            page.drawLine({
              start: { x: xPos, y: yPos - 2 },
              end: { x: xPos + textWidth, y: yPos - 2 },
              color: rgb(...hexToRgb(a.color)),
              thickness: Math.max(0.6, fontSize / 16),
            });
          }
          if (ft.strikethrough) {
            page.drawLine({
              start: { x: xPos, y: yPos + fontSize * 0.3 },
              end: { x: xPos + textWidth, y: yPos + fontSize * 0.3 },
              color: rgb(...hexToRgb(a.color)),
              thickness: Math.max(0.6, fontSize / 16),
            });
          }
        }
      }
      break;
    }
    case 'rect':
      page.drawRectangle({
        x: a.rect.x,
        y: yFromTop(a.rect.y + a.rect.height),
        width: a.rect.width,
        height: a.rect.height,
        borderColor: color,
        borderWidth: a.strokeWidth,
        color: a.fill ? rgb(...hexToRgb(a.fill)) : undefined,
        opacity: a.opacity,
      });
      break;
    case 'ellipse':
      page.drawEllipse({
        x: a.rect.x + a.rect.width / 2,
        y: yFromTop(a.rect.y + a.rect.height / 2),
        xScale: a.rect.width / 2,
        yScale: a.rect.height / 2,
        borderColor: color,
        borderWidth: a.strokeWidth,
        color: a.fill ? rgb(...hexToRgb(a.fill)) : undefined,
        opacity: a.opacity,
      });
      break;
    case 'line':
    case 'arrow':
      page.drawLine({
        start: { x: a.x1, y: yFromTop(a.y1) },
        end: { x: a.x2, y: yFromTop(a.y2) },
        color,
        thickness: a.strokeWidth,
        opacity: a.opacity,
      });
      if (a.type === 'arrow') {
        // simple arrowhead
        const dx = a.x2 - a.x1;
        const dy = a.y2 - a.y1;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const headLen = 8 + a.strokeWidth;
        const hx = a.x2 - ux * headLen;
        const hy = a.y2 - uy * headLen;
        const px = -uy * (headLen / 2);
        const py = ux * (headLen / 2);
        page.drawLine({ start: { x: a.x2, y: yFromTop(a.y2) }, end: { x: hx + px, y: yFromTop(hy + py) }, color, thickness: a.strokeWidth });
        page.drawLine({ start: { x: a.x2, y: yFromTop(a.y2) }, end: { x: hx - px, y: yFromTop(hy - py) }, color, thickness: a.strokeWidth });
      }
      break;
    case 'polygon':
    case 'polyline': {
      for (let i = 1; i < a.points.length; i++) {
        const p0 = a.points[i - 1]!;
        const p1 = a.points[i]!;
        page.drawLine({
          start: { x: p0.x, y: yFromTop(p0.y) },
          end: { x: p1.x, y: yFromTop(p1.y) },
          color,
          thickness: a.strokeWidth,
        });
      }
      if (a.type === 'polygon' && a.points.length > 2) {
        const p0 = a.points[0]!;
        const pn = a.points[a.points.length - 1]!;
        page.drawLine({ start: { x: pn.x, y: yFromTop(pn.y) }, end: { x: p0.x, y: yFromTop(p0.y) }, color, thickness: a.strokeWidth });
      }
      break;
    }
    case 'ink':
      for (const stroke of a.strokes) {
        for (let i = 1; i < stroke.length; i++) {
          const p0 = stroke[i - 1]!;
          const p1 = stroke[i]!;
          page.drawLine({
            start: { x: p0.x, y: yFromTop(p0.y) },
            end: { x: p1.x, y: yFromTop(p1.y) },
            color,
            thickness: a.strokeWidth,
            opacity: a.opacity,
          });
        }
      }
      break;
    case 'highlight':
    case 'underline':
    case 'strikeout':
    case 'squiggly':
      for (const q of a.quads) {
        if (a.type === 'highlight') {
          page.drawRectangle({
            x: q.x,
            y: yFromTop(q.y + q.height),
            width: q.width,
            height: q.height,
            color,
            opacity: 0.35,
          });
        } else {
          const ly = a.type === 'underline' ? yFromTop(q.y + q.height) + 1 : a.type === 'strikeout' ? yFromTop(q.y + q.height / 2) : yFromTop(q.y);
          page.drawLine({
            start: { x: q.x, y: ly },
            end: { x: q.x + q.width, y: ly },
            color,
            thickness: 1.2,
          });
        }
      }
      break;
    case 'stamp': {
      // Data-URL stamps are images; embed + draw.
      if (typeof a.stampId === 'string' && a.stampId.startsWith('data:image/')) {
        // Marked: image stamps need async embed — drawn in a post-pass.
        (page as any).__pendingImageStamps = (page as any).__pendingImageStamps ?? [];
        (page as any).__pendingImageStamps.push(a);
        break;
      }
      const stamp = BUILTIN_STAMPS.find((s) => s.id === a.stampId);
      const sc = hexToRgb(stamp?.color ?? a.color);
      page.drawRectangle({
        x: a.rect.x,
        y: yFromTop(a.rect.y + a.rect.height),
        width: a.rect.width,
        height: a.rect.height,
        borderColor: rgb(...sc),
        borderWidth: 2,
        color: rgb(1, 1, 1),
        opacity: 0.95,
      });
      const label = stamp?.label ?? a.stampId.toUpperCase();
      const size = Math.max(10, Math.floor(a.rect.height * 0.45));
      const textWidth = fontBold.widthOfTextAtSize(label, size);
      page.drawText(label, {
        x: a.rect.x + (a.rect.width - textWidth) / 2,
        y: yFromTop(a.rect.y + a.rect.height) + (a.rect.height - size) / 2 + 2,
        size,
        font: fontBold,
        color: rgb(...sc),
      });
      break;
    }
    case 'callout':
      page.drawText((a as any).text, {
        x: a.rect.x + 4,
        y: yFromTop(a.rect.y + a.rect.height) + 4,
        size: (a as any).fontSize ?? 11,
        font: fontReg,
        color,
      });
      break;
    case 'measure-distance':
    case 'measure-perimeter':
    case 'measure-area': {
      // Stroke the geometry; label the value
      for (let i = 1; i < a.points.length; i++) {
        const p0 = a.points[i - 1]!;
        const p1 = a.points[i]!;
        page.drawLine({
          start: { x: p0.x, y: yFromTop(p0.y) },
          end: { x: p1.x, y: yFromTop(p1.y) },
          color,
          thickness: 1.2,
        });
      }
      if (a.type === 'measure-area' && a.points.length > 2) {
        const p0 = a.points[0]!;
        const pn = a.points[a.points.length - 1]!;
        page.drawLine({ start: { x: pn.x, y: yFromTop(pn.y) }, end: { x: p0.x, y: yFromTop(p0.y) }, color, thickness: 1.2 });
      }
      page.drawText(`${a.value.toFixed(2)} ${a.unit}`, {
        x: a.rect.x,
        y: yFromTop(a.rect.y),
        size: 10,
        font: fontReg,
        color,
      });
      break;
    }
    case 'attachment':
      page.drawRectangle({
        x: a.rect.x,
        y: yFromTop(a.rect.y + a.rect.height),
        width: a.rect.width,
        height: a.rect.height,
        color: rgb(0.95, 0.95, 0.85),
        borderColor: rgb(0.7, 0.6, 0.2),
        borderWidth: 1,
      });
      break;
    case 'redact-mark':
      // marks are converted to wipes by redaction execution; do nothing here
      break;
    default:
      break;
  }
}
