import type { APIRoute } from 'astro';
import { audit } from '../../../lib/auth';
import { envOf, ip, redirect } from '../../../lib/guard';

export const POST: APIRoute = async (context) => {
  const env = envOf(context.locals);
  const form = await context.request.formData();
  const id = Number(form.get('id')) || null;
  const who = context.locals.admin!.username;

  if (form.get('action') === 'delete' && id) {
    await env.DB.prepare('DELETE FROM menu_items WHERE id = ?').bind(id).run();
    await audit(env, who, ip(context), `Deleted menu item ${id}`);
    return redirect(context.url, '/admin/menu?m=deleted');
  }
  const label = String(form.get('label') ?? '').trim().slice(0, 40);
  const url = String(form.get('url') ?? '').trim().slice(0, 200);
  const position = Math.max(0, Math.min(999, Number(form.get('position')) || 0));
  // Only addresses on this site, or https links; never javascript: and the like.
  if (!label || !/^(\/(?!\/)[\w\-./?=&#%]*|https:\/\/[^\s"'<>]+)$/.test(url)) return redirect(context.url, '/admin/menu?m=invalid');
  if (id) await env.DB.prepare('UPDATE menu_items SET label=?, url=?, position=? WHERE id=?').bind(label, url, position, id).run();
  else await env.DB.prepare('INSERT INTO menu_items (label, url, position) VALUES (?,?,?)').bind(label, url, position).run();
  await audit(env, who, ip(context), `Saved menu item ${label}`);
  return redirect(context.url, '/admin/menu?m=saved');
};
