# PLAN: 0.15 fase 2 — arreglos de la fase 1 + descargas rotas (D1) + YouTube roto (D2)

Fecha: 2026-12-18 · Estado: COMPLETADO

Fuera de este plan: subir versión, tag, APK y despliegues (los hace el orquestador cuando Andoni lo
pida). **Orden de despliegue: primero el hub (`npm run deploy:hub`, lleva la causa nueva
`youtube_changed`), después la web.** Cambia Java: antes del tag, `gh workflow run android.yml --ref main`.
Las decisiones de Andoni están en `docs/ESTADO.md`; no se vuelven a preguntar.

| Fase | Mejoras                                                   | Versión | Estado                        |
| ---- | --------------------------------------------------------- | ------- | ----------------------------- |
| 1    | 1 música en otro dispositivo · 2 copia en archivo         | 0.15    | HECHA (`16e7d7b`)             |
| 2    | 4 MEDIO de la fase 1 · 3 descargas rotas · 4 YouTube roto | 0.15    | **SE PROGRAMA AHORA** (T1-T7) |
| 3    | 5 letras con LRCLIB · 6 Android Auto                      | 0.16    | SOLO DISEÑO (D3-D4, al final) |

## Objetivo

Cerrar la 0.15: corregir los 4 fallos MEDIO de la copia en archivo; que la app detecte sola las
canciones cuyo audio ya no se puede abrir y ofrezca bajarlas otra vez sin perder listas ni me gusta
(D1); y que, cuando YouTube cambia algo, la app actualice yt-dlp sola (estable y después nightly),
reintente y, si aun así falla, deje las descargas en espera con un aviso claro (D2).

## Decisiones de arquitectura

- Una sola `RestoreSheet` global montada en `Shell` (`App.tsx`); los botones solo llaman a `open()` — así nunca hay dos hojas apiladas.
- `finishRestore` junta el pendiente nuevo con el que ya había (`mergePending`, puro y con tests) — nunca se pierde lo de otra copia.
- Copia demasiado grande al guardar → error propio `save_too_big` con texto que explica el límite — antes salía «inténtalo otra vez».
- `OtherDeviceSheet` se carga perezosa en sus 3 usos (`LazyOtherDeviceSheet`), y la clave/tipo de reanudar pasan a `otherDevice/resume.ts` — si un solo import es estático, el `import()` no separa nada.
- D1 solo en Android (`isNative`): en la web no hay descargador para arreglar nada.
- D1 revisa solo el audio del sitio actual: dispositivo (`locations.device`), Cloudflare (`locations.cloudflare`), Drive (`locations.drive`). Las `local-extras` no se revisan.
- D1 «roto» solo con prueba clara (archivo que no existe / 0 bytes, HTTP 404, Drive 404 o `trashed`); red, 401 o 5xx = «no se sabe» y se reintenta en otra vuelta — nunca falsas alarmas.
- Bajar otra vez = misma canción (mismo id): campo `replaceTrackId` por canción en la cola; el guardado sustituye el audio en vez de saltarla — playlists y me gusta intactos.
- Cloudflare: endpoint nuevo `PUT /api/ingest/tracks/:id/audio` (no se puede subir otra vez: la API da 409 por `sourceRef`). Si el Worker del amigo es antiguo (404 sin `code`), se marca `useServerUpdate.markOutdated()` y el aviso de actualizar servidor ya existente hace el resto.
- Drive: `driveHome.replaceAudio` sube un archivo nuevo, cambia `audioFileId` en `library.json` y manda el viejo a la papelera.
- D2 por escalones globales (estable → nightly → en espera 12 h), lógica pura en `engineRecovery.ts`; el canal se recuerda en `localStorage` (`downloader-recovery`).
- D2: solo se ponen «en espera» las canciones que fallan por `youtube_changed` (campo `heldUntil`); las demás siguen — un vídeo concreto roto no bloquea la cola.
- D2: el fallo que llega mientras se actualiza el motor no sube de escalón; solo se reintenta al acabar (el motor nativo hace descargas y actualizaciones en el mismo hilo).
- D2: volver al canal estable cuando la última versión estable de yt-dlp (GitHub API) tenga fecha más nueva que la nightly instalada; se comprueba en el refresco semanal.
- Telemetría: causa nueva `youtube_changed` en `TELEMETRY_ERROR_CAUSES` (shared); el hub la acepta al redesplegarse (el saneado usa esa lista) — por eso hub antes que web.
- Textos de D1 y D2 en módulos propios `i18n/repair.ts` e `i18n/ytEngine.ts` (patrón `i18n/backup.ts`), creados y registrados en una sola tarea para no chocar en `en/es/eu.ts`.

## Contratos (interfaces compartidas)

### T1 — copia

```ts
// backup/pending.ts (nuevo export)
export function mergePending(prev: PendingRestore | null, next: PendingRestore): PendingRestore;
// stores/backup.ts
export type BackupError =
  BackupParseError | 'read_failed' | 'save_failed' | 'save_too_big' | 'apply_failed';
// components/otherDevice/resume.ts
export type OtherDeviceStep = 'choose' | 'role' | 'syncOld' | 'syncNew' | 'listsOld' | 'listsNew';
export const OTHER_DEVICE_RESUME_KEY = 'other-device-resume';
// components/otherDevice/LazyOtherDeviceSheet.tsx — mismas props que OtherDeviceSheet
export function LazyOtherDeviceSheet(props: OtherDeviceSheetProps): JSX.Element | null;
```

