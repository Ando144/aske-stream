# PLAN: Estadísticas ampliadas (con permiso) y panel /admin profesional

Fecha: 2026-12-16 · Estado: COMPLETADO

## Objetivo

1. Con permiso explícito, enviar más datos anónimos: uso de funciones, biblioteca (sin nombres), dónde se guarda, idioma, tipo de error, hábitos de escucha y dispositivo.
2. Rehacer `/admin` con 5 pestañas (Resumen, Usuarios, Música, Funciones, Errores): tarjetas, gráficas (Chart.js servido por el Hub), comparación con el mes anterior y ficha por usuario.
3. Recortar el aviso de consentimiento a 1 frase + enlace a la política de privacidad; volver a preguntar UNA vez a quien dijo «Sí» en v0.10.0.
4. Probado en local. **Sin desplegar, sin publicar y sin subir versión.**

## Decisiones de arquitectura

- **Los datos nuevos van en un campo opcional `extra` del informe** (`POST /hub/v1/telemetry`). Un Hub viejo ignora claves desconocidas de primer nivel (lo comprueba `sanitizeTelemetryReport` actual), y una app vieja no manda `extra`: compatibles en los dos sentidos. Los tipos de error nuevos NO van en `errors` (un Hub viejo rechazaría el informe entero), sino en `extra.errors`.
- **Si `extra` es inválido, se descarta solo `extra`** y el informe básico se guarda. Valores desconocidos de enums (función, causa, SO, navegador) se ignoran o pasan a `'other'`, para que una app más nueva no rompa a un Hub algo más viejo.
- **Segundo permiso `extra` dentro de Estadísticas** (`'ask' | 'on' | 'off'`). Quien tenía `consent === 'on'` (v0.10.0) arranca en `'ask'`: se le pregunta una vez; mientras no acepte, solo se envía lo antiguo. Si dice «No», `extra = 'off'`, conserva el permiso antiguo y en Ajustes puede aceptarlo más tarde. Quien dice «Sí» a la pregunta normal recibe los dos permisos. Apagar Estadísticas apaga todo y borra todo en el Hub (incluidas las tablas nuevas).
- **Nada se acumula antes del sí**: los contadores nuevos solo suman si `maySendExtra` es cierto; los hábitos solo usan escuchas con `startedAt >= telemetry-extra-since`; al retirar el permiso se borran contadores, detalles de error y la marca de tiempo.
- **Cálculos en el móvil, datos agregados al Hub**: hábitos por mes (minutos por hora y por día de la semana, sesiones, minutos sin conexión), contadores de funciones por mes (totales del mes, idempotentes: el Hub sobrescribe), perfil (biblioteca, dónde guarda, idioma, grupos, dispositivo) que se sobrescribe en cada envío.
- **Dispositivo por `userAgent` + `navigator.userAgentData`** (función pura), sin tocar los plugins Java: no hace falta APK nuevo para probarlo.
- **Migración D1 `0007_telemetry_extra.sql`** con tablas nuevas (no se altera el JSON de `telemetry_months`). Incluye `telemetry_meta` para que `label_no` nunca se reutilice (pendiente MEDIO).
- **Chart.js 4 vendorizado como módulo TS generado y versionado** (`apps/hub/src/admin/vendor/chartjs.ts`, generado por un script desde `node_modules/chart.js/dist/chart.umd.min.js`) y servido en `/admin/chart.js`. Es determinista: sin reglas de wrangler, sin plugins de Vitest y sin CDN; la CSP actual (`script-src 'self'`) no cambia. Un test comprueba que la versión embebida coincide con la instalada. `chart.js` es `devDependency` de `@aske/hub`.
- **El panel se sirve en varios archivos de texto** (`/admin/app.css`, `/admin/chart.js`, `/admin/core.js`, `/admin/tabs.js`) para respetar el límite de 800 líneas. Todo el texto de datos se pinta con `textContent` (nunca `innerHTML`): títulos y modelos vienen de los usuarios.
- **Pregunta cerrada sin contestar = se pospone 3 días** (pendiente MEDIO), también la de datos nuevos. La clave antigua `stats-prompt-seen` deja de usarse.
- **Plan gratuito D1**: como mucho ~20 filas escritas por informe (detalles de error limitados a 10 entradas) y un informe cada 20 h por instalación.

## Contratos (interfaces compartidas)

### C1 · Tipos compartidos — `packages/shared/src/telemetryExtra.ts` (nuevo, exportado como `@aske/shared/telemetryExtra`) y `packages/shared/src/telemetry.ts`

