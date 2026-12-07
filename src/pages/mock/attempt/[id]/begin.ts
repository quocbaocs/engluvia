import type { APIRoute } from 'astro';
import { nowSeconds } from '../../../../lib/exams';
import type { Env } from '../../../../lib/env';
import { redirect } from '../../../../lib/guard';
import { ownAttempt, visitorOf } from '../../../../lib/mock';

export const POST: APIRoute = async ({ params, locals, cookies, request, url }) => {
  const env = locals.runtime.env as Env;
  const attempt = await ownAttempt(env, params.id, visitorOf(cookies));
  if (!attempt) return new Response('Not found', { status: 404 });
  const index = Number((await request.formData()).get('index'));
  // Only the current section can be started, and only once.
  await env.DB.prepare(
    'UPDATE test_attempts SET section_started_at = ? WHERE id = ? AND finished_at IS NULL AND section_index = ? AND section_started_at IS NULL',
  ).bind(nowSeconds(), attempt.id, index).run();
  return redirect(url, `/mock/attempt/${attempt.id}`);
};
