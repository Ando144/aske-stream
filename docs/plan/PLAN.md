# PLAN: v0.10.0 — reproducción sin red fiable, cola persistente, playlists fuera de la biblioteca y panel de administrador

Fecha: 2026-12-16 · Estado: COMPLETADO

## Objetivo

1. Que una canción guardada en el móvil suene siempre sin red, que «play» funcione tras un fallo sin reiniciar la app y que, si la canción necesita internet, se salte a la siguiente disponible en el móvil.
2. Que al matar y reabrir la app (también sin red) todo siga igual: canción, segundo, «A continuación», aleatorio.
3. Opción por playlist para sacar sus canciones de la biblioteca principal (sincronizada en dispositivo, Drive y Cloudflare).
4. Fase 8: estadísticas anónimas con consentimiento y panel `/admin` servido por el Hub.
5. Cerrar los tres pendientes MEDIO de `docs/ESTADO.md` y preparar la publicación de v0.10.0.

## Causa del fallo de reproducción (análisis del código)

- **A. Sin red, el watchdog no hace nada.** `stallWatchdog.ts` → `decideWhileStuck` devuelve `none` si `!online`, y `retryNow()` sale sin hacer nada si no hay red. Si la canción empezó por streaming (Cloudflare) y mientras tanto se guardó en la caché sin conexión (la rotación `scheduleRunThrottled` se lanza justo al cargar cada canción y descarga la actual y la siguiente), al entrar en modo avión **nunca se recarga desde la copia local**: se queda parada hasta que se rinde a los 10 min.
- **B. «Play» después de un fallo no recarga.** `togglePlay()` solo vuelve a cargar si `audio.src` está vacío. Tras un error o tras rendirse el watchdog, `audio.src` sigue apuntando al stream muerto y `audio.play()` no hace nada. Solo un reinicio (elemento nuevo, `src` vacío) lo arreglaba.
- **C. `reloadCurrent()` se calla.** Si `sourceFor` devuelve `null` (sin red y sin copia), hace `return` sin avisar ni saltar.
- **D. La cola se borra al reabrir.** En el arranque `useLibrary.tracks` está vacío hasta que se lee IndexedDB (y `useOffline.entries` hasta `ready`). Si se pulsa play antes, `loadCurrent` cree que ninguna canción se puede reproducir y su bucle llama a `step()`, que **consume la cola** (`queue.slice(1)`) y lleva el cursor al final (con repetir todo, incluso abre una ronda aleatoria nueva). Por eso desaparecía «A continuación» y volvían canciones ya escuchadas.
- **E. El segundo exacto se pierde.** `persist()` solo corre cada 15 s mientras suena, al pausar y en `pagehide` (que Android no siempre lanza al matar la app).

## Decisiones de arquitectura

- Lógica pura nueva `player/playable.ts` (`nextPlayable`) que busca la siguiente canción reproducible **sin mutar** el estado; si no hay ninguna, no se toca nada (sin bucles ni colas vacías) — arregla D y da la regla de salto.
- Regla de salto: la canción saltada **no se quita**: en la lista sigue en su sitio («Anterior» vuelve a ella) y en «A continuación» se queda en su posición; solo se saca de la cola la que sí suena.
- `loadCurrent` espera a que la biblioteca y la caché sin conexión estén cargadas (máx. 8 s) antes de decidir que algo no se puede reproducir.
- El watchdog conoce si la canción tiene copia local (`localCopy` en la muestra): sin red y con copia → recarga ya (la fuente local gana en `resolveAudio`); sin red y sin copia → acción nueva `skip`.
- `rt.broken` marca el elemento como roto tras error o rendición; `togglePlay` y el «play» de la notificación recargan la fuente en ese caso.
- Posición en una clave pequeña aparte (`player-pos`), escrita cada 2 s mientras suena y en `visibilitychange → hidden`; el resto del estado se guarda en cada cambio de cursor/cola como hasta ahora.
- Playlists ocultas: campo opcional `hiddenFromLibrary` en `Playlist` (ausente = visible), así clientes antiguos y Drive (que conserva campos desconocidos con `...pl`) no rompen nada. En D1, columna con `DEFAULT 0`. Un Worker antiguo responde 400 `validation_error` → `cloudflare_outdated` (mismo patrón que `pinned`), y el aviso de «actualiza tu servidor» ya existente hace el resto.
- Visibilidad: una canción se oculta si está en al menos una playlist oculta y en ninguna playlist normal (y no está en «Me gusta», que cuenta como playlist normal: confirmado por Andoni). Se aplica al calcular, no se guarda nada por canción, así vale para lo ya guardado y lo que se añada después.
- Telemetría: Hub propio (`/hub/v1/telemetry`), clave de instalación aleatoria de 64 hex distinta de la de grupos; el Hub solo guarda su SHA-256 (seudónimo). Sin nombres de personas; los títulos solo en el resumen de escucha (no en fallos). Envío como mucho cada 20 h. Se reutiliza `MonthStats`/`sanitizeMonthStats` y `buildMonthStats` de grupos.
- Panel: HTML/JS/CSS servidos por el Worker del Hub en `/admin` (no están en `apps/web`, así que nada llega al APK). Clave en el secret `ADMIN_KEY`; la API `/hub/v1/admin/stats` exige `Authorization: Bearer`. `Authorization` **no** se añade a los `allowHeaders` de CORS, así que solo se puede llamar desde el mismo origen. Todo se pinta con `textContent`.
- **Un solo permiso «Estadísticas» (decisión de Andoni):** una única pregunta y un único interruptor activan a la vez el Recap local y el envío anónimo. Desaparecen la pregunta y el interruptor propios del Recap. El texto dice claramente que se envían datos anónimos al Hub (consentimiento informado).
- Migración del permiso: quien tenía el Recap encendido (`stats-consent = 'on'`, sin la clave nueva) pasa a `legacy`: el Recap sigue grabando y viéndose, pero **no se envía nada** hasta que acepte la pregunta nueva. Si responde «No», se apaga el Recap (deja de grabar y de verse), pero **su historial local no se borra** (decisión de Andoni): si más adelante dice «Sí», lo recupera. Puede borrarlo cuando quiera desde Ajustes. Un `off` antiguo pasa a `off` (no se le vuelve a preguntar; puede encenderlo en Ajustes). Un `unset` antiguo sigue en `unset`.
- Compartir escuchas con grupos sigue siendo un permiso aparte y **no** activa el envío anónimo. Ya no enciende el Recap por su cuenta: se graba historial local si las estadísticas están en `on` o en `legacy`, o si está activo compartir con grupos. Al apagar el último de los dos permisos se borra el historial, salvo en el «No» de un usuario `legacy`, que lo conserva.
- i18n: textos nuevos en módulos propios (`i18n/libraryScope.ts` nuevo, y `i18n/playback.ts` e `i18n/stats.ts`, que ya existen y ya están conectados) para que las tareas paralelas no se pisen en `es/en/eu.ts`.

