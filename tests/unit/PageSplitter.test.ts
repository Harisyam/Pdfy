import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';

import { splitByRanges, splitEveryN } from '@/pillars/5-pages/operations/PageSplitter';

async function makePdf(pageCount: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    doc.addPage([200, 300]);
  }
  return doc.save();
}

async function pageCount(blob: Blob): Promise<number> {
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
  const doc = await PDFDocument.load(buffer);
  return doc.getPageCount();
}

describe('splitByRanges', () => {
  it('splits an inclusive 1-based range', async () => {
    const result = await splitByRanges(await makePdf(5), [{ from: 2, to: 4, name: 'middle.pdf' }]);
    expect(result).toHaveLength(1);
    expect(result[0]?.name).toBe('middle.pdf');
    expect(await pageCount(result[0]!.blob)).toBe(3);
  });

  it('supports multiple ranges', async () => {
    const result = await splitByRanges(await makePdf(5), [
      { from: 1, to: 1, name: 'first.pdf' },
      { from: 5, to: 5, name: 'last.pdf' },
    ]);
    expect(result).toHaveLength(2);
    expect(await pageCount(result[0]!.blob)).toBe(1);
    expect(await pageCount(result[1]!.blob)).toBe(1);
  });

  it('rejects a start below page one', async () => {
    await expect(
      splitByRanges(await makePdf(3), [{ from: 0, to: 2, name: 'bad.pdf' }]),
    ).rejects.toThrow(RangeError);
  });

  it('rejects an inverted range', async () => {
    await expect(
      splitByRanges(await makePdf(3), [{ from: 4, to: 2, name: 'bad.pdf' }]),
    ).rejects.toThrow(RangeError);
  });

  it('rejects a range past the end of the document', async () => {
    await expect(
      splitByRanges(await makePdf(3), [{ from: 2, to: 99, name: 'bad.pdf' }]),
    ).rejects.toThrow(RangeError);
  });
});

describe('splitEveryN', () => {
  it('handles the final partial chunk', async () => {
    const result = await splitEveryN(await makePdf(5), 2, 'report');
    expect(result.map((item) => item.name)).toEqual([
      'report-part-01.pdf',
      'report-part-02.pdf',
      'report-part-03.pdf',
    ]);
    expect(await pageCount(result[0]!.blob)).toBe(2);
    expect(await pageCount(result[1]!.blob)).toBe(2);
    expect(await pageCount(result[2]!.blob)).toBe(1);
  });

  it('returns no files when no ranges are requested', async () => {
    const result = await splitByRanges(await makePdf(2), []);
    expect(result).toEqual([]);
  });

  it('rejects a non-positive pages-per-file value', async () => {
    await expect(splitEveryN(await makePdf(2), 0, 'bad')).rejects.toThrow(RangeError);
  });
});
