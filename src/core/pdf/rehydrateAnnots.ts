import { PDFDocument, PDFName, PDFArray, PDFDict, PDFNumber, PDFString, PDFHexString } from 'pdf-lib';
import type { AnyAnnotation } from '@/pillars/3-annotation/types/annotation';
import { newId } from '@/lib/id';

// Re-detect /Annot dictionaries on each page and convert them back into our editable AnyAnnotation model.
// Inverse of writeNativeAnnotation.

interface PageContext {
  pageIndex: number;
  pageHeight: number;
}

function readNumberArray(arr: PDFArray): number[] {
  const out: number[] = [];
  for (let i = 0; i < arr.size(); i++) {
    const v = arr.get(i);
    if (v instanceof PDFNumber) out.push(v.asNumber());
  }
  return out;
}

function readString(v: any): string {
  if (!v) return '';
  if (v instanceof PDFString) return v.asString();
  if (v instanceof PDFHexString) return v.decodeText();
  return String(v);
}

function readColor(arr: PDFArray | undefined): string {
  if (!arr) return '#000000';
  const c = readNumberArray(arr);
  const hex = (n: number) => Math.round(n * 255).toString(16).padStart(2, '0');
  if (c.length === 3) return `#${hex(c[0]!)}${hex(c[1]!)}${hex(c[2]!)}`;
  if (c.length === 1) {
    const v = hex(c[0]!);
    return `#${v}${v}${v}`;
  }
  return '#000000';
}

function pageY(y: number, pageHeight: number) {
  return pageHeight - y;
}

