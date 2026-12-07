import type { Env } from './env';

const PER_ADDRESS = 30; // different browsers counted per address per day
const PER_DAY = 50_000;
const REFRESH = 60; // seconds between writes for the same visitor
const ONLINE = 5 * 60;
const BOT = /bot|crawl|spider|slurp|preview|monitor|headless|lighthouse|curl|wget|python|java\/|http-client|facebookexternalhit/i;

export const isBot = (ua: string | null | undefined) => !ua || !ua.trim() || BOT.test(ua);

/** The calendar day in Vietnam (UTC+7), as YYYY-MM-DD. */
export const dayOf = (seconds: number) => new Date((seconds + 7 * 3600) * 1000).toISOString().slice(0, 10);

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

let saltDay = '';
let saltValue = '';
async function saltFor(env: Env, day: string): Promise<string> {
  if (saltDay === day) return saltValue;
  const fresh = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
  await env.DB.prepare('INSERT OR IGNORE INTO site_salt (day, salt) VALUES (?, ?)').bind(day, fresh).run();
  const row = await env.DB.prepare('SELECT salt FROM site_salt WHERE day = ?').bind(day).first<{ salt: string }>();
  saltDay = day;
  saltValue = row?.salt ?? fresh;
  return saltValue;
}

const lastWrite = new Map<string, number>();

/** Notes a page view. Failures must never reach the visitor, so callers ignore errors. */
export async function trackVisit(env: Env, address: string | null, userAgent: string | null, now: number): Promise<void> {
  if (!address || isBot(userAgent)) return;
  const day = dayOf(now);
  const salt = await saltFor(env, day);
  const hash = await sha256Hex(`${salt}\n${address}\n${userAgent}`);
  const key = `${day}${hash}`;
  if ((lastWrite.get(key) ?? 0) > now - REFRESH) return;
  if (lastWrite.size > 5000) lastWrite.clear();
  lastWrite.set(key, now);

  const refreshed = await env.DB.prepare('UPDATE visitors SET seen_at = ? WHERE day = ? AND hash = ? AND seen_at < ?')
    .bind(now, day, hash, now - REFRESH).run();
  if (refreshed.meta.changes > 0) return;

  const addr = await sha256Hex(`${salt}\n${address}`);
  const added = await env.DB.prepare(
    `INSERT INTO visitors (day, hash, addr, seen_at)
     SELECT ?1, ?2, ?3, ?4
      WHERE NOT EXISTS (SELECT 1 FROM visitors WHERE day = ?1 AND hash = ?2)
        AND (SELECT COUNT(*) FROM visitors WHERE day = ?1 AND addr = ?3) < ?5
        AND (SELECT COUNT(*) FROM visitors WHERE day = ?1) < ?6`,
  ).bind(day, hash, addr, now, PER_ADDRESS, PER_DAY).run();
  if (added.meta.changes === 0) return;
  await env.DB.prepare('INSERT INTO daily_visits (day, visitors) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET visitors = visitors + 1').bind(day).run();
  // Old hashes are not needed; tidy up now and then.
  if (Math.random() < 0.02) {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM visitors WHERE day < ?').bind(day),
      env.DB.prepare('DELETE FROM site_salt WHERE day < ?').bind(day),
    ]);
  }
}

export interface Counts { online: number; total: number }
let cached: { at: number; counts: Counts } | null = null;

/** Footer numbers, remembered for 30 seconds in each worker to spare the database. */
export async function counts(env: Env, now: number): Promise<Counts | null> {
  if (cached && now - cached.at < 30) return cached.counts;
  try {
    const [online, total] = await env.DB.batch<{ n: number }>([
      env.DB.prepare('SELECT COUNT(*) AS n FROM visitors WHERE day = ? AND seen_at >= ?').bind(dayOf(now), now - ONLINE),
      env.DB.prepare('SELECT COALESCE(SUM(visitors), 0) AS n FROM daily_visits'),
    ]);
    cached = { at: now, counts: { online: online.results[0]?.n ?? 0, total: total.results[0]?.n ?? 0 } };
    return cached.counts;
  } catch {
    return null;
  }
}
