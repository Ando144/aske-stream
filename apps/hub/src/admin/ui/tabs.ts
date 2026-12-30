import { USERS_TAB } from './tabsUsers';

// Browser code shipped as text. String.raw keeps backslashes; it must not contain backticks.
const OVERVIEW = String.raw`'use strict';
(() => {
  const A = window.AskeAdmin;
  const { el, card, table, chart, fmt } = A;

  function kpi(title, value, compare, options) {
    const body = el('div');
    body.append(el('div', fmt.num(value), 'kpi-value'));
    if (compare) body.append(A.compareBadge(compare, options && options.lowerIsBetter));
    if (options && options.note) body.append(el('div', options.note, 'kpi-note'));
    return card(title, body, 'kpi');
  }

  function counts(type, items, label) {
    return chart({ type, labels: items.map((i) => label(i.name)),
      series: [{ label: 'Personas', data: items.map((i) => i.installs) }] });
  }

  function dailyCard(daily) {
    const last = daily.slice(-30);
    return card('Día a día (30 días, quien lo comparte)', chart({ type: 'line', dualAxis: true,
      labels: last.map((d) => fmt.day(d.day)),
      series: [{ label: 'Minutos', data: last.map((d) => d.minutes) },
        { label: 'Personas que escuchan', data: last.map((d) => d.listeners) }] }), 'wide');
  }

  /** People out of a total: [[label, people]]. */
  function peopleTable(title, rows, total) {
    const items = rows.map(([label, people]) => ({ label, people }));
    return card(title, table([
      { label: 'De ' + fmt.num(total) + ' personas', value: (r) => r.label },
      { label: 'Personas', value: (r) => r.people, num: true },
      { label: 'Parte', value: (r) => r.people / total, num: true, render: (r) => fmt.percent(r.people / total) },
    ], total ? items : []));
  }

  function firstSteps(f) {
    return peopleTable('Primeros pasos', [['Tienen canciones', f.songs], ['Tienen playlists', f.playlists],
      ['Han escuchado algo (90 días)', f.listened], ['Han vuelto otro día', f.cameBack]], f.reporting);
  }

  function resumen(stats, box) {
    const o = stats.overview;
    const months = stats.timeline;
    box.append(
      kpi('Instalaciones', o.installs, null, { note: fmt.num(o.extended) + ' con datos ampliados' }),
      kpi('Activas 7 días', o.active7d),
      kpi('Activas 30 días', o.active30d),
      kpi('Activas en el mes', o.activeMonth.current, o.activeMonth),
      kpi('Instalaciones nuevas', o.newInstalls.current, o.newInstalls),
      kpi('Minutos escuchados', o.minutes.current, o.minutes),
      kpi('Reproducciones', o.plays.current, o.plays),
      kpi('Minutos por persona activa', o.avgMinutesPerActive.current, o.avgMinutesPerActive),
      card('Últimos 6 meses', chart({ type: 'line', dualAxis: true,
        labels: months.map((m) => fmt.month(m.month)),
        series: [{ label: 'Minutos', data: months.map((m) => m.minutes) },
          { label: 'Usuarios activos', data: months.map((m) => m.activeUsers) }] }), 'wide'),
      dailyCard(stats.daily),
      firstSteps(stats.firstSteps),
      card('Plataformas', counts('doughnut', stats.byPlatform, fmt.value)),
      card('Versiones de la app', counts('bar', stats.byVersion, String)),
    );
  }

  function nameColumn(label, title, artist) {
    return { label, value: title, render: (r) => A.songName(title(r), artist && artist(r)) };
  }

  function playsColumn(rows) {
    const max = Math.max(1, ...rows.map((r) => r.plays));
    return { label: 'Reproducciones', value: (r) => r.plays, num: true, render: (r) => {
      const cell = el('div', fmt.num(r.plays), 'ratio');
      const meter = el('div', null, 'meter');
      meter.style.width = (r.plays / max) * 100 + '%';
      cell.append(meter);
      return cell;
    } };
  }

  function spread(title, s, reporting) {
    if (!reporting) return card(title, null);
    const body = el('dl', null, 'facts');
    for (const [term, value] of [['Media', s.avg], ['Mediana', s.median], ['Máximo', s.max]]) {
      body.append(el('dt', term), el('dd', fmt.num(value)));
    }
    return card(title, body);
  }

  function habitCards(h) {
    const stat = (title, value) => {
      if (!h.reporting) return card(title, null, 'third');
      return card(title, el('div', value, 'kpi-value'), 'third');
    };
    return [
      card('Escucha por hora (minutos)', chart({ type: 'bar', labels: h.hours.map((_, i) => i + ' h'),
        series: [{ label: 'Minutos', data: h.hours }] })),
      card('Escucha por día (minutos)', chart({ type: 'bar', labels: ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
        series: [{ label: 'Minutos', data: h.weekdays }] })),
      stat('Sesión media', fmt.num(h.avgSessionMinutes) + ' min'),
      stat('Sesión más larga', fmt.num(h.longestSessionMinutes) + ' min'),
      stat('Escucha sin conexión', fmt.percent(h.offlineShare)),
    ];
  }

  function musica(stats, box) {
    const { topTracks, topArtists, habits } = stats.music;
    const listeners = { label: 'Personas', value: (r) => r.listeners, num: true };
    const lib = stats.library;
    box.append(
      card('Canciones más escuchadas', table([
        nameColumn('Canción', (r) => r.title, (r) => r.artist), playsColumn(topTracks), listeners,
      ], topTracks)),
      card('Artistas más escuchados', table([
        { label: 'Artista', value: (r) => r.artist }, playsColumn(topArtists), listeners,
      ], topArtists)),
      ...habitCards(habits),
      spread('Canciones en la biblioteca', lib.tracks, lib.reporting),
      spread('Playlists en la biblioteca', lib.playlists, lib.reporting),
      card('Canciones guardadas en cada sitio', chart({ type: 'bar',
        labels: Object.keys(stats.setup.songs).map(fmt.value),
        series: [{ label: 'Canciones', data: Object.values(stats.setup.songs) }] })),
      card('Dónde guardan la música', counts('doughnut', lib.homes, fmt.value), 'third'),
      card('Idioma', counts('doughnut', lib.languages, fmt.value), 'third'),
      card('Grupos por persona', counts('doughnut', lib.groups, String), 'third'),
    );
  }

  function funciones(stats, box) {
    const items = stats.features;
    const used = items.some((f) => f.uses.current || f.uses.previous || f.users);
    box.append(
      card('Usos: este mes frente al anterior', chart({ type: 'bar',
        labels: items.map((f) => fmt.feature(f.feature)),
        series: [{ label: fmt.month(stats.month), data: items.map((f) => f.uses.current) },
          { label: fmt.month(stats.previousMonth), data: items.map((f) => f.uses.previous) }] }), 'wide'),
      card('Por función', table([
        { label: 'Función', value: (f) => fmt.feature(f.feature) },
        { label: 'Personas', value: (f) => f.users, num: true },
        { label: 'Usos', value: (f) => f.uses.current, num: true, render: (f) => {
          const cell = el('span', fmt.num(f.uses.current));
          cell.append(A.compareBadge(f.uses));
          return cell;
        } },
        { label: 'Mes anterior', value: (f) => f.uses.previous, num: true },
      ], used ? items : []), 'wide'),
      peopleTable('Ajustes encendidos', [['Canciones sin conexión', stats.setup.offline],
        ['Transición entre canciones', stats.setup.crossfade], ['Mixes', stats.setup.mixes],
        ['Aprender sus gustos', stats.setup.learning]], stats.setup.reporting),
    );
  }

  function errores(stats, box) {
    const { byDay, byVersion, byCause } = stats.errors;
    const e = stats.overview.errors30d;
    const times = { label: 'Veces', value: (r) => r.count, num: true };
    box.append(
      kpi('Fallos en 30 días', e.current, e, { lowerIsBetter: true,
        note: fmt.num(e.previous) + ' en los 30 días anteriores' }),
      card('Fallos por día', chart({ type: 'line', stacked: true, labels: byDay.map((d) => fmt.day(d.day)),
        series: ['play', 'download', 'save'].map((k) => ({ label: fmt.area(k),
          data: byDay.map((d) => d[k]) })) }), 'wide'),
      card('Descargas y guardados que salen bien (30 días)', table([
        { label: 'Qué', value: (r) => fmt.area(r.kind) }, { label: 'Versión', value: (r) => r.appVersion },
        { label: 'Bien', value: (r) => r.ok, num: true }, { label: 'Fallos', value: (r) => r.failed, num: true },
        { label: 'Éxito', value: (r) => r.ok / (r.ok + r.failed), num: true,
          render: (r) => (r.ok + r.failed ? fmt.percent(r.ok / (r.ok + r.failed)) : '—') },
      ], stats.success), 'wide'),
      card('Por versión (30 días)', table([
        { label: 'Qué falló', value: (r) => fmt.area(r.kind) },
        { label: 'Versión', value: (r) => r.appVersion }, times,
      ], byVersion)),
      card('Por causa (30 días)', table([
        { label: 'Qué falló', value: (r) => fmt.area(r.area) },
        { label: 'Causa', value: (r) => fmt.cause(r.cause) }, times,
      ], byCause)),
    );
  }

  A.tabs = { resumen, musica, funciones, errores, counts };
})();
`;

export const TABS_JS = OVERVIEW + USERS_TAB;
