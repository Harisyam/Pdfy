import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/stores';
import type { PdfDocument } from '@/core/pdf/PdfDocument';
import { extractPageTextRuns, type TextRun } from './extractTextRuns';
import { newId } from '@/lib/id';
import type { FreeTextAnnot, ShapeAnnot } from '@/pillars/3-annotation/types/annotation';
import { TextFormatToolbar, type TextStyle } from './TextFormatToolbar';
import { resolveFontFromName } from '@/core/fonts/FontRegistry';

interface Props {
  doc: PdfDocument;
  pageIndex: number;
  width: number;
  height: number;
  scale: number;
}

interface EditingState {
  run: TextRun;
  value: string;
  style: TextStyle;
  anchor: { x: number; y: number };
}

export function TextEditOverlay({ doc, pageIndex, width, height, scale }: Props) {
  const tool = useStore((s) => s.tool.active);
  const addAnnotation = useStore((s) => s.addAnnotation);
  const [runs, setRuns] = useState<TextRun[] | null>(null);
  const [editing, setEditing] = useState<EditingState | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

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
    return () => { cancelled = true; };
  }, [doc, pageIndex, tool]);

  function commitEdit() {
    if (!editing) return;
    const r = editing.run;
    const newText = editing.value;
    const style = editing.style;
    if (newText === r.text && !styleDiffersFromDefault(style, r)) {
      setEditing(null);
      return;
    }
    const now = Date.now();
    const padding = 2;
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
    if (newText.trim().length) {
      const ft: FreeTextAnnot = {
        id: newId('a'),
        type: 'freetext',
        pageIndex,
        createdAt: now,
        modifiedAt: now,
        color: style.color,
        opacity: 1,
        rect: { x: r.x, y: r.y, width: Math.max(80, r.width * 1.1), height: Math.max(r.height * 1.5, 18) },
        text: newText,
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        bold: style.bold,
        italic: style.italic,
        underline: style.underline,
        strikethrough: style.strikethrough,
        align: style.align,
        border: 0,
        background: '#ffffff',
      };
      addAnnotation(ft);
    }
    setEditing(null);
  }

  function openEditor(run: TextRun, anchorEl: HTMLElement) {
    const rect = anchorEl.getBoundingClientRect();
    const defaultStyle: TextStyle = {
      fontFamily: resolveFontFromName(run.fontName).family,
      fontSize: Math.round(run.fontSize),
      bold: /bold/i.test(run.fontName),
      italic: /italic|oblique/i.test(run.fontName),
      underline: false,
      strikethrough: false,
      align: 'left',
      color: '#000000',
    };
    setEditing({ run, value: run.text, style: defaultStyle, anchor: { x: rect.left, y: rect.top } });
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  if (tool !== 'edit-text' || !runs) return null;

  return (
    <>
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
            onClick={(e) => openEditor(r, e.currentTarget)}
          />
        ))}
        {editing && (
          <div
            className="absolute"
            style={{
              left: editing.run.x * scale,
              top: editing.run.y * scale,
              width: Math.max(160, editing.run.width * scale * 1.2),
              minHeight: editing.run.height * scale * 1.5,
            }}
          >
            <input
              ref={inputRef}
              value={editing.value}
              onChange={(e) => setEditing({ ...editing, value: e.target.value })}
              onBlur={(e) => {
                // Don't commit if focus moved into the toolbar
                const next = e.relatedTarget as HTMLElement | null;
                if (next && next.closest('[data-text-toolbar]')) return;
                commitEdit();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitEdit();
                if (e.key === 'Escape') setEditing(null);
              }}
              style={{
                fontSize: editing.style.fontSize * scale,
                fontFamily: editing.style.fontFamily,
                fontWeight: editing.style.bold ? 700 : 400,
                fontStyle: editing.style.italic ? 'italic' : 'normal',
                textDecoration: [editing.style.underline && 'underline', editing.style.strikethrough && 'line-through']
                  .filter(Boolean).join(' '),
                textAlign: editing.style.align as any,
                color: editing.style.color,
                padding: '2px 4px',
                border: '2px solid #3b82f6',
                borderRadius: 3,
                background: '#fff',
                width: '100%',
                outline: 'none',
                boxShadow: '0 4px 16px rgba(59,130,246,0.3)',
              }}
            />
          </div>
        )}
      </div>
      <div data-text-toolbar>
        <TextFormatToolbar
          open={!!editing}
          anchor={editing?.anchor ?? null}
          value={editing?.style ?? defaultStyle}
          onChange={(next) => editing && setEditing({ ...editing, style: next })}
        />
      </div>
    </>
  );
}

const defaultStyle: TextStyle = {
  fontFamily: 'Helvetica',
  fontSize: 12,
  bold: false,
  italic: false,
  underline: false,
  strikethrough: false,
  align: 'left',
  color: '#000000',
};

function styleDiffersFromDefault(s: TextStyle, r: TextRun) {
  return (
    s.bold !== /bold/i.test(r.fontName) ||
    s.italic !== /italic|oblique/i.test(r.fontName) ||
    s.underline ||
    s.strikethrough ||
    s.align !== 'left' ||
    s.color !== '#000000' ||
    Math.round(s.fontSize) !== Math.round(r.fontSize)
  );
}
