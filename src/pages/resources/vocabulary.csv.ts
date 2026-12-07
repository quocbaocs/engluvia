import type { APIRoute } from 'astro';
import type { Env } from '../../lib/env';
import { csvCell } from '../../lib/resources';

export const GET: APIRoute = async ({ url, locals }) => {
  const level = url.searchParams.get('level') ?? 'A1';
  if (!/^[ABC][12]$/.test(level)) return new Response('Bad level', { status: 400 });
  const { results } = await (locals.runtime.env as Env).DB.prepare('SELECT term, phonetic, pos, meaning, example, topic FROM words WHERE level = ? ORDER BY term')
    .bind(level).all<Record<string, string | null>>();
  const rows = results.map((w) => [w.term, w.phonetic, w.pos, w.meaning, w.example, w.topic, level].map(csvCell).join(','));
  return new Response('﻿term,phonetic,partOfSpeech,meaning,example,topic,level\n' + rows.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/csv; charset=UTF-8', 'Content-Disposition': `attachment; filename=engluvia-${level}.csv`, 'Cache-Control': 'public, max-age=300' },
  });
};
