import type { APIRoute } from 'astro';
import type { Env } from '../../../../lib/env';
import { openSection, ownAttempt, storeAnswers, visitorOf } from '../../../../lib/mock';

/** Autosave while the section is open. */
export const POST: APIRoute = async ({ params, locals, cookies, request }) => {
  const env = locals.runtime.env as Env;
  const attempt = await ownAttempt(env, params.id, visitorOf(cookies));
  if (!attempt) return new Response('Not found', { status: 404 });
  const form = await request.formData();
  const section = await openSection(env, attempt, Number(form.get('index')));
  if (!section) return new Response('closed', { status: 409 });
  await storeAnswers(env, attempt, section, (name) => {
    const v = form.get(name);
    return typeof v === 'string' ? v : null;
  });
  return new Response('saved');
};