```ts
// telemetryExtra.ts
export const TELEMETRY_EXTRA_LIMITS = {
  maxErrorDetails: 10, // entradas por informe
  maxCount: 100_000, // tope de cualquier contador
  maxMonthMinutes: 44_640, // 31 * 24 * 60
  maxTracks: 1_000_000,
  maxPlaylists: 100_000,
  maxGroups: 10,
  textMax: 40,
  sessionGapMs: 10 * 60 * 1000, // hueco que separa dos sesiones
} as const;

export type TelemetryFeature =
  'radio' | 'podcast' | 'jam_host' | 'jam_join' | 'study' | 'youtube_download';
export const TELEMETRY_FEATURES: readonly TelemetryFeature[]; // en ese orden
export type TelemetryErrorCause =
  'offline' | 'network' | 'auth' | 'not_found' | 'storage_full' | 'format' | 'other';
export const TELEMETRY_ERROR_CAUSES: readonly TelemetryErrorCause[];
export type TelemetryHome = 'device' | 'drive' | 'cloudflare';
export type TelemetryLanguage = 'es' | 'en' | 'eu';
export type TelemetryOs = 'android' | 'windows' | 'macos' | 'linux' | 'ios' | 'chromeos' | 'other';
export type TelemetryBrowser =
  'webview' | 'chrome' | 'firefox' | 'safari' | 'edge' | 'samsung' | 'other';

export interface TelemetryDevice {
  os: TelemetryOs;
  osVersion: string; // '' o /^\d{1,3}(\.\d{1,3}){0,2}$/  (Android '14', Windows '10')
  model: string; // '' o /^[A-Za-z0-9 ._()+-]{1,40}$/ (solo Android, p. ej. 'Pixel 7')
  browser: TelemetryBrowser;
  browserVersion: string; // '' o versión mayor /^\d{1,4}$/
}

export interface TelemetryProfile {
  tracks: number; // canciones de la biblioteca
  playlists: number;
  homes: TelemetryHome[]; // 1-3 sin repetir; el destino actual primero
  language: TelemetryLanguage;
  groups: number; // grupos en los que está (0-10)
  device: TelemetryDevice;
}

export interface TelemetryHabits {
  month: string; // 'YYYY-MM' (mes local, como MonthStats.month)
  hours: number[]; // 24 enteros: minutos de escucha por hora local de inicio (0 = 00:00)
  weekdays: number[]; // 7 enteros: minutos por día local, 0 = lunes
  sessions: number;
  sessionMinutes: number; // suma de la duración de las sesiones
  longestSessionMinutes: number;
  offlineMinutes: number; // minutos de escuchas que empezaron sin conexión
  features: Partial<Record<TelemetryFeature, number>>; // usos en el mes
}

export interface TelemetryErrorDetail {
  area: TelemetryErrorKind;
  cause: TelemetryErrorCause;
  count: number;
}

export interface TelemetryExtra {
  profile: TelemetryProfile;
  habits: TelemetryHabits[]; // 0-2 meses, sin repetir, aceptables por isAcceptableMonth
  errors: TelemetryErrorDetail[]; // desde el último informe; 0-10 entradas, sin repetir area+cause
}

/** null si la estructura o los rangos no valen. Enums desconocidos: feature se descarta,
 *  cause → 'other', os/browser → 'other'; textos que no cumplen la regex → ''. */
export function sanitizeTelemetryExtra(raw: unknown, now: number): TelemetryExtra | null;
```

En `telemetry.ts`:

- `TelemetryReport` gana `extra?: TelemetryExtra`. `sanitizeTelemetryReport` llama a `sanitizeTelemetryExtra(raw.extra, now)` solo si `raw.extra !== undefined`; si devuelve `null`, el informe sigue valiendo **sin** `extra`.
- `TELEMETRY_LIMITS.bodyMaxBytes` se queda en 32 KB.
- `AdminStats` y `AdminUser` se sustituyen por (los tipos antiguos se borran; solo los usa el panel):

```ts
export interface AdminCompare {
  current: number;
  previous: number;
}
export interface AdminCount {
  name: string;
  installs: number;
}
export interface AdminSpread {
  avg: number;
  median: number;
  max: number;
}

export interface AdminUser {
  label: number; // ya no se reutiliza
  platform: TelemetryPlatform;
  appVersion: string;
  firstSeen: number;
  lastSeen: number;
  minutes: AdminCompare;
  plays: AdminCompare; // mes elegido vs anterior
  topTracks: MonthTopTrack[];
  topArtists: MonthTopArtist[];
  history: { month: string; minutes: number; plays: number }[]; // 6 meses, el más antiguo primero
  errors30d: Partial<Record<TelemetryErrorKind, number>>;
  profile: TelemetryProfile | null; // null = sin permiso ampliado
  habits: TelemetryHabits | null; // del mes elegido
}

export interface AdminHabits {
  reporting: number; // instalaciones con hábitos ese mes
  hours: number[];
  weekdays: number[];
  sessions: number;
  avgSessionMinutes: number;
  longestSessionMinutes: number;
  offlineShare: number; // 0..1 (offlineMinutes / minutos de hours)
}

export interface AdminStats {
  month: string;
  previousMonth: string;
  generatedAt: number;
  overview: {
    installs: number;
    extended: number; // extended = con perfil
    active7d: number;
    active30d: number;
    activeMonth: AdminCompare; // con fila en telemetry_months o telemetry_habits ese mes
    newInstalls: AdminCompare; // firstSeen dentro del mes UTC
    minutes: AdminCompare;
    plays: AdminCompare;
    avgMinutesPerActive: AdminCompare;
    errors30d: AdminCompare; // últimos 30 días vs los 30 anteriores
  };
  timeline: {
    month: string;
    activeUsers: number;
    newInstalls: number;
    minutes: number;
    plays: number;
  }[]; // 6
  byVersion: AdminCount[];
  byPlatform: AdminCount[];
  music: { topTracks: RankedTrack[]; topArtists: RankedArtist[]; habits: AdminHabits };
  library: {
    reporting: number;
    tracks: AdminSpread;
    playlists: AdminSpread;
    homes: AdminCount[];
    languages: AdminCount[];
    groups: AdminCount[]; // cubos '0', '1', '2-3', '4+'
  };
  devices: {
    os: AdminCount[];
    androidVersions: AdminCount[];
    models: AdminCount[] /* top 15 */;
    browsers: AdminCount[];
  };
  features: { feature: TelemetryFeature; uses: AdminCompare; users: number }[]; // orden de TELEMETRY_FEATURES
  errors: {
    byDay: { day: string; play: number; download: number; save: number }[]; // 30 días, ceros rellenos
    byVersion: { kind: TelemetryErrorKind; appVersion: string; count: number }[]; // 30 días
    byCause: { area: TelemetryErrorKind; cause: TelemetryErrorCause; count: number }[]; // 30 días
  };
  users: AdminUser[]; // por label
}
```

