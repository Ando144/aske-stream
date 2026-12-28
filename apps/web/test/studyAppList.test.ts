import { describe, expect, it } from 'vitest';
import type { InstalledApp } from '../src/native/studyGuard';
import { appsSummary, filterApps, pruneAllowed, sortApps, toggleApp } from '../src/study/appList';

const app = (id: string, label: string): InstalledApp => ({ id, label, icon: '' });
const APPS = [app('c', 'Cámara'), app('n', 'Notas'), app('a', 'álgebra'), app('m', 'Mapas')];
const labels = (apps: { label: string }[]) => apps.map((a) => a.label);

describe('filterApps', () => {
  it('ignores accents and case, both ways', () => {
    expect(labels(filterApps(APPS, 'camara'))).toEqual(['Cámara']);
    expect(labels(filterApps(APPS, 'ÁLGE'))).toEqual(['álgebra']);
    expect(labels(filterApps(APPS, 'nótas'))).toEqual(['Notas']);
  });

  it('keeps everything with an empty or blank search', () => {
    expect(filterApps(APPS, '  ')).toEqual(APPS);
  });

  it('can find nothing', () => {
    expect(filterApps(APPS, 'zzz')).toEqual([]);
  });
});

describe('sortApps', () => {
  it('puts the chosen apps first, each group by name', () => {
    expect(labels(sortApps(APPS, ['n', 'm']))).toEqual(['Mapas', 'Notas', 'álgebra', 'Cámara']);
  });

  it('does not change the list it gets', () => {
    const copy = [...APPS];
    sortApps(APPS, ['n']);
    expect(APPS).toEqual(copy);
  });
});

describe('toggleApp', () => {
  it('adds an app keeping only its id and name', () => {
    expect(toggleApp([], app('n', 'Notas'))).toEqual([{ id: 'n', label: 'Notas' }]);
  });

  it('removes a chosen app', () => {
    const allowed = [
      { id: 'n', label: 'Notas' },
      { id: 'm', label: 'Mapas' },
    ];
    expect(toggleApp(allowed, app('n', 'Notas'))).toEqual([{ id: 'm', label: 'Mapas' }]);
  });
});

describe('pruneAllowed', () => {
  it('drops what is no longer installed and takes the current names', () => {
    const allowed = [
      { id: 'n', label: 'Old name' },
      { id: 'gone', label: 'Gone' },
    ];
    expect(pruneAllowed(allowed, APPS)).toEqual([{ id: 'n', label: 'Notas' }]);
  });

  it('returns the same list when nothing changes', () => {
    const allowed = [{ id: 'n', label: 'Notas' }];
    expect(pruneAllowed(allowed, APPS)).toBe(allowed);
  });

  it('trusts no empty list of installed apps', () => {
    const allowed = [{ id: 'n', label: 'Notas' }];
    expect(pruneAllowed(allowed, [])).toBe(allowed);
  });
});

describe('appsSummary', () => {
  const chosen = APPS.map(({ id, label }) => ({ id, label }));

  it.each([
    [0, ''],
    [1, 'Cámara'],
    [2, 'Cámara, Notas'],
    [4, 'Cámara, Notas +2'],
  ])('names up to two of %i apps', (count, text) => {
    expect(appsSummary(chosen.slice(0, count))).toBe(text);
  });
});
