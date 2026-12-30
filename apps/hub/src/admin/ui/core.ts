// Browser code shipped as text. String.raw keeps backslashes; it must not contain backticks.
const BASE = String.raw`'use strict';
(() => {
  const byId = (id) => document.getElementById(id);
  const nf = new Intl.NumberFormat('es');
  const fmt = {
    num: (n) => nf.format(Math.round(n * 10) / 10),
    date: (ms) => new Date(ms).toLocaleDateString('es'),
    time: (ms) => new Date(ms).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }),
    month: (key) => new Date(key + '-15').toLocaleDateString('es', { month: 'short', year: '2-digit' }),
    day: (key) => key.slice(8) + '/' + key.slice(5, 7),
    percent: (ratio) => Math.round(ratio * 100) + ' %',
    feature: (id) => FEATURES[id] || id,
    area: (id) => AREAS[id] || id,
    cause: (id) => CAUSES[id] || id,
    value: (id) => VALUES[id] || id,
  };
  const FEATURES = { radio: 'Radio', podcast: 'Podcasts', jam_host: 'Crear Jam',
    jam_join: 'Unirse a Jam', study: 'Modo estudio', youtube_download: 'Descargas de YouTube',
    similar: 'Encender parecidas', similar_saved: 'Guardar una recomendada', mix: 'Escuchar un mix',
    share: 'Compartir fuera', widget: 'Widgets', android_auto: 'Android Auto' };
  const AREAS = { play: 'Reproducir', download: 'Descargar', save: 'Guardar' };
  const CAUSES = { offline: 'Sin conexión', network: 'Red', auth: 'Permiso',
    not_found: 'No encontrado', storage_full: 'Almacenamiento lleno', format: 'Formato', youtube_changed: 'YouTube cambió', other: 'Otro' };
  const VALUES = { android: 'Android', web: 'Web', windows: 'Windows', macos: 'macOS', linux: 'Linux',
    ios: 'iOS', chromeos: 'ChromeOS', other: 'Otro', webview: 'App (WebView)', chrome: 'Chrome',
    firefox: 'Firefox', safari: 'Safari', edge: 'Edge', samsung: 'Samsung Internet',
    device: 'Este dispositivo', drive: 'Google Drive', cloudflare: 'Cloudflare',
    es: 'Castellano', en: 'Inglés', eu: 'Euskera' };

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  }

  function card(title, body, size) {
    const box = el('section', null, 'card' + (size ? ' ' + size : ''));
    box.append(el('h3', title), body || el('div', 'Sin datos', 'empty'));
    return box;
  }

  function compareBadge(compare, lowerIsBetter) {
    const { current, previous } = compare;
    if (current === previous) return el('span', '= igual', 'badge');
    const up = current > previous;
    const change = previous === 0 ? 'nuevo' : fmt.percent(Math.abs(current - previous) / previous);
    const good = up !== Boolean(lowerIsBetter);
    const badge = el('span', (up ? '▲ ' : '▼ ') + change, 'badge ' + (good ? 'good' : 'bad'));
    badge.title = 'Antes: ' + fmt.num(previous);
    return badge;
  }

  function compareRows(a, b) {
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a).localeCompare(String(b), 'es', { numeric: true });
  }

  function tableRow(columns, row, onRow) {
    const tr = el('tr');
    for (const col of columns) {
      const td = el('td', null, col.num ? 'num' : '');
      td.append(col.render ? col.render(row) : String(col.value(row)));
      tr.append(td);
    }
    if (!onRow) return tr;
    tr.className = 'clickable';
    tr.tabIndex = 0;
    tr.addEventListener('click', () => onRow(row));
    tr.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      onRow(row);
    });
    return tr;
  }

  function tableHead(columns, sort, redraw) {
    const tr = el('tr');
    columns.forEach((col, index) => {
      const th = el('th', null, col.num ? 'num' : '');
      th.scope = 'col';
      const button = el('button', col.label);
      button.type = 'button';
      button.addEventListener('click', () => {
        sort.dir = sort.index === index ? -sort.dir : col.num ? -1 : 1;
        sort.index = index;
        for (const other of tr.children) other.removeAttribute('aria-sort');
        th.setAttribute('aria-sort', sort.dir > 0 ? 'ascending' : 'descending');
        redraw();
      });
      th.append(button);
      tr.append(th);
    });
    return tr;
  }

  /** columns: [{ label, value(row), render?(row), num? }]. The returned node has setRows(rows). */
  function table(columns, rows, onRow) {
    const box = el('div');
    const scroll = el('div', null, 'scroll');
    const empty = el('div', 'Sin datos', 'empty');
    const tbody = el('tbody');
    const sort = { index: -1, dir: 1 };
    let current = rows;
    const redraw = () => {
      const col = columns[sort.index];
      const sorted = col
        ? [...current].sort((a, b) => sort.dir * compareRows(col.value(a), col.value(b)))
        : current;
      tbody.replaceChildren(...sorted.map((row) => tableRow(columns, row, onRow)));
      scroll.hidden = current.length === 0;
      empty.hidden = current.length > 0;
    };
    const thead = el('thead');
    thead.append(tableHead(columns, sort, redraw));
    const node = el('table');
    node.append(thead, tbody);
    scroll.append(node);
    box.append(scroll, empty);
    box.setRows = (next) => { current = next; redraw(); };
    redraw();
    return box;
  }
`;