Todos los `AdminCount[]` van ordenados de mayor a menor y, a igualdad, por nombre.

### C2 · Migración `apps/hub/migrations/0007_telemetry_extra.sql`

```sql
CREATE TABLE telemetry_profiles (install_hash TEXT PRIMARY KEY, profile_json TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE telemetry_habits (install_hash TEXT NOT NULL, month TEXT NOT NULL, habits_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL, PRIMARY KEY (install_hash, month));
CREATE INDEX telemetry_habits_month ON telemetry_habits(month);
CREATE TABLE telemetry_error_details (install_hash TEXT NOT NULL, day TEXT NOT NULL, area TEXT NOT NULL,
  cause TEXT NOT NULL, app_version TEXT NOT NULL, count INTEGER NOT NULL,
  PRIMARY KEY (install_hash, day, area, cause, app_version));
CREATE INDEX telemetry_error_details_day ON telemetry_error_details(day);
CREATE TABLE telemetry_meta (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
INSERT INTO telemetry_meta (key, value) SELECT 'last_label', COALESCE(MAX(label_no), 0) FROM telemetry_installs;
```

Retención: hábitos 13 meses (`keepMonths`), detalles de error 90 días (`errorsKeepDays`), perfil mientras exista la instalación (huérfanos borrados en la limpieza horaria).

### C3 · `TelemetryRepo` (Hub, `apps/hub/src/telemetry/repo.ts`)

Se mantienen `upsertInstall` (con nuevo cálculo de etiqueta), `countInstalls`, `putMonth`, `addErrors`, `listInstalls`, `monthsSince`. `erase` borra también las 3 tablas nuevas. **`errorsSince` se sustituye** y se añaden:

```ts
errorRowsSince(fromDay: string): Promise<{ hash: string; day: string; kind: TelemetryErrorKind; version: string; count: number }[]>;
errorDetailsSince(fromDay: string): Promise<{ hash: string; day: string; area: TelemetryErrorKind; cause: TelemetryErrorCause; version: string; count: number }[]>;
putProfile(hash: string, profile: TelemetryProfile, now: number): Promise<void>;
putHabits(hash: string, habits: TelemetryHabits, now: number): Promise<void>; // upsert por (hash, month)
addErrorDetails(hash: string, day: string, version: string, details: TelemetryErrorDetail[]): Promise<void>; // suma
listProfiles(): Promise<{ hash: string; profile: TelemetryProfile; updatedAt: number }[]>; // JSON ya parseado
habitsSince(fromMonth: string): Promise<{ hash: string; habits: TelemetryHabits }[]>;   // JSON ya parseado
```

Etiqueta sin reutilizar: en un `db.batch` (transacción) → (1) `INSERT … SELECT ?1, MAX(COALESCE((SELECT value FROM telemetry_meta WHERE key='last_label'),0), COALESCE((SELECT MAX(label_no) FROM telemetry_installs),0)) + 1, … ON CONFLICT DO NOTHING`; (2) `INSERT INTO telemetry_meta VALUES ('last_label', (SELECT COALESCE(MAX(label_no),0) FROM telemetry_installs)) ON CONFLICT(key) DO UPDATE SET value = MAX(value, excluded.value)`. `changes` del (1) decide `'new' | 'known'`.

### C4 · Estado del permiso (web, `apps/web/src/stores/stats.ts`)

```ts
export type ExtraConsent = 'ask' | 'on' | 'off';
// en StatsState:
extra: ExtraConsent;                    // pref 'stats-extra-consent'
setExtra(on: boolean): void;            // solo si consent === 'on'; si no, no hace nada
export function maySendExtra(c: StatsConsent, e: ExtraConsent): boolean; // c === 'on' && e === 'on'
export function needsExtraAnswer(c: StatsConsent, e: ExtraConsent): boolean; // c === 'on' && e === 'ask'
```

- Carga: pref válida → ese valor; si no existe y `consent === 'on'` → `'ask'`; si no → `'off'`. Se guarda al derivarla.
- `setEnabled(true)` → `extra = 'on'`; `setEnabled(false)` → `extra = 'off'`.
- La marca `telemetry-extra-since` la gestiona `report.ts` (C6), no el store.

### C5 · Recogida en la web (`apps/web/src/telemetry/*`)

