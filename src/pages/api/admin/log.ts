import type { APIRoute } from 'astro';
import { audit } from '../../../lib/auth';
import { envOf, ip, redirect } from '../../../lib/guard';

/** Removes old entries; the clean-up itself is recorded. */
export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  await env.DB.prepare(`DELETE FROM audit WHERE at < datetime('now', '-90 days')`).run();
  await audit(env, context.locals.admin!.username, ip(context), 'Deleted activity log entries older than 90 days');
  return redirect(context.url, '/admin/log?m=deleted');
};
