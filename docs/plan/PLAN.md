# PLAN: Cola «parecidas a esta» (fase 14)

Fecha: 2026-12-18 · Estado: COMPLETADO

## Objetivo

Un botón en la cola (solo Android), como el «mezcla inteligente» de Spotify, que intercala entre las
próximas canciones hasta 10 sugeridas: de la biblioteca (artista, álbum, playlists en común, lo que se
escucha seguido) y de los relacionados de YouTube. Las de YouTube se descargan solas cuando se acerca
su turno, se marcan con una chispa ámbar y se borran 15 minutos después de sonar si no se guardan.
Se publica junto con la fase 13 en una sola versión.

## Decisiones de arquitectura

- **Las sugeridas de YouTube NO entran en la biblioteca** — viven en su propio store
  (`stores/similar.ts`, persistido con `kvSet` en IndexedDB) y el player las encuentra con
  `findTrack(id)`. Así no aparecen en Canciones/Artistas/Búsqueda, ni en la caché de la biblioteca,
  ni en Drive/Cloudflare, y `watchRemovals` (libraryLinks) no las toca.
- **Id de una sugerida de YouTube: `sg-<videoId>`** — no choca con los ids locales (16 alfanuméricos)
  ni con los de Cloudflare/Drive; el audio se guarda con ese id en `storage/deviceFiles` (`audio`).
- **Antes de descargarse es una pista sin `locations`** — el player ya salta lo que no se puede
  reproducir (`canPlayNow` falso), así que si no llegó a tiempo se salta sola; al terminar la
  descarga pasa a `locations: { device: true }` y `resolveAudio` la lee como cualquier canción del móvil.
- **Descarga directa con el plugin `Downloader`, jobId `sg-<videoId>`** — fuera de la pantalla
  Descargas; `stores/downloads.ts` ignora (no aplica ni hace `ack`) los jobId con prefijo `sg-`.
  Sin Java nuevo.
- **Se intercalan solo en «Siguiente de …»** (el `context` tras `index`); la cola que añadió el
  usuario (`queue`) no se toca.
- **El aleatorio NO quita las sugeridas** (decisión de Andoni) — `original` nunca contiene sugeridas.
  Al activar/desactivar el aleatorio, al pulsar «Volver a mezclar» (`reshuffle`) o al reordenar, el
  player reordena solo las canciones propias como hoy y después vuelve a intercalar las sugeridas
  pendientes (las que aún no han sonado) con la misma regla: una cada 2 o 3, tope 10
  (`reapplySuggestions`). Con el aleatorio puesto, el botón usa como semillas el orden aleatorio que
  va a sonar. Al dar la vuelta a una ronda aleatoria (fin de lista con repetir), `suggested = []`.
- **Solo cambiar de lista quita las sugeridas** (`playTracks`, `playStation`): `suggested = []`, la
  limpieza borra sus archivos y, si había sugeridas pendientes, toast `similar.removed`
  («He quitado las sugeridas al cambiar de lista»).
- **Guardar una sugerida = descarga normal** (decisión de Andoni, `useDownloads.enqueue`) a la
  biblioteca del usuario (dispositivo, Drive o Cloudflare) con el código de siempre; la copia temporal
  se borra con su regla de 15 minutos. Vuelve a descargar unos MB, pero no duplica la lógica de guardar.
- **Corazón**: mientras suena una sugerida de YouTube, el corazón se cambia por «Guardar en mi
  música» (decisión de Andoni). Las sugeridas de la biblioteca mantienen su corazón normal.
- **Relacionados de YouTube con el cliente de YouTube Music** (`/youtubei/v1/next`, `WEB_REMIX`,
  `playlistId: RDAMVM<videoId>`): devuelve la «radio» de la canción en `playlistPanelVideoRenderer`.
  Semillas sin videoId: primero `searchOnPhone("<artista> <título>", 'songs')` y se usa el primer resultado.
- **Si YouTube falla del todo o no hay internet: no se añade nada** (ni de la biblioteca) y se avisa.
- **Limpieza sin alarmas**: al abrir la app y cada 60 s mientras está abierta.
- **Web/PWA**: el botón no se pinta (`isNative` falso); el resto del código no se ejecuta.

## Contratos (interfaces compartidas)

### packages/shared — `@aske/shared/youtubeRelated` (T1)

```ts
export interface RelatedVideo {
  id: string; // 11-char YouTube video id
  title: string;
  author: string; // artist / channel
  duration?: number; // seconds
  thumbnail: string;
}
/** POST https://music.youtube.com/youtubei/v1/next?prettyPrint=false (WEB_REMIX). */
export function buildRelatedRequest(videoId: string, lang?: string): InnerTubeRequest;
/** Without the seed itself, deduplicated, only valid 11-char ids. [] if nothing is understood. */
export function parseRelatedResponse(json: unknown, seedId?: string): RelatedVideo[];
```

