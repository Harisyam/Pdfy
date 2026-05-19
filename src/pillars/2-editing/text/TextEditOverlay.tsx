import { useEffect, useState } from 'react';
import { useStore } from '@/stores';
import type { PdfDocument } from '@/core/pdf/PdfDocument';
import { extractPageTextRuns, type TextRun } from './extractTextRuns';
import { newId } from '@/lib/id';
import type { FreeTextAnnot } from '@/pillars/3-annotation/types/annotation';

interface Props {
  doc: PdfDocument;
  pageIndex: number;
  width: number;
  height: number;
  scale: number;
}

/**
 * When the user activates the "edit-text" tool, this overlay surfaces clickable hit-boxes
 * over each text run. Clicking one converts it to a free-text annotation that the user can edit
 * inline. On save, the new free-text overlay is rendered on top of the original (no glyph deletion
 * in the underlying content stream until mupdf integration). The free-text annotation includes
 * a white background so it visually replaces the source text.
 */
export function TextEditOverlay({ doc, pageIndex, width, height, scale }: Props) {
  const tool = useStore((s) => s.tool.active);
  const addAnnotation = useStore((s) => s.addAnnotation);
  const [runs, setRuns] = useState<TextRun[] | null>(null);

  useEffect(() => {
    if (tool !== 'edit-text') {
      setRuns(null);
      return;
    }
    let cancelled = false;
    extractPageTextRuns(doc, pageIndex).then((r) => {
      if (!cancelled) setRuns(r);
    });
    return () => {
      cancelled = true;
    };
  }, [doc, pageIndex, tool]);

  if (tool !== 'edit-text' || !runs) return null;

  return (
    <div className="absolute inset-0" style={{ width, height, pointerEvents: 'auto', zIndex: 6 }}>
      {runs.map((r, i) => (
        <button
          key={i}
          className="absolute border border-dashed border-accent-500/60 bg-accent-500/5 hover:bg-accent-500/20"
          style={{
            left: r.x * scale,
            top: r.y * scale,
            width: r.width * scale,
            height: r.height * scale * 1.2,
          }}
          title={r.text}
          onClick={() => {
            const ann: FreeTextAnnot = {
              id: newId('a'),
              type: 'freetext',
              pageIndex,
              createdAt: Date.now(),
              modifiedAt: Date.now(),
              color: '#000000',
              opacity: 1,
              rect: { x: r.x, y: r.y, width: Math.max(80, r.width * 1.05), height: Math.max(r.height * 1.5, 18) },
              text: r.text,
              fontFamily: 'Inter',
              fontSize: r.fontSize,
              bold: false,
              italic: false,
              align: 'left',
              border: 0,
              background: '#ffffff',
            };
            addAnnotation(ann);
          }}
        />
      ))}
    </div>
  );
}
