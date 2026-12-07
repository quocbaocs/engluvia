import type { APIRoute } from 'astro';
import type { Env } from '../../../../lib/env';
import { redirect } from '../../../../lib/guard';
import { deleteAttempt, ownAttempt, visitorOf } from '../../../../lib/mock';

export const POST: APIRoute = async ({ params, locals, cookies, url }) => {
  const env = locals.runtime.env as Env;
  const attempt = await ownAttempt(env, params.id, visitorOf(cookies));
  if (!attempt) return new Response('Not found', { status: 404 });
  await deleteAttempt(env, attempt.id);
  return redirect(url, `/mock/${attempt.test_id}`);
};
