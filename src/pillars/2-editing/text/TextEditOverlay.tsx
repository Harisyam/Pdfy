import { useEffect, useState } from 'react';
import { useStore } from '@/stores';
import type { PdfDocument } from '@/core/pdf/PdfDocument';
import { extractPageTextRuns, type TextRun } from './extractTextRuns';
import { newId } from '@/lib/id';
import type { FreeTextAnnot, ShapeAnnot } from '@/pillars/3-annotation/types/annotation';

interface Props {
  doc: PdfDocument;
  pageIndex: number;
  width: number;
  height: number;
  scale: number;
}

/**
 * Edit-text tool: click a text run to convert it into a live in-place editable
 * region. On commit we overlay an opaque white rect masking the original glyphs,
 * then drop a FreeText annotation with the user's new text using the closest
 * approximation of the original font + size. The white-cover + new-text pattern
 * is what every web PDF editor uses short of full content-stream rewrite
 * (which requires mupdf).
 */
export function TextEditOverlay({ doc, pageIndex, width, height, scale }: Props) {
  const tool = useStore((s) => s.tool.active);
  const addAnnotation = useStore((s) => s.addAnnotation);
  const [runs, setRuns] = useState<TextRun[] | null>(null);
  const [editing, setEditing] = useState<{ run: TextRun; value: string } | null>(null);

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
    return () => {
      cancelled = true;
    };
  }, [doc, pageIndex, tool]);

  function commitEdit() {
    if (!editing) return;
    const r = editing.run;
    const newText = editing.value;
    // Don't commit empty edits with no change
    if (newText === r.text) {
      setEditing(null);
      return;
    }
    const now = Date.now();
    const padding = 2;
    // 1. white-cover rect to mask original glyphs
    const cover: ShapeAnnot = {
      id: newId('a'),
      type: 'rect',
      pageIndex,
      createdAt: now,
      modifiedAt: now,
      color: '#ffffff',
      opacity: 1,
      rect: { x: r.x - padding, y: r.y - padding, width: r.width + padding * 2, height: r.height * 1.3 + padding * 2 },
      strokeWidth: 0,
      fill: '#ffffff',
    };
    addAnnotation(cover);
    // 2. freetext with the new text
    if (newText.trim().length) {
      const ft: FreeTextAnnot = {
        id: newId('a'),
        type: 'freetext',
        pageIndex,
        createdAt: now,
        modifiedAt: now,
        color: '#000000',
        opacity: 1,
        rect: { x: r.x, y: r.y, width: Math.max(80, r.width * 1.1), height: Math.max(r.height * 1.5, 18) },
        text: newText,
        fontFamily: 'Inter',
        fontSize: r.fontSize,
        bold: false,
        italic: false,
        align: 'left',
        border: 0,
        background: '#ffffff',
      };
      addAnnotation(ft);
    }
    setEditing(null);
  }

  if (tool !== 'edit-text' || !runs) return null;

  return (
    <div className="absolute inset-0" style={{ width, height, pointerEvents: 'auto', zIndex: 6 }}>
      {!editing && runs.map((r, i) => (
        <button
          key={i}
          className="absolute border border-transparent hover:border-accent-500 hover:bg-accent-500/20 hover:shadow-[0_0_0_2px_rgba(59,130,246,0.3)] rounded-sm transition-colors"
          style={{
            left: r.x * scale,
            top: r.y * scale,
            width: r.width * scale,
            height: r.height * scale * 1.2,
          }}
          title={`Click to edit: "${r.text}"`}
          onClick={() => setEditing({ run: r, value: r.text })}
        />
      ))}
      {editing && (
        <div
          className="absolute"
          style={{
            left: editing.run.x * scale,
            top: editing.run.y * scale,
            width: Math.max(120, editing.run.width * scale * 1.2),
            minHeight: editing.run.height * scale * 1.5,
          }}
        >
          <input
            autoFocus
            value={editing.value}
            onChange={(e) => setEditing({ ...editing, value: e.target.value })}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit();
              if (e.key === 'Escape') setEditing(null);
            }}
            style={{
              fontSize: editing.run.fontSize * scale,
              fontFamily: 'Inter',
              padding: '2px 4px',
              border: '2px solid #3b82f6',
              borderRadius: 3,
              background: '#fff',
              color: '#000',
              width: '100%',
              outline: 'none',
              boxShadow: '0 4px 16px rgba(59,130,246,0.3)',
            }}
          />
        </div>
      )}
    </div>
  );
}
