import { describe, expect, it } from 'vitest';
import { csvCell, kindBySlug, safeFileUrl } from '../src/lib/resources';
import { isPdf } from '../src/lib/image';

describe('resources', () => {
  it('finds kinds by slug', () => {
    expect(kindBySlug('books')?.kind).toBe('BOOK');
    expect(kindBySlug('nope')).toBeNull();
  });
  it('escapes CSV cells and blocks formulas', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell(null)).toBe('');
  });
  it('accepts only safe links and real PDFs', () => {
    expect(safeFileUrl('/uploads/a-b.pdf')).toBe(true);
    expect(safeFileUrl('https://example.com/x.pdf')).toBe(true);
    expect(safeFileUrl('javascript:alert(1)')).toBe(false);
    expect(safeFileUrl('//evil.com')).toBe(false);
    expect(isPdf(new TextEncoder().encode('%PDF-1.7 abc'))).toBe(true);
    expect(isPdf(new TextEncoder().encode('MZ......abc'))).toBe(false);
  });
});
