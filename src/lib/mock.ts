import type { AstroCookies } from 'astro';
import type { Env } from './env';
import { safeEqual } from './totp';
import { isOpen, nowSeconds } from './exams';

export interface MockTest { id: number; exam: string; title: string; description: string | null; published: number }
export interface Section {
  id: number; test_id: number; skill: string; title: string; minutes: number; sort_order: number;
  instructions: string | null; passage_md: string | null; passage_html: string | null; audio_url: string | null;
}
export interface Item {
  id: number; section_id: number; sort_order: number; type: string; prompt: string; choices: string | null; answer: string | null;
  prep_seconds: number; speak_seconds: number; min_words: number; audio_url: string | null; image_url: string | null;
}
export interface Attempt {
  id: number; test_id: number; owner_token: string; section_index: number; section_started_at: number | null;
  started_at: number; finished_at: number | null; reviewed_at: number | null;
}
export interface Response_ { id: number; attempt_id: number; item_id: number; answer_text: string | null; recording: string | null; mark: string | null; feedback: string | null }

export const MAX_ANSWER = 12000;
/** Limits how much one visitor can store. */
export const MAX_ATTEMPTS = 50;
export const MAX_RECORDING = 10 * 1024 * 1024;

const COOKIE = 'mock_id';
const CODE = /^[A-Za-z0-9_-]{32,64}$/;

/** The visitor's random code from the cookie, or null. */
export function visitorOf(cookies: AstroCookies): string | null {
  const value = cookies.get(COOKIE)?.value;
  return value && CODE.test(value) ? value : null;
}

/** A new random code, kept in a cookie for two weeks. Only the code proves which attempts are yours. */
export function issueVisitor(cookies: AstroCookies, url: URL): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const code = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  cookies.set(COOKIE, code, { httpOnly: true, sameSite: 'lax', secure: url.protocol === 'https:', path: '/', maxAge: 1209600 });
  return code;
}

export const isOwner = (attempt: Attempt, visitor: string | null) => visitor !== null && safeEqual(visitor, attempt.owner_token);

/** The attempt only when it belongs to this visitor (or the caller is an admin). */
export async function ownAttempt(env: Env, idText: string | undefined, visitor: string | null, admin = false): Promise<Attempt | null> {
  const id = Number(idText);
  if (!Number.isInteger(id) || id <= 0) return null;
  const attempt = await env.DB.prepare('SELECT * FROM test_attempts WHERE id = ?').bind(id).first<Attempt>();
  return attempt && (admin || isOwner(attempt, visitor)) ? attempt : null;
}

export async function publishedTest(env: Env, idText: string | undefined): Promise<MockTest | null> {
  const id = Number(idText);
  if (!Number.isInteger(id) || id <= 0) return null;
  return env.DB.prepare('SELECT * FROM mock_tests WHERE id = ? AND published = 1').bind(id).first<MockTest>();
}

export async function sectionsOf(env: Env, testId: number): Promise<Section[]> {
  return (await env.DB.prepare('SELECT * FROM test_sections WHERE test_id = ? ORDER BY sort_order, id').bind(testId).all<Section>()).results;
}

export async function itemsOf(env: Env, sectionId: number): Promise<Item[]> {
  return (await env.DB.prepare('SELECT * FROM test_items WHERE section_id = ? ORDER BY sort_order, id').bind(sectionId).all<Item>()).results;
}

export async function responsesByItem(env: Env, attemptId: number): Promise<Map<number, Response_>> {
  const rows = (await env.DB.prepare('SELECT * FROM test_responses WHERE attempt_id = ?').bind(attemptId).all<Response_>()).results;
  return new Map(rows.map((r) => [r.item_id, r]));
}

/** The section the attempt is in, when its clock is still running (with the grace period). */
export async function openSection(env: Env, attempt: Attempt, index: number): Promise<Section | null> {
  if (attempt.finished_at !== null || attempt.section_index !== index || index < 0) return null;
  const all = await sectionsOf(env, attempt.test_id);
  const section = all[index];
  return section && isOpen(attempt.section_started_at, section.minutes, nowSeconds()) ? section : null;
}

/** Typed and chosen answers (fields i<itemId>); recordings are stored by their own upload. */
export async function storeAnswers(env: Env, attempt: Attempt, section: Section, get: (name: string) => string | null) {
  const statements = [];
  for (const item of await itemsOf(env, section.id)) {
    const value = get(`i${item.id}`);
    if (value === null || item.type === 'SPEAK') continue;
    statements.push(
      env.DB.prepare(
        `INSERT INTO test_responses (attempt_id, item_id, answer_text) VALUES (?, ?, ?)
         ON CONFLICT(attempt_id, item_id) DO UPDATE SET answer_text = excluded.answer_text`,
      ).bind(attempt.id, item.id, value.slice(0, MAX_ANSWER)),
    );
  }
  if (statements.length) await env.DB.batch(statements);
}

/** Moves to the next section (or finishes). Only the first of several identical requests has any effect. */
export async function advance(env: Env, attempt: Attempt, sectionCount: number) {
  await env.DB.prepare(
    `UPDATE test_attempts SET section_index = section_index + 1, section_started_at = NULL,
            finished_at = CASE WHEN section_index + 1 >= ? THEN ? ELSE NULL END
      WHERE id = ? AND section_index = ? AND finished_at IS NULL`,
  ).bind(sectionCount, nowSeconds(), attempt.id, attempt.section_index).run();
}

/** Removes an attempt with its answers and recordings. */
export async function deleteAttempt(env: Env, attemptId: number) {
  const rows = (await env.DB.prepare('SELECT recording FROM test_responses WHERE attempt_id = ? AND recording IS NOT NULL').bind(attemptId).all<{ recording: string }>()).results;
  if (rows.length) await env.UPLOADS.delete(rows.map((r) => `private/${r.recording}`));
  await env.DB.prepare('DELETE FROM test_responses WHERE attempt_id = ?').bind(attemptId).run();
  await env.DB.prepare('DELETE FROM test_attempts WHERE id = ?').bind(attemptId).run();
}

export const when = (seconds: number | null) => (seconds === null ? '' : new Date(seconds * 1000).toISOString().slice(0, 16).replace('T', ' '));
