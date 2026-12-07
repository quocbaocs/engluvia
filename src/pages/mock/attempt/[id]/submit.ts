import type { APIRoute } from 'astro';
import type { Env } from '../../../../lib/env';
import { redirect } from '../../../../lib/guard';
import { advance, openSection, ownAttempt, sectionsOf, storeAnswers, visitorOf } from '../../../../lib/mock';

export const POST: APIRoute = async ({ params, locals, cookies, request, url }) => {
  const env = locals.runtime.env as Env;
  const attempt = await ownAttempt(env, params.id, visitorOf(cookies));
  if (!attempt) return new Response('Not found', { status: 404 });
  const form = await request.formData();
  const index = Number(form.get('index'));
  // A repeated or stale submit must not skip a section.
  if (attempt.finished_at === null && attempt.section_index === index && attempt.section_started_at !== null) {
    const section = await openSection(env, attempt, index);
    if (section) {
      await storeAnswers(env, attempt, section, (name) => {
        const v = form.get(name);
        return typeof v === 'string' ? v : null;
      });
    }
    await advance(env, attempt, (await sectionsOf(env, attempt.test_id)).length);
  }
  return redirect(url, `/mock/attempt/${attempt.id}`);
};
