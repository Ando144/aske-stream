import { useLibrary } from '../stores/library';
import { useOffline } from '../stores/offline';
import { getDb, kvGet, type CachedLibrary } from './db';

const CLOUDFLARE_LIBRARY = 'library:cloudflare';
/** Filled by the service worker; only Cloudflare covers go there. */
const COVER_CACHE = 'aske-covers';

async function savedIds(key: string): Promise<Set<string>> {
  const cached = await kvGet<CachedLibrary>(key);
  return new Set(cached?.library.tracks.map((tr) => tr.id));
}

/** The player lets go of these songs by itself when they leave the library. */
function emptyLibrary(): void {
  useLibrary.setState({
    tracks: {},
    order: [],
    playlists: [],
    folders: [],
    loaded: false,
    error: null,
  });
}

/**
 * Removes what this device keeps of the Cloudflare library, after its session was closed. Safe to
 * repeat; every step is tried and the first failure is thrown at the end.
 */
export async function wipeCloudflareCopy(homeIsCloudflare: boolean): Promise<void> {
  const failures: unknown[] = [];
  const attempt = async <T>(step: () => Promise<T>): Promise<T | undefined> => {
    try {
      return await step();
    } catch (err) {
      failures.push(err);
      return undefined;
    }
  };

  const cloudflare = await attempt(() => savedIds(CLOUDFLARE_LIBRARY));
  const drive = await attempt(() => savedIds('library:drive'));
  if (homeIsCloudflare) emptyLibrary();

  // With Cloudflare in use, a saved song that is not from Drive can only be a Cloudflare one.
  const isCloudflare = (id: string) =>
    !!cloudflare?.has(id) || (homeIsCloudflare && !!drive && !drive.has(id));
  const forgotten = await attempt(async () => {
    await useOffline.getState().forgetTracks(isCloudflare);
    return true;
  });
  // The saved list says which audio is Cloudflare's: keep it until that audio is gone.
  if (forgotten) await attempt(async () => (await getDb()).delete('kv', CLOUDFLARE_LIBRARY));
  await attempt(() => caches.delete(COVER_CACHE));

  if (failures.length) throw failures[0];
}