### apps/web/src/similar/types.ts (T2)

```ts
import type { LocalTrack } from '../storage/types';
export const SUGGESTION_PREFIX = 'sg-';
export const isSuggestionId = (id: string | null | undefined): boolean => !!id?.startsWith('sg-');
export const suggestionIdFor = (videoId: string) => `sg-${videoId}`;
export interface SuggestionInfo {
  videoId: string;
  thumbnail: string;
  addedAt: number; // epoch ms
  playedAt: number | null; // first time it started playing
  keptAt: number | null; // user pressed "Save"
  failed?: boolean; // download failed: the player will skip it
}
/** A YouTube suggestion: LocalTrack shape (source 'youtube', sourceRef videoId, hasCover false,
 *  likedAt null, locations {} until downloaded, then { device: true }). */
export interface EphemeralTrack extends LocalTrack {
  suggestion: SuggestionInfo;
}
export interface PlayMark {
  trackId: string;
  startedAt: number;
}
```

### Lógica pura (T2)

```ts
// similar/pick.ts
export interface LibraryContext {
  tracks: readonly LocalTrack[]; // main library (no podcasts)
  playlists: readonly { trackIds: readonly string[] }[];
  plays: readonly PlayMark[]; // last 90 days, any order
}
export function pickFromLibrary(
  seeds: readonly LocalTrack[],
  ctx: LibraryContext,
  exclude: ReadonlySet<string>,
  limit: number,
): string[];
export function filterYoutube(
  candidates: readonly RelatedVideo[],
  library: readonly LocalTrack[],
  exclude: ReadonlySet<string> /* videoIds */,
  limit: number,
): RelatedVideo[];
// similar/mix.ts
export const MAX_SUGGESTIONS = 10;
export function suggestionCount(ownUpcoming: number): number;
export function stripSuggestions(
  upcoming: readonly string[],
  suggested: ReadonlySet<string>,
): string[];
export function mergePicks(
  library: readonly string[],
  youtube: readonly string[],
  total: number,
): string[];
export function interleave(
  own: readonly string[],
  picks: readonly string[],
  rng: () => number,
): string[];
/** After the player reorders its own tracks (shuffle on/off, reshuffle). `context` has no pending
 *  suggestions except possibly the current one at `index`. Returns the new context and the new
 *  `suggested`: played ones (before index) are dropped from `suggested`, pending ones keep their
 *  relative order and are interleaved after `index` with `interleave` (max 10). */
export function reapplySuggestions(
  context: readonly string[],
  index: number,
  pending: readonly string[],
  rng: () => number,
): { context: string[]; suggested: string[] };
/** Pending = ids of `suggested` that are in `context` after `index` (in context order). */
export function pendingSuggestions(
  context: readonly string[],
  index: number,
  suggested: readonly string[],
): string[];
/** Own anchor for reordering: `context[index]` if it is not a suggestion, otherwise the nearest
 *  previous id that is not a suggestion; null if none. */
export function ownAnchor(
  context: readonly string[],
  index: number,
  suggested: ReadonlySet<string>,
): string | null;
export function idsToPrefetch(
  nextIds: readonly string[],
  needsDownload: (id: string) => boolean,
  ahead?: number /* default 3 */,
): string[];
// similar/expiry.ts
export const SUGGESTION_TTL_MS = 15 * 60 * 1000;
export function expiredSuggestions(
  records: readonly { id: string; addedAt: number; playedAt: number | null }[],
  now: number,
  inUse: ReadonlySet<string>,
  currentId: string | null,
): string[];
```

### Puente nativo (T4)

```ts
// native/downloader.ts (and the same export in test/fake-native/downloader.ts)
export async function relatedOnPhone(videoId: string, lang: string): Promise<RelatedVideo[]>;
// throws on network error or HTTP != 200
// downloads/save.ts: `readNativeFile` becomes exported (same signature)
```

### Store `stores/similar.ts` (T4)

```ts
interface SimilarState {
  tracks: Record<string, EphemeralTrack>;
  busy: boolean; // the button shows a spinner and is disabled
  init(): Promise<void>; // load kv 'similar-v1', apply pending sg- results, cleanup, 60 s interval, subscriptions
  shuffleIn(): Promise<void>; // the button (first time and following presses)
  keep(id: string): Promise<void>; // enqueue a normal download, set keptAt, toast
  cleanup(): Promise<void>;
}
export const useSimilar: UseBoundStore<StoreApi<SimilarState>>;
export function findSuggestion(id: string): EphemeralTrack | undefined;
```

### Player (T5)

```ts
// player/types.ts — PlayerState
suggested: string[];   // ids in "Next from…" inserted by the button (library or YouTube): they show the spark
setUpcoming: (upcoming: string[], suggested: string[]) => void;
// SavedPlayer: suggested?: string[]
// lib/trackLookup.ts
export function findTrack(id: string | null | undefined): LocalTrack | undefined; // library first, then findSuggestion
export function useTrackById(id: string | null | undefined): LocalTrack | undefined; // hook over both stores
```

