import type { APIRoute } from 'astro';
import { audit } from '../../../lib/auth';
import { LEVELS } from '../../../lib/data';
import { envOf, ip, redirect } from '../../../lib/guard';

const GROUPS = ['GENERAL', 'IELTS', 'TOEFL'];
const text = (v: FormDataEntryValue | null, max: number) => String(v ?? '').trim().slice(0, max);

export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const form = await context.request.formData();
  const who = context.locals.admin!.username;
  const id = Number(form.get('id')) || null;

  if (form.get('action') === 'delete' && id) {
    await env.DB.prepare('DELETE FROM questions WHERE id = ?').bind(id).run();
    await audit(env, who, ip(context), `Deleted question ${id}`);
    return redirect(context.url, '/admin/questions?m=deleted');
  }

  const q = {
    prompt: text(form.get('prompt'), 500), a: text(form.get('option_a'), 200), b: text(form.get('option_b'), 200),
    c: text(form.get('option_c'), 200), d: text(form.get('option_d'), 200), answer: text(form.get('answer'), 1).toUpperCase(),
    explanation: text(form.get('explanation'), 500) || null, level: text(form.get('level'), 2), grp: text(form.get('grp'), 10),
  };
  const back = id ? `/admin/questions?edit=${id}&m=invalid` : '/admin/questions?m=invalid';
  if (!q.prompt || !q.a || !q.b || !/^[ABCD]$/.test(q.answer) || (q.answer === 'C' && !q.c) || (q.answer === 'D' && !q.d)
    || !(LEVELS as readonly string[]).includes(q.level) || !GROUPS.includes(q.grp)) return redirect(context.url, back);

  const values = [q.prompt, q.a, q.b, q.c, q.d, q.answer, q.explanation, q.level, q.grp];
  if (id) {
    await env.DB.prepare('UPDATE questions SET prompt=?, option_a=?, option_b=?, option_c=?, option_d=?, answer=?, explanation=?, level=?, grp=? WHERE id=?')
      .bind(...values, id).run();
  } else {
    await env.DB.prepare('INSERT INTO questions (prompt, option_a, option_b, option_c, option_d, answer, explanation, level, grp) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(...values).run();
  }
  await audit(env, who, ip(context), 'Saved a quiz question');
  return redirect(context.url, '/admin/questions?m=saved');
};
