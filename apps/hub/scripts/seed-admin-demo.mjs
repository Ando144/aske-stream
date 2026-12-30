// Fills the LOCAL Hub database with fake telemetry so the admin panel can be tried out.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.argv.some((arg) => arg.startsWith('--remote'))) {
  process.stderr.write('seed:demo solo funciona en local: nunca escribe en producción.\n');
  process.exit(1);
}

const INSTALLS = 25;
const DAY = 24 * 3600 * 1000;
const now = Date.now();
const pick = (items, i) => items[i % items.length];
const int = (max) => Math.floor(Math.random() * max);
const text = (value) => `'${String(value).replaceAll("'", "''")}'`;
const json = (value) => text(JSON.stringify(value));
const insert = (table, values) => `INSERT INTO ${table} VALUES (${values.join(', ')});`;

function monthKey(back) {
  const d = new Date(now);
  const m = new Date(d.getFullYear(), d.getMonth() - back, 1);
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
}

const dayKey = (back) => new Date(now - back * DAY).toISOString().slice(0, 10);
const VERSIONS = ['0.10.0', '0.10.0', '0.9.7', '0.9.5'];
const DEVICES = [
  { os: 'android', osVersion: '14', model: 'Pixel 7', browser: 'webview', browserVersion: '131' },
  { os: 'android', osVersion: '13', model: 'SM-A546B', browser: 'samsung', browserVersion: '27' },
  { os: 'windows', osVersion: '10', model: '', browser: 'edge', browserVersion: '131' },
  {
    os: 'android',
    osVersion: '15',
    model: 'Redmi Note 12',
    browser: 'chrome',
    browserVersion: '131',
  },
  { os: 'macos', osVersion: '15', model: '', browser: 'safari', browserVersion: '18' },
  { os: 'linux', osVersion: '', model: '', browser: 'firefox', browserVersion: '133' },
];
const SONGS = [
  ['Lau teilatu', 'Itoiz'],
  ['Sarri, Sarri', 'Kortatu'],
  ['Pi L.T.', 'Berri Txarrak'],
  ['La flaca', 'Jarabe de Palo'],
  ['Get Lucky', 'Daft Punk'],
  ['Dreams', 'Fleetwood Mac'],
];

function monthStats(month, i) {
  const songs = [0, 1, 2].map((n) => pick(SONGS, i + n));
  const plays = 20 + int(200);
  const part = (n) => Math.floor(plays / (n + 3));
  return {
    month,
    minutes: plays * 3,
    plays,
    topTracks: songs.map(([title, artist], n) => ({
      title,
      artist,
      plays: part(n),
      minutes: part(n) * 3,
    })),
    topArtists: songs.map(([, artist], n) => ({ artist, plays: part(n), minutes: part(n) * 3 })),
  };
}

function habits(month) {
  const hours = Array.from({ length: 24 }, (_, h) => int(h > 7 ? 90 : 15));
  return {
    month,
    hours,
    weekdays: Array.from({ length: 7 }, () => 40 + int(200)),
    sessions: 10 + int(60),
    sessionMinutes: 400 + int(1500),
    longestSessionMinutes: 60 + int(200),
    offlineMinutes: int(250),
    features: {
      radio: int(20),
      podcast: int(15),
      jam_host: int(5),
      jam_join: int(8),
      study: int(12),
      youtube_download: int(40),
      similar: int(12),
      similar_saved: int(9),
      mix: int(10),
      share: int(4),
      widget: int(25),
      android_auto: int(6),
    },
  };
}

function profile(i) {
  const homes = pick([['device'], ['drive', 'device'], ['cloudflare'], ['device', 'drive']], i);
  return {
    tracks: 50 + int(2500),
    playlists: int(30),
    homes,
    language: pick(['es', 'es', 'eu', 'en'], i),
    groups: int(6),
    device: pick(DEVICES, i),
    ...(i % 5 < 2 && {
      setup: {
        songs: { device: int(900), drive: i % 2 ? int(400) : 0, cloudflare: i % 3 ? 0 : int(800) },
        offlineSongs: int(300),
        crossfadeSeconds: pick([0, 4, 0, 12], i),
        mixes: i % 4 !== 0,
        learning: i % 3 !== 0,
      },
    }),
  };
}

