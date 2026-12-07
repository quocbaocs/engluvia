import type { APIRoute } from 'astro';
import { DUMMY_HASH, audit, clearFailures, isBlocked, recordFailure, verifyPassword } from '../../../lib/auth';
import { envOf, ip, redirect, startSession } from '../../../lib/guard';

export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const form = await context.request.formData();
  const username = String(form.get('username') ?? '').trim().slice(0, 60);
  const password = String(form.get('password') ?? '').slice(0, 200);
  const address = ip(context);
  const key = `login:${address}:${username.toLowerCase()}`;

  if ((await isBlocked(env, key, 5)) || (await isBlocked(env, `login-ip:${address}`, 20))) {
    return redirect(context.url, '/admin/login?e=locked');
  }
  const row = await env.DB.prepare('SELECT id, password_hash, totp_enabled FROM admins WHERE username = ?')
    .bind(username)
    .first<{ id: number; password_hash: string; totp_enabled: number }>();
  // Always compute a hash, so a wrong name takes as long as a wrong password.
  const same = await verifyPassword(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !same) {
    await recordFailure(env, key);
    await recordFailure(env, `login-ip:${address}`);
    if (row) await audit(env, username, address, 'Failed sign-in');
    return redirect(context.url, '/admin/login?e=bad');
  }
  await clearFailures(env, key);
  const twoStep = row.totp_enabled === 1;
  await startSession(context, row.id, twoStep);
  await audit(env, username, address, twoStep ? 'Password accepted, waiting for code' : 'Signed in');
  return redirect(context.url, twoStep ? '/admin/code' : '/admin');
};