### D1 — revisión de salud (T2 puro, T6 lo usa)

```ts
// apps/web/src/downloads/health.ts
export const HEALTH_KEY = 'repair-health'; // kv (offline/db kvGet/kvSet)
export const HEALTH_BATCH = 50;
export const HEALTH_EVERY_MS = 7 * 24 * 3600 * 1000;
export type HealthResult = 'ok' | 'broken' | 'unknown';
export interface HealthState {
  /** Position in the sorted id list of the round in progress; 0 = no round open. */
  cursor: number;
  /** When the last full round finished (ms). */
  lastRoundAt: number;
  /** Track ids found broken and not repaired or dismissed yet. */
  broken: string[];
}
export const INITIAL_HEALTH: HealthState = { cursor: 0, lastRoundAt: 0, broken: [] };
export function isRoundDue(
  s: HealthState,
  now: number,
  ctx: { visible: boolean; onWifi: boolean | undefined },
): boolean;
// visible && onWifi === true && (s.cursor > 0 || now - s.lastRoundAt >= HEALTH_EVERY_MS)
export function checkableIds(tracks: readonly LocalTrack[], home: HomeKind): string[];
// ids whose audio is in `home` (locations.device / .cloudflare / .drive), sorted by id
export function pickBatch(
  ids: readonly string[],
  s: HealthState,
  suspects: readonly string[],
  size?: number,
): { ids: string[]; nextCursor: number; roundDone: boolean };
// suspects that exist in `ids` first (no repeats), then ids from s.cursor; total ≤ size
export function applyResults(
  s: HealthState,
  results: Record<string, HealthResult>,
  step: { nextCursor: number; roundDone: boolean; now: number },
): HealthState;
// 'broken' → add (no repeats); 'ok' → remove; 'unknown' → leave as is.
// roundDone → cursor 0 and lastRoundAt = now; else cursor = nextCursor
export function splitBroken(
  tracks: readonly LocalTrack[],
  broken: readonly string[],
): { refetch: LocalTrack[]; reimport: LocalTrack[] };
// refetch = source 'youtube' with sourceRef; reimport = the rest; ids not in tracks are ignored
```

```ts
// apps/web/src/downloads/suspects.ts (T6)
export function markSuspect(trackId: string): void; // localStorage 'repair-suspects', max 50
export function takeSuspects(): string[];
// apps/web/src/stores/repair.ts (T6)
interface RepairState {
  broken: string[];
  checking: boolean;
  init(): Promise<void>; // idempotent; only isNative
  checkNow(): Promise<void>; // one run of batches if due (or only suspects)
  repairAll(): Promise<number>; // enqueue refetch songs with replaceTrackId; returns queued
  dismiss(): Promise<void>; // forgets the current broken list
}
```

### D1 — sustituir audio (T4)

```ts
// downloads/types.ts
interface DownloadJob { /* … */ replaceTrackId?: string; heldUntil?: number; engineRetries?: number; }
// downloads/jobsStore.ts
export interface NewDownload { videoId: string; title: string; author: string; thumbnail?: string;
  /** Re-download the audio of this library song, keeping its id, playlists and like. */
  replaceTrackId?: string; }
// api/client.ts
replaceAudio: (trackId: string, form: FormData, signal?: AbortSignal) => Promise<Track>;
  // PUT /api/ingest/tracks/:id/audio  (multipart: audio, cover opcional)
// storage/drive/home.ts (en driveHome)
replaceAudio(trackId: string, audio: Blob, mime: string, upload?: UploadOptions): Promise<LocalTrack>;
// storage/drive/api.ts
get(fileId) → DriveFile con `trashed?: boolean` (fields=…,trashed)
```

API `PUT /api/ingest/tracks/:id/audio`: auth como el resto de `/api/ingest`; `audio` obligatorio
(Opus Ogg/WebM, ≤ `LIMITS.audioMaxBytes`), `cover` opcional (JPEG ≤ `coverMaxBytes`); tope de
almacenamiento contando que se libera el tamaño viejo (507 `storage_full`); sobrescribe
`audioKey(id)` (y `coverKey(id)` si viene cover), actualiza `size_bytes`, `mime`, `has_cover` si
cambia, `updated_at`, y `bumpVersion`. 404 `not_found` si no existe la canción. Devuelve `toTrack(row)`.

### D2 — YouTube roto