function installSql(i) {
  const hash = text(`demo-${String(i).padStart(2, '0')}`);
  const device = pick(DEVICES, i);
  const platform = text(
    device.os === 'android' && device.browser === 'webview' ? 'android' : 'web',
  );
  const version = text(pick(VERSIONS, i));
  const months = 1 + (i % 6);
  const firstSeen = now - ((months - 1) * 30 + int(20)) * DAY;
  const lastSeen = now - int(i % 4 === 0 ? 45 : 6) * DAY;
  const lines = [
    insert('telemetry_installs', [hash, i + 1, platform, version, firstSeen, lastSeen]),
  ];
  const extended = i % 5 < 3;
  if (extended) lines.push(insert('telemetry_profiles', [hash, json(profile(i)), now]));
  for (let back = 0; back < months; back++) {
    const month = monthKey(back);
    lines.push(insert('telemetry_months', [hash, text(month), json(monthStats(month, i)), now]));
    if (extended && back < 2) {
      lines.push(insert('telemetry_habits', [hash, text(month), json(habits(month)), now]));
    }
  }
  if (i % 5 < 2) lines.push(...detailSql(hash, version, i));
  return [...lines, ...errorSql(hash, version, i, extended)];
}

function detailSql(hash, version, i) {
  const lines = [];
  for (let back = 0; back < 90; back++) {
    if (int(10) < 2 + (i % 4)) continue;
    const minutes = 5 + int(150);
    const values = [minutes, Math.ceil(minutes / 3), int(12), int(minutes)];
    lines.push(insert('telemetry_days', [hash, text(dayKey(back)), ...values]));
    if (back % 7 !== 0) continue;
    for (const kind of ['download', 'save']) {
      lines.push(
        insert('telemetry_successes', [hash, text(dayKey(back)), text(kind), version, 5 + int(40)]),
      );
    }
  }
  return lines;
}

function errorSql(hash, version, i, extended) {
  const lines = [];
  const causes = ['offline', 'network', 'auth', 'not_found', 'storage_full', 'format', 'other'];
  for (let back = i % 3; back < 60; back += 3 + (i % 5)) {
    const area = pick(['play', 'download', 'save'], i + back);
    const day = text(dayKey(back));
    const count = 1 + int(6);
    lines.push(insert('telemetry_errors', [hash, day, text(area), version, count]));
    if (!extended) continue;
    const cause = text(pick(causes, i + back));
    lines.push(insert('telemetry_error_details', [hash, day, text(area), cause, version, count]));
  }
  return lines;
}

const tables = [
  'installs',
  'months',
  'errors',
  'profiles',
  'habits',
  'error_details',
  'days',
  'successes',
];
const sql = [
  ...tables.map((name) => `DELETE FROM telemetry_${name};`),
  ...Array.from({ length: INSTALLS }, (_, i) => installSql(i)).flat(),
  `INSERT INTO telemetry_meta VALUES ('last_label', ${INSTALLS}) ON CONFLICT(key) DO UPDATE SET value = MAX(value, excluded.value);`,
].join('\n');

const dir = mkdtempSync(join(tmpdir(), 'aske-seed-'));
let status = 1;
try {
  const file = join(dir, 'seed.sql');
  writeFileSync(file, sql);
  const root = fileURLToPath(new URL('../../..', import.meta.url));
  const args = ['wrangler', 'd1', 'execute', 'DB', '--local', '--file', file];
  const result = spawnSync('npx', [...args, '--config', 'apps/hub/wrangler.jsonc'], {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.error) throw result.error;
  status = result.status ?? 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(status);
