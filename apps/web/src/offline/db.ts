import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Folder, Playlist, Station } from '@aske/shared';
import type { LocalTrack, LibrarySnapshot } from '../storage/types';
import type { PlayRecord } from '../stats/recap';
import type { StudyRecord } from '../study/records';
import type { OfflineEntry } from './planner';
import type { CachedLyrics } from '../lyrics/cache';
import type { TasteEvent } from '../taste/types';

export interface CachedLibrary {
  etag: string;
  library: Omit<LibrarySnapshot, 'etag'>;
  savedAt: number;
}

interface AskeDB extends DBSchema {
  kv: { key: string; value: unknown };
  /** Cloud songs temporarily cached for offline use (smart rotation). */
  offline: { key: string; value: OfflineEntry };
  /** Recently rotated-out songs, so the next fill picks something different. */
  evicted: { key: string; value: { trackId: string; evictedAt: number } };
  /** Library of the "this device" home (v2). */
  tracks: { key: string; value: LocalTrack };
  playlists: { key: string; value: Playlist };
  stations: { key: string; value: Station };
  folders: { key: string; value: Folder };
  /** Songs only on this phone while the home is a cloud one (v6). */
  'local-extras': { key: string; value: LocalTrack };
  /** Local listening history (opt-in) for the Recap. */
  plays: { key: string; value: PlayRecord; indexes: { 'by-startedAt': number } };
  /** Study-mode sessions (opt-in with the same consent as the history). */
  study: { key: string; value: StudyRecord; indexes: { 'by-startedAt': number } };
  /** Lyrics found (or not) per song, from LRCLIB (v7). */
  lyrics: { key: string; value: CachedLyrics };
  /**
   * Loudness measured by the removed volume levelling (v8). No longer read or written;
   * the store stays so that no migration is needed.
   */
  loudness: { key: string; value: { trackId: string; lufs: number | null; measuredAt: number } };
  /** What recommendations learn from, with its own permission (v9). */
  taste: { key: string; value: TasteEvent; indexes: { 'by-at': number } };
}

let dbPromise: Promise<IDBPDatabase<AskeDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<AskeDB>> {
  dbPromise ??= openDB<AskeDB>('aske', 9, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore('kv');
        db.createObjectStore('offline', { keyPath: 'trackId' });
        db.createObjectStore('evicted', { keyPath: 'trackId' });
      }
      if (oldVersion < 2) {
        db.createObjectStore('tracks', { keyPath: 'id' });
        db.createObjectStore('playlists', { keyPath: 'id' });
        db.createObjectStore('stations', { keyPath: 'id' });
      }
      if (oldVersion < 3) {
        db.createObjectStore('folders', { keyPath: 'id' });
      }
      if (oldVersion < 4) {
        db.createObjectStore('plays', { keyPath: 'id' }).createIndex('by-startedAt', 'startedAt');
      }
      if (oldVersion < 5) {
        db.createObjectStore('study', { keyPath: 'id' }).createIndex('by-startedAt', 'startedAt');
      }
      if (oldVersion < 6) {
        db.createObjectStore('local-extras', { keyPath: 'id' });
      }
      if (oldVersion < 7) {
        db.createObjectStore('lyrics', { keyPath: 'trackId' });
      }
      if (oldVersion < 8) {
        db.createObjectStore('loudness', { keyPath: 'trackId' });
      }
      if (oldVersion < 9) {
        db.createObjectStore('taste', { keyPath: 'id' }).createIndex('by-at', 'at');
      }
    },
    blocked() {
      console.warn('IndexedDB upgrade blocked by another open tab');
    },
    blocking() {
      // Let another tab upgrade the schema: close ours and reopen lazily on next use.
      void dbPromise?.then((db) => db.close());
      dbPromise = null;
    },
  });
  return dbPromise;
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  return (await (await getDb()).get('kv', key)) as T | undefined;
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  await (await getDb()).put('kv', value, key);
}
