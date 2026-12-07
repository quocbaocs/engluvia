const PAYPAL_HOSTS = new Set(['paypal.me', 'www.paypal.me', 'paypal.com', 'www.paypal.com']);

/** The https PayPal address, or "" when the value is empty or not a PayPal address (so a typo cannot send money elsewhere). */
export function paypal(value: string | undefined): string {
  let v = (value ?? '').trim();
  if (!v) return '';
  if (!v.includes('://')) v = `https://${v}`;
  try {
    const u = new URL(v);
    const ok = u.protocol === 'https:' && !u.username && !u.password && u.port === '' && PAYPAL_HOSTS.has(u.hostname.toLowerCase()) && u.pathname.length > 1;
    return ok ? u.toString() : '';
  } catch {
    return '';
  }
}

/** A picture on this site (one leading "/") or an https picture; otherwise "". */
export function image(value: string | undefined): string {
  const v = (value ?? '').trim();
  const local = v.startsWith('/') && !v.startsWith('//') && !v.includes('\\');
  return local || v.startsWith('https://') ? v : '';
}
