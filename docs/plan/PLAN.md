# PLAN: 6 mejoras (0.15 = 1-4, 0.16 = 5-6). Ahora se programan la 1 y la 2

Fecha: 2026-12-18 · Estado: COMPLETADO

Fuera de este plan: subir versión, tag, APK y despliegues (los hace el orquestador cuando Andoni lo pida).
Las decisiones de Andoni están en `docs/ESTADO.md` → «En curso / siguiente». No se vuelven a preguntar.

| Fase | Mejoras                                           | Versión | Estado                        |
| ---- | ------------------------------------------------- | ------- | ----------------------------- |
| 1    | 1 música en otro dispositivo · 2 copia en archivo | 0.15    | **SE PROGRAMA AHORA** (T1-T6) |
| 2    | 3 descargas rotas · 4 YouTube roto                | 0.15    | SOLO DISEÑO (D1-D2)           |
| 3    | 5 letras con LRCLIB · 6 Android Auto              | 0.16    | SOLO DISEÑO (D3-D4)           |

## Objetivo

Que un amigo sin perfil técnico pueda tener su música en otro dispositivo con un asistente
(en Ajustes y en la primera pantalla) que ofrece dos caminos: «Todo sincronizado» (Cloudflare +
copiar + QR) o «Solo pasar mis listas», que usa una copia en archivo (listas, me gusta y enlaces,
sin audio). Restaurar junta y nunca borra; en el móvil pregunta cuándo bajar las canciones.

## Decisiones de arquitectura

- Copia = un `.json` compacto (`aske-stream-backup-AAAA-MM-DD.json`) generado y leído en el
  cliente; no pasa por ningún servidor — privacidad y cero coste.
- Se guarda con `deliverTextFile` (`export/deliver.ts`): Descargas en Android, descarga en la web.
  Tope 2 000 000 caracteres (≈ 15-20 000 canciones); no se toca Java — ya existe y está probado.
- Las canciones se identifican en la copia por su vídeo de YouTube (`sourceRef`); las de archivo
  (sin enlace) solo por título y artista — es lo único que se puede volver a conseguir.
- Canciones de archivos importados que faltan al restaurar: se listan como «no recuperables» con
  su nombre; no se buscan en YouTube (decidido por Andoni; se podría añadir más tarde sin
  cambiar el formato de la copia).
- Restaurar se divide en lógica pura (`backup/restorePlan.ts`, con tests) y orquestación
  (`stores/backup.ts`) — regla del proyecto: lógica pura con tests unitarios.
- Lo que falta en la biblioteca se baja con `useDownloads.enqueue(items, { playlistName,
playlistMode: 'merge', quiet: true })`: ya salta las que existen, crea/junta la playlist por
  nombre y mantiene el orden (`downloads/imports.ts`). No se crea otra cola.
- «Luego» y «Solo con wifi» guardan lo pendiente en IndexedDB (`kvSet('backup-pending', …)`);
  «wifi» arranca solo cuando `navigator.connection.type === 'wifi'` (si no se sabe, no arranca y
  el aviso ofrece «Bajar ahora»).
- Los «me gusta» de canciones que aún no están se guardan como vídeos pendientes y se aplican
  cuando la canción aparece en la biblioteca (suscripción a `useLibrary`).
- En la web no hay descargador: se restaura lo que ya está y se dice cuántas canciones necesitan
  abrir la copia en la app de Android. No se guarda pendiente en la web.
- Asistente «Todo sincronizado» en el dispositivo nuevo: siempre empareja con la **dirección del
  otro** (QR o enlace, que llevan `baseUrl`), aunque la web tenga API en el mismo origen, porque
  `pages.dev` es el Worker de Andoni y cada amigo tiene el suyo. Nuevo estado
  `pairNeedsAddress` en `stores/setup.ts`.
- Con Google Drive como sitio, «Todo sincronizado» explica que basta con elegir Drive con la misma
  cuenta de Google en el otro dispositivo, sin Cloudflare (decidido por Andoni); con «este dispositivo» lleva a Cloudflare (asistente
  de Cloudflare en Android o conexión guardada), y la copia a Cloudflare ya se ofrece sola
  (`stores/copy.ts` se suscribe al cambio de sitio).
- El asistente es una hoja (`Sheet`) reutilizada en `SetupView` y `SettingsView`; como `Shell` se
  vuelve a montar al cambiar de sitio, el paso siguiente se recuerda en `localStorage`
  (`other-device-resume`) y un «host» en `App.tsx` lo reabre.
- Textos en módulos propios `i18n/backup.ts` e `i18n/otherDevice.ts` (patrón de `i18n/moved.ts`);
  artículos de ayuda nuevos en `help/articles/devices.ts`, sección `start`.

## Contratos (interfaces compartidas)

### `apps/web/src/backup/types.ts` (lo crea T1, exactamente así)

