import { useEffect, useMemo, useRef, useState } from 'react';
import { Stage, Layer, Rect as KRect, Ellipse as KEllipse, Line as KLine, Group, Text as KText, Path as KPath } from 'react-konva';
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
  | { kind: 'highlight' | 'underline' | 'strikeout' | 'squiggly' }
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

  function onStageMouseDown(e: Konva.KonvaEventObject<MouseEvent>) {
    if (isSelectTool) {
      const p = pxToPage(getStagePos(e));
      const hit = annotations.find((a) =>
        p.x >= a.rect.x && p.x <= a.rect.x + a.rect.width && p.y >= a.rect.y && p.y <= a.rect.y + a.rect.height
      );
      setSelection(hit ? hit.id : null);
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
        commit({
          id: newId('a'),
          type: 'freetext',
          pageIndex,
          createdAt: now,
          modifiedAt: now,
          color,
          opacity,
          rect: { x: p.x, y: p.y, width: 160, height: 32 },
          text: 'New note',
          fontFamily: 'Inter',
          fontSize: (toolOpts.fontSize as number) ?? 12,
          bold: false,
          italic: false,
          align: 'left',
          border: 1,
        } satisfies FreeTextAnnot);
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
        setDraft({ kind: activeTool });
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
    if (!draft) return;
    const p = pxToPage(getStagePos(e));
    if (draft.kind === 'rect' || draft.kind === 'ellipse' || draft.kind === 'line' || draft.kind === 'arrow') {
      setDraft({ ...draft, x1: p.x, y1: p.y });
    } else if (draft.kind === 'ink') {
      setDraft({ kind: 'ink', strokes: [[...(draft.strokes[0] ?? []), p]] });
    }
  }

  function onStageMouseUp() {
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
      case 'freetext':
        return (
          <Group key={a.id} x={a.rect.x * scale} y={a.rect.y * scale}>
            <KRect width={a.rect.width * scale} height={a.rect.height * scale} stroke={a.color} strokeWidth={1} dash={[2, 2]} fill="#ffffffaa" />
            <KText text={a.text} fontSize={a.fontSize * scale} fontFamily={a.fontFamily} fill="#111" padding={4} />
          </Group>
        );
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
      default:
        return null;
    }
  }

  function renderDraft() {
    if (!draft) return null;
    const color = (toolOpts.color as string) ?? '#ffeb3b';
    const strokeWidth = (toolOpts.strokeWidth as number) ?? 2;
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
      style={{ pointerEvents: isAnnotateTool || isSelectTool ? 'auto' : 'none', cursor: isAnnotateTool ? 'crosshair' : isSelectTool ? 'pointer' : 'default', zIndex: 3 }}
      onMouseDown={onStageMouseDown}
      onMouseMove={onStageMouseMove}
      onMouseUp={onStageMouseUp}
      onDblClick={onDblClick}
    >
      <Layer listening={false}>
        {annotations.map(renderAnnot)}
        {renderDraft()}
      </Layer>
    </Stage>
  );
}
