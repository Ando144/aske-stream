# PLAN: Importar playlists de Spotify (v0.12.0)

Fecha: 2026-12-16 · Estado: EN CURSO

## Objetivo

Quitar el muro de entrada a quien viene de Spotify: traer sus playlists sin pasar por YouTube Music.

## Decidido con Andoni

- Entrada por **enlace** de playlist pública y por **CSV o zip de Exportify** (playlists largas y «Me gusta»).
- **Revisar solo las dudosas**: 3 candidatas por canción, elegir una o saltarla.
- **Android** hace todo; la **web** prepara la lista y la manda al móvil.
- Si la canción **ya está en la biblioteca, se reutiliza**.
- Acceso: **bienvenida** («¿Vienes de Spotify?»), pantalla **Descargar** y **Compartir → Aske Stream**.
- **Varias playlists** de una vez, en cola.
- Botón **«Traer las nuevas»**: baja solo lo que falta, nunca borra.
- Canciones no encontradas: **lista final con botón de buscar a mano**.
- Sale en la **0.12.0**, junto con el envío de estadísticas a los 15 min (ya hecho en local). No se publica 0.11.2.
- TDD por tarea: sí en parseo, emparejamiento, stores y Hub; no en pantallas simples.
- Playlists de más de 1000 canciones: **se parten y se informa al usuario de la partición** (decidido por Andoni, cierra la duda abierta 1). El aviso dice cuántas canciones tiene, en cuántas playlists queda y con qué nombres, en Comprobar (T14, también si la lista se prepara en la web) y en la pantalla final (T15).
- Terminado = tests en verde + revisión aprobada (sin medición de aciertos).
- Prueba final: APK normal instalado encima de la app oficial de Andoni.
- **Prohibido** a los agentes: commits, push, deploy, tags y publicar. `npm ci`, nunca `npm install`
  (no hay dependencias nuevas en este plan). La versión (0.11.2) no se toca hasta T22.

## Requisito principal: llevar al usuario de la mano

Pedido por Andoni. Manda sobre cualquier atajo de diseño, y el revisor lo comprueba pantalla por pantalla: una tarea de UI que funcione pero no se entienda **no está terminada**.

Persona de referencia: alguien sin perfil técnico, que nunca ha usado Aske Stream, no sabe qué es un CSV y viene de Spotify con el móvil en la mano.

- **Asistente por pasos**, una sola decisión por pantalla, con «Paso X de Y» y siempre se puede volver atrás.
- **Tutorial ilustrado dentro del propio flujo**, justo donde se necesita (no solo en Ayuda): cómo copiar el enlace de una playlist en Spotify, cómo hacerla pública y cómo sacar el archivo con Exportify, incluidos los «Me gusta». Se puede saltar y se puede volver a ver.
- **Un camino por defecto.** Se empieza por el enlace; el archivo se ofrece solo cuando hace falta («tiene más de 100 canciones», «quiero mis Me gusta», «el enlace no funciona»). Sin jerga: «archivo de tus playlists», no «CSV».
- **Siempre se ve qué está pasando y cuánto queda**: «Buscando 23 de 80», y si se puede salir de la app mientras tanto.
- **La revisión de dudosas se explica sola**: por qué se pregunta, poder escuchar cada candidata antes de elegir y un «No lo sé, sáltala».
- **Ningún error sin salida**: cada uno dice qué ha pasado y trae el botón para arreglarlo. Si la playlist es privada, enseña cómo hacerla pública; si hay 100 canciones justas, avisa de que pueden faltar y lleva al archivo.
- **Final claro**: qué se ha traído, qué falta, qué hacer con lo que falta y un botón para escuchar la playlist.
- **En la web**, explica paso a paso cómo recibirla en el móvil, incluido instalar o actualizar la app.

## Arquitectura

- **Todo acaba en el mismo formato.** Enlace y CSV producen `SourcePlaylist { name, sourceUrl?, tracks: { title, artists, durationMs }[] }`. De ahí en adelante no se sabe de dónde vino.
- **La búsqueda se hace en el móvil** con `searchOnPhone`. No pasa por el Hub (60 búsquedas cada 10 min), con 2-3 búsquedas en paralelo como mucho.
- **Leer el enlace:** en Android con `CapacitorHttp` sobre `open.spotify.com/embed/playlist/{id}`; en la web a través del Hub (CORS), con el id validado y sin aceptar URLs arbitrarias.
- **La web no empareja.** Manda `SourcePlaylist` al móvil con un tipo nuevo de envío; el emparejamiento y la revisión ocurren en el móvil. Si el móvil tiene una app antigua, se le dice que la actualice.
- **«Traer las nuevas» sin migraciones.** El origen (`playlistId → sourceUrl + pistas ya tratadas`) se guarda en el móvil que importó. No cambia `Playlist`, ni D1, ni el documento de Drive, ni los Workers de cada amigo. Límite asumido: el botón sale solo en ese móvil.
- **La descarga no se toca.** Con los vídeos elegidos se llama a `useDownloads.enqueue` con `playlistName`, como hoy.
- **Spotify puede cerrar la lectura del enlace.** El lector está aislado en un módulo; si falla, el error ofrece el CSV.

### Detalles técnicos añadidos al revisar el código (no cambian lo anterior)

- **Campo extra opcional** `spotifyId?` en cada pista (sale del `uri` del enlace y de «Track URI» del CSV): da una clave estable para «Traer las nuevas». Sin él, la clave es título + primer artista normalizados.
- **Tope de 1000:** una fuente con más de 1000 canciones se parte en varias playlists al leerla
  («Nombre · 1», «Nombre · 2»…), ver duda abierta 1. Al añadir a una playlist existente («Traer las nuevas») solo se llena hasta 1000 y el resto se cuenta como «no caben».
- **`enqueue` gana la opción `playlistId`** (además de `playlistName`): así «Traer las nuevas» añade a la playlist correcta aunque se haya renombrado. Sin `playlistId` todo funciona como hoy.
- **Canciones reutilizadas** de la biblioteca: si son de YouTube entran por `enqueue` (ya las marca como `skipped` y `syncImport` las mete en la playlist); si son archivos propios se añaden con `useLibrary.addToPlaylist(..., true)`.
- **Reanudar si Android mata la app:** el estado del importador se guarda en IndexedDB (`kvSet('spotify-import-v1')`, sin subir la versión de la BD) tras cada cambio de estado y como mucho cada 2 s durante la búsqueda. Al arrancar, `resume()` sigue por la primera canción sin buscar; la descarga ya sobrevive sola (servicio nativo + `downloads` persistido). Los orígenes van en `kvSet('spotify-origins-v1')`.
- **Escuchar una candidata:** método nativo nuevo `Downloader.audioUrl({ videoId })` (yt-dlp `-f bestaudio -g`, ~2-5 s) y un único `<audio>` en la pantalla de revisión. Si falla, botón «Ver en YouTube» (abre `https://www.youtube.com/watch?v=ID` fuera). Se descarta el iframe de YouTube (CSP de la web y fallos de los embeds en WebView).
- **Zip sin dependencias:** lector mínimo propio (directorio central + métodos 0 y 8 con `DecompressionStream('deflate-raw')`, presente en Android WebView, navegadores y Node 22). Sin zip64 ni cifrado; con topes de entradas y tamaños.
- **Envío web → móvil compatible:**
  - `POST /hub/v1/parcels` acepta además `{ kind: 'spotify', playlists }`. Se guarda en una columna nueva `source_json` (migración `0008`).
  - El móvil nuevo reclama con `POST /parcels/:code/claim?accept=spotify`. Un Hub antiguo ignora el parámetro: los envíos normales siguen igual.
  - Si un móvil **antiguo** (sin `accept=spotify`) reclama un envío de Spotify, el Hub **no lo borra**, apunta `outdated_claim_at` y responde 426 `app_outdated`. El estado (`GET /parcels/:code`) devuelve `outdatedClaim: true` y la web que espera junto al QR explica cómo actualizar la app. El móvil antiguo solo puede mostrar su error genérico; por eso el aviso útil sale en la web.
  - Web nueva con Hub antiguo (solo durante el despliegue): el Hub responde 400/404 y la web dice «Esta función aún no está lista, prueba en un rato».
  - No hay cabeceras nuevas, así que el CORS no cambia.
- **Qué necesita el Hub desplegado.** Desde el APK, **sin desplegar nada**, funciona todo el flujo del móvil: enlace (directo con `CapacitorHttp`), archivo, Compartir, revisión, escucha, descarga y «Traer las nuevas». Solo necesitan el Hub nuevo (migración `0008` + deploy) la lectura del enlace **desde la web** y el **envío web → móvil**. Eso se prueba en local con tests y `wrangler dev`, y en real tras T22.
- **Build fakenative:** necesita un fake nuevo `test/fake-native/spotify.ts` (y su alias en `vite.config.ts`) y `audioUrl` en el fake del Downloader. El `searchOnPhone` falso da resultados distintos según la canción para cubrir segura, dudosa y no encontrada.

## Contratos (interfaces compartidas)

Los paquetes nuevos de `packages/shared` se importan por subruta: `@aske/shared/spotify/types`, `/spotify/text`, `/spotify/link`, `/spotify/csv`, `/spotify/zip`, `/spotify/match`, `/spotify/library` (todas declaradas en `package.json` por T1). Dentro de `packages/shared` se importa con ruta relativa.

### `packages/shared/src/spotify/types.ts` (T1, contenido exacto)