```ts
// habits.ts (puro)
export function buildHabits(
  records: PlayRecord[],
  period: RecapPeriod,
  features: Partial<Record<TelemetryFeature, number>>,
): TelemetryHabits;
// device.ts
export function describeDevice(
  ua: string,
  hints?: { platform?: string; platformVersion?: string; model?: string },
): TelemetryDevice; // pura
export async function readDevice(): Promise<TelemetryDevice>; // usa navigator.userAgentData.getHighEntropyValues si existe; nunca lanza
// profile.ts
export async function buildProfile(): Promise<TelemetryProfile>;
// usage.ts  (pref 'telemetry-usage': { [month]: { [feature]: n } }, solo mes actual y anterior)
export function countFeature(feature: TelemetryFeature, now?: number): void; // no-op si !maySendExtra
export function featureCountsFor(month: string): Partial<Record<TelemetryFeature, number>>;
export function clearFeatureCounts(): void;
export function startUsageWatch(): () => void;
// errorCause.ts (puro)
export function classifyError(err: unknown, online: boolean): TelemetryErrorCause;
// errors.ts (se amplía; lo existente no cambia de comportamiento)
export function countError(kind: TelemetryErrorKind, err?: unknown): void; // detalle solo si maySendExtra
export function takeErrorDetails(): TelemetryErrorDetail[]; // pref 'telemetry-error-details'; deja a cero
export function restoreErrorDetails(d: TelemetryErrorDetail[]): void;
export function clearErrorDetails(): void;
```

`PlayRecord` (en `stats/recap.ts`) gana `offline?: boolean` (registros viejos sin él = con conexión).

### C6 · Envío (`apps/web/src/telemetry/report.ts`)

- Pref `telemetry-extra-since` (ms). Al pasar `extra` a `'on'` (con `consent === 'on'`): se guarda `Date.now()` y se lanza `maybeReport()`. Al apagar Estadísticas o pasar `extra` a `'off'`: `clearFeatureCounts()`, `clearErrorDetails()` y `telemetry-extra-since = null`.
- Si `maySendExtra`, el informe lleva `extra = { profile, habits, errors }`; `habits` solo de escuchas con `startedAt >= max(telemetry-since, telemetry-extra-since)` y se omite un mes sin minutos ni usos. Si el envío falla, se devuelven los detalles de error (`restoreErrorDetails`).
- `startTelemetry()` arranca también `startUsageWatch()` y la para en `stop`.

### C7 · Panel (`/admin`)

- Rutas (todas con las cabeceras de seguridad actuales; CSP sin cambios): `/admin` (HTML), `/admin/app.css`, `/admin/chart.js` (`Cache-Control: public, max-age=86400`), `/admin/core.js`, `/admin/tabs.js`. Orden en el HTML: `chart.js`, `core.js`, `tabs.js`, todos `defer`.
- Datos: `GET /hub/v1/admin/stats?month=YYYY-MM` → `AdminStats` (C1). Sin cambios en auth.
- `core.js` expone `window.AskeAdmin = { el, card, compareBadge, table, chart, fmt, state, openUser }`; `tabs.js` registra `AskeAdmin.tabs = { resumen, usuarios, musica, funciones, errores }`, cada una `(stats, container) => void`.
- Datos de ejemplo locales: `npm run seed:demo -w @aske/hub` (solo `--local`).

## Tareas

### T1 · Contrato compartido y saneado · Grupo A · Estado: HECHA

- Archivos (exclusivos): `packages/shared/src/telemetryExtra.ts` (nuevo), `packages/shared/src/telemetry.ts`, `packages/shared/package.json` (solo añadir el export `./telemetryExtra`), `packages/shared/test/telemetry.test.ts`, `packages/shared/test/telemetryExtra.test.ts` (nuevo)
- Leer como contexto: `packages/shared/src/groups.ts` (`isAcceptableMonth`, `sanitizeMonthStats`, tipos `Ranked*`, `MonthTop*`)
- Qué hacer: implementar exactamente C1. `sanitizeTelemetryExtra` rechaza (null) tipos incorrectos, arrays de longitud distinta de 24/7, números no enteros o fuera de `[0, max]`, más de 2 meses o de 10 detalles, meses repetidos o no aceptables, `homes` vacío o repetido, `language` fuera de es/en/eu. Normaliza enums desconocidos según C1. `AdminStats`/`AdminUser` nuevos sustituyen a los antiguos (el Hub dejará de compilar hasta T3/T6: es esperado; solo verifica este paquete).
- TDD: sí
- Criterios de aceptación:
  - [ ] Informe sin `extra` → igual que hoy; con `extra` válido → se conserva; con `extra` inválido → informe válido sin `extra`.
  - [ ] `errors` de primer nivel sigue aceptando solo play/download/save.
  - [ ] Feature desconocida descartada; causa desconocida → `'other'`; modelo con `<script>` → `''`.
  - [ ] Archivos < 800 líneas, funciones < 50.
- Verificación: `npx vitest run --root packages/shared` y `npm run typecheck -w @aske/shared`