## Contratos (interfaces compartidas)

### Reproductor (T1)

```ts
// apps/web/src/player/playable.ts (puro)
export interface Cursor {
  currentId: string | null;
  index: number;
  fromQueue: boolean;
  queue: string[];
  context: string[];
  repeat: RepeatMode;
}
export type CursorMove = Pick<Cursor, 'currentId' | 'index' | 'queue' | 'fromQueue'>;
/** Orden: actual (si includeCurrent) → cola en orden → lista desde index+1 (con repeat 'all' da
 *  una sola vuelta hasta index, sin barajar). Nunca visita dos veces la misma posición.
 *  Las no reproducibles se quedan donde estaban. null = ninguna; el llamador no cambia nada. */
export function nextPlayable(
  c: Cursor,
  canPlay: (id: string) => boolean,
  opts: { includeCurrent: boolean },
): CursorMove | null;

// apps/web/src/player/stallWatchdog.ts
export type StallAction = 'none' | 'nudge' | 'reload' | 'skip' | 'give-up';
StallSample += { localCopy: boolean }; // la canción actual tiene archivo o caché local
```

`stores/player.ts` (internos): `canPlayNow(id)` = archivo del dispositivo || entrada en caché sin conexión || (`canUseNetwork()` && ubicación en la nube); `waitForLibrary(8000)` espera `useLibrary.loaded && useOffline.ready`; `skipToPlayable(reason)` usa `nextPlayable` + toast. Claves de localStorage: `player-v2` (igual que ahora) y `player-pos` = `{ id: string; at: number }`.

Textos nuevos en `apps/web/src/i18n/playback.ts`: `playback.skippedOffline` («"{title}" necesita internet. Suena la siguiente que tienes en el móvil.»), `playback.nothingOffline` («Sin internet no queda ninguna canción de esta lista guardada en el móvil. Cuando vuelva la conexión, dale a play.»).

### Playlists fuera de la biblioteca (T2, T4)

```ts
// packages/shared/src/index.ts → interface Playlist
/** Its songs stay out of the main library (unless another normal playlist has them). Absent = false. */
hiddenFromLibrary?: boolean;
```

- D1: `apps/api/migrations/0009_playlist_hidden.sql` → `ALTER TABLE playlists ADD COLUMN hidden_from_library INTEGER NOT NULL DEFAULT 0;`
- API: el `PATCH` de playlist que ya usa `api.updatePlaylist` acepta `{ hiddenFromLibrary: boolean }` (añadido al `PatchPlaylist` parcial); todas las respuestas `Playlist` (incluida la biblioteca) llevan `hiddenFromLibrary: boolean` (`toPlaylist`: `!!r.hidden_from_library`).
- `LibraryHome` (`storage/types.ts`): `setPlaylistHidden(id: string, hidden: boolean): Promise<Playlist>`.
- `LibraryState` (`stores/libraryState.ts`): `setPlaylistHidden(id: string, hidden: boolean): Promise<void>` (optimista con `mutate`, revierte si falla).
- `apps/web/src/lib/mainLibrary.ts` (puro):
  ```ts
  export function hiddenTrackIds(
    playlists: readonly Playlist[],
    isLiked: (id: string) => boolean,
  ): Set<string>;
  export function mainLibraryIds(
    order: readonly string[],
    tracks: Record<string, LocalTrack>,
    playlists: readonly Playlist[],
  ): string[]; // sin podcasts y sin ocultas
  ```
- `stores/library.ts`: `useMainLibraryTracks(): LocalTrack[]` (como `useAllTracks` pero sin ocultas) y `useHiddenTrackIds(): Set<string>`.
- Textos en `apps/web/src/i18n/libraryScope.ts` (`libraryScopeEs/En/Eu`, conectado en `es/en/eu.ts` por T2): `scope.hide` «Sacar de la biblioteca principal», `scope.show` «Volver a la biblioteca principal», `scope.hideHint` «Sus canciones solo saldrán en esta playlist y en el buscador.», `scope.badge` «Fuera de la biblioteca», `scope.hiddenToast` «Las canciones de "{name}" ya no salen en Canciones ni en el aleatorio. Siguen aquí y en el buscador.», `scope.shownToast` «Las canciones de "{name}" vuelven a la biblioteca.»

### Telemetría (T3, T5, T6)

```ts
// packages/shared/src/telemetry.ts  (export "./telemetry" en packages/shared/package.json)
import type {
  MonthStats,
  MonthTopTrack,
  MonthTopArtist,
  RankedTrack,
  RankedArtist,
} from './groups';
export const TELEMETRY_LIMITS = {
  bodyMaxBytes: 32 * 1024,
  maxMonths: 2,
  maxErrorCount: 10_000,
  reportEveryMs: 20 * 3600 * 1000,
  keepMonths: 13,
  errorsKeepDays: 90,
  maxInstalls: 5000,
  newInstallsPerIpDay: 5,
  versionMax: 20,
} as const;
export type TelemetryErrorKind = 'play' | 'download' | 'save';
export type TelemetryPlatform = 'android' | 'web';
export interface TelemetryReport {
  appVersion: string; // /^\d+\.\d+\.\d+(-[\w.]+)?$/, ≤ versionMax
  platform: TelemetryPlatform;
  months: MonthStats[]; // 0..maxMonths (mes actual y, si cambió, el anterior)
  errors: Partial<Record<TelemetryErrorKind, number>>; // enteros 0..maxErrorCount desde el último envío
}
export function sanitizeTelemetryReport(raw: unknown, now: number): TelemetryReport | null;
export interface AdminUser {
  label: number; // "Usuario N": número fijo asignado al darse de alta
  platform: TelemetryPlatform;
  appVersion: string;
  firstSeen: number;
  lastSeen: number;
  minutes: number;
  plays: number;
  topTracks: MonthTopTrack[];
  topArtists: MonthTopArtist[];
  history: { month: string; minutes: number }[]; // últimos 6 meses
}
export interface AdminStats {
  month: string;
  generatedAt: number;
  totals: {
    installs: number;
    active7d: number;
    active30d: number;
    minutes: number;
    plays: number;
    byVersion: { version: string; installs: number }[];
    byPlatform: { platform: TelemetryPlatform; installs: number }[];
  };
  topTracks: RankedTrack[];
  topArtists: RankedArtist[]; // top 20 del mes entre todos
  users: AdminUser[]; // ordenados por label
  errors: { kind: TelemetryErrorKind; appVersion: string; count: number }[]; // últimos 30 días
}
```

