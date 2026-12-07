import type { APIRoute } from 'astro';
import { audit } from '../../../lib/auth';
import { envOf, ip } from '../../../lib/guard';
import { imageType } from '../../../lib/image';

const MAX = 3 * 1024 * 1024;

export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const file = (await context.request.formData()).get('file');
  if (!(file instanceof File)) return Response.json({ error: 'No file' }, { status: 400 });
  if (file.size > MAX) return Response.json({ error: 'Images must be 3MB or smaller' }, { status: 413 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = imageType(bytes);
  if (!type) return Response.json({ error: 'Only JPG, PNG, GIF or WebP images are accepted' }, { status: 415 });
  const key = `${crypto.randomUUID()}.${type.ext}`;
  await env.UPLOADS.put(key, bytes, { httpMetadata: { contentType: type.mime } });
  await audit(env, context.locals.admin!.username, ip(context), `Uploaded ${key}`);
  return Response.json({ url: `/uploads/${key}` });
};
