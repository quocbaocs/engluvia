import type { Env } from './env';
import { kindBySlug, KINDS } from './resources';
import { likePattern, plain, score, snippet, terms, type Segment } from './search';

export interface Hit { group: string; label: string; title: string; url: string; snippet: Segment[]; score: number }

/** Pages that are not stored in the database. */
const FIXED = [
  { title: 'Vocabulary Trainer', url: '/tools/vocabulary', note: 'Practise words with flashcards and questions.' },
  { title: 'Grammar Checker', url: '/tools/grammar-checker', note: 'Check your English sentences for grammar and spelling mistakes.' },
  { title: 'Sentence Builder', url: '/tools/sentence-builder', note: 'Put the words in the right order to build a sentence.' },
  { title: 'Pronunciation Practice', url: '/tools/pronunciation', note: 'Listen, repeat and record to practise pronunciation.' },
  { title: 'English Quiz', url: '/quiz', note: 'Multiple choice questions from A1 to C2.' },
  { title: 'English Level Test', url: '/practice/level-test', note: 'Estimate your level from A1 to C2.' },
  { title: 'Daily Exercises', url: '/practice/daily', note: 'A new set of questions and words every day.' },
  { title: 'IELTS Practice', url: '/practice/ielts', note: 'Original IELTS practice questions and mock tests.' },
  { title: 'TOEFL Practice', url: '/practice/toefl', note: 'Original TOEFL practice questions and mock tests.' },
  { title: 'Word Review', url: '/review', note: 'Spaced repetition review of English words.' },
  { title: 'English Games', url: '/games', note: 'Word Rain, Crossword, True or False, Grammar Detective and more.' },
];

const CANDIDATES = 200;

/**
 * Searches published content only. Quiz questions, dictation sentences and mock test sections are
 * left out on purpose, because they would give answers away.
 */
export async function searchSite(env: Env, query: string): Promise<Hit[]> {
  const ts = terms(query);
  if (!ts.length) return [];
  const like = likePattern(ts[0]);
  const hits: Hit[] = [];
  const add = (group: string, label: string, title: string, url: string, body: string) => {
    const s = score(query, ts, title, body);
    if (s > 0) hits.push({ group, label, title, url, snippet: snippet(body, ts), score: s });
  };
  const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' ');

  const [posts, words, resources, dialogues, tests] = await env.DB.batch<Record<string, any>>([
    env.DB.prepare(`SELECT slug, title, type, summary, body_html FROM posts WHERE status = 'PUBLISHED'
      AND (title LIKE ?1 ESCAPE '\\' OR summary LIKE ?1 ESCAPE '\\' OR body_html LIKE ?1 ESCAPE '\\') ORDER BY id LIMIT ?2`).bind(like, CANDIDATES),
    env.DB.prepare(`SELECT id, term, meaning, example, topic, level FROM words
      WHERE term LIKE ?1 ESCAPE '\\' OR meaning LIKE ?1 ESCAPE '\\' OR example LIKE ?1 ESCAPE '\\' OR topic LIKE ?1 ESCAPE '\\' ORDER BY id LIMIT ?2`).bind(like, CANDIDATES),
    env.DB.prepare(`SELECT id, kind, title, description, content_html FROM resources
      WHERE title LIKE ?1 ESCAPE '\\' OR description LIKE ?1 ESCAPE '\\' OR content_html LIKE ?1 ESCAPE '\\' ORDER BY id LIMIT ?2`).bind(like, CANDIDATES),
    env.DB.prepare(`SELECT id, title, content, level FROM dialogues
      WHERE title LIKE ?1 ESCAPE '\\' OR content LIKE ?1 ESCAPE '\\' ORDER BY id LIMIT ?2`).bind(like, CANDIDATES),
    env.DB.prepare(`SELECT id, exam, title, description FROM mock_tests WHERE published = 1
      AND (title LIKE ?1 ESCAPE '\\' OR description LIKE ?1 ESCAPE '\\') ORDER BY id LIMIT ?2`).bind(like, CANDIDATES),
  ]);

  for (const p of posts.results) {
    add('posts', p.type === 'PAGE' ? 'Page' : 'Lesson', p.title, p.type === 'PAGE' ? `/page/${p.slug}` : `/post/${p.slug}`, join(p.summary, plain(p.body_html)));
  }
  for (const w of words.results) {
    add('words', join('Word', w.level), w.term, `/vocabulary?q=${encodeURIComponent(w.term)}#w${w.id}`, join(w.meaning, w.example, w.topic));
  }
  for (const r of resources.results) {
    const kind = KINDS.find((k) => k.kind === r.kind);
    if (kind && kindBySlug(kind.slug)) add('resources', kind.label, r.title, `/resources/${kind.slug}#r${r.id}`, join(r.description, plain(r.content_html)));
  }
  for (const d of dialogues.results) add('dialogues', join('Dialogue', d.level), d.title, `/dialogues/${d.id}`, d.content);
  for (const t of tests.results) add('tests', `${t.exam} mock test`, t.title, `/mock/${t.id}`, t.description ?? '');
  for (const f of FIXED) add('tools', 'Page', f.title, f.url, f.note);

  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'en', { sensitivity: 'base' })).slice(0, 60);
}