export function rehydrateAnnotations(bytes: Uint8Array): Promise<Record<number, AnyAnnotation[]>> {
  return PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }).then((doc) => {
    const result: Record<number, AnyAnnotation[]> = {};
    const pages = doc.getPages();
    for (let pi = 0; pi < pages.length; pi++) {
      const page = pages[pi]!;
      const { height: ph } = page.getSize();
      const annotsArr = page.node.lookup(PDFName.of('Annots'));
      if (!annotsArr || !(annotsArr instanceof PDFArray)) continue;
      const out: AnyAnnotation[] = [];
      for (let i = 0; i < annotsArr.size(); i++) {
        const annotRef = annotsArr.get(i);
        const dict = page.node.context.lookup(annotRef) as PDFDict | undefined;
        if (!dict || !(dict instanceof PDFDict)) continue;
        const subtype = (dict.lookup(PDFName.of('Subtype')) as PDFName | undefined)?.asString().slice(1);
        if (!subtype) continue;
        // skip widgets (handled by form parser)
        if (subtype === 'Widget') continue;
        const rect = dict.lookup(PDFName.of('Rect'));
        if (!rect || !(rect instanceof PDFArray)) continue;
        const rNums = readNumberArray(rect);
        const llx = rNums[0]!, lly = rNums[1]!, urx = rNums[2]!, ury = rNums[3]!;
        const x = llx;
        const y = ph - ury;
        const width = urx - llx;
        const height = ury - lly;
        const color = readColor(dict.lookup(PDFName.of('C')) as PDFArray | undefined);
        const opacity = (dict.lookup(PDFName.of('CA')) as PDFNumber | undefined)?.asNumber() ?? 1;
        const contents = readString(dict.lookup(PDFName.of('Contents')));
        const author = readString(dict.lookup(PDFName.of('T'))) || undefined;
        const nm = readString(dict.lookup(PDFName.of('NM'))) || newId('a');
        const common = {
          id: nm,
          pageIndex: pi,
          createdAt: Date.now(),
          modifiedAt: Date.now(),
          color,
          opacity,
          contents,
          author,
          rect: { x, y, width, height },
        };

        try {
          switch (subtype) {
            case 'Text':
              out.push({ ...common, type: 'sticky', icon: 'note' } as any);
              break;
            case 'FreeText':
              out.push({ ...common, type: 'freetext', text: contents || '', fontFamily: 'Inter', fontSize: 12, bold: false, italic: false, align: 'left', border: 1 } as any);
              break;
            case 'Highlight':
            case 'Underline':
            case 'StrikeOut':
            case 'Squiggly': {
              const map: any = { Highlight: 'highlight', Underline: 'underline', StrikeOut: 'strikeout', Squiggly: 'squiggly' };
              const qp = dict.lookup(PDFName.of('QuadPoints'));
              const quads: { x: number; y: number; width: number; height: number }[] = [];
              if (qp instanceof PDFArray) {
                const nums = readNumberArray(qp);
                for (let j = 0; j + 8 <= nums.length; j += 8) {
                  const x1 = nums[j]!, y1 = nums[j + 1]!, x2 = nums[j + 2]!;
                  const x3 = nums[j + 4]!, y3 = nums[j + 5]!;
                  const qx = Math.min(x1, x3), qy = ph - Math.max(y1, y3);
                  const qw = Math.max(x1, x2) - qx, qh = Math.max(y1, y3) - Math.min(y1, y3);
                  quads.push({ x: qx, y: qy, width: qw, height: qh });
                }
              } else {
                quads.push({ x, y, width, height });
              }
              out.push({ ...common, type: map[subtype], quads } as any);
              break;
            }
            case 'Square':
              out.push({ ...common, type: 'rect', strokeWidth: 2 } as any);
              break;
            case 'Circle':
              out.push({ ...common, type: 'ellipse', strokeWidth: 2 } as any);
              break;
            case 'Line': {
              const Ld = dict.lookup(PDFName.of('L'));
              if (Ld instanceof PDFArray) {
                const ns = readNumberArray(Ld);
                if (ns.length === 4) {
                  out.push({ ...common, type: 'line', x1: ns[0]!, y1: ph - ns[1]!, x2: ns[2]!, y2: ph - ns[3]!, strokeWidth: 2 } as any);
                }
              } else {
                out.push({ ...common, type: 'line', x1: x, y1: y, x2: x + width, y2: y + height, strokeWidth: 2 } as any);
              }
              break;
            }
            case 'Polygon':
            case 'PolyLine': {
              const v = dict.lookup(PDFName.of('Vertices'));
              if (v instanceof PDFArray) {
                const ns = readNumberArray(v);
                const points: { x: number; y: number }[] = [];
                for (let j = 0; j + 2 <= ns.length; j += 2) points.push({ x: ns[j]!, y: ph - ns[j + 1]! });
                out.push({ ...common, type: subtype === 'Polygon' ? 'polygon' : 'polyline', points, strokeWidth: 2 } as any);
              }
              break;
            }
            case 'Ink': {
              const il = dict.lookup(PDFName.of('InkList'));
              if (il instanceof PDFArray) {
                const strokes: { x: number; y: number }[][] = [];
                for (let j = 0; j < il.size(); j++) {
                  const stk = il.get(j);
                  if (stk instanceof PDFArray) {
                    const ns = readNumberArray(stk);
                    const pts: { x: number; y: number }[] = [];
                    for (let k = 0; k + 2 <= ns.length; k += 2) pts.push({ x: ns[k]!, y: ph - ns[k + 1]! });
                    strokes.push(pts);
                  }
                }
                out.push({ ...common, type: 'ink', strokes, strokeWidth: 2 } as any);
              }
              break;
            }
            case 'Stamp': {
              const name = readString(dict.lookup(PDFName.of('Name'))) || 'approved';
              out.push({ ...common, type: 'stamp', stampId: name.toLowerCase() } as any);
              break;
            }
            case 'FileAttachment':
              out.push({ ...common, type: 'attachment', filename: contents || 'file', icon: 'paperclip' } as any);
              break;
            default:
              // unsupported subtype — skip
              break;
          }
        } catch {
          /* skip malformed */
        }
      }
      if (out.length) result[pi] = out;
    }
    return result;
  });
}
