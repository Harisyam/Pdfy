import { PDFDocument } from 'pdf-lib';

export interface SplitRange {
  /** Inclusive 1-based start page in source */
  from: number;
  /** Inclusive 1-based end page in source */
  to: number;
  /** Filename suggestion */
  name: string;
}

export async function splitByRanges(srcBytes: Uint8Array | ArrayBuffer, ranges: SplitRange[]): Promise<Array<{ name: string; blob: Blob }>> {
  const src = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
  const out: Array<{ name: string; blob: Blob }> = [];
  for (const r of ranges) {
    const dst = await PDFDocument.create();
    const indices: number[] = [];
    for (let p = r.from; p <= r.to; p++) indices.push(p - 1);
    const pages = await dst.copyPages(src, indices);
    pages.forEach((p) => dst.addPage(p));
    const bytes = await dst.save({ useObjectStreams: true });
    out.push({ name: r.name, blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }) });
  }
  return out;
}

export async function splitEveryN(srcBytes: Uint8Array | ArrayBuffer, pagesPerFile: number, baseName: string): Promise<Array<{ name: string; blob: Blob }>> {
  const src = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
  const total = src.getPageCount();
  const ranges: SplitRange[] = [];
  let i = 1;
  let part = 1;
  while (i <= total) {
    const to = Math.min(total, i + pagesPerFile - 1);
    ranges.push({ from: i, to, name: `${baseName}-part-${String(part).padStart(2, '0')}.pdf` });
    i = to + 1;
    part++;
  }
  return splitByRanges(srcBytes, ranges);
}
