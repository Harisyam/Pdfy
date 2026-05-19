import { useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { Stage, Layer, Rect as KRect, Ellipse as KEllipse, Line as KLine, Group, Text as KText, Path as KPath, Image as KImage } from 'react-konva';
import Konva from 'konva';
import { useStore, selectAnnotationsForPage } from '@/stores';
import type {
  AnyAnnotation,
  InkAnnot,
  ShapeAnnot,
  LineAnnot,
  PolyAnnot,
  StickyNoteAnnot,
  FreeTextAnnot,
  HighlightAnnot,
  StampAnnot,
  CalloutAnnot,
} from '../types/annotation';
import { newId } from '@/lib/id';
import { MessageSquare } from 'lucide-react';
import { BUILTIN_STAMPS } from '../stamps/StampLibrary';

interface Props {
  pageIndex: number;
  width: number;
  height: number;
  scale: number; // page units per CSS pixel inverse: cssPx = pageUnit * scale
}

type DraftKind =
  | { kind: 'sticky' }
  | { kind: 'freetext'; x: number; y: number }
  | { kind: 'highlight' | 'underline' | 'strikeout' | 'squiggly'; x0: number; y0: number; x1: number; y1: number }
  | { kind: 'rect' | 'ellipse'; x0: number; y0: number; x1: number; y1: number }
  | { kind: 'line' | 'arrow'; x0: number; y0: number; x1: number; y1: number }
  | { kind: 'ink'; strokes: { x: number; y: number }[][] }
  | { kind: 'polygon' | 'polyline'; points: { x: number; y: number }[] }
  | { kind: 'stamp'; stampId: string };

export function AnnotationOverlay({ pageIndex, width, height, scale }: Props) {
  const activeTool = useStore((s) => s.tool.active);
  const toolOpts = useStore((s) => s.tool.options);
  const annotations = useStore(selectAnnotationsForPage(pageIndex));
  const addAnnotation = useStore((s) => s.addAnnotation);
  const updateAnnotation = useStore((s) => s.updateAnnotation);
  const removeAnnotation = useStore((s) => s.removeAnnotation);

  const [draft, setDraft] = useState<DraftKind | null>(null);
  const isAnnotateTool = useMemo(
    () =>
      [
        'sticky',
        'freetext',
        'highlight',
        'underline',
        'strikeout',
        'squiggly',
        'rect',
        'ellipse',
        'line',
        'arrow',
        'polygon',
        'polyline',
        'ink',
        'stamp',
      ].includes(activeTool),
    [activeTool]
  );
  const isSelectTool = activeTool === 'select' || activeTool === 'edit-object';
  const setSelection = (id: string | null) => {
    if (id) {
      // mutate the selection slice via internal store API
      useStore.setState((s) => {
        s.selection.annotationIds = [id];
      });
    } else {
      useStore.setState((s) => {
        s.selection.annotationIds = [];
      });
    }
  };

  const stageRef = useRef<Konva.Stage>(null);

  function getStagePos(e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) {
    const stage = e.target.getStage()!;
    return stage.getPointerPosition() ?? { x: 0, y: 0 };
  }

  function pxToPage(p: { x: number; y: number }) {
    return { x: p.x / scale, y: p.y / scale };
  }

  function commit(a: AnyAnnotation) {
    addAnnotation(a);
    setDraft(null);
  }

  const moveStateRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [guides, setGuides] = useState<{ vx?: number; hy?: number }>({});

  function onStageMouseDown(e: Konva.KonvaEventObject<MouseEvent>) {
    if (isSelectTool) {
      const p = pxToPage(getStagePos(e));
      const hit = annotations.find((a) =>
        p.x >= a.rect.x && p.x <= a.rect.x + a.rect.width && p.y >= a.rect.y && p.y <= a.rect.y + a.rect.height
      );
      if (!hit) {
        // Begin marquee selection in empty space
        setMarquee({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
        useStore.setState((s) => { s.selection.annotationIds = []; });
        moveStateRef.current = null;
        return;
      }
      setSelection(hit.id);
      if (!hit.locked) {
        moveStateRef.current = { id: hit.id, startX: p.x, startY: p.y, origX: hit.rect.x, origY: hit.rect.y };
      } else {
        moveStateRef.current = null;
      }
      return;
    }
    if (!isAnnotateTool) return;
    const p = pxToPage(getStagePos(e));
    const color = (toolOpts.color as string) ?? '#ffeb3b';
    const opacity = (toolOpts.opacity as number) ?? 1;
    const strokeWidth = (toolOpts.strokeWidth as number) ?? 2;
    const now = Date.now();
    switch (activeTool) {
      case 'sticky': {
        commit({
          id: newId('a'),
          type: 'sticky',
          pageIndex,
          createdAt: now,
          modifiedAt: now,
          color: '#ffd54f',
          opacity: 0.95,
          rect: { x: p.x, y: p.y, width: 22, height: 22 },
          icon: 'note',
          contents: '',
        } satisfies StickyNoteAnnot);
        break;
      }
      case 'stamp': {
        const stampId = (toolOpts.stampId as string) || 'approved';
        commit({
          id: newId('a'),
          type: 'stamp',
          pageIndex,
          createdAt: now,
          modifiedAt: now,
          color: '#dc2626',
          opacity: 0.9,
          stampId,
          rect: { x: p.x, y: p.y, width: 140, height: 50 },
        } satisfies StampAnnot);
        break;
      }
      case 'freetext': {
        setDraft({ kind: 'freetext', x: p.x, y: p.y });
        const _id = newId('a');
        commit({
          id: _id,
          type: 'freetext',
          pageIndex,
          createdAt: now,
          modifiedAt: now,
          color: '#000000',
          opacity,
          rect: { x: p.x, y: p.y, width: 200, height: Math.max(28, ((toolOpts.fontSize as number) ?? 14) * 2) },
          text: 'Type here',
          fontFamily: (toolOpts.fontFamily as string) ?? 'Helvetica',
          fontSize: (toolOpts.fontSize as number) ?? 14,
          bold: false,
          italic: false,
          align: 'left',
          border: 0,
        } satisfies FreeTextAnnot);
        // Auto-select and switch to select tool so FreeTextEditor activates on dbl-click
        useStore.setState((s) => { s.selection.annotationIds = [_id]; });
        useStore.getState().setActiveTool('select');
        // Synthetic dblclick to open the inline editor
        setTimeout(() => {
          const ev = new MouseEvent('dblclick', { clientX: e.evt.clientX, clientY: e.evt.clientY, bubbles: true });
          document.dispatchEvent(ev);
        }, 100);
        break;
      }
      case 'rect':
      case 'ellipse':
        setDraft({ kind: activeTool, x0: p.x, y0: p.y, x1: p.x, y1: p.y });
        break;
      case 'line':
      case 'arrow':
        setDraft({ kind: activeTool, x0: p.x, y0: p.y, x1: p.x, y1: p.y });
        break;
      case 'ink':
        setDraft({ kind: 'ink', strokes: [[p]] });
        break;
      case 'highlight':
      case 'underline':
      case 'strikeout':
      case 'squiggly':
        setDraft({ kind: activeTool, x0: p.x, y0: p.y, x1: p.x, y1: p.y });
        break;
      case 'polygon':
      case 'polyline':
        setDraft((cur) => {
          if (cur && cur.kind === activeTool) {
            return { ...cur, points: [...cur.points, p] };
          }
          return { kind: activeTool, points: [p] };
        });
        break;
      default:
        break;
    }
  }

  function onStageMouseMove(e: Konva.KonvaEventObject<MouseEvent>) {
    const m = moveStateRef.current;
    if (m && isSelectTool) {
      const p = pxToPage(getStagePos(e));
      const dx = p.x - m.startX;
      const dy = p.y - m.startY;
      // Snap to other annotations' edges/centers (within 4px in PDF units)
      const moving = annotations.find((a) => a.id === m.id);
      const others = annotations.filter((a) => a.id !== m.id);
      let nx = m.origX + dx;
      let ny = m.origY + dy;
      if (moving) {
        const w = moving.rect.width;
        const h = moving.rect.height;
        const threshold = 4;
        const myEdgesX = (xp: number) => [xp, xp + w / 2, xp + w];
        const myEdgesY = (yp: number) => [yp, yp + h / 2, yp + h];
        let bestDx = Infinity, snapX = nx, guideVx: number | undefined;
        let bestDy = Infinity, snapY = ny, guideHy: number | undefined;
        for (const o of others) {
          const otherX = [o.rect.x, o.rect.x + o.rect.width / 2, o.rect.x + o.rect.width];
          const otherY = [o.rect.y, o.rect.y + o.rect.height / 2, o.rect.y + o.rect.height];
          for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
            const d = Math.abs(myEdgesX(nx)[i]! - otherX[j]!);
            if (d < bestDx && d < threshold) {
              bestDx = d;
              snapX = nx + (otherX[j]! - myEdgesX(nx)[i]!);
              guideVx = otherX[j]!;
            }
            const dy2 = Math.abs(myEdgesY(ny)[i]! - otherY[j]!);
            if (dy2 < bestDy && dy2 < threshold) {
              bestDy = dy2;
              snapY = ny + (otherY[j]! - myEdgesY(ny)[i]!);
              guideHy = otherY[j]!;
            }
          }
        }
        if (bestDx < Infinity) nx = snapX;
        if (bestDy < Infinity) ny = snapY;
        setGuides({ vx: guideVx, hy: guideHy });
      }
      updateAnnotation(m.id, (a) => {
        a.rect.x = nx;
        a.rect.y = ny;
      });
      return;
    }
    if (marquee && isSelectTool) {
      const p = pxToPage(getStagePos(e));
      setMarquee({ ...marquee, x1: p.x, y1: p.y });
      return;
    }
    if (!draft) return;
    const p = pxToPage(getStagePos(e));
    if (
      draft.kind === 'rect' ||
      draft.kind === 'ellipse' ||
      draft.kind === 'line' ||
      draft.kind === 'arrow' ||
      draft.kind === 'highlight' ||
      draft.kind === 'underline' ||
      draft.kind === 'strikeout' ||
      draft.kind === 'squiggly'
    ) {
      setDraft({ ...draft, x1: p.x, y1: p.y });
    } else if (draft.kind === 'ink') {
      setDraft({ kind: 'ink', strokes: [[...(draft.strokes[0] ?? []), p]] });
    }
  }

  function onStageMouseUp() {
    if (moveStateRef.current) {
      moveStateRef.current = null;
      setGuides({});
      return;
    }
    if (marquee) {
      const x = Math.min(marquee.x0, marquee.x1);
      const y = Math.min(marquee.y0, marquee.y1);
      const w = Math.abs(marquee.x1 - marquee.x0);
      const h = Math.abs(marquee.y1 - marquee.y0);
      if (w > 2 && h > 2) {
        const picked = annotations
          .filter((a) => a.rect.x < x + w && a.rect.x + a.rect.width > x && a.rect.y < y + h && a.rect.y + a.rect.height > y)
          .map((a) => a.id);
        useStore.setState((s) => { s.selection.annotationIds = picked; });
      }
      setMarquee(null);
      return;
    }
    if (!draft) return;
    const color = (toolOpts.color as string) ?? '#ffeb3b';
    const opacity = (toolOpts.opacity as number) ?? 1;
    const strokeWidth = (toolOpts.strokeWidth as number) ?? 2;
    const now = Date.now();
    if (draft.kind === 'rect' || draft.kind === 'ellipse') {
      const x = Math.min(draft.x0, draft.x1);
      const y = Math.min(draft.y0, draft.y1);
      const w = Math.abs(draft.x1 - draft.x0);
      const h = Math.abs(draft.y1 - draft.y0);
      if (w < 2 || h < 2) {
        setDraft(null);
        return;
      }
      commit({
        id: newId('a'),
        type: draft.kind,
        pageIndex,
        createdAt: now,
        modifiedAt: now,
        color,
        opacity,
        rect: { x, y, width: w, height: h },
        strokeWidth,
      } satisfies ShapeAnnot);
    } else if (draft.kind === 'line' || draft.kind === 'arrow') {
      commit({
        id: newId('a'),
        type: draft.kind,
        pageIndex,
        createdAt: now,
        modifiedAt: now,
        color,
        opacity,
        rect: {
          x: Math.min(draft.x0, draft.x1),
          y: Math.min(draft.y0, draft.y1),
          width: Math.abs(draft.x1 - draft.x0),
          height: Math.abs(draft.y1 - draft.y0),
        },
        x1: draft.x0,
        y1: draft.y0,
        x2: draft.x1,
        y2: draft.y1,
        strokeWidth,
        endHead: draft.kind === 'arrow' ? 'arrow' : 'none',
      } satisfies LineAnnot);
    } else if (draft.kind === 'ink') {
      const pts = draft.strokes[0] ?? [];
      if (pts.length < 2) {
        setDraft(null);
        return;
      }
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      commit({
        id: newId('a'),
        type: 'ink',
        pageIndex,
        createdAt: now,
        modifiedAt: now,
        color,
        opacity,
        rect: {
          x: Math.min(...xs),
          y: Math.min(...ys),
          width: Math.max(...xs) - Math.min(...xs),
          height: Math.max(...ys) - Math.min(...ys),
        },
        strokes: draft.strokes,
        strokeWidth,
      } satisfies InkAnnot);
    } else if (
      draft.kind === 'highlight' ||
      draft.kind === 'underline' ||
      draft.kind === 'strikeout' ||
      draft.kind === 'squiggly'
    ) {
      const x = Math.min(draft.x0, draft.x1);
      const y = Math.min(draft.y0, draft.y1);
      const w = Math.abs(draft.x1 - draft.x0);
      const h = Math.abs(draft.y1 - draft.y0);
      if (w < 4 || h < 4) {
        setDraft(null);
        return;
      }
      commit({
        id: newId('a'),
        type: draft.kind,
        pageIndex,
        createdAt: now,
        modifiedAt: now,
        color,
        opacity,
        rect: { x, y, width: w, height: h },
        quads: [{ x, y, width: w, height: h }],
      } as any);
    } else if (draft.kind === 'polygon' || draft.kind === 'polyline') {
      // commit on double-click instead
      return;
    } else {
      setDraft(null);
    }
  }

  function onDblClick() {
    if (draft && (draft.kind === 'polygon' || draft.kind === 'polyline')) {
      const xs = draft.points.map((p) => p.x);
      const ys = draft.points.map((p) => p.y);
      const color = (toolOpts.color as string) ?? '#ffeb3b';
      const opacity = (toolOpts.opacity as number) ?? 1;
      const strokeWidth = (toolOpts.strokeWidth as number) ?? 2;
      const now = Date.now();
      commit({
        id: newId('a'),
        type: draft.kind,
        pageIndex,
        createdAt: now,
        modifiedAt: now,
        color,
        opacity,
        rect: {
          x: Math.min(...xs),
          y: Math.min(...ys),
          width: Math.max(...xs) - Math.min(...xs),
          height: Math.max(...ys) - Math.min(...ys),
        },
        points: draft.points,
        strokeWidth,
      } satisfies PolyAnnot);
    }
  }

  // Render existing annotations
  function renderAnnot(a: AnyAnnotation) {
    switch (a.type) {
      case 'sticky':
        return (
          <Group key={a.id} x={a.rect.x * scale} y={a.rect.y * scale}>
            <KRect width={22} height={22} fill={a.color} cornerRadius={3} opacity={a.opacity} />
          </Group>
        );
      case 'freetext': {
        const ft = a as FreeTextAnnot;
        const fontStyle = [ft.italic ? 'italic' : '', ft.bold ? 'bold' : ''].filter(Boolean).join(' ') || 'normal';
        const td = [ft.underline ? 'underline' : '', ft.strikethrough ? 'line-through' : ''].filter(Boolean).join(' ') || undefined;
        return (
          <Group key={a.id} x={a.rect.x * scale} y={a.rect.y * scale}>
            {ft.background && (
              <KRect width={a.rect.width * scale} height={a.rect.height * scale} fill={ft.background} />
            )}
            <KText
              text={ft.text}
              fontSize={ft.fontSize * scale}
              fontFamily={ft.fontFamily}
              fontStyle={fontStyle}
              textDecoration={td as any}
              fill={a.color}
              padding={4}
              width={a.rect.width * scale}
              align={(ft.align === 'justify' ? 'left' : ft.align) as any}
            />
          </Group>
        );
      }
      case 'rect':
        return (
          <KRect
            key={a.id}
            x={a.rect.x * scale}
            y={a.rect.y * scale}
            width={a.rect.width * scale}
            height={a.rect.height * scale}
            stroke={a.color}
            strokeWidth={a.strokeWidth}
            opacity={a.opacity}
            fill={a.fill}
            dash={a.dashed ? [6, 4] : undefined}
          />
        );
      case 'ellipse':
        return (
          <KEllipse
            key={a.id}
            x={(a.rect.x + a.rect.width / 2) * scale}
            y={(a.rect.y + a.rect.height / 2) * scale}
            radiusX={(a.rect.width / 2) * scale}
            radiusY={(a.rect.height / 2) * scale}
            stroke={a.color}
            strokeWidth={a.strokeWidth}
            opacity={a.opacity}
            fill={a.fill}
          />
        );
      case 'line':
      case 'arrow':
        return (
          <KLine
            key={a.id}
            points={[a.x1 * scale, a.y1 * scale, a.x2 * scale, a.y2 * scale]}
            stroke={a.color}
            strokeWidth={a.strokeWidth}
            opacity={a.opacity}
            // Konva Arrow could be used; we draw a simple arrowhead via line for now
          />
        );
      case 'polygon':
      case 'polyline':
        return (
          <KLine
            key={a.id}
            points={a.points.flatMap((p) => [p.x * scale, p.y * scale])}
            stroke={a.color}
            strokeWidth={a.strokeWidth}
            opacity={a.opacity}
            closed={a.type === 'polygon'}
            fill={a.type === 'polygon' ? a.fill : undefined}
          />
        );
      case 'ink':
        return (
          <Group key={a.id}>
            {a.strokes.map((stroke, i) => (
              <KLine
                key={i}
                points={stroke.flatMap((p) => [p.x * scale, p.y * scale])}
                stroke={a.color}
                strokeWidth={a.strokeWidth}
                lineCap="round"
                lineJoin="round"
                opacity={a.opacity}
                tension={0.4}
              />
            ))}
          </Group>
        );
      case 'highlight':
      case 'underline':
      case 'strikeout':
      case 'squiggly':
        return (
          <Group key={a.id}>
            {a.quads.map((q, i) => (
              <KRect
                key={i}
                x={q.x * scale}
                y={
                  a.type === 'highlight'
                    ? q.y * scale
                    : a.type === 'underline'
                      ? (q.y + q.height - 1) * scale
                      : a.type === 'strikeout'
                        ? (q.y + q.height / 2) * scale
                        : (q.y + q.height) * scale
                }
                width={q.width * scale}
                height={a.type === 'highlight' ? q.height * scale : 2}
                fill={a.color}
                opacity={a.type === 'highlight' ? 0.35 : 1}
              />
            ))}
          </Group>
        );
      case 'stamp': {
        // Data-URL stamps (Insert Image / image replace) — render as image
        if (typeof a.stampId === 'string' && a.stampId.startsWith('data:')) {
          return <ImageStamp key={a.id} ann={a} scale={scale} />;
        }
        const stamp = BUILTIN_STAMPS.find((s) => s.id === a.stampId);
        return (
          <Group key={a.id} x={a.rect.x * scale} y={a.rect.y * scale} opacity={a.opacity}>
            <KRect
              width={a.rect.width * scale}
              height={a.rect.height * scale}
              stroke={stamp?.color ?? a.color}
              strokeWidth={2}
              fill="#ffffff"
              cornerRadius={4}
            />
            <KText
              text={stamp?.label ?? a.stampId.toUpperCase()}
              fontSize={Math.max(14, a.rect.height * scale * 0.55)}
              fontFamily="Inter"
              fontStyle="bold"
              fill={stamp?.color ?? a.color}
              width={a.rect.width * scale}
              height={a.rect.height * scale}
              align="center"
              verticalAlign="middle"
            />
          </Group>
        );
      }
      case 'measure-distance':
      case 'measure-perimeter':
      case 'measure-area': {
        const pts = a.points.flatMap((p) => [p.x * scale, p.y * scale]);
        return (
          <Group key={a.id}>
            <KLine
              points={a.type === 'measure-area' ? pts : pts}
              stroke={a.color}
              strokeWidth={1.5}
              closed={a.type === 'measure-area'}
              fill={a.type === 'measure-area' ? `${a.color}33` : undefined}
            />
            <KText
              text={`${a.value.toFixed(2)} ${a.unit}${a.type === 'measure-area' ? '²' : ''}`}
              fontSize={11}
              fontFamily="Inter"
              fontStyle="bold"
              fill={a.color}
              x={a.points[0]!.x * scale + 6}
              y={a.points[0]!.y * scale - 14}
            />
          </Group>
        );
      }
      case 'callout': {
        return (
          <Group key={a.id} x={a.rect.x * scale} y={a.rect.y * scale}>
            <KRect width={a.rect.width * scale} height={a.rect.height * scale} stroke={a.color} strokeWidth={1} fill="#ffffffaa" />
            <KText text={(a as any).text ?? ''} fontSize={((a as any).fontSize ?? 12) * scale} fontFamily="Inter" fill="#111" padding={4} />
          </Group>
        );
      }
      case 'attachment':
        return (
          <KRect
            key={a.id}
            x={a.rect.x * scale}
            y={a.rect.y * scale}
            width={a.rect.width * scale}
            height={a.rect.height * scale}
            fill="#fef3c7"
            stroke="#b45309"
            strokeWidth={1}
          />
        );
      case 'redact-mark':
        // managed by RedactionOverlay; skip
        return null;
      default:
        return null;
    }
  }

  function renderDraft() {
    if (!draft) return null;
    const color = (toolOpts.color as string) ?? '#ffeb3b';
    const strokeWidth = (toolOpts.strokeWidth as number) ?? 2;
    if (draft.kind === 'highlight' || draft.kind === 'underline' || draft.kind === 'strikeout' || draft.kind === 'squiggly') {
      return (
        <KRect
          x={Math.min(draft.x0, draft.x1) * scale}
          y={Math.min(draft.y0, draft.y1) * scale}
          width={Math.abs(draft.x1 - draft.x0) * scale}
          height={Math.abs(draft.y1 - draft.y0) * scale}
          fill={color}
          opacity={draft.kind === 'highlight' ? 0.25 : 0.5}
        />
      );
    }
    if (draft.kind === 'rect') {
      return (
        <KRect
          x={Math.min(draft.x0, draft.x1) * scale}
          y={Math.min(draft.y0, draft.y1) * scale}
          width={Math.abs(draft.x1 - draft.x0) * scale}
          height={Math.abs(draft.y1 - draft.y0) * scale}
          stroke={color}
          dash={[4, 4]}
          strokeWidth={strokeWidth}
        />
      );
    }
    if (draft.kind === 'ellipse') {
      const cx = ((draft.x0 + draft.x1) / 2) * scale;
      const cy = ((draft.y0 + draft.y1) / 2) * scale;
      return <KEllipse x={cx} y={cy} radiusX={(Math.abs(draft.x1 - draft.x0) / 2) * scale} radiusY={(Math.abs(draft.y1 - draft.y0) / 2) * scale} stroke={color} dash={[4, 4]} strokeWidth={strokeWidth} />;
    }
    if (draft.kind === 'line' || draft.kind === 'arrow') {
      return <KLine points={[draft.x0 * scale, draft.y0 * scale, draft.x1 * scale, draft.y1 * scale]} stroke={color} strokeWidth={strokeWidth} />;
    }
    if (draft.kind === 'ink') {
      const stroke = draft.strokes[0] ?? [];
      return <KLine points={stroke.flatMap((p) => [p.x * scale, p.y * scale])} stroke={color} strokeWidth={strokeWidth} lineCap="round" tension={0.4} />;
    }
    if (draft.kind === 'polygon' || draft.kind === 'polyline') {
      const pts = draft.points;
      return <KLine points={pts.flatMap((p) => [p.x * scale, p.y * scale])} stroke={color} strokeWidth={strokeWidth} closed={draft.kind === 'polygon'} dash={[4, 4]} />;
    }
    return null;
  }

  return (
    <Stage
      ref={stageRef}
      width={width}
      height={height}
      className="absolute inset-0"
      style={{
        // Highlight-family tools route to TextSelectionHighlight via the underlying textLayer;
        // we don't want this Konva overlay to intercept clicks for those tools, so they fall
        // through to the textLayer below (text selection works). The drag-rect highlight path
        // still works for non-text regions: the textLayer is sparse, gaps fall through here.
        pointerEvents: ['highlight', 'underline', 'strikeout', 'squiggly'].includes(activeTool)
          ? 'none'
          : (isAnnotateTool || isSelectTool ? 'auto' : 'none'),
        cursor: ['highlight', 'underline', 'strikeout', 'squiggly'].includes(activeTool) ? 'text' : (isAnnotateTool ? 'crosshair' : isSelectTool ? 'pointer' : 'default'),
        zIndex: 3,
      }}
      data-overlay="annotation"
      onMouseDown={onStageMouseDown}
      onMouseMove={onStageMouseMove}
      onMouseUp={onStageMouseUp}
      onDblClick={onDblClick}
    >
      <Layer listening={false}>
        {annotations.map(renderAnnot)}
        {renderDraft()}
        {marquee && (
          <KRect
            x={Math.min(marquee.x0, marquee.x1) * scale}
            y={Math.min(marquee.y0, marquee.y1) * scale}
            width={Math.abs(marquee.x1 - marquee.x0) * scale}
            height={Math.abs(marquee.y1 - marquee.y0) * scale}
            stroke="#60a5fa"
            strokeWidth={1}
            dash={[4, 4]}
            fill="rgba(96, 165, 250, 0.08)"
          />
        )}
        {guides.vx !== undefined && (
          <KLine points={[guides.vx * scale, 0, guides.vx * scale, height]} stroke="#f43f5e" strokeWidth={1} dash={[3, 3]} />
        )}
        {guides.hy !== undefined && (
          <KLine points={[0, guides.hy * scale, width, guides.hy * scale]} stroke="#f43f5e" strokeWidth={1} dash={[3, 3]} />
        )}
      </Layer>
    </Stage>
  );
}

/** Stamp rendered as an image (data-URL stamps from Insert Image / Replace Image). */
function ImageStamp({ ann, scale }: { ann: any; scale: number }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => setImg(i);
    i.src = ann.stampId;
  }, [ann.stampId]);
  if (!img) return null;
  return (
    <KImage
      image={img}
      x={ann.rect.x * scale}
      y={ann.rect.y * scale}
      width={ann.rect.width * scale}
      height={ann.rect.height * scale}
      opacity={ann.opacity}
    />
  );
}
