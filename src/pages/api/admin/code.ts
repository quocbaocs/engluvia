import type { APIRoute } from 'astro';
import { audit, clearFailures, destroySession, isBlocked, now, recordFailure } from '../../../lib/auth';
import { envOf, ip, redirect, startSession } from '../../../lib/guard';
import { verify } from '../../../lib/totp';

export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const session = context.locals.admin;
  if (!session || !session.pending) return redirect(context.url, '/admin');
  const key = `totp:${session.adminId}`;
  if (await isBlocked(env, key, 5)) return redirect(context.url, '/admin/code?e=locked');

  const typed = String((await context.request.formData()).get('code') ?? '');
  const admin = await env.DB.prepare('SELECT totp_secret, totp_last_step FROM admins WHERE id = ?')
    .bind(session.adminId)
    .first<{ totp_secret: string | null; totp_last_step: number }>();
  const step = await verify(admin?.totp_secret ?? null, typed, now(), admin?.totp_last_step ?? -1);
  if (step < 0) {
    await recordFailure(env, key);
    await audit(env, session.username, ip(context), 'Wrong code');
    return redirect(context.url, '/admin/code?e=bad');
  }
  await env.DB.prepare('UPDATE admins SET totp_last_step = ? WHERE id = ?').bind(step, session.adminId).run();
  await clearFailures(env, key);
  await destroySession(env, session.tokenHash);
  await startSession(context, session.adminId, false);
  await audit(env, session.username, ip(context), 'Signed in');
  return redirect(context.url, '/admin');
};
