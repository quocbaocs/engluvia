import type { APIRoute } from 'astro';
import { audit, clearFailures, isBlocked, now, recordFailure, verifyPassword } from '../../../lib/auth';
import { envOf, ip, redirect } from '../../../lib/guard';
import { newSecret, verify } from '../../../lib/totp';

/** Two-step sign-in: action = start | confirm | disable. */
export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const session = context.locals.admin!;
  const form = await context.request.formData();
  const action = String(form.get('action') ?? '');
  const key = `totp:${session.adminId}`;
  const admin = await env.DB.prepare('SELECT password_hash, totp_secret, totp_enabled, totp_last_step FROM admins WHERE id = ?')
    .bind(session.adminId)
    .first<{ password_hash: string; totp_secret: string | null; totp_enabled: number; totp_last_step: number }>();
  if (!admin) return redirect(context.url, '/admin/security?m=invalid');
  const enabled = admin.totp_enabled === 1;

  if (action === 'start') {
    if (!enabled) {
      await env.DB.prepare('UPDATE sessions SET setup_secret = ? WHERE token_hash = ?').bind(newSecret(), session.tokenHash).run();
    }
    return redirect(context.url, '/admin/security');
  }
  if (await isBlocked(env, key, 5)) return redirect(context.url, '/admin/security?m=locked');
  const typed = String(form.get('code') ?? '');

  if (action === 'confirm' && !enabled && session.setupSecret) {
    const step = await verify(session.setupSecret, typed, now(), -1);
    if (step < 0) {
      await recordFailure(env, key);
      return redirect(context.url, '/admin/security?m=badcode');
    }
    await env.DB.prepare('UPDATE admins SET totp_secret = ?, totp_enabled = 1, totp_last_step = ? WHERE id = ?')
      .bind(session.setupSecret, step, session.adminId).run();
    await env.DB.prepare('UPDATE sessions SET setup_secret = NULL WHERE token_hash = ?').bind(session.tokenHash).run();
    await audit(env, session.username, ip(context), 'Two-step sign-in turned on');
    return redirect(context.url, '/admin/security?m=twofaon');
  }
  if (action === 'disable' && enabled) {
    const password = String(form.get('password') ?? '');
    const step = await verify(admin.totp_secret, typed, now(), admin.totp_last_step);
    if (step < 0 || !(await verifyPassword(password, admin.password_hash))) {
      await recordFailure(env, key);
      return redirect(context.url, '/admin/security?m=badcode');
    }
    await env.DB.prepare('UPDATE admins SET totp_secret = NULL, totp_enabled = 0, totp_last_step = -1 WHERE id = ?').bind(session.adminId).run();
    await clearFailures(env, key);
    await audit(env, session.username, ip(context), 'Two-step sign-in turned off');
    return redirect(context.url, '/admin/security?m=twofaoff');
  }
  return redirect(context.url, '/admin/security?m=invalid');
};