Endpoints del Hub:

| Método y ruta                                       | Cabeceras                           | Respuesta         | Límite                                                                                        |
| --------------------------------------------------- | ----------------------------------- | ----------------- | --------------------------------------------------------------------------------------------- |
| `POST /hub/v1/telemetry` (cuerpo `TelemetryReport`) | `X-Device-Key` (64 hex)             | 204               | 12/h por IP; altas nuevas 5/día por IP; tope `maxInstalls` → 503 `telemetry_full`             |
| `DELETE /hub/v1/telemetry`                          | `X-Device-Key`                      | 204 (idempotente) | 20/10 min                                                                                     |
| `GET /hub/v1/admin/stats?month=YYYY-MM`             | `Authorization: Bearer <ADMIN_KEY>` | `AdminStats`      | fallos de clave 10/h por IP → 429; sin `ADMIN_KEY` (o < 32 caracteres) → 503 `admin_disabled` |
| `GET /admin`, `/admin/app.js`, `/admin/app.css`     | —                                   | página            | —                                                                                             |

Migración del Hub `apps/hub/migrations/0006_telemetry.sql`:

```sql
CREATE TABLE telemetry_installs (
  install_hash TEXT PRIMARY KEY, label_no INTEGER NOT NULL UNIQUE,
  platform TEXT NOT NULL, app_version TEXT NOT NULL,
  first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL);
CREATE TABLE telemetry_months (
  install_hash TEXT NOT NULL, month TEXT NOT NULL, stats_json TEXT NOT NULL, updated_at INTEGER NOT NULL,
  PRIMARY KEY (install_hash, month));
CREATE INDEX telemetry_months_month ON telemetry_months(month);
CREATE TABLE telemetry_errors (
  install_hash TEXT NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL, app_version TEXT NOT NULL,
  count INTEGER NOT NULL, PRIMARY KEY (install_hash, day, kind, app_version));
CREATE INDEX telemetry_errors_day ON telemetry_errors(day);
```

Repositorio del Hub (`apps/hub/src/telemetry/repo.ts`, lo usan T3 y T5):

```ts
export interface TelemetryRepo {
  upsertInstall(
    hash: string,
    platform: TelemetryPlatform,
    version: string,
    now: number,
  ): Promise<'new' | 'known'>;
  countInstalls(): Promise<number>;
  putMonth(hash: string, stats: MonthStats, now: number): Promise<void>;
  addErrors(
    hash: string,
    day: string,
    version: string,
    errors: TelemetryReport['errors'],
  ): Promise<void>;
  erase(hash: string): Promise<void>;
  // para el panel (T5)
  listInstalls(): Promise<
    {
      hash: string;
      label: number;
      platform: TelemetryPlatform;
      version: string;
      firstSeen: number;
      lastSeen: number;
    }[]
  >;
  monthsSince(fromMonth: string): Promise<{ hash: string; month: string; statsJson: string }[]>;
  errorsSince(
    fromDay: string,
  ): Promise<{ kind: TelemetryErrorKind; version: string; count: number }[]>;
}
export class D1TelemetryRepo implements TelemetryRepo {
  constructor(db: D1Database);
}
```

Permiso único (T6, en `apps/web/src/stores/stats.ts`):

```ts
export type StatsConsent = 'unset' | 'legacy' | 'on' | 'off';
// localStorage: 'stats-consent-v2'. Si falta, se deriva una vez de 'stats-consent':
//   'on' → 'legacy', 'off' → 'off', resto → 'unset'.
interface StatsState {
  consent: StatsConsent;
  /** true → 'on' (Recap + envío). false → 'off': deja de grabar y borra el historial local
   *  salvo que compartir con grupos siga activo o se pase keepHistory (el «No» de un 'legacy'). */
  setEnabled(on: boolean, opts?: { keepHistory?: boolean }): Promise<boolean>;
  clearHistory(): Promise<boolean>;
  loadRecap(period: RecapPeriod): Promise<RecapSummary>;
}
export function isRecording(): boolean; // consent ∈ {on, legacy} || useGroups.consent === 'on'
export function recapVisible(c: StatsConsent): boolean; // on | legacy
export function maySendTelemetry(c: StatsConsent): boolean; // solo 'on'
```

Cliente de envío (T7): clave `telemetry-key` (64 hex, `crypto.getRandomValues`), `telemetry-last` (epoch ms), `telemetry-errors` (contadores), `telemetry-erase-pending` (boolean). T7 se suscribe a `useStats` y, cuando `consent` pasa de `'on'` a otro valor, hace el `DELETE` (T6 no importa nada de T7). Para contar fallos: `countError(kind: TelemetryErrorKind): void` en `apps/web/src/telemetry/errors.ts` (no hace nada si `!maySendTelemetry(consent)`).

## Tareas

### Fase 1

