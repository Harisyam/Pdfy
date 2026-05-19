import { applyHeaderFooter, applyWatermark, applyBatesNumbering, type PaginationConfig, type WatermarkConfig, type BatesConfig } from '../pagination/PaginationOps';
import { convertToPdfA } from '../compliance/PdfAConverter';
import { applyRedactions } from '@/pillars/6-security/redaction/applyRedactions';
import { imagesToPdf } from '../combine/ImageToPdf';
import { mergeDocuments } from '@/pillars/5-pages/operations/DocumentMerger';
import { splitEveryN } from '@/pillars/5-pages/operations/PageSplitter';

export type ActionStep =
  | { kind: 'header'; config: PaginationConfig }
  | { kind: 'footer'; config: PaginationConfig }
  | { kind: 'watermark'; config: WatermarkConfig }
  | { kind: 'bates'; config: BatesConfig }
  | { kind: 'pdfa'; level?: '1B' | '2B' | '3B' }
  | { kind: 'redact'; markers: { pageIndex: number; rect: { x: number; y: number; width: number; height: number }; id: string }[] }
  | { kind: 'splitEveryN'; pagesPerFile: number; baseName: string }
  | { kind: 'mergeWith'; extras: Array<Uint8Array | ArrayBuffer | Blob> }
  | { kind: 'combineImages'; files: File[] };

export interface Recipe {
  id: string;
  name: string;
  steps: ActionStep[];
}

/** Run a Recipe sequentially. Each step produces a Blob that feeds the next step. */
export async function runRecipe(srcBytes: Uint8Array | ArrayBuffer, recipe: Recipe, filename?: string): Promise<Blob | Array<{ name: string; blob: Blob }>> {
  let current: ArrayBuffer =
    srcBytes instanceof ArrayBuffer
      ? srcBytes
      : (srcBytes.buffer.slice(srcBytes.byteOffset, srcBytes.byteOffset + srcBytes.byteLength) as ArrayBuffer);
  for (const step of recipe.steps) {
    switch (step.kind) {
      case 'header':
      case 'footer': {
        const blob = await applyHeaderFooter(current, step.config, filename);
        current = await blob.arrayBuffer();
        break;
      }
      case 'watermark': {
        const blob = await applyWatermark(current, step.config);
        current = await blob.arrayBuffer();
        break;
      }
      case 'bates': {
        const blob = await applyBatesNumbering(current, step.config);
        current = await blob.arrayBuffer();
        break;
      }
      case 'pdfa': {
        const blob = await convertToPdfA(current, { level: step.level ?? '1B' });
        current = await blob.arrayBuffer();
        break;
      }
      case 'redact': {
        const blob = await applyRedactions(current, step.markers as any);
        current = await blob.arrayBuffer();
        break;
      }
      case 'splitEveryN': {
        const parts = await splitEveryN(new Uint8Array(current), step.pagesPerFile, step.baseName);
        return parts;
      }
      case 'mergeWith': {
        const blob = await mergeDocuments([current, ...step.extras]);
        current = await blob.arrayBuffer();
        break;
      }
      case 'combineImages': {
        const blob = await imagesToPdf(step.files);
        current = await blob.arrayBuffer();
        break;
      }
    }
  }
  return new Blob([current], { type: 'application/pdf' });
}

const RECIPES_KEY = 'pdfy.recipes';

export function listRecipes(): Recipe[] {
  try {
    return JSON.parse(localStorage.getItem(RECIPES_KEY) || '[]') as Recipe[];
  } catch {
    return [];
  }
}

export function saveRecipe(r: Recipe) {
  const list = listRecipes().filter((x) => x.id !== r.id);
  list.push(r);
  localStorage.setItem(RECIPES_KEY, JSON.stringify(list));
}

export function deleteRecipe(id: string) {
  const list = listRecipes().filter((x) => x.id !== id);
  localStorage.setItem(RECIPES_KEY, JSON.stringify(list));
}