`setUpcoming`: `context = [...context.slice(0, index + 1), ...upcoming]`; `original` NO cambia
(nunca contiene sugeridas). `suggested` guarda solo las ids presentes en `upcoming`. Luego `persist()`.

Reordenar con sugeridas (`toggleShuffle`, `reshuffle`, `reorderFromCursor`):

1. `pending = pendingSuggestions(context, index, suggested)`; `anchor = ownAnchor(...)`.
2. Reordenar las propias como hoy usando `anchor` (no el id de la sugerida, que no está en `original`).
3. Si la canción actual es una sugerida, insertarla justo después de `anchor` (o al principio si
   `anchor` es null) y poner `index` ahí.
4. `reapplySuggestions(context, index, pending, Math.random)` → nuevo `context` y `suggested`.

`playTracks` y `playStation` ponen `suggested: []` y, si había pendientes, `toast(t('similar.removed'))`.
La vuelta de ronda aleatoria en `next` (rama `ni === 0 && contextShuffled`) pone `suggested: []` sin toast.

### Textos i18n (T3) — es/en/eu, mismas claves

| Clave                                 | Sentido (es)                                                                                                                                                                                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `similar.button`                      | «Añadir parecidas»                                                                                                                                                                                                                                |
| `similar.buttonAgain`                 | «Cambiar parecidas» (si ya hay sugeridas)                                                                                                                                                                                                         |
| `similar.working`                     | «Buscando canciones parecidas…»                                                                                                                                                                                                                   |
| `similar.added` / `similar.added.one` | «Añadidas {count} canciones parecidas» / «Añadida 1 canción parecida»                                                                                                                                                                             |
| `similar.none`                        | «No encontramos canciones parecidas. Prueba con otra canción.»                                                                                                                                                                                    |
| `similar.offline`                     | «Para buscar parecidas hace falta internet. Conéctate y vuelve a probar.»                                                                                                                                                                         |
| `similar.youtubeFailed`               | «YouTube no responde ahora mismo. No hemos añadido nada; prueba en un rato.»                                                                                                                                                                      |
| `similar.nothingPlaying`              | «Pon una canción y después pulsa “Añadir parecidas”.»                                                                                                                                                                                             |
| `similar.sparkLabel`                  | «Sugerida» (aria-label de la chispa)                                                                                                                                                                                                              |
| `similar.removed`                     | «He quitado las sugeridas al cambiar de lista»                                                                                                                                                                                                    |
| `similar.keep`                        | «Guardar en mi música»                                                                                                                                                                                                                            |
| `similar.kept`                        | «Guardando en tu música…»                                                                                                                                                                                                                         |
| `similar.tip`                         | Consejo: «La chispa ✦ marca canciones sugeridas. Las que vienen de YouTube se descargan solas y se borran 15 minutos después de sonar, salvo que pulses “Guardar en mi música”.» (sin el carácter ✦ en el texto real si ScreenTip ya pinta icono) |

Artículo de ayuda: id `similar-songs` en `help/articles/listen.ts`.
Consejo de pantalla: `<ScreenTip id="similar-spark" text="similar.tip" helpId="similar-songs" />`.

## Tareas

### T1 · Relacionados de YouTube (parser InnerTube) · Grupo A · Estado: HECHA

- Archivos (exclusivos): `packages/shared/src/youtubeRelated.ts` (nuevo),
  `packages/shared/src/youtube.ts`, `packages/shared/package.json`,
  `packages/shared/test/youtubeRelated.test.ts` (nuevo)
- Leer como contexto: `packages/shared/test/youtube.test.ts` (estilo de fixtures)
- Qué hacer:
  - En `youtube.ts`, exportar (sin cambiar su comportamiento) `MUSIC_CLIENT`, `findAll`, `get` y
    `text`, con un comentario `/** Shared with youtubeRelated.ts. */`. Nada más en ese archivo.
  - `youtubeRelated.ts` con el contrato `buildRelatedRequest` / `parseRelatedResponse`:
    - Request: igual que `buildSearchRequest` en modo música (host music.youtube.com, cabeceras
      `X-Youtube-Client-Name: 67`), ruta `/youtubei/v1/next?prettyPrint=false`, body
      `{ context: { client: { ...MUSIC_CLIENT, hl: lang, gl: 'ES' } }, videoId, playlistId: 'RDAMVM' + videoId, isAudioOnly: true }`.
    - Parse: todos los `playlistPanelVideoRenderer` (videoId, `title`, `shortBylineText` o
      `longBylineText` primer run como autor, `lengthText` con `parseDuration`, última miniatura de
      `thumbnail.thumbnails`; si no hay, `https://i.ytimg.com/vi/<id>/hqdefault.jpg`). Si no hay
      ninguno, alternativa web: `compactVideoRenderer` (videoId, title, `longBylineText`, `lengthText`).
    - Quitar `seedId`, duplicados e ids que no cumplan `/^[A-Za-z0-9_-]{11}$/`. Nunca lanza.
  - Añadir `"./youtubeRelated": "./src/youtubeRelated.ts"` a `exports`.
