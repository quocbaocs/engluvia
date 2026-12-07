import type { Env } from './env';
import { safeEqual } from './totp';

export interface Session {
  tokenHash: string;
  adminId: number;
  username: string;
  pending: boolean;
  setupSecret: string | null;
}

const ITERATIONS = 100_000; // the most Cloudflare Workers allow for PBKDF2
const SESSION_SECONDS = 8 * 3600;
const PENDING_SECONDS = 10 * 60;
const LOGIN_WINDOW = 15 * 60;

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const unb64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITERATIONS}$${b64(salt)}$${b64(await derive(password, salt, ITERATIONS))}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterations, salt, hash] = stored.split('$');
  if (scheme !== 'pbkdf2' || !iterations || !salt || !hash) return false;
  const actual = b64(await derive(password, unb64(salt), Number(iterations)));
  return safeEqual(actual, hash);
}

/** A stored hash to compare against when the user does not exist, so timing does not reveal names. */
export const DUMMY_HASH = 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

export function validPassword(p: string): boolean {
  return p.length >= 10 && new TextEncoder().encode(p).length <= 200;
}

export async function sha256(text: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}

export const cookieName = (secure: boolean) => (secure ? '__Host-engluvia_sid' : 'engluvia_sid');
export const now = () => Math.floor(Date.now() / 1000);

/** Creates a session and returns the cookie value (only its hash is stored). */
export async function createSession(env: Env, adminId: number, pending: boolean): Promise<{ token: string; maxAge: number }> {
  const token = b64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const maxAge = pending ? PENDING_SECONDS : SESSION_SECONDS;
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now()).run();
  await env.DB.prepare(
    'INSERT INTO sessions (token_hash, admin_id, pending_2fa, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(await sha256(token), adminId, pending ? 1 : 0, now(), now() + maxAge)
    .run();
  return { token, maxAge };
}

export async function findSession(env: Env, token: string | undefined): Promise<Session | null> {
  if (!token || token.length < 20 || token.length > 100) return null;
  const tokenHash = await sha256(token);
  const row = await env.DB.prepare(
    `SELECT s.admin_id, s.pending_2fa, s.setup_secret, a.username
       FROM sessions s JOIN admins a ON a.id = s.admin_id
      WHERE s.token_hash = ? AND s.expires_at > ?`,
  )
    .bind(tokenHash, now())
    .first<{ admin_id: number; pending_2fa: number; setup_secret: string | null; username: string }>();
  if (!row) return null;
  return { tokenHash, adminId: row.admin_id, username: row.username, pending: row.pending_2fa === 1, setupSecret: row.setup_secret };
}

export async function destroySession(env: Env, tokenHash: string) {
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
}

// ----- Limits on guessing (counted in D1, so they survive between requests and servers)

export async function isBlocked(env: Env, key: string, max: number): Promise<boolean> {
  const row = await env.DB.prepare('SELECT count, started FROM attempts WHERE key = ?').bind(key).first<{ count: number; started: number }>();
  return !!row && row.started + LOGIN_WINDOW > now() && row.count >= max;
}

export async function recordFailure(env: Env, key: string) {
  const t = now();
  await env.DB.prepare(
    `INSERT INTO attempts (key, count, started) VALUES (?, 1, ?)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN started + ? > ? THEN count + 1 ELSE 1 END,
       started = CASE WHEN started + ? > ? THEN started ELSE ? END`,
  )
    .bind(key, t, LOGIN_WINDOW, t, LOGIN_WINDOW, t, t)
    .run();
}

export async function clearFailures(env: Env, key: string) {
  await env.DB.prepare('DELETE FROM attempts WHERE key = ?').bind(key).run();
}

export async function audit(env: Env, admin: string | null, ip: string, action: string) {
  await env.DB.prepare('INSERT INTO audit (admin, ip, action) VALUES (?, ?, ?)').bind(admin, ip, action).run();
}

export const clientIp = (request: Request) => request.headers.get('CF-Connecting-IP') ?? 'unknown';

/** Mutating requests must come from this site (the Origin header cannot be forged by other sites). */
export function sameOrigin(request: Request, url: URL): boolean {
  const origin = request.headers.get('Origin');
  return origin !== null && origin === url.origin;
}
