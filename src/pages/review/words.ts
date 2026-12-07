import type { APIRoute } from 'astro';
import { LEVELS } from '../../lib/data';
import type { Env } from '../../lib/env';

/** Ten random words of a level that the browser does not have yet. */
export const GET: APIRoute = async ({ url, locals }) => {
  const level = url.searchParams.get('level') ?? '';
  if (level && !(LEVELS as readonly string[]).includes(level)) return new Response('Bad level', { status: 400 });
  const known = new Set((url.searchParams.get('exclude') ?? '').split(',', 3000).filter((p) => /^\d{1,15}$/.test(p)).map(Number));
  const { results } = await (locals.runtime.env as Env).DB.prepare(
    `SELECT id, term, phonetic, pos, meaning, example, level FROM words WHERE (?1 = '' OR level = ?1) ORDER BY RANDOM() LIMIT 400`,
  ).bind(level).all<{ id: number }>();
  return Response.json(results.filter((w) => !known.has(w.id)).slice(0, 10), { headers: { 'Cache-Control': 'no-store' } });
};