- TDD: sí
- Criterios de aceptación:
  - [ ] Test: fixture mínima de YouTube Music con 3 `playlistPanelVideoRenderer` (uno es la semilla y
        otro repetido) → devuelve 1-2 vídeos correctos con título, autor, duración y miniatura.
  - [ ] Test: fixture con `compactVideoRenderer` funciona; `{}`, `null` y basura → `[]`.
  - [ ] Test: `buildRelatedRequest('abcdefghijk','eu')` tiene la URL, cabeceras y body esperados.
  - [ ] Los tests existentes de `youtube.test.ts` siguen pasando.
- Verificación: `npx vitest run test/youtubeRelated.test.ts test/youtube.test.ts --root packages/shared`

### T2 · Lógica pura: elegir, intercalar y caducar · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/similar/types.ts`, `apps/web/src/similar/pick.ts`,
  `apps/web/src/similar/mix.ts`, `apps/web/src/similar/expiry.ts` (todos nuevos),
  `apps/web/test/similarPick.test.ts`, `apps/web/test/similarMix.test.ts`,
  `apps/web/test/similarExpiry.test.ts` (nuevos)
- Leer como contexto: `apps/web/src/storage/types.ts`, `apps/web/test/mainLibrary.test.ts`
  (cómo se construyen pistas de prueba). `RelatedVideo` se importa con
  `import type { RelatedVideo } from '@aske/shared/youtubeRelated'` (lo crea T1; solo tipo, así que
  si T1 aún no está, declara temporalmente nada: espera al final del grupo para correr tsc).
- Qué hacer (contratos arriba; sin stores ni Capacitor, funciones < 50 líneas):
  - `pickFromLibrary`: normaliza texto (minúsculas, sin acentos, sin espacios sobrantes). Puntos por
    candidato frente al conjunto de semillas: mismo artista +3; mismo álbum no vacío y mismo artista
    +2; +1 por cada playlist que comparte con alguna semilla (máx. +3); «se escucha seguido»: ordena
    `plays` por `startedAt`, y por cada par consecutivo separado < 30 min en el que uno es semilla y
    el otro el candidato, +1 (máx. +3). Solo entran candidatos con ≥ 1 punto, que no sean semillas ni
    estén en `exclude`. Orden: puntos desc., desempate por id (determinista). Máximo 2 por artista.
    Devuelve como mucho `limit` ids.
  - `filterYoutube`: quita los que ya están en la biblioteca (`sourceRef` igual al id, o título+artista
    normalizados iguales), los de `exclude`, duplicados, duración < 60 s o > 15 min (si se conoce),
    máximo 2 por autor; respeta el orden de entrada; como mucho `limit`.
  - `suggestionCount(n)` = `min(10, max(3, ceil(n / 2.5)))`.
  - `stripSuggestions`: filtra las ids de `suggested`.
  - `mergePicks`: alterna biblioteca, YouTube, biblioteca…; si una lista se acaba, rellena con la
    otra; sin duplicados; como mucho `min(total, MAX_SUGGESTIONS)`.
  - `interleave`: recorre `own`; tras cada bloque de 2 o 3 canciones propias (`rng() < 0.5` → 2,
    si no 3) mete la siguiente sugerida. Las que sobren van al final. Nunca más de `MAX_SUGGESTIONS`.
    Con `own` vacío devuelve las sugeridas (máx. 10).
  - `pendingSuggestions`, `ownAnchor` y `reapplySuggestions` (contrato): en `reapplySuggestions`,
    `own` = `context` tras `index` sin las ids de `pending`; resultado
    `[...context.slice(0, index + 1), ...interleave(own, pending, rng)]`; `suggested` = las de
    `pending` que quedaron en el resultado (+ la actual si es sugerida). No pierde ni duplica ids.
  - `idsToPrefetch`: de las primeras `ahead` ids de `nextIds`, las que cumplen `needsDownload`.
  - `expiredSuggestions`: nunca `currentId`. Caduca si `playedAt !== null && now - playedAt >= TTL`,
    o si `playedAt === null` y no está en `inUse` (se quitó de la lista sin sonar).
