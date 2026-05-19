import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { enablePatches } from 'immer';
import type { PdfDocument } from '@/core/pdf/PdfDocument';
import type { DocumentSummary, OutlineNode, AttachmentEntry } from '@/core/pdf/types';
import type { AnyAnnotation, AnnotationStatus } from '@/pillars/3-annotation/types/annotation';
import type { Tool } from '@/pillars/1-viewing/tools';
import type { FormField } from '@/pillars/4-forms/types';
import { newId } from '@/lib/id';

enablePatches();

export type ViewMode = 'single' | 'continuousV' | 'continuousH' | 'twoUp' | 'cover';
export type ScrollDirection = 'vertical' | 'horizontal';
export type Theme = 'dark' | 'light';

export interface DocState {
  id: string;
  name: string;
  size: number;
  doc: PdfDocument;
  summary: DocumentSummary;
  outline: OutlineNode[];
  attachments: AttachmentEntry[];
  layers: { id: string; name: string; visible: boolean }[];
  dirty: boolean;
  password?: string;
  /** Per-page rotation overrides keyed by 0-based page index (additive over original). */
  pageRotations: Record<number, 0 | 90 | 180 | 270>;
  /** Pages flagged for deletion in the working copy (lazy commit). */
  deletedPages: Set<number>;
  /** Reorder map: working[i] = sourceIndex (>=0) or `-1 - blankIndex` for blank inserts. */
  pageOrder: number[];
  /** Crop overrides keyed by page index. */
  pageCrops: Record<number, { x: number; y: number; width: number; height: number }>;
  /** Inserted blank page sizes keyed by `-1 - blankIndex` slot id. */
  blankPages: Record<number, { width: number; height: number }>;
  /** Next blank slot id counter. */
  nextBlankId: number;
}

export interface ViewportState {
  zoom: number; // 0.1 .. 64
  pageGap: number;
  currentPage: number;
  visibleRange: [number, number];
  mode: ViewMode;
  scrollDir: ScrollDirection;
  fit: 'page' | 'width' | 'custom';
  highDpi: boolean;
  showGrid: boolean;
  showRulers: boolean;
}

export interface SelectionState {
  pageIds: number[];
  annotationIds: string[];
  fieldIds: string[];
  marqueeActive: boolean;
}

export interface ToolState {
  active: Tool;
  options: Record<string, unknown>;
}

export interface UIState {
  panels: { left: string | null; right: string | null; bottom: string | null };
  modal: { id: string; payload?: unknown } | null;
  toasts: { id: string; kind: 'info' | 'success' | 'warn' | 'error'; message: string }[];
  commandPaletteOpen: boolean;
  theme: Theme;
  /** Density of toolbar / chrome */
  density: 'comfortable' | 'compact';
}

export interface AnnotationsState {
  /** docId -> pageIndex -> annotationId -> annotation */
  byDoc: Record<string, Record<number, Record<string, AnyAnnotation>>>;
  /** in-flight draft annotation */
  draft: AnyAnnotation | null;
  filter: { author?: string; status?: AnnotationStatus; type?: string };
}

export interface CommentsState {
  /** replies keyed by parent annotation id */
  replies: Record<string, { id: string; author: string; body: string; ts: number; parentId: string }[]>;
  statuses: Record<string, AnnotationStatus>;
}

export interface FormsState {
  fields: Record<string, FormField>;
  values: Record<string, string | string[] | boolean>;
  errors: Record<string, string>;
  dependencyGraph: Record<string, string[]>;
}

export interface SecurityState {
  hasPassword: boolean;
  redactionMarkers: { id: string; pageIndex: number; rect: { x: number; y: number; width: number; height: number } }[];
  signatureRequests: { id: string; pageIndex: number; rect: { x: number; y: number; width: number; height: number } }[];
}

export interface OcrState {
  jobs: Record<number, { state: 'queued' | 'running' | 'done' | 'error'; progress: number; text?: string }>;
  language: string;
  preprocessing: { deskew: boolean; binarize: boolean; denoise: boolean };
}

export interface TextEditState {
  edits: Array<{ id: string; pageIndex: number; original: string; replacement: string; coverAnnotId?: string; freetextAnnotId?: string }>;
}

export interface HistoryStateSlice {
  canUndo: boolean;
  canRedo: boolean;
  lastLabel: string | null;
}

export interface RootState {
  doc: DocState | null;
  viewport: ViewportState;
  selection: SelectionState;
  tool: ToolState;
  ui: UIState;
  annotations: AnnotationsState;
  comments: CommentsState;
  forms: FormsState;
  security: SecurityState;
  ocr: OcrState;
  textEdits: TextEditState;
  history: HistoryStateSlice;

