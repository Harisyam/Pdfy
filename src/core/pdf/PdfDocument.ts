import { ensurePdfjsWorker, pdfjs } from './pdfjsSetup';
import type { DocumentSummary, OutlineNode, PageSize, AttachmentEntry } from './types';

// Facade over PDF.js for read/render and pdf-lib for object-level write.
// MuPDF (when present) is routed for heavy deep ops via MupdfClient.
export class PdfDocument {
  private constructor(
    public readonly id: string,
    private readonly bytes: Uint8Array,
    private pdfjsDoc: pdfjs.PDFDocumentProxy,
    public readonly summary: DocumentSummary
  ) {}

  static async open(id: string, bytes: Uint8Array | ArrayBuffer, password?: string): Promise<PdfDocument> {
    ensurePdfjsWorker();
    const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const loadingTask = pdfjs.getDocument({
      data: data.slice(0), // pdf.js may transfer the underlying buffer
      password,
      isEvalSupported: false,
      useSystemFonts: true,
      disableFontFace: false,
      verbosity: 0,
    });
    const doc = await loadingTask.promise;
    const meta = await doc.getMetadata().catch(() => ({ info: undefined as any, metadata: undefined }));
    const info = (meta?.info ?? {}) as Record<string, any>;
    const summary: DocumentSummary = {
      pageCount: doc.numPages,
      title: info.Title,
      author: info.Author,
      subject: info.Subject,
      keywords: info.Keywords,
      creator: info.Creator,
      producer: info.Producer,
      creationDate: info.CreationDate,
      modificationDate: info.ModDate,
      encrypted: !!info.IsEncrypted,
      hasAcroForm: !!info.IsAcroFormPresent,
      hasXFA: !!info.IsXFAPresent,
      pdfVersion: info.PDFFormatVersion,
    };
    return new PdfDocument(id, data, doc, summary);
  }

  get pageCount() {
    return this.pdfjsDoc.numPages;
  }

  get rawBytes() {
    return this.bytes;
  }

  async pageSize(pageIndex: number): Promise<PageSize> {
    const page = await this.pdfjsDoc.getPage(pageIndex + 1);
    const v = page.getViewport({ scale: 1 });
    const rotation = (v.rotation % 360) as PageSize['rotation'];
    return { width: v.width, height: v.height, rotation };
  }

  async getPage(pageIndex: number) {
    return this.pdfjsDoc.getPage(pageIndex + 1);
  }

  async getOutline(): Promise<OutlineNode[]> {
    const raw = await this.pdfjsDoc.getOutline().catch(() => null);
    if (!raw) return [];
    const walk = async (nodes: any[]): Promise<OutlineNode[]> => {
      const out: OutlineNode[] = [];
      for (const n of nodes) {
        let pageIndex: number | null = null;
        try {
          if (typeof n.dest === 'string') {
            const dest = await this.pdfjsDoc.getDestination(n.dest);
            if (dest) {
              const ref = (dest[0] as any);
              pageIndex = await this.pdfjsDoc.getPageIndex(ref);
            }
          } else if (Array.isArray(n.dest) && n.dest[0]) {
            pageIndex = await this.pdfjsDoc.getPageIndex(n.dest[0]);
          }
        } catch {
          /* destination resolution can fail on malformed outlines */
        }
        out.push({
          title: n.title ?? '',
          pageIndex,
          children: n.items?.length ? await walk(n.items) : [],
        });
      }
      return out;
    };
    return walk(raw);
  }

  async getAttachments(): Promise<AttachmentEntry[]> {
    const att = await this.pdfjsDoc.getAttachments().catch(() => null);
    if (!att) return [];
    return Object.entries(att).map(([name, value]: [string, any]) => ({
      name,
      mime: undefined,
      size: value?.content?.length ?? 0,
      data: value?.content ?? new Uint8Array(),
    }));
  }

  async getOptionalContentConfig() {
    return this.pdfjsDoc.getOptionalContentConfig().catch(() => null);
  }

  destroy() {
    return this.pdfjsDoc.destroy();
  }
}