```ts
import { LIMITS } from '../index';
import type { SearchResult } from '../youtube';

export interface SourceTrack {
  title: string;
  artists: string[];
  durationMs: number; // 0 = unknown
  spotifyId?: string; // 22 alphanumeric chars
}
export interface SourcePlaylist {
  name: string;
  sourceUrl?: string; // only https://open.spotify.com/playlist/{id}
  tracks: SourceTrack[];
}
export const SPOTIFY_LIMITS = {
  playlistMaxTracks: LIMITS.playlistMaxTracks, // 1000
  embedMaxTracks: 100, // the embed page never lists more
  artistsMax: 10,
  parcelMaxPlaylists: 20,
  parcelMaxTracks: 5000,
  searchConcurrency: 3,
} as const;

export interface Candidate {
  videoId: string;
  title: string;
  author: string;
  durationSec?: number;
  thumbnail: string;
  score: number; // 0..1
}
export type MatchVerdict =
  | { kind: 'sure'; pick: Candidate }
  | { kind: 'doubtful'; candidates: Candidate[] } // 1..3, best first
  | { kind: 'missing' };
export type TrackOutcome =
  | { kind: 'library'; trackId: string }
  | { kind: 'sure'; pick: Candidate }
  // choice: undefined = not answered yet, null = "skip it", string = chosen videoId
  | { kind: 'doubtful'; candidates: Candidate[]; choice?: string | null }
  | { kind: 'missing'; failed?: boolean }; // failed = the search itself failed
export type { SearchResult };
```

### `packages/shared/src/spotify/text.ts` (T1)

```ts
export function normalizeText(s: string): string; // NFKD, no diacritics, lowercase, punctuation→space, collapsed
export function sourceTrackKey(t: SourceTrack): string; // 'sp:'+spotifyId or 'tx:'+normalize(title)+'|'+normalize(artists[0]??'')
export function sanitizeSourcePlaylist(raw: unknown): SourcePlaylist | null; // trims to LIMITS, 1..1000 tracks, drops bad fields
export function splitLongPlaylist(p: SourcePlaylist, max?: number): SourcePlaylist[]; // "Name · 1", "Name · 2"; ≤max each
```

### `link.ts` (T2)

```ts
export type SpotifyLinkRef =
  | { kind: 'playlist'; id: string }
  | { kind: 'short'; code: string } // spotify.link/{code} or spotify.app.link/{code}
  | {
      kind: 'unsupported';
      what: 'album' | 'track' | 'artist' | 'show' | 'episode' | 'user' | 'other';
    };
export function isSpotifyPlaylistId(id: string): boolean; // /^[A-Za-z0-9]{22}$/
export function isShortLinkCode(code: string): boolean; // /^[A-Za-z0-9]{6,32}$/
export function parseSpotifyLink(text: string): SpotifyLinkRef | null; // first Spotify URL/URI in any text (≤2000 chars)
export function findSpotifyPlaylistId(text: string): string | null; // in a resolved URL or HTML
export function spotifyEmbedUrl(id: string): string; // https://open.spotify.com/embed/playlist/{id}
export function spotifyPlaylistUrl(id: string): string; // https://open.spotify.com/playlist/{id}
export function shortLinkUrl(code: string): string; // https://spotify.link/{code}
export type EmbedParse =
  | { ok: true; playlist: SourcePlaylist; maybeTruncated: boolean } // true when tracks.length === 100
  | { ok: false; reason: 'not_found' | 'changed' };
export function parseSpotifyEmbed(html: string, id: string): EmbedParse;
```

Forma mínima de `__NEXT_DATA__` que entiende el parser (y que usan los fakes):

```html
<script id="__NEXT_DATA__" type="application/json">
  {
    "props": {
      "pageProps": {
        "state": {
          "data": {
            "entity": {
              "type": "playlist",
              "name": "Mi lista",
              "trackList": [
                {
                  "uri": "spotify:track:0123456789abcdefghijkl",
                  "title": "Sure Song",
                  "subtitle": "Band, Other",
                  "duration": 200000
                }
              ]
            }
          }
        }
      }
    }
  }
</script>
```

El parser busca el primer objeto con `trackList` (array) en cualquier profundidad, toma `name` o `title`; `subtitle` se parte por `,`. Sin `__NEXT_DATA__` o JSON roto → `changed`; con `__NEXT_DATA__` pero sin entidad (p. ej. `pageProps.status === 404` o sin `trackList`) → `not_found`; `trackList` vacío → `ok` con 0 pistas.

### `csv.ts` y `zip.ts` (T3)

```ts
export const EXPORTIFY_LIMITS = {
  fileMaxBytes: 20 * 1024 * 1024, zipMaxEntries: 500,
  zipEntryMaxBytes: 20 * 1024 * 1024, zipTotalMaxBytes: 100 * 1024 * 1024, rowsMax: 10_000,
} as const;
export function parseCsv(text: string): string[][]; // RFC 4180: quotes, "" escapes, commas and newlines in fields, CRLF, BOM
export type CsvParse =
  | { ok: true; playlist: SourcePlaylist } // NOT split: the caller calls splitLongPlaylist
  | { ok: false; reason: 'not_exportify' | 'empty' | 'too_many_rows' };
export function parseExportifyCsv(text: string, fileName: string): CsvParse;
export function playlistNameFromFileName(fileName: string): string; // "Mi_lista.csv" -> "Mi lista"

// zip.ts
export interface ZipEntry { name: string; data: Uint8Array }
export class ZipError extends Error { constructor(readonly reason: 'not_zip' | 'unsupported' | 'too_big' | 'too_many') }
export function readZip(bytes: Uint8Array, limits?: Partial<typeof EXPORTIFY_LIMITS>): Promise<ZipEntry[]>; // only *.csv, skips folders and __MACOSX
export function decodeUtf8(bytes: Uint8Array): string; // strips BOM
```

Columnas Exportify (cabecera, sin distinguir mayúsculas): `Track Name` (obligatoria), `Artist Name(s)` (obligatoria, separada por `,`), `Duration (ms)`, `Track URI` (`spotify:track:ID`). Filas sin título se saltan.

### `match.ts` (T4) y `library.ts` (T5)

```ts
export const MATCH_THRESHOLDS = { sure: 0.8, doubtful: 0.45, sureGap: 0.08 } as const;
export function searchQueryFor(t: SourceTrack): string; // "{artist1} {title}" without "- Remastered 2011", "(feat. …)"
export function scoreCandidate(t: SourceTrack, r: SearchResult): number; // 0..1
export function judgeResults(t: SourceTrack, results: readonly SearchResult[]): MatchVerdict;

export interface LibraryTrackLite {
  id: string;
  title: string;
  artist: string;
  durationMs: number;
  kind?: 'music' | 'podcast';
}
export interface LibraryIndex {
  readonly size: number;
}
export function buildLibraryIndex(tracks: readonly LibraryTrackLite[]): LibraryIndex;
export function findLibraryMatch(index: LibraryIndex, t: SourceTrack): string | null; // track id
```

### Cambios en `packages/shared/src/hub.ts` (T1, solo tipos)

```ts
export type HubErrorCode =
  /* existing */ 'app_outdated' | 'spotify_not_found' | 'spotify_unavailable';
export interface SpotifyParcelRequest {
  kind: 'spotify';
  playlists: SourcePlaylist[];
}
export interface ParcelStatus {
  /* existing */ outdatedClaim?: boolean;
}
export interface ClaimedParcel {
  /* existing */ spotify?: SourcePlaylist[];
} // present = Spotify parcel; songs = []
export interface SpotifyShortLink {
  id: string;
}
```

### Hub (T6, T9)

| Método y ruta                                       | Entrada                                                               | Respuesta                                                                                                   | Límite             |
| --------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------ |
| `POST /hub/v1/parcels`                              | `{ songs, name?, unavailable? }` (igual) **o** `SpotifyParcelRequest` | `CreatedParcel` (`count` = total de pistas)                                                                 | igual (30/h)       |
| `GET /hub/v1/parcels/:code`                         | `X-Delete-Key`                                                        | `ParcelStatus` + `outdatedClaim`                                                                            | igual              |
| `POST /hub/v1/parcels/:code/claim[?accept=spotify]` | —                                                                     | `ClaimedParcel`; Spotify sin `accept` → 426 `app_outdated` sin borrar                                       | igual              |
| `GET /hub/v1/spotify/playlist/:id`                  | id de 22 alfanuméricos                                                | `{ playlist: SourcePlaylist, maybeTruncated: boolean }`; 404 `spotify_not_found`; 502 `spotify_unavailable` | 30 / 10 min por IP |
| `GET /hub/v1/spotify/short/:code`                   | código corto validado                                                 | `SpotifyShortLink`; 404 `spotify_not_found`                                                                 | mismo cubo         |

Migración `apps/hub/migrations/0008_parcel_spotify.sql`:

```sql
ALTER TABLE parcels ADD COLUMN source_json TEXT;
ALTER TABLE parcels ADD COLUMN outdated_claim_at INTEGER;
```

### Web: puentes nativos (T7)

```ts
// apps/web/src/native/spotify.ts (and its fake)
export async function fetchSpotifyEmbedHtml(id: string): Promise<{ status: number; html: string }>; // CapacitorHttp GET, timeouts 10 s/15 s, browser User-Agent
export async function resolveSpotifyShortLink(code: string): Promise<string>; // final URL + body (≤512 KB) as one text for findSpotifyPlaylistId
// apps/web/src/native/downloader.ts: DownloaderPlugin gains
audioUrl(options: { videoId: string }): Promise<{ url: string }>;
```

### Web: orígenes y descarga (T8)

```ts
// downloads/jobsStore.ts → enqueue opts gains:
playlistId?: string; // wins over playlistName; no resolvePlaylist
// apps/web/src/spotify/origins.ts
export interface PlaylistOrigin { playlistId: string; sourceUrl: string | null; sourceName: string; handledKeys: string[]; updatedAt: number }
export function loadOrigins(): Promise<Record<string, PlaylistOrigin>>;
export function saveOrigin(o: PlaylistOrigin): Promise<void>; // merges handledKeys with the stored ones
export function forgetOrigin(playlistId: string): Promise<void>;
export function onlyNewTracks(source: SourcePlaylist, origin: PlaylistOrigin): SourcePlaylist;
export function handledKeysOf(tracks: readonly SourceTrack[], outcomes: readonly (TrackOutcome | null)[]): string[];
// handled = library, sure, doubtful with choice string or null. NOT missing nor unanswered (searched again next time).
```