### T2 · Permiso ampliado, aviso corto, ayuda y política · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/stats.ts`, `apps/web/src/stats/prompt.ts` (nuevo), `apps/web/src/components/stats/ConsentSheet.tsx`, `apps/web/src/components/stats/StatsPromptCard.tsx`, `apps/web/src/components/stats/StatsSettingsPanel.tsx`, `apps/web/src/i18n/stats.ts`, `apps/web/src/help/articles/stats.ts`, `apps/web/src/help/articles/privacy.ts`, `apps/web/src/config.ts`, `apps/web/src/styles.css` (solo si hace falta un estilo para el enlace), `apps/web/test/statsConsent.test.ts`, `apps/web/test/statsStore.test.ts`, `apps/web/test/statsPrompt.test.ts` (nuevo), `docs/PRIVACY.md`
- Leer como contexto: `apps/web/src/telemetry/report.ts`, `apps/web/src/components/settings/HelpAboutSections.tsx` (patrón de enlace externo `target="_blank" rel="noreferrer"`), contratos C1 y C4
- Qué hacer:
  1. Store según C4 (TDD).
  2. `stats/prompt.ts` puro: `shouldPrompt({ consent, extra, snoozeUntil, now, hasSongs, path }): boolean` → cierto si (`consent` es `unset`/`legacy` o `needsExtraAnswer`) y `now >= snoozeUntil` y `hasSongs` y la ruta no está en `['/recap', '/study', '/settings']`. `snoozeFor(now) = now + 3 días`. `StatsPromptCard` lo usa con la pref `stats-prompt-snooze-until` (cerrar sin responder pospone; responder no necesita marca). Quita el uso de `stats-prompt-seen`.
  3. `config.ts`: `export const PRIVACY_URL = \`${REPO_URL}/blob/main/docs/PRIVACY.md\``.
  4. `ConsentSheet` con dos variantes: normal (unset/legacy/off: título + 1 frase + enlace «Política de privacidad» + Sí/No → `setEnabled`, conservando la lógica actual de `answer`) y ampliación (`consent === 'on'`: título + 1 frase + enlace + «Sí, enviarlos» / «No, solo lo de antes» → `setExtra`). Sin `HelpButton`. Claves nuevas (es/en/eu, una frase cada texto): `stats.consent.body`, `stats.consent.bodyLegacy`, `stats.consent.privacy`, `stats.consent.extraTitle`, `stats.consent.extraBody`, `stats.consent.extraAccept`, `stats.consent.extraDecline`, `stats.settings.extra`, `stats.settings.extraButton`. Borra `stats.consent.intro|sent|never|control|legacy` (comprueba con grep que no se usan en otro sitio). Propuesta es: body «Verás tu Recap y nos enviarás datos de uso anónimos, sin tu nombre ni tu correo.»; bodyLegacy «Tu Recap sigue igual y, si aceptas, también nos enviarás datos de uso anónimos.»; extraBody «¿Nos envías también, de forma anónima, qué funciones usas, tu tipo de móvil y a qué horas escuchas?».
  5. `StatsSettingsPanel`: fila con `stats.settings.extra` («Ahora solo se envían los datos básicos.») y botón `stats.settings.extraButton` («Ver los datos nuevos») si `consent === 'on' && extra !== 'on'`; recorta `enableHint` y `legacy` a una frase.
  6. Ayuda `stats.ts` y `privacy.ts` (es/en/eu): lista breve de lo que se envía (básico + ampliado), la pregunta única de ampliación y que rechazarla mantiene lo básico. Sin jerga.
  7. `docs/PRIVACY.md` (inglés y español): sección de estadísticas con todos los datos nuevos (C1), que el modelo y la versión de Android/navegador salen del navegador, retención (hábitos y contadores 13 meses, detalles de error 90 días, perfil hasta retirar el permiso o 13 meses sin uso), la nueva pregunta a quien ya aceptó, que rechazarla mantiene solo lo básico, y que nada anterior al sí se envía. Fecha «Last updated» 2026-12-16.
- TDD: sí (store y `prompt.ts`); no (textos y vista)
- Criterios de aceptación:
  - [ ] Un `consent 'on'` sin pref `stats-extra-consent` carga `extra = 'ask'`; uno `unset/legacy/off` carga `'off'`.
  - [ ] `setEnabled(true)` → `extra 'on'`; `setEnabled(false)` → `'off'`; `setExtra` no hace nada si `consent !== 'on'`.
  - [ ] Cerrar el aviso sin contestar lo vuelve a mostrar pasados 3 días (test de `shouldPrompt`).
  - [ ] Test de paridad i18n y test de enlaces de ayuda en verde.
- Verificación: `npx vitest run --root apps/web test/statsConsent.test.ts test/statsStore.test.ts test/statsPrompt.test.ts` y después `npx vitest run --root apps/web` (paridad y ayuda)

### T3 · Hub: recepción, almacenamiento y limpieza · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/hub/migrations/0007_telemetry_extra.sql` (nuevo), `apps/hub/src/telemetry/repo.ts` (si pasa de ~300 líneas, saca lo nuevo a `apps/hub/src/telemetry/extraRepo.ts` con una clase que la de `repo.ts` use; la interfaz pública es C3), `apps/hub/src/telemetry/routes.ts`, `apps/hub/src/cleanup.ts`, `apps/hub/test/telemetry.test.ts`, `apps/hub/test/telemetryExtra.test.ts` (nuevo)
- Leer como contexto: `apps/hub/test/sqliteD1.ts` (aplica migraciones y `batch` transaccional), C1, C2, C3
- Qué hacer: migración C2; repo C3 (consultas parametrizadas; `erase` en un solo `batch` con las 6 tablas); en `POST /telemetry`, tras lo actual, si `report.extra` existe: `putProfile`, `putHabits` por mes y `addErrorDetails` con el día UTC (preferible todo en un `batch`). Limpieza: hábitos por mes antiguo u huérfano, detalles por día antiguo u huérfano, perfiles huérfanos. Arreglo de etiqueta según C3. **No toques `apps/hub/src/admin/*`** (T6): `admin/stats.ts` usa `errorsSince`; mientras T6 no termine, el typecheck del Hub fallará solo ahí, es esperado.
- TDD: sí
- Criterios de aceptación:
  - [ ] Informe de app vieja (sin `extra`) → 204 y sin filas nuevas.
  - [ ] Informe con `extra` → filas en las 3 tablas; reenvío del mismo mes sobrescribe hábitos y perfil y suma detalles.
  - [ ] `extra` inválido → 204, se guarda lo básico y nada de lo ampliado.
  - [ ] `DELETE /telemetry` borra las 6 tablas de esa instalación.
  - [ ] Borrar la instalación 2 de 3 y dar de alta otra → recibe la etiqueta 4.
  - [ ] Limpieza: hábitos de hace 14 meses y detalles de hace 91 días desaparecen.