```ts
export const BACKUP_APP = 'aske-stream';
export const BACKUP_KIND = 'library-backup';
export const BACKUP_VERSION = 1;
export const BACKUP_MIME = 'application/json';
/** Larger files are refused before parsing. */
export const BACKUP_MAX_CHARS = 5_000_000;

export interface BackupSong {
  title: string;
  artist: string;
  album?: string;
  /** YouTube video id; absent for imported files (they cannot be fetched again). */
  videoId?: string;
  kind?: 'podcast';
  liked?: boolean;
  durationMs?: number;
}
export interface BackupPlaylist {
  name: string;
  folder?: string;
  hidden?: boolean;
  /** Indexes into BackupFile.songs, in playlist order. */
  songs: number[];
}
export interface BackupStation {
  name: string;
  streamUrl: string;
  homepage?: string;
  favicon?: string;
  countryCode?: string;
  tags?: string[];
  rbUuid?: string | null;
  liked: boolean;
}
export interface BackupFile {
  app: typeof BACKUP_APP;
  kind: typeof BACKUP_KIND;
  version: number;
  createdAt: number;
  songs: BackupSong[];
  playlists: BackupPlaylist[];
  stations: BackupStation[];
}
export type BackupParseError = 'not_json' | 'not_backup' | 'newer_version' | 'too_big';
export type BackupParse = { ok: true; file: BackupFile } | { ok: false; reason: BackupParseError };

/** A YouTube song that is not in the library yet. */
export interface PendingSong {
  videoId: string;
  title: string;
  artist: string;
  liked: boolean;
}
export interface PlaylistRestore {
  name: string;
  /** Playlist with the same name (trim + lower case) already here, or null = create it. */
  existingId: string | null;
  folder: string | null;
  hidden: boolean;
  /** Songs already in the library to add now (not already in it, respecting 1000). */
  addTrackIds: string[];
}
export interface PendingPlaylist {
  name: string;
  /** ALL its YouTube songs in order (present and missing), so `enqueue` keeps the order. */
  items: PendingSong[];
}
export interface RestorePlan {
  playlists: PlaylistRestore[];
  /** Folder names to create (none with that name, case-insensitive). */
  folders: string[];
  /** Present songs liked in the copy and not liked here. */
  likeTrackIds: string[];
  /** Stations whose streamUrl is not saved here yet. */
  stations: BackupStation[];
  /** Missing YouTube songs, unique by videoId. */
  pending: PendingSong[];
  /** Only playlists with at least one missing song. */
  pendingPlaylists: PendingPlaylist[];
  /** Imported files not found here: cannot be fetched again. */
  lost: { title: string; artist: string }[];
  counts: {
    songsPresent: number;
    songsToDownload: number;
    songsLost: number;
    playlistsNew: number;
    playlistsMerged: number;
    stationsNew: number;
    likes: number;
    /** Songs left out because a playlist would pass 1000. */
    overflow: number;
  };
}
```

### Funciones puras (T1)

```ts
// backup/format.ts
export function buildBackup(input: {
  tracks: readonly LocalTrack[];
  playlists: readonly Playlist[];
  folders: readonly Folder[];
  stations: readonly Station[];
  now: number;
}): BackupFile;
export function serializeBackup(file: BackupFile): string; // JSON.stringify sin espacios
export function parseBackup(text: string): BackupParse;
export function backupFileName(now: Date): string; // 'aske-stream-backup-2026-12-18.json'

// backup/restorePlan.ts
export interface RestoreLibrary {
  tracks: readonly LocalTrack[];
  playlists: readonly Playlist[];
  folders: readonly Folder[];
  stations: readonly Station[];
}
export function buildRestorePlan(backup: BackupFile, lib: RestoreLibrary): RestorePlan;
```

### `stores/setup.ts` (T2)

```ts
/** True while pairing must use the other device's address (QR or link), never the same origin. */
pairNeedsAddress: boolean;
/** Opens the pairing screen for "my music is on another device". From Settings keeps `changing`. */
pairFromOtherDevice: () => void;
```

`backToChoice`, `cancelChange` y un emparejamiento correcto ponen `pairNeedsAddress = false`.
`PairView`: `needsUrl = !sameOriginApi || pairNeedsAddress`.

### `stores/backup.ts` (T4)

