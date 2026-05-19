import { PDFDocument, PDFName, PDFDict, PDFNumber, PDFString, PDFArray, PDFHexString, PDFPage } from 'pdf-lib';
import type { AnyAnnotation } from '@/pillars/3-annotation/types/annotation';

// Writes each annotation as a native PDF /Annot dictionary attached to its page.
// This guarantees the annotation round-trips and is editable in any conformant reader.

function pdfArr(doc: PDFDocument, nums: number[]) {
  return doc.context.obj(nums.map((n) => PDFNumber.of(n)));
}

function colorArray(doc: PDFDocument, hex: string) {
  const m = /^#?([a-f0-9]{6})$/i.exec(hex.replace('#', ''));
  if (!m) return doc.context.obj([PDFNumber.of(0), PDFNumber.of(0), PDFNumber.of(0)]);
  const v = parseInt(m[1]!, 16);
  return doc.context.obj([
    PDFNumber.of(((v >> 16) & 255) / 255),
    PDFNumber.of(((v >> 8) & 255) / 255),
    PDFNumber.of((v & 255) / 255),
  ]);
}

/** Build a /Rect [llx lly urx ury] from our top-left rect. */
function rectArr(doc: PDFDocument, page: PDFPage, r: { x: number; y: number; width: number; height: number }) {
  const { height } = page.getSize();
  const llx = r.x;
  const lly = height - r.y - r.height;
  const urx = r.x + r.width;
  const ury = height - r.y;
  return pdfArr(doc, [llx, lly, urx, ury]);
}

function isoDate(ts: number) {
  const d = new Date(ts);
  return `D:${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}${String(d.getUTCHours()).padStart(2, '0')}${String(d.getUTCMinutes()).padStart(2, '0')}${String(d.getUTCSeconds()).padStart(2, '0')}Z`;
}

const SUBTYPE_MAP: Record<string, string | null> = {
  sticky: 'Text',
  freetext: 'FreeText',
  callout: 'FreeText',
  highlight: 'Highlight',
  underline: 'Underline',
  strikeout: 'StrikeOut',
  squiggly: 'Squiggly',
  rect: 'Square',
  ellipse: 'Circle',
  line: 'Line',
  arrow: 'Line',
  polygon: 'Polygon',
  polyline: 'PolyLine',
  ink: 'Ink',
  stamp: 'Stamp',
  attachment: 'FileAttachment',
  'measure-distance': 'Line',
  'measure-perimeter': 'PolyLine',
  'measure-area': 'Polygon',
  'redact-mark': 'Square', // PDF spec uses /Redact, but Square is widely supported
};