- Verificación: `npx vitest run --root apps/hub test/telemetry.test.ts test/telemetryExtra.test.ts` y `npm run hub:migrate:local`

### T4 · Web: recogida de datos nuevos · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/telemetry/habits.ts`, `apps/web/src/telemetry/device.ts`, `apps/web/src/telemetry/profile.ts`, `apps/web/src/telemetry/usage.ts`, `apps/web/src/telemetry/errorCause.ts` (todos nuevos), `apps/web/src/telemetry/errors.ts`, `apps/web/src/stats/recap.ts` (solo el tipo `PlayRecord`), `apps/web/src/stats/tracker.ts`, `apps/web/src/player/audioEvents.ts`, `apps/web/src/stores/downloads.ts`, tests nuevos `apps/web/test/telemetryHabits.test.ts`, `telemetryDevice.test.ts`, `telemetryUsage.test.ts`, `telemetryErrorCause.test.ts`, y `apps/web/test/statsTracker.test.ts`
- Leer como contexto: C1, C4, C5; `apps/web/src/groups/snapshot.ts` (`monthKeyOfPeriod`, `buildMonthStats`), `apps/web/src/stats/recap.ts`, `apps/web/src/stores/{player,jam,study,downloads,groups,library,setup,connectivity}.ts`, `apps/web/src/i18n/index.ts`, `apps/web/src/storage/types.ts`
- Qué hacer:
  - `habits.ts`: solo registros no saltados del periodo; hora y día local de `startedAt` (lunes = 0); sesiones = registros ordenados, nueva sesión si `startedAt > finAnterior + sessionGapMs` (`fin = startedAt + listenedSec*1000`); redondea a minutos enteros al final; `month = monthKeyOfPeriod(period)`.
  - `device.ts`: Android WebView (`; wv)`) → `browser 'webview'`, modelo y versión de Android del UA; si `hints.model`/`platformVersion` existen, mandan. Modelos que no cumplan la regex de C1 → `''`. Tests con 6+ UA reales (WebView Android, Chrome Android con UA reducido «K», Chrome Windows, Firefox Linux, Safari macOS, Safari iOS).
  - `profile.ts`: `tracks = useLibrary.order.length`, `playlists = playlists.length`, `homes` = destino actual (`getHome().kind`) primero y luego otros destinos presentes en `locations` de las canciones, idioma del store i18n, `groups = useGroups.groups.length` (tope 10), `device = await readDevice()`.
  - `usage.ts`: contadores mensuales por mes local; `startUsageWatch` se suscribe a los stores: radio (pasa a `mode 'radio'` o cambia `station` en radio), podcast (cambia `currentId` a una pista `kind 'podcast'`), Jam (sesión de null a no null; `role` host/guest), estudio (`phase` pasa a `'done'`), descarga de YouTube (un trabajo que pasa a `'downloaded'` o `'done'` desde otro estado, sin contar dos veces el mismo id). Nada se cuenta si `!maySendExtra`.
  - `errorCause.ts`: `!online` → offline; `TypeError` de fetch → network; estado HTTP 401/403 → auth; 404 → not_found; 507 o `QuotaExceededError` → storage_full; `MediaError` 3/4 → format; resto → other. Mira qué errores lanzan realmente `hubFetch`/API para leer el estado.
  - `errors.ts`: `countError(kind, err?)` mantiene lo actual y además, si `maySendExtra`, suma el detalle con `classifyError(err, navigator.onLine)`; `takeErrorDetails` limita a 10 entradas (las de más cuenta). Los 3 llamadores pasan el error que tengan a mano.
  - `tracker.ts`: `offline: true` en el registro si la escucha empieza sin conexión (`useConnectivity.getState().status === 'offline'`, o `!navigator.onLine`).
  - Comprueba que `apps/web/test/telemetry.test.ts` sigue en verde sin tocarlo (lo tocará T5).
- TDD: sí
- Criterios de aceptación:
  - [ ] Con `extra !== 'on'`, `countFeature` y el detalle de errores no guardan nada.
  - [ ] Hábitos: dos escuchas separadas 11 min = 2 sesiones; separadas 5 min = 1.
  - [ ] Contadores de más de 2 meses atrás se descartan solos.
  - [ ] `describeDevice` nunca lanza y siempre devuelve valores válidos para `sanitizeTelemetryExtra`.
- Verificación: `npx vitest run --root apps/web test/telemetryHabits.test.ts test/telemetryDevice.test.ts test/telemetryUsage.test.ts test/telemetryErrorCause.test.ts test/statsTracker.test.ts test/telemetry.test.ts`