### T1 · Reproductor: fallos sin red y cola persistente · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/player.ts`, `apps/web/src/player/playable.ts` (nuevo), `apps/web/src/player/stallWatchdog.ts`, `apps/web/src/player/stallRecovery.ts`, `apps/web/src/player/audioEvents.ts`, `apps/web/src/player/runtime.ts`, `apps/web/src/player/mediaSession.ts`, `apps/web/src/player/types.ts`, `apps/web/src/i18n/playback.ts`, `apps/web/test/playable.test.ts` (nuevo), `apps/web/test/playerOffline.test.ts` (nuevo), `apps/web/test/stallWatchdog.test.ts`
- Leer como contexto: sección «Causa del fallo» de este plan, `apps/web/src/storage/media.ts`, `apps/web/src/player/queue.ts`, `apps/web/src/stores/offline.ts` (`ready`, `entries`), `apps/web/src/stores/connectivity.ts`, `apps/web/test/playerPauseDuringLoad.test.ts` (cómo se simula `Audio`).
- Qué hacer:
  1. `playable.ts` con `nextPlayable` según el contrato (puro, con tests primero).
  2. `loadCurrent`: antes de decidir, `await waitForLibrary(8000)`; luego usa `nextPlayable(..., { includeCurrent: true })` con `canPlayNow`; si devuelve `null`, no muta nada, pausa, `rt.broken = true` y toast `playback.nothingOffline`; si eligió otra distinta de la pedida, toast `playback.skippedOffline` con el título de la saltada. Quita el bucle con `step(false)`.
  3. `reloadCurrent`: si no hay fuente, llama a `skipToPlayable` (salta con aviso o pausa con aviso) en vez de `return` en silencio.
  4. Watchdog: añade `localCopy` a la muestra (`stallRecovery` la calcula con una función que le pasa el player). Sin red + atascado ≥ `notifyAfterMs`: con copia → `reload`; sin copia → `skip`. `retryNow()` sin red: igual (no salir sin hacer nada). En `give-up`, el player intenta `skipToPlayable`; si no hay, pausa y `rt.broken = true`. Ajusta `isMidSongNetworkError`/`attachError` para que un error de red sin conexión vaya por la misma vía (sin saltos dobles: conserva la comprobación de `currentSrc`).
  5. `togglePlay` y el handler `play` de la notificación: si `rt.broken || audio.error` → `loadCurrent(true, position)`; `rt.broken = false` al recibir `playing`.
  6. Persistencia: `player-pos` cada 2 s mientras suena, en `pause`, en `pagehide` y en `visibilitychange` a `hidden`; al iniciar, `position` sale de `player-pos` si `id === currentId`. Asegura `persist()` tras cada cambio de cursor/cola (`step`, `playAt`, `playFromQueue`, `previous`, saltos). El arranque no debe tocar cola, cursor ni aleatorio hasta que el usuario pulse play.
  7. Sin bucles: un solo intento de salto por evento; `nextPlayable` acota la búsqueda; `rt.consecutiveErrors` se mantiene.
- TDD: sí
- Criterios de aceptación:
  - [ ] Test: con biblioteca aún sin cargar, pulsar play espera y reproduce la canción guardada en el segundo guardado; la cola y el índice no cambian.
  - [ ] Test: sin red y sin ninguna canción local, play no cambia `queue`, `index` ni `currentId`, pausa y avisa una vez.
  - [ ] Test: sin red, la actual sin copia → salta a la siguiente con copia (de la cola primero, luego de la lista) con aviso; la saltada sigue en la lista/cola.
  - [ ] Test: atascada sin red y con copia local → acción `reload` (no espera al `online`); sin copia → `skip`.
  - [ ] Test: tras `give-up` o error, `togglePlay` vuelve a resolver la fuente (llama a `resolveAudio`) en vez de solo `audio.play()`.
  - [ ] Test: reinicio simulado (recargar el módulo con `player-v2` y `player-pos` guardados) recupera canción, segundo, cola, lista, `contextShuffled` y `shuffleCycles`.
  - [ ] Textos nuevos en es/en/eu dentro de `i18n/playback.ts`.
- Verificación: `npx vitest run test/playable.test.ts test/playerOffline.test.ts test/stallWatchdog.test.ts test/playerShuffle.test.ts test/playerPauseDuringLoad.test.ts test/queue.test.ts --root apps/web` y `npm run typecheck`

### T2 · Playlists fuera de la biblioteca: datos y sincronización · Grupo A · Estado: HECHA

- Archivos (exclusivos): `packages/shared/src/index.ts`, `apps/api/migrations/0009_playlist_hidden.sql` (nuevo), `apps/api/src/lib/db.ts`, `apps/api/src/routes/playlists.ts`, `apps/api/test/unit.test.ts`, `apps/web/src/api/client.ts`, `apps/web/src/storage/types.ts`, `apps/web/src/storage/homes.ts`, `apps/web/src/storage/drive/home.ts`, `apps/web/src/stores/libraryState.ts`, `apps/web/src/stores/libraryPlaylistActions.ts`, `apps/web/src/stores/library.ts`, `apps/web/src/lib/mainLibrary.ts` (nuevo), `apps/web/src/i18n/libraryScope.ts` (nuevo), `apps/web/src/i18n/es.ts`, `apps/web/src/i18n/en.ts`, `apps/web/src/i18n/eu.ts`, `apps/web/test/mainLibrary.test.ts` (nuevo), `apps/web/test/playlistHidden.test.ts` (nuevo), `apps/web/test/cloudflare/migrations.test.ts` (solo si enumera migraciones)
- Leer como contexto: cómo se hizo `pinned` (`migrations/0006_playlist_order_pin.sql`, `setPlaylistPinned` en `homes.ts`, `drive/home.ts`, `libraryPlaylistActions.ts`, `orOutdatedPin`), `apps/web/src/storage/drive/doc.ts`, `apps/web/src/cloudflare/migrations.ts`.
- Qué hacer: implementa el contrato «Playlists fuera de la biblioteca». Cloudflare: `setPlaylistHidden` con `PATCH { hiddenFromLibrary }`; renombra `orOutdatedPin` a `orOutdatedField` y úsalo para los dos. Dispositivo: igual que `setPlaylistPinned` del home de dispositivo. Drive: `editPlaylist` (sube `updatedAt`, así gana al fusionar). Acción optimista en el store. `mainLibrary.ts` puro con la regla de visibilidad (oculta = en ≥ 1 playlist oculta, en ninguna normal y sin «Me gusta»). Hooks `useMainLibraryTracks` y `useHiddenTrackIds` memoizados en `stores/library.ts`. Crea `i18n/libraryScope.ts` con todas las claves del contrato en es/en/eu y conéctalo en `es.ts`, `en.ts`, `eu.ts`. Comprueba que el paquete del Worker que la app despliega en Cloudflare de los amigos incluye la migración 0009 (busca de dónde sale `manifest.migrations`).
- TDD: sí
- Criterios de aceptación:
  - [ ] Test de `hiddenTrackIds`/`mainLibraryIds`: oculta solo si todas sus playlists son ocultas; visible si también está en una normal o en «Me gusta»; podcasts fuera; playlists sin el campo cuentan como normales.
  - [ ] Test API: `PATCH { hiddenFromLibrary: true }` guarda y devuelve el campo; filas antiguas devuelven `false`; un cuerpo con campo desconocido sigue dando 400.
  - [ ] Test web: con Cloudflare, un 400 `validation_error` al ocultar → error `cloudflare_outdated` y el store revierte.
  - [ ] Test Drive: ocultar sube `updatedAt` y el campo sobrevive a `parseDoc`/fusión.
  - [ ] Test de paridad de i18n en verde.