```ts
export type RestoreWhen = 'now' | 'later' | 'wifi';
export type BackupError = BackupParseError | 'read_failed' | 'save_failed' | 'apply_failed';
export interface PendingRestore {
  createdAt: number;
  mode: 'later' | 'wifi';
  playlists: PendingPlaylist[];
  /** Missing songs that are in no playlist. */
  loose: PendingSong[];
  /** videoIds to like once they reach the library. */
  likes: string[];
}
export interface RestoreResult {
  added: number;
  playlistsNew: number;
  playlistsMerged: number;
  stationsNew: number;
  likes: number;
  queued: number;
  lost: number;
  /** Web only: songs that need the Android app. */
  needsPhone: number;
}
interface BackupState {
  saving: boolean;
  applying: boolean;
  preview: { plan: RestorePlan; fileName: string } | null;
  pending: PendingRestore | null;
  error: BackupError | null;
  init(): Promise<void>; // lee pendiente, vigila wifi y la biblioteca
  save(): Promise<DeliveredFile | null>; // null = error (queda en `error`)
  open(file: File): Promise<boolean>; // lee, valida y prepara `preview`
  apply(when: RestoreWhen): Promise<RestoreResult | null>;
  downloadPending(): Promise<number>; // encola lo pendiente ya
  setPendingMode(mode: 'later' | 'wifi'): Promise<void>;
  forgetPending(): Promise<void>;
  closePreview(): void;
  clearError(): void;
}
export const useBackup: UseBoundStore<StoreApi<BackupState>>;
```

`lib/power.ts` exporta `isOnWifi(): boolean | undefined` (el actual `onWifi`, renombrado).

### Componentes (T5 los exporta, T6 los usa)

```tsx
// components/backup/BackupButtons.tsx
export function BackupSaveButton(props: { primary?: boolean }): JSX.Element;
export function BackupOpenButton(props: { primary?: boolean }): JSX.Element; // input file + RestoreSheet
// components/backup/BackupPanel.tsx
export function BackupPanel(): JSX.Element; // panel de Ajustes: guardar, abrir y pendiente
// components/backup/PendingRestoreBanner.tsx
export function PendingRestoreBanner(): JSX.Element | null;
```

### Asistente (T6)

```tsx
// components/otherDevice/OtherDeviceSheet.tsx
export type OtherDeviceStep = 'choose' | 'role' | 'syncOld' | 'syncNew' | 'listsOld' | 'listsNew';
export function OtherDeviceSheet(props: {
  open: boolean;
  onClose(): void;
  context: 'setup' | 'settings';
  initialStep?: OtherDeviceStep;
}): JSX.Element | null;
export const OTHER_DEVICE_RESUME_KEY = 'other-device-resume'; // valor: OtherDeviceStep
```

### Ayuda (T3): ids de artículo

`other-device` (los dos caminos), `backup-file` (guardar y mandarse el archivo),
`backup-restore` (abrir la copia, ahora/luego/solo con wifi, qué no se recupera).

## Tareas — FASE 1 (se programan ahora)

### T1 · Lógica pura de la copia (formato y plan de restauración) · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/backup/types.ts`, `apps/web/src/backup/format.ts`,
  `apps/web/src/backup/restorePlan.ts`, `apps/web/test/backupFormat.test.ts`,
  `apps/web/test/backupRestorePlan.test.ts`
- Leer como contexto: `apps/web/src/storage/types.ts`, `packages/shared/src/index.ts` (Track,
  Playlist, Folder, Station, LIMITS), `packages/shared/src/hub.ts` (`isVideoId`),
  `packages/shared/src/spotify/text.ts` (`normalizeText`), `apps/web/src/downloads/imports.ts`
  (cómo se compara el nombre de playlist)
- Qué hacer:
  - `types.ts`: copiar el contrato tal cual.
  - `buildBackup`: todas las canciones en el orden recibido; `videoId` solo si
    `source === 'youtube' && sourceRef`; `liked` si `likedAt !== null`; `kind` solo si es
    podcast; omitir campos vacíos. Playlists en orden `sortPlaylists`, con `folder` = nombre de
    su carpeta y `hidden` si `hiddenFromLibrary`; ids que no existan se saltan. Emisoras con
    `liked = likedAt !== null`.
  - `parseBackup`: `too_big` si `text.length > BACKUP_MAX_CHARS`; `not_json` si no parsea;
    `not_backup` si `app`/`kind` no cuadran o faltan arrays; `newer_version` si
    `version > BACKUP_VERSION`. Sanear: strings recortados con tope (`LIMITS.titleMax` para
    título/artista/álbum, `LIMITS.nameMax` para nombres de playlist/carpeta/emisora,
    `LIMITS.urlMax` para URLs); `videoId` válido con `isVideoId` o se quita; `streamUrl`,
    `homepage` y `favicon` solo `http(s)://`; canciones sin título se descartan (y se reindexan
    las playlists); en playlists, índices fuera de rango y repetidos fuera y como mucho
    `LIMITS.playlistMaxTracks`; playlists sin nombre fuera; topes 50 000 canciones, 2000 playlists,
    500 emisoras.
  - `buildRestorePlan`: casar canción por `videoId` con `source === 'youtube' && sourceRef`; si no
    tiene vídeo, por `normalizeText(title)+'|'+normalizeText(artist)`. Playlist por nombre
    `trim().toLowerCase()`. `addTrackIds` sin las que ya tiene y respetando 1000 (el resto suma a
    `overflow`). `pendingPlaylists[].items` = todas sus canciones con vídeo, en orden. Canciones
    sin vídeo que no están → `lost` (sin repetir; nunca se buscan en YouTube ni van a `pending`). Emisoras nuevas por `streamUrl` exacto.
    Carpetas nuevas por nombre sin mayúsculas. Nunca propone borrar nada.
  - Funciones de menos de 50 líneas (separar sanear canción / playlist / emisora).