- TDD: sí
- Criterios de aceptación:
  - [ ] Tests de `pickFromLibrary`: artista pesa más que playlist; co-escucha suma; excluye semillas y
        `exclude`; tope de 2 por artista; `limit` respetado; resultado determinista.
  - [ ] Tests de `filterYoutube` para cada regla de descarte.
  - [ ] Tests de `interleave` con `rng` fijo (`() => 0` → cada 2; `() => 0.9` → cada 3), sobrantes al
        final, tope 10 aunque lleguen 15, `own` vacío.
  - [ ] Tests de `suggestionCount` (0 → 3, 10 → 4, 100 → 10), `mergePicks`, `stripSuggestions`,
        `idsToPrefetch`.
  - [ ] Tests de `reapplySuggestions` (tras reordenar en aleatorio y al quitarlo): mismas sugeridas
        pendientes, en su orden relativo, una cada 2 o 3 propias con `rng` fijo, nunca más de 10, lo ya
        sonado (antes de `index`) intacto, sin ids perdidas ni duplicadas. Tests de `pendingSuggestions`
        y `ownAnchor` (actual propia, actual sugerida, ninguna propia antes → null).
  - [ ] Tests de `expiredSuggestions`: 14:59 no caduca, 15:00 sí, la que suena nunca, la quitada sin
        sonar sí, la pendiente en la lista no.
- Verificación: `npx vitest run test/similarPick.test.ts test/similarMix.test.ts test/similarExpiry.test.ts --root apps/web`

### T3 · Textos (es/en/eu) y artículo de ayuda · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/i18n/es.ts`, `apps/web/src/i18n/en.ts`,
  `apps/web/src/i18n/eu.ts`, `apps/web/src/help/articles/listen.ts`
- Leer como contexto: claves `queue.*` en `i18n/es.ts`; estructura de un artículo existente en
  `help/articles/listen.ts`; `help/articles/types.ts`.
- Qué hacer:
  - Añadir las claves de la tabla «Textos i18n» en los tres idiomas (plural con `.one` según la
    convención del proyecto). Lenguaje sencillo, sin jerga («descargar» sí, «caché» no).
  - Artículo `similar-songs` (es/en/eu) en `listen.ts`: qué hace el botón, de dónde salen las
    sugeridas (tu música y YouTube), que solo está en la app de Android, que se intercala una cada 2 o
    3 canciones hasta 10, que pulsar otra vez las cambia, que con el aleatorio puesto siguen en la
    cola (se recolocan al mezclar) y solo se quitan al poner otra lista, qué significa la chispa, que
    las de YouTube se descargan solas y se borran 15 min después de sonar salvo «Guardar en mi
    música» (que la descarga a tu música como cualquier descarga y sustituye al corazón mientras
    suena), y qué hacer si sale el aviso de sin internet / YouTube no responde. Enlazar solo a ids de
    artículos que existan.
- TDD: no
- Criterios de aceptación:
  - [ ] Test de paridad de i18n y test de enlaces de ayuda pasan.
  - [ ] Ningún texto menciona «InnerTube», «yt-dlp» ni términos técnicos.
- Verificación: `npx vitest run --root apps/web i18n help` (los tests de paridad y de artículos)

### T4 · Motor: relacionados, descarga temporal, store y limpieza · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/similar.ts` (nuevo),
  `apps/web/src/similar/youtube.ts` (nuevo), `apps/web/src/similar/download.ts` (nuevo),
  `apps/web/src/native/downloader.ts`, `apps/web/test/fake-native/downloader.ts`,
  `apps/web/src/downloads/save.ts`, `apps/web/src/stores/downloads.ts`
- Leer como contexto: `apps/web/src/similar/*` (T2), `apps/web/src/stores/player.ts`
  (estado `queue`/`context`/`index`), `apps/web/src/stats/repo.ts` (`idbStatsRepo.listBetween`),
  `apps/web/src/offline/db.ts` (`kvGet`/`kvSet`), `apps/web/src/storage/deviceFiles.ts`,
  `apps/web/src/stores/connectivity.ts` (`canUseNetwork`), `apps/web/src/lib/mainLibrary.ts`.
