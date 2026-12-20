import { describe, expect, it, vi } from 'vitest';
import { t } from '../src/i18n';
import { LIBRARY_CYCLE_KEY } from '../src/player/shuffleCycle';
import { applyWidgetCommand, type WidgetLaunchDeps } from '../src/widget/launch';

function makeDeps(over: {
  currentId?: string | null;
  isPlaying?: boolean;
  ids?: string[];
}): WidgetLaunchDeps {
  return {
    player: {
      currentId: over.currentId ?? null,
      isPlaying: over.isPlaying ?? false,
      togglePlay: vi.fn(),
      playTracks: vi.fn(),
    },
    libraryIds: () => over.ids ?? [],
    navigate: vi.fn(),
    notify: vi.fn(),
  };
}

// Only the pure logic is tested: the store wiring needs a browser (window).
vi.mock('../src/stores/library', () => ({ useLibrary: {} }));
vi.mock('../src/stores/player', () => ({ usePlayer: {} }));
vi.mock('../src/stores/ui', () => ({ toast: vi.fn() }));
vi.mock('../src/native/widget', () => ({}));

describe('applyWidgetCommand', () => {
  it('play resumes the paused song', () => {
    const deps = makeDeps({ currentId: 'a' });
    applyWidgetCommand('play', deps);
    expect(deps.player.togglePlay).toHaveBeenCalledTimes(1);
    expect(deps.notify).not.toHaveBeenCalled();
  });

  it('play does not toggle when it is already playing', () => {
    const deps = makeDeps({ currentId: 'a', isPlaying: true });
    applyWidgetCommand('play', deps);
    expect(deps.player.togglePlay).not.toHaveBeenCalled();
  });

  it('play without a song opens the library and explains it', () => {
    const deps = makeDeps({});
    applyWidgetCommand('play', deps);
    expect(deps.player.togglePlay).not.toHaveBeenCalled();
    expect(deps.navigate).toHaveBeenCalledWith('/');
    expect(deps.notify).toHaveBeenCalledWith('widget.nothingToResume');
  });

  it('shuffle plays the whole library shuffled', () => {
    const deps = makeDeps({ ids: ['a', 'b'] });
    applyWidgetCommand('shuffle', deps);
    expect(deps.player.playTracks).toHaveBeenCalledWith(['a', 'b'], null, {
      shuffle: true,
      context: {
        label: t('nav.library'),
        path: '/',
        live: 'library',
        cycleKey: LIBRARY_CYCLE_KEY,
      },
    });
  });

  it('shuffle with an empty library sends to the download screen', () => {
    const deps = makeDeps({});
    applyWidgetCommand('shuffle', deps);
    expect(deps.player.playTracks).not.toHaveBeenCalled();
    expect(deps.navigate).toHaveBeenCalledWith('/download');
    expect(deps.notify).toHaveBeenCalledWith('widget.emptyLibrary');
  });

  it('library and search only navigate', () => {
    const deps = makeDeps({ currentId: 'a' });
    applyWidgetCommand('library', deps);
    applyWidgetCommand('search', deps);
    expect(deps.navigate).toHaveBeenNthCalledWith(1, '/');
    expect(deps.navigate).toHaveBeenNthCalledWith(2, '/?focus=search');
    expect(deps.player.togglePlay).not.toHaveBeenCalled();
  });
});
