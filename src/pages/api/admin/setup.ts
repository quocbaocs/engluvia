import type { APIRoute } from 'astro';
import { audit, hashPassword, isBlocked, recordFailure, validPassword } from '../../../lib/auth';
import { envOf, ip, redirect } from '../../../lib/guard';
import { safeEqual } from '../../../lib/totp';

/** Creates the first admin. Works only while there is no admin, and only with the SETUP_TOKEN secret. */
export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const address = ip(context);
  const key = `setup:${address}`;
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM admins').first<{ n: number }>();
  if (!count || count.n > 0) return new Response('Not found', { status: 404 });
  if (await isBlocked(env, key, 5)) return redirect(context.url, '/admin/setup?e=locked');

  const form = await context.request.formData();
  const token = String(form.get('token') ?? '');
  const username = String(form.get('username') ?? '').trim();
  const password = String(form.get('password') ?? '');
  if (!env.SETUP_TOKEN || !safeEqual(token, env.SETUP_TOKEN)) {
    await recordFailure(env, key);
    return redirect(context.url, '/admin/setup?e=token');
  }
  if (!/^[A-Za-z0-9_.-]{3,60}$/.test(username) || !validPassword(password)) {
    return redirect(context.url, '/admin/setup?e=invalid');
  }
  await env.DB.prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)').bind(username, await hashPassword(password)).run();
  await audit(env, username, address, 'Admin created');
  return redirect(context.url, '/admin/login');
};
