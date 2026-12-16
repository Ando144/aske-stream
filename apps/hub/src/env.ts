import type { JamRoom } from './jam/room';

export interface HubEnv {
  /** Shared lists and rate-limit counters. */
  DB: D1Database;
  /** One Durable Object per Jam. */
  JAM: DurableObjectNamespace<JamRoom>;
  /** The web app (apps/web/dist). */
  ASSETS: Fetcher;
  /** Secret that opens the admin panel. Without it (or if shorter than 32 characters) it is off. */
  ADMIN_KEY?: string;
}

export type HubAppEnv = { Bindings: HubEnv };