### Web: lectura y búsqueda (T10)

```ts
// apps/web/src/spotify/source.ts
export type ReadError =
  | 'invalid_link'
  | 'not_playlist'
  | 'private_or_missing'
  | 'empty'
  | 'network'
  | 'changed'
  | 'rate_limited'
  | 'hub_outdated'
  | 'short_link_failed';
export interface ReadPlaylist {
  playlist: SourcePlaylist;
  maybeTruncated: boolean;
}
export function readSpotifyLink(
  text: string,
): Promise<
  { ok: true; playlists: ReadPlaylist[] } | { ok: false; error: ReadError; what?: string }
>;
export type FileError = 'not_exportify' | 'too_big' | 'bad_zip' | 'empty' | 'unreadable';
export function readSpotifyFiles(
  files: readonly File[],
): Promise<{ playlists: ReadPlaylist[]; errors: { fileName: string; error: FileError }[] }>;
// both apply splitLongPlaylist; maybeTruncated is always false for files

// apps/web/src/spotify/runner.ts
export interface RunnerDeps {
  search(query: string): Promise<SearchResult[]>;
  library: LibraryIndex;
}
export function runMatching(
  tracks: readonly SourceTrack[],
  done: readonly (TrackOutcome | null)[],
  deps: RunnerDeps,
  opts: {
    concurrency?: number;
    signal?: AbortSignal;
    onOutcome(index: number, o: TrackOutcome): void;
  },
): Promise<void>; // only indexes with done[i] === null; 1 retry per search; error twice → { kind: 'missing', failed: true }
export function phoneSearch(lang: string): (query: string) => Promise<SearchResult[]>; // searchOnPhone(q, 'songs', lang), only kind 'video'
export function libraryIndexNow(): LibraryIndex; // from useLibrary tracks (music only)

// apps/web/src/hub/client.ts gains
export function fetchSpotifyPlaylistViaHub(
  id: string,
): Promise<{ playlist: SourcePlaylist; maybeTruncated: boolean }>;
export function resolveShortLinkViaHub(code: string): Promise<SpotifyShortLink>;
export function createSpotifyParcel(playlists: SourcePlaylist[]): Promise<CreatedParcel>;
// claimParcel(code) now calls /parcels/:code/claim?accept=spotify
```

### Web: store del importador (T11) `apps/web/src/stores/spotifyImport.ts`

```ts
export type ImportStatus = 'waiting' | 'searching' | 'review' | 'saving' | 'done' | 'failed';
export interface ImportSummary {
  fromLibrary: number;
  queued: number;
  skipped: number;
  overflow: number;
  missing: SourceTrack[]; // includes failed searches
}
export interface ImportJob {
  id: string;
  source: SourcePlaylist;
  maybeTruncated: boolean;
  refreshOf: string | null; // playlistId for "Traer las nuevas"
  status: ImportStatus;
  outcomes: (TrackOutcome | null)[]; // same length as source.tracks
  playlistId: string | null;
  summary: ImportSummary | null;
}
interface SpotifyImportState {
  jobs: ImportJob[];
  originIds: string[]; // playlists with a saved origin (for the menu)
  pendingLink: string | null; // text from Share or from the welcome
  refreshTarget: string | null; // playlistId waiting for a new file
  add(items: ReadPlaylist[], opts?: { refreshOf?: string }): Promise<void>;
  resume(): Promise<void>; // load kv + origins, restart unfinished jobs (native only)
  choose(jobId: string, index: number, videoId: string | null): void;
  confirmReview(jobId: string): Promise<void>; // unanswered doubtful = skipped
  cancel(jobId: string): void; // stops searching, removes the job
  dismiss(jobId: string): void; // removes a done/failed job
  refreshPlaylist(
    playlistId: string,
  ): Promise<'started' | 'needs_file' | 'unknown' | 'nothing_new'>;
  setPendingLink(text: string | null): void;
  setRefreshTarget(playlistId: string | null): void;
}
export const useSpotifyImport: UseBoundStore<StoreApi<SpotifyImportState>>;
// apps/web/src/spotify/jobs.ts (pure)
export function jobProgress(j: ImportJob): {
  done: number;
  total: number;
  doubtful: number;
  unanswered: number;
};
export function pendingReview(j: ImportJob): number[]; // indexes of doubtful with choice === undefined
export function summarize(j: ImportJob, overflow: number): ImportSummary;
export function activeJob(jobs: readonly ImportJob[]): ImportJob | null; // first not done/failed
```

Reglas del store: un solo trabajo `searching` a la vez (cola en orden); si no hay dudosas pasa solo a `saving`; con dudosas espera en `review`. Guardar (`spotify/finish.ts`):

1. `playlistId = job.playlistId ?? (playlist refreshOf existe ? refreshOf : await resolvePlaylist(name, 'new'))`; se persiste antes de seguir.
2. Archivos propios reutilizados → `addToPlaylist(playlistId, ids, true)`.
3. Vídeos (seguras, elegidas y reutilizadas de YouTube) → `useDownloads.getState().enqueue(items, { playlistId, quiet: true })`.
4. Antes, se recorta a lo que cabe hasta 1000 (`overflow`).
5. `saveOrigin` con `handledKeysOf`.
6. `status = 'done'` con `summary`.

### Web: navegación y textos

- Ruta nueva `/spotify` (T17). `?refresh=<playlistId>` abre directamente el paso de archivo para «Traer las nuevas».
- `/download?q=<texto>` rellena el buscador (T18) y lo usa «Buscar a mano».
- Preferencia `savePref('spotify-from-welcome', true)` (T18 la pone en la bienvenida; T17 la lee tras la configuración, navega una vez a `/spotify` y la borra).
- Ficheros de textos creados vacíos por T1 y registrados en `en/es/eu.ts`. Cada tarea solo rellena el suyo:
  - `i18n/spotifyGuide.ts` (T13)
  - `i18n/spotifyStart.ts` (T14)
  - `i18n/spotifyRun.ts` (T15)
  - `i18n/spotifySend.ts` (T16)
  - `i18n/spotifyAccess.ts` (T18)
  - `i18n/spotifyView.ts` (T17)

  Prefijos de clave: `spGuide.`, `spStart.`, `spRun.`, `spSend.`, `spAccess.`, `spView.`.

- Artículos de ayuda (T12), ids fijos: `spotify-import`, `spotify-public-playlist`, `spotify-exportify`, `spotify-missing`.
- Temas del tutorial (T13): `type GuideTopic = 'copyLink' | 'makePublic' | 'exportify' | 'liked'`.
- Props de pasos (T14/T15/T16): cada paso es un componente sin ruta propia que recibe `onBack()` y su `onNext(...)`; la vista (T17) los encadena y muestra «Paso X de Y».

## Tareas

Comandos de verificación: siempre con `timeout`, nunca en modo watch.

- Tests: `timeout 300 npx vitest run <archivo> --root <paquete>`.
- Tipos: `timeout 300 npm run typecheck -w <paquete>`.
- Formato: `npx prettier --check <archivos>`.

### T1 · Andamiaje y contratos · Grupo A · Estado: HECHA

- Archivos (exclusivos): `packages/shared/src/spotify/types.ts`, `packages/shared/src/spotify/text.ts`, `packages/shared/test/spotifyText.test.ts`, `packages/shared/package.json`, `packages/shared/src/hub.ts`, `apps/web/src/i18n/spotifyGuide.ts`, `apps/web/src/i18n/spotifyStart.ts`, `apps/web/src/i18n/spotifyRun.ts`, `apps/web/src/i18n/spotifySend.ts`, `apps/web/src/i18n/spotifyAccess.ts`, `apps/web/src/i18n/spotifyView.ts`, `apps/web/src/i18n/en.ts`, `apps/web/src/i18n/es.ts`, `apps/web/src/i18n/eu.ts`, `apps/web/src/i18n/share.ts`
- Leer como contexto: `packages/shared/src/index.ts` (LIMITS), `apps/web/src/i18n/share.ts` (patrón En/Es/Eu)
- Qué hacer:
  - Crear `types.ts` exactamente como en Contratos.
  - Crear `text.ts` con `normalizeText`, `sourceTrackKey`, `sanitizeSourcePlaylist` y `splitLongPlaylist`. `sanitizeSourcePlaylist` aplica `LIMITS.titleMax`/`nameMax` y `SPOTIFY_LIMITS.artistsMax`, y quita caracteres de control (copia el criterio de `cleanText` de `hub.ts`). Descarta `sourceUrl` que no sea `https://open.spotify.com/playlist/{22 alfanum}` y `durationMs` fuera de 0..86 400 000. Devuelve null sin pistas válidas o con más de 1000.
  - Añadir a `package.json` las 7 subrutas `./spotify/*` de Contratos, aunque varios archivos los creen tareas del grupo B.
  - En `hub.ts`, solo tipos y uniones de Contratos.
  - En `share.ts`, añadir en/es/eu de `hub.err.app_outdated`, `hub.err.spotify_not_found` y `hub.err.spotify_unavailable` en lenguaje sencillo.
  - Crear los 6 ficheros i18n vacíos con el patrón `export const xEn = {} as const; export const xEs: Record<keyof typeof xEn, string> = {}; export const xEu …`. Registrarlos (import + spread) en `en.ts`, `es.ts` y `eu.ts`.
- TDD: sí
- Criterios de aceptación:
  - [ ] Tests de `normalizeText`: acentos («Ñandú» y euskera «Txoriak txori»), mayúsculas, signos y espacios.
  - [ ] Tests de `sourceTrackKey`: con y sin `spotifyId`.
  - [ ] Tests de `sanitizeSourcePlaylist`: válido, campos basura, URL ajena descartada, 1001 pistas → null.
  - [ ] Tests de `splitLongPlaylist`: 1000 → 1 parte con el nombre intacto, 2500 → 3 partes «Nombre · 1..3».
  - [ ] `typecheck` de shared, web y hub en verde; el test de paridad i18n en verde.
