import type { APIRoute } from 'astro';
import { audit } from '../../../lib/auth';
import { checkItem, ITEM_TYPES, SKILLS } from '../../../lib/exams';
import { envOf, ip, redirect } from '../../../lib/guard';
import { render } from '../../../lib/html';
import { audioType, imageType } from '../../../lib/image';
import { deleteAttempt } from '../../../lib/mock';

const DEFAULTS: Record<string, [string, string, number][]> = {
  IELTS: [['LISTENING', 'Listening', 30], ['READING', 'Reading', 60], ['WRITING', 'Writing', 60], ['SPEAKING', 'Speaking', 14]],
  TOEFL: [['READING', 'Reading', 30], ['LISTENING', 'Listening', 29], ['WRITING', 'Writing', 23], ['SPEAKING', 'Speaking', 8]],
};
const MAX_FILE = 10 * 1024 * 1024;
const num = (v: FormDataEntryValue | null, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};
const text = (v: FormDataEntryValue | null, max: number) => String(v ?? '').trim().slice(0, max);

/** Uploads an image or audio file to R2 and returns its public path, null when no file, false when invalid. */
async function upload(env: ReturnType<typeof envOf>, file: FormDataEntryValue | null, kind: 'image' | 'audio'): Promise<string | null | false> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > MAX_FILE) return false;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = kind === 'image' ? imageType(bytes) : audioType(bytes);
  if (!type) return false;
  const key = `${crypto.randomUUID()}.${type.ext}`;
  await env.UPLOADS.put(key, bytes, { httpMetadata: { contentType: type.mime } });
  return `/uploads/${key}`;
}