- TDD: sí
- Criterios de aceptación:
  - [ ] `parseBackup(serializeBackup(buildBackup(x)))` devuelve el mismo contenido.
  - [ ] Rechaza JSON roto, otro tipo de archivo, versión 2 y textos demasiado largos con su motivo.
  - [ ] Quita vídeos inválidos, URLs `javascript:` y índices fuera de rango; recorta nombres largos.
  - [ ] El plan junta con una playlist del mismo nombre (sin mayúsculas) sin duplicar canciones.
  - [ ] Canción de YouTube que falta → `pending` una sola vez aunque esté en varias playlists.
  - [ ] Canción de archivo que falta → `lost`; una que ya está (mismo título/artista) se usa.
  - [ ] Respeta el tope de 1000 y cuenta `overflow`.
- Verificación: `npx vitest run test/backupFormat.test.ts test/backupRestorePlan.test.ts --root apps/web`

### T2 · Emparejar con la dirección del otro dispositivo + registrar textos · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/setup.ts`, `apps/web/src/views/PairView.tsx`,
  `apps/web/src/i18n/backup.ts`, `apps/web/src/i18n/otherDevice.ts`, `apps/web/src/i18n/en.ts`,
  `apps/web/src/i18n/es.ts`, `apps/web/src/i18n/eu.ts`, `apps/web/test/setupOtherDevice.test.ts`
- Leer como contexto: `apps/web/src/i18n/moved.ts` (patrón de módulo), `apps/web/test/pairView.test.ts`
- Qué hacer:
  - `setup.ts`: añadir `pairNeedsAddress` (false por defecto) y `pairFromOtherDevice()`:
    `set({ status: 'pair', pairNeedsAddress: true, changing: get().changing || get().status === 'ready' })`.
    Ponerlo a false en `backToChoice`, `cancelChange` y al conectar bien (`connect`).
  - `PairView.tsx`: `needsUrl = !sameOrigin || pairNeedsAddress`. Cuando `pairNeedsAddress`,
    mostrar bajo el subtítulo el texto `otherDevice.pairHint` («Escanea el código QR que sale en
    tu otro dispositivo, o pega el enlace que te mandaste.»).
  - Crear `i18n/otherDevice.ts` (exports `otherDeviceEn/Es/Eu`) con la clave `otherDevice.pairHint`
    en los 3 idiomas, e `i18n/backup.ts` (exports `backupEn/Es/Eu`) con
    `backup.title` («Copia de tus listas»). Registrar ambos con `...` en `en.ts`, `es.ts`, `eu.ts`.
    T5 y T6 añadirán más claves en estos módulos.
- TDD: sí
- Criterios de aceptación:
  - [ ] Test: `pairFromOtherDevice()` desde `ready` deja `status 'pair'`, `pairNeedsAddress` y `changing` a true.
  - [ ] Test: `backToChoice()` y `cancelChange()` ponen `pairNeedsAddress` a false.
  - [ ] Con `sameOriginApi` y `pairNeedsAddress`, `PairView` muestra el campo de dirección.
  - [ ] Test de paridad de idiomas en verde.
- Verificación: `npx vitest run test/setupOtherDevice.test.ts test/pairView.test.ts --root apps/web` y `npm run check`

### T3 · Artículos de ayuda · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/help/articles/devices.ts`, `apps/web/src/help/articles.ts`
- Leer como contexto: `apps/web/src/help/articles/types.ts`, `apps/web/src/help/articles/export.ts`
  (ejemplo), sección «Decisiones de arquitectura» de este plan
- Qué hacer: crear `deviceArticles` (sección `start`) con los 3 artículos del contrato en es/en/eu,
  frases cortas, nombres exactos de botones: «Música en otro dispositivo», «Todo sincronizado»,
  «Solo pasar mis listas», «Guardar copia», «Abrir copia», «Bajar ahora», «Más tarde», «Solo con
  wifi». Explicar: qué lleva la copia (listas, me gusta, emisoras y enlaces, nunca el audio), que
  no sale del dispositivo salvo que la mandes, cómo mandártela (WhatsApp a ti mismo, correo, cable),
  que restaurar junta y nunca borra, que las canciones de archivos importados no se pueden bajar
  otra vez (salen en una lista de «no se pueden recuperar» y hay que volver a importarlas a mano),
  que con Google Drive no hace falta nada más que iniciar sesión con la misma cuenta de Google en
  el otro dispositivo (sin Cloudflare), que en el ordenador se restaura lo que ya está y lo demás se baja abriendo la copia en
  el móvil. Enlazar `[[cloudflare-connect|…]]` y `[[drive-what|…]]`. Registrar en `articles.ts`.