- Verificación: `npx vitest run test/mainLibrary.test.ts test/playlistHidden.test.ts --root apps/web`, `npm run test -w @aske/api`, `npm run typecheck`

### T3 · Hub: recepción y borrado de estadísticas anónimas · Grupo A · Estado: HECHA

- Archivos (exclusivos): `packages/shared/src/telemetry.ts` (nuevo), `packages/shared/package.json` (solo `exports`), `packages/shared/test/telemetry.test.ts` (nuevo), `apps/hub/migrations/0006_telemetry.sql` (nuevo), `apps/hub/src/telemetry/repo.ts` (nuevo), `apps/hub/src/telemetry/routes.ts` (nuevo), `apps/hub/src/index.ts`, `apps/hub/src/cleanup.ts`, `apps/hub/test/telemetry.test.ts` (nuevo)
- Leer como contexto: `apps/hub/src/groups/statsRoutes.ts` y `groups/auth.ts` (`deviceHashOf`, `readJsonBody`), `apps/hub/src/lib/rateLimit.ts`, `packages/shared/src/groups.ts` (`sanitizeMonthStats`, `isAcceptableMonth`), `apps/hub/test/sqliteD1.ts` y `groupStats.test.ts` (cómo se prueban rutas con D1).
- Qué hacer: tipos y `sanitizeTelemetryReport` en shared (rechaza versiones raras, plataformas desconocidas, meses no aceptables o repetidos, más de 2 meses, errores no enteros o > máximo; recorta textos con `sanitizeMonthStats`). Migración 0006. `D1TelemetryRepo` completo (también los métodos del panel, que usará T5; `label_no` = `COALESCE(MAX(label_no),0)+1` al dar de alta). Rutas `POST`/`DELETE /hub/v1/telemetry` montadas en `index.ts` antes del `app.all('/hub/*')`, con límites del contrato; cuerpo máx. 32 KB; la IP nunca se guarda (solo `rateLimitKey`). `cleanup.ts`: borra instalaciones sin verse en 13 meses (y sus filas), meses más viejos que `keepMonths` y errores de más de 90 días. No registres en logs claves ni cuerpos.
- TDD: sí
- Criterios de aceptación:
  - [ ] Tests de `sanitizeTelemetryReport` (válido, recortes, rechazos).
  - [ ] Test: `POST` válido → 204 y filas con `install_hash = sha256(clave)`, nunca la clave en claro; segundo `POST` del mismo mes sustituye el mes y suma errores del día.
  - [ ] Test: sin `X-Device-Key` válida → 400; cuerpo > 32 KB → 413; exceso de envíos → 429; tope de instalaciones → 503 `telemetry_full`.
  - [ ] Test: `DELETE` borra instalación, meses y errores de esa clave y es idempotente.
  - [ ] Test de limpieza por antigüedad.
- Verificación: `npm run test -w @aske/hub`, `npm run test -w @aske/shared`, `npm run typecheck`

### T4 · Playlists fuera de la biblioteca: pantallas y aleatorio · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/PlaylistMenu.tsx`, `apps/web/src/views/PlaylistView.tsx`, `apps/web/src/views/PlaylistsView.tsx`, `apps/web/src/views/LibraryView.tsx`, `apps/web/src/stores/player.ts` (solo `librarySongIds`), `apps/web/src/player/libraryLinks.ts`, `apps/web/src/i18n/libraryScope.ts`, `apps/web/src/help/articles/music.ts`, `apps/web/test/libraryLinksHidden.test.ts` (nuevo), `apps/web/src/storage/copy/run.ts`, `apps/web/src/storage/copy/endpoints.ts`, `apps/web/test/copyRun.test.ts`
- Leer como contexto: contrato de playlists, `apps/web/src/lib/mainLibrary.ts`, `apps/web/src/stores/library.ts`, la opción «Fijar» en `PlaylistMenu.tsx` como modelo, `apps/web/src/help/articles/types.ts`.
- Qué hacer: opción en el menú de cada playlist («Sacar de la biblioteca principal» / «Volver a la biblioteca principal», con `scope.hideHint` debajo) que llama a `setPlaylistHidden` y muestra el toast; los errores ya pasan por `reportError` (incluido `cloudflare_outdated`). Etiqueta `scope.badge` en la cabecera de la playlist y en su tarjeta de `PlaylistsView`. `LibraryView`: sin búsqueda usa `useMainLibraryTracks()` (también con los filtros «Me gusta» y «Descargadas»); con texto en el buscador busca en todas. El contexto `live: 'library'` y `librarySongIds()` del aleatorio general excluyen las ocultas; `watchAdditions` no mete canciones ocultas en la lista viva. Artículo de ayuda nuevo en `music.ts` (es/en/eu) que explica para qué sirve y que las canciones no se borran; enlázalo desde el menú si hay patrón de `helpId`.
  - **Copiar entre destinos (`storage/copy/`)** conserva la marca. Hoy `createPlaylist(name, trackIds)` la pierde.
    - Añade `setPlaylistHidden(id: string, hidden: boolean): Promise<unknown>` a las dependencias de copia (`run.ts`) y en `endpoints.ts`: el home usa `home.setPlaylistHidden`; Cloudflare usa `api.updatePlaylist(id, { hiddenFromLibrary })`.
    - En `applyAction`, si la acción es `create` y la playlist de origen (`action.sourceId`) tiene `hiddenFromLibrary`, se llama tras crearla. Si es `add` (fusiona con una ya existente), se respeta la marca que ya tenga el destino.
    - Si falla (p. ej. Cloudflare antiguo con `validation_error`), se registra con `console.warn` como la portada y la copia sigue. `plan.ts` no se toca.
