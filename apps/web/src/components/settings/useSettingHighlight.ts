import { useEffect, type RefObject } from 'react';
import { SETTINGS_ITEMS } from '../../settings/registry';

const FLASH_MS = 2000;
const USER_EVENTS = ['pointerdown', 'wheel', 'keydown'] as const;

function scrollToTarget(target: Element): void {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // A panel taller than half the screen is read from its top.
  const tall = target.getBoundingClientRect().height > window.innerHeight / 2;
  target.scrollIntoView({ block: tall ? 'start' : 'center', behavior: calm ? 'auto' : 'smooth' });
}

/** Marks a setting for a moment and keeps it in view while the panels above it load. */
function flash(target: Element, page: Element): () => void {
  const observer = new ResizeObserver(() => scrollToTarget(target));
  // Once the person moves on their own, the screen is theirs.
  const release = () => observer.disconnect();
  USER_EVENTS.forEach((name) => window.addEventListener(name, release, { passive: true }));
  target.setAttribute('data-flash', '');
  scrollToTarget(target);
  observer.observe(page);
  const stop = () => {
    release();
    USER_EVENTS.forEach((name) => window.removeEventListener(name, release));
    target.removeAttribute('data-flash');
  };
  const timer = setTimeout(stop, FLASH_MS);
  return () => {
    clearTimeout(timer);
    stop();
  };
}

/** Takes the person to the setting they picked in the search (`?item=<id>`). */
export function useSettingHighlight(page: RefObject<HTMLElement | null>, itemId: string | null) {
  useEffect(() => {
    const anchor = SETTINGS_ITEMS.find((item) => item.id === itemId)?.anchor;
    if (!anchor) return;
    let stop: (() => void) | undefined;
    // Next frame: the app scrolls a new screen to the top after this effect has run.
    const frame = requestAnimationFrame(() => {
      const element = document.getElementById(anchor);
      if (element && page.current) {
        stop = flash(element.closest('.setting') ?? element, page.current);
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      stop?.();
    };
  }, [page, itemId]);
}
