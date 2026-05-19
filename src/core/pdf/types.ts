export interface PageSize {
  width: number;
  height: number;
  rotation: 0 | 90 | 180 | 270;
}

export interface OutlineNode {
  title: string;
  pageIndex: number | null;
  children: OutlineNode[];
}

export interface AttachmentEntry {
  name: string;
  mime?: string;
  size: number;
  data: Uint8Array;
}

export interface LayerInfo {
  id: string;
  name: string;
  visible: boolean;
}

export interface DocumentSummary {
  pageCount: number;
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string;
  creator?: string;
  producer?: string;
  creationDate?: string;
  modificationDate?: string;
  encrypted: boolean;
  hasAcroForm: boolean;
  hasXFA: boolean;
  pdfVersion?: string;
}