### T5 · Web: envío del informe ampliado · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/telemetry/report.ts`, `apps/web/test/telemetry.test.ts`, `apps/web/test/telemetryExtraReport.test.ts` (nuevo)
- Leer como contexto: C4, C5, C6; `apps/web/src/telemetry/{usage,profile,habits,errors}.ts`, `apps/web/src/stores/stats.ts`
- Qué hacer: implementar C6. Refactoriza `monthsFor` para reutilizar los registros leídos para `buildHabits`. Vuelve a comprobar el permiso tras cada `await` (como hoy). Suscríbete también a cambios de `extra`. Mantén funciones < 50 líneas (si el archivo pasa de ~250 líneas, saca la construcción de `extra` a `apps/web/src/telemetry/extraReport.ts`, que pasa a ser también exclusivo de T5).
- TDD: sí
- Criterios de aceptación:
  - [ ] `consent 'on'` + `extra 'ask'` → el cuerpo del POST no tiene `extra`.
  - [ ] Tras `setExtra(true)`, las escuchas anteriores a ese momento no entran en `habits` (aunque sean posteriores al primer sí).
  - [ ] Apagar Estadísticas borra contadores, detalles y `telemetry-extra-since`, y hace el DELETE como hoy.
  - [ ] Si el POST falla, los detalles de error vuelven a la cola; los contadores no se pierden (son totales del mes).
  - [ ] Los tests existentes de `telemetry.test.ts` siguen pasando (ajusta solo lo imprescindible).
- Verificación: `npx vitest run --root apps/web test/telemetry.test.ts test/telemetryExtraReport.test.ts`

### T6 · Hub: API de estadísticas del panel · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/hub/src/admin/stats.ts` y, para no pasar de 300 líneas por archivo, nuevos `apps/hub/src/admin/overview.ts`, `apps/hub/src/admin/extraStats.ts`, `apps/hub/src/admin/users.ts`; `apps/hub/test/admin.test.ts`; `docs/hub.md`; `docs/api/hub.md`
- Leer como contexto: C1, C3; `apps/hub/src/admin/routes.ts` (no cambia), `apps/hub/src/groups/ranking.ts`, `apps/hub/src/telemetry/repo.ts`
- Qué hacer: `buildAdminStats(repo, month, now)` devuelve `AdminStats` (C1). Lee: instalaciones, meses desde 6 meses antes, hábitos de mes y mes anterior, perfiles, filas de errores y detalles de los últimos 60 días (30 + 30 para comparar). Agrupa siempre por hash, nunca por etiqueta; descarta filas huérfanas. Mediana con la media de los dos centrales. `offlineShare = 0` si no hay minutos. `docs/hub.md`: sección del panel (pestañas, datos nuevos, migración 0007 antes de desplegar, `npm run seed:demo -w @aske/hub` para probar en local) y tabla de «qué guarda y cuánto tiempo». `docs/api/hub.md`: campo `extra` de `POST /telemetry` y forma nueva de `GET /admin/stats`.
- TDD: sí
- Criterios de aceptación:
  - [ ] Comparaciones mes/mes anterior correctas con datos de 2 meses.
  - [ ] Instalación sin perfil → `profile: null` y no cuenta en `library`/`devices`.
  - [ ] `errors.byDay` tiene 30 entradas con ceros rellenos.
  - [ ] `features` incluye las 6 funciones aunque tengan 0.
  - [ ] Los tests de auth actuales (401, 429, 503) siguen pasando.
- Verificación: `npx vitest run --root apps/hub` y `npm run typecheck -w @aske/hub`

### T7 · Panel /admin profesional con Chart.js · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/hub/src/admin/page.ts`, `apps/hub/src/admin/ui/html.ts`, `apps/hub/src/admin/ui/css.ts`, `apps/hub/src/admin/ui/core.ts`, `apps/hub/src/admin/ui/tabs.ts` (si pasa de 700 líneas, `apps/hub/src/admin/ui/tabsUsers.ts`), `apps/hub/src/admin/vendor/chartjs.ts` (generado), `apps/hub/scripts/vendor-chart.mjs`, `apps/hub/scripts/seed-admin-demo.mjs`, `apps/hub/package.json`, `package-lock.json`, `.prettierignore`, `apps/hub/test/adminPage.test.ts` (nuevo)
- Leer como contexto: C1, C7; `apps/hub/src/admin/page.ts` actual; `apps/hub/migrations/*.sql`
- Qué hacer:
  1. Dependencia (Linux, desde la raíz): `npm install --save-dev chart.js@^4 -w @aske/hub --ignore-scripts`. Después `git diff --stat package-lock.json` debe mostrar solo entradas de `chart.js` y `@kurkle/color` (más la línea de `devDependencies` de `apps/hub`); si cambia algo más, `git checkout package-lock.json` y repite. Confirma con `npm ci`.
  2. `scripts/vendor-chart.mjs` lee `node_modules/chart.js/package.json` (versión) y `dist/chart.umd.min.js`, y escribe `src/admin/vendor/chartjs.ts` con: comentario de licencia MIT de Chart.js y «generado, no editar», `export const CHART_JS_VERSION = '…'` y `export const CHART_JS_SOURCE = <JSON.stringify(fuente)>`. Script `"vendor:chart": "node scripts/vendor-chart.mjs"`. Añade el archivo a `.prettierignore`. Está exento del límite de líneas por ser generado.
  3. `page.ts` sirve los archivos de C7 con las cabeceras actuales (CSP igual); `/admin/chart.js` con `Cache-Control: public, max-age=86400`.
  4. UI en español, paleta ámbar única (sobre fondo oscuro; variaciones de ámbar con opacidad para las series), aspecto de panel profesional: cabecera fija con logo de texto, selector de mes, «Actualizado hh:mm» y Salir; barra de pestañas (Resumen, Usuarios, Música, Funciones, Errores) con estado en `location.hash`; rejilla de tarjetas KPI con flecha y % frente al mes anterior; tablas con cabecera fija y orden al pulsar la cabecera; estado vacío «Sin datos» en cada bloque; responsive (≥ 360 px). Destruye las gráficas anteriores al cambiar de pestaña o de mes.
     - **Resumen**: KPIs de `overview`; línea de 6 meses (minutos y usuarios activos); donut de plataformas; barras de versiones.
     - **Usuarios**: donuts de SO y navegador, barras de versiones de Android, tabla de top modelos; tabla de usuarios (Usuario N, alta, último envío, plataforma, versión, dispositivo, idioma, minutos con Δ, reproducciones, canciones, fallos 30 d) con buscador. Al pulsar una fila, ficha (panel lateral o diálogo, cerrable con Esc): perfil, historial de 6 meses (barras), tops, hábitos por hora, funciones y fallos; «Sin permiso ampliado» si `profile` es null.
     - **Música**: top canciones y artistas (tabla con barra proporcional), barras de horas (24) y de días (L–D), tarjetas de sesiones (media, más larga, % sin conexión), biblioteca (media/mediana/máx. de canciones y playlists), donuts de dónde guarda, idioma y grupos.
     - **Funciones**: barras agrupadas de usos mes vs anterior por función, tabla con usuarios por función; nombres legibles (Radio, Podcasts, Crear Jam, Unirse a Jam, Modo estudio, Descargas de YouTube).
     - **Errores**: KPI de 30 días vs anteriores, línea apilada por día (Reproducir/Descargar/Guardar), tabla por versión y tabla por causa con nombres legibles (Sin conexión, Red, Permiso, No encontrado, Almacenamiento lleno, Formato, Otro).
  5. Todo dato de usuario con `textContent`; nunca `innerHTML` con datos.
  6. `scripts/seed-admin-demo.mjs` + script `"seed:demo"`: genera SQL con ~25 instalaciones ficticias (etiquetas, plataformas, versiones, 6 meses de `telemetry_months`, perfiles para ~60 %, hábitos, errores y detalles de 60 días) y lo ejecuta con `npx wrangler d1 execute DB --local --file <tmp> --config apps/hub/wrangler.jsonc`. Se niega a ejecutarse con `--remote`. Antes borra solo filas de telemetría.
