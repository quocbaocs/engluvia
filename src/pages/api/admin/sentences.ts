import type { APIRoute } from 'astro';
import { audit } from '../../../lib/auth';
import { LEVELS } from '../../../lib/data';
import { envOf, ip, redirect } from '../../../lib/guard';

export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const form = await context.request.formData();
  const who = context.locals.admin!.username;
  const id = Number(form.get('id')) || null;
  if (form.get('action') === 'delete' && id) {
    await env.DB.prepare('DELETE FROM sentences WHERE id = ?').bind(id).run();
    await audit(env, who, ip(context), `Deleted sentence ${id}`);
    return redirect(context.url, '/admin/sentences?m=deleted');
  }
  const text = String(form.get('text') ?? '').trim().slice(0, 300);
  const level = String(form.get('level') ?? '');
  if (!text || !(LEVELS as readonly string[]).includes(level)) return redirect(context.url, '/admin/sentences?m=invalid');
  await env.DB.prepare('INSERT INTO sentences (text, level) VALUES (?, ?)').bind(text, level).run();
  await audit(env, who, ip(context), 'Added a sentence');
  return redirect(context.url, '/admin/sentences?m=saved');
};
