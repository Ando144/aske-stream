import { Hono } from 'hono';
import type { HubAppEnv } from '../env';
import { CORE_JS } from './ui/core';
import { CSS } from './ui/css';
import { HTML } from './ui/html';
import { TABS_JS } from './ui/tabs';
import { CHART_JS_SOURCE } from './vendor/chartjs';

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
  { path: '/app.css', type: 'text/css', body: CSS },
  {
    path: '/chart.js',
    type: 'text/javascript',
    body: CHART_JS_SOURCE,
    cache: 'public, max-age=86400',
  },
  { path: '/core.js', type: 'text/javascript', body: CORE_JS },
  { path: '/tabs.js', type: 'text/javascript', body: TABS_JS },
];

export const adminPage = new Hono<HubAppEnv>();

for (const { path, type, body, cache } of FILES) {
  adminPage.get(path, (c) =>
    c.body(body, 200, {
      ...SECURITY_HEADERS,
      'Cache-Control': cache ?? SECURITY_HEADERS['Cache-Control'],
      'Content-Type': `${type}; charset=utf-8`,
    }),
  );
}
adminPage.all('*', (c) => c.text('Not found', 404, SECURITY_HEADERS));