- TDD: no
- Criterios de aceptación:
  - [ ] Los 3 ids existen en los 3 idiomas y el test de enlaces entre artículos pasa.
- Verificación: `npx vitest run --root apps/web test/help` (o el test de artículos existente) y `npm run check`

### T4 · Store de la copia (guardar, abrir, restaurar, pendiente y wifi) · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/backup.ts`, `apps/web/src/backup/pending.ts`,
  `apps/web/src/lib/power.ts`, `apps/web/test/backupPending.test.ts`, `apps/web/test/power.test.ts`
- Leer como contexto: `apps/web/src/backup/*` (T1), `apps/web/src/stores/copy.ts` (patrón kv),
  `apps/web/src/stores/libraryState.ts`, `apps/web/src/stores/radio.ts`,
  `apps/web/src/downloads/jobsStore.ts` (`enqueue`), `apps/web/src/downloads/imports.ts`
  (`findInLibrary`), `apps/web/src/export/deliver.ts`, `apps/web/src/native/platform.ts`
- Qué hacer:
  - `power.ts`: exportar `isOnWifi()` (renombrar `onWifi`); ajustar `power.test.ts` si hace falta.
  - `backup/pending.ts` (puro): `pendingFromPlan(plan, mode): PendingRestore`
    (`loose` = pendientes que no están en ninguna playlist; `likes` = videoIds con `liked`);
    `remainingLikes(likes, has: (videoId) => boolean): { apply: string[]; keep: string[] }`;
    `shouldAutoStart(pending, onWifi: boolean | undefined): boolean` (solo `mode 'wifi'` y `onWifi === true`).
  - `stores/backup.ts` según el contrato:
    - `save`: datos de `useLibrary` (tracks, playlists, folders) + `useRadio` (cargar si hace
      falta) → `buildBackup` → `deliverTextFile({ fileName, mimeType: BACKUP_MIME, text })`.
    - `open`: `file.text()` → `parseBackup` → `buildRestorePlan` → `preview`.
    - `apply(when)`: crear carpetas, crear/juntar playlists (`createPlaylist`/`addToPlaylist`
      silencioso, `movePlaylist`, `setPlaylistHidden` solo si es nueva), `likeMany`, emisoras con
      `getHome().saveStation`. Después: en la web `needsPhone = pending.length`; en Android
      `now` → `downloadPending` con lo recién calculado; `later`/`wifi` → guardar
      `PendingRestore` en kv `backup-pending`. Si algo falla, `error = 'apply_failed'`,
      `console.error` con el detalle, y devolver null. Nunca borrar nada.
    - `downloadPending`: por cada `PendingPlaylist`, `enqueue(items, { playlistName, playlistMode:
'merge', quiet: true })`; `loose` con `enqueue(items, { quiet: true })`; mantener solo los
      `likes` y borrar el resto del pendiente.
    - `init`: leer kv; suscribirse a `useLibrary` para aplicar `likes` con `findInLibrary`;
      escuchar `navigator.connection` `change`, `online` y `visibilitychange` y arrancar si
      `shouldAutoStart`. Idempotente (no suscribirse dos veces).
  - Funciones < 50 líneas; separar «aplicar ya» y «pendiente» en funciones internas.
- TDD: sí (lo puro de `pending.ts`; el store, al menos un test de `apply` con la biblioteca
  simulada si el patrón de tests existentes lo permite)
- Criterios de aceptación:
  - [ ] `pendingFromPlan` separa playlists y sueltas y recoge los me gusta.
  - [ ] `shouldAutoStart` solo da true con modo wifi y wifi confirmado.
  - [ ] `remainingLikes` aplica los que ya están y conserva los demás.
  - [ ] `npm run check` en verde.
- Verificación: `npx vitest run test/backupPending.test.ts test/power.test.ts --root apps/web`

### T5 · Interfaz de la copia · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/backup/BackupButtons.tsx`,
  `apps/web/src/components/backup/RestoreSheet.tsx`, `apps/web/src/components/backup/BackupPanel.tsx`,
  `apps/web/src/components/backup/PendingRestoreBanner.tsx`, `apps/web/src/views/DownloadView.tsx`,
  `apps/web/src/i18n/backup.ts`
- Leer como contexto: `apps/web/src/stores/backup.ts` (T4), `apps/web/src/components/Sheet.tsx`,
  `apps/web/src/components/export/ExportSheet.tsx`, `apps/web/src/components/spotify/steps/FileStep.tsx`
  (input de archivo), `apps/web/src/components/CopyPanel.tsx` (estilo de panel)