export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const form = await context.request.formData();
  const who = context.locals.admin!.username;
  const action = text(form.get('action'), 30);
  const url = context.url;
  const id = Number(form.get('id')) || 0;
  const done = async (what: string, to: string) => { await audit(env, who, ip(context), what); return redirect(url, to); };

  if (action === 'create') {
    const exam = text(form.get('exam'), 10);
    const title = text(form.get('title'), 200);
    if (!(exam in DEFAULTS) || !title) return redirect(url, '/admin/tests?m=invalid');
    const r = await env.DB.prepare('INSERT INTO mock_tests (exam, title, description, published) VALUES (?,?,?,0)').bind(exam, title, text(form.get('description'), 1000) || null).run();
    const testId = r.meta.last_row_id;
    await env.DB.batch(DEFAULTS[exam].map(([skill, name, minutes], i) =>
      env.DB.prepare('INSERT INTO test_sections (test_id, skill, title, minutes, sort_order) VALUES (?,?,?,?,?)').bind(testId, skill, name, minutes, i)));
    return done(`Created test ${title}`, `/admin/tests/${testId}?m=saved`);
  }

  if (action === 'update' && id) {
    const title = text(form.get('title'), 200);
    if (!title) return redirect(url, `/admin/tests/${id}?m=invalid`);
    await env.DB.prepare('UPDATE mock_tests SET title=?, description=? WHERE id=?').bind(title, text(form.get('description'), 1000) || null, id).run();
    return done(`Updated test ${id}`, `/admin/tests/${id}?m=saved`);
  }

  if (action === 'publish' && id) {
    const publish = form.get('published') === '1';
    if (publish) {
      const empty = await env.DB.prepare(
        `SELECT 1 FROM test_sections s WHERE s.test_id = ? AND NOT EXISTS (SELECT 1 FROM test_items i WHERE i.section_id = s.id) LIMIT 1`).bind(id).first();
      const any = await env.DB.prepare('SELECT 1 FROM test_sections WHERE test_id = ? LIMIT 1').bind(id).first();
      if (empty || !any) return redirect(url, `/admin/tests/${id}?m=invalid`);
    }
    await env.DB.prepare('UPDATE mock_tests SET published=? WHERE id=?').bind(publish ? 1 : 0, id).run();
    return done(`${publish ? 'Published' : 'Unpublished'} test ${id}`, `/admin/tests/${id}?m=saved`);
  }

  if (action === 'delete' && id) {
    const attempts = (await env.DB.prepare('SELECT id FROM test_attempts WHERE test_id = ?').bind(id).all<{ id: number }>()).results;
    for (const a of attempts) await deleteAttempt(env, a.id);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM test_items WHERE section_id IN (SELECT id FROM test_sections WHERE test_id = ?)').bind(id),
      env.DB.prepare('DELETE FROM test_sections WHERE test_id = ?').bind(id),
      env.DB.prepare('DELETE FROM mock_tests WHERE id = ?').bind(id),
    ]);
    return done(`Deleted test ${id}`, '/admin/tests?m=deleted');
  }

  if (action === 'add_section') {
    const testId = Number(form.get('test_id')) || 0;
    const skill = text(form.get('skill'), 20);
    const title = text(form.get('title'), 100);
    if (!testId || !(SKILLS as readonly string[]).includes(skill) || !title) return redirect(url, `/admin/tests/${testId}?m=invalid`);
    const next = await env.DB.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM test_sections WHERE test_id = ?').bind(testId).first<{ n: number }>();
    await env.DB.prepare('INSERT INTO test_sections (test_id, skill, title, minutes, sort_order) VALUES (?,?,?,?,?)')
      .bind(testId, skill, title, num(form.get('minutes'), 1, 180, 30), next?.n ?? 0).run();
    return done(`Added section ${title}`, `/admin/tests/${testId}?m=saved`);
  }

  if (action === 'save_section' && id) {
    const back = `/admin/tests/section/${id}`;
    const s = await env.DB.prepare('SELECT test_id FROM test_sections WHERE id = ?').bind(id).first<{ test_id: number }>();
    if (!s) return new Response('Not found', { status: 404 });
    const title = text(form.get('title'), 100);
    if (!title) return redirect(url, `${back}?m=invalid`);
    const md = text(form.get('passage_md'), 30000);
    let audioUrl = text(form.get('audio_url'), 300) || null;
    if (audioUrl && !/^(\/uploads\/[\w.-]+|https:\/\/[^\s"'<>]+)$/.test(audioUrl)) return redirect(url, `${back}?m=invalid`);
    const up = await upload(env, form.get('audio'), 'audio');
    if (up === false) return redirect(url, `${back}?m=invalid`);
    if (up) audioUrl = up;
    await env.DB.prepare('UPDATE test_sections SET title=?, minutes=?, sort_order=?, instructions=?, passage_md=?, passage_html=?, audio_url=? WHERE id=?')
      .bind(title, num(form.get('minutes'), 1, 180, 30), num(form.get('sort_order'), 0, 99, 0), text(form.get('instructions'), 3000) || null,
        md || null, md ? render(md) : null, audioUrl, id).run();
    return done(`Saved section ${id}`, `${back}?m=saved`);
  }

  if (action === 'delete_section' && id) {
    const s = await env.DB.prepare('SELECT test_id FROM test_sections WHERE id = ?').bind(id).first<{ test_id: number }>();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM test_responses WHERE item_id IN (SELECT id FROM test_items WHERE section_id = ?)').bind(id),
      env.DB.prepare('DELETE FROM test_items WHERE section_id = ?').bind(id),
      env.DB.prepare('DELETE FROM test_sections WHERE id = ?').bind(id),
    ]);
    return done(`Deleted section ${id}`, s ? `/admin/tests/${s.test_id}?m=deleted` : '/admin/tests');
  }

  if (action === 'save_item') {
    const sectionId = Number(form.get('section_id')) || 0;
    const back = `/admin/tests/section/${sectionId}`;
    const type = text(form.get('type'), 10);
    if (!sectionId || !(ITEM_TYPES as readonly string[]).includes(type)) return redirect(url, `${back}?m=invalid`);
    const item = {
      type, choices: text(form.get('choices'), 2000) || null, answer: text(form.get('answer'), 300) || null,
      speak_seconds: num(form.get('speak_seconds'), 0, 600, 60), prep_seconds: num(form.get('prep_seconds'), 0, 600, 15),
    };
    const prompt = text(form.get('prompt'), 4000);
    if (!prompt || checkItem(item)) return redirect(url, `${back}?m=invalid`);
    let imageUrl = text(form.get('image_url'), 300) || null;
    let audioUrl = text(form.get('audio_url'), 300) || null;
    for (const u of [imageUrl, audioUrl]) if (u && !/^(\/uploads\/[\w.-]+|https:\/\/[^\s"'<>]+)$/.test(u)) return redirect(url, `${back}?m=invalid`);
    const img = await upload(env, form.get('image'), 'image');
    const aud = await upload(env, form.get('audio'), 'audio');
    if (img === false || aud === false) return redirect(url, `${back}?m=invalid`);
    if (img) imageUrl = img;
    if (aud) audioUrl = aud;
    const order = num(form.get('sort_order'), 0, 999, 0);
    const values = [order, type, prompt, item.choices, item.answer, item.prep_seconds, item.speak_seconds, num(form.get('min_words'), 0, 2000, 0), audioUrl, imageUrl];
    if (id) {
      await env.DB.prepare('UPDATE test_items SET sort_order=?, type=?, prompt=?, choices=?, answer=?, prep_seconds=?, speak_seconds=?, min_words=?, audio_url=?, image_url=? WHERE id=?')
        .bind(...values, id).run();
    } else {
      await env.DB.prepare('INSERT INTO test_items (sort_order, type, prompt, choices, answer, prep_seconds, speak_seconds, min_words, audio_url, image_url, section_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
        .bind(...values, sectionId).run();
    }
    return done(`Saved question in section ${sectionId}`, `${back}?m=saved`);
  }

  if (action === 'delete_item' && id) {
    const it = await env.DB.prepare('SELECT section_id FROM test_items WHERE id = ?').bind(id).first<{ section_id: number }>();
    const rec = (await env.DB.prepare('SELECT recording FROM test_responses WHERE item_id = ? AND recording IS NOT NULL').bind(id).all<{ recording: string }>()).results;
    if (rec.length) await env.UPLOADS.delete(rec.map((r) => `private/${r.recording}`));
    await env.DB.batch([
      env.DB.prepare('DELETE FROM test_responses WHERE item_id = ?').bind(id),
      env.DB.prepare('DELETE FROM test_items WHERE id = ?').bind(id),
    ]);
    return done(`Deleted question ${id}`, it ? `/admin/tests/section/${it.section_id}?m=deleted` : '/admin/tests');
  }

  if (action === 'review' && id) {
    const attempt = await env.DB.prepare('SELECT id FROM test_attempts WHERE id = ? AND finished_at IS NOT NULL').bind(id).first();
    if (!attempt) return new Response('Not found', { status: 404 });
    const statements = [];
    for (const [name, value] of form.entries()) {
      const m = /^(mark|feedback)(\d+)$/.exec(name);
      if (!m || typeof value !== 'string') continue;
      const column = m[1] === 'mark' ? 'mark' : 'feedback';
      statements.push(env.DB.prepare(
        `INSERT INTO test_responses (attempt_id, item_id, ${column}) VALUES (?,?,?)
         ON CONFLICT(attempt_id, item_id) DO UPDATE SET ${column} = excluded.${column}`).bind(id, Number(m[2]), value.trim().slice(0, column === 'mark' ? 20 : 3000) || null));
    }
    if (statements.length) await env.DB.batch(statements);
    await env.DB.prepare('UPDATE test_attempts SET reviewed_at = ? WHERE id = ?').bind(Math.floor(Date.now() / 1000), id).run();
    return done(`Marked attempt ${id}`, '/admin/reviews?m=saved');
  }

  if (action === 'delete_attempt' && id) {
    await deleteAttempt(env, id);
    return done(`Deleted attempt ${id}`, '/admin/reviews?m=deleted');
  }
  return redirect(url, '/admin/tests?m=invalid');
};