- Verificación: `timeout 300 npx vitest run test/spotifyText.test.ts --root packages/shared && timeout 600 npm run typecheck && timeout 300 npx vitest run --root apps/web test/i18n` (si el test de paridad tiene otro nombre, búscalo con `grep -l "parity\|paridad" apps/web/test`)

### T2 · Leer el enlace de Spotify · Grupo B · Estado: HECHA

- Archivos (exclusivos): `packages/shared/src/spotify/link.ts`, `packages/shared/test/spotifyLink.test.ts`, `packages/shared/test/fixtures/spotify-embed-*.html`
- Leer como contexto: `packages/shared/src/spotify/types.ts`, `packages/shared/src/youtube.ts` (estilo de parseo defensivo)
- Qué hacer: implementar `link.ts` según Contratos.
  - `parseSpotifyLink` acepta:
    - `https://open.spotify.com/playlist/ID?si=…`;
    - `/intl-es/playlist/ID`;
    - `open.spotify.com/embed/playlist/ID`;
    - `spotify:playlist:ID`;
    - `https://spotify.link/CODE` y `spotify.app.link/CODE`;
    - texto alrededor (lo que manda «Compartir» de Spotify).
  - Álbum, canción, artista, podcast y usuario → `unsupported`.
  - `parseSpotifyEmbed` no lanza nunca y limita a 1000 pistas.
- TDD: sí
- Criterios de aceptación:
  - [ ] Tests con fixtures HTML: playlist normal (3 pistas, varios artistas), exactamente 100 (`maybeTruncated: true`), vacía, privada/no encontrada, formato cambiado (sin `__NEXT_DATA__`), JSON roto.
  - [ ] Tests de enlaces: todas las variantes de arriba, `http:` y mayúsculas en el host, id de longitud incorrecta → null, dominio parecido (`open.spotify.com.evil.com`) → null.
  - [ ] `findSpotifyPlaylistId` encuentra el id dentro de HTML con un `open.spotify.com/playlist/ID`.
- Verificación: `timeout 300 npx vitest run test/spotifyLink.test.ts --root packages/shared`

### T3 · Leer Exportify (CSV y zip) · Grupo B · Estado: HECHA

- Archivos (exclusivos): `packages/shared/src/spotify/csv.ts`, `packages/shared/src/spotify/zip.ts`, `packages/shared/test/spotifyCsv.test.ts`, `packages/shared/test/spotifyZip.test.ts`
- Leer como contexto: `packages/shared/src/spotify/types.ts`
- Qué hacer:
  - Implementar `csv.ts` y `zip.ts` según Contratos.
  - Lector zip sin dependencias:
    - buscar End of Central Directory en los últimos 64 KB + 22 B;
    - recorrer el directorio central y leer cada cabecera local;
    - método 0 → copia, método 8 → `new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()`;
    - cualquier otro método, cifrado (bit 0) o zip64 → `ZipError('unsupported')`.
  - Comprobar tamaños declarados y reales contra los límites antes y después de descomprimir. Si se supera, cortar el stream y dar `too_big`.
  - Rechazar nombres con `..` o rutas absolutas (se ignoran).
- TDD: sí
- Criterios de aceptación:
  - [ ] CSV: comillas con comas, `""` escapadas, saltos de línea dentro de un campo, CRLF, BOM, columnas en otro orden, cabecera ajena → `not_exportify`, sin filas → `empty`, más de 10 000 filas → `too_many_rows`.
  - [ ] CSV: «Me gusta» con nombre de archivo `Liked_Songs.csv` → nombre «Liked Songs»; `spotifyId` sacado de `Track URI`.
  - [ ] Zip: los fixtures se generan en el propio test con `CompressionStream('deflate-raw')` y un escritor zip mínimo de test. Casos: stored y deflate con 2 CSV, `__MACOSX/` ignorado, método no soportado, entrada que supera el límite (con límites bajados por parámetro), bytes que no son zip → `not_zip`.
- Verificación: `timeout 300 npx vitest run test/spotifyCsv.test.ts test/spotifyZip.test.ts --root packages/shared`

### T4 · Emparejar con YouTube · Grupo B · Estado: HECHA

- Archivos (exclusivos): `packages/shared/src/spotify/match.ts`, `packages/shared/test/spotifyMatch.test.ts`
- Leer como contexto: `packages/shared/src/spotify/types.ts`, `packages/shared/src/spotify/text.ts`, `packages/shared/src/youtube.ts` (`SearchResult`, `cleanTitle`, `cleanArtist`)
- Qué hacer:
  - Implementar `match.ts` según Contratos.
  - Puntuación: similitud de título limpio (tokens normalizados, quitando «Remastered», «feat.» y paréntesis de versión) + artista (cualquier artista de Spotify en autor o título; `cleanArtist` quita « - Topic» y VEVO) + duración (±3 s plena, cae hasta 0 a ±30 s; sin duración = neutra).
  - Penalización fuerte por `live`, `remix`, `cover`, `karaoke`, `sped up`, `slowed`, `nightcore`, `8d`, `instrumental`, `acoustic` y sus equivalentes es/eu («en directo», «zuzenean»), salvo si la palabra está en el título original.
  - `judgeResults`:
    - solo resultados `kind === 'video'`;
    - `sure` si el mejor ≥ `sure` y le saca ≥ `sureGap` al segundo;
    - `doubtful` (top 3 ≥ `doubtful`) si hay alguno ≥ `doubtful`;
    - si no, `missing`.
  - `thumbnail` y `durationSec` se copian del resultado.
- TDD: sí
- Criterios de aceptación:
  - [ ] Al menos 12 casos reales escritos a mano:
    - versión oficial frente a live/remix/cover → la oficial es `sure`;
    - el título original es un remix → el remix no se penaliza;
    - acentos («Canción» / «Cancion»);
    - euskera (p. ej. «Berri Txarrak – Oihu»);
    - «feat.» en uno de los lados;
    - duración muy distinta → no es `sure`;
    - dos candidatas casi iguales → `doubtful`;
    - sin resultados → `missing`;
    - resultados de tipo playlist ignorados.
  - [ ] `searchQueryFor` quita «- Remastered 2011» y «(feat. X)».
- Verificación: `timeout 300 npx vitest run test/spotifyMatch.test.ts --root packages/shared`

### T5 · Reutilizar lo que ya hay · Grupo B · Estado: HECHA

- Archivos (exclusivos): `packages/shared/src/spotify/library.ts`, `packages/shared/test/spotifyLibrary.test.ts`
- Leer como contexto: `packages/shared/src/spotify/types.ts`, `packages/shared/src/spotify/text.ts`, `packages/shared/src/youtube.ts` (`cleanTitle`, `cleanArtist`)
- Qué hacer:
  - Implementar `library.ts` según Contratos. El índice es un `Map` por título normalizado (limpio con `cleanTitle`) → pistas.
  - Coincide si algún artista de Spotify normalizado está contenido en el artista de la pista (o al revés) y la duración difiere ≤ 5 s (si alguna es 0, basta título + artista).
  - Se ignoran las pistas `kind: 'podcast'`.
  - Si hay varias, gana la de duración más cercana.
- TDD: sí
- Criterios de aceptación:
  - [ ] Tests: coincidencia exacta, con acentos distintos, artista «X - Topic», duración fuera de margen → null, podcast ignorado, empate resuelto por duración, índice vacío.
- Verificación: `timeout 300 npx vitest run test/spotifyLibrary.test.ts --root packages/shared`

### T6 · Envío de Spotify en el Hub (parcels) · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/hub/src/routes/parcels.ts`, `apps/hub/migrations/0008_parcel_spotify.sql`, `apps/hub/test/parcels.test.ts`, `apps/hub/test/fakeDb.ts`
- Leer como contexto: `packages/shared/src/hub.ts`, `packages/shared/src/spotify/types.ts`, `packages/shared/src/spotify/text.ts`, `apps/hub/src/cleanup.ts`
- Qué hacer: según la tabla y la migración de Contratos.
  - `POST /` distingue por `kind === 'spotify'`. Valida cada playlist con `sanitizeSourcePlaylist` (cualquier null → 400), hasta `parcelMaxPlaylists` y `parcelMaxTracks` (413 `too_many_songs`). Guarda `songs_json = '[]'` y `source_json`; `count` = total de pistas.
  - El estado devuelve `count` correcto para ambos tipos y `outdatedClaim: true` si `outdated_claim_at` no es null.
  - Claim:
    - `DELETE … WHERE code = ? AND (source_json IS NULL OR ? = 1) RETURNING …`;
    - si no borra nada, `SELECT`: si existe con `source_json`, actualizar `outdated_claim_at` y responder 426 `app_outdated`; si no existe, 404;
    - si caducó, 410 como hoy;
    - respuesta Spotify: `{ songs: [], name: '', unavailable: 0, spotify }`.
  - Adaptar `FakeD1` a las consultas nuevas. Comprobar que `cleanup` sigue borrando caducados.
- TDD: sí
- Criterios de aceptación:
  - [ ] Los tests existentes de parcels siguen en verde sin cambiarlos (compatibilidad de envíos normales).
  - [ ] Envío Spotify sin `accept` → 426 y el envío sigue ahí; el estado dice `outdatedClaim: true`; con `accept=spotify` → 200 con `spotify` y el envío ya no existe.
  - [ ] Envío normal con `accept=spotify` → igual que antes.
  - [ ] Playlist inválida → 400; 21 playlists → 413.
  - [ ] Hay un test que aplica la migración `0008` sobre las anteriores con `sqliteD1.ts` (si existe ese patrón en otros tests; si no, revisión manual del SQL).
- Verificación: `timeout 300 npx vitest run test/parcels.test.ts --root apps/hub && timeout 300 npm run typecheck -w apps/hub`