- TDD: sí (lógica de `libraryLinks`/aleatorio y copia); la pantalla, sin test
- Criterios de aceptación:
  - [ ] Test: `watchAdditions` no añade a la lista viva una canción que solo está en playlists ocultas; sí si está también en una normal.
  - [ ] Test: la ronda aleatoria de la biblioteca (`librarySongIds`) no incluye ocultas.
  - [ ] Test (`copyRun.test.ts`): copiar una playlist oculta crea la de destino y llama a `setPlaylistHidden(destId, true)`. Una normal no lo llama. Al fusionar con una existente tampoco. Si `setPlaylistHidden` falla, la copia termina igual.
  - [ ] Manual: ocultar una playlist quita sus canciones de Canciones y siguen en la playlist y en el buscador; al mostrarla vuelven.
  - [ ] Test de enlaces de ayuda y de paridad i18n en verde.
- Verificación: `npx vitest run test/libraryLinksHidden.test.ts test/playerShuffle.test.ts test/copyRun.test.ts test/copyPlan.test.ts --root apps/web`, `npm run typecheck`, prueba manual con `npm run dev`

### T5 · Hub: API y página del panel `/admin` · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/hub/src/admin/routes.ts` (nuevo), `apps/hub/src/admin/stats.ts` (nuevo), `apps/hub/src/admin/page.ts` (nuevo), `apps/hub/src/env.ts`, `apps/hub/src/index.ts`, `apps/hub/wrangler.jsonc`, `apps/hub/.dev.vars.example` (nuevo), `apps/hub/test/admin.test.ts` (nuevo), `docs/hub.md`
- Leer como contexto: contrato de telemetría, `apps/hub/src/telemetry/repo.ts`, `apps/hub/src/groups/ranking.ts` (`buildGroupRanking`), `apps/hub/src/lib/crypto.ts`.
- Qué hacer: `ADMIN_KEY?: string` en `HubEnv`. `stats.ts` puro: arma `AdminStats` desde las filas del repo (totales, activos 7/30 días por `last_seen`, por versión y plataforma, top 20 entre todos con `buildGroupRanking`, usuarios por `label`, historial de 6 meses, errores de 30 días). `routes.ts`: `GET /hub/v1/admin/stats` con comparación de la clave en tiempo constante (compara los SHA-256), límite de fallos 10/h por IP, 503 si no hay clave válida configurada, `month` validado. `page.ts`: HTML + JS + CSS en cadenas servidas en `/admin`, `/admin/app.js`, `/admin/app.css` con CSP `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`, `X-Robots-Tag: noindex`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`. La página pide la clave (se guarda solo en `sessionStorage`), muestra totales, tablas y selector de mes, y pinta todo con `textContent`/`createElement` (nunca `innerHTML`). Paleta ámbar, textos en español. `wrangler.jsonc`: `run_worker_first` = `["/hub/*", "/admin", "/admin/*"]`. No añadas `Authorization` a CORS. Documenta en `docs/hub.md` cómo crear el secreto y abrir el panel.
- TDD: sí (API y `stats.ts`); la página, sin test salvo que se sirva con sus cabeceras
- Criterios de aceptación:
  - [ ] Test: sin clave o con clave incorrecta → 401; tras 10 fallos → 429; sin `ADMIN_KEY` → 503 `admin_disabled`.
  - [ ] Test: con clave correcta devuelve `AdminStats` con totales, top y «Usuario N» correctos sobre datos de prueba; ningún campo contiene `install_hash`.
  - [ ] Test: `/admin` y `/admin/app.js` responden con la CSP y `noindex`; el JS no contiene `innerHTML`.
  - [ ] Test: un preflight `OPTIONS` con `Authorization` desde otro origen no lo permite.
- Verificación: `npm run test -w @aske/hub`, `npm run typecheck`; manual: `ADMIN_KEY` en `apps/hub/.dev.vars`, `npm run dev:hub` y abrir `http://localhost:<puerto>/admin`

### T6 · App: un solo permiso «Estadísticas» (Recap + envío anónimo) · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/stats.ts`, `apps/web/src/stats/tracker.ts`, `apps/web/src/stores/groups.ts`, `apps/web/src/groups/sync.ts`, `apps/web/src/components/stats/ConsentSheet.tsx`, `apps/web/src/components/stats/StatsSettingsPanel.tsx`, `apps/web/src/components/stats/StatsPromptCard.tsx` (nuevo), `apps/web/src/views/RecapView.tsx`, `apps/web/src/views/GroupView.tsx`, `apps/web/src/components/study/StudyStats.tsx`, `apps/web/src/stores/study.ts` (solo la comprobación del permiso), `apps/web/src/App.tsx` (solo montar la tarjeta), `apps/web/src/i18n/stats.ts`, `apps/web/src/i18n/groups.ts` (solo textos que digan que compartir enciende el Recap), `apps/web/src/help/articles/stats.ts`, `apps/web/src/help/articles/privacy.ts`, `docs/PRIVACY.md`, `apps/web/test/statsConsent.test.ts` (nuevo) y los tests existentes de stats/grupos que dependan del permiso
- Leer como contexto: decisiones «Un solo permiso», «Migración del permiso» y «Compartir escuchas con grupos», contrato «Permiso único», `apps/web/src/main.tsx` (arranque del tracker), `apps/web/src/components/groups/GroupsConsent.tsx`.
- Qué hacer:
  1. `stores/stats.ts` según el contrato. Al cargar, deriva el estado de `stats-consent` una sola vez y guarda `stats-consent-v2`.
  2. `tracker.ts` graba si `isRecording()`. `setEnabled(false)` borra el historial solo si compartir con grupos no está activo y no se pasa `keepHistory`. La hoja llama a `setEnabled(false, { keepHistory: true })` cuando quien responde «No» está en `legacy`. Cuando se apague el último de los dos permisos, también se borra el historial (añádelo en `stores/groups.ts`).
  3. `stores/groups.ts`: activar compartir con grupos ya no llama a `useStats.setEnabled(true)`. `groups/sync.ts` sube si grupos está en `on` e `isRecording()`, sin exigir el permiso de estadísticas.
  4. Una sola pregunta, en `ConsentSheet.tsx`, reescrita con los textos combinados. La muestra una vez `StatsPromptCard`, montada en `App.tsx`: si el permiso está en `unset` o `legacy` y la biblioteca está cargada y tiene canciones. Si no se ha respondido, `RecapView` y `StudyStats` reutilizan esa misma hoja. No queda ninguna otra pregunta ni interruptor solo del Recap.
  5. El texto deja claro en lenguaje sencillo:
     - que se activan dos cosas: el Recap en tu móvil y el **envío anónimo** al servidor de Aske Stream;
     - qué se envía: versión, Android o web, minutos, lo más escuchado (títulos y artistas) y número de fallos sin nombres de canciones;
     - qué nunca se envía: nombre, correo ni ubicación;
     - que se puede apagar y borrar lo enviado cuando quieras.
       Para `legacy` hay una variante: «Tu Recap sigue igual hasta que respondas. Si dices que no, se apaga, pero tu historial se queda en tu móvil: si más adelante lo enciendes, lo recuperas».
  6. `StatsSettingsPanel` pasa a ser el único interruptor, «Estadísticas (Recap y envío anónimo)», con «Borrar mi historial» disponible también con el permiso apagado (para quien conserva historial tras el «No»). Si el permiso está en `legacy`, sale apagado y con un aviso para aceptar. Si hay un borrado pendiente en el servidor, lo indica (lee `telemetry-erase-pending` de localStorage).
  7. Actualiza los artículos de ayuda `stats.ts` y `privacy.ts` (es/en/eu). En `docs/PRIVACY.md` añade una sección nueva:
     - qué se guarda y que va con seudónimo (hash de una clave aleatoria);
     - plazos: 13 meses y 90 días para los fallos;
     - base legal: consentimiento;
     - cómo retirarlo y borrar lo enviado;
     - que compartir con grupos es un permiso aparte;
     - que, si alguien con el Recap antiguo dice «No», su historial se queda solo en su móvil (no se envía) hasta que lo borre o vuelva a activar el permiso.
