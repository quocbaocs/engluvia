import type { APIRoute } from 'astro';
import { audit } from '../../../lib/auth';
import { LEVELS } from '../../../lib/data';
import { envOf, ip, redirect } from '../../../lib/guard';
import { audioType } from '../../../lib/image';

const MAX_AUDIO = 10 * 1024 * 1024;

export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const form = await context.request.formData();
  const who = context.locals.admin!.username;
  const id = Number(form.get('id')) || null;

  if (form.get('action') === 'delete' && id) {
    await env.DB.prepare('DELETE FROM dialogues WHERE id = ?').bind(id).run();
    await audit(env, who, ip(context), `Deleted dialogue ${id}`);
    return redirect(context.url, '/admin/dialogues?m=deleted');
  }

  const title = String(form.get('title') ?? '').trim().slice(0, 200);
  const content = String(form.get('content') ?? '').trim().slice(0, 5000);
  const vocabulary = String(form.get('vocabulary') ?? '').trim().slice(0, 3000) || null;
  const level = String(form.get('level') ?? '');
  let audioUrl: string | null = String(form.get('audio_url') ?? '').trim().slice(0, 300) || null;
  const back = id ? `/admin/dialogues?edit=${id}&m=invalid` : '/admin/dialogues?m=invalid';
  if (!title || !content || !(LEVELS as readonly string[]).includes(level)) return redirect(context.url, back);
  if (audioUrl && !/^(\/uploads\/[\w.-]+|https:\/\/[^\s"'<>]+)$/.test(audioUrl)) return redirect(context.url, back);

  const file = form.get('audio');
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_AUDIO) return redirect(context.url, back);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = audioType(bytes);
    if (!type) return redirect(context.url, back);
    const key = `${crypto.randomUUID()}.${type.ext}`;
    await env.UPLOADS.put(key, bytes, { httpMetadata: { contentType: type.mime } });
    audioUrl = `/uploads/${key}`;
  }

  if (id) {
    await env.DB.prepare('UPDATE dialogues SET title=?, content=?, vocabulary=?, audio_url=?, level=? WHERE id=?')
      .bind(title, content, vocabulary, audioUrl, level, id).run();
  } else {
    await env.DB.prepare('INSERT INTO dialogues (title, content, vocabulary, audio_url, level) VALUES (?,?,?,?,?)')
      .bind(title, content, vocabulary, audioUrl, level).run();
  }
  await audit(env, who, ip(context), `Saved dialogue ${title}`);
  return redirect(context.url, '/admin/dialogues?m=saved');
};
