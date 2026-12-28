import {
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from 'react';
import { fitScale } from '../../study/dial';
import '../../timeRing.css';

const RADIUS = 130;
const LENGTH = 2 * Math.PI * RADIUS;
/** Room for the content inside the circle, as a share of the ring's width. */
const FIT_WIDTH = 0.7;
const FIT_HEIGHT = 0.6;

interface TimeRingProps {
  /** Painted part of the turn, 0 to 1, clockwise from the top. */
  fraction: number;
  /** Full turns below the arc. */
  laps?: number;
  size: 'setup' | 'focus';
  /** Draws a knob at the end of the arc; these props make it interactive. */
  knob?: HTMLAttributes<HTMLDivElement>;
  children: ReactNode;
}

/** Shrinks the content when large system text would push it over the ring. */
function useFit(ring: RefObject<HTMLDivElement | null>, content: RefObject<HTMLDivElement | null>) {
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const outer = ring.current;
    const inner = content.current;
    if (!outer || !inner) return;
    const observer = new ResizeObserver(() => {
      const width = outer.clientWidth;
      setScale(
        Math.min(
          fitScale(width * FIT_WIDTH, inner.offsetWidth),
          fitScale(width * FIT_HEIGHT, inner.offsetHeight),
        ),
      );
    });
    observer.observe(outer);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [ring, content]);
  return scale;
}

export function TimeRing({ fraction, laps = 0, size, knob, children }: TimeRingProps) {
  const ringRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const scale = useFit(ringRef, contentRef);
  const painted = Math.min(1, Math.max(0, fraction));
  const angle = painted * 2 * Math.PI;
  // Position of the knob, in % of the ring (the SVG is 300 units wide).
  const radius = (RADIUS / 300) * 100;

  return (
    <div className={`time-ring time-ring-${size}`} ref={ringRef}>
      <svg className="time-ring-svg" viewBox="0 0 300 300" aria-hidden="true">
        <circle className="time-ring-track" cx="150" cy="150" r={RADIUS} />
        {laps > 0 && <circle className="time-ring-laps" cx="150" cy="150" r={RADIUS} />}
        {painted > 0 && (
          <circle
            className="time-ring-arc"
            cx="150"
            cy="150"
            r={RADIUS}
            strokeDasharray={`${painted * LENGTH} ${LENGTH}`}
            transform="rotate(-90 150 150)"
          />
        )}
      </svg>
      {knob && (
        <div
          {...knob}
          className="time-ring-knob"
          style={{
            left: `${50 + radius * Math.sin(angle)}%`,
            top: `${50 - radius * Math.cos(angle)}%`,
          }}
        />
      )}
      <div className="time-ring-center">
        <div
          className="time-ring-content"
          ref={contentRef}
          style={{ transform: `scale(${scale})` }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