- TDD: no (sí el test de `adminPage.test.ts`: las 5 rutas responden con su `Content-Type` y la CSP; `CHART_JS_VERSION` coincide con `node_modules/chart.js/package.json`)
- Criterios de aceptación:
  - [ ] Ningún archivo escrito a mano pasa de 800 líneas; funciones < 50.
  - [ ] Sin errores de CSP en la consola del navegador al abrir el panel.
  - [ ] Con `seed:demo`, las 5 pestañas muestran gráficas y la ficha de usuario abre y cierra.
  - [ ] `package-lock.json` solo con los cambios de `chart.js`.
- Verificación: `npx vitest run --root apps/hub test/adminPage.test.ts`; `npm run hub:migrate:local && npm run seed:demo -w @aske/hub && npm run dev:hub` y abrir <http://localhost:8788/admin> con la clave de `apps/hub/.dev.vars`

## Cierre (orquestador, tras el grupo C)

1. `npm run check` y `npm run test:e2e` (reinicia wrangler tras cada build).
2. Capturas (Playwright según `apps/web/test/browser/README.md`, `CHROME_PATH`): las 5 pestañas y la ficha de usuario con `seed:demo`, en escritorio y a 390 px; el aviso normal y el de «datos nuevos» en la app (ancho móvil).
3. Actualizar `docs/ESTADO.md` y la tabla de fases de `docs/v2/architecture.md`. No desplegar, no publicar, no subir versión.

## Riesgos / dudas abiertas

- **Retirar solo los datos ampliados.** El diseño no tiene un interruptor aparte: quien quiera dejar de enviar lo ampliado apaga Estadísticas entera (se borra todo). Opciones:
  - **Un solo interruptor; la ampliación solo se pregunta (Recomendada)**: más simple y menos texto, que es lo que pidió el usuario. Inconveniente: no se puede volver a «solo lo básico» sin apagar todo.
  - **Segundo interruptor en Ajustes «Enviar también los datos ampliados»**: retirada granular (más fiel al RGPD); al apagarlo habría que borrar en el Hub solo perfil, hábitos y detalles (endpoint nuevo `DELETE /telemetry/extra`). Más trabajo y más texto en pantalla.
  - Por qué la primera: cumple «retirar es tan fácil como dar» (un interruptor), y el usuario pidió menos texto.
- **El enlace de la política** apunta a `docs/PRIVACY.md` en GitHub (`main`): hasta hacer `git push` el enlace muestra la versión anterior. No es un problema en local.
- **Modelo del móvil**: en la WebView de Android el UA lleva el modelo; si alguna versión de Android lo recorta («K»), el modelo llega vacío. Sacarlo del plugin `AskeNative` sería exacto pero exige APK nuevo; se deja para otra fase.
- **Plan gratuito D1**: ~20 filas por informe en el peor caso; con el tope de 5000 instalaciones podría acercarse a las 100 000 escrituras diarias, pero con el uso real (decenas de amigos) queda muy lejos.
- **Archivo generado grande** (`vendor/chartjs.ts`, ~200 KB en una línea): se versiona para que el despliegue no dependa de pasos previos; se actualiza con `npm run vendor:chart -w @aske/hub` y el test avisa si se desincroniza.
- Mientras T3 esté hecho y T6 no, el typecheck del Hub falla en `admin/stats.ts` (usa `errorsSince`); se resuelve en el grupo C.
