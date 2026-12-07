export const MAX_QUERY = 100;
const MAX_TERMS = 5;
const SNIPPET = 180;

export interface Segment { text: string; hit: boolean }

export function cleanQuery(query: string | null | undefined): string {
  const q = (query ?? '').replace(/[\s ]+/g, ' ').trim();
  return q.length > MAX_QUERY ? q.slice(0, MAX_QUERY).trim() : q;
}

/** Lower-case words of the query, longest first. Single characters are ignored. */
export function terms(query: string | null | undefined): string[] {
  const out: string[] = [];
  for (const t of cleanQuery(query).toLowerCase().split(' ')) if (t.length >= 2 && !out.includes(t)) out.push(t);
  return out.sort((a, b) => b.length - a.length).slice(0, MAX_TERMS);
}

const find = (text: string | null | undefined, term: string, from = 0) => (text ?? '').toLowerCase().indexOf(term, from);

/** 0 when some term is missing everywhere; otherwise higher for better title matches. */
export function score(query: string, ts: string[], title: string, body: string): number {
  if (!ts.length) return 0;
  let inTitle = 0;
  for (const t of ts) {
    if (find(title, t) >= 0) inTitle++;
    else if (find(body, t) < 0) return 0;
  }
  if (title.toLowerCase() === cleanQuery(query).toLowerCase()) return 1000;
  return inTitle === ts.length ? 500 : 1 + inTitle * 10;
}

/** A short extract around the first match, split so the page can highlight the hits. */
export function snippet(text: string | null | undefined, ts: string[]): Segment[] {
  const s = (text ?? '').replace(/[\s ]+/g, ' ').trim();
  let first = -1;
  for (const t of ts) {
    const at = find(s, t);
    if (at >= 0 && (first < 0 || at < first)) first = at;
  }
  const start = Math.max(0, first - 60);
  const end = Math.min(s.length, start + SNIPPET);
  const part = (start > 0 ? '…' : '') + s.slice(start, end) + (end < s.length ? '…' : '');
  const out: Segment[] = [];
  let done = 0;
  while (done < part.length) {
    let at = -1;
    let length = 0;
    for (const t of ts) {
      const i = find(part, t, done);
      if (i >= 0 && (at < 0 || i < at || (i === at && t.length > length))) { at = i; length = t.length; }
    }
    if (at < 0) break;
    if (at > done) out.push({ text: part.slice(done, at), hit: false });
    out.push({ text: part.slice(at, at + length), hit: true });
    done = at + length;
  }
  if (done < part.length) out.push({ text: part.slice(done), hit: false });
  return out;
}

/** Text of an HTML fragment, for searching and extracts. */
export function plain(html: string | null | undefined): string {
  return (html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

/** Makes a word safe inside LIKE ... ESCAPE '\'. */
export const likePattern = (term: string) => `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
