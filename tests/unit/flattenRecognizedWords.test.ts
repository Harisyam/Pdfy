import { describe, expect, it } from 'vitest';

import { flattenRecognizedWords } from '@/pillars/7-ocr-a11y/pipeline/OcrOrchestrator';

/**
 * These run against hand-built result objects shaped like tesseract.js v7's
 * output, so there is no OCR engine, no language pack and no network involved.
 */

const bbox = (x0: number, y0: number, x1: number, y1: number) => ({ x0, y0, x1, y1 });

function word(text: string, confidence = 90) {
  return { text, confidence, bbox: bbox(0, 0, 10, 10), symbols: [], choices: [], font_name: '' };
}

function page(...blocks: unknown[]) {
  return blocks;
}

describe('flattenRecognizedWords', () => {
  it('walks blocks → paragraphs → lines → words in reading order', () => {
    const blocks = page(
      {
        paragraphs: [
          { lines: [{ words: [word('Hello'), word('world')] }, { words: [word('second')] }] },
          { lines: [{ words: [word('para2')] }] },
        ],
      },
      { paragraphs: [{ lines: [{ words: [word('block2')] }] }] }
    );
    expect(flattenRecognizedWords(blocks).map((w) => w.text)).toEqual([
      'Hello',
      'world',
      'second',
      'para2',
      'block2',
    ]);
  });

  it('preserves bbox and confidence for each word', () => {
    const blocks = page({
      paragraphs: [
        { lines: [{ words: [{ text: 'Total', confidence: 87.5, bbox: bbox(12, 30, 64, 44) }] }] },
      ],
    });
    expect(flattenRecognizedWords(blocks)).toEqual([
      { text: 'Total', confidence: 87.5, bbox: { x0: 12, y0: 30, x1: 64, y1: 44 } },
    ]);
  });

  /**
   * Regression for the tesseract.js v5 → v7 upgrade. v5 exposed a flat
   * `data.words`; v6+ removed it and made word output opt-in, so `data.blocks`
   * is `null` unless `{ blocks: true }` is passed to `recognize()`. Returning []
   * instead of throwing keeps a misconfigured call from taking down OCR, and the
   * empty result is what makes the missing flag visible in testing.
   */
  it('returns an empty list when blocks is null (word output not requested)', () => {
    expect(flattenRecognizedWords(null)).toEqual([]);
  });

  it('returns an empty list for undefined or non-array input', () => {
    expect(flattenRecognizedWords(undefined)).toEqual([]);
    expect(flattenRecognizedWords({})).toEqual([]);
    expect(flattenRecognizedWords('nope')).toEqual([]);
  });

  it('handles a page that recognised no text', () => {
    expect(flattenRecognizedWords([])).toEqual([]);
    expect(flattenRecognizedWords(page({ paragraphs: [] }))).toEqual([]);
    expect(flattenRecognizedWords(page({ paragraphs: [{ lines: [] }] }))).toEqual([]);
    expect(flattenRecognizedWords(page({ paragraphs: [{ lines: [{ words: [] }] }] }))).toEqual([]);
  });

  it('tolerates missing intermediate arrays without throwing', () => {
    expect(flattenRecognizedWords(page({}))).toEqual([]);
    expect(flattenRecognizedWords(page({ paragraphs: [{}] }))).toEqual([]);
    expect(flattenRecognizedWords(page({ paragraphs: [{ lines: [{}] }] }))).toEqual([]);
  });

  it('skips null words but keeps the ones around them', () => {
    const blocks = page({
      paragraphs: [{ lines: [{ words: [word('keep'), null, word('this')] }] }],
    });
    expect(flattenRecognizedWords(blocks).map((w) => w.text)).toEqual(['keep', 'this']);
  });

  it('defaults missing text and confidence rather than emitting undefined', () => {
    const blocks = page({ paragraphs: [{ lines: [{ words: [{ bbox: bbox(0, 0, 1, 1) }] }] }] });
    expect(flattenRecognizedWords(blocks)).toEqual([
      { text: '', confidence: 0, bbox: { x0: 0, y0: 0, x1: 1, y1: 1 } },
    ]);
  });
});
