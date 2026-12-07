/// <reference types="astro/client" />
import type { Env } from './lib/env';
import type { Session } from './lib/auth';

type Runtime = import('@astrojs/cloudflare').Runtime<Env>;

declare global {
  namespace App {
    interface Locals extends Runtime {
      admin: Session | null;
    }
  }
}