- Qué hacer:
  - `BackupSaveButton`: llama a `save`; al terminar, toast según `where` («Guardada en Descargas»,
    «Elige dónde guardarla», «Descargada»); error en lenguaje sencillo.
  - `BackupOpenButton`: `<input type="file" accept=".json,application/json">` oculto → `open`; si
    hay `preview`, abre `RestoreSheet`. Errores: `not_json`/`not_backup` → «Este archivo no es una
    copia de Aske Stream»; `newer_version` → «Esta copia es de una versión más nueva. Actualiza la
    app»; `too_big`; `read_failed`.
  - `RestoreSheet`: resumen con números (`counts`) y frase «No se borra nada: lo que ya tienes se
    queda». Si hay `lost`, desplegable «No se pueden recuperar (N)» con sus nombres y por qué
    («venían de archivos que importaste; vuelve a importarlos a mano»). Sin botón de buscar en YouTube. En Android con
    `songsToDownload > 0`: tres botones «Bajar ahora» (principal), «Más tarde», «Solo con wifi»;
    sin canciones que bajar o en la web: un botón «Restaurar» (en la web, texto «N canciones se
    bajarán cuando abras esta copia en la app del móvil»). `HelpButton id="backup-restore"`.
  - `BackupPanel`: título, explicación de una línea, los dos botones, estado del pendiente
    (`PendingRestoreBanner`) y `HelpButton id="backup-file"`.
  - `PendingRestoreBanner`: si hay pendiente: «Te quedan N canciones de tu copia por bajar» +
    «Bajar ahora», cambiar a «Solo con wifi»/«Más tarde» y «Olvidar». Montarlo arriba en
    `DownloadView`.
  - Todas las claves nuevas en `i18n/backup.ts` en es/en/eu, singulares en `.one`.
  - Las listas nombradas en el resumen llevan imagen al lado (dibujo ámbar de `components/art/`).
- TDD: no
- Criterios de aceptación:
  - [ ] Se puede guardar y abrir una copia desde el panel; los errores salen traducidos.
  - [ ] En Android aparecen las tres opciones; en la web, solo «Restaurar» con el aviso del móvil.
  - [ ] `npm run check` en verde (paridad de idiomas incluida).
- Verificación: `npm run check`

### T6 · Asistente «Música en otro dispositivo» · Grupo D · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/otherDevice/OtherDeviceSheet.tsx`,
  `apps/web/src/components/otherDevice/OtherDeviceSteps.tsx`,
  `apps/web/src/components/otherDevice/OtherDeviceResume.tsx`, `apps/web/src/views/SettingsView.tsx`,
  `apps/web/src/views/SetupView.tsx`, `apps/web/src/App.tsx`, `apps/web/src/i18n/otherDevice.ts`
- Leer como contexto: `apps/web/src/stores/setup.ts`, `apps/web/src/components/LinkDevicePanel.tsx`,
  `apps/web/src/stores/copy.ts`, `apps/web/src/components/backup/*` (T5), `apps/web/src/native/platform.ts`
- Qué hacer:
  - Pasos (`OtherDeviceStep`):
    - `choose`: «Todo sincronizado» (lo mismo en los dos, siempre al día; usa tu Cloudflare) y
      «Solo pasar mis listas» (una copia en archivo, sin audio; el otro baja las canciones).
    - `role` (solo en `settings`): «Este dispositivo ya tiene mi música» / «Este es el nuevo».
      En `setup` se da por hecho que es el nuevo.
    - `syncOld`: si `home === 'cloudflare'` → `<LinkDevicePanel />` y qué hacer en el otro. Si
      `'drive'` → explicar que ya está sincronizado: en el otro dispositivo basta elegir Google
      Drive e iniciar sesión con la misma cuenta de Google; no se ofrece Cloudflare ni copiar. Si `'device'` →
      botón «Pasar mi música a Cloudflare»: con `savedCloudflare` → `chooseCloudflare()`; en
      Android sin conexión → `openCloudflareSetup()`; en la web sin conexión → texto «Prepara
      Cloudflare desde la app de Android» + `HelpButton id="cloudflare-connect"`. Antes de cambiar,
      guardar `OTHER_DEVICE_RESUME_KEY = 'syncOld'` con `savePref`, para que al volver enseñe el
      QR y recuerde que la copia de canciones está en Ajustes → Almacenamiento.
    - `syncNew`: botón «Conectar con mi otro dispositivo» → `useSetup.getState().pairFromOtherDevice()`.
      Debajo, nota «¿Tu música está en Google Drive? Elige Google Drive e inicia sesión con la misma
      cuenta» (en `setup`, cierra la hoja para elegir sitio; en `settings`, lleva a cambiar de sitio).
    - `listsOld`: `<BackupSaveButton primary />` + cómo mandárselo.
    - `listsNew`: en `settings` → `<BackupOpenButton primary />`. En `setup` → guardar
      `OTHER_DEVICE_RESUME_KEY = 'listsNew'`, cerrar y decir «Elige ahora dónde guardar tu música;
      después te pediremos el archivo».
  - `OtherDeviceResume`: lee la clave al montar; si hay paso, lo borra y abre la hoja en ese paso
    con `context 'settings'`.
  - `App.tsx` (`Shell`): montar `<OtherDeviceResume />` y llamar una vez a
    `useBackup.getState().init()` en un `useEffect`.
  - `SettingsView`: sección nueva «Otro dispositivo» tras Almacenamiento con botón «Música en otro
    dispositivo» y `<BackupPanel />`.
  - `SetupView`: bajo el subtítulo, si no es `changing`, botón-enlace «¿Ya usas Aske en otro
    dispositivo?» que abre la hoja con `context 'setup'`.
  - `HelpButton id="other-device"` en el primer paso. Claves nuevas en `i18n/otherDevice.ts` (3 idiomas).
  - Archivos < 400 líneas: un componente por paso en `OtherDeviceSteps.tsx`.
