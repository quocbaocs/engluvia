import type { APIRoute } from 'astro';
import { audit } from '../../../lib/auth';
import { LEVELS } from '../../../lib/data';
import { envOf, ip, redirect } from '../../../lib/guard';

const text = (v: FormDataEntryValue | null, max: number) => String(v ?? '').trim().slice(0, max) || null;

export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const form = await context.request.formData();
  const id = Number(form.get('id')) || null;
  const who = context.locals.admin!.username;

  if (form.get('action') === 'delete' && id) {
    await env.DB.prepare('DELETE FROM words WHERE id = ?').bind(id).run();
    await audit(env, who, ip(context), `Deleted word ${id}`);
    return redirect(context.url, '/admin/words?m=deleted');
  }
  const term = text(form.get('term'), 100);
  const meaning = text(form.get('meaning'), 400);
  const level = text(form.get('level'), 2);
  if (!term || !meaning || (level && !(LEVELS as readonly string[]).includes(level))) return redirect(context.url, '/admin/words?m=invalid');
  const values = [term, text(form.get('phonetic'), 100), text(form.get('pos'), 30), meaning, text(form.get('example'), 400), level, text(form.get('topic'), 60)];
  if (id) {
    await env.DB.prepare('UPDATE words SET term=?, phonetic=?, pos=?, meaning=?, example=?, level=?, topic=? WHERE id=?').bind(...values, id).run();
  } else {
    await env.DB.prepare('INSERT INTO words (term, phonetic, pos, meaning, example, level, topic) VALUES (?,?,?,?,?,?,?)').bind(...values).run();
  }
  await audit(env, who, ip(context), `Saved word ${term}`);
  return redirect(context.url, '/admin/words?m=saved');
};
