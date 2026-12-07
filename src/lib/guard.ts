import type { APIContext } from 'astro';
import { clientIp, cookieName, createSession } from './auth';
import type { Env } from './env';

export const envOf = (locals: App.Locals): Env => locals.runtime.env as Env;
export const ip = (context: APIContext) => clientIp(context.request);
/** A 303 redirect whose headers can still be changed (Response.redirect() makes them read-only). */
export const redirect = (url: URL, to: string) => new Response(null, { status: 303, headers: { Location: new URL(to, url).toString() } });
export const isSecure = (url: URL) => url.protocol === 'https:';

export function setSessionCookie(context: APIContext, token: string, maxAge: number) {
  context.cookies.set(cookieName(isSecure(context.url)), token, {
    httpOnly: true, secure: isSecure(context.url), sameSite: 'lax', path: '/', maxAge,
  });
}

export async function startSession(context: APIContext, adminId: number, pending: boolean) {
  const { token, maxAge } = await createSession(envOf(context.locals), adminId, pending);
  setSessionCookie(context, token, maxAge);
}

/** Messages shown after a redirect; only these fixed keys are accepted from the address. */
export const MESSAGES: Record<string, string> = {
  saved: 'Saved.',
  deleted: 'Deleted.',
  password: 'Password changed. Other devices were signed out.',
  badpassword: 'The current password is wrong, or the new one is too short (10+ characters).',
  twofaon: 'Two-step sign-in is on.',
  twofaoff: 'Two-step sign-in is off.',
  badcode: 'That code is not correct.',
  locked: 'Too many attempts. Try again in 15 minutes.',
  invalid: 'Please check the form.',
};