```ts
// downloads/errors.ts (T3)
export type DownloadFailure = 'youtube_changed' | 'network' | 'unavailable' | 'other';
export function classifyDownloadError(raw: string): DownloadFailure;
// friendlyError(raw): 'youtube_changed' → t('ytEngine.err.changed'); 'server_outdated' → t('repair.err.serverOutdated')

// downloads/engineRecovery.ts (T3, puro)
export type EngineChannel = 'stable' | 'nightly';
export const RECOVERY_KEY = 'downloader-recovery';
export const FRESH_ENGINE_MS = 6 * 3600 * 1000;
export const PARK_MS = 12 * 3600 * 1000;
export interface RecoveryState {
  channel: EngineChannel;
  level: 'none' | 'updated_stable' | 'updated_nightly' | 'parked';
  parkedUntil: number | null;
}
export const INITIAL_RECOVERY: RecoveryState = { channel: 'stable', level: 'none', parkedUntil: null };
export type FailureDecision =
  | { kind: 'wait-update' }                       // an update is running: retry when it ends
  | { kind: 'update'; channel: EngineChannel }    // update, then requeue the failed jobs
  | { kind: 'hold'; until: number }               // keep waiting (parked)
  | { kind: 'give-up' };                          // this video only: show error
export function decideFailure(s: RecoveryState, job: { engineRetries?: number },
  ctx: { now: number; engineUpdatedAt: number; updating: boolean }): FailureDecision;
export function afterUpdate(s: RecoveryState, channel: EngineChannel): RecoveryState;
export function afterPark(s: RecoveryState, until: number): RecoveryState;
export function afterSuccess(s: RecoveryState): RecoveryState;   // level 'none', parkedUntil null, channel kept
export function isParked(s: RecoveryState, now: number): boolean; // level 'parked' && parkedUntil > now
export function isStableNewer(stableTag: string, installed: string): boolean;
  // compares the YYYY.MM.DD part numerically ('2025.11.20.232945' → 2025.11.20); invalid → false

// native/downloader.ts (T5)
updateEngine(options?: { channel?: 'stable' | 'nightly' }): Promise<{ updated: boolean; version: string }>;
export function latestStableEngineVersion(): Promise<string | null>; // GitHub releases/latest tag_name; null on any failure

// downloads/jobsStore.ts — DownloadsState (T7)
youtubeBroken: { parkedUntil: number } | null;   // set while parked
engineRecovering: boolean;                        // true while a recovery update runs
tryEngineNow: () => Promise<void>;                // "Probar ahora" from the notice
```

Reglas de `decideFailure` (en este orden):

1. `updating` → `wait-update`.
2. `isParked(s, now)` → `hold` hasta `s.parkedUntil`.
3. `s.level === 'none' && (job.engineRetries ?? 0) >= 2` → `give-up` (otras se bajan bien; es ese vídeo).
4. `level 'none'`: canal estable y `now - engineUpdatedAt >= FRESH_ENGINE_MS` → `update stable`;
   canal estable y motor fresco → `update nightly`; canal nightly y no fresco → `update nightly`;
   canal nightly y fresco → `hold` `now + PARK_MS`.
5. `updated_stable` → `update nightly`. 6. `updated_nightly` → `hold` `now + PARK_MS`.
6. `parked` ya vencido → `update nightly`.

`afterUpdate(s, ch)` → `{ channel: ch, level: ch === 'stable' ? 'updated_stable' : 'updated_nightly', parkedUntil: null }`.
`afterPark(s, until)` → `{ ...s, level: 'parked', parkedUntil: until }`.

Telemetría: `TelemetryErrorCause` += `'youtube_changed'` (antes de `'other'`); `classifyError`
mapea `code === 'youtube_changed'` a esa causa. La app la cuenta con
`countError('download', { code: 'youtube_changed' })`.

### Textos (T2 los crea; T3, T6 y T7 los usan; es/en/eu, singulares en `.one`)

`i18n/repair.ts` (`repairEn/Es/Eu`):

- `repair.banner` «{count} canciones no se pueden abrir. ¿Las bajamos otra vez?» (+ `.one`)
- `repair.redownload` «Bajar otra vez» · `repair.dismiss` «Ahora no» · `repair.queued` «Bajando otra vez {count} canciones» (+ `.one`)
- `repair.reimport` «{count} venían de archivos que importaste: vuelve a importarlas desde Biblioteca.» (+ `.one`)
- `repair.found` (toast) «Hay {count} canciones que no se pueden abrir. Míralo en Descargar.» (+ `.one`)
- `repair.err.serverOutdated` «Tu servidor de Cloudflare es antiguo. Actualízalo desde Ajustes y vuelve a intentarlo.»

`i18n/ytEngine.ts` (`ytEngineEn/Es/Eu`):

- `ytEngine.parked` «YouTube ha cambiado algo y la app aún no tiene el arreglo. Lo intentaremos sola cada 12 horas; tus canciones esperan en la cola.»
- `ytEngine.tryNow` «Probar ahora» · `ytEngine.recovering` «Actualizando el descargador para arreglar las descargas…»
- `ytEngine.err.changed` «YouTube ha cambiado algo y esta canción no se puede bajar ahora. Prueba más tarde.»

Ayuda (sección de problemas): `repair-songs` («Canciones que no se pueden abrir») y
`youtube-changed` («Las descargas de YouTube fallan»).

## Tareas

### T1 · Corregir los 4 MEDIO de la copia en archivo · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/backup/pending.ts`, `apps/web/src/stores/backup.ts`,
  `apps/web/src/components/backup/BackupButtons.tsx`, `apps/web/src/i18n/backup.ts`,
  `apps/web/src/App.tsx`, `apps/web/src/components/otherDevice/resume.ts` (nuevo),
  `apps/web/src/components/otherDevice/LazyOtherDeviceSheet.tsx` (nuevo),
  `apps/web/src/components/otherDevice/OtherDeviceSheet.tsx`,
  `apps/web/src/components/otherDevice/OtherDeviceResume.tsx`,
  `apps/web/src/components/otherDevice/OtherDeviceSteps.tsx`, `apps/web/src/views/SettingsView.tsx`,
  `apps/web/src/views/SetupView.tsx`, `apps/web/test/backupPending.test.ts`, `apps/web/test/backupStore.test.ts`