const CHARTS = String.raw`
  const state = { stats: null, charts: [], userCharts: [], inUser: false, request: 0 };
  const shade = (alpha) => 'rgba(245, 165, 36, ' + alpha + ')';
  const SHADES = [1, 0.7, 0.48, 0.32, 0.2, 0.85, 0.58, 0.4].map(shade);

  function destroyCharts(list) {
    for (const item of list.splice(0)) item.destroy();
  }

  function dataset(spec, series, index) {
    if (spec.type === 'doughnut') {
      return { data: series.data, backgroundColor: SHADES, borderColor: '#1a150d' };
    }
    const color = SHADES[index];
    return { label: series.label, data: series.data, borderColor: color,
      backgroundColor: spec.type === 'line' ? shade(spec.stacked ? 0.55 - index * 0.17 : 0.14) : color,
      fill: spec.type === 'line', tension: 0.3, pointRadius: 2, borderWidth: 2,
      yAxisID: spec.dualAxis && index > 0 ? 'y2' : 'y' };
  }

  function scales(spec) {
    if (spec.type === 'doughnut') return {};
    const grid = { color: 'rgba(58, 46, 24, 0.7)' };
    const stacked = Boolean(spec.stacked);
    const out = {
      x: { grid, stacked: stacked && spec.type === 'bar' },
      y: { grid, stacked, beginAtZero: true, ticks: { precision: 0 } },
    };
    if (spec.dualAxis) {
      out.y2 = { position: 'right', beginAtZero: true, grid: { display: false }, ticks: { precision: 0 } };
    }
    return out;
  }

  /** spec: { type, labels, series: [{ label, data }], stacked?, dualAxis? }. Returns null without data. */
  function chart(spec) {
    if (!spec.series.some((s) => s.data.some((v) => v > 0))) return null;
    const box = el('div', null, 'plot');
    const canvas = el('canvas');
    box.append(canvas);
    const legend = spec.type === 'doughnut' || spec.series.length > 1;
    const instance = new window.Chart(canvas, {
      type: spec.type,
      data: { labels: spec.labels, datasets: spec.series.map((s, i) => dataset(spec, s, i)) },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: spec.type === 'doughnut' ? {} : { mode: 'index', intersect: false },
        scales: scales(spec),
        plugins: { legend: { display: legend, position: 'bottom', labels: { boxWidth: 12 } } },
      },
    });
    (state.inUser ? state.userCharts : state.charts).push(instance);
    return box;
  }
`;

