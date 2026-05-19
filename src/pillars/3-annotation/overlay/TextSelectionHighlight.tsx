import { useEffect } from 'react';
import { useStore } from '@/stores';
import { newId } from '@/lib/id';
import type { HighlightAnnot } from '../types/annotation';

interface Props {
  pageIndex: number;
  scale: number;
}

/**
 * When highlight/underline/strikeout/squiggly tools are active, this overlay
 * does NOTHING visually but listens for mouseup events while a text selection
 * is active on this page's textLayer. On commit, it converts the selection's
 * client rects into quadpoints in PDF user space and adds an annotation.
 *
 * Coexists with the AnnotationOverlay (Konva) — the user can either drag
 * to make a rect-highlight (Konva path) OR select text to highlight it
 * (this path).
 */
export function TextSelectionHighlight({ pageIndex, scale }: Props) {
  const tool = useStore((s) => s.tool.active);
  const addAnnotation = useStore((s) => s.addAnnotation);
  const color = useStore((s) => s.tool.options.color as string | undefined);
  const isTextTool = tool === 'highlight' || tool === 'underline' || tool === 'strikeout' || tool === 'squiggly';

  useEffect(() => {
    if (!isTextTool) return;
    const handler = (e: MouseEvent) => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return;
      const range = sel.getRangeAt(0);
      // Filter to text-layer spans on THIS page
      const pageEl = document.querySelector(`[data-page-source="${pageIndex}"]`);
      if (!pageEl) return;
      const tl = pageEl.querySelector('.textLayer');
      if (!tl || !tl.contains(range.startContainer.parentElement ?? range.startContainer as Node)) return;

      const rects = Array.from(range.getClientRects());
      if (!rects.length) return;
      const pr = pageEl.getBoundingClientRect();
      const quads = rects
        .filter((r) => r.width > 1 && r.height > 1)
        .map((r) => ({
          x: (r.x - pr.x) / scale,
          y: (r.y - pr.y) / scale,
          width: r.width / scale,
          height: r.height / scale,
        }));
      if (!quads.length) return;

      const xs = quads.flatMap((q) => [q.x, q.x + q.width]);
      const ys = quads.flatMap((q) => [q.y, q.y + q.height]);
      const ann: HighlightAnnot = {
        id: newId('a'),
        type: tool as HighlightAnnot['type'],
        pageIndex,
        createdAt: Date.now(),
        modifiedAt: Date.now(),
        color: color ?? (tool === 'highlight' ? '#ffeb3b' : '#dc2626'),
        opacity: 1,
        rect: {
          x: Math.min(...xs),
          y: Math.min(...ys),
          width: Math.max(...xs) - Math.min(...xs),
          height: Math.max(...ys) - Math.min(...ys),
        },
        quads,
        contents: sel.toString(),
      };
      addAnnotation(ann);
      sel.removeAllRanges();
    };
    document.addEventListener('mouseup', handler);
    return () => document.removeEventListener('mouseup', handler);
  }, [isTextTool, pageIndex, scale, tool, color, addAnnotation]);

  return null;
}
