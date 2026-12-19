import type { SearchKind } from '@aske/shared/youtube';

export type SearchRoute = 'phone' | 'hub' | 'worker';

interface RouteInput {
  native: boolean;
  via: 'cloudflare' | 'hub' | null;
  kind: SearchKind;
  workerSearchMore: boolean;
  /** Whether a Hub is configured. */
  hub: boolean;
}

/** Where a search goes. An old Worker cannot page, so songs and videos use the Hub instead. */
export function pickSearchRoute(o: RouteInput): SearchRoute {
  if (o.native) return 'phone';
  if (o.via === 'hub') return 'hub';
  if (o.via === 'cloudflare' && !o.workerSearchMore && o.hub && o.kind !== 'playlists') {
    return 'hub';
  }
  return 'worker';
}
