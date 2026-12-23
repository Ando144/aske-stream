import { getDb } from '../offline/db';
import type { TasteEvent } from './types';

export interface TasteRepo {
  /** Insert or update by id. */
  put(event: TasteEvent): Promise<void>;
  list(): Promise<TasteEvent[]>;
  /** Deletes what happened before `at`. */
  purgeBefore(at: number): Promise<void>;
  clear(): Promise<void>;
}

export const idbTasteRepo: TasteRepo = {
  async put(event) {
    await (await getDb()).put('taste', event);
  },
  async list() {
    return (await getDb()).getAll('taste');
  },
  async purgeBefore(at) {
    const db = await getDb();
    const range = IDBKeyRange.upperBound(at, true);
    const keys = await db.getAllKeysFromIndex('taste', 'by-at', range);
    await Promise.all(keys.map((key) => db.delete('taste', key)));
  },
  async clear() {
    await (await getDb()).clear('taste');
  },
};

export function memoryTasteRepo(): TasteRepo {
  const events = new Map<string, TasteEvent>();
  return {
    async put(event) {
      events.set(event.id, { ...event });
    },
    async list() {
      return [...events.values()];
    },
    async purgeBefore(at) {
      for (const [id, event] of events) if (event.at < at) events.delete(id);
    },
    async clear() {
      events.clear();
    },
  };
}
