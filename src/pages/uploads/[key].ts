import type { APIRoute } from 'astro';
import type { Env } from '../../lib/env';

/** Images and audio from R2. Audio players ask for byte ranges, so those are answered too. */
export const GET: APIRoute = async ({ params, locals, request }) => {
  const key = params.key ?? '';
  if (!/^[0-9a-f-]{36}\.(jpg|png|gif|webp|mp3|ogg|wav|pdf)$/.test(key)) return new Response('Not found', { status: 404 });
  const wantsRange = request.headers.has('range');
  const object = await (locals.runtime.env as Env).UPLOADS.get(key, wantsRange ? { range: request.headers } : undefined);
  if (!object) return new Response('Not found', { status: 404 });

  const headers = new Headers({
    'Content-Type': object.httpMetadata?.contentType ?? 'application/octet-stream',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
    ETag: object.httpEtag,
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
