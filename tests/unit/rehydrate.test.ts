import { describe, it, expect } from 'vitest';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { writeNativeAnnotation } from '@/core/pdf/writeNativeAnnots';
import { rehydrateAnnotations } from '@/core/pdf/rehydrateAnnots';
import type { ShapeAnnot, InkAnnot, HighlightAnnot, StickyNoteAnnot } from '@/pillars/3-annotation/types/annotation';

async function buildPdfWithAnnots(anns: any[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]);
  page.drawText('Hello', { x: 50, y: 700, size: 16 });
  for (const a of anns) writeNativeAnnotation(doc, page, a);
  return doc.save();
}

describe('writeNativeAnnotation + rehydrateAnnotations round-trip', () => {
  it('rect annotation round-trips with color + rect', async () => {
    const ann: ShapeAnnot = {
      id: 'r1',
      type: 'rect',
      pageIndex: 0,
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      color: '#ff0000',
      opacity: 0.75,
      rect: { x: 100, y: 100, width: 200, height: 50 },
      strokeWidth: 2,
    };
    const bytes = await buildPdfWithAnnots([ann]);
    const rehydrated = await rehydrateAnnotations(bytes);
    expect(rehydrated[0]).toBeDefined();
    expect(rehydrated[0]!.length).toBe(1);
    const r = rehydrated[0]![0]!;
    expect(r.type).toBe('rect');
    expect(r.color.toLowerCase()).toBe('#ff0000');
    expect(r.rect.x).toBeCloseTo(100, 0);
    expect(r.rect.width).toBeCloseTo(200, 0);
  });

  it('sticky note round-trips as type=sticky', async () => {
    const ann: StickyNoteAnnot = {
      id: 's1',
      type: 'sticky',
      pageIndex: 0,
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      color: '#ffd54f',
      opacity: 1,
      rect: { x: 50, y: 50, width: 22, height: 22 },
      icon: 'note',
      contents: 'Hello world',
    };
    const bytes = await buildPdfWithAnnots([ann]);
    const rehydrated = await rehydrateAnnotations(bytes);
    expect(rehydrated[0]![0]!.type).toBe('sticky');
    expect((rehydrated[0]![0] as any).contents).toContain('Hello');
  });

  it('ink annotation round-trips with strokes', async () => {
    const ann: InkAnnot = {
      id: 'i1',
      type: 'ink',
      pageIndex: 0,
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      color: '#0000ff',
      opacity: 1,
      rect: { x: 0, y: 0, width: 100, height: 100 },
      strokes: [[{ x: 10, y: 10 }, { x: 50, y: 50 }, { x: 90, y: 90 }]],
      strokeWidth: 2,
    };
    const bytes = await buildPdfWithAnnots([ann]);
    const rehydrated = await rehydrateAnnotations(bytes);
    expect(rehydrated[0]![0]!.type).toBe('ink');
    expect((rehydrated[0]![0] as any).strokes[0].length).toBe(3);
  });

  it('highlight round-trips with quads', async () => {
    const ann: HighlightAnnot = {
      id: 'h1',
      type: 'highlight',
      pageIndex: 0,
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      color: '#ffff00',
      opacity: 0.5,
      rect: { x: 50, y: 200, width: 300, height: 14 },
      quads: [{ x: 50, y: 200, width: 300, height: 14 }],
    };
    const bytes = await buildPdfWithAnnots([ann]);
    const rehydrated = await rehydrateAnnotations(bytes);
    expect(rehydrated[0]![0]!.type).toBe('highlight');
    expect((rehydrated[0]![0] as any).quads.length).toBe(1);
  });
});
