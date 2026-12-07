import { defineMiddleware } from 'astro:middleware';
import { cookieName, findSession, sameOrigin } from './lib/auth';
import type { Env } from './lib/env';
import { trackVisit } from './lib/visitors';

const OPEN = new Set(['/admin/login', '/admin/setup', '/api/admin/login', '/api/admin/setup']);
const PENDING_OK = new Set(['/admin/code', '/api/admin/code', '/api/admin/logout']);

const BASE_CSP =
  "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; media-src 'self' blob: https:; " +
  "frame-src https://www.youtube-nocookie.com https://player.vimeo.com https://docs.google.com/forms/; " +
  "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

function secured(response: Response, admin: boolean): Response {
  let out = response;
  try {
    out.headers.set('X-Content-Type-Options', 'nosniff'); // fails on a response with read-only headers
  } catch {
    out = new Response(response.body, response);
  }
  // The admin screens use React islands, which start with a small inline script.
  out.headers.set('Content-Security-Policy', BASE_CSP + (admin ? "; script-src 'self' 'unsafe-inline'" : "; script-src 'self'"));
  out.headers.set('X-Content-Type-Options', 'nosniff');
  out.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  out.headers.set('Permissions-Policy', 'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)');
  out.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  out.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  if (admin) out.headers.set('Cache-Control', 'no-store');
  return out;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { request, url, locals, cookies } = context;
  const path = url.pathname;
  const admin = path.startsWith('/admin') || path.startsWith('/api/admin');
  locals.admin = null;

  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && !sameOrigin(request, url)) {
    return secured(new Response('Forbidden', { status: 403 }), admin);
  }

  const sid = cookies.get(cookieName(url.protocol === 'https:'))?.value;
  if (!admin && sid && path.startsWith('/mock/')) {
    const session = await findSession(locals.runtime.env as Env, sid);
    locals.admin = session && !session.pending ? session : null;
  }
  if (admin) {
    const env = locals.runtime.env as Env;
    const session = await findSession(env, sid);
    locals.admin = session;
    const isApi = path.startsWith('/api/');
    if (!OPEN.has(path)) {
      if (!session) {
        return secured(isApi ? Response.json({ error: 'Sign in first' }, { status: 401 }) : Response.redirect(new URL('/admin/login', url), 303), true);
      }
      if (session.pending && !PENDING_OK.has(path)) {
        return secured(isApi ? Response.json({ error: 'Enter your code first' }, { status: 403 }) : Response.redirect(new URL('/admin/code', url), 303), true);
      }
    }
  }
  const response = await next();
  // Count people opening public pages (not files, admin or background requests). Never slows or breaks the page.
  if (!admin && request.method === 'GET' && response.status === 200 && (request.headers.get('accept') ?? '').includes('text/html')) {
    const work = trackVisit(locals.runtime.env as Env, request.headers.get('CF-Connecting-IP'), request.headers.get('User-Agent'), Math.floor(Date.now() / 1000)).catch(() => {});
    locals.runtime.ctx?.waitUntil(work);
  }
  return secured(response, admin);
});