- TDD: no
- Criterios de aceptación:
  - [ ] Desde Ajustes y desde la primera pantalla se abre el asistente.
  - [ ] «Todo sincronizado» en el nuevo lleva a emparejar pidiendo la dirección (también en `pages.dev`).
  - [ ] Con Drive como sitio, «Todo sincronizado» solo explica usar la misma cuenta de Google, sin Cloudflare.
  - [ ] Tras pasar a Cloudflare, al volver a la app se reabre el asistente mostrando el QR.
  - [ ] «Solo pasar mis listas» en la primera pantalla pide el archivo después de elegir sitio.
  - [ ] `npm run check` y `npm run test:e2e` en verde.
- Verificación: `npm run check` y después `npm run test:e2e` (reiniciar wrangler tras el build)

## Tareas — FASE 2 (0.15, SOLO DISEÑO: no programar todavía)

### D1 · Descargas rotas: revisión automática y «¿bajarlas otra vez?» · Estado: SOLO DISEÑO

- Archivos previstos: `downloads/health.ts` (puro, TDD), `stores/repair.ts`,
  `components/downloads/RepairBanner.tsx`, cambios en `downloads/jobsStore.ts`, `stores/downloads.ts`,
  `downloads/save.ts`, `i18n/repair.ts`, artículo en `help/articles/problems.ts`.
- Diseño:
  - Comprobación por sitio: dispositivo → `getDeviceFile('audio', id)` nulo o de 0 bytes;
    Cloudflare → `GET` con `Range: bytes=0-0` al audio (404 = roto); Drive → `files.get`
    (`trashed`, `size`). También marcar como sospechosa una canción cuando el reproductor no
    puede abrirla (el aviso del commit 37ff170) y comprobar esa primero.
  - Cuándo: una vez por semana, app visible y con wifi, en tandas de 50; recordar el punto en kv.
  - Resultado: aviso «N canciones no se pueden abrir. ¿Bajarlas otra vez?» → solo las de YouTube;
    las de archivo se listan con «vuelve a importarlas».
  - Volver a bajar sin perder playlists ni me gusta: `enqueue` con opción nueva
    `replaceTrackId`, y el guardado sustituye el audio de esa canción (mismo id) en vez de saltarla.
- TDD: sí en `health.ts` y en la opción `replaceTrackId` de la cola.

### D2 · YouTube roto: actualizar yt-dlp solo, reintentar y avisar · Estado: SOLO DISEÑO

- Archivos previstos: `downloads/errors.ts` (clasificar), `downloads/engineRecovery.ts` (puro, TDD),
  `stores/downloads.ts`, `components/downloads/YoutubeBrokenBanner.tsx`, `i18n/downloads.ts`;
  Java en `Downloader` (canal nightly, decidido por Andoni).
- Diseño:
  - Clasificar fallos de yt-dlp como `youtube_changed` (p. ej. «Unable to extract», «nsig»,
    «Sign in to confirm», HTTP 403 repetido) frente a red o vídeo no disponible.
  - Primer `youtube_changed` y motor actualizado hace más de 6 h → `updateEngine(false)` y
    reintentar una sola vez esos trabajos (marca `engineRetried` en el trabajo).
  - Si sigue fallando tras actualizar al estable: actualizar al canal nightly de yt-dlp
    (`updateEngine` con canal `NIGHTLY` de youtubedl-android; cambio pequeño en `Downloader.java`
    y en su puente `native/`) y reintentar una vez más. Recordar el canal en kv para no volver al
    estable en cada arranque; volver al estable cuando haya una versión estable más nueva. Cambia
    Java: compilar con `gh workflow run android.yml --ref main` antes del tag.
  - Si vuelve a fallar también con nightly: aviso «YouTube ha cambiado algo y la app aún no tiene el arreglo. Lo
    intentaremos sola cada 12 horas»; las descargas quedan en espera, no como error.
  - Estadísticas (solo con permiso): nueva causa `youtube_changed` en `TELEMETRY_ERROR_CAUSES`
    (shared) y en el saneado del hub → desplegar hub antes que la web.
- TDD: sí en la clasificación y en `engineRecovery.ts` (cuándo actualizar, cuándo reintentar).

## Tareas — FASE 3 (0.16, SOLO DISEÑO: no programar todavía)

