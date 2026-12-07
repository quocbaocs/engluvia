import type { APIRoute } from 'astro';
import { clientIp, isBlocked, recordFailure } from '../../../../../lib/auth';
import type { Env } from '../../../../../lib/env';
import { recordingType } from '../../../../../lib/image';
import { MAX_RECORDING, openSection, ownAttempt, visitorOf, type Item } from '../../../../../lib/mock';

/** Saves a speaking answer in R2 (outside the public folder) and links it to the question. */
export const POST: APIRoute = async ({ params, locals, cookies, request }) => {
  const env = locals.runtime.env as Env;
  const attempt = await ownAttempt(env, params.id, visitorOf(cookies));
  if (!attempt) return new Response('Not found', { status: 404 });
  const itemId = Number(params.itemId);
  const section = await openSection(env, attempt, attempt.section_index);
  const item = Number.isInteger(itemId) ? await env.DB.prepare('SELECT * FROM test_items WHERE id = ?').bind(itemId).first<Item>() : null;
  if (!item) return new Response('Not found', { status: 404 });
  if (!section || item.type !== 'SPEAK' || item.section_id !== section.id) return new Response('closed', { status: 409 });

  const key = `record:${clientIp(request)}`;
  if (await isBlocked(env, key, 60)) return new Response('limit', { status: 429 });
  await recordFailure(env, key);

  const file = (await request.formData()).get('file');
  if (!(file instanceof File) || file.size > MAX_RECORDING) return new Response('Recording must be 10MB or smaller', { status: 400 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = recordingType(bytes);
  if (!type) return new Response('Unsupported recording format', { status: 400 });

  const name = `${crypto.randomUUID()}.${type.ext}`;
  await env.UPLOADS.put(`private/${name}`, bytes, { httpMetadata: { contentType: type.mime } });
  const old = await env.DB.prepare('SELECT recording FROM test_responses WHERE attempt_id = ? AND item_id = ?').bind(attempt.id, itemId).first<{ recording: string | null }>();
  await env.DB.prepare(
    `INSERT INTO test_responses (attempt_id, item_id, recording) VALUES (?, ?, ?)
     ON CONFLICT(attempt_id, item_id) DO UPDATE SET recording = excluded.recording`,
  ).bind(attempt.id, itemId, name).run();
  if (old?.recording) await env.UPLOADS.delete(`private/${old.recording}`);
  return new Response('saved');
};