### T7 · Puentes nativos y fakes · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/native/spotify.ts`, `apps/web/test/fake-native/spotify.ts`, `apps/web/vite.config.ts`, `apps/web/src/native/downloader.ts`, `apps/web/test/fake-native/downloader.ts`, `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/DownloaderPlugin.java`
- Leer como contexto: `apps/web/src/native/shareTarget.ts` (uso de `CapacitorHttp`), Contratos «Web: puentes nativos»
- Qué hacer:
  - `native/spotify.ts`:
    - `fetchSpotifyEmbedHtml` con `CapacitorHttp.get` (`responseType: 'text'`, User-Agent de navegador móvil y `Accept-Language` del idioma); devuelve `{ status, html }`.
    - `resolveSpotifyShortLink` hace GET a `shortLinkUrl(code)` y devuelve `res.url + '\n' + body` (recortado a 512 KB).
  - Java: `@PluginMethod audioUrl` en el executor `lookups`. Usa `YoutubeDLRequest("https://www.youtube.com/watch?v=" + id)` con `-f bestaudio`, `-g` y `--no-warnings`; valida el id con `^[A-Za-z0-9_-]{11}$` y devuelve `{ url }` (primera línea). Si falla: `reject(..., "audio_url_failed")`.
  - Añadir `audioUrl` a la interfaz TS y al fake del Downloader; el fake devuelve un audio corto (busca uno en `apps/web/public/test-media/` o `apps/web/test/`; si no hay, genera un WAV en silencio con un data URL).
  - `fake-native/spotify.ts` devuelve un embed con la forma de Contratos:
    - id `37i9dQZF1DXcBWIGoYBM5M` → «Test Spotify», 3 pistas: «Sure Song» (Band, 200000), «Doubt Song» (Band, 180000) y «Nothing Song» (Nobody, 150000);
    - id `0000000000000000000000` → `{ status: 404, html: '' }`.
  - El `searchOnPhone` falso:
    - consulta que contiene «Sure Song» → un vídeo «Sure Song» de «Band», 200 s;
    - «Doubt Song» → tres vídeos parecidos («Doubt Song (Live)», «Doubt Song cover», «Doubt Songs»);
    - «Nothing Song» → vacío;
    - cualquier otra consulta, igual que hoy.
  - Alias del fake en `vite.config.ts` (`/^.*\/native\/spotify$/`).
- TDD: no
- Criterios de aceptación:
  - [ ] `typecheck` de web en verde y `npm run build -w @aske/web -- --mode fakenative` termina; después se reconstruye el dist normal (`npm run build -w @aske/web`).
  - [ ] Los tests existentes que usan el fake del Downloader siguen en verde.
  - [ ] El Java compila; se comprueba en T21 con el APK. Anotar en el informe que no se ha compilado si no hay ANDROID_HOME.
- Verificación: `timeout 300 npm run typecheck -w @aske/web && timeout 600 npm run build -w @aske/web -- --mode fakenative && timeout 600 npm run build -w @aske/web`

### T8 · Orígenes («Traer las nuevas») y `enqueue` con `playlistId` · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/spotify/origins.ts`, `apps/web/test/spotifyOrigins.test.ts`, `apps/web/src/stores/downloads.ts`, `apps/web/src/downloads/jobsStore.ts`, `apps/web/test/downloadsStore.test.ts`
- Leer como contexto: `apps/web/src/offline/db.ts` (`kvGet`/`kvSet`), `apps/web/src/downloads/imports.ts`, `packages/shared/src/spotify/types.ts`, `packages/shared/src/spotify/text.ts`
- Qué hacer:
  - Añadir `playlistId?: string` a las opciones de `enqueue`: si viene y la playlist existe, se usa sin `resolvePlaylist`; si no existe, se cae a `playlistName` como hoy. `rememberImport`/`syncImport` funcionan igual.
  - Crear `origins.ts` según Contratos, sobre `kvGet/kvSet('spotify-origins-v1')`. `onlyNewTracks` filtra por `sourceTrackKey` y conserva el nombre y la URL.
- TDD: sí
- Criterios de aceptación:
  - [ ] Test en `downloadsStore.test.ts`: `enqueue(items, { playlistId })` no crea playlist y mete las canciones en esa.
  - [ ] Test en `downloadsStore.test.ts`: con `playlistId` inexistente y `playlistName`, crea la playlist como hoy.
  - [ ] Tests de `origins`: guardar y leer (con `fake-indexeddb` si ya lo usan otros tests; si no, mock de `kvGet/kvSet`), fusión de `handledKeys` sin duplicados, `forgetOrigin`, `onlyNewTracks` y `handledKeysOf` (missing y sin responder no cuentan; saltadas sí).
- Verificación: `timeout 300 npx vitest run test/spotifyOrigins.test.ts test/downloadsStore.test.ts --root apps/web`

### T12 · Ayuda · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/help/articles/spotify.ts`, `apps/web/src/help/articles.ts`
- Leer como contexto: `apps/web/src/help/articles/music.ts` (estilo y marcado), `apps/web/src/help/articles/types.ts`
- Qué hacer: 4 artículos en sección `music` con los ids de Contratos, en eu, es y en:
  - `spotify-import`: qué hace, en el móvil o desde el ordenador, cuánto tarda, se puede salir de la app.
  - `spotify-public-playlist`: hacerla pública en el móvil y en el ordenador, y por qué hace falta.
  - `spotify-exportify`: qué es el «archivo de tus playlists», cómo sacarlo con Exportify (incluidos los «Me gusta» y «exportar todo» en zip) y cómo pasarlo al móvil.
  - `spotify-missing`: por qué faltan canciones y cómo buscarlas a mano.

  Enlaces cruzados con `[[id|texto]]`. Errores explicados en lenguaje sencillo: privada, sin red, Spotify ha cambiado y app del móvil antigua. Exportarlo como `spotifyArticles` y registrarlo en `articles.ts` tras `musicArticles`.

- TDD: no
- Criterios de aceptación:
  - [ ] Los tests de ayuda (enlaces internos e idiomas) en verde.
  - [ ] Sin jerga: no aparece «CSV» salvo una vez entre paréntesis en `spotify-exportify`.
- Verificación: `timeout 300 npx vitest run --root apps/web test/help` (si el archivo de test se llama distinto, búscalo con `grep -l "ARTICLES" apps/web/test`)

### T9 · Ruta del Hub para leer Spotify · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/hub/src/routes/spotify.ts`, `apps/hub/src/lib/spotify.ts`, `apps/hub/src/index.ts`, `apps/hub/test/spotify.test.ts`, `docs/hub.md`, `docs/PRIVACY.md`
- Leer como contexto: `apps/hub/src/routes/playlists.ts`, `apps/hub/src/lib/playlist.ts`, `apps/hub/src/lib/rateLimit.ts`, `packages/shared/src/spotify/link.ts`
- Qué hacer: las dos rutas `GET` de la tabla de Contratos, montadas en `/hub/v1/spotify`.
  - Validar el id o el código **antes** del límite de peticiones. Cubo `spotify`: 30 cada 10 min.
  - `fetch` con `AbortSignal.timeout(8000)`, cabeceras de navegador y lectura del cuerpo en streaming cortando a 2 MB (playlist) o 512 KB (corto).
  - Solo se piden `spotifyEmbedUrl(id)` y `shortLinkUrl(code)`; nunca una URL que llegue del cliente.
  - Errores: 404 o `not_found` → 404 `spotify_not_found`; `changed`, red, timeout o tamaño → 502 `spotify_unavailable` con el detalle en `console.error`.
  - Corto: buscar el id con `findSpotifyPlaylistId` en `res.url` + cuerpo; si no hay → 404.
  - Documentar las rutas en `docs/hub.md`. En `PRIVACY.md`, una frase: el Hub pide la playlist pública a Spotify en nombre de la web y no guarda nada.
- TDD: sí
- Criterios de aceptación:
  - [ ] Tests con `fetch` simulado: ok, `maybeTruncated`, privada → 404, formato cambiado → 502, timeout → 502, cuerpo > 2 MB → 502, id inválido → 400 sin llamar a `fetch`, límite → 429, corto ok y corto sin playlist → 404.
  - [ ] `typecheck` del hub en verde.
- Verificación: `timeout 300 npx vitest run test/spotify.test.ts --root apps/hub && timeout 300 npm run typecheck -w apps/hub`

### T10 · Lectura y búsqueda en la web · Grupo C · Estado: HECHA

- Nota de T3: `readZip` devuelve `[]` si el zip no tiene ningún CSV válido; hay que tratarlo como error con salida.
- Archivos (exclusivos): `apps/web/src/spotify/source.ts`, `apps/web/src/spotify/runner.ts`, `apps/web/src/hub/client.ts`, `apps/web/test/spotifySource.test.ts`, `apps/web/test/spotifyRunner.test.ts`, `apps/web/test/hubClient.test.ts`
- Leer como contexto: `apps/web/src/downloads/playlistSource.ts` (patrón móvil/Hub), `apps/web/src/native/spotify.ts`, `apps/web/src/native/downloader.ts` (`searchOnPhone`), los módulos `@aske/shared/spotify/*`
- Qué hacer: según Contratos «Web: lectura y búsqueda».
  - `readSpotifyLink`:
    - parsea con `parseSpotifyLink` (`null` → `invalid_link`; `unsupported` → `not_playlist` con `what`);
    - resuelve los cortos (móvil: `resolveSpotifyShortLink` + `findSpotifyPlaylistId`; web: `resolveShortLinkViaHub`);
    - lee: móvil con `fetchSpotifyEmbedHtml` + `parseSpotifyEmbed`; web con `fetchSpotifyPlaylistViaHub`;
    - pone `sourceUrl = spotifyPlaylistUrl(id)`, parte con `splitLongPlaylist` y da `empty` si no hay pistas.
  - Traducción de `HubError` a `ReadError`:

    | HubError                                                | ReadError            |
    | ------------------------------------------------------- | -------------------- |
    | `spotify_not_found`                                     | `private_or_missing` |
    | `spotify_unavailable`                                   | `changed`            |
    | `rate_limited`                                          | `rate_limited`       |
    | `network`                                               | `network`            |
    | 404 genérico (`not_found` con «Unknown endpoint») o 400 | `hub_outdated`       |

  - `readSpotifyFiles`: por cada archivo, si es `.zip` (o empieza por `PK\x03\x04`) usa `readZip`; si es `.csv`, `decodeUtf8` + `parseExportifyCsv`. Comprueba `fileMaxBytes` antes de leer. Aplica `splitLongPlaylist`.
  - `runMatching` con un pool de `concurrency` (por defecto `SPOTIFY_LIMITS.searchConcurrency`):
    1. primero `findLibraryMatch` (sin buscar);
    2. si no hay, `searchQueryFor` → `search` → `judgeResults`, convirtiendo el veredicto en `TrackOutcome`;
    3. respeta `signal` (no empieza nuevas búsquedas y resuelve sin lanzar).
  - En `hub/client.ts` añadir las 3 funciones nuevas y `?accept=spotify` en `claimParcel`.
