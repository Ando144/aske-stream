import { readFileSync } from 'node:fs';
import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { adminPage } from '../src/admin/page';
import { CHART_JS_VERSION } from '../src/admin/vendor/chartjs';
import type { HubAppEnv } from '../src/env';

const app = new Hono<HubAppEnv>().route('/admin', adminPage);
const CSP =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

describe('admin page', () => {
  it.each([
    ['/admin', 'text/html', 'no-store'],
    ['/admin/app.css', 'text/css', 'no-store'],
    ['/admin/chart.js', 'text/javascript', 'public, max-age=86400'],
    ['/admin/core.js', 'text/javascript', 'no-store'],
    ['/admin/tabs.js', 'text/javascript', 'no-store'],
  ])('%s is served with the security headers', async (path, type, cache) => {
    const res = await app.request(path);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain(type);
    expect(res.headers.get('Content-Security-Policy')).toBe(CSP);
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
    expect(res.headers.get('Cache-Control')).toBe(cache);
  });

  it.each(['/admin/core.js', '/admin/tabs.js'])('%s never uses innerHTML', async (path) => {
    expect(await (await app.request(path)).text()).not.toContain('innerHTML');
  });

  it('embeds the installed Chart.js version', () => {
    const path = `${import.meta.dirname}/../../../node_modules/chart.js/package.json`;
    const installed = JSON.parse(readFileSync(path, 'utf8')) as { version: string };
    expect(CHART_JS_VERSION).toBe(installed.version);
  });
});
