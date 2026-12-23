import { CalendarDays, Sun } from 'lucide-react';
import { artColors } from '../../lib/generatedArt';
import type { MixKind } from '../../mixes/types';
import '../../art.css';

const ICONS = { daily: Sun, weekly: CalendarDays };

/** Amber picture of a mix; without a size it fills its parent. */
export function MixArt({ kind, size }: { kind: MixKind; size?: number }) {
  const { from, to, angle, ink } = artColors(`mix:${kind}`);
  const Icon = ICONS[kind];
  return (
    <div
      className="gen-art"
      style={{
        background: `linear-gradient(${angle}deg, ${from}, ${to})`,
        color: ink,
        ...(size ? { width: size, height: size } : null),
      }}
      aria-hidden
    >
      <Icon />
    </div>
  );
}