- TDD: sí (estados, migración del permiso, grabar y borrar); hoja, tarjeta y Ajustes, sin test
- Criterios de aceptación:
  - [ ] Test: `stats-consent='on'` antiguo → `legacy`: `isRecording()` true, `maySendTelemetry` false, `recapVisible` true.
  - [ ] Test: `'off'` antiguo → `off`; sin clave → `unset`; la derivación solo ocurre una vez.
  - [ ] Test: `setEnabled(true)` → `on`; `setEnabled(false)` → `off` y borra el historial, salvo con grupos activo.
  - [ ] Test: un `legacy` que responde «No» → `off`, deja de grabar, el historial sigue en el repositorio y no hay borrado; después `setEnabled(true)` → `on` y `loadRecap` devuelve las escuchas antiguas.
  - [ ] Test: activar compartir con grupos no cambia `useStats.consent`; `syncGroupStats` sube con grupos `on` aunque las estadísticas estén en `off`.
  - [ ] No queda ningún componente que pregunte o active solo el Recap (búsqueda de `setEnabled(` revisada).
  - [ ] Test de paridad i18n y de enlaces de ayuda en verde.
- Verificación: `npx vitest run test/statsConsent.test.ts --root apps/web` + tests existentes de stats y grupos (`npx vitest run --root apps/web test/stats* test/group*`), `npm run typecheck`

### Fase 2

### T7 · App: envío anónimo y contador de fallos · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/telemetry/installKey.ts`, `apps/web/src/telemetry/errors.ts`, `apps/web/src/telemetry/report.ts` (nuevos), `apps/web/src/main.tsx` (arranque del envío), `apps/web/src/player/audioEvents.ts` (solo la llamada a `countError('play')`), `apps/web/src/stores/downloads.ts` (solo las llamadas a `countError('download' | 'save')`), `apps/web/test/telemetry.test.ts` (nuevo)
- Leer como contexto: contratos «Permiso único» y «Telemetría», `apps/web/src/stores/stats.ts` (ya con T6), `apps/web/src/groups/sync.ts` y `groups/snapshot.ts` (`buildMonthStats`, `buildUploads`), `apps/web/src/hub/client.ts` (`hubFetch`, `hubAvailable`).
- Qué hacer:
  1. `installKey.ts`: crear, leer y olvidar `telemetry-key`.
  2. `errors.ts`: `countError` (no cuenta nada si no hay permiso), más `takeErrorCounts` y `restoreErrorCounts`.
  3. `report.ts`, función `maybeReport()`: se llama al arrancar y al volver a primer plano (`visibilitychange`), desde `main.tsx`.
     - Solo envía si `maySendTelemetry(consent)`, `hubAvailable()` y han pasado 20 h (o cambió el mes).
     - Meses: el actual, y el anterior si cambió desde el último envío, con `buildMonthStats`.
     - Errores: los pendientes, que solo se ponen a cero si el envío sale bien.
  4. Suscripción a `useStats`: cuando el permiso deja de ser `on`, hace `DELETE`, olvida la clave y los contadores. Si falla (sin red), guarda `telemetry-erase-pending` y lo reintenta al arrancar y con el evento `online`. Con `legacy` no se envía nunca, y por eso su «No» no lanza ningún `DELETE` (no hay nada enviado). Retirar el permiso desde `on` siempre borra lo enviado al Hub, aunque el historial local se conserve.
  5. `countError` en el error de reproducción (no en los reintentos del watchdog), en las descargas fallidas y en los guardados fallidos. No hay textos nuevos: los avisos visibles son de T6.
- TDD: sí
- Criterios de aceptación:
  - [ ] Test: con `unset`, `legacy` u `off` no hay ninguna petición ni se cuentan fallos.
  - [ ] Test: con `on`, envía como mucho una vez cada 20 h con versión, plataforma, meses y errores, y la cabecera `X-Device-Key`.
  - [ ] Test: un envío fallido conserva los contadores; uno correcto los pone a cero.
  - [ ] Test: pasar de `on` a `off` llama a `DELETE` y olvida la clave; sin red deja el borrado pendiente y lo reintenta.
- Verificación: `npx vitest run test/telemetry.test.ts --root apps/web`, `npm run typecheck`; manual con `npm run dev` + `npm run dev:hub` (aceptar, ver el usuario en `/admin`, apagar y comprobar que desaparece)