### D3 · Letras con LRCLIB · Estado: SOLO DISEÑO

- Archivos previstos: `lyrics/lrc.ts` (parser LRC, TDD), `lyrics/lrclib.ts` (cliente, TDD con
  fetch simulado), `stores/lyrics.ts`, `offline/db.ts` (almacén `lyrics`, subir versión de la BD),
  `stores/prefs.ts` (`lyricsEnabled`, **true** de serie), `components/player/LyricsPanel.tsx`,
  interruptor en `components/settings/GeneralSections.tsx`, `i18n/lyrics.ts`, `docs/PRIVACY.md`,
  `help/articles/privacy.ts` y `help/articles/listen.ts`.
- Diseño:
  - `GET https://lrclib.net/api/get?track_name&artist_name&album_name&duration` (segundos) con
    título/artista limpiados (`cleanTitle`/`cleanArtist`); si 404, `/api/search?q=` y elegir la de
    duración más cercana (±3 s). Sin login, sin servidor propio.
  - Caché en IndexedDB por canción (también «no hay letra», 7 días). Sin internet: solo caché.
  - Panel en el reproductor grande: letra sincronizada con la línea actual resaltada y desplazamiento
    automático; si solo hay texto plano, sin sincronizar. Nunca para podcasts ni radio.
  - Apagables en Ajustes → Reproducción: «Buscar letras (manda el título y el artista a LRCLIB)».
  - `PRIVACY.md`: qué se envía (título, artista, álbum, duración), a quién (lrclib.net) y cómo
    apagarlo.
- TDD: sí en `lrc.ts`, `lrclib.ts` y la lógica de caché.

### D4 · Android Auto, alcance mínimo · Estado: SOLO DISEÑO

- Alcance propuesto (mínimo):
  1. «Ahora suena» en el coche: título, artista, portada y botones reproducir/pausa, anterior,
     siguiente y avanzar/retroceder, usando la sesión multimedia que ya existe.
  2. Un único nivel para elegir: «Seguir escuchando», «Me gusta» y hasta 5 playlists fijadas.
     Al tocar una, el móvil la reproduce. Sin búsqueda, sin radio, sin podcasts, sin voz.
- Archivos previstos: `AskeAutoService.java` (`MediaBrowserServiceCompat`), `res/xml/automotive_app_desc.xml`,
  `AndroidManifest.xml` (meta-data `com.google.android.gms.car.application`), puente
  `native/auto.ts` (la web manda el catálogo pequeño; el nativo avisa con `playFromMediaId`),
  `stores/player.ts` para atender esa orden, artículo en `help/articles/android.ts`.
- Artículo de ayuda obligatorio (decidido por Andoni: se hace aunque no estemos en Play Store):
  «Usar Aske Stream en el coche», paso a paso y sin jerga: abrir Android Auto en el móvil, tocar
  la versión varias veces para activar los ajustes de desarrollador, activar «Fuentes
  desconocidas», y reiniciar la conexión con el coche. Enlazarlo desde Ajustes (Android) y en es/en/eu.
- Riesgos: hay que comprobar si `@capgo/capacitor-media-session` deja usar su token de sesión;
  si no, el servicio necesita su propia `MediaSessionCompat` sincronizada con la del plugin.
  Android Auto oculta las apps que no vienen de Play Store: se resuelve con el artículo de arriba
  (sin Play Store). Cambia Java: compilar
  con `gh workflow run android.yml --ref main` antes del tag.
- TDD: sí en el puente (catálogo y órdenes); no en la parte Java (prueba manual en el coche o DHU).

## Riesgos / dudas abiertas

- Riesgo: copias de más de ≈ 15-20 000 canciones superan el tope de 2 M caracteres de
  `saveTextFile`; se avisa con `exp.err.tooBig`-equivalente. Subirlo exige tocar Java (aplazado).
- Riesgo: `navigator.connection.type` puede no existir en algún WebView; entonces «Solo con wifi»
  no arranca solo y el aviso ofrece «Bajar ahora».
- Riesgo: al juntar en una playlist existente, `syncImport` reordena según la copia las canciones
  que vienen de ella; las propias del dispositivo se conservan.

- Riesgo: «Todo sincronizado» con Drive depende de que Google deje ver los archivos a la app en
  los dos dispositivos (mismo proyecto de Google Cloud y permiso `drive.file`); debería funcionar,
  pero hay que probarlo con dos dispositivos reales.
- Riesgo: el canal nightly de yt-dlp está menos probado; por eso solo se usa cuando el estable falla.

### Dudas abiertas (para Andoni)

Ninguna. Las 4 dudas se resolvieron el 2026-12-18 (todas con la opción recomendada) y están
reflejadas en las decisiones, T3, T5, T6, D2 y D4.

Al cerrar la fase 1: actualizar `docs/ESTADO.md` y la tabla de fases de `docs/v2/architecture.md`.
