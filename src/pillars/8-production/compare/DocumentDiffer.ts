import { PdfDocument } from '@/core/pdf/PdfDocument';

export interface PageDiff {
  pageIndex: number;
  same: boolean;
  textDiffRatio: number; // 0..1
  addedTokens: string[];
  removedTokens: string[];
}

export async function diffDocuments(a: PdfDocument, b: PdfDocument): Promise<PageDiff[]> {
  const out: PageDiff[] = [];
  const n = Math.max(a.pageCount, b.pageCount);
  for (let i = 0; i < n; i++) {
    if (i >= a.pageCount || i >= b.pageCount) {
      out.push({ pageIndex: i, same: false, textDiffRatio: 1, addedTokens: [], removedTokens: [] });
      continue;
    }
    const [pa, pb] = [await a.getPage(i), await b.getPage(i)];
    const [ca, cb] = [await pa.getTextContent(), await pb.getTextContent()];
    const ta = tokenize(ca.items.map((it: any) => it.str).join(' '));
    const tb = tokenize(cb.items.map((it: any) => it.str).join(' '));
    const { added, removed, ratio } = lcsDiff(ta, tb);
    out.push({
      pageIndex: i,
      same: added.length === 0 && removed.length === 0,
      textDiffRatio: ratio,
      addedTokens: added.slice(0, 50),
      removedTokens: removed.slice(0, 50),
    });
  }
  return out;
}

function tokenize(s: string): string[] {
  return s.split(/\s+/).filter(Boolean);
}

function lcsDiff(a: string[], b: string[]): { added: string[]; removed: string[]; ratio: number } {
  const n = a.length;
  const m = b.length;
  if (!n && !m) return { added: [], removed: [], ratio: 0 };
  // Compute LCS length only (memory savings for large)
  const prev = new Uint32Array(m + 1);
  const cur = new Uint32Array(m + 1);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (a[i - 1] === b[j - 1]) cur[j] = (prev[j - 1] ?? 0) + 1;
      else cur[j] = Math.max(prev[j] ?? 0, cur[j - 1] ?? 0);
    }
    prev.set(cur);
  }
  const lcs = prev[m] ?? 0;
  // Backtrack a sample of added/removed (heuristic): walk arrays naively
  const added: string[] = [];
  const removed: string[] = [];
  const A = new Set(a);
  const B = new Set(b);
  for (const t of a) if (!B.has(t)) removed.push(t);
  for (const t of b) if (!A.has(t)) added.push(t);
  const ratio = Math.max(0, 1 - lcs / Math.max(n, m));
  return { added, removed, ratio };
}
