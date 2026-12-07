import type { APIRoute } from 'astro';
import { clientIp, isBlocked, recordFailure } from '../../../lib/auth';
import { nowSeconds } from '../../../lib/exams';
import { redirect } from '../../../lib/guard';
import type { Env } from '../../../lib/env';
import { MAX_ATTEMPTS, issueVisitor, publishedTest, visitorOf, type Attempt } from '../../../lib/mock';

export const POST: APIRoute = async ({ params, locals, cookies, request, url }) => {
  const env = locals.runtime.env as Env;
  const test = await publishedTest(env, params.testId);
  if (!test) return new Response('Not found', { status: 404 });

  const visitor = visitorOf(cookies);
  const mine = visitor
    ? (await env.DB.prepare('SELECT * FROM test_attempts WHERE owner_token = ?').bind(visitor).all<Attempt>()).results
    : [];
  // An unfinished attempt is resumed, so restarting cannot reset the clock.
  const open = mine.find((a) => a.test_id === test.id && a.finished_at === null);
  if (open) return redirect(url, `/mock/attempt/${open.id}`);
  if (mine.length >= MAX_ATTEMPTS) return redirect(url, `/mock/${test.id}?e=limit`);

  // Without sign-in, new attempts are also limited per address.
  const key = `mock:${clientIp(request)}`;
  if (await isBlocked(env, key, 20)) return redirect(url, `/mock/${test.id}?e=busy`);
  await recordFailure(env, key);

  const owner = visitor ?? issueVisitor(cookies, url);
  const result = await env.DB.prepare('INSERT INTO test_attempts (test_id, owner_token, started_at) VALUES (?, ?, ?)')
    .bind(test.id, owner, nowSeconds()).run();
  return redirect(url, `/mock/attempt/${result.meta.last_row_id}`);
};