- Leer como contexto: `apps/web/src/components/backup/RestoreSheet.tsx`, `apps/web/src/export/deliver.ts`, `apps/web/src/backup/types.ts`
- Qué hacer:
  1. **Hoja única**: quitar `{hasPreview && <RestoreSheet />}` de `BackupOpenButton`; montar
     `<RestoreSheet />` una vez en `Shell` (`App.tsx`), junto a `OtherDeviceResume`. En
     `OtherDeviceSheet`, cuando `useBackup` pasa a tener `preview`, llamar a `onClose()` para que el
     asistente no quede debajo.
  2. **Pendientes**: `mergePending(prev, next)` en `pending.ts`: playlists con el mismo nombre
     (`trim().toLowerCase()`) juntan `items` sin repetir `videoId` (orden: primero los de `prev`);
     el resto se añade; `loose` = unión por `videoId` quitando los que ya están en alguna playlist;
     `likes` = unión sin repetir; `mode` y `createdAt` de `next`; `prev` null → `next`. En
     `finishRestore` usar `mergePending(useBackup.getState().pending, pendingFromPlan(plan, mode))`.
  3. **too_big al guardar**: en `save()`, si el error es `Error('too_big')` de `deliverTextFile` →
     `error = 'save_too_big'` (sin `console.error`; el resto sigue como `save_failed`). Clave
     `backup.error.save_too_big` en es/en/eu: «Tienes demasiadas canciones para una sola copia (el
     máximo son unas 15 000). Usa «Todo sincronizado» para pasar tu música.»
  4. **Carga perezosa real**: mover `OtherDeviceStep` y `OTHER_DEVICE_RESUME_KEY` a `resume.ts`
     (re-exportarlos desde `OtherDeviceSheet.tsx`); `OtherDeviceSteps` y `OtherDeviceResume` importan
     de `resume.ts`. Crear `LazyOtherDeviceSheet` (`lazy` + `Suspense fallback={null}`) y usarlo en
     `SettingsView`, `SetupView` (quitar su `lazy` propio) y `OtherDeviceResume` (que solo lo pinta si
     hay paso guardado). Ningún archivo fuera de `components/otherDevice/` importa `OtherDeviceSheet.tsx`.
- TDD: sí (en `mergePending` y en el `save_too_big` del store)
- Criterios de aceptación:
  - [ ] Test: `mergePending` junta dos copias sin perder playlists, sueltas ni me gusta, sin duplicados.
  - [ ] Test: `apply('later')` con un pendiente previo conserva lo anterior y añade lo nuevo.
  - [ ] Test: `save()` con texto > `EXPORT_MAX_CHARS` deja `error === 'save_too_big'`.
  - [ ] Abrir copia desde el asistente en Ajustes muestra una sola hoja de restaurar.
  - [ ] `npm run build -w @aske/web` genera un chunk aparte `OtherDeviceSheet-*.js`.
- Verificación: `npx vitest run test/backupPending.test.ts test/backupStore.test.ts --root apps/web` y `npm run check`

### T2 · D1 lógica pura + textos y ayuda de D1 y D2 · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/downloads/health.ts`, `apps/web/test/health.test.ts`,
  `apps/web/src/i18n/repair.ts`, `apps/web/src/i18n/ytEngine.ts`, `apps/web/src/i18n/en.ts`,
  `apps/web/src/i18n/es.ts`, `apps/web/src/i18n/eu.ts`, `apps/web/src/help/articles/problems.ts`
- Leer como contexto: `apps/web/src/storage/types.ts`, `apps/web/src/i18n/backup.ts` (patrón),
  `apps/web/src/help/articles/types.ts`, `apps/web/src/help/articles/devices.ts` (ejemplo)
- Qué hacer:
  - `health.ts` exactamente según «D1 — revisión de salud» (solo funciones puras, sin stores).
  - Crear los dos módulos de textos de la sección «Textos» y registrarlos con `...` en `en.ts`, `es.ts`, `eu.ts`.
  - Dos artículos en `problems.ts` (es/en/eu, frases cortas, sin jerga):
    `repair-songs`: la app revisa una vez por semana, con wifi, que tus canciones se puedan abrir;
    si alguna falla sale un aviso en Descargar con «Bajar otra vez» (solo las de YouTube; se quedan
    en sus listas y con su me gusta); las de archivos importados hay que importarlas otra vez; con
    Cloudflare puede pedir actualizar el servidor. `youtube-changed`: YouTube cambia a veces; la app
    actualiza sola el descargador y reintenta; si aún no hay arreglo, las canciones esperan en la
    cola y se reintenta cada 12 horas o con «Probar ahora»; no hay que hacer nada más.
- TDD: sí (`health.ts`)
- Criterios de aceptación:
  - [ ] Test: `pickBatch` pone primero las sospechosas, no repite y avanza el cursor; `roundDone` al final de la lista.
  - [ ] Test: `applyResults` añade rotas, quita las `ok` y no toca las `unknown`.
  - [ ] Test: `isRoundDue` solo con app visible, wifi confirmado y semana cumplida (o vuelta a medias).
  - [ ] Test: `splitBroken` separa YouTube de archivos; `checkableIds` filtra por sitio.
  - [ ] Paridad de idiomas y enlaces entre artículos en verde.
- Verificación: `npx vitest run test/health.test.ts --root apps/web` y `npm run check`