- TDD: sí
- Criterios de aceptación:
  - [ ] `readSpotifyLink`: móvil y web (mock de `isNative`), corto, privado, cambiado, Hub antiguo, álbum → `not_playlist`, 2500 pistas → 3 playlists.
  - [ ] `readSpotifyFiles`: CSV válido, zip con 2 CSV, archivo ajeno → error con su nombre sin parar a los demás, demasiado grande.
  - [ ] `runMatching`: nunca más de 3 búsquedas a la vez (contador en el mock), reutiliza la biblioteca sin buscar, reintenta una vez, `failed` tras dos errores, salta los índices ya hechos, `abort` para.
  - [ ] `hubClient.test.ts` cubre las rutas nuevas y el `accept=spotify`.
- Verificación: `timeout 300 npx vitest run test/spotifySource.test.ts test/spotifyRunner.test.ts test/hubClient.test.ts --root apps/web`

### T11 · Store del importador · Grupo D · Estado: HECHA

- Nota de T8: `saveOrigin`/`forgetOrigin` rechazan si falla IndexedDB; hay que manejar ese error.
- Nota de T4: dos subidas oficiales equivalentes quedan `doubtful` por `sureGap`; vigilar que no inflen la revisión.
- Archivos (exclusivos): `apps/web/src/stores/spotifyImport.ts`, `apps/web/src/spotify/jobs.ts`, `apps/web/src/spotify/finish.ts`, `apps/web/test/spotifyImportStore.test.ts`, `apps/web/test/spotifyJobs.test.ts`
- Leer como contexto: Contratos «Web: store del importador», `apps/web/src/spotify/{runner,origins,source}.ts`, `apps/web/src/downloads/imports.ts` (`resolvePlaylist`), `apps/web/src/stores/downloads.ts`, `apps/web/src/offline/db.ts`, `apps/web/src/stores/parcel.ts` (estilo)
- Qué hacer: implementar store, `jobs.ts` (puro) y `finish.ts` (pasos de guardado de Contratos).
  - Ids con `crypto.randomUUID()`.
  - Persistencia: `kvSet('spotify-import-v1', { jobs })` en cada cambio de estado y como mucho cada 2 s durante la búsqueda. `resume()` la lee una sola vez y sigue:
    - `searching` y `waiting` vuelven a la cola;
    - `saving` repite `finish` (es idempotente: reutiliza `playlistId` guardado y `enqueue` no duplica);
    - `review` se queda esperando.
  - `add` con `refreshOf`: `onlyNewTracks`; si no queda nada, no crea trabajo (`refreshPlaylist` devuelve `nothing_new`).
  - `refreshPlaylist`:
    - origen con `sourceUrl` → `readSpotifyLink(sourceUrl)` y `add(..., { refreshOf })` → `started`;
    - sin `sourceUrl` → `setRefreshTarget(id)` y `needs_file`;
    - sin origen → `unknown`.
  - Si la playlist del origen se borró, `forgetOrigin` y se crea una nueva al guardar.
  - Solo en móvil (`isNative`); en la web `add` no hace nada (la web envía con T16).
  - Funciones < 50 líneas; el store < 400 líneas.
- TDD: sí
- Criterios de aceptación:
  - [ ] Tests (mocks de runner, downloads, library, kv):
    - cola de 2 playlists en orden;
    - sin dudosas pasa sola a `done`;
    - con dudosas espera en `review`;
    - `choose` + `confirmReview` encola las elegidas y no las saltadas;
    - archivos propios vía `addToPlaylist`;
    - tope 1000 con `overflow`;
    - `cancel` aborta.
  - [ ] Tests de reanudación: estado guardado a mitad (`searching` con 40 de 80) → `resume()` solo busca las 40 restantes; `saving` repetido no duplica playlist.
  - [ ] Tests de «Traer las nuevas»: con URL → solo las nuevas; sin URL → `needs_file`; sin nada nuevo → `nothing_new`; `originIds` se actualiza.
  - [ ] Tests puros de `jobs.ts`.
- Verificación: `timeout 300 npx vitest run test/spotifyImportStore.test.ts test/spotifyJobs.test.ts --root apps/web`

### T13 · Tutorial ilustrado · Grupo E · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/spotify/guide/SpotifyGuide.tsx`, `apps/web/src/components/spotify/guide/illustrations.tsx`, `apps/web/src/spotifyGuide.css`, `apps/web/src/i18n/spotifyGuide.ts`
- Leer como contexto: `apps/web/src/views/WelcomeView.tsx` (diapositivas y puntos), `apps/web/src/components/art/GeneratedArt.tsx` (paleta ámbar), Requisito principal
- Qué hacer: `export function SpotifyGuide({ topic, onDone, onBack }: { topic: GuideTopic; onDone(): void; onBack(): void })` y `export type GuideTopic` (Contratos).
  - Cada tema son 3-5 diapositivas con una ilustración SVG en línea en ámbar que imita de forma esquemática la pantalla de Spotify (sin logos ni marcas), una frase corta y «Paso n de m». Botones «Atrás», «Siguiente» y «Saltar» («Ya lo sé»).
  - Temas:
    - `copyLink`: ⋯ → Compartir → Copiar enlace, en el móvil;
    - `makePublic`: ⋯ → Hacer pública / Añadir al perfil;
    - `exportify`: abrir Exportify, iniciar sesión, «Export» o «Export All», dónde queda el archivo;
    - `liked`: «Me gusta» con Exportify.
  - Constante `EXPORTIFY_URL = 'https://exportify.app/'` con enlace externo (`target="_blank" rel="noreferrer"`).
  - Textos en `spGuide.*` en es, en y eu.
- TDD: no
- Criterios de aceptación:
  - [ ] Las 4 guías se pueden recorrer adelante y atrás, saltar, y cada diapositiva tiene ilustración.
  - [ ] Sin jerga; textos en 3 idiomas; paridad i18n en verde; `typecheck` en verde.
  - [ ] Archivos < 800 líneas (partir las ilustraciones en varios ficheros si hace falta, todos dentro de `components/spotify/guide/`).
- Verificación: `timeout 300 npm run typecheck -w @aske/web && timeout 300 npx vitest run --root apps/web test/i18n`

### T14 · Pasos de entrada (elegir, enlace, archivo, comprobar) · Grupo E · Estado: HECHA

- Nota de T10: el texto de `private_or_missing` debe valer también para un enlace corto roto.
- Archivos (exclusivos): `apps/web/src/components/spotify/steps/StartStep.tsx`, `apps/web/src/components/spotify/steps/LinkStep.tsx`, `apps/web/src/components/spotify/steps/FileStep.tsx`, `apps/web/src/components/spotify/steps/CheckStep.tsx`, `apps/web/src/spotify/readErrors.ts`, `apps/web/test/spotifyReadErrors.test.ts`, `apps/web/src/spotifySteps.css`, `apps/web/src/i18n/spotifyStart.ts`
- Leer como contexto: `apps/web/src/spotify/source.ts`, `apps/web/src/components/art/GeneratedArt.tsx`, `apps/web/src/components/HelpSheet.tsx` (`HelpButton`), Requisito principal
- Qué hacer (props mínimas; la vista T17 las encadena):
  - `StartStep({ onLink, onFile, onGuide })`: «¿Cómo quieres traerla?». Camino por defecto «Tengo el enlace de la playlist» y, más pequeño, «Quiero mis Me gusta o una playlist de más de 100 canciones» → archivo. Enlace «¿Cómo copio el enlace?» → `onGuide('copyLink')`.
  - `LinkStep({ initialText, onRead(items: ReadPlaylist[]), onFile, onGuide, onBack })`: un campo donde pegar uno o varios enlaces (uno por línea), botón «Pegar» (portapapeles si se puede) y lectura con progreso. Cada error se muestra con `readErrors.ts`.
  - `readErrors.ts` (puro): `errorAction(e: ReadError): { text: MessageKey; action: 'guideMakePublic' | 'file' | 'retry' | 'updateApp' | 'guideCopyLink' | null; actionLabel: MessageKey | null }`. Asignaciones:
    - `private_or_missing` → guía `makePublic`;
    - `changed` → archivo;
    - `network` y `rate_limited` → reintentar;
    - `hub_outdated` → reintentar más tarde;
    - `invalid_link` y `not_playlist` → guía `copyLink`.
    - Si `maybeTruncated`, aviso «Tiene 100 canciones justas: puede que falten» con botón «Usar el archivo».
  - `FileStep({ onRead, onGuide, onBack })`: botón grande «Elegir el archivo» (`<input type="file" accept=".csv,.zip,text/csv,application/zip" multiple>`) y enlace a la guía `exportify`/`liked`. Errores por archivo con su nombre. Explica cómo pasar el archivo del ordenador al móvil (o usar la web).
  - `CheckStep({ items, onRemove(i), onConfirm, onBack, confirmLabel })`: lista de playlists leídas con dibujo ámbar (`GeneratedArt`), nombre y nº de canciones; partes («· 1») explicadas («Spotify la tenía con más de 1000 canciones; aquí cabe en 3 playlists»); confirmar.
