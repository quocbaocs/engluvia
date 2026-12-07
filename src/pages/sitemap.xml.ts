import type { APIRoute } from 'astro';
import { SECTIONS } from '../lib/data';
import type { Env } from '../lib/env';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const GET: APIRoute = async ({ url, locals }) => {
  const env = locals.runtime.env as Env;
  const { results } = await env.DB.prepare(`SELECT slug, type, updated_at FROM posts WHERE status = 'PUBLISHED'`).all<{ slug: string; type: string; updated_at: string }>();
  const dialogues = (await env.DB.prepare('SELECT id FROM dialogues').all<{ id: number }>()).results;
  const entries = [
    { loc: '/', date: null as string | null },
    { loc: '/vocabulary', date: null },
    { loc: '/games', date: null },
    { loc: '/tools', date: null },
    { loc: '/dialogues', date: null },
    { loc: '/mock', date: null },
    ...['/practice', '/practice/level-test', '/practice/daily', '/practice/ielts', '/practice/toefl', '/review'].map((loc) => ({ loc, date: null as string | null })),
    { loc: '/resources', date: null },
    ...['worksheet', 'study-guide', 'books', 'vocabulary-lists', 'roadmaps'].map((s) => ({ loc: `/resources/${s}`, date: null as string | null })),
    ...dialogues.map((d) => ({ loc: `/dialogues/${d.id}`, date: null as string | null })),
    { loc: '/quiz', date: null },
    { loc: '/tools/vocabulary', date: null },
    { loc: '/tools/sentence-builder', date: null },
    { loc: '/tools/pronunciation', date: null },
    { loc: '/tools/grammar-checker', date: null },
    ...SECTIONS.map((s) => ({ loc: `/learn/${s.slug}`, date: null })),
    ...results.map((p) => ({ loc: `${p.type === 'PAGE' ? '/page/' : '/post/'}${p.slug}`, date: p.updated_at.slice(0, 10) })),
  ];
  const body = entries
    .map((e) => `<url><loc>${esc(url.origin + e.loc)}</loc>${e.date ? `<lastmod>${e.date}</lastmod>` : ''}</url>`)
    .join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
};
