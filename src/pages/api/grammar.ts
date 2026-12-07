import type { APIRoute } from 'astro';
import { clientIp, isBlocked, recordFailure } from '../../lib/auth';
import type { Env } from '../../lib/env';

const DEFAULT_URL = 'https://api.languagetool.org/v2/check';
const MAX_TEXT = 1500;

const fail = (status: number, message: string) => Response.json({ error: message }, { status });

/** Sends the text to LanguageTool and returns its answer. Limited per visitor and for the whole site. */
export const POST: APIRoute = async ({ request, locals }) => {
  const env = locals.runtime.env as Env;
  const url = env.GRAMMAR_URL ?? DEFAULT_URL;
  if (url === '') return fail(503, 'This tool is turned off');

  const text = String((await request.formData()).get('text') ?? '');
  if (!text.trim() || text.length > MAX_TEXT) return fail(400, 'Enter 1 to 1500 characters');

  // 30 checks per visitor and 250 for the whole site in 15 minutes (the free API allows 20 a minute).
  const mine = `grammar:${clientIp(request)}`;
  if ((await isBlocked(env, mine, 30)) || (await isBlocked(env, 'grammar:all', 250))) {
    return fail(429, 'Too many requests, please try again in a few minutes');
  }
  await recordFailure(env, mine);
  await recordFailure(env, 'grammar:all');

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ language: 'en-US', text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return fail(502, 'The checking service is busy');
    const data = (await response.json()) as { matches?: { offset: number; length: number; message: string; replacements: { value: string }[] }[] };
    // Only the fields the page uses are passed on.
    const matches = (data.matches ?? []).slice(0, 50).map((m) => ({
      offset: m.offset, length: m.length, message: m.message, replacements: (m.replacements ?? []).slice(0, 3),
    }));
    return Response.json({ matches }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return fail(502, 'Could not reach the checking service');
  }
};