export function writeNativeAnnotation(out: PDFDocument, page: PDFPage, a: AnyAnnotation) {
  const subtype = SUBTYPE_MAP[a.type];
  if (!subtype) return;
  const ctx = out.context;
  const { height: pageHeight } = page.getSize();

  const dict = new Map<PDFName, any>([
    [PDFName.of('Type'), PDFName.of('Annot')],
    [PDFName.of('Subtype'), PDFName.of(subtype)],
    [PDFName.of('Rect'), rectArr(out, page, a.rect)],
    [PDFName.of('C'), colorArray(out, a.color)],
    [PDFName.of('CA'), PDFNumber.of(a.opacity)],
    [PDFName.of('M'), PDFString.of(isoDate(a.modifiedAt))],
    [PDFName.of('CreationDate'), PDFString.of(isoDate(a.createdAt))],
    [PDFName.of('T'), PDFString.of(a.author ?? 'Pdfy')],
    [PDFName.of('NM'), PDFString.of(a.id)],
    [PDFName.of('Contents'), PDFString.of((a as any).contents ?? (a as any).text ?? '')],
    [PDFName.of('F'), PDFNumber.of(4)], // Print flag
  ]);

  switch (a.type) {
    case 'sticky':
      dict.set(PDFName.of('Name'), PDFName.of(a.icon === 'note' ? 'Note' : 'Comment'));
      break;
    case 'freetext':
    case 'callout':
      dict.set(PDFName.of('DA'), PDFString.of(`/Helv ${(a as any).fontSize ?? 12} Tf 0 0 0 rg`));
      dict.set(PDFName.of('Q'), PDFNumber.of((a as any).align === 'center' ? 1 : (a as any).align === 'right' ? 2 : 0));
      break;
    case 'highlight':
    case 'underline':
    case 'strikeout':
    case 'squiggly': {
      const quads: number[] = [];
      for (const q of (a as any).quads ?? []) {
        const llx = q.x;
        const lly = pageHeight - q.y - q.height;
        const urx = q.x + q.width;
        const ury = pageHeight - q.y;
        // /QuadPoints order per spec: x1 y1 x2 y2 x3 y3 x4 y4 (top-left, top-right, bottom-left, bottom-right per Adobe convention)
        quads.push(llx, ury, urx, ury, llx, lly, urx, lly);
      }
      dict.set(PDFName.of('QuadPoints'), pdfArr(out, quads));
      break;
    }
    case 'rect':
    case 'ellipse':
      dict.set(PDFName.of('BS'), PDFDict.fromMapWithContext(new Map<PDFName, any>([
        [PDFName.of('W'), PDFNumber.of((a as any).strokeWidth)],
      ]), ctx));
      break;
    case 'line':
    case 'arrow': {
      const l = a as any;
      // PDF /L is in PDF coords (bottom-left origin)
      const y1 = pageHeight - l.y1;
      const y2 = pageHeight - l.y2;
      dict.set(PDFName.of('L'), pdfArr(out, [l.x1, y1, l.x2, y2]));
      dict.set(PDFName.of('LE'), ctx.obj([PDFName.of('None'), PDFName.of(a.type === 'arrow' ? 'OpenArrow' : 'None')]));
      dict.set(PDFName.of('BS'), PDFDict.fromMapWithContext(new Map<PDFName, any>([
        [PDFName.of('W'), PDFNumber.of(l.strokeWidth)],
      ]), ctx));
      break;
    }
    case 'polygon':
    case 'polyline':
    case 'measure-perimeter':
    case 'measure-area': {
      const pts = (a as any).points as { x: number; y: number }[];
      const verts = pts.flatMap((p) => [p.x, pageHeight - p.y]);
      dict.set(PDFName.of('Vertices'), pdfArr(out, verts));
      dict.set(PDFName.of('BS'), PDFDict.fromMapWithContext(new Map<PDFName, any>([
        [PDFName.of('W'), PDFNumber.of(((a as any).strokeWidth ?? 1.5))],
      ]), ctx));
      break;
    }
    case 'ink': {
      const strokes = (a as any).strokes as { x: number; y: number }[][];
      const list = strokes.map((s) => pdfArr(out, s.flatMap((p) => [p.x, pageHeight - p.y])));
      dict.set(PDFName.of('InkList'), ctx.obj(list));
      dict.set(PDFName.of('BS'), PDFDict.fromMapWithContext(new Map<PDFName, any>([
        [PDFName.of('W'), PDFNumber.of((a as any).strokeWidth)],
      ]), ctx));
      break;
    }
    case 'stamp':
      dict.set(PDFName.of('Name'), PDFName.of(String((a as any).stampId).replace(/[^A-Za-z0-9]/g, '')));
      break;
    case 'measure-distance': {
      const m = a as any;
      const pts = m.points as { x: number; y: number }[];
      if (pts.length >= 2) {
        const y1 = pageHeight - pts[0]!.y;
        const y2 = pageHeight - pts[pts.length - 1]!.y;
        dict.set(PDFName.of('L'), pdfArr(out, [pts[0]!.x, y1, pts[pts.length - 1]!.x, y2]));
      }
      dict.set(PDFName.of('Contents'), PDFString.of(`${m.value.toFixed(2)} ${m.unit}`));
      break;
    }
    case 'redact-mark':
      // Mark as /Redact via vendor key; renders as Square fallback
      dict.set(PDFName.of('IT'), PDFName.of('Redact'));
      dict.set(PDFName.of('IC'), colorArray(out, '#000000'));
      break;
    default:
      break;
  }

  const annotRef = ctx.register(PDFDict.fromMapWithContext(dict, ctx));
  // Append to page /Annots
  const pageDict = page.node;
  const existing = pageDict.lookup(PDFName.of('Annots')) as PDFArray | undefined;
  if (existing && existing instanceof PDFArray) existing.push(annotRef);
  else pageDict.set(PDFName.of('Annots'), ctx.obj([annotRef]));
}