### T3 · D2 lógica pura + telemetría compartida y hub · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/downloads/errors.ts`, `apps/web/src/downloads/engineRecovery.ts`,
  `apps/web/test/downloadErrors.test.ts`, `apps/web/test/engineRecovery.test.ts`,
  `apps/web/src/telemetry/errorCause.ts` (y su test existente si lo hay), `packages/shared/src/telemetryExtra.ts`,
  `packages/shared/test/telemetryExtra.test.ts`, `apps/hub/src/admin/ui/core.ts`
- Leer como contexto: sección «D2 — YouTube roto» de este plan, `apps/hub/src/telemetry/extraRepo.ts`
- Qué hacer:
  - `classifyDownloadError(raw)` (minúsculas), en este orden: `unavailable` (private video,
    unavailable, removed, copyright, not available in your country, o `age` + `sign in`);
    `youtube_changed` (unable to extract, nsig, signature, sign in to confirm, http error 403,
    requested format is not available, failed to extract any player response, po token);
    `network` (network, timed out, unable to download, connection, no connection); si no, `other`.
    `friendlyError`: añadir arriba `youtube_changed`/`server_outdated` literales (ver contrato) y,
    para texto de yt-dlp clasificado como `youtube_changed`, `t('ytEngine.err.changed')` — manteniendo
    los mensajes actuales de bot, edad, etc. donde no choquen (revisar los tests existentes).
  - `engineRecovery.ts` exactamente según el contrato y sus reglas.
  - Shared: añadir `'youtube_changed'` al tipo y a la lista (antes de `'other'`); actualizar el test.
    `errorCause.ts`: `CODE_CAUSES.youtube_changed = 'youtube_changed'`.
  - Hub: etiqueta `youtube_changed: 'YouTube cambió'` en `CAUSES` de `admin/ui/core.ts`. No hace
    falta migración (la columna `cause` es TEXT).
  - Las claves `ytEngine.*`/`repair.*` las crea T2 en paralelo: los tests de `friendlyError` pueden
    fallar hasta juntar el grupo; comprobar al final del grupo A.
- TDD: sí
- Criterios de aceptación:
  - [ ] Test: «Unable to extract nsig function code» y «HTTP Error 403» → `youtube_changed`; «Video unavailable» → `unavailable`; «Sign in to confirm your age» → `unavailable`; «timed out» → `network`.
  - [ ] Test: cada regla de `decideFailure` (7 casos), `afterUpdate`, `afterPark`, `afterSuccess`, `isParked`.
  - [ ] Test: `isStableNewer('2025.12.01', '2025.11.20.232945')` true; al revés false; basura false.
  - [ ] Test de shared con la causa nueva; tests del hub en verde.
- Verificación: `npx vitest run test/downloadErrors.test.ts test/engineRecovery.test.ts --root apps/web`, `npx vitest run --root packages/shared`, `npx vitest run --root apps/hub`

### T4 · D1 sustituir el audio de una canción (cola, guardado, API y Drive) · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/api/src/routes/ingest.ts`, test nuevo `apps/api/test/replaceAudio.test.ts`
  (seguir el patrón de los tests de la API existentes), `apps/web/src/api/client.ts`,
  `apps/web/src/storage/drive/api.ts`, `apps/web/src/storage/drive/home.ts`,
  `apps/web/src/downloads/types.ts`, `apps/web/src/downloads/jobsStore.ts`, `apps/web/src/downloads/save.ts`,
  `apps/web/test/replaceDownload.test.ts`
- Leer como contexto: `apps/api/src/lib/db.ts`, `apps/web/src/storage/deviceFiles.ts`,
  `apps/web/src/storage/homes.ts` (`deviceHome.addTrack` es un `put`), `apps/web/src/stores/serverUpdate.ts`
- Qué hacer:
  - Tipos: añadir `replaceTrackId`, `heldUntil`, `engineRetries` a `DownloadJob` (los dos últimos
    los usa T7) y `replaceTrackId` a `NewDownload`.
  - `buildJobs`: si `item.replaceTrackId` y esa canción está en la biblioteca → trabajo `queued`
    (no `skipped`) con `replaceTrackId`; si ya no existe la canción, comportarse como ahora.
  - API: ruta del contrato en `ingest.ts` reutilizando sus validaciones (Opus, tamaños, JPEG,
    almacenamiento). `client.ts`: `replaceAudio`; si responde 404 sin `code` JSON (Worker antiguo)
    → lanzar `ApiError(404, 'server_outdated', …)` (sin importar stores: `serverUpdate` ya importa
    el cliente y habría un ciclo). En `save.ts`, al capturar ese error, llamar a
    `useServerUpdate.getState().markOutdated()` y relanzarlo.
  - Drive: `get` pide también `trashed`. `driveHome.replaceAudio(trackId, audio, mime, upload)`:
    sube a la carpeta de audio, cambia en el doc `audioFileId`, `sizeBytes`, `mime`, `updatedAt`
    (con `change`), y manda el archivo viejo a la papelera (`trashFile`) solo tras guardar el doc.
  - `save.ts`: si `job.replaceTrackId`, usar sustitutos por sitio en vez de `SAVERS`:
    dispositivo → `saveDeviceFile('audio', id, audio)` (+cover) y `deviceHome.addTrack` con el
    track existente actualizado (`sizeBytes`, `mime`, `bitrateKbps`, `locations.device: true`);
    Cloudflare → `api.replaceAudio` + `fromRemote`; Drive → `driveHome.replaceAudio`. En los tres,
    conservar `id`, `likedAt`, `createdAt`, título y artista del track existente; terminar con
    `finish(...)` (devuelve `kind: 'saved'`). Archivos < 400 líneas: si `save.ts` crece mucho, sacar los
    sustitutos a `downloads/replace.ts` (también exclusivo de esta tarea).
