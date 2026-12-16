import { Hono } from 'hono';
import type { HubAppEnv } from '../env';

const HTML = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Aske Stream · Panel</title>
<link rel="stylesheet" href="/admin/app.css">
<script src="/admin/app.js" defer></script>
</head>
<body>
<h1>Aske Stream · Panel</h1>
<form id="login">
  <label for="key">Clave de administrador</label>
  <input id="key" type="password" autocomplete="off" required>
  <button type="submit">Entrar</button>
</form>
<div id="controls" hidden>
  <label for="month">Mes</label>
  <input id="month" type="month">
  <button id="logout" type="button">Salir</button>
</div>
<p id="status" role="status"></p>
<main id="content"></main>
</body>
</html>
`;

const CSS = `:root { color-scheme: dark; --amber: #f5a524; --bg: #100d08; --line: #3a2e18; }
body { background: var(--bg); color: #f4ead8; font: 15px/1.5 system-ui, sans-serif;
  max-width: 1100px; margin: 0 auto; padding: 16px; }
h1, h2 { color: var(--amber); }
[hidden] { display: none !important; }
form, #controls { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
input, button { background: #1c170e; color: inherit; border: 1px solid var(--line);
  border-radius: 8px; padding: 8px 12px; font: inherit; }
button { background: var(--amber); color: var(--bg); cursor: pointer; }
.scroll { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; }
th, td { text-align: left; vertical-align: top; padding: 6px 10px;
  border-bottom: 1px solid var(--line); }
th { color: var(--amber); }
`;

const JS = `'use strict';
const STORAGE_KEY = 'aske-admin-key';
const byId = (id) => document.getElementById(id);
const login = byId('login');
const controls = byId('controls');
const monthInput = byId('month');
const statusLine = byId('status');
const content = byId('content');
let requestNo = 0;

function el(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = String(text);
  return node;
}

function section(title, headers, rows) {
  const box = el('section');
  box.append(el('h2', title));
  if (rows.length === 0) {
    box.append(el('p', 'Sin datos.'));
    return box;
  }
  const table = el('table');
  const head = table.createTHead().insertRow();
  for (const header of headers) head.append(el('th', header));
  const body = table.createTBody();
  for (const cells of rows) {
    const row = body.insertRow();
    for (const cell of cells) row.append(el('td', cell));
  }
  const scroll = el('div');
  scroll.className = 'scroll';
  scroll.append(table);
  box.append(scroll);
  return box;
}

const date = (ms) => new Date(ms).toLocaleDateString('es');
const ERROR_NAMES = { play: 'Reproducir', download: 'Descargar', save: 'Guardar' };

function userRow(u) {
  return [
    // Numbers of erased installs are reused: the sign-up date tells two "Usuario N" apart.
    'Usuario ' + u.label + ' (desde ' + date(u.firstSeen) + ')',
    u.platform, u.appVersion, date(u.lastSeen), u.minutes, u.plays,
    u.topTracks.slice(0, 3).map((t) => t.title + ' · ' + t.artist).join(', '),
    u.topArtists.slice(0, 3).map((a) => a.artist).join(', '),
    u.history.map((h) => h.month + ': ' + h.minutes).join(', '),
  ];
}

function render(stats) {
  const t = stats.totals;
  content.replaceChildren(
    section('Totales', ['Instalaciones', 'Activas 7 días', 'Activas 30 días', 'Minutos', 'Reproducciones'],
      [[t.installs, t.active7d, t.active30d, t.minutes, t.plays]]),
    section('Por versión', ['Versión', 'Instalaciones'], t.byVersion.map((v) => [v.version, v.installs])),
    section('Por plataforma', ['Plataforma', 'Instalaciones'], t.byPlatform.map((p) => [p.platform, p.installs])),
    section('Canciones más escuchadas', ['Canción', 'Artista', 'Reproducciones', 'Personas'],
      stats.topTracks.map((s) => [s.title, s.artist, s.plays, s.listeners])),
    section('Artistas más escuchados', ['Artista', 'Reproducciones', 'Personas'],
      stats.topArtists.map((a) => [a.artist, a.plays, a.listeners])),
    section('Usuarios', ['Usuario', 'Plataforma', 'Versión', 'Visto', 'Minutos', 'Reproducciones',
      'Canciones', 'Artistas', 'Minutos por mes'], stats.users.map(userRow)),
    section('Fallos de los últimos 30 días', ['Qué falló', 'Versión', 'Veces'],
      stats.errors.map((e) => [ERROR_NAMES[e.kind] || e.kind, e.appVersion, e.count])),
  );
}

function showLogin(message) {
  sessionStorage.removeItem(STORAGE_KEY);
  login.hidden = false;
  controls.hidden = true;
  content.replaceChildren();
  statusLine.textContent = message;
}

const MESSAGES = {
  401: 'La clave no es correcta. Vuelve a escribirla.',
  429: 'Demasiados intentos fallidos. Espera una hora y prueba otra vez.',
  503: 'El panel está desactivado: falta configurar ADMIN_KEY en el servidor.',
};

async function load() {
  const mine = ++requestNo;
  const key = sessionStorage.getItem(STORAGE_KEY);
  if (!key) return showLogin('');
  statusLine.textContent = 'Cargando…';
  content.replaceChildren();
  const query = monthInput.value ? '?month=' + encodeURIComponent(monthInput.value) : '';
  try {
    const res = await fetch('/hub/v1/admin/stats' + query, {
      headers: { Authorization: 'Bearer ' + key },
      cache: 'no-store',
    });
    if (mine !== requestNo) return;
    if (MESSAGES[res.status]) return showLogin(MESSAGES[res.status]);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const stats = await res.json();
    if (mine !== requestNo) return;
    login.hidden = true;
    controls.hidden = false;
    monthInput.value = stats.month;
    render(stats);
    statusLine.textContent = '';
  } catch (err) {
    if (mine !== requestNo) return;
    statusLine.textContent =
      'No se han podido cargar los datos. Revisa la conexión y recarga la página. (' + err.message + ')';
  }
}

login.addEventListener('submit', (event) => {
  event.preventDefault();
  sessionStorage.setItem(STORAGE_KEY, byId('key').value.trim());
  byId('key').value = '';
  load();
});
monthInput.addEventListener('change', load);
byId('logout').addEventListener('click', () => {
  requestNo++;
  showLogin('');
});
load();
`;

const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Robots-Tag': 'noindex',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
};

const FILES = [
  { path: '/', type: 'text/html', body: HTML },
  { path: '/app.js', type: 'text/javascript', body: JS },
  { path: '/app.css', type: 'text/css', body: CSS },
];

export const adminPage = new Hono<HubAppEnv>();

for (const { path, type, body } of FILES) {
  adminPage.get(path, (c) =>
    c.body(body, 200, { ...SECURITY_HEADERS, 'Content-Type': `${type}; charset=utf-8` }),
  );
}
adminPage.all('*', (c) => c.text('Not found', 404, SECURITY_HEADERS));