  // Actions (mutators; effects orchestrated via /core)
  openDocument(doc: PdfDocument, name: string, size: number): void;
  closeDocument(): void;
  setZoom(zoom: number): void;
  setFit(fit: ViewportState['fit']): void;
  setMode(mode: ViewMode): void;
  setScrollDirection(d: ScrollDirection): void;
  goToPage(pageIndex: number): void;
  setVisibleRange(range: [number, number]): void;
  toggleHighDpi(): void;
  toggleGrid(): void;
  toggleRulers(): void;
  setActiveTool(tool: Tool): void;
  setToolOption(key: string, value: unknown): void;
  openModal(id: string, payload?: unknown): void;
  closeModal(): void;
  toast(message: string, kind?: UIState['toasts'][number]['kind']): void;
  dismissToast(id: string): void;
  togglePanel(side: 'left' | 'right' | 'bottom', id: string): void;
  setTheme(theme: Theme): void;
  setDensity(d: UIState['density']): void;

  rotatePage(pageIndex: number, by: 90 | -90 | 180): void;
  deletePages(indices: number[]): void;
  undoDelete(): void;
  reorderPages(newOrder: number[]): void;
  setPageCrop(pageIndex: number, crop: DocState['pageCrops'][number]): void;
  insertBlankPage(atIndex: number, sizeRef?: number): void;

  addAnnotation(a: AnyAnnotation): void;
  updateAnnotation(id: string, mutator: (a: AnyAnnotation) => void): void;
  removeAnnotation(id: string): void;
  setDraftAnnotation(a: AnyAnnotation | null): void;
  setAnnotationStatus(id: string, status: AnnotationStatus): void;
  replyToAnnotation(parentId: string, body: string, author: string): void;
  setAnnotationFilter(f: Partial<AnnotationsState['filter']>): void;

  upsertField(field: FormField): void;
  setFieldValue(id: string, value: string | string[] | boolean): void;
  removeField(id: string): void;

  markRedaction(rect: { x: number; y: number; width: number; height: number }, pageIndex: number): void;
  unmarkRedaction(id: string): void;

  setOcrJob(pageIndex: number, state: OcrState['jobs'][number]): void;
  setOcrLanguage(lang: string): void;

  setHistoryFlags(flags: Partial<HistoryStateSlice>): void;

  addTextEdit(pageIndex: number, original: string, replacement: string, coverAnnotId?: string, freetextAnnotId?: string): void;
  clearTextEdits(): void;
}

const initialUi: UIState = {
  panels: { left: 'thumbnails', right: 'properties', bottom: null },
  modal: null,
  toasts: [],
  commandPaletteOpen: false,
  theme: 'dark',
  density: 'comfortable',
};

const initialViewport: ViewportState = {
  zoom: 1,
  pageGap: 16,
  currentPage: 0,
  visibleRange: [0, 0],
  mode: 'continuousV',
  scrollDir: 'vertical',
  fit: 'page',
  highDpi: true,
  showGrid: false,
  showRulers: false,
};

const initialSelection: SelectionState = {
  pageIds: [],
  annotationIds: [],
  fieldIds: [],
  marqueeActive: false,
};

const initialTool: ToolState = {
  active: 'select',
  options: { color: '#ffeb3b', strokeWidth: 2, opacity: 1, fontSize: 12 },
};

const initialAnnotations: AnnotationsState = { byDoc: {}, draft: null, filter: {} };
const initialComments: CommentsState = { replies: {}, statuses: {} };
const initialForms: FormsState = { fields: {}, values: {}, errors: {}, dependencyGraph: {} };
const initialSecurity: SecurityState = { hasPassword: false, redactionMarkers: [], signatureRequests: [] };
const initialOcr: OcrState = { jobs: {}, language: 'eng', preprocessing: { deskew: true, binarize: true, denoise: false } };
const initialTextEdits: TextEditState = { edits: [] };
const initialHistory: HistoryStateSlice = { canUndo: false, canRedo: false, lastLabel: null };

