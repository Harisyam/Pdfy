export interface TokenContext {
  pageNumber: number; // 1-based
  pageCount: number;
  bates?: number;
  filename?: string;
}

const PAD = (n: number, w: number) => String(n).padStart(w, '0');

export function expandTokens(template: string, ctx: TokenContext): string {
  return template
    .replace(/<<\s*Page#\s*>>/gi, String(ctx.pageNumber))
    .replace(/<<\s*Page(?:\s*Count)?\s*>>/gi, String(ctx.pageCount))
    .replace(/<<\s*N\s*>>/gi, String(ctx.pageCount))
    .replace(/<<\s*Bates#?\s*(\d*)\s*>>/gi, (_, w: string) => (ctx.bates !== undefined ? PAD(ctx.bates, parseInt(w || '6', 10)) : ''))
    .replace(/<<\s*Date(?::\s*([^>]+))?\s*>>/gi, (_, fmt: string | undefined) => formatDate(new Date(), fmt))
    .replace(/<<\s*Filename\s*>>/gi, ctx.filename ?? '');
}

function formatDate(d: Date, fmt?: string): string {
  if (!fmt) return d.toLocaleDateString();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return fmt
    .replace(/YYYY/g, String(yyyy))
    .replace(/yyyy/g, String(yyyy))
    .replace(/MM/g, mm)
    .replace(/DD/g, dd)
    .replace(/dd/g, dd);
}
