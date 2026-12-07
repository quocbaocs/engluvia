export const KINDS = [
  { kind: 'WORKSHEET', slug: 'worksheet', label: 'PDF Worksheets' },
  { kind: 'GUIDE', slug: 'study-guide', label: 'Study Guides' },
  { kind: 'BOOK', slug: 'books', label: 'English Books' },
  { kind: 'VOCAB_LIST', slug: 'vocabulary-lists', label: 'Vocabulary Lists' },
  { kind: 'ROADMAP', slug: 'roadmaps', label: 'Learning Roadmaps' },
] as const;

export const kindBySlug = (slug: string | undefined) => KINDS.find((k) => k.slug === slug) ?? null;

export interface Resource { id: number; kind: string; title: string; description: string | null; content_md: string | null; content_html: string | null; file_url: string | null; level: string }

/** One CSV cell. Quotes are doubled, and a leading = + - @ is neutralised so Excel cannot run it as a formula. */
export function csvCell(value: string | null | undefined): string {
  let v = value ?? '';
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export const safeFileUrl = (u: string) => /^(\/uploads\/[\w.-]+|https:\/\/[^\s"'<>]+)$/.test(u);