export const useStore = create<RootState>()(
  subscribeWithSelector(
    immer((set, get) => ({
      doc: null,
      viewport: initialViewport,
      selection: initialSelection,
      tool: initialTool,
      ui: initialUi,
      annotations: initialAnnotations,
      comments: initialComments,
      forms: initialForms,
      security: initialSecurity,
      ocr: initialOcr,
      textEdits: initialTextEdits,
      history: initialHistory,

      openDocument(doc, name, size) {
        const id = doc.id;
        set((s) => {
          s.doc = {
            id,
            name,
            size,
            doc,
            summary: doc.summary,
            outline: [],
            attachments: [],
            layers: [],
            dirty: false,
            pageRotations: {},
            deletedPages: new Set(),
            pageOrder: Array.from({ length: doc.pageCount }, (_, i) => i),
            pageCrops: {},
            blankPages: {},
            nextBlankId: 0,
          };
          s.viewport.currentPage = 0;
          s.viewport.visibleRange = [0, Math.min(2, doc.pageCount - 1)];
          if (!s.annotations.byDoc[id]) s.annotations.byDoc[id] = {};
        });
      },

      insertBlankPage(atIndex: number, sizeRef?: number) {
        useStore.setState((s) => {
          if (!s.doc) return;
          const refIdx = sizeRef ?? Math.max(0, s.doc.pageOrder.findIndex((p) => p >= 0));
          const refSize = (() => {
            const v = s.doc.pageOrder[refIdx];
            if (typeof v === 'number' && v >= 0) {
              // We don't have synchronous access to dimensions; pick US Letter as fallback
              return { width: 612, height: 792 };
            }
            return { width: 612, height: 792 };
          })();
          const slot = -1 - s.doc.nextBlankId;
          s.doc.blankPages[slot] = refSize;
          s.doc.nextBlankId += 1;
          const newOrder = [...s.doc.pageOrder];
          newOrder.splice(Math.max(0, Math.min(atIndex, newOrder.length)), 0, slot);
          s.doc.pageOrder = newOrder;
          s.doc.dirty = true;
        });
      },

      closeDocument() {
        const cur = get().doc;
        if (cur) {
          cur.doc.destroy().catch(() => undefined);
        }
        set((s) => {
          s.doc = null;
          s.selection = { ...initialSelection };
        });
      },

      setZoom(zoom) {
        set((s) => {
          s.viewport.zoom = Math.max(0.1, Math.min(64, zoom));
          s.viewport.fit = 'custom';
        });
      },
      setFit(fit) {
        set((s) => {
          s.viewport.fit = fit;
        });
      },
      setMode(mode) {
        set((s) => {
          s.viewport.mode = mode;
          s.viewport.scrollDir = mode === 'continuousH' ? 'horizontal' : 'vertical';
        });
      },
      setScrollDirection(d) {
        set((s) => {
          s.viewport.scrollDir = d;
        });
      },
      goToPage(p) {
        set((s) => {
          if (!s.doc) return;
          const max = s.doc.pageOrder.length - 1;
          s.viewport.currentPage = Math.max(0, Math.min(max, p));
        });
      },
      setVisibleRange(range) {
        set((s) => {
          s.viewport.visibleRange = range;
        });
      },
      toggleHighDpi() {
        set((s) => {
          s.viewport.highDpi = !s.viewport.highDpi;
        });
      },
      toggleGrid() {
        set((s) => {
          s.viewport.showGrid = !s.viewport.showGrid;
        });
      },
      toggleRulers() {
        set((s) => {
          s.viewport.showRulers = !s.viewport.showRulers;
        });
      },
      setActiveTool(tool) {
        set((s) => {
          s.tool.active = tool;
        });
      },
      setToolOption(key, value) {
        set((s) => {
          s.tool.options[key] = value;
        });
      },
      openModal(id, payload) {
        set((s) => {
          s.ui.modal = { id, payload };
        });
      },
      closeModal() {
        set((s) => {
          s.ui.modal = null;
        });
      },
      toast(message, kind = 'info') {
        const id = newId('toast');
        set((s) => {
          s.ui.toasts.push({ id, kind, message });
        });
        setTimeout(() => {
          set((s) => {
            s.ui.toasts = s.ui.toasts.filter((t) => t.id !== id);
          });
        }, 4500);
      },
      dismissToast(id) {
        set((s) => {
          s.ui.toasts = s.ui.toasts.filter((t) => t.id !== id);
        });
      },
      togglePanel(side, id) {
        set((s) => {
          s.ui.panels[side] = s.ui.panels[side] === id ? null : id;
        });
      },
      setTheme(theme) {
        set((s) => {
          s.ui.theme = theme;
        });
      },
      setDensity(d) {
        set((s) => {
          s.ui.density = d;
        });
      },

      rotatePage(pageIndex, by) {
        set((s) => {
          if (!s.doc) return;
          const cur = s.doc.pageRotations[pageIndex] ?? 0;
          const next = ((cur + by + 360) % 360) as 0 | 90 | 180 | 270;
          s.doc.pageRotations[pageIndex] = next;
          s.doc.dirty = true;
        });
      },
      deletePages(indices) {
        set((s) => {
          if (!s.doc) return;
          for (const i of indices) s.doc.deletedPages.add(i);
          s.doc.pageOrder = s.doc.pageOrder.filter((p) => !s.doc!.deletedPages.has(p));
          s.viewport.currentPage = Math.min(s.viewport.currentPage, Math.max(0, s.doc.pageOrder.length - 1));
          s.doc.dirty = true;
        });
      },
      undoDelete() {
        set((s) => {
          if (!s.doc) return;
          s.doc.deletedPages.clear();
          s.doc.pageOrder = Array.from({ length: s.doc.doc.pageCount }, (_, i) => i);
        });
      },
      reorderPages(newOrder) {
        set((s) => {
          if (!s.doc) return;
          s.doc.pageOrder = newOrder.slice();
          s.doc.dirty = true;
        });
      },
      setPageCrop(pageIndex, crop) {
        set((s) => {
          if (!s.doc) return;
          s.doc.pageCrops[pageIndex] = crop;
          s.doc.dirty = true;
        });
      },

      addAnnotation(a) {
        set((s) => {
          if (!s.doc) return;
          const docMap = s.annotations.byDoc[s.doc.id] ?? (s.annotations.byDoc[s.doc.id] = {});
          const pageMap = docMap[a.pageIndex] ?? (docMap[a.pageIndex] = {});
          pageMap[a.id] = a;
          s.doc.dirty = true;
        });
      },
      updateAnnotation(id, mutator) {
        set((s) => {
          if (!s.doc) return;
          const pages = s.annotations.byDoc[s.doc.id];
          if (!pages) return;
          for (const pageMap of Object.values(pages)) {
            const a = pageMap[id];
            if (a) {
              mutator(a);
              s.doc.dirty = true;
              return;
            }
          }
        });
      },
      removeAnnotation(id) {
        set((s) => {
          if (!s.doc) return;
          const pages = s.annotations.byDoc[s.doc.id];
          if (!pages) return;
          for (const pageMap of Object.values(pages)) {
            if (pageMap[id]) {
              delete pageMap[id];
              s.doc.dirty = true;
              return;
            }
          }
        });
      },
      setDraftAnnotation(a) {
        set((s) => {
          s.annotations.draft = a;
        });
      },
      setAnnotationStatus(id, status) {
        set((s) => {
          s.comments.statuses[id] = status;
        });
      },
      replyToAnnotation(parentId, body, author) {
        const reply = { id: newId('rep'), parentId, author, body, ts: Date.now() };
        set((s) => {
          (s.comments.replies[parentId] ??= []).push(reply);
        });
      },
      setAnnotationFilter(f) {
        set((s) => {
          s.annotations.filter = { ...s.annotations.filter, ...f };
        });
      },

      upsertField(field) {
        set((s) => {
          s.forms.fields[field.id] = field;
        });
      },
      setFieldValue(id, value) {
        set((s) => {
          s.forms.values[id] = value;
        });
      },
      removeField(id) {
        set((s) => {
          delete s.forms.fields[id];
          delete s.forms.values[id];
          delete s.forms.errors[id];
        });
      },

      markRedaction(rect, pageIndex) {
        set((s) => {
          s.security.redactionMarkers.push({ id: newId('red'), pageIndex, rect });
        });
      },
      unmarkRedaction(id) {
        set((s) => {
          s.security.redactionMarkers = s.security.redactionMarkers.filter((m) => m.id !== id);
        });
      },

      setOcrJob(pageIndex, job) {
        set((s) => {
          s.ocr.jobs[pageIndex] = job;
        });
      },
      setOcrLanguage(lang) {
        set((s) => {
          s.ocr.language = lang;
        });
      },

      setHistoryFlags(flags) {
        set((s) => {
          Object.assign(s.history, flags);
        });
      },

      addTextEdit(pageIndex: number, original: string, replacement: string, coverAnnotId?: string, freetextAnnotId?: string) {
        set((s) => {
          s.textEdits.edits.push({ id: newId('txt'), pageIndex, original, replacement, coverAnnotId, freetextAnnotId });
          if (s.doc) s.doc.dirty = true;
        });
      },
      clearTextEdits() {
        set((s) => {
          s.textEdits.edits = [];
        });
      },
    }))
  )
);

export type Store = typeof useStore;

// Convenient selectors
export const selectDoc = (s: RootState) => s.doc;
export const selectZoom = (s: RootState) => s.viewport.zoom;
export const selectCurrentPage = (s: RootState) => s.viewport.currentPage;
export const selectActiveTool = (s: RootState) => s.tool.active;
export const selectPanels = (s: RootState) => s.ui.panels;
export const selectVisibleRange = (s: RootState) => s.viewport.visibleRange;
export const selectAnnotationsForPage =
  (pageIndex: number) =>
  (s: RootState): AnyAnnotation[] => {
    if (!s.doc) return [];
    const m = s.annotations.byDoc[s.doc.id]?.[pageIndex];
    return m ? Object.values(m) : [];
  };
