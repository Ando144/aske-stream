import { useCallback, useEffect, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { withTimeout } from '../../../lib/timeout';
import { Downloader } from '../../../native/downloader';
import { rt } from '../../../player/runtime';
import { usePlayer } from '../../../stores/player';
import { toast } from '../../../stores/ui';

const RESOLVE_TIMEOUT_MS = 30_000;

export interface Preview {
  /** The video being prepared or played, if any. */
  active: { videoId: string; status: 'loading' | 'playing' } | null;
  failed: ReadonlySet<string>;
  toggle(videoId: string): void;
  stop(): void;
}

function silence(audio: HTMLAudioElement | null): void {
  if (!audio) return;
  audio.onended = null;
  audio.onerror = null;
  audio.pause();
  audio.removeAttribute('src');
}

/** One shared <audio> for every candidate: starting one stops the previous one. */
export function usePreview(): Preview {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Resolving takes seconds; a newer tap or a stop must win over an older answer.
  const request = useRef(0);
  const [active, setActive] = useState<Preview['active']>(null);
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());

  const stop = useCallback(() => {
    request.current++;
    silence(audioRef.current);
    setActive(null);
  }, []);

  const play = useCallback(
    async (videoId: string) => {
      stop();
      const mine = request.current;
      const fail = (err: unknown) => {
        if (request.current !== mine) return;
        console.warn('Could not preview a candidate', videoId, err);
        stop();
        setFailed((previous) => new Set(previous).add(videoId));
        toast(t('spRun.preview.failed'), 'error');
      };
      setActive({ videoId, status: 'loading' });
      if (usePlayer.getState().isPlaying) usePlayer.getState().pause();
      // The sample is other audio to the phone: the music must not come back when it ends.
      rt.cancelCut();
      try {
        const { url } = await withTimeout(Downloader.audioUrl({ videoId }), RESOLVE_TIMEOUT_MS);
        if (request.current !== mine) return;
        const audio = (audioRef.current ??= new Audio());
        audio.onended = stop;
        audio.onerror = () => fail(audio.error);
        audio.src = url;
        await audio.play();
        if (request.current === mine) setActive({ videoId, status: 'playing' });
      } catch (err) {
        fail(err);
      }
    },
    [stop],
  );

  useEffect(
    () => () => {
      request.current++;
      silence(audioRef.current);
    },
    [],
  );

  const toggle = (videoId: string) => {
    if (active?.videoId === videoId) stop();
    else void play(videoId);
  };

  return { active, failed, toggle, stop };
}
