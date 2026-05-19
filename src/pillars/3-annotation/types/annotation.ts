export type AnnotationStatus = 'none' | 'accepted' | 'rejected' | 'cancelled' | 'completed';

export interface AnnotationCommon {
  id: string;
  pageIndex: number;
  author?: string;
  createdAt: number;
  modifiedAt: number;
  color: string;
  opacity: number;
  contents?: string;
  /** Page-space rect in PDF user units, origin top-left. */
  rect: { x: number; y: number; width: number; height: number };
  rotation?: number;
  /** If true, annotation cannot be moved/resized/deleted without unlocking. */
  locked?: boolean;
}

export interface StickyNoteAnnot extends AnnotationCommon {
  type: 'sticky';
  icon: 'note' | 'comment' | 'help' | 'insert' | 'key' | 'newParagraph' | 'paragraph';
}

export interface FreeTextAnnot extends AnnotationCommon {
  type: 'freetext';
  text: string;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  align: 'left' | 'center' | 'right' | 'justify';
  border: number;
  background?: string;
  lineHeight?: number;
  letterSpacing?: number;
}

export interface HighlightAnnot extends AnnotationCommon {
  type: 'highlight' | 'underline' | 'strikeout' | 'squiggly';
  /** quadpoints in page space; one quad per highlighted line */
  quads: Array<{ x: number; y: number; width: number; height: number }>;
}

export interface ShapeAnnot extends AnnotationCommon {
  type: 'rect' | 'ellipse';
  strokeWidth: number;
  fill?: string;
  dashed?: boolean;
}

export interface LineAnnot extends AnnotationCommon {
  type: 'line' | 'arrow';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  strokeWidth: number;
  startHead?: 'none' | 'arrow' | 'circle' | 'square';
  endHead?: 'none' | 'arrow' | 'circle' | 'square';
}

export interface PolyAnnot extends AnnotationCommon {
  type: 'polygon' | 'polyline';
  points: Array<{ x: number; y: number }>;
  strokeWidth: number;
  fill?: string;
}

export interface InkAnnot extends AnnotationCommon {
  type: 'ink';
  strokes: Array<Array<{ x: number; y: number; pressure?: number }>>;
  strokeWidth: number;
}

export interface StampAnnot extends AnnotationCommon {
  type: 'stamp';
  stampId: string; // builtin id or custom uri
  label?: string;
}

export interface FileAttachmentAnnot extends AnnotationCommon {
  type: 'attachment';
  filename: string;
  mime?: string;
  icon: 'paperclip' | 'pushPin' | 'graph' | 'tag';
  blobRef?: string;
}

export interface CalloutAnnot extends AnnotationCommon {
  type: 'callout';
  text: string;
  callout: { x: number; y: number }[]; // 3 points
  fontFamily: string;
  fontSize: number;
}

export interface RedactionMarkAnnot extends AnnotationCommon {
  type: 'redact-mark';
  overlayText?: string;
}

export interface MeasureAnnot extends AnnotationCommon {
  type: 'measure-distance' | 'measure-perimeter' | 'measure-area';
  points: Array<{ x: number; y: number }>;
  unit: 'pt' | 'in' | 'mm' | 'cm';
  scale: { ratio: number; unitFrom: number; unitTo: number };
  value: number;
}

export type AnyAnnotation =
  | StickyNoteAnnot
  | FreeTextAnnot
  | HighlightAnnot
  | ShapeAnnot
  | LineAnnot
  | PolyAnnot
  | InkAnnot
  | StampAnnot
  | FileAttachmentAnnot
  | CalloutAnnot
  | RedactionMarkAnnot
  | MeasureAnnot;

export const ANNOTATION_TYPES: AnyAnnotation['type'][] = [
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
  'attachment',
  'callout',
  'redact-mark',
  'measure-distance',
  'measure-perimeter',
  'measure-area',
];