const USER = String.raw`
  function facts(rows) {
    const list = el('dl', null, 'facts');
    for (const [term, value] of rows) list.append(el('dt', term), el('dd', value));
    return list;
  }

  function deviceName(device) {
    if (!device) return '—';
    const os = (fmt.value(device.os) + ' ' + device.osVersion).trim();
    return device.model ? device.model + ' · ' + os : os;
  }

  function setupFacts(s) {
    if (!s) return [];
    const yes = (on) => (on ? 'Sí' : 'No');
    return [['Canciones en el dispositivo', fmt.num(s.songs.device)], ['Canciones en Google Drive', fmt.num(s.songs.drive)],
      ['Canciones en Cloudflare', fmt.num(s.songs.cloudflare)], ['Canciones sin conexión', fmt.num(s.offlineSongs)],
      ['Transición', s.crossfadeSeconds ? s.crossfadeSeconds + ' s' : 'No'],
      ['Mixes', yes(s.mixes)], ['Aprende sus gustos', yes(s.learning)]];
  }

  const RANGES = [30, 90];

  /** Minutes day by day, with buttons to choose how many days. */
  function dailyMinutes(days) {
    if (!days) return card('Minutos día a día', el('div', 'No ha aceptado enviar los datos por día.', 'empty'), 'wide');
    const body = el('div');
    const buttons = el('div', null, 'ranges');
    const plot = el('div');
    let drawn = null;
    const draw = (count) => {
      const shown = days.slice(-count);
      if (drawn) {
        state.userCharts.splice(state.userCharts.indexOf(drawn), 1);
        drawn.destroy();
      }
      const before = state.userCharts.length;
      const wasInUser = state.inUser;
      state.inUser = true;
      const node = chart({ type: 'bar', labels: shown.map((d) => fmt.day(d.day)),
        series: [{ label: 'Minutos', data: shown.map((d) => d.minutes) }] });
      state.inUser = wasInUser;
      drawn = state.userCharts.length > before ? state.userCharts[before] : null;
      const total = (key) => shown.reduce((sum, d) => sum + d[key], 0);
      plot.replaceChildren(node || el('div', 'Sin música en estos días', 'empty'), el('div',
        fmt.num(total('minutes')) + ' min en ' + shown.filter((d) => d.minutes > 0).length + ' días con música · '
        + fmt.num(total('plays')) + ' reproducciones · ' + fmt.num(total('skipped')) + ' saltadas · '
        + fmt.num(total('offlineMinutes')) + ' min sin conexión', 'kpi-note'));
      for (const button of buttons.children) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.days) === count));
      }
    };
    for (const count of RANGES) {
      const button = el('button', count + ' días');
      button.type = 'button';
      button.dataset.days = count;
      button.addEventListener('click', () => draw(count));
      buttons.append(button);
    }
    body.append(buttons, plot);
    draw(RANGES[0]);
    return card('Minutos día a día', body, 'wide');
  }

  function profileFacts(user) {
    const rows = [['Alta', fmt.date(user.firstSeen)], ['Último envío', fmt.date(user.lastSeen) + ' ' + fmt.time(user.lastSeen)],
      ['Plataforma', fmt.value(user.platform)], ['Versión de la app', user.appVersion]];
    const p = user.profile;
    if (!p) return facts([...rows, ['Perfil', 'Sin permiso ampliado']]);
    const browser = (fmt.value(p.device.browser) + ' ' + p.device.browserVersion).trim();
    return facts([...rows, ['Dispositivo', deviceName(p.device)], ['Navegador', browser], ...setupFacts(p.setup),
      ['Idioma', fmt.value(p.language)], ['Guarda en', p.homes.map(fmt.value).join(', ')],
      ['Canciones', fmt.num(p.tracks)], ['Playlists', fmt.num(p.playlists)],
      ['Grupos', fmt.num(p.groups)]]);
  }

  function songName(title, artist) {
    const box = el('div', null, 'name');
    const text = el('div', title);
    if (artist !== undefined) text.append(el('span', artist, 'sub'));
    const art = el('span', '♪', 'art');
    art.setAttribute('aria-hidden', 'true');
    box.append(art, text);
    return box;
  }

  function userCards(user) {
    const hours = user.habits ? user.habits.hours : [];
    const uses = user.habits ? Object.entries(user.habits.features) : [];
    const plays = { label: 'Reproducciones', value: (r) => r.plays, num: true };
    return [
      dailyMinutes(user.days),
      card('Perfil', profileFacts(user)),
      card('Minutos en 6 meses', chart({ type: 'bar', labels: user.history.map((h) => fmt.month(h.month)),
        series: [{ label: 'Minutos', data: user.history.map((h) => h.minutes) }] })),
      card('Canciones más escuchadas', table([
        { label: 'Canción', value: (r) => r.title, render: (r) => songName(r.title, r.artist) }, plays,
      ], user.topTracks)),
      card('Artistas más escuchados', table([
        { label: 'Artista', value: (r) => r.artist }, plays,
      ], user.topArtists)),
      card('Escucha por hora (minutos)', chart({ type: 'bar', labels: hours.map((_, h) => h + ' h'),
        series: [{ label: 'Minutos', data: hours }] })),
      card('Funciones usadas', table([
        { label: 'Función', value: (r) => fmt.feature(r[0]) },
        { label: 'Usos', value: (r) => r[1], num: true },
      ], uses)),
      card('Fallos de los últimos 30 días', table([
        { label: 'Qué falló', value: (r) => fmt.area(r[0]) },
        { label: 'Veces', value: (r) => r[1], num: true },
      ], Object.entries(user.errors30d))),
    ];
  }

  function openUser(user) {
    destroyCharts(state.userCharts);
    byId('user-title').textContent = 'Usuario ' + user.label;
    const grid = el('div', null, 'grid');
    state.inUser = true;
    try {
      grid.append(...userCards(user));
    } finally {
      state.inUser = false;
    }
    byId('user-body').replaceChildren(grid);
    const dialog = byId('user');
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
`;