- Qué hacer:
  - `native/downloader.ts`: `relatedOnPhone` con `CapacitorHttp.post` igual que `searchViaInnerTube`
    (timeouts 10 s / 15 s), lanza si status ≠ 200. Fake: devuelve 6 vídeos fijos
    `rel0000000<n>` (título `Related <n>`, autor `Band <n%3>`, duración 200, miniatura
    `/test-media/thumb.jpg`), registra `related <videoId>` con `log`, y lanza si
    `localStorage['aske:test-related-fail'] === '1'`.
  - `downloads/save.ts`: solo exportar `readNativeFile`.
  - `stores/downloads.ts`: ignorar jobId que empiecen por `sg-` en el listener `finished`, en
    `applyPendingResults` y en los `orphans`/`finished` de `init` (ni aplicar ni `ack`). Cambio mínimo.
  - `similar/youtube.ts`: `youtubeCandidates(seeds: LocalTrack[], lang): Promise<RelatedVideo[] | null>`:
    hasta 3 semillas; videoId = `sourceRef` si `source === 'youtube'`, si no el primer resultado de
    `searchOnPhone('<artista> <título>', 'songs', lang)`; `relatedOnPhone` en paralelo con
    `withTimeout` de 15 s; mezcla los resultados por turnos (1.º de cada semilla, 2.º…). Devuelve
    `null` si TODAS las llamadas fallaron (para avisar), `[]` si respondieron sin nada.
  - `similar/download.ts`: `downloadSuggestion(track)` → `Downloader.queue({ jobs: [{ jobId: track.id, videoId, title }], texts })`
    (las `texts` como las construye `stores/downloads.ts`); `applySuggestionResult(result)`: si ok,
    `readNativeFile(path)` → `saveDeviceFile('audio', id, blob)` → devuelve el parche
    `{ locations: { device: true }, mime, sizeBytes, durationMs }`; si falla, `{ failed: true }`.
    Siempre `Downloader.ack`. `deleteSuggestionFiles(id)` → `deleteDeviceFile('audio', id)` sin lanzar.
  - `stores/similar.ts` (contrato arriba), dividido en funciones < 50 líneas:
    - `init()`: solo si `isNative`; carga `kvGet('similar-v1')`; escucha `Downloader` `finished`
      para jobId `sg-`; aplica `Downloader.pending().results` con `sg-`; `cleanup()`; intervalo 60 s;
      se suscribe a `usePlayer`: si cambia `currentId` y es sugerida sin `playedAt`, la marca; tras
      cada cambio de lista, llama a `prefetch()` = `idsToPrefetch([...queue, ...context tras index], id => sugerida sin locations ni failed ni job en marcha)` y descarga esas.
    - `shuffleIn()`: sin canción → toast `similar.nothingPlaying`; `!canUseNetwork()` → toast
      `similar.offline` (error). Semillas = actual + próximas 5 (`queue` y luego `context` tras
      `index`, sin sugeridas) buscadas en la biblioteca. Con el aleatorio puesto, `context` ya está en
      orden aleatorio: no hay que hacer nada especial, las semillas son lo que va a sonar. `own = stripSuggestions(upcoming, suggested)`.
      `count = suggestionCount(own.length)`. Biblioteca: `pickFromLibrary` con la biblioteca principal
      (`mainLibraryIds`), playlists y plays de 90 días; `exclude` = actual + queue + own.
      YouTube: `youtubeCandidates`; si `null` → toast `similar.youtubeFailed`, no cambia nada.
      `filterYoutube(..., limit = ceil(count / 2))`. `mergePicks`, crea las `EphemeralTrack` nuevas
      (`addedAt = now`), `interleave(own, picks, Math.random)` y `usePlayer.getState().setUpcoming(...)`.
      Las sugeridas anteriores sin sonar desaparecen de la lista → `cleanup()` las borra. Toast
      `similar.added` o `similar.none`. Guarda en kv. `busy` true mientras trabaja. Errores
      inesperados: `console.error` + toast `toast.error`.
    - `keep(id)`: `useDownloads.getState().enqueue([{ videoId, title, author, thumbnail }])` (mira la
      firma real de `enqueue`), `keptAt = now`, toast `similar.kept`.
    - `cleanup()`: `expiredSuggestions(records, now, inUse = currentId + queue + context, currentId)`
      → borra archivo, quita del store y de kv.
- TDD: no (la lógica ya está probada en T2; esto es pegamento con nativo)
- Criterios de aceptación:
  - [ ] `npm run check -w @aske/web` (o tsc + tests de web) pasa.
  - [ ] Los tests existentes de descargas siguen pasando (los jobs `sg-` no aparecen en Descargas).
  - [ ] En web (`isNative` falso) `init` y `shuffleIn` no hacen nada.
  - [ ] `prefetch()` también se dispara cuando el player reordena (aleatorio on/off, reshuffle), porque
        cambia `context`: las 3 próximas sugeridas tras recolocarse se descargan.
- Verificación: `npx vitest run --root apps/web` y `npx tsc -p apps/web --noEmit`

### T5 · Player: `suggested`, `setUpcoming` y búsqueda de pistas · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/player/types.ts`, `apps/web/src/stores/player.ts`,
  `apps/web/src/lib/trackLookup.ts` (nuevo), `apps/web/src/components/Cover.tsx`,
  `apps/web/src/components/player/usePlayingInfo.ts`, `apps/web/src/player/mediaSession.ts`,
  `apps/web/src/auto/sync.ts`, `apps/web/src/components/player/Neighbour.tsx`,
  `apps/web/test/trackLookup.test.ts` (nuevo), `apps/web/test/playerSuggested.test.ts` (nuevo),
  `apps/web/src/player/reorder.ts` (nuevo, solo si hace falta)
