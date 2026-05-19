import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import { expandTokens, type TokenContext } from './TokenExpander';

export type Position = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';

export interface PaginationConfig {
  template: string; // supports tokens
  position: Position;
  fontSize?: number;
  color?: { r: number; g: number; b: number };
  margin?: number;
  pageRange?: { from: number; to: number };
  oddEven?: 'all' | 'odd' | 'even';
  initialBates?: number;
}

export async function applyHeaderFooter(srcBytes: Uint8Array | ArrayBuffer, config: PaginationConfig, filename?: string): Promise<Blob> {
  const doc = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
  const helv = await doc.embedFont(StandardFonts.Helvetica);
  const pageCount = doc.getPageCount();
  const from = config.pageRange?.from ?? 1;
  const to = config.pageRange?.to ?? pageCount;
  const fontSize = config.fontSize ?? 10;
  const color = config.color ? rgb(config.color.r, config.color.g, config.color.b) : rgb(0.2, 0.2, 0.2);
  const margin = config.margin ?? 24;
  const bates0 = config.initialBates ?? 1;

  for (let i = from - 1; i < to; i++) {
    const oneBased = i + 1;
    if (config.oddEven === 'odd' && oneBased % 2 === 0) continue;
    if (config.oddEven === 'even' && oneBased % 2 === 1) continue;
    const page = doc.getPage(i);
    const ctx: TokenContext = {
      pageNumber: oneBased,
      pageCount,
      bates: bates0 + i,
      filename,
    };
    const text = expandTokens(config.template, ctx);
    if (!text) continue;
    const { width, height } = page.getSize();
    const textWidth = helv.widthOfTextAtSize(text, fontSize);
    let x = margin;
    let y = margin;
    if (config.position.includes('top')) y = height - margin - fontSize;
    if (config.position.includes('center')) x = (width - textWidth) / 2;
    if (config.position.includes('right')) x = width - margin - textWidth;
    page.drawText(text, { x, y, size: fontSize, font: helv, color });
  }

  const bytes = await doc.save({ useObjectStreams: true });
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}

export interface WatermarkConfig {
  text: string;
  fontSize?: number;
  color?: { r: number; g: number; b: number };
  opacity?: number;
  rotation?: number;
  position?: Position | 'center';
  pageRange?: { from: number; to: number };
  layer?: 'front' | 'behind'; // behind drawing primitives unsupported without flatten
}

export async function applyWatermark(srcBytes: Uint8Array | ArrayBuffer, config: WatermarkConfig): Promise<Blob> {
  const doc = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
  const helvBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pageCount = doc.getPageCount();
  const from = config.pageRange?.from ?? 1;
  const to = config.pageRange?.to ?? pageCount;
  const fontSize = config.fontSize ?? 64;
  const color = config.color ? rgb(config.color.r, config.color.g, config.color.b) : rgb(0.7, 0.7, 0.7);
  const opacity = config.opacity ?? 0.25;
  const rotation = config.rotation ?? -30;

  for (let i = from - 1; i < to; i++) {
    const page = doc.getPage(i);
    const { width, height } = page.getSize();
    const textWidth = helvBold.widthOfTextAtSize(config.text, fontSize);
    const x = (width - textWidth) / 2;
    const y = height / 2;
    page.drawText(config.text, {
      x,
      y,
      size: fontSize,
      font: helvBold,
      color,
      opacity,
      rotate: degrees(rotation),
    });
  }
  const bytes = await doc.save({ useObjectStreams: true });
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
}

export interface BatesConfig {
  prefix?: string;
  suffix?: string;
  startAt?: number;
  digits?: number;
  position?: Position;
  fontSize?: number;
}

export async function applyBatesNumbering(srcBytes: Uint8Array | ArrayBuffer, config: BatesConfig): Promise<Blob> {
  const template = `${config.prefix ?? ''}<<Bates ${config.digits ?? 6}>>${config.suffix ?? ''}`;
  return applyHeaderFooter(srcBytes, {
    template,
    position: config.position ?? 'bottom-right',
    fontSize: config.fontSize ?? 10,
    initialBates: config.startAt ?? 1,
  });
}
