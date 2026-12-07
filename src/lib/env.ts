import type { D1Database, R2Bucket } from '@cloudflare/workers-types';

export interface Env {
  DB: D1Database;
  UPLOADS: R2Bucket;
  /** Secret that allows creating the first admin (wrangler pages secret put SETUP_TOKEN). */
  SETUP_TOKEN?: string;
  /** LanguageTool address for the Grammar Checker. Unset = the public LanguageTool API; empty = tool turned off. */
  GRAMMAR_URL?: string;
  /** Donation settings live here (not in the admin area), so a stolen admin password cannot redirect donations. */
  DONATE_PAYPAL?: string;
  DONATE_QR?: string;
}