### T8 · Pendientes MEDIO de la revisión v0.9.7 · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/downloads/cancel.ts`, `apps/web/src/stores/libraryTrackActions.ts`, `apps/web/src/stores/libraryState.ts`, `apps/web/test/downloadCancel.test.ts`, `apps/web/test/downloadSave.test.ts`, `apps/web/test/downloadsServerUpdate.test.ts` (nuevo)
- Leer como contexto: `docs/ESTADO.md` (Problemas conocidos), `apps/web/src/stores/downloads.ts` (suscripción a `useServerUpdate` hacia la línea 307 y `forgetCancelsFor` en `completeSave` hacia la 252), `apps/web/src/downloads/uploadCancels.ts`, `apps/web/test/uploadCancels.test.ts`.
- Qué hacer: (1) `deleteTrack(trackId, opts?: { silent?: boolean; store?: Pick<LibraryHome, 'deleteTrack'> }): Promise<boolean>` (sin toast si `silent`; `store` sustituye a `storeFor`; devuelve `false` si falló) y `discardSaved` lo usa en vez de `dropFromLibrary`, que se borra (mantén el `isOnlyOnDevice` actual pasando `store`). (2) Test de que, cuando `useServerUpdate` pasa de `behind: true` a `false`, se reintentan las cancelaciones pendientes. (3) Test de que `completeSave` llama a `forgetCancelsFor(videoId)`. (4) `downloadCancel.test.ts`: `afterEach(() => vi.unstubAllGlobals())`.
- TDD: sí
- Criterios de aceptación:
  - [ ] Ya no hay `dropFromLibrary`; los tests existentes de cancelar siguen en verde.
  - [ ] Dos tests nuevos (suscripción y `forgetCancelsFor`) en verde.
  - [ ] Ningún test deja globals modificados.
- Verificación: `npx vitest run test/downloadCancel.test.ts test/downloadSave.test.ts test/downloadsServerUpdate.test.ts test/uploadCancels.test.ts --root apps/web`

### T9 · Versión 0.10.0, notas y documentación · Grupo D · Estado: HECHA

- Archivos (exclusivos): `package.json`, `apps/web/package.json`, `apps/api/package.json`, `apps/hub/package.json`, `apps/mobile/package.json`, `packages/shared/package.json` (solo `version`), `tools/ingest/package.json`, `package-lock.json`, `docs/releases/v0.10.0.md` (nuevo), `docs/ESTADO.md`, `docs/v2/architecture.md`, `docs/plan/PLAN.md` (estados)
- Leer como contexto: `docs/releases/v0.9.7.md` (formato), este plan.
- Qué hacer: cambia la versión a `0.10.0` con un script de `node` (no `sed`) en los 7 `package.json` y en las entradas de esos paquetes en `package-lock.json` (sin `npm install`). Notas de la versión en lenguaje sencillo: música sin cortes sin red, cola que se mantiene, playlists fuera de la biblioteca (los amigos con Cloudflare deben actualizar su servidor desde la app), un solo permiso «Estadísticas» opcional que activa el Recap y el envío anónimo (quien ya tenía el Recap lo conserva, pero no envía nada hasta aceptar). `architecture.md`: fase 8 ✅ y nota corta del panel. `ESTADO.md`: v0.10.0 en «Hecho», quita los tres MEDIO resueltos, añade qué debe probar Andoni (modo avión con canción en streaming que también está en la caché, matar la app y reabrir sin red, ocultar una playlist en dos dispositivos, actualizar desde v0.9.7 con el Recap encendido y comprobar que sale la pregunta y no se envía nada hasta aceptar, aceptar y borrar estadísticas, que compartir con grupos sigue funcionando sin el permiso de estadísticas, abrir `/admin`) y los riesgos asumidos de este plan.
- TDD: no
- Criterios de aceptación:
  - [ ] Las 7 versiones y el lockfile dicen 0.10.0; `npm ci` no cambia el lockfile.
  - [ ] `npm run check` en verde (formato, tipos, tests, `docs:check`, build).
- Verificación: `npm run check`; después `npm run test:e2e`

## Pasos de publicación (los hace el orquestador tras T9 y la revisión)

1. `npm run check` y `npm run test:e2e` en verde; commits en Conventional Commits, autor Andoni, sin líneas de Claude.
2. **Nuevo secreto (una vez):** generar una clave larga (p. ej. `openssl rand -hex 32`), guardarla en el gestor de contraseñas de Andoni (nunca en el repo) y ejecutar desde `apps/hub`: `npx wrangler secret put ADMIN_KEY`. Para desarrollo local, copiarla en `apps/hub/.dev.vars` (ignorado por git).
3. Hub (antes que la web): `npm run hub:migrate:remote` (aplica `0006_telemetry.sql`) y `npm run deploy:hub`.
4. Cloudflare de Andoni: `npm run db:migrate:remote` (aplica `0009_playlist_hidden.sql`) y `npm run deploy`.
5. Comprobar: `https://<hub>/admin` pide la clave y muestra el panel vacío; `/hub/v1/health` responde.
6. `git push`, luego `git tag v0.10.0` y `git push origin v0.10.0` (la CI construye y publica los APK).
7. Avisar a los amigos con Cloudflare de que actualicen su servidor desde la app para usar «Sacar de la biblioteca principal».

## Riesgos / dudas abiertas

- Resuelto con Andoni: «Me gusta» cuenta como playlist normal; Recap y envío anónimo van bajo un solo permiso (ver Decisiones).
- Permiso único: quien tenía el Recap y responde «No» deja de ver y grabar el Recap, pero su historial se queda en el móvil (no se envía nada). Si luego dice «Sí», lo recupera; puede borrarlo en Ajustes. En `PRIVACY.md` hay que explicar que ese historial queda solo en el dispositivo.
- Quien comparte con grupos pero dice «No» a Estadísticas sigue grabando el historial en su móvil (los grupos lo necesitan), pero no ve el Recap ni envía nada anónimo.
- «Usuario N» es por instalación: el móvil y el ordenador de la misma persona cuentan como dos usuarios, y quien borra y vuelve a aceptar es un usuario nuevo. Sin cuentas no se puede unir sin identificar a la persona.
- Las cifras solo incluyen a quien acepta; «instalaciones» no son todas las instalaciones reales.
- Los títulos y artistas del resumen de escucha llegan al Hub (necesarios para «lo más escuchado»); van con seudónimo y no se muestran con ningún nombre de persona. El contador de fallos no lleva títulos.
- La rotación de la caché sin conexión no cambia: puede seguir guardando canciones de playlists ocultas si se escuchan.
- Clientes antiguos (≤ 0.9.7) no conocen `hiddenFromLibrary`: muestran todas las canciones, pero no borran la marca (Cloudflare usa columna aparte; Drive conserva campos con `...pl`).
- Si «sin cobertura» no pone `navigator.onLine` a `false`, la recuperación depende de los reintentos del watchdog (hasta 8) antes de saltar o pausar; con copia local, la recarga la encuentra en el primer reintento.
