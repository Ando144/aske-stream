import { useT, useI18n, type Language, type MessageKey, type Translate } from '../../i18n';
import {
  formatHour,
  knownValues,
  peakIndex,
  splitMinutes,
  tickIndices,
} from '../../stats/chartScale';
import type { Insights } from '../../stats/insights';
import type { RecapPeriod } from '../../stats/recap';
import { StatTrackArt } from '../art/StatTrackArt';
import { ArtistArt } from './ArtistArt';
import { BarChart, type Bar } from './BarChart';
import { periodLabel } from './PeriodPicker';
import { TopList } from './TopList';

interface Props {
  insights: Insights;
  period: RecapPeriod;
}

const monthShort = (t: Translate, month: number) => t(`insights.month.${month}` as MessageKey);

function duration(t: Translate, total: number): string {
  const { hours, minutes } = splitMinutes(total);
  return hours
    ? t('insights.hoursMinutes', { hours, minutes })
    : t('insights.minutes', { minutes });
}

function seriesBars(
  t: Translate,
  language: Language,
  { insights, period }: Props,
): { bars: Bar[]; ticks: number[] } {
  const values = knownValues(insights.series, insights.firstRecordAt, Date.now());
  const bars = insights.series.map(({ key }, i) => {
    const [year = 0, month = 0, day] = key.split('-').map(Number);
    const value = values[i] ?? null;
    if (day === undefined) {
      const name = periodLabel(language, { kind: 'month', year, month });
      return { tick: monthShort(t, month), name, value };
    }
    const name = t('insights.dayMonth', { day, month: monthShort(t, month) });
    return { tick: String(day), name, value };
  });
  const ticks = tickIndices(period.kind === 'year' ? 'month' : 'day', bars.length);
  return { bars, ticks };
}

function Comparison({ insights, period }: Props) {
  const t = useT();
  if (!insights.previous) return null;
  const pct = insights.previous.changePct;
  const way = pct > 0 ? 'more' : pct < 0 ? 'less' : 'same';
  return (
    <p className="muted">
      {t(`insights.${way}.${period.kind}` as MessageKey, { pct: Math.abs(pct) })}
    </p>
  );
}

function Since({ insights }: { insights: Insights }) {
  const t = useT();
  if (!insights.partial || insights.firstRecordAt === null) return null;
  const first = new Date(insights.firstRecordAt);
  const date = t('insights.date', {
    day: first.getDate(),
    month: monthShort(t, first.getMonth() + 1),
    year: first.getFullYear(),
  });
  return <p className="faint small">{t('insights.since', { date })}</p>;
}

function Evolution(props: Props) {
  const t = useT();
  const language = useI18n((s) => s.language);
  const { insights, period } = props;
  const { bars, ticks } = seriesBars(t, language, props);
  const average = insights.averageMinutes
    ? duration(t, insights.averageMinutes)
    : t('insights.underMinute');
  return (
    <section className="panel insight">
      <h2 className="section-title">{t('insights.evolution')}</h2>
      <p className="insight-lead">{t('insights.average', { time: average })}</p>
      <Comparison {...props} />
      <BarChart
        title={t(period.kind === 'year' ? 'insights.perMonth' : 'insights.perDay')}
        bars={bars}
        ticks={ticks}
        format={(value) => duration(t, value)}
      />
      <Since insights={insights} />
    </section>
  );
}

function Clock({ insights }: { insights: Insights }) {
  const t = useT();
  const hour = peakIndex(insights.hours);
  const weekday = peakIndex(insights.weekdays);
  const hourBars = insights.hours.map((value, i) => ({
    tick: String(i),
    name: formatHour(i),
    value,
  }));
  const dayBars = insights.weekdays.map((value, i) => ({
    tick: t(`insights.weekday.${i}` as MessageKey),
    name: t(`insights.weekdayName.${i}` as MessageKey),
    value,
  }));
  const format = (value: number) => duration(t, value);
  return (
    <section className="panel insight">
      <h2 className="section-title">{t('insights.when')}</h2>
      {hour >= 0 && weekday >= 0 && (
        <p className="insight-lead">
          {t('insights.peak', {
            day: t(`insights.onWeekday.${weekday}` as MessageKey),
            hour: formatHour(hour),
          })}
        </p>
      )}
      <BarChart
        title={t('insights.byHour')}
        bars={hourBars}
        ticks={tickIndices('hour', hourBars.length)}
        format={format}
      />
      <BarChart
        title={t('insights.byWeekday')}
        bars={dayBars}
        ticks={tickIndices('weekday', dayBars.length)}
        format={format}
      />
    </section>
  );
}

function Discoveries({ found }: { found: Insights['discoveries'] }) {
  const t = useT();
  return (
    <section className="panel insight">
      <h3 className="section-title">{t('insights.discoveries')}</h3>
      {found ? (
        <>
          <p className="insight-lead">{t('insights.newTracks', { count: found.tracks })}</p>
          {found.artists > 0 && (
            <p className="insight-lead">{t('insights.newArtists', { count: found.artists })}</p>
          )}
          {found.topArtist && (
            <div className="row">
              <ArtistArt artist={found.topArtist} />
              <span className="grow">{t('insights.newTop', { artist: found.topArtist })}</span>
            </div>
          )}
        </>
      ) : (
        <p className="muted">{t('insights.noDiscoveries')}</p>
      )}
    </section>
  );
}

function Tops({ insights }: { insights: Insights }) {
  const t = useT();
  const unknown = t('stats.unknownArtist');
  const songs = insights.recap.topTracks.map((x) => ({
    key: `${x.title}|${x.artist}`,
    name: x.title,
    sub: x.artist || unknown,
    art: <StatTrackArt title={x.title} artist={x.artist} />,
    plays: x.plays,
    minutes: x.minutes,
  }));
  const artists = insights.recap.topArtists.map((x) => ({
    key: x.artist,
    name: x.artist,
    art: <ArtistArt artist={x.artist} />,
    plays: x.plays,
    minutes: x.minutes,
  }));
  const albums = insights.topAlbums.map((x) => ({
    key: `${x.album}|${x.artist}`,
    name: x.album,
    sub: x.artist || unknown,
    art: <ArtistArt artist={x.artist} album={x.album} />,
    plays: x.plays,
    minutes: x.minutes,
  }));
  return (
    <div className="insight-tops">
      <TopList title={t('stats.card.topTracks')} rows={songs} />
      <TopList title={t('stats.card.topArtists')} rows={artists} />
      <TopList title={t('insights.topAlbums')} rows={albums} />
    </div>
  );
}

function Listened({ insights }: { insights: Insights }) {
  const t = useT();
  return (
    <>
      <h2 className="section-title">{t('insights.what')}</h2>
      <Tops insights={insights} />
      <Discoveries found={insights.discoveries} />
    </>
  );
}

/** The detailed statistics of a month or a year: evolution, when and what. */
export function InsightsSections(props: Props) {
  return (
    <>
      <Evolution {...props} />
      <Clock insights={props.insights} />
      <Listened insights={props.insights} />
    </>
  );
}
