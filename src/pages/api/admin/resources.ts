import type { APIRoute } from 'astro';
import { audit } from '../../../lib/auth';
import { LEVELS } from '../../../lib/data';
import { envOf, ip, redirect } from '../../../lib/guard';
import { render } from '../../../lib/html';
import { isPdf } from '../../../lib/image';
import { KINDS, safeFileUrl } from '../../../lib/resources';

const MAX_PDF = 10 * 1024 * 1024;

export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const form = await context.request.formData();
  const who = context.locals.admin!.username;
  const id = Number(form.get('id')) || null;
  const url = context.url;

  if (form.get('action') === 'delete' && id) {
    await env.DB.prepare('DELETE FROM resources WHERE id = ?').bind(id).run();
    await audit(env, who, ip(context), `Deleted resource ${id}`);
    return redirect(url, '/admin/resources?m=deleted');
  }

  const back = id ? `/admin/resources?edit=${id}&m=invalid` : '/admin/resources?m=invalid';
  const kind = String(form.get('kind') ?? '');
  const title = String(form.get('title') ?? '').trim().slice(0, 200);
  const level = String(form.get('level') ?? '');
  const description = String(form.get('description') ?? '').trim().slice(0, 500) || null;
  const md = String(form.get('content') ?? '').trim().slice(0, 50000);
  let fileUrl = String(form.get('file_url') ?? '').trim().slice(0, 300) || null;
  if (!KINDS.some((k) => k.kind === kind) || !title || !(LEVELS as readonly string[]).includes(level)) return redirect(url, back);
  if (fileUrl && !safeFileUrl(fileUrl)) return redirect(url, back);

  const file = form.get('pdf');
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_PDF) return redirect(url, back);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isPdf(bytes)) return redirect(url, back);
    const key = `${crypto.randomUUID()}.pdf`;
    await env.UPLOADS.put(key, bytes, { httpMetadata: { contentType: 'application/pdf' } });
    fileUrl = `/uploads/${key}`;
  }

  const html = md ? render(md) : null;
  if (id) {
    await env.DB.prepare('UPDATE resources SET kind=?, title=?, description=?, content_md=?, content_html=?, file_url=?, level=? WHERE id=?')
      .bind(kind, title, description, md || null, html, fileUrl, level, id).run();
  } else {
    await env.DB.prepare('INSERT INTO resources (kind, title, description, content_md, content_html, file_url, level) VALUES (?,?,?,?,?,?,?)')
      .bind(kind, title, description, md || null, html, fileUrl, level).run();
  }
  await audit(env, who, ip(context), `Saved resource ${title}`);
  return redirect(url, '/admin/resources?m=saved');
};
