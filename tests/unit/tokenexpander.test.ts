import { describe, it, expect } from 'vitest';
import { expandTokens } from '@/pillars/8-production/pagination/TokenExpander';

describe('TokenExpander', () => {
  it('replaces Page# and N', () => {
    const out = expandTokens('Page <<Page#>> of <<N>>', { pageNumber: 3, pageCount: 12 });
    expect(out).toBe('Page 3 of 12');
  });

  it('formats Bates with default width 6', () => {
    expect(expandTokens('<<Bates#>>', { pageNumber: 1, pageCount: 1, bates: 42 })).toBe('000042');
  });

  it('formats Bates with explicit width', () => {
    expect(expandTokens('<<Bates 3>>', { pageNumber: 1, pageCount: 1, bates: 5 })).toBe('005');
  });

  it('formats Date with mask', () => {
    const out = expandTokens('<<Date: YYYY-MM-DD>>', { pageNumber: 1, pageCount: 1 });
    expect(out).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
