import { useEffect, useRef, useState } from 'react';
import { useStore } from '@/stores';
import type { FreeTextAnnot } from '@/pillars/3-annotation/types/annotation';
import { TextFormatToolbar, type TextStyle } from './TextFormatToolbar';

interface Props {
  pageIndex: number;
  width: number;
  height: number;
  scale: number;
}

/**
 * Click any committed FreeText annotation with the select/edit-object tool
 * and a re-editable input pops over it with the Word-style toolbar. On commit
 * the annotation is updated in place (no white-cover overlay since there's
 * no underlying glyph to mask).
 */
export function FreeTextEditor({ pageIndex, width, height, scale }: Props) {
  const tool = useStore((s) => s.tool.active);
  const selectedId = useStore((s) => s.selection.annotationIds[0]);
  const doc = useStore((s) => s.doc);
  const annots = useStore((s) => (doc ? s.annotations.byDoc[doc.id]?.[pageIndex] ?? {} : {}));
  const update = useStore((s) => s.updateAnnotation);
  const [editing, setEditing] = useState<{ id: string; anchor: { x: number; y: number } } | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const annot = selectedId ? (annots[selectedId] as FreeTextAnnot | undefined) : undefined;
  const editable = !!annot && annot.type === 'freetext' && (tool === 'select' || tool === 'edit-object' || tool === 'freetext');

  // Listen for double-click events
  useEffect(() => {
    if (!editable || !annot) {
      setEditing(null);
      return;
    }
    const onDbl = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      const pageEl = t.closest(`[data-page-source]`);
      if (!pageEl) return;
      const rect = pageEl.getBoundingClientRect();
      const x = (e.clientX - rect.left) / scale;
      const y = (e.clientY - rect.top) / scale;
      if (x >= annot.rect.x && x <= annot.rect.x + annot.rect.width && y >= annot.rect.y && y <= annot.rect.y + annot.rect.height) {
        e.preventDefault();
        setEditing({ id: annot.id, anchor: { x: rect.left + annot.rect.x * scale, y: rect.top + annot.rect.y * scale } });
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    };
    document.addEventListener('dblclick', onDbl);
    return () => document.removeEventListener('dblclick', onDbl);
  }, [editable, annot, scale]);

  if (!editing || !annot) return null;

  const style: TextStyle = {
    fontFamily: annot.fontFamily,
    fontSize: annot.fontSize,
    bold: annot.bold,
    italic: annot.italic,
    underline: !!annot.underline,
    strikethrough: !!annot.strikethrough,
    align: annot.align,
    color: annot.color,
  };

  function patch(partial: Partial<FreeTextAnnot>) {
    if (!annot) return;
    update(annot.id, (a) => {
      Object.assign(a, partial);
    });
  }

  return (
    <>
      <div
        className="absolute"
        style={{
          left: annot.rect.x * scale,
          top: annot.rect.y * scale,
          width: annot.rect.width * scale,
          height: Math.max(annot.rect.height * scale, 24),
          zIndex: 8,
        }}
      >
        <textarea
          ref={inputRef}
          value={annot.text}
          spellCheck
          autoCorrect="on"
          autoCapitalize="sentences"
          onChange={(e) => patch({ text: e.target.value })}
          onBlur={(e) => {
            const next = e.relatedTarget as HTMLElement | null;
            if (next && next.closest('[data-text-toolbar]')) return;
            setEditing(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setEditing(null);
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) setEditing(null);
          }}
          style={{
            width: '100%',
            height: '100%',
            resize: 'none',
            fontSize: style.fontSize * scale,
            fontFamily: style.fontFamily,
            fontWeight: style.bold ? 700 : 400,
            fontStyle: style.italic ? 'italic' : 'normal',
            textDecoration: [style.underline && 'underline', style.strikethrough && 'line-through'].filter(Boolean).join(' '),
            textAlign: (style.align === 'justify' ? 'left' : style.align) as any,
            color: style.color,
            background: annot.background || '#ffffff',
            padding: '2px 4px',
            border: '2px solid #3b82f6',
            borderRadius: 3,
            outline: 'none',
            boxShadow: '0 4px 16px rgba(59,130,246,0.3)',
          }}
        />
      </div>
      <div data-text-toolbar>
        <TextFormatToolbar
          open
          anchor={editing.anchor}
          value={style}
          onChange={(next) =>
            patch({
              fontFamily: next.fontFamily,
              fontSize: next.fontSize,
              bold: next.bold,
              italic: next.italic,
              underline: next.underline,
              strikethrough: next.strikethrough,
              align: next.align,
              color: next.color,
            })
          }
        />
      </div>
    </>
  );
}
