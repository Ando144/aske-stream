import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent,
  type RefObject,
} from 'react';
import { toPng } from '../../draw/canvas';
import { useT } from '../../i18n';
import { shareImage } from '../../share/shareImage';
import { toast } from '../../stores/ui';
import { usePlayer } from '../../stores/player';
import type { StoryMusic } from '../../stories/music';
import type { StoryDeck } from '../../stories/model';
import { drawScene } from '../../stories/scenes';
import { tapStep } from '../../stories/timeline';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  usePlayback,
  type PauseReason,
} from '../../stories/useStories';
import { StoryActions, StoryTop } from './StoryControls';

/** A press shorter than this is a tap; a longer one holds the scene. */
const HOLD_MS = 200;

const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)');

function useStill(): boolean {
  const [still, setStill] = useState(() => prefersStill().matches);
  useEffect(() => {
    const media = prefersStill();
    const follow = () => setStill(media.matches);
    media.addEventListener('change', follow);
    return () => media.removeEventListener('change', follow);
  }, []);
  return still;
}

/** Tap on the right to go on, on the left to go back, press and hold to pause. */
function useTaps(pause: (reason: PauseReason, on: boolean) => void, onTap: (step: 1 | -1) => void) {
  const press = useRef<{ timer: ReturnType<typeof setTimeout>; held: boolean } | null>(null);
  const release = () => {
    const was = press.current;
    press.current = null;
    if (!was) return null;
    clearTimeout(was.timer);
    if (was.held) pause('hold', false);
    return was;
  };
  return {
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const timer = setTimeout(() => {
        press.current = { timer, held: true };
        pause('hold', true);
      }, HOLD_MS);
      press.current = { timer, held: false };
    },
    onPointerUp(e: PointerEvent<HTMLDivElement>) {
      if (release()?.held !== false) return;
      const box = e.currentTarget.getBoundingClientRect();
      onTap(tapStep(e.clientX - box.left, box.width));
    },
    onPointerCancel: () => void release(),
  };
}

function useStoryKeys(keys: {
  onStep: (step: 1 | -1) => void;
  onPause: () => void;
  onClose: () => void;
}): void {
  const { onStep, onPause, onClose } = keys;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') onStep(1);
      else if (e.key === 'ArrowLeft') onStep(-1);
      // On a button reached with the keyboard, space presses it.
      else if (e.key === ' ' && !(e.target as Element).matches('button:focus-visible')) {
        e.preventDefault();
        onPause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStep, onPause, onClose]);
}

function useShare(deck: StoryDeck, pause: (reason: PauseReason, on: boolean) => void) {
  const t = useT();
  const [sharing, setSharing] = useState(false);
  const share = async (index: number) => {
    const scene = deck.scenes[index];
    if (!scene) return;
    pause('share', true);
    setSharing(true);
    try {
      const blob = await toPng((ctx) => drawScene(ctx, deck, index, 1, 0));
      const name = `aske-stream-${deck.year}-${scene.id}.png`;
      if ((await shareImage(blob, name)) === 'downloaded') toast(t('stories.downloaded'));
    } catch (err) {
      console.error('Could not share a story', err);
      toast(t('stories.err.share'), 'error');
    } finally {
      setSharing(false);
      pause('share', false);
    }
  };
  return { sharing, share };
}

function useMute(music: RefObject<StoryMusic | null>) {
  const [muted, setMuted] = useState(() => usePlayer.getState().muted);
  const toggle = () => {
    music.current?.setMuted(!muted);
    setMuted(!muted);
  };
  return { muted, toggle };
}

/** For screen readers and keyboards, which cannot tap on a side of the picture. */
function HiddenSteps({ onStep }: { onStep: (step: 1 | -1) => void }) {
  const t = useT();
  return (
    <>
      <button className="sr-only" onClick={() => onStep(-1)}>
        {t('stories.previous')}
      </button>
      <button className="sr-only" onClick={() => onStep(1)}>
        {t('stories.next')}
      </button>
    </>
  );
}

interface Props {
  deck: StoryDeck;
  music: RefObject<StoryMusic | null>;
  inJam: boolean;
  onClose: () => void;
}

interface FrameProps extends ComponentProps<typeof StoryTop> {
  canvas: RefObject<HTMLCanvasElement | null>;
  label: string;
  taps: ReturnType<typeof useTaps>;
}

/** The picture, what can be tapped on it and the strip of buttons on top. */
function StoryFrame({ canvas, label, taps, ...top }: FrameProps) {
  return (
    <div className="stories-stage">
      <div className="stories-frame">
        <canvas
          ref={canvas}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          role="img"
          aria-label={label}
        />
        <div className="stories-taps" {...taps} onContextMenu={(e) => e.preventDefault()} />
        <StoryTop {...top} />
      </div>
    </div>
  );
}

export function StoryPlayer({ deck, music, inJam, onClose }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bars = useRef<HTMLDivElement>(null);
  const still = useStill();
  const play = usePlayback({ deck, canvas, bars, still }, music);
  const { started, index, go, pause } = play;
  const count = deck.scenes.length;
  const label = deck.scenes[index]?.label ?? '';
  const step = (by: 1 | -1) => started && go(index + by);
  const taps = useTaps(pause, step);
  useStoryKeys({ onStep: step, onPause: play.togglePause, onClose });
  const { sharing, share } = useShare(deck, pause);
  const { muted, toggle } = useMute(music);

  return (
    <>
      <StoryFrame
        canvas={canvas}
        label={label}
        taps={taps}
        bars={bars}
        count={count}
        started={started}
        muted={inJam ? null : muted}
        sharing={sharing}
        onMute={toggle}
        onShare={() => void share(index)}
        onClose={onClose}
      />
      <p className="sr-only" aria-live="polite">
        {started ? label : ''}
      </p>
      {started && <HiddenSteps onStep={step} />}
      <StoryActions
        started={started}
        last={index === count - 1}
        still={still}
        sharing={sharing}
        onStart={play.start}
        onShare={() => void share(count - 1)}
        onAgain={() => go(0)}
      />
    </>
  );
}
