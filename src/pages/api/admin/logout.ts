import type { APIRoute } from 'astro';
import { cookieName, destroySession } from '../../../lib/auth';
import { envOf, isSecure, redirect } from '../../../lib/guard';

export const POST: APIRoute = async (context) => {
  if (context.locals.admin) await destroySession(envOf(context.locals), context.locals.admin.tokenHash);
  context.cookies.delete(cookieName(isSecure(context.url)), { path: '/' });
  return redirect(context.url, '/');
};
