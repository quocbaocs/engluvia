import type { APIRoute } from 'astro';
import { audit } from '../../../lib/auth';
import { LEVELS, POST_TYPES, STATUSES } from '../../../lib/data';
import { envOf, ip, redirect } from '../../../lib/guard';
import { render } from '../../../lib/html';
import { slugify } from '../../../lib/slug';

const text = (v: FormDataEntryValue | null, max: number) => String(v ?? '').trim().slice(0, max);

export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const form = await context.request.formData();
  const id = Number(form.get('id')) || null;

  if (form.get('action') === 'delete' && id) {
    await env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(id).run();
    await audit(env, context.locals.admin!.username, ip(context), `Deleted post ${id}`);
    return redirect(context.url, '/admin/posts?m=deleted');
  }

  const title = text(form.get('title'), 200);
  const type = text(form.get('type'), 20);
  const status = text(form.get('status'), 20);
  const level = text(form.get('level'), 2) || null;
  const slug = slugify(text(form.get('slug'), 100) || title);
  const image = text(form.get('image'), 300) || null;
  const body = String(form.get('body_md') ?? '').slice(0, 200_000);
  if (!title || !slug || !(POST_TYPES as readonly string[]).includes(type) || !(STATUSES as readonly string[]).includes(status)
      || (level && !(LEVELS as readonly string[]).includes(level)) || (image && !/^(\/uploads\/[\w.-]+|https:\/\/[^\s"'<>]+)$/.test(image))) {
    return redirect(context.url, id ? `/admin/posts/edit?id=${id}&m=invalid` : '/admin/posts/edit?m=invalid');
  }
  const html = render(body);
  const summary = text(form.get('summary'), 300) || null;
  try {
    if (id) {
      await env.DB.prepare(
        `UPDATE posts SET slug=?, title=?, type=?, level=?, summary=?, body_md=?, body_html=?, image=?, status=?, updated_at=datetime('now') WHERE id=?`,
      ).bind(slug, title, type, level, summary, body, html, image, status, id).run();
    } else {
      await env.DB.prepare(
        'INSERT INTO posts (slug, title, type, level, summary, body_md, body_html, image, status) VALUES (?,?,?,?,?,?,?,?,?)',
      ).bind(slug, title, type, level, summary, body, html, image, status).run();
    }
  } catch {
    return redirect(context.url, id ? `/admin/posts/edit?id=${id}&m=invalid` : '/admin/posts/edit?m=invalid'); // slug already used
  }
  await audit(env, context.locals.admin!.username, ip(context), `Saved post ${slug}`);
  return redirect(context.url, '/admin/posts?m=saved');
};
