import type { APIRoute } from 'astro';
import { audit } from '../../../lib/auth';
import { STATUSES } from '../../../lib/data';
import { envOf, ip } from '../../../lib/guard';

/** Used by the status select in the posts table: JSON in, JSON out. */
export const POST: APIRoute = async (context) => {
  let body: { id?: unknown; status?: unknown };
  try { body = await context.request.json(); } catch { return Response.json({ error: 'Bad request' }, { status: 400 }); }
  const id = Number(body.id);
  const status = String(body.status);
  if (!id || !(STATUSES as readonly string[]).includes(status)) return Response.json({ error: 'Bad request' }, { status: 400 });
  const env = envOf(context.locals);
  const result = await env.DB.prepare(`UPDATE posts SET status = ?, updated_at = datetime('now') WHERE id = ?`).bind(status, id).run();
  if (!result.meta.changes) return Response.json({ error: 'Not found' }, { status: 404 });
  await audit(env, context.locals.admin!.username, ip(context), `Post ${id} set to ${status}`);
  return Response.json({ id, status });
};
