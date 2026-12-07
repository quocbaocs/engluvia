import type { Env } from './env';

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export const STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;

export const SECTIONS = [
  { slug: 'grammar', type: 'GRAMMAR', title: 'Grammar' },
  { slug: 'vocabulary', type: 'VOCABULARY', title: 'Vocabulary lessons' },
  { slug: 'pronunciation', type: 'PRONUNCIATION', title: 'Pronunciation' },
  { slug: 'listening', type: 'LISTENING', title: 'Listening' },
  { slug: 'speaking', type: 'SPEAKING', title: 'Speaking' },
] as const;
export const POST_TYPES = [...SECTIONS.map((s) => s.type), 'PAGE'] as const;

export interface Post {
  id: number; slug: string; title: string; type: string; level: string | null; summary: string | null;
  body_md: string; body_html: string; image: string | null; status: string; created_at: string; updated_at: string;
}
export interface Word {
  id: number; term: string; phonetic: string | null; pos: string | null; meaning: string;
  example: string | null; level: string | null; topic: string | null;
}
export interface MenuItem { id: number; label: string; url: string; position: number }

export async function menu(env: Env): Promise<MenuItem[]> {
  const { results } = await env.DB.prepare('SELECT * FROM menu_items ORDER BY position, id').all<MenuItem>();
  return results;
}

export async function publishedPosts(env: Env, type: string, level?: string | null): Promise<Post[]> {
  const { results } = await env.DB.prepare(
    `SELECT id, slug, title, type, level, summary, image, status, created_at, updated_at, '' AS body_md, '' AS body_html
       FROM posts WHERE type = ? AND status = 'PUBLISHED' AND (? IS NULL OR level = ?)
      ORDER BY level, title`,
  ).bind(type, level ?? null, level ?? null).all<Post>();
  return results;
}

export async function latestPosts(env: Env, limit = 6): Promise<Post[]> {
  const { results } = await env.DB.prepare(
    `SELECT id, slug, title, type, level, summary, image, status, created_at, updated_at, '' AS body_md, '' AS body_html
       FROM posts WHERE type <> 'PAGE' AND status = 'PUBLISHED' ORDER BY updated_at DESC LIMIT ?`,
  ).bind(limit).all<Post>();
  return results;
}

export async function publishedPost(env: Env, slug: string): Promise<Post | null> {
  return env.DB.prepare(`SELECT * FROM posts WHERE slug = ? AND status = 'PUBLISHED'`).bind(slug).first<Post>();
}

export async function words(env: Env, level: string | null, q: string | null): Promise<Word[]> {
  const like = q ? `%${q.replace(/[%_\\]/g, (c) => '\\' + c)}%` : null;
  const { results } = await env.DB.prepare(
    `SELECT * FROM words WHERE (? IS NULL OR level = ?) AND (? IS NULL OR term LIKE ? ESCAPE '\\' OR meaning LIKE ? ESCAPE '\\')
      ORDER BY term COLLATE NOCASE LIMIT 300`,
  ).bind(level, level, like, like, like).all<Word>();
  return results;
}

export interface Sentence { id: number; text: string; level: string }

export async function randomWords(env: Env, level: string | null, limit: number): Promise<Word[]> {
  const { results } = await env.DB.prepare('SELECT * FROM words WHERE (? IS NULL OR level = ?) ORDER BY RANDOM() LIMIT ?')
    .bind(level, level, limit).all<Word>();
  return results;
}

export async function randomSentences(env: Env, level: string, limit: number): Promise<Sentence[]> {
  const { results } = await env.DB.prepare('SELECT * FROM sentences WHERE level = ? ORDER BY RANDOM() LIMIT ?')
    .bind(level, limit).all<Sentence>();
  return results;
}

export interface Dialogue { id: number; title: string; content: string; vocabulary: string | null; audio_url: string | null; level: string }

export const asLevel = (v: string | null | undefined): string | null =>
  v && (LEVELS as readonly string[]).includes(v) ? v : null;

export const typeLabel = (type: string) => SECTIONS.find((s) => s.type === type)?.title ?? 'Page';
export const sectionSlug = (type: string) => SECTIONS.find((s) => s.type === type)?.slug ?? '';