- Leer como contexto: `apps/web/src/stores/similar.ts`, `apps/web/src/similar/types.ts`,
  `apps/web/src/components/SongThumb.tsx`, `apps/web/src/player/actions.ts`,
  `apps/web/src/similar/mix.ts` (T2), `apps/web/test/queue.test.ts` (cómo se prueba el player).
- Qué hacer:
  - `trackLookup.ts`: `findTrack` y `useTrackById` (contrato).
  - `player.ts`: estado `suggested` (persistido en `player-v2` como `suggested?`), acción
    `setUpcoming` y reordenado con sugeridas (reglas en Contratos, usando `pendingSuggestions`,
    `ownAnchor` y `reapplySuggestions` de `similar/mix.ts`) en `toggleShuffle`, `reshuffle` y
    `reorderFromCursor`. El aleatorio NO vacía `suggested`. `playTracks` y `playStation` ponen
    `suggested: []` y avisan con `toast(t('similar.removed'))` solo si había pendientes; la vuelta de
    ronda aleatoria en `next` pone `suggested: []` sin aviso. Si `player.ts` pasa de 800 líneas,
    mover el reordenado a `apps/web/src/player/reorder.ts` (nuevo, exclusivo de T5). Cambiar `useLibrary.getState().tracks[id]` por `findTrack(id)` en `sourceFor`,
    `canPlayNow`, `availableOffline` e `isPodcast`.
  - `Cover.tsx`: si `isSuggestionId(trackId)`, pinta `SongThumb` con el `videoId` de la sugerida
    (miniatura de YouTube). Resto igual.
  - `usePlayingInfo.ts`, `mediaSession.ts`, `auto/sync.ts`, `Neighbour.tsx`: leer la pista con
    `findTrack`/`useTrackById` para que título, artista y miniatura salgan también en sugeridas.
- TDD: sí (`trackLookup`: biblioteca primero, luego sugerida, `undefined` si no está; y el
  reordenado del player en `apps/web/test/playerSuggested.test.ts`, nuevo)
- Criterios de aceptación:
  - [ ] Test de `trackLookup` pasa.
  - [ ] `playerSuggested.test.ts`: activar el aleatorio con sugeridas pendientes las conserva
        (mismas ids en `suggested`, intercaladas una cada 2 o 3, ≤ 10, `original` sin sugeridas);
        desactivarlo también; con una sugerida sonando, sigue sonando y en su `index`; `playTracks` de
        otra lista vacía `suggested` y lanza el toast `similar.removed` (y no lo lanza si no había).
  - [ ] `test/queue.test.ts` y el resto de tests del player siguen pasando.
  - [ ] Una sugerida sin descargar se salta; una descargada suena desde el archivo del móvil.
- Verificación: `npx vitest run --root apps/web` y `npx tsc -p apps/web --noEmit`

### T6 · Interfaz: botón, chispa, guardar y consejo · Grupo D · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/player/SimilarButton.tsx` (nuevo),
  `apps/web/src/components/player/QueuePanel.tsx`, `apps/web/src/components/player/MiniPlayer.tsx`,
  `apps/web/src/components/player/NowPlaying.tsx`, `apps/web/src/App.tsx`, `apps/web/src/styles.css`
  (o el CSS donde esté `.queue-item`; búscalo con grep)
- Leer como contexto: `apps/web/src/stores/similar.ts`, `apps/web/src/lib/trackLookup.ts`,
  `apps/web/src/components/ScreenTip.tsx`, `apps/web/src/native/platform.ts`.
- Qué hacer:
  - `SimilarButton`: solo si `isNative` y hay canción sonando; icono `Sparkles` (lucide) y texto
    `similar.button` (o `similar.buttonAgain` si `suggested.length > 0`); con `busy`, spinner y
    `similar.working`, deshabilitado. Llama a `useSimilar.getState().shuffleIn()`.
  - `QueuePanel`: el botón junto al título «Siguiente de …»; las filas leen la pista con
    `useTrackById`/`findTrack` (no solo la biblioteca); si la id está en `suggested`, pinta una chispa
    ámbar pequeña (`Sparkles`, color de acento, `aria-label={t('similar.sparkLabel')}`) junto al
    título, con la portada/miniatura de siempre al lado (`Cover`). Debajo del botón, la primera vez que
    haya sugeridas: `<ScreenTip id="similar-spark" text="similar.tip" helpId="similar-songs" />`.
  - `MiniPlayer` y, si tiene corazón, `NowPlaying`: si la canción actual es sugerida de YouTube
    (`isSuggestionId`), en lugar del corazón un botón `BookmarkPlus` con `aria-label={t('similar.keep')}`
    que llama a `keep(id)`; deshabilitado si ya tiene `keptAt`. Las sugeridas de la biblioteca
    mantienen el corazón normal.
  - La chispa se pinta solo según `suggested` del player, así que sigue visible al activar/desactivar
    el aleatorio sin código extra; el botón de aleatorio no cambia.
  - `NowPlaying`: no abrir el menú de canción para sugeridas de YouTube (ocultar ese botón).
  - `App.tsx`: llamar `useSimilar.getState().init()` justo después de `useDownloads.getState().init()`.
  - Sin colores nuevos: solo la variable de acento ámbar existente.