- TDD: sí (API y `buildJobs`)
- Criterios de aceptación:
  - [ ] Test API: sustituye el audio (mismo id, `size_bytes` nuevo, sube `version`), 404 si no existe, 415 si no es Opus, 507 si no cabe.
  - [ ] Test: `buildJobs` con `replaceTrackId` de una canción existente da `queued` y conserva el campo.
  - [ ] Test: con Worker antiguo (404 sin code) `replaceAudio` lanza `server_outdated` y el guardado marca el servidor como desactualizado.
  - [ ] `npm run check` en verde.
- Verificación: `npx vitest run --root apps/api`, `npx vitest run test/replaceDownload.test.ts --root apps/web`, `npm run check`

### T5 · D2 canal nightly en el motor nativo (Java, puente y fake) · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/DownloaderPlugin.java`,
  `apps/web/src/native/downloader.ts`, `apps/web/test/fake-native/downloader.ts`
- Leer como contexto: `apps/mobile/android/app/build.gradle` (versión de youtubedl-android), sección «D2» del plan
- Qué hacer:
  - Java `updateEngine`: leer `call.getString("channel", "stable")`; `"nightly"` →
    `YoutubeDL.UpdateChannel._NIGHTLY`, si no `_STABLE`. Mismo hilo (`DownloadWorker.EXEC`) y misma
    respuesta. Comprobar en la documentación/fuentes de la versión de youtubedl-android usada que
    `_NIGHTLY` existe; si no existe, dejarlo apuntado en el informe (no subir la librería sin avisar).
  - Puente: firma nueva de `updateEngine` (contrato) y `latestStableEngineVersion()` con
    `CapacitorHttp.get` a `https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest`
    (`Accept: application/vnd.github+json`, timeouts 10 s), devuelve `tag_name` o `null`.
  - Fake: `updateEngine({channel})` registra `update stable` / `update nightly` y devuelve
    `2026.11.01` (estable) o `2026.12.10.120000` (nightly); recordar el canal instalado.
    Vídeos que empiezan por `ytchg` fallan siempre con
    `ERROR: [youtube] ytchg000001: Unable to extract nsig function code`; los que empiezan por
    `ytfix` fallan igual hasta que se instale nightly y después se bajan bien. Exportar también
    `latestStableEngineVersion` falso (`'2026.11.01'`).
- TDD: no (Java sin SDK local; se compila con `gh workflow run android.yml --ref main` antes del tag)
- Criterios de aceptación:
  - [ ] `npm run check` en verde (tipos del puente y del fake encajan).
  - [ ] El APK compila en CI (lo lanza el orquestador antes del tag).
- Verificación: `npm run check`

### T6 · D1 revisión automática, aviso y «Bajar otra vez» · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/repair.ts`, `apps/web/src/downloads/healthCheck.ts`,
  `apps/web/src/downloads/suspects.ts`, `apps/web/src/components/downloads/RepairBanner.tsx`,
  `apps/web/src/player/audioEvents.ts`, `apps/web/src/views/DownloadView.tsx`, `apps/web/src/App.tsx`,
  `apps/web/test/repairStore.test.ts`
- Leer como contexto: `apps/web/src/downloads/health.ts` (T2), `apps/web/src/storage/media.ts`,
  `apps/web/src/api/client.ts` (`mediaUrl`, `mediaCredentials`), `apps/web/src/storage/drive/api.ts`,
  `apps/web/src/stores/backup.ts` (patrón de vigilancia wifi/visibilidad), `apps/web/src/lib/power.ts` (`isOnWifi`),
  `apps/web/src/components/backup/PendingRestoreBanner.tsx` (estilo), `apps/web/src/components/art/`
- Qué hacer:
  - `suspects.ts` según contrato (`loadValue`/`savePref`). En `audioEvents.ts` (`attachError`, modo
    `track`, tras `countError`) llamar a `markSuspect(currentTrackId)`.
  - `healthCheck.ts`: `checkTrack(track, home): Promise<HealthResult>` — dispositivo:
    `getDeviceFile` nulo o `size === 0` → broken; Cloudflare: `fetch(mediaUrl('audio', id))` con
    `Range: bytes=0-0` y las credenciales de `mediaCredentials`, 404 → broken, 2xx → ok (cancelar el
    cuerpo), otro/red → unknown; Drive: `driveApi.get` → `trashed` o `size === '0'` → broken,
    `DriveError` 404 → broken, otro → unknown.
  - `stores/repair.ts` según contrato: estado en kv `HEALTH_KEY`. `init` (solo `isNative`,
    idempotente) lee el estado, escucha `visibilitychange`, `online` y `navigator.connection change`
    y lanza `checkNow`. `checkNow`: si `isRoundDue`, tandas de `HEALTH_BATCH` con 2 s de pausa
    mientras siga visible y con wifi, guardando tras cada tanda; si no toca vuelta pero hay
    sospechosas, revisar solo esas (aunque no haya wifi). Si aparecen rotas nuevas, toast
    `repair.found` una vez. `repairAll`: `splitBroken` → `useDownloads.enqueue(refetch.map(t => ({
videoId: t.sourceRef, title: t.title, author: t.artist, replaceTrackId: t.id })), { quiet: true })`,
    toast `repair.queued`, y quitar esas de `broken`. `dismiss` vacía `broken`.
  - `RepairBanner`: si hay rotas: `repair.banner` + «Bajar otra vez» (solo si hay `refetch`) + «Ahora
    no»; si hay `reimport`, la línea `repair.reimport` y un desplegable con sus nombres, cada uno con
    imagen al lado (portada o dibujo ámbar); `HelpButton id="repair-songs"`. Montarlo arriba en
    `DownloadView` (junto a `PendingRestoreBanner`).
  - `App.tsx` (`Shell`): `useEffect` que llama una vez a `useRepair.getState().init()`.
  - Funciones < 50 líneas.