- TDD: no (sí en `readErrors.ts`)
- Criterios de aceptación:
  - [ ] Test de `readErrors.ts`: todos los `ReadError` tienen texto y acción.
  - [ ] Cada pantalla tiene una sola decisión, botón atrás y textos sin jerga en 3 idiomas.
  - [ ] Ningún nombre de playlist sin imagen al lado.
  - [ ] `typecheck` y paridad en verde; archivos < 800 líneas y funciones < 50.
- Verificación: `timeout 300 npx vitest run test/spotifyReadErrors.test.ts --root apps/web && timeout 300 npm run typecheck -w @aske/web`

### T15 · Progreso, revisión de dudosas y final · Grupo E · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/spotify/run/ProgressStep.tsx`, `apps/web/src/components/spotify/run/ReviewStep.tsx`, `apps/web/src/components/spotify/run/CandidateRow.tsx`, `apps/web/src/components/spotify/run/usePreview.ts`, `apps/web/src/components/spotify/run/ResultStep.tsx`, `apps/web/src/spotifyRun.css`, `apps/web/src/i18n/spotifyRun.ts`
- Leer como contexto: `apps/web/src/stores/spotifyImport.ts`, `apps/web/src/spotify/jobs.ts`, `apps/web/src/components/SongThumb.tsx`, `apps/web/src/components/art/GeneratedArt.tsx`, `apps/web/src/native/downloader.ts` (`audioUrl`), Requisito principal
- Qué hacer:
  - `ProgressStep({ job })`:
    - «Buscando 23 de 80» con barra, nombre de la playlist y cola («Después: 2 playlists más»);
    - frase clara: «Puedes usar el resto de la app. Si cierras la app, seguirá por donde iba al abrirla»;
    - botón «Cancelar» con confirmación.
  - `ReviewStep({ job, onDone })`:
    - explicación arriba: «No estamos seguros de estas N canciones. Escucha y elige la buena; si no lo sabes, sáltala»;
    - una canción por pantalla («Duda 3 de 12») con la original (título, artistas, duración, dibujo ámbar) y hasta 3 `CandidateRow`;
    - botones «Esta», «No lo sé, sáltala» y «Atrás»;
    - al terminar, `confirmReview`.
  - `CandidateRow`: miniatura (`SongThumb` con `videoId`), título, canal, duración y botón ▶/⏸ con `usePreview`.
  - `usePreview()`:
    - un solo `<audio>` compartido; al reproducir uno se para el anterior;
    - estado cargando ~2-5 s;
    - si falla `audioUrl`, toast sencillo y enlace «Ver en YouTube»;
    - se para al desmontar.
  - `ResultStep({ job, onListen, onAnother })`:
    - «Hemos traído X canciones (Y ya las tenías). Z se están descargando: puedes cerrar la app»;
    - «N no se han encontrado» con lista (dibujo ámbar + título/artista) y botón «Buscar a mano» por canción → `navigate('/download?q=' + encodeURIComponent(searchQueryFor(track)))`;
    - aviso de `overflow`;
    - botón principal «Escuchar la playlist» → `/playlist/{playlistId}`;
    - enlace a ayuda `spotify-missing`.
- TDD: no
- Criterios de aceptación:
  - [ ] Se ve siempre cuánto queda; la revisión se entiende sin leer ayuda; se puede escuchar cada candidata.
  - [ ] Ninguna canción sin imagen al lado.
  - [ ] `typecheck` y paridad en verde; archivos < 800 líneas y funciones < 50.
- Verificación: `timeout 300 npm run typecheck -w @aske/web && timeout 300 npx vitest run --root apps/web test/i18n`

### T16 · Envío web → móvil · Grupo E · Estado: HECHA

- Nota de T10: `claimParcel` ya manda `?accept=spotify`; hay que tratar `ClaimedParcel.spotify` (llega con `songs = []`).
- Nota de T6: el Hub mantiene `parcelBodyMaxBytes` (1 MiB); un envío de Spotify con títulos largos puede dar 413 `too_many_songs` y la web debe explicarlo.
- Archivos (exclusivos): `apps/web/src/stores/parcel.ts`, `apps/web/test/parcelStore.test.ts`, `apps/web/src/components/send/ParcelSheet.tsx`, `apps/web/src/components/send/ReceiveSheet.tsx`, `apps/web/src/components/spotify/send/SendToPhoneStep.tsx`, `apps/web/src/i18n/spotifySend.ts`
- Leer como contexto: `apps/web/src/hub/client.ts`, `apps/web/src/stores/spotifyImport.ts`, `apps/web/src/components/send/ParcelPanel.tsx`, `apps/web/src/config.ts` (`RELEASES_URL`), Requisito principal
- Qué hacer:
  - `parcel.ts`:
    - `sendSpotify(playlists: SourcePlaylist[]): Promise<boolean>` → `createSpotifyParcel`; el envío actual guarda `kind: 'spotify'` en `ActiveParcel` (campo opcional nuevo);
    - `poll` copia `outdatedClaim` del estado al envío actual;
    - `receive` devuelve un nuevo `ReceiveOutcome` `'spotify'` cuando `claimed.spotify` existe, tras `useSpotifyImport.getState().add(claimed.spotify.map(p => ({ playlist: p, maybeTruncated: false })))`;
    - errores con `parcelErrorText`.
  - `ReceiveSheet`: con `'spotify'` cierra y `navigate('/spotify')`.
  - `ParcelSheet`: si el envío es de Spotify, texto propio («Abre Aske Stream en el móvil → Descargar → Recibir y escanea este código») y, con `outdatedClaim`, un aviso destacado «Tu móvil tiene una versión antigua de la app. Actualízala y vuelve a escanear el código» con botón a `RELEASES_URL`.
  - `SendToPhoneStep({ items, onBack })` (solo web): explica en pasos numerados:
    1. instalar la app desde `RELEASES_URL` si no la tienes (o actualizarla a la 0.12);
    2. abrirla y entrar en Descargar → Recibir;
    3. escanear el código.

    Botón «Crear el código» → `sendSpotify` y abre `ParcelSheet`. Si el Hub no está disponible (`hubAvailable()` false o `hub_outdated`) → mensaje con salida («Pasa el archivo al móvil» → guía).
- TDD: sí (store)
- Criterios de aceptación:
  - [ ] Tests de `parcel.ts`: `sendSpotify` crea el envío; `poll` refleja `outdatedClaim`; `receive` de un envío Spotify llama a `add` y devuelve `'spotify'`; `receive` normal sin cambios (los tests existentes siguen en verde).
  - [ ] Textos en 3 idiomas; paridad y `typecheck` en verde.
- Verificación: `timeout 300 npx vitest run test/parcelStore.test.ts --root apps/web && timeout 300 npm run typecheck -w @aske/web`

### T18 · Accesos: bienvenida, Descargar, Compartir y «Traer las nuevas» · Grupo E · Estado: HECHA

- Nota de T11: hay que llamar a `resume()` al arrancar la app en móvil (si no, no se reanuda ni se cargan los `originIds`). `refreshPlaylist` devuelve `needs_file` también con playlist privada o sin red.
- Archivos (exclusivos): `apps/web/src/views/WelcomeView.tsx`, `apps/web/src/views/DownloadView.tsx`, `apps/web/src/components/downloads/SearchPanel.tsx`, `apps/web/src/share/sharedLink.ts`, `apps/web/test/sharedLink.test.ts`, `apps/web/src/components/share/ShareInSheet.tsx`, `apps/web/src/components/PlaylistMenu.tsx`, `apps/web/src/i18n/spotifyAccess.ts`
- Leer como contexto: `apps/web/src/stores/spotifyImport.ts`, `packages/shared/src/spotify/link.ts`, `apps/web/src/components/ScreenTip.tsx`
- Qué hacer:
  - Bienvenida: en la última diapositiva, botón secundario «Vengo de Spotify» que hace `savePref('spotify-from-welcome', true)` y `onDone()`, con una línea «Te ayudamos a traer tus playlists».
  - Descargar: tarjeta visible arriba (móvil y web) «¿Vienes de Spotify? Trae tus playlists» → `/spotify`. Además, si la URL lleva `?q=`, pasar `initialQuery` a `SearchPanel`.
  - `SearchPanel`: prop opcional `initialQuery` que rellena y lanza la búsqueda una vez.
  - `sharedLink.ts`: nuevo tipo `{ kind: 'spotify'; text: string }` cuando `parseSpotifyLink` reconoce una playlist o un corto, y `{ kind: 'blocked'; reason: 'spotifyOther' }` para álbum, canción, etc. Se mira antes que YouTube.
  - `ShareInSheet`: para `spotify` muestra «Traer esta playlist de Spotify» → `setPendingLink(text)`, `clear()` y `navigate('/spotify')`. Para `spotifyOther`, un texto que explica que solo se pueden traer playlists.
  - `PlaylistMenu`: si `originIds` incluye la playlist, opción «Traer las nuevas» → `refreshPlaylist(id)` y toast según el resultado:
    - `started` → «Buscando canciones nuevas»;
    - `nothing_new` → «No hay canciones nuevas»;
    - `needs_file` → `navigate('/spotify?refresh=' + id)`;
    - `unknown` → texto sencillo.
- TDD: sí (`sharedLink`), no en el resto
- Criterios de aceptación:
  - [ ] Tests de `sharedLink`: texto compartido por Spotify (con título y enlace con `?si=`), corto, álbum → `blocked`; los casos de YouTube existentes siguen igual.
  - [ ] Los cuatro accesos llevan a `/spotify` o al resultado correcto; textos en 3 idiomas.
  - [ ] `typecheck` en verde.
- Verificación: `timeout 300 npx vitest run test/sharedLink.test.ts --root apps/web && timeout 300 npm run typecheck -w @aske/web`

### T17 · Vista del asistente y ruta · Grupo F · Estado: HECHA

