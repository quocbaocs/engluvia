import type { APIRoute } from 'astro';
import type { Env } from '../../../lib/env';
import { isOwner, visitorOf, type Attempt, type Response_ } from '../../../lib/mock';

/** Recordings are private: only their owner and admins may listen. */
export const GET: APIRoute = async ({ params, locals, cookies, request }) => {
  const env = locals.runtime.env as Env;
  const id = Number(params.id);
  const notFound = new Response('Not found', { status: 404 });
  if (!Number.isInteger(id) || id <= 0) return notFound;
  const response = await env.DB.prepare('SELECT * FROM test_responses WHERE id = ?').bind(id).first<Response_>();
  if (!response?.recording || !/^[0-9a-f-]{36}\.(webm|ogg|m4a)$/.test(response.recording)) return notFound;
  const attempt = await env.DB.prepare('SELECT * FROM test_attempts WHERE id = ?').bind(response.attempt_id).first<Attempt>();
  if (!attempt || (!locals.admin && !isOwner(attempt, visitorOf(cookies)))) return notFound;

  const wantsRange = request.headers.has('range');
  const object = await env.UPLOADS.get(`private/${response.recording}`, wantsRange ? { range: request.headers } : undefined);
  if (!object) return notFound;
  const headers = new Headers({
    'Content-Type': object.httpMetadata?.contentType ?? 'audio/webm',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
  });
  const body = (object as { body?: ReadableStream }).body ?? null;
  const range = object.range as { offset?: number; length?: number; suffix?: number } | undefined;
  if (wantsRange && range) {
    const offset = range.suffix !== undefined ? Math.max(0, object.size - range.suffix) : (range.offset ?? 0);
    const length = range.suffix !== undefined ? Math.min(range.suffix, object.size) : (range.length ?? object.size - offset);
    headers.set('Content-Range', `bytes ${offset}-${offset + length - 1}/${object.size}`);
    headers.set('Content-Length', String(length));
    return new Response(body, { status: 206, headers });
  }
  headers.set('Content-Length', String(object.size));
  return new Response(body, { headers });
};
