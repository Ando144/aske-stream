import { useRef, useState, type KeyboardEvent } from 'react';
import { useT } from '../../i18n';
import { barFraction, niceMax } from '../../stats/chartScale';

export interface Bar {
  /** Short label under the bar. */
  tick: string;
  /** Full name, for the value shown and for screen readers. */
  name: string;
  /** null = not known (still to come, or before the history began). */
  value: number | null;
}

interface Props {
  title: string;
  bars: Bar[];
  /** Indices of the bars that show their tick. */
  ticks: number[];
  format: (value: number) => string;
}

const TOP = 18;
const PLOT = 110;
const BASE = TOP + PLOT;
const HEIGHT = BASE + 18;
/** A known zero still leaves a mark, unlike a day that is not known. */
const ZERO_MARK = 2;

/** One tab stop for the whole chart; the arrows move between the bars that have a value. */
function useBarFocus(bars: Bar[]) {
  const [selected, setSelected] = useState<number | null>(null);
  const nodes = useRef<(SVGGElement | null)[]>([]);
  const known = bars.flatMap((bar, i) => (bar.value === null ? [] : [i]));
  const tabStop = selected ?? known[0];

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const at = known.indexOf(index);
    const moves: Record<string, number> = {
      ArrowLeft: at - 1,
      ArrowRight: at + 1,
      Home: 0,
      End: known.length - 1,
    };
    const to = moves[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const target = known[to];
    if (target !== undefined) nodes.current[target]?.focus();
  };

  return { selected, setSelected, nodes, tabStop, onKeyDown };
}

function ChartTable({ title, bars, format }: Omit<Props, 'ticks'>) {
  const t = useT();
  return (
    <div className="sr-only">
      <table>
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">{t('insights.table.when')}</th>
            <th scope="col">{t('insights.table.time')}</th>
          </tr>
        </thead>
        <tbody>
          {bars.map(
            (bar) =>
              bar.value !== null && (
                <tr key={bar.name}>
                  <th scope="row">{bar.name}</th>
                  <td>{format(bar.value)}</td>
                </tr>
              ),
          )}
        </tbody>
      </table>
    </div>
  );
}

interface ShapeProps {
  index: number;
  /** Width of the room of each bar, in percent. */
  slot: number;
  height: number;
  label: string;
  zero: boolean;
  focus: ReturnType<typeof useBarFocus>;
}

/** One bar, with a touch area as tall as the chart. */
function BarShape({ index, slot, height, label, zero, focus }: ShapeProps) {
  return (
    <g
      ref={(node) => {
        focus.nodes.current[index] = node;
      }}
      className={`bar${focus.selected === index ? ' on' : ''}${zero ? ' zero' : ''}`}
      role="button"
      tabIndex={focus.tabStop === index ? 0 : -1}
      aria-label={label}
      onClick={() => focus.setSelected(index)}
      onFocus={() => focus.setSelected(index)}
      onKeyDown={(event) => focus.onKeyDown(event, index)}
    >
      <rect className="bar-hit" x={`${index * slot}%`} y={0} width={`${slot}%`} height={BASE} />
      <rect
        className="bar-fill"
        x={`${(index + 0.15) * slot}%`}
        y={BASE - height}
        width={`${slot * 0.7}%`}
        height={height}
        rx={2}
      />
    </g>
  );
}

function Ticks({ bars, ticks }: Pick<Props, 'bars' | 'ticks'>) {
  return ticks.map((i) => (
    <text
      key={i}
      className={`bar-tick${bars[i]?.value === null ? ' unknown' : ''}`}
      x={`${((i + 0.5) * 100) / bars.length}%`}
      y={HEIGHT - 4}
      textAnchor="middle"
      aria-hidden
    >
      {bars[i]?.tick}
    </text>
  ));
}

export function BarChart({ title, bars, ticks, format }: Props) {
  const t = useT();
  const focus = useBarFocus(bars);
  const max = niceMax(Math.max(0, ...bars.map((bar) => bar.value ?? 0)));
  const slot = 100 / bars.length;
  const chosen = focus.selected === null ? undefined : bars[focus.selected];
  const readout =
    chosen && chosen.value !== null
      ? t('insights.value', { name: chosen.name, value: format(chosen.value) })
      : t('insights.pick');

  return (
    <figure className="bar-chart">
      <figcaption>{title}</figcaption>
      <p className={`bar-readout${chosen ? '' : ' hint'}`}>{readout}</p>
      <svg width="100%" height={HEIGHT} role="group" aria-label={title}>
        <line className="bar-grid" x1="0" x2="100%" y1={TOP} y2={TOP} />
        <line className="bar-grid" x1="0" x2="100%" y1={BASE} y2={BASE} />
        <text className="bar-scale" x="100%" y={TOP - 5} textAnchor="end" aria-hidden>
          {format(max)}
        </text>
        {bars.map(
          (bar, i) =>
            bar.value !== null && (
              <BarShape
                key={bar.name}
                index={i}
                slot={slot}
                height={Math.max(ZERO_MARK, barFraction(bar.value, max) * PLOT)}
                label={t('insights.value', { name: bar.name, value: format(bar.value) })}
                zero={!bar.value}
                focus={focus}
              />
            ),
        )}
        <Ticks bars={bars} ticks={ticks} />
      </svg>
      <ChartTable title={title} bars={bars} format={format} />
    </figure>
  );
}