- TDD: sí (el store con `checkTrack` simulado: tandas, cursor, sospechosas, `repairAll` con `replaceTrackId`)
- Criterios de aceptación:
  - [ ] Test: una vuelta con 120 canciones hace 3 tandas y deja `lastRoundAt`; las sospechosas van primero.
  - [ ] Test: `unknown` no marca nada como roto; `repairAll` encola solo YouTube con `replaceTrackId`.
  - [ ] En Android con una canción rota aparece el aviso en Descargar; «Bajar otra vez» la deja en la misma playlist y con su me gusta.
  - [ ] `npm run check` en verde.
- Verificación: `npx vitest run test/repairStore.test.ts --root apps/web` y `npm run check`

### T7 · D2 recuperación automática, aviso y test de navegador · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/downloads/engineRecoveryRunner.ts` (nuevo),
  `apps/web/src/stores/downloads.ts`, `apps/web/src/downloads/pipeline.ts`,
  `apps/web/src/downloads/jobsStore.ts`, `apps/web/src/components/downloads/QueueSummaryCard.tsx`,
  `apps/web/src/components/downloads/YoutubeBrokenNotice.tsx` (nuevo),
  `apps/web/test/engineRecoveryRunner.test.ts`, el test existente de `pipeline` si cambia la firma,
  `apps/web/test/browser/v15_youtube.py` (nuevo), `apps/web/test/browser/README.md`
- Nota: `jobsStore.ts` lo tocó T4 en el grupo A; aquí solo se añaden a `DownloadsState` los 3
  campos del contrato D2 — esta tarea es la única del grupo B que toca `jobsStore.ts`.
- Leer como contexto: `apps/web/src/downloads/engineRecovery.ts` y `errors.ts` (T3),
  `apps/web/src/downloads/cancel.ts` (patrón `createJobControls({ get, set, update })`),
  `apps/web/src/native/downloader.ts` (T5), `apps/web/test/browser/v13_import.py` y `v9_095.py` (helpers)
- Qué hacer:
  - `engineRecoveryRunner.ts`: `createEngineRecovery({ get, set, update, resume })` con
    `onFailure(job, raw): boolean` (true si lo ha gestionado), `onSuccess()`, `tryNow()`, `init()`.
    Estado en `localStorage` `RECOVERY_KEY` (`loadValue`/`savePref`). Si
    `classifyDownloadError(raw) === 'youtube_changed'`: `countError('download', { code: 'youtube_changed' })`
    y aplicar `decideFailure` (`engineUpdatedAt` = `get().engine.updatedAt`, `updating` = hay una
    actualización en marcha):
    - `wait-update`: apuntar el trabajo y reencolarlo cuando acabe la actualización en curso.
    - `update`: `engineRecovering = true`; `Downloader.updateEngine({ channel })`, guardar
      `afterUpdate`, `engine.updatedAt/version` (y `downloader-engine`); reencolar el trabajo y los
      apuntados con `requeuePatch` + `engineRetries + 1`; `resume()`. Si la actualización falla (sin
      internet) → `hold` 1 h sin cambiar de escalón.
    - `hold`: `status 'queued'`, `heldUntil`, sin error; `afterPark`; `youtubeBroken = { parkedUntil }`;
      temporizador hasta esa hora → `tryNow()`.
    - `give-up`: `endedPatch(false, 'youtube_changed')`.
      En todos, `Downloader.ack` del resultado nativo.
      `tryNow`: actualizar a nightly sin mirar el escalón y reencolar todos los retenidos.
      `onSuccess`: si `level !== 'none'` → `afterSuccess`, `youtubeBroken = null`.
      `init`: si está aparcado y ya venció → `tryNow`; si sigue aparcado → `youtubeBroken` y temporizador;
      trabajos con `heldUntil` vencido y sin aparcar → reencolar.
  - `stores/downloads.ts`: en `applyResult`, antes de `endedPatch`, `if (recovery.onFailure(job, raw)) return;`
    y en éxito `recovery.onSuccess()`. `updateEngine(manual)` usa el canal guardado; en
    `ensureEngine`, con canal nightly y motor viejo, si `isStableNewer(await latestStableEngineVersion(),
engine.version)` → actualizar a estable y guardar `channel: 'stable'`. Exponer `youtubeBroken`,
    `engineRecovering`, `tryEngineNow`. Llamar a `recovery.init()` en `init`. Mantener < 800 líneas.
  - `pipeline.ts`: `jobsForNative(jobs, known, now)` salta los que tienen `heldUntil > now`.
  - `YoutubeBrokenNotice`: con `engineRecovering` → `ytEngine.recovering`; con `youtubeBroken` →
    `ytEngine.parked` + «Probar ahora» (`tryEngineNow`) + `HelpButton id="youtube-changed"`. Montarlo
    en `QueueSummaryCard` junto a `EngineNotice`.
  - Test de navegador `v15_youtube.py` (build `--mode fakenative`, `aske:stats-consent-v2 = "off"`):
    pegar `https://www.youtube.com/watch?v=ytfix000001` → en `__fakeNative.calls` salen
    `update stable` y `update nightly` y la canción acaba en la biblioteca, sin aviso; después pegar
    `…?v=ytchg000001` → aparece el aviso `ytEngine.parked` con «Probar ahora». Capturas en
    `shots/shots15/`. Añadir la fila en el README.