const APP = String.raw`
  const STORAGE_KEY = 'aske-admin-key';
  const MESSAGES = {
    401: 'La clave no es correcta. Vuelve a escribirla.',
    429: 'Demasiados intentos fallidos. Espera una hora y prueba otra vez.',
    503: 'El panel está desactivado: falta configurar ADMIN_KEY en el servidor.',
  };

  function currentTab() {
    const id = location.hash.slice(1);
    return Object.prototype.hasOwnProperty.call(A.tabs || {}, id) ? id : 'resumen';
  }

  function render() {
    destroyCharts(state.charts);
    const content = byId('content');
    content.replaceChildren();
    if (!state.stats) return;
    const tab = currentTab();
    for (const link of byId('tabs').children) {
      if (link.dataset.tab === tab) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const grid = el('div', null, 'grid');
    content.append(grid);
    A.tabs[tab](state.stats, grid);
  }

  function show(loggedIn, message) {
    byId('login').hidden = loggedIn;
    byId('controls').hidden = !loggedIn;
    byId('tabs').hidden = !loggedIn;
    byId('status').textContent = message;
  }

  function reset() {
    state.stats = null;
    byId('user').close();
    render();
  }

  function logout(message) {
    state.request++;
    sessionStorage.removeItem(STORAGE_KEY);
    reset();
    show(false, message);
  }

  async function fetchStats(key) {
    const month = byId('month').value;
    const query = month ? '?month=' + encodeURIComponent(month) : '';
    const res = await fetch('/hub/v1/admin/stats' + query, {
      headers: { Authorization: 'Bearer ' + key },
      cache: 'no-store',
    });
    if (MESSAGES[res.status]) return { denied: MESSAGES[res.status] };
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return { stats: await res.json() };
  }

  async function load() {
    const mine = ++state.request;
    const key = sessionStorage.getItem(STORAGE_KEY);
    if (!key) return logout('');
    reset();
    byId('status').textContent = 'Cargando…';
    try {
      const result = await fetchStats(key);
      if (mine !== state.request) return;
      if (result.denied) return logout(result.denied);
      state.stats = result.stats;
      byId('month').value = result.stats.month;
      byId('updated').textContent = 'Actualizado ' + fmt.time(result.stats.generatedAt);
      show(true, '');
      render();
    } catch (err) {
      if (mine !== state.request) return;
      // The browser console is the only place this page can leave the technical detail.
      console.error(err);
      show(true, 'No se han podido mostrar los datos. Revisa la conexión y recarga la página.');
    }
  }

  function start() {
    window.Chart.defaults.color = '#b3a488';
    byId('login').addEventListener('submit', (event) => {
      event.preventDefault();
      sessionStorage.setItem(STORAGE_KEY, byId('key').value.trim());
      byId('key').value = '';
      load();
    });
    byId('month').addEventListener('change', load);
    byId('logout').addEventListener('click', () => logout(''));
    byId('user-close').addEventListener('click', () => byId('user').close());
    byId('user').addEventListener('close', () => destroyCharts(state.userCharts));
    window.addEventListener('hashchange', render);
    load();
  }

  const A = { el, card, compareBadge, table, chart, fmt, state, openUser, songName, deviceName };
  window.AskeAdmin = A;
  // Deferred scripts all run before this event, so tabs.js has registered its tabs by then.
  document.addEventListener('DOMContentLoaded', start);
})();
`;

export const CORE_JS = BASE + CHARTS + USER + APP;