- TDD: no
- Criterios de aceptación:
  - [ ] En build normal (web) el botón no aparece.
  - [ ] En fakenative: pulsar el botón intercala sugeridas con chispa y miniatura; pulsar otra vez las
        cambia; activar el aleatorio mantiene las chispas; con `aske:test-related-fail` = `1` sale el
        aviso y la lista no cambia.
  - [ ] `npm run check` pasa.
- Verificación: `npm run check`

### T7 · Test de navegador v18 y documentación · Grupo E · Estado: HECHA

- Archivos (exclusivos): `apps/web/test/browser/v18_similar.py` (nuevo),
  `apps/web/test/browser/README.md`, `docs/ESTADO.md`, `docs/v2/architecture.md`
- Leer como contexto: `apps/web/test/browser/v17_audio.py` y `v16_lyrics.py` (helpers, arranque,
  `aske:stats-consent-v2` = `"off"`), `apps/web/test/fake-native/downloader.ts`.
- Qué hacer:
  - `v18_similar.py` (build `--mode fakenative`, sin copiar `media/`): biblioteca en el dispositivo
    con unas 8 canciones de 2-3 artistas (como en v17), reproducir una lista, abrir la cola y:
    1. pulsar «Añadir parecidas» → aparecen sugeridas con chispa (cuenta ≤ 10), intercaladas (nunca
       dos sugeridas seguidas salvo al final) y con imagen al lado;
    2. comprobar en `window.__fakeNative.calls` que hay `related …` y que solo se descargan
       (`download rel…`) las que están en las próximas 3;
    3. pulsar otra vez → las sugeridas que no han sonado cambian y el total sigue ≤ 10;
    4. saltar hasta una sugerida descargada → suena; el botón «Guardar en mi música» encola una
       descarga normal;
    5. caducidad: adelantar el reloj de la página (`page.clock`) 15 min tras sonar → la sugerida
       desaparece del store (`similar-v1` en IndexedDB o la fila ya no está);
    6. con `localStorage['aske:test-related-fail']='1'` → aviso `similar.youtubeFailed` y la cola no
       cambia (comparar por clave i18n, no por texto literal);
    7. el consejo de la chispa se ve y se puede cerrar;
    8. aleatorio con sugeridas: activar el aleatorio → las sugeridas pendientes siguen con chispa
       (mismas ids), intercaladas (nunca dos seguidas salvo al final) y ≤ 10; desactivarlo → igual;
       con el aleatorio puesto, pulsar «Cambiar parecidas» → nuevas sugeridas intercaladas en el orden
       aleatorio y `related …` se llama con semillas de ese orden;
    9. cambiar de lista (reproducir otra playlist/álbum) → sin chispas en la cola y aparece el toast
       `similar.removed` (comparar con `t('similar.removed')` leído de la app, no con texto literal).
       Capturas en `shots/shots18/`.
  - README: fila de `v18_similar.py` en la tabla y una frase de qué comprueba.
  - `docs/ESTADO.md`: fase 14 hecha (sin publicar, va con la 13); `docs/v2/architecture.md`: fila
    14 en la tabla de fases.
- TDD: no
- Criterios de aceptación:
  - [ ] `python apps/web/test/browser/v18_similar.py` pasa contra wrangler dev con el dist fakenative.
  - [ ] Se reconstruye el dist normal después; `npm run check` pasa.
- Verificación: `npm run build -w @aske/web -- --mode fakenative`, reiniciar wrangler dev,
  `python apps/web/test/browser/v18_similar.py`; luego `npm run build -w @aske/web` y `npm run check`.

## Riesgos / dudas abiertas

- **YouTube puede cambiar el formato de `/next`**: el parser tiene alternativa web y, si no entiende
  nada, se trata como «sin resultados». Probar en Android real antes de publicar.
- **Reordenar con sugeridas toca el núcleo del player** (`toggleShuffle`, `reshuffle`, rondas de
  aleatorio): riesgo de romper `test/queue.test.ts` o las rondas de aleatorio. Mitigación: lógica pura
  en `reapplySuggestions` con tests y `original` siempre sin sugeridas.
- **Reparto biblioteca/YouTube**: se propone mitad y mitad (alternando) y rellenar con la otra fuente
  si una no da bastantes. Ajustable en `mergePicks`.
- La notificación del servicio de descargas de Android aparecerá brevemente al bajar una sugerida
  (el servicio en primer plano lo exige); no hay Java nuevo para ocultarla.