- TDD: sí (runner con `Downloader` y reloj simulados)
- Criterios de aceptación:
  - [ ] Test: primer `youtube_changed` → actualiza a estable y reintenta; segundo → nightly; tercero → en espera 12 h con `youtubeBroken`.
  - [ ] Test: un fallo que llega durante una actualización no sube de escalón.
  - [ ] Test: los retenidos no se mandan al nativo hasta `heldUntil`; un éxito quita el aviso.
  - [ ] `npm run check`, `npm run test:e2e` (reiniciar wrangler tras el build) y `v15_youtube.py` en verde; después reconstruir el dist normal.
- Verificación: `npx vitest run test/engineRecoveryRunner.test.ts --root apps/web`, `npm run check`, `npm run test:e2e`, `python apps/web/test/browser/v15_youtube.py`

Al cerrar la fase: actualizar `docs/ESTADO.md` y la tabla de fases de `docs/v2/architecture.md`;
release 0.15.0 con `docs/releases/v0.15.0.md`; desplegar **hub antes que web**; `gh workflow run
android.yml --ref main` antes del tag (cambió Java).

## Hecho — fase 1 (0.15, `16e7d7b`)

Copia en archivo (`apps/web/src/backup/`, `stores/backup.ts`, `components/backup/`) y asistente
«Música en otro dispositivo» (`components/otherDevice/`, `pairNeedsAddress` en `stores/setup.ts`),
con ayuda eu/es/en (`help/articles/devices.ts`). Decisiones en `docs/ESTADO.md`. Revisor APROBADO,
`check` y `test:e2e` en verde. Sus 4 MEDIO se corrigen en T1.

## Fase 3 (0.16, SOLO DISEÑO: no programar todavía)

### D3 · Letras con LRCLIB

- Archivos previstos: `lyrics/lrc.ts` (TDD), `lyrics/lrclib.ts` (TDD, fetch simulado), `stores/lyrics.ts`,
  `offline/db.ts` (almacén `lyrics`, subir versión), `stores/prefs.ts` (`lyricsEnabled`, true de serie),
  `components/player/LyricsPanel.tsx`, interruptor en `components/settings/GeneralSections.tsx`,
  `i18n/lyrics.ts`, `docs/PRIVACY.md`, `help/articles/privacy.ts` y `listen.ts`.
- `GET lrclib.net/api/get?track_name&artist_name&album_name&duration` con título/artista limpios; si
  404, `/api/search?q=` y la de duración más cercana (±3 s). Caché en IndexedDB (también «no hay», 7
  días). Panel sincronizado en el reproductor grande; nunca para podcasts ni radio. Apagable en
  Ajustes → Reproducción. `PRIVACY.md`: qué se envía, a quién y cómo apagarlo.

### D4 · Android Auto, alcance mínimo

- «Ahora suena» con controles usando la sesión multimedia existente + un nivel para elegir
  («Seguir escuchando», «Me gusta», hasta 5 playlists fijadas). Sin búsqueda, radio, podcasts ni voz.
- Archivos previstos: `AskeAutoService.java` (`MediaBrowserServiceCompat`), `res/xml/automotive_app_desc.xml`,
  `AndroidManifest.xml`, puente `native/auto.ts` (TDD), `stores/player.ts`, artículo «Usar Aske Stream en
  el coche» en `help/articles/android.ts` (activar «Fuentes desconocidas» en Android Auto; decidido).
- Riesgos: token de sesión de `@capgo/capacitor-media-session`; Android Auto oculta apps fuera de
  Play Store (lo cubre el artículo). Cambia Java: CI antes del tag.

## Riesgos / dudas abiertas

- Riesgo: `YoutubeDL.UpdateChannel._NIGHTLY` debe existir en la versión de youtubedl-android del
  gradle; T5 lo comprueba y, si no, lo avisa (habría que subir la librería: decisión de Andoni).
- Riesgo: «HTTP Error 403» y «Sign in to confirm» a veces son de un solo vídeo o de la IP; por eso
  solo se retienen las canciones que fallan y un éxito resetea los escalones.
- Riesgo: los amigos con Cloudflare necesitan actualizar su Worker para «Bajar otra vez» (endpoint
  nuevo); mientras, sale el aviso de servidor desactualizado ya existente.
- Riesgo: la revisión de Drive hace hasta 50 consultas por tanda; si Google limita, el resultado es
  `unknown` y se reintenta otra semana.
- Riesgo: las canciones «en espera» siguen contando como activas en la cola (la cola no «termina»
  mientras haya retenidas); el aviso lo explica.
- Riesgo: `navigator.connection.type` puede no existir en algún WebView; entonces la revisión
  semanal no arranca sola (las sospechosas sí se revisan).

### Dudas abiertas (para Andoni)

Ninguna: alcance, verificación y TDD decididos el 2026-12-18.
