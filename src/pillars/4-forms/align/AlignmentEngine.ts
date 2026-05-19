import type { FormField } from '../types';

export type HAlign = 'left' | 'center-h' | 'right';
export type VAlign = 'top' | 'middle-v' | 'bottom';
export type SizeMatch = 'width' | 'height' | 'both';

function bbox(fields: FormField[]): { x: number; y: number; right: number; bottom: number } {
  const xs = fields.map((f) => f.rect.x);
  const ys = fields.map((f) => f.rect.y);
  const rs = fields.map((f) => f.rect.x + f.rect.width);
  const bs = fields.map((f) => f.rect.y + f.rect.height);
  return { x: Math.min(...xs), y: Math.min(...ys), right: Math.max(...rs), bottom: Math.max(...bs) };
}

export function alignFieldsH(fields: FormField[], how: HAlign): FormField[] {
  if (fields.length < 2) return fields;
  const b = bbox(fields);
  const cx = (b.x + b.right) / 2;
  return fields.map((f) => {
    if (how === 'left') return { ...f, rect: { ...f.rect, x: b.x } };
    if (how === 'right') return { ...f, rect: { ...f.rect, x: b.right - f.rect.width } };
    return { ...f, rect: { ...f.rect, x: cx - f.rect.width / 2 } };
  });
}

export function alignFieldsV(fields: FormField[], how: VAlign): FormField[] {
  if (fields.length < 2) return fields;
  const b = bbox(fields);
  const cy = (b.y + b.bottom) / 2;
  return fields.map((f) => {
    if (how === 'top') return { ...f, rect: { ...f.rect, y: b.y } };
    if (how === 'bottom') return { ...f, rect: { ...f.rect, y: b.bottom - f.rect.height } };
    return { ...f, rect: { ...f.rect, y: cy - f.rect.height / 2 } };
  });
}

export function distributeFieldsH(fields: FormField[]): FormField[] {
  if (fields.length < 3) return fields;
  const sorted = [...fields].sort((a, b) => a.rect.x - b.rect.x);
  const left = sorted[0]!.rect.x;
  const right = sorted[sorted.length - 1]!.rect.x + sorted[sorted.length - 1]!.rect.width;
  const totalW = sorted.reduce((s, f) => s + f.rect.width, 0);
  const span = right - left;
  const gap = (span - totalW) / (sorted.length - 1);
  let cursor = left;
  return sorted.map((f) => {
    const next = { ...f, rect: { ...f.rect, x: cursor } };
    cursor += f.rect.width + gap;
    return next;
  });
}

export function distributeFieldsV(fields: FormField[]): FormField[] {
  if (fields.length < 3) return fields;
  const sorted = [...fields].sort((a, b) => a.rect.y - b.rect.y);
  const top = sorted[0]!.rect.y;
  const bottom = sorted[sorted.length - 1]!.rect.y + sorted[sorted.length - 1]!.rect.height;
  const totalH = sorted.reduce((s, f) => s + f.rect.height, 0);
  const span = bottom - top;
  const gap = (span - totalH) / (sorted.length - 1);
  let cursor = top;
  return sorted.map((f) => {
    const next = { ...f, rect: { ...f.rect, y: cursor } };
    cursor += f.rect.height + gap;
    return next;
  });
}

export function matchSize(fields: FormField[], how: SizeMatch, sample = fields[0]): FormField[] {
  if (fields.length < 2 || !sample) return fields;
  return fields.map((f) => ({
    ...f,
    rect: {
      ...f.rect,
      width: how === 'width' || how === 'both' ? sample.rect.width : f.rect.width,
      height: how === 'height' || how === 'both' ? sample.rect.height : f.rect.height,
    },
  }));
}
