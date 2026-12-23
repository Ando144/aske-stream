import { create } from 'zustand';
import { t } from '../i18n';
import { loadValue, savePref } from '../lib/storage';
import { isSuggestionId } from '../similar/types';
import { idbTasteRepo, type TasteRepo } from '../taste/repo';
import { buildAffinity } from '../taste/score';
import type { Affinity, SongRef } from '../taste/types';
import { toast } from './ui';

export type TasteConsent = 'unset' | 'on' | 'off';

interface TasteState {
  consent: TasteConsent;
  /** Off also deletes everything learnt; false if deleting failed (a toast says so). */
  setEnabled(on: boolean): Promise<boolean>;
  /** Deletes what was learnt and keeps the permission. */
  clear(): Promise<boolean>;
}

let repo: TasteRepo = idbTasteRepo;

/** Tests only. */
export function setTasteRepo(next: TasteRepo): void {
  repo = next;
}

export function getTasteRepo(): TasteRepo {
  return repo;
}

const clearListeners = new Set<() => void>();

/** Called when what was learnt is being deleted. Returns an unsubscribe. */
export function onTasteCleared(listener: () => void): () => void {
  clearListeners.add(listener);
  return () => clearListeners.delete(listener);
}

const CONSENT_KEY = 'taste-consent-v1';

function loadConsent(): TasteConsent {
  const saved = loadValue<string>(CONSENT_KEY, 'unset');
  return saved === 'on' || saved === 'off' ? saved : 'unset';
}

export const useTaste = create<TasteState>()((set, get) => ({
  consent: loadConsent(),

  async setEnabled(on) {
    const consent: TasteConsent = on ? 'on' : 'off';
    // The answer is saved first: a failed delete must not leave learning on.
    savePref(CONSENT_KEY, consent);
    set({ consent });
    return on ? true : get().clear();
  },

  async clear() {
    // Before deleting: whatever is saved from now on must not carry what was heard until here.
    clearListeners.forEach((listener) => listener());
    try {
      await repo.clear();
      return true;
    } catch (err) {
      console.error('Could not clear what was learnt', err);
      toast(t('taste.err.clear'), 'error');
      return false;
    }
  },
}));

export function isLearning(): boolean {
  return useTaste.getState().consent === 'on';
}

/** null without permission or if reading fails (logged): callers then work without taste. */
export async function loadAffinity(now: number = Date.now()): Promise<Affinity | null> {
  if (!isLearning()) return null;
  try {
    return buildAffinity(await repo.list(), now);
  } catch (err) {
    console.warn('Could not read what was learnt', err);
    return null;
  }
}

/** Does nothing without permission; never throws. */
export function recordKeep(song: SongRef & { trackId: string }): void {
  if (!isLearning()) return;
  const save = async () =>
    repo.put({
      id: crypto.randomUUID(),
      kind: 'keep',
      trackId: song.trackId,
      title: song.title,
      artist: song.artist,
      suggested: isSuggestionId(song.trackId),
      at: Date.now(),
      ratio: 1,
    });
  save().catch((err: unknown) => {
    console.warn('Could not save a kept song', err);
  });
}