- Nota de T15: props `ProgressStep({job})`, `ReviewStep({job,onDone,onBack?})`, `ResultStep({job,onListen(playlistId),onAnother})`. Mostrar `ProgressStep` en `saving` y `ResultStep` en `done` y `failed`. No llamar a `dismiss` sobre una parte hasta enseñar todas las hermanas, o se pierde el aviso de partición.
- Nota de T16: en la web basta renderizar `<SendToPhoneStep items={ReadPlaylist[]} onBack />`; `ReceiveSheet` ya navega a `/spotify`.
- Nota de T18: `spotify-from-welcome` debe comprobarse también al cerrar la bienvenida abierta desde Ayuda con la app ya configurada.
- Nota de T11: hay que llamar a `resume()` al arrancar la app en móvil (si no, no se reanuda ni se cargan los `originIds`). `refreshPlaylist` devuelve `needs_file` también con playlist privada o sin red.
- Nota de T14: `LinkStep` solo lee `initialText` al montarse; guardar el texto o mantenerlo montado al abrir una guía. `StartStep` pinta «Atrás» solo si recibe `onBack`.
- Archivos (exclusivos): `apps/web/src/views/SpotifyImportView.tsx`, `apps/web/src/components/spotify/Wizard.tsx`, `apps/web/src/App.tsx`, `apps/web/src/i18n/spotifyView.ts`
- Leer como contexto: todos los componentes de `components/spotify/**`, `stores/spotifyImport.ts`, `App.tsx`
- Qué hacer:
  - `Wizard`: cabecera con «Paso X de Y», título y botón atrás.
  - `SpotifyImportView` encadena:
    - **Móvil:** Inicio → Enlace o Archivo (con `SpotifyGuide` como subpaso) → Comprobar → `add()`. A partir de ahí manda `activeJob`: `searching` → Progreso; `review` → Revisión; `done` → Resultado. Pasos totales: 6.
    - **Web:** Inicio → Enlace o Archivo → Comprobar → Enviar al móvil. Pasos totales: 4.
  - Lee `pendingLink` (lo pasa a `LinkStep` y lo limpia) y `?refresh=` (`setRefreshTarget` → paso Archivo; `onRead` llama a `add(items, { refreshOf })`).
  - `App.tsx`:
    - ruta `/spotify`;
    - en móvil, `useSpotifyImport.getState().resume()` una vez al arrancar, tras `useDownloads.init`;
    - si existe la preferencia `spotify-from-welcome` y la configuración ya terminó, borrarla y `navigate('/spotify')` una vez.
- TDD: no
- Criterios de aceptación:
  - [ ] Recorrido completo en móvil y en web, siempre con atrás y «Paso X de Y».
  - [ ] Al volver a abrir la app con un trabajo a medias, la vista muestra el paso correcto.
  - [ ] `App.tsx` < 800 líneas; `typecheck` y paridad en verde.
- Verificación: `timeout 300 npm run typecheck -w @aske/web && timeout 600 npm run build -w @aske/web`

### T19 · Comprobación completa y test de navegador · Grupo G · Estado: HECHA

- Nota de T14: el tutorial enlaza `exportify.app` y la ayuda `exportify.net`; comprobar cuál es el bueno y unificar.
- Nota de T12: comprobar que los artículos de ayuda coinciden con la UI final (acceso desde Descargar, «Traer las nuevas», «Buscar a mano», mensajes de error citados).
- Nota de T9: añadir las dos rutas nuevas de Spotify a `docs/api/hub.md` (puede tocar ese archivo).
- Archivos (exclusivos): `apps/web/test/browser/v12_spotify.py`, `docs/ESTADO.md`, `docs/v2/architecture.md`
- Leer como contexto: `apps/web/test/browser/README.md`, `apps/web/test/browser/v5_fakenative.py`, `CLAUDE.md`
- Qué hacer:
  - Ejecutar `npm run check`; después `npm run test:e2e` con un dist recién construido (reiniciar wrangler tras cada build).
  - Escribir `v12_spotify.py` contra el build `fakenative`, con este recorrido:
    1. Descargar → tarjeta Spotify;
    2. pegar `https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=x`;
    3. Comprobar → Empezar;
    4. progreso;
    5. revisión de «Doubt Song» con ▶ y elección;
    6. resultado con «Nothing Song» en no encontradas y «Buscar a mano» → `/download?q=`;
    7. enlace privado `0000000000000000000000` → error con botón a la guía.

    Capturas en el scratchpad.

  - Reconstruir después el dist normal.
  - Actualizar `docs/ESTADO.md` y la tabla de fases de `docs/v2/architecture.md` (importación de Spotify: hecha en local, pendiente de publicar).
  - Si algo falla, no se arregla aquí: se informa al orquestador con el fallo exacto.
- TDD: no
- Criterios de aceptación:
  - [ ] `npm run check` en verde, `npm run test:e2e` en verde y `v12_spotify.py` pasa.
- Verificación: `timeout 1800 npm run check && timeout 900 npm run test:e2e`

### T20 · Revisión de código y seguridad · Grupo H · Estado: HECHA

- Nota de T9: revisar SSRF en `/short/:code`, que sigue redirecciones de `spotify.link`.
- Nota de T2: `maybeTruncated` cuenta pistas ya saneadas; con 100 y una inválida descartada no avisaría.
- Archivos (exclusivos): ninguno (solo lectura; los arreglos vuelven como tareas nuevas)
- Qué hacer:
  - Revisar todo el diff contra el Requisito principal, pantalla por pantalla, con las capturas de T19.
  - Seguridad de la entrada de terceros:
    - HTML: sin `dangerouslySetInnerHTML` y JSON con límites;
    - CSV: filas y tamaños;
    - zip: bomba de descompresión, rutas `..`, entradas y zip64;
    - Hub: sin SSRF (solo URLs construidas desde un id validado), límites, timeout y tamaño;
    - `sanitizeSourcePlaylist` en el Hub;
    - envíos: compatibilidad con apps y Hub antiguos.
  - Comprobar reglas: funciones < 50 líneas, archivos < 800, sin `console.log` de depuración, errores sin tragar, textos en 3 idiomas, nada de secretos.
- TDD: no
- Criterios de aceptación:
  - [ ] Informe con hallazgos por gravedad; aprobado solo sin hallazgos altos ni medios abiertos.
- Verificación: informe del revisor.

### T21 · APK de prueba · Grupo I · Estado: HECHA

- Archivos (exclusivos): ninguno
- Qué hacer:
  - `npm run android:apk` con la versión actual (0.11.2, sin tocarla), firmado con la clave normal para instalarlo encima de la app oficial.
  - Entregar la ruta del APK y una lista de comprobación para Andoni:
    - enlace propio público, privado y de 100+;
    - archivo de Exportify con «Me gusta» (zip);
    - Compartir desde Spotify;
    - escuchar candidatas;
    - cerrar la app a mitad y reabrir;
    - «Traer las nuevas».
  - Recordar que el envío desde la web **no** se puede probar hasta desplegar Hub y web (T22).
- TDD: no
- Criterios de aceptación:
  - [ ] APK generado y Java (`audioUrl`) compilado.
- Verificación: `npm run android:apk`

### T22 · Publicar 0.12.0 (solo con el visto bueno de Andoni) · Grupo J · Estado: EN CURSO (APK publicado; faltan Hub y web)

- Nota de T6: aplicar la migración 0008 en remoto ANTES de desplegar el Hub; INSERT y claim usan `source_json` también en envíos normales.
- Archivos (exclusivos): los 7 `package.json`, `package-lock.json`, `docs/releases/v0.12.0.md`, `docs/releases/v0.11.2.md` (se borra), `docs/ESTADO.md`
- Qué hacer:
  - Subir la versión con `node`. Escribir las notas, incluyendo lo de `docs/releases/v0.11.2.md`.
  - Orden de publicación, **solo cuando Andoni lo ordene y lo haga él o lo autorice expresamente**:
    1. `npm run hub:migrate:remote`;
    2. `npm run deploy:hub`;
    3. `npm run deploy`;
    4. push y después el tag `v0.12.0`.
  - Los agentes no hacen commits, push, deploy ni tags.
- TDD: no
- Verificación: `npm run check`; tras publicar, prueba real del envío web → móvil.

## Riesgos / dudas abiertas

1. **Playlists de más de 1000 canciones («Me gusta» grandes).** Opciones:
   - **Partirlas en varias playlists «Nombre · 1», «Nombre · 2»… (Recomendada):** se trae todo y se respeta el tope. Inconveniente: el usuario ve varias playlists.
   - Traer solo las 1000 primeras y avisar: más simple. Inconveniente: se pierden canciones sin que el usuario pueda hacer nada.
   - Preguntar en la pantalla de Comprobar: más control. Inconveniente: una decisión más para alguien no técnico.

   Por qué la recomiendo: no se pierde nada y no hay que decidir. El plan ya está escrito con esta opción.

2. **Escuchar candidatas:** se ha elegido `audioUrl` nativo con yt-dlp (2-5 s de espera por candidata), con «Ver en YouTube» como salida. Requiere tocar Java, y solo se puede comprobar en el APK (T21).
3. **Spotify puede cambiar el embed o limitar las peticiones** desde el móvil o desde la IP del Hub. Mitigación: módulo aislado, error con salida al archivo y límite por IP en el Hub.
4. **Muchas búsquedas seguidas a YouTube** (p. ej. 1000 canciones) pueden provocar respuestas vacías. `searchOnPhone` ya cae a yt-dlp. Si pasa mucho, bajar la concurrencia a 2 (`SPOTIFY_LIMITS.searchConcurrency`).
5. **Dirección de Exportify:** se asume `https://exportify.app/`; T13 debe confirmarla antes de fijarla.
6. **Envío a una app antigua:** el móvil antiguo solo verá su error genérico; el aviso para actualizar sale en la web junto al QR (`outdatedClaim`).
7. **Orden en la playlist de archivos propios reutilizados:** quedan después de las canciones de YouTube, por cómo funciona `syncImport`. Se acepta para no tocar la descarga.

## Fuera de esta versión

- Login con Spotify (su API lo limita a 5 usuarios).
- Sincronización automática.
- Álbumes y artistas seguidos.
- Descargar en iPhone.
