import type { APIRoute } from 'astro';
import { audit, clearFailures, hashPassword, isBlocked, recordFailure, validPassword, verifyPassword } from '../../../lib/auth';
import { envOf, ip, redirect } from '../../../lib/guard';

export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const session = context.locals.admin!;
  const key = `password:${session.adminId}`;
  if (await isBlocked(env, key, 5)) return redirect(context.url, '/admin/security?m=locked');

  const form = await context.request.formData();
  const current = String(form.get('current') ?? '');
  const next = String(form.get('next') ?? '');
  const row = await env.DB.prepare('SELECT password_hash FROM admins WHERE id = ?').bind(session.adminId).first<{ password_hash: string }>();
  if (!row || !(await verifyPassword(current, row.password_hash)) || !validPassword(next)) {
    await recordFailure(env, key);
    return redirect(context.url, '/admin/security?m=badpassword');
  }
  await env.DB.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').bind(await hashPassword(next), session.adminId).run();
  // Every other device is signed out; this one stays.
  await env.DB.prepare('DELETE FROM sessions WHERE admin_id = ? AND token_hash <> ?').bind(session.adminId, session.tokenHash).run();
  await clearFailures(env, key);
  await audit(env, session.username, ip(context), 'Password changed');
  return redirect(context.url, '/admin/security?m=password');
};
