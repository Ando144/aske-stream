# PLAN: Traer playlists compartiendo y lavado de cara de Descargar

Fecha: 2026-12-16 · Estado: EN CURSO

Pendiente de planes anteriores (no se toca aquí): desplegar Hub y web de la 0.12.0 (`hub:migrate:remote`, `deploy:hub`, `deploy`) y publicar el arreglo del bucle de la llave de Cloudflare. Lo hace Andoni.

## Objetivo

«¿Vienes de Spotify?» deja de ser una tarjeta grande con asistente. El camino principal pasa a ser el mismo que con YouTube: en Spotify o YouTube Music pulsas Compartir y eliges Aske Stream. Se abre la lista de canciones con casillas y un botón Descargar, y la app solo pregunta por las canciones dudosas. El archivo de Exportify queda escondido en «Más opciones». La pantalla Descargar se rediseña (diseño A de las maquetas) sin perder ninguna función.

Maquetas aprobadas (referencia visual): `/tmp/claude-1000/s/145873310639/scratchpad/canvas/project/DescargasA.dc.html` (pantalla), `Importar1.dc.html` (hoja), `Importar3.dc.html` (Más opciones) y `Main.dc.html` (cómo está hoy).

## Decisiones de arquitectura

- **Una sola entrada para links ajenos: `useShareIn.receive(text)`.** Compartir en Android, el campo «pegar enlace» de la hoja (web y móvil) y «Más opciones → Pegar» pasan todos por ahí. Así el resultado es idéntico venga de donde venga.
- **Spotify compartido → `SpotifyPicker`** (hoja nueva en `components/share/`), que sustituye al `SpotifySheet` que hoy manda al asistente. Lee con `readSpotifyLink`, enseña las canciones con casillas y dibujo ámbar (`GeneratedArt`), y en el móvil llama a `useSpotifyImport.add()`. Se reutilizan el matcher, la cola, la persistencia, «reanudar tras cerrar» y «Traer las nuevas» sin tocarlos.
- **Canciones desmarcadas = «ya tratadas»**: se guardan como `skippedKeys` en el trabajo y se suman a `handledKeys` del origen. Si no, «Traer las nuevas» volvería a traer lo que el usuario quitó a propósito.
- **Playlist ya traída antes** (solo en el móvil, porque los orígenes viven en el móvil): si el `sourceUrl` leído coincide con un origen guardado cuya playlist todavía existe, `SpotifyPicker` avisa «Ya tienes esta playlist» con dos botones:
  - «Traer solo las nuevas» (juntar): la lista se queda en `onlyNewTracks` y se llama a `add(items, { refreshOf, skippedKeys })`, que añade las canciones a la playlist que ya existe;
  - «Crear otra»: la lista completa de siempre, sin `refreshOf`.
- **Más de 100 (`maybeTruncated`)**: se enseñan las 100 con el aviso «Puede que falten canciones. Traerlas todas», que lleva a `/spotify` (paso del archivo).
- **El seguimiento de la importación pasa a Descargar**: la tarjeta `ImportJobsCard` muestra cada trabajo (buscando / dudas / listo / fallo) y abre `ImportJobSheet`, una hoja que reutiliza `ProgressStep`, `ReviewStep` y `ResultStep` tal cual. La ruta `/spotify` queda solo para el archivo de Exportify (`/spotify`, `/spotify?refresh=ID`) y las guías ilustradas (`/spotify?guide=makePublic`). Se borran `StartStep` (se conserva `StepFrame` en el mismo archivo) y `LinkStep.tsx`.
- **Hoja única «Trae tu música» (`ImportHelpSheet`)**, montada una vez en `App.tsx` y abierta con un store mínimo `useImportHelp`. La abren el enlace de Descargar, la bienvenida y «Traer otra playlist». En la web cambia a «copia el enlace y pégalo aquí» con campo para pegar.
- **En la web, un link de YouTube pegado va al buscador** (`/download?q=<url>`), porque `VideoSheet` descarga con el plugin nativo. Los de Spotify van a `SpotifyPicker`, cuyo botón en la web es «Enviar al móvil» (`useParcel.sendSpotify`, el mismo envío por código de hoy).
- **Logos**: los SVG aproximados de las maquetas, en `components/art/AppLogos.tsx`. Son marcas ajenas que indican compatibilidad, no un tema nuevo: la paleta de la app sigue siendo ámbar.
- **Descargar (móvil)**, de arriba abajo:
  1. buscador y resultados;
  2. avisos de red, batería y fallo del descargador;
  3. tarjeta resumen de la cola («Ver» abre la cola completa en una hoja);
  4. tarjeta de importaciones;
  5. «Recién llegadas»;
  6. abajo, el enlace con los logos y una línea discreta «dónde se guarda · Ajustes del descargador · Recibir canciones».
- **Sin cambios en Java**: `ShareTarget` ya recibe el texto que comparte Spotify (hoy llega a `SpotifySheet`).
- **Fuera**: versión, release, deploy y Java.

### Dónde queda cada función actual de Descargar

| Función de hoy                                                                           | Dónde queda                                                                                                                  |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Resultados de búsqueda y enlace pegado (`SearchPanel`, `LinkCard`)                       | Igual, arriba                                                                                                                |
| Intro la primera vez (`Intro`, `dl-intro-seen`)                                          | Igual, encima del buscador; se cierra y no vuelve                                                                            |
| Cola activa: progreso y cancelar uno                                                     | Tarjeta resumen (canción actual y %). La cola completa con cancelar está en «Ver» → `QueueSheet` (`<Queue />` de hoy)        |
| Errores, reintentar uno o todos, quitar                                                  | Tarjeta resumen: línea «N no se han podido descargar» con «Reintentar» (`retryFailed`) y «Ver». Por canción, en `QueueSheet` |
| Terminadas y «Vaciar lista»                                                              | «Recién llegadas» (3 últimas). La lista entera y vaciar, en `QueueSheet`                                                     |
| Sin red (`NetworkBanner`) y batería (`BatteryHint`)                                      | Visibles en la pantalla, encima de la tarjeta resumen, mientras haya descargas activas (como hoy)                            |
| Recibir canciones con código (`ReceiveButton`, `#send=`, `pendingCode`, tip `dl-send-2`) | Enlace discreto en la línea de abajo. `pendingCode` sigue abriendo `ReceiveSheet` solo                                       |
| Dónde se guarda y «Mantener sin conexión» (`WherePanel`)                                 | Texto corto en la línea de abajo. La casilla y el uso de Cloudflare, en `DownloadSettingsSheet`                              |
| Actualizar yt-dlp (`EnginePanel`)                                                        | En `DownloadSettingsSheet`. Si `engine.status === 'error'`, aviso visible en la pantalla con botón a los ajustes             |
| Web: `Outbox` (Cloudflare) / `ParcelPanel` (Hub)                                         | Igual, debajo del buscador                                                                                                   |
| Web sin forma de enviar (`send.needsApp`)                                                | Igual, más el enlace con logos                                                                                               |
| Tarjeta «¿Vienes de Spotify?»                                                            | Desaparece; la sustituye el enlace con logos                                                                                 |
| Seguimiento de la importación de Spotify (antes en `/spotify`)                           | `ImportJobsCard` + `ImportJobSheet`                                                                                          |

## Contratos (interfaces compartidas)

### Lógica pura (T2)

`apps/web/src/downloads/queueSummary.ts`

```ts
export const ACTIVE_STATUSES: readonly JobStatus[]; // ['queued','downloading','downloaded','saving']
export interface QueueSummary {
  active: DownloadJob[]; // in queue order
  failed: DownloadJob[]; // status 'error'
  current: DownloadJob | null; // first 'downloading', else first 'saving', else first active
  recent: DownloadJob[]; // status 'done', newest first by (finishedAt ?? createdAt), max recentMax
}
export function summarizeQueue(
  jobs: readonly DownloadJob[],
  recentMax?: number /* 3 */,
): QueueSummary;
```

`apps/web/src/share/pastedLink.ts`

```ts
export type PastedRoute =
  | { to: 'share'; text: string } // hand to useShareIn.receive(text)
  | { to: 'search'; url: string } // web only: navigate(`/download?q=${encodeURIComponent(url)}`)
  | { to: 'invalid' };
/** Uses parseSharedText. Spotify (also blocked spotifyOther) → share. YouTube kinds → share on
 *  native, search (with the trimmed text) on web. Empty or 'invalid' → invalid. */
export function routePastedText(text: string, native: boolean): PastedRoute;
```

`apps/web/src/spotify/pick.ts`

```ts
/** All tracks of the read parts, in order; checkbox indexes refer to this list. */
export function flattenTracks(items: readonly ReadPlaylist[]): SourceTrack[];
/** Keeps only the selected indexes; drops parts left empty; keeps name, sourceUrl and maybeTruncated.
 *  skippedKeys = sourceTrackKey() of the unselected tracks, without duplicates. */
export function pickTracks(
  items: readonly ReadPlaylist[],
  selected: ReadonlySet<number>,
): { items: ReadPlaylist[]; skippedKeys: string[] };
```

`apps/web/src/spotify/jobs.ts` (se añade)

```ts
export type ImportCardState =
  | { kind: 'waiting' }
  | { kind: 'searching'; done: number; total: number }
  | { kind: 'review'; count: number } // number of doubtful songs
  | { kind: 'saving' }
  | { kind: 'done'; brought: number; missing: number; failedSearches: number }
  | { kind: 'failed' }; // also 'done' with summary === null
export function importCardState(job: ImportJob): ImportCardState;
// brought = fromLibrary + queued; missing = summary.missing.length - summary.failed.length
```

`apps/web/src/spotify/origins.ts` (se añade)

```ts
/** Origin of an earlier import of this Spotify playlist whose library playlist still exists;
 *  compares the URLs normalized with spotifyPlaylistUrl(id) and returns the most recent one. */
export function findImportedOrigin(
  origins: Record<string, PlaylistOrigin>,
  sourceUrl: string | undefined,
  existingPlaylistIds: ReadonlySet<string>,
): PlaylistOrigin | null;
```

Store `apps/web/src/stores/spotifyImport.ts`:

- `ImportJob.skippedKeys?: string[]`: opcional, porque los trabajos guardados de antes no lo tienen.
- `add(items, opts?: { refreshOf?: string; skippedKeys?: string[] })`.
- En `finish.ts`, `rememberOrigin` guarda `handledKeys = [...handledKeysOf(plan.tracks, plan.outcomes), ...(job.skippedKeys ?? [])]`.

### Store y logos (T1)

`apps/web/src/stores/importHelp.ts`

```ts
export const useImportHelp: UseBoundStore<StoreApi<{ open: boolean; show(): void; hide(): void }>>;
```

`apps/web/src/components/art/AppLogos.tsx`: copia los SVG de las maquetas, cada uno con `role="img"` y `aria-label` («Spotify» o «YouTube Music»; son nombres de marca y no se traducen).

```ts
export function SpotifyLogo(props: { size: number }): JSX.Element;
export function YtMusicLogo(props: { size: number }): JSX.Element;
export function AppLogos(props: { size: number }): JSX.Element; // both, gap 8–10px
```

### Componentes (B/C)

- `ImportHelpSheet()` (T3), en `components/importHelp/ImportHelpSheet.tsx`. Se monta en `App.tsx`, junto a `<ShareInSheet />`, y no hace nada si `!open`.
- `SpotifyPicker({ text, onClose })` (T4), en `components/share/SpotifyPicker.tsx`.
- `ImportJobsCard()` (T6), en `components/spotify/ImportJobsCard.tsx`. Sin props; devuelve `null` si no hay trabajos o si `!isNative`.
- Rutas: `/spotify` = archivo de Exportify. `/spotify?refresh=ID` = archivo para «Traer las nuevas» (igual que hoy). `/spotify?guide=makePublic|exportify|liked` = guía ilustrada sola; al terminar o al volver, va a `/download`.

### Textos nuevos (T1): módulo `apps/web/src/i18n/importHub.ts`

Se exportan `importHubEn`, `importHubEs` e `importHubEu`, con el mismo patrón que `spotifyAccess.ts`, y se añaden con spread en `en.ts`, `es.ts` y `eu.ts`. El texto de referencia es el español. Al traducir a en y eu se mantiene el tono sencillo, y «Aske Stream», «Spotify», «YouTube Music» y «Exportify» se dejan igual. Las claves `.one` son el singular.

| Clave                                                     | es                                                                                                   |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `imp.sheet.label`                                         | Traer música de otra app                                                                             |
| `imp.sheet.title`                                         | Trae tu música compartiéndola                                                                        |
| `imp.sheet.titleWeb`                                      | Trae tu música con un enlace                                                                         |
| `imp.sheet.step1`                                         | Abre la canción o la playlist en Spotify o YouTube Music                                             |
| `imp.sheet.step2Pre` / `step2Bold` / `step2Post`          | Pulsa / Compartir / (vacío)                                                                          |
| `imp.sheet.step3Pre` / `step3Bold` / `step3Post`          | Elige / Aske Stream / . Ya está.                                                                     |
| `imp.sheet.step2WebPre` / `step2WebBold` / `step2WebPost` | Pulsa / Compartir → Copiar enlace / (vacío)                                                          |
| `imp.sheet.step3Web`                                      | Pégalo aquí:                                                                                         |
| `imp.sheet.onlyPlaylists`                                 | De Spotify, de momento, solo playlists. Canciones sueltas, búscalas aquí.                            |
| `imp.sheet.ok`                                            | Entendido                                                                                            |
| `imp.sheet.more`                                          | ¿Es privada, son tus «Me gusta» o tiene más de 100? Más opciones                                     |
| `imp.more.title`                                          | Más opciones                                                                                         |
| `imp.more.paste` / `imp.more.pasteHint`                   | Pegar el enlace de una playlist / Si no te sale Aske Stream al compartir                             |
| `imp.more.file` / `imp.more.fileHint`                     | Mis «Me gusta» o más de 100 canciones / Con un archivo de Exportify. Es algo más largo.              |
| `imp.more.private` / `imp.more.privateHint`               | Mi playlist es privada / Cómo hacerla pública en 3 toques                                            |
| `imp.more.help`                                           | Más ayuda para traer playlists                                                                       |
| `imp.paste.label`                                         | Enlace de la playlist o la canción                                                                   |
| `imp.paste.placeholder`                                   | https://open.spotify.com/playlist/…                                                                  |
| `imp.paste.paste`                                         | Pegar                                                                                                |
| `imp.paste.pasteFailed`                                   | No hemos podido leer lo que copiaste. Mantén pulsado el campo y elige «Pegar».                       |
| `imp.paste.go`                                            | Traer                                                                                                |
| `imp.paste.invalid`                                       | Ese enlace no es de Spotify ni de YouTube. En la app, pulsa Compartir → Copiar enlace y pégalo aquí. |
| `imp.welcome.link`                                        | Traer mis playlists                                                                                  |
| `imp.pick.reading`                                        | Leyendo la playlist de Spotify…                                                                      |
| `imp.pick.count` / `.one`                                 | {count} canciones / 1 canción                                                                        |
| `imp.pick.truncated`                                      | Puede que falten canciones.                                                                          |
| `imp.pick.truncatedAction`                                | Traerlas todas                                                                                       |
| `imp.pick.note`                                           | Buscaremos cada canción en YouTube. Si alguna no está clara, te preguntaremos.                       |
| `imp.pick.download` / `.one`                              | Descargar {count} canciones / Descargar 1 canción                                                    |
| `imp.pick.send`                                           | Enviar al móvil                                                                                      |
| `imp.dup.title`                                           | Ya tienes esta playlist                                                                              |
| `imp.dup.text`                                            | La trajiste antes y está en tu biblioteca como «{name}».                                             |
| `imp.dup.merge`                                           | Traer solo las nuevas                                                                                |
| `imp.dup.mergeHint`                                       | Se añaden a la que ya tienes. No se borra nada.                                                      |
| `imp.dup.new`                                             | Crear otra                                                                                           |
| `imp.dup.newHint`                                         | Una playlist aparte, con todas las canciones.                                                        |
| `imp.dup.nothingNew`                                      | No hay canciones nuevas: ya tienes todas.                                                            |
| `imp.pick.started`                                        | Buscando las canciones de «{name}». Lo verás en Descargar.                                           |
| `imp.pick.failed`                                         | No hemos podido empezar. Inténtalo otra vez.                                                         |
| `imp.job.waiting`                                         | En espera                                                                                            |
| `imp.job.searching`                                       | Buscando en YouTube · {n} de {total}                                                                 |
| `imp.job.review` / `.one`                                 | Tenemos dudas con {count} canciones / Tenemos dudas con 1 canción                                    |
| `imp.job.choose`                                          | Elegir                                                                                               |
| `imp.job.saving`                                          | Guardando la playlist…                                                                               |
| `imp.job.done` / `.one`                                   | Lista: {count} canciones / Lista: 1 canción                                                          |
| `imp.job.missing` / `.one`                                | {count} sin encontrar / 1 sin encontrar                                                              |
| `imp.job.searchFailed`                                    | Algunas no se han podido buscar                                                                      |
| `imp.job.failed`                                          | No se ha podido traer                                                                                |
| `imp.job.see`                                             | Ver                                                                                                  |
| `imp.job.cancel`                                          | Cancelar la búsqueda                                                                                 |
| `dlh.queue.title` / `.one`                                | Descargando {count} canciones / Descargando 1 canción                                                |
| `dlh.queue.failed` / `.one`                               | {count} no se han podido descargar / 1 no se ha podido descargar                                     |
| `dlh.queue.see`                                           | Ver                                                                                                  |
| `dlh.queue.sheetTitle`                                    | Tus descargas                                                                                        |
| `dlh.recent.title`                                        | Recién llegadas                                                                                      |
| `dlh.recent.seeAll`                                       | Ver todas                                                                                            |
| `dlh.otherApps`                                           | Traer una playlist de otra app                                                                       |
| `dlh.where.device` / `.drive` / `.cloud`                  | Se guardan en este móvil / Se guardan en tu Google Drive / Se guardan en tu Cloudflare               |
| `dlh.settings`                                            | Ajustes del descargador                                                                              |
| `dlh.settingsTitle`                                       | Dónde y cómo se descarga                                                                             |
| `dlh.engineProblem`                                       | El descargador tiene un problema. Abre «Ajustes del descargador» y pulsa «Actualizar».               |

Se reutilizan: `dl.retryAll`, `dl.inLibrary`, `dl.st.savedLocal`, `parcel.receive`, `common.close`, `common.cancel`, `spStart.error.*`, `spStart.action.*`, `spSend.err.notReady`, `android.download`.

Cambio en `spotifyAccess.ts`: en `spAccess.refresh.unknown`, «Descargar → ¿Vienes de Spotify?» pasa a «Descargar → Traer una playlist de otra app», en los tres idiomas. Las claves que se quedan sin usar se borran en T7.

## Tareas

Comandos siempre con `timeout` y nunca en modo watch. Ninguna tarea hace commit, push ni deploy. Funciones de menos de 50 líneas, archivos de menos de 400 y como mucho 4 niveles de anidación. CSS nuevo en archivos propios, sin tocar `styles.css`, usando las variables existentes (`--accent`, etc.).

### T1 · Textos, ayuda, logos y store de la hoja · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/i18n/importHub.ts` (nuevo), `apps/web/src/i18n/es.ts`, `apps/web/src/i18n/en.ts`, `apps/web/src/i18n/eu.ts`, `apps/web/src/i18n/spotifyAccess.ts`, `apps/web/src/help/articles/spotify.ts`, `apps/web/src/help/articles/music.ts`, `apps/web/src/components/art/AppLogos.tsx` (nuevo), `apps/web/src/stores/importHelp.ts` (nuevo), `apps/web/test/importHelpStore.test.ts` (nuevo), `docs/ESTADO.md`
- Leer como contexto: la sección Contratos, `apps/web/src/i18n/spotifyAccess.ts` (patrón), las maquetas `Importar1.dc.html` y `DescargasA.dc.html` (SVG de los logos), `apps/web/src/help/articles/types.ts` y `apps/web/test/help.test.ts`
- Qué hacer:
  - Crear `importHub.ts` con todas las claves de la tabla en en, es y eu, y añadirlo con spread en `es.ts`, `en.ts` y `eu.ts`.
  - Cambiar `spAccess.refresh.unknown` como dice Contratos.
  - `AppLogos.tsx` y `importHelp.ts`, según Contratos.
  - Ayuda, en es, en y eu:
    - Reescribir `spotify-import`. Camino principal en el móvil: abrir la playlist en Spotify → **Compartir** → **Aske Stream** → quitar las canciones que no quieras → **Descargar**. Las dudosas se eligen desde la tarjeta de **Descargar** (**Elegir**). En el ordenador: Descargar → **Traer una playlist de otra app** → pegar el enlace → **Enviar al móvil**. Si no sale Aske Stream al compartir: **Más opciones → Pegar el enlace de una playlist**. Más de 100 canciones o «Me gusta»: aviso **Traerlas todas** o **Más opciones** → [[spotify-exportify|…]]. Privada: [[spotify-public-playlist|…]]. Mantener los apartados de tiempos, «Traer las nuevas» (aclarar que las canciones que quitaste no vuelven) y «Si algo falla». Añadir que, si compartes una playlist que ya trajiste, la app pregunta si quieres **Traer solo las nuevas** o **Crear otra**.
    - Revisar `spotify-exportify` y `spotify-public-playlist`: donde digan «entra en la opción de Spotify», poner la ruta nueva (Descargar → Traer una playlist de otra app → Más opciones).
    - En `share-to-aske` (`music.ts`): título «Compartir → Aske Stream desde YouTube o Spotify». Añadir que de Spotify valen playlists (no canciones sueltas, álbumes ni artistas) y enlazar `[[spotify-import|…]]`.
    - Los nombres de botón citados deben coincidir con los textos de la tabla en cada idioma.
  - En `docs/ESTADO.md`, en «En curso», una línea: «Traer playlists compartiendo + Descargar rediseñado: en local, sin publicar».
- TDD: sí (store). Escribe primero el test de `useImportHelp`: empieza cerrado, `show()` abre y `hide()` cierra.
- Criterios de aceptación:
  - [ ] El test del store, el de paridad i18n y los de ayuda (enlaces e idiomas) en verde.
  - [ ] No queda ningún «¿Vienes de Spotify?» ni su traducción en `apps/web/src` (`grep -rn "Vienes de Spotify" apps/web/src` vacío).
  - [ ] `typecheck` de web en verde.
- Verificación: `timeout 300 npx vitest run test/importHelpStore.test.ts test/i18n.test.ts test/help.test.ts --root apps/web && timeout 300 npm run typecheck -w @aske/web`

### T2 · Lógica pura: resumen de la cola, link pegado, selección e importación · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/downloads/queueSummary.ts` (nuevo), `apps/web/src/share/pastedLink.ts` (nuevo), `apps/web/src/spotify/pick.ts` (nuevo), `apps/web/src/spotify/jobs.ts`, `apps/web/src/spotify/finish.ts`, `apps/web/src/spotify/origins.ts`, `apps/web/src/stores/spotifyImport.ts`, `apps/web/test/spotifyOrigins.test.ts`, `apps/web/test/queueSummary.test.ts` (nuevo), `apps/web/test/pastedLink.test.ts` (nuevo), `apps/web/test/spotifyPick.test.ts` (nuevo), `apps/web/test/spotifyJobs.test.ts`, `apps/web/test/spotifyImportStore.test.ts`
- Leer como contexto: la sección Contratos «Lógica pura», `apps/web/src/downloads/types.ts`, `apps/web/src/share/sharedLink.ts`, `apps/web/src/spotify/source.ts`, `apps/web/src/spotify/origins.ts` y `packages/shared/src/spotify/text.ts` (`sourceTrackKey`)
- Qué hacer: implementar las cuatro piezas de Contratos y el cambio del store: `skippedKeys` en `ImportJob`, en `add` y en `newJob` (solo si no está vacío). `jobsFor` lo pasa a todos los trabajos, también a los de refresco (los usa «Traer solo las nuevas» de la playlist ya traída). `retrySearch` lo conserva. Añadir `findImportedOrigin` en `origins.ts`. Por último, el cambio de `rememberOrigin` en `finish.ts`. No cambiar nada más del comportamiento del store.
- TDD: sí. Primero los tests y después el código.
- Criterios de aceptación:
  - [ ] `summarizeQueue`: separa activas y fallidas. `current` prefiere `downloading`. `recent` va ordenado por `finishedAt` descendente y tiene como mucho 3.
  - [ ] `routePastedText`:
    - un link de playlist de Spotify da `share`;
    - un álbum de Spotify da `share` (lo explica `RejectedSheet`);
    - un vídeo de YouTube da `share` en nativo y `search` en la web;
    - texto vacío o sin link da `invalid`.
  - [ ] `pickTracks`: los índices son sobre la lista aplanada. Se descartan las partes vacías. `skippedKeys` contiene exactamente las desmarcadas, sin duplicados. Se conservan `sourceUrl` y `maybeTruncated`.
  - [ ] `importCardState` cubre los 6 casos, incluido `done` con `summary === null`, que da `failed`.
  - [ ] Store: `add(items, { skippedKeys })` guarda las claves en el trabajo. Al terminar, el origen las incluye en `handledKeys`, así que un refresco posterior no vuelve a traer esas canciones.
  - [ ] `findImportedOrigin`:
    - encuentra el origen aunque el enlace traiga `?si=…` o una forma distinta del mismo id;
    - devuelve `null` si la playlist ya no existe o si `sourceUrl` está vacío;
    - con varios orígenes, devuelve el más reciente.
  - [ ] Store: `add(items, { refreshOf, skippedKeys })` añade a la playlist existente solo las canciones nuevas no desmarcadas. Las desmarcadas quedan en `handledKeys`.
  - [ ] Los tests existentes de `spotifyImportStore`, `spotifyOrigins` y `spotifyJobs` siguen en verde.
- Verificación: `timeout 300 npx vitest run test/queueSummary.test.ts test/pastedLink.test.ts test/spotifyPick.test.ts test/spotifyJobs.test.ts test/spotifyImportStore.test.ts test/spotifyOrigins.test.ts --root apps/web && timeout 300 npm run typecheck -w @aske/web`

### T3 · Hoja «Trae tu música», Más opciones, pegar enlace y bienvenida · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/importHelp/ImportHelpSheet.tsx` (nuevo), `apps/web/src/components/importHelp/MoreOptions.tsx` (nuevo), `apps/web/src/components/importHelp/PasteLink.tsx` (nuevo), `apps/web/src/importHelp.css` (nuevo), `apps/web/src/views/WelcomeView.tsx`, `apps/web/src/App.tsx`
- Leer como contexto: las maquetas `Importar1.dc.html` y `Importar3.dc.html`, `apps/web/src/components/Sheet.tsx`, `apps/web/src/components/HelpSheet.tsx` (`HelpButton`), `apps/web/src/components/spotify/steps/LinkStep.tsx` (`LinkField`, el patrón de pegar desde el portapapeles), `apps/web/src/stores/importHelp.ts`, `apps/web/src/share/pastedLink.ts`, `apps/web/src/components/art/AppLogos.tsx` y Contratos
- Qué hacer:
  - `ImportHelpSheet`: un `Sheet` con `label` = `imp.sheet.label`. Tiene dos vistas internas, `main` y `more`, y al cerrar vuelve a `main`.
    - Móvil (`isNative`): `AppLogos size={52}`, el título, los pasos 1-3 en círculos numerados (las partes `Bold` en `<strong>`), `onlyPlaylists`, el botón principal «Entendido» (`hide`) y el enlace subrayado `imp.sheet.more`, que abre `more`.
    - Web: `titleWeb`, el paso 1, los pasos web 2 y 3 y `<PasteLink />` justo después del paso 3. Después `onlyPlaylists`, «Entendido» y el mismo enlace a `more`.
  - `MoreOptions`: tres filas como en `Importar3`, cada una con icono lucide, título, pista y chevron.
    - «Pegar el enlace» (solo en el móvil; en la web ya está en la vista principal) despliega `<PasteLink />` dentro de la propia hoja.
    - «Me gusta o más de 100»: `hide()` y `navigate('/spotify')`.
    - «Privada»: `hide()` y `navigate('/spotify?guide=makePublic')`.
    - Al final, `HelpButton id="spotify-import"` con `imp.more.help`, y un botón de volver a `main`.
  - `PasteLink`: un `input` (`imp.paste.label` / `placeholder`), el botón «Pegar» (`navigator.clipboard.readText`; si falla, `pasteFailed`) y el botón principal «Traer». Al pulsar, `routePastedText(text, isNative)`:
    - `share` → `hide()` y `useShareIn.getState().receive(text)`;
    - `search` → `hide()` y `navigate('/download?q=…')`;
    - `invalid` → `imp.paste.invalid` en rojo, con `role="alert"`.
  - `WelcomeView`: `SpotifyEntry` pasa a ser un enlace discreto (`button.help-link` o similar, sin aspecto de botón) con `AppLogos size={20}` y `imp.welcome.link`. Se guarda el mismo pref `spotify-from-welcome`.
  - `App.tsx`:
    - montar `<ImportHelpSheet />` junto a `<ShareInSheet />`;
    - donde hoy `takeSpotifyFromWelcome()` navega a `/spotify` (Shell y `Replay`), navegar a `/download` y llamar a `useImportHelp.getState().show()`;
    - no tocar el resto.
  - Estilos en `importHelp.css`, según las maquetas: círculos numerados, filas de opciones y enlace subrayado.
- TDD: no (interfaz). La lógica está en T2.
- Criterios de aceptación:
  - [ ] Desde la bienvenida, el enlace con logos acaba en Descargar con la hoja abierta.
  - [ ] En la web, la hoja muestra el campo de pegar. Un link de Spotify abre la lista de Spotify y uno de YouTube rellena el buscador.
  - [ ] «Más opciones» lleva al archivo, a la guía de privada y a la ayuda.
  - [ ] `typecheck` y `lint`/format en verde.
- Verificación: `timeout 300 npm run typecheck -w @aske/web && timeout 300 npx prettier --check apps/web/src`

### T4 · Lista de canciones al compartir una playlist de Spotify · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/share/ShareInSheet.tsx`, `apps/web/src/components/share/SpotifyPicker.tsx` (nuevo), `apps/web/src/components/share/SpotifyPickList.tsx` (nuevo), `apps/web/src/shareIn.css`
- Leer como contexto: `apps/web/src/components/downloads/PlaylistPicker.tsx` y `PickList.tsx` (aspecto y patrón que se imitan), `apps/web/src/spotify/source.ts`, `apps/web/src/spotify/readErrors.ts`, `apps/web/src/spotify/pick.ts`, `apps/web/src/stores/spotifyImport.ts`, `apps/web/src/stores/parcel.ts` (`sendSpotify`, `spotifyProblem`), `apps/web/src/spotify/origins.ts` (`loadOrigins`, `onlyNewTracks`, `findImportedOrigin`), `apps/web/src/hub/client.ts` (`hubAvailable`), `apps/web/src/components/art/GeneratedArt.tsx` y Contratos
- Qué hacer:
  - En `ShareInSheet`, `link.kind === 'spotify'` pasa a renderizar `<SpotifyPicker key={link.text} text={link.text} onClose={clear} />`. Borrar `SpotifySheet`. `RejectedSheet` no cambia; ya usa `spAccess.share.onlyPlaylists`.
  - `SpotifyPicker`: una hoja con portal en `body`, como `PlaylistPicker`.
    - Al montarse, `readSpotifyLink(text)` (con un guardián `alive`). Mientras lee, se ve `imp.pick.reading` con spinner.
    - Si falla, muestra `errorAction(error)` en lenguaje sencillo, con su botón:
      - `guideMakePublic` → cerrar y `navigate('/spotify?guide=makePublic')`;
      - `file` → cerrar y `navigate('/spotify')`;
      - `retry` o `updateApp` → leer otra vez;
      - `guideCopyLink` → cerrar y `useImportHelp.getState().show()`.
    - Si va bien:
      - cabecera con `GeneratedArt kind="playlist"`, el nombre (de la primera parte, sin el sufijo « · N») y `imp.pick.count`;
      - si alguna parte trae `maybeTruncated`, el aviso `imp.pick.truncated` con el botón `truncatedAction` (cerrar y `navigate('/spotify')`);
      - `SpotifyPickList`: casillas por índice sobre `flattenTracks`, todas marcadas al empezar, «Todas/Ninguna» (`pick.all` / `pick.none`), contador `pick.selected` y cada fila con `GeneratedArt kind="song" size={32}` y el formato `título · artistas`;
      - la nota `imp.pick.note` y el pie con Cancelar y el botón principal.
    - Botón principal en el móvil, `imp.pick.download` con el número de marcadas: `pickTracks` y luego `useSpotifyImport.getState().add(items, { skippedKeys })`. Después, el toast `imp.pick.started` con el nombre y cerrar. Si falla, `console.error` y el toast `imp.pick.failed`, y la hoja sigue abierta.
    - Botón principal en la web, `imp.pick.send`: si `!hubAvailable()`, mostrar `spSend.err.notReady` y el enlace `android.download` (`RELEASES_URL`). Si no, `useParcel.getState().sendSpotify(items.map(i => i.playlist))` y cerrar si devuelve `true`. La `ParcelSheet` ya montada enseña el código.
    - El botón está desactivado si no hay ninguna marcada o mientras trabaja.
    - **Ya traída** (solo `isNative`): después de leer, `findImportedOrigin(await loadOrigins(), sourceUrl de la primera parte, ids de useLibrary.playlists)`. Si encuentra uno, antes de la lista se ve un aviso con `GeneratedArt` de la playlist, `imp.dup.title` y `imp.dup.text` (con el nombre actual de la playlist en la biblioteca). Tiene dos botones, cada uno con su pista:
      - «Traer solo las nuevas» (principal): se aplica `onlyNewTracks(parte, origin)` a cada parte y se enseña la lista solo con esas. Si no queda ninguna, `imp.dup.nothingNew` y solo «Cerrar». Al Descargar, `add(items, { refreshOf: origin.playlistId, skippedKeys })`.
      - «Crear otra»: la lista completa y `add` sin `refreshOf`, como en el caso normal.
      - Si leer los orígenes falla, `console.warn` y se sigue como si no estuviera traída.
    - Si ya hay otro trabajo del mismo `sourceUrl` en curso, se puede seguir igual. No hace falta bloquear.
  - Estilos mínimos en `shareIn.css`.
- TDD: no (interfaz). La selección y la importación ya están probadas en T2.
- Criterios de aceptación:
  - [ ] Compartir una playlist pública abre directamente la lista con casillas, sin pasar por `/spotify`.
  - [ ] Desmarcar una canción y pulsar Descargar crea un trabajo sin esa canción y con su clave en `skippedKeys`.
  - [ ] Con `maybeTruncated` se ve el aviso y el botón lleva al archivo.
  - [ ] Al compartir otra vez una playlist ya traída sale «Ya tienes esta playlist». «Traer solo las nuevas» añade a la existente y «Crear otra» hace una nueva.
  - [ ] Ninguna canción aparece sin dibujo al lado.
  - [ ] `typecheck` y format en verde.
- Verificación: `timeout 300 npm run typecheck -w @aske/web && timeout 300 npx prettier --check apps/web/src`

### T6 · Seguimiento de importaciones en Descargar y `/spotify` reducido al archivo · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/spotify/ImportJobsCard.tsx` (nuevo), `apps/web/src/components/spotify/ImportJobSheet.tsx` (nuevo), `apps/web/src/views/SpotifyImportView.tsx`, `apps/web/src/components/spotify/Wizard.tsx`, `apps/web/src/components/spotify/steps/StartStep.tsx`, `apps/web/src/components/spotify/steps/LinkStep.tsx` (borrar), `apps/web/src/components/send/ReceiveSheet.tsx`, `apps/web/src/spotifyRun.css`
- Leer como contexto: `apps/web/src/components/spotify/run/{ProgressStep,ReviewStep,ResultStep}.tsx`, `apps/web/src/spotify/jobs.ts` (`importCardState`), `apps/web/src/stores/spotifyImport.ts`, `apps/web/src/stores/importHelp.ts`, `apps/web/src/components/spotify/guide/SpotifyGuide.tsx`, `apps/web/src/components/Sheet.tsx` y la maqueta `DescargasA.dc.html` (estilo de tarjeta)
- Qué hacer:
  - `ImportJobsCard`: devuelve `null` si `!isNative` o si no hay trabajos. Pinta una tarjeta por trabajo con `GeneratedArt kind="playlist" size={46}`, el nombre y el texto según `importCardState` (claves `imp.job.*`). Si está buscando, añade la barra.
    - Acción principal según el estado:
      - `review`: botón «Elegir»;
      - `done` / `failed`: «Ver» y una X para cerrar (`dismiss`);
      - `waiting` / `searching`: una X con confirmación, como `confirmCancel` de `ProgressStep`.
    - Pulsar la tarjeta abre `ImportJobSheet`.
  - `ImportJobSheet({ jobId, onClose })`: un `Sheet` que sigue el trabajo vivo del store y se cierra solo si el trabajo desaparece. Según el estado:
    - `waiting`, `searching` o `saving` → `<ProgressStep job />`;
    - `review` → `<ReviewStep job onDone={onClose} />`;
    - `done` o `failed` → `<ResultStep job onListen={…} onAnother={…} />`. `onListen` hace `dismiss`, `onClose` y navega a `/playlist/ID`. `onAnother` hace `dismiss`, `onClose` y `useImportHelp.getState().show()`.
  - `SpotifyImportView` se reescribe, conservando `startImport`, `Check` y la lógica de `refresh`:
    - `?guide=T` → `SpotifyGuide topic=T` dentro de `Wizard` sin número de paso. `onDone` y `onBack` van a `/download`.
    - Si no, el flujo del archivo: `file` → `check` → en el móvil, `startImport` y luego `toast(imp.pick.started)` con el nombre de la primera playlist y `navigate('/download')`; en la web, `send` (`SendToPhoneStep`).
    - `Wizard` con `total` 2 en el móvil y 3 en la web.
    - «Atrás» desde `file` va a `/download`.
    - Se mantiene `?refresh=ID` como hoy y la limpieza de `refreshTarget` al salir.
    - Quitar `pendingLink` del uso de la vista (la acción del store puede quedarse) y quitar `JobSteps` y `Results`.
  - `Wizard`: `step` y `total` pasan a ser opcionales. Sin ellos no se muestra el contador.
  - `StartStep.tsx`: dejar solo `StepFrame` y borrar el componente `StartStep`. Borrar `LinkStep.tsx`.
  - `ReceiveSheet`: el resultado `'spotify'` navega a `/download`.
- TDD: no (interfaz). El estado de la tarjeta está probado en T2.
- Criterios de aceptación:
  - [ ] Con trabajos guardados, al reabrir la app la tarjeta sigue ahí y la búsqueda continúa (`resume` de `App.tsx`, que no cambia).
  - [ ] «Elegir» abre las dudas. Al terminarlas, la tarjeta pasa a «Guardando» y luego a «Lista».
  - [ ] «Traer las nuevas» del menú de la playlist sigue funcionando: si hay link, el trabajo aparece en la tarjeta; si no, `?refresh=` abre el archivo.
  - [ ] No quedan imports de `LinkStep` ni de `StartStep` (el componente).
  - [ ] `typecheck` y format en verde.
- Verificación: `timeout 300 npm run typecheck -w @aske/web && timeout 300 npx prettier --check apps/web/src`

### T5 · Pantalla Descargar, diseño A · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/views/DownloadView.tsx`, `apps/web/src/components/downloads/QueueSummaryCard.tsx` (nuevo), `apps/web/src/components/downloads/QueueSheet.tsx` (nuevo), `apps/web/src/components/downloads/RecentArrivals.tsx` (nuevo), `apps/web/src/components/downloads/DownloadSettingsSheet.tsx` (nuevo), `apps/web/src/components/downloads/DownloadFooter.tsx` (nuevo), `apps/web/src/components/downloads/DownloadQueue.tsx`, `apps/web/src/downloadsHome.css` (nuevo)
- Leer como contexto: la maqueta `DescargasA.dc.html`, la tabla «Dónde queda cada función actual» de este plan, `apps/web/src/downloads/queueSummary.ts`, `apps/web/src/components/downloads/{SearchPanel,EnginePanel,NetworkBanner,BatteryHint}.tsx`, `apps/web/src/components/spotify/ImportJobsCard.tsx`, `apps/web/src/stores/importHelp.ts`, `apps/web/src/components/art/AppLogos.tsx` y `apps/web/src/components/SongThumb.tsx`
- Qué hacer, siguiendo la tabla de funciones (no se puede perder ninguna):
  - `DownloadView` (móvil):
    - `Intro` y `SearchPanel`;
    - como `children` del `SearchPanel`: `<QueueSummaryCard />`, `<ImportJobsCard />` y `<RecentArrivals />`;
    - abajo, `<DownloadFooter via={sendVia} />`.
    - Quitar `SpotifyCard` y `ReceiveButton` (pasa al pie) y llevar `WherePanel` a `DownloadSettingsSheet`.
  - `DownloadView` (web): `Intro`, `SearchPanel` sin hijos, `Outbox` / `ParcelPanel` como hoy y `DownloadFooter`. Sin forma de enviar: el panel `send.needsApp` de hoy y `DownloadFooter`.
  - `QueueSummaryCard`:
    - usa `summarizeQueue`;
    - si hay activas: `NetworkBanner` y `BatteryHint` encima; tarjeta con el título `dlh.queue.title` y «Ver», la miniatura de `current` (`SongThumb`), su título, la barra y el texto de estado (`statusText` de `DownloadQueue.tsx`, exportado);
    - si hay fallidas: línea con `CircleAlert`, `dlh.queue.failed`, «Reintentar» (`retryFailed`) y «Ver»;
    - si `engine.status === 'error'`: aviso `dlh.engineProblem` con botón a `DownloadSettingsSheet` (el estado de apertura lo gestiona el pie con un callback o un estado local compartido por props desde `DownloadView`);
    - «Ver» abre `QueueSheet`.
  - `QueueSheet`: un `Sheet` con el título `dlh.queue.sheetTitle` y `<Queue />` completo.
  - `DownloadQueue.tsx`: usar `ACTIVE_STATUSES` de `queueSummary.ts` en vez de la constante local. No cambiar su comportamiento.
  - `RecentArrivals`: `recent` (3), con la cabecera `dlh.recent.title` y «Ver todas» (abre `QueueSheet`). Cada fila lleva `SongThumb`, el título y el texto `dl.inLibrary` (o `dl.st.savedLocal` si `target === 'device-only'`), más un check ámbar. Si no hay ninguna, no se pinta.
  - `DownloadFooter({ via })`:
    - el botón-enlace `AppLogos size={22}` + `dlh.otherApps` → `useImportHelp.getState().show()`;
    - en el móvil, la línea pequeña `dlh.where.*` (según `home`) · `dlh.settings` (abre `DownloadSettingsSheet`);
    - si `hubAvailable()`, `parcel.receive`, que abre `ReceiveSheet` (llevar aquí la lógica de `ReceiveButton`, incluido `pendingCode`), con `<ScreenTip id="dl-send-2" …>`.
  - `DownloadSettingsSheet`: un `Sheet` con `WherePanel` (movido tal cual, con la casilla `keepOffline` y el uso de Cloudflare) y `EnginePanel`.
  - Estilos de las maquetas en `downloadsHome.css`: tarjetas redondeadas y cabecera de sección con la acción en ámbar.
- TDD: no (interfaz). El resumen está probado en T2.
- Criterios de aceptación:
  - [ ] Cada fila de la tabla de funciones se puede comprobar en la app (fakenative o web).
  - [ ] Ya no hay tarjeta grande de Spotify. El enlace con logos abre la hoja.
  - [ ] Ninguna canción aparece sin miniatura.
  - [ ] `npm run check` en verde.
- Verificación: `timeout 1800 npm run check`

### T7 · Limpieza, test de navegador con capturas y cierre · Grupo D · Estado: HECHA

- Archivos (exclusivos): cualquiera de `apps/web/src/i18n/*` (solo para borrar claves), `apps/web/test/browser/v13_import.py` (nuevo), `apps/web/test/browser/v12_spotify.py` (borrar), `apps/web/test/browser/README.md`
- Leer como contexto: `apps/web/test/browser/README.md`, `v12_spotify.py` y `v9_095.py` (helpers), `apps/web/test/fake-native/{shareTarget,spotify}.ts` (`window.__askeFakeShare(text)` y la playlist falsa) y la sección «Comandos» de `CLAUDE.md`
- Qué hacer:
  1. Borrar las claves i18n que ya no se usan, comprobando cada una con `grep -rn "'clave" apps/web/src apps/web/test` antes de borrarla, en los tres idiomas: `spAccess.card.*`, `spAccess.welcome.*`, `spAccess.share.title/text/action`, `spStart.start.*`, `spStart.link.*` y `spStart.truncated.*`.
  2. Crear `v13_import.py`, adaptado de `v12_spotify.py`, con dos modos:
     - **Móvil** (build fakenative). Capturas en `shots/shots13/`:
       - `01-descargar` (pantalla nueva con cola y recién llegadas: descargar antes 2 canciones);
       - `02-hoja` (pulsar «Traer una playlist de otra app»);
       - `03-mas-opciones`;
       - `04-spotify-lista` (`__askeFakeShare` con el enlace público: lista con casillas);
       - desmarcar «Nothing Song» y pulsar Descargar → `05-tarjeta-buscando` (con la compuerta de búsqueda);
       - `06-dudas` (pulsar «Elegir» → elegir la dudosa);
       - `07-lista` (tarjeta «Lista» → «Ver» → resultado);
       - `08-ajustes-descargador`;
       - `09-cola-completa`;
       - enlace privado compartido → `10-privada-error`;
       - volver a compartir el enlace público → `10b-ya-la-tienes` (aviso «Ya tienes esta playlist»); pulsar «Traer solo las nuevas» y comprobar que sale `imp.dup.nothingNew`, o la lista con solo las que faltan.
       - Comprobaciones: que no se navega a `/spotify` al compartir, que cada fila de canción tiene `img` o `.gen-art` y que no hay `pageerror`.
     - **Web** (`--web`, build normal): `11-web-hoja` (campo de pegar visible). Pegar un link de YouTube → el buscador queda relleno (`12-web-youtube`).
     - **Bienvenida** (contexto limpio, móvil): `13-bienvenida` con el enlace «Traer mis playlists».
  3. Actualizar el README: `v13_import.py` en la tabla y quitar `v12_spotify.py`.
  4. Ejecutar en este orden:
     - `npm run build -w @aske/web -- --mode fakenative`, reiniciar wrangler dev, `python v13_import.py`;
     - `npm run build -w @aske/web`, reiniciar wrangler, `python v13_import.py --web`;
     - **el dist debe quedar normal, no fakenative**;
     - `timeout 1800 npm run check`;
     - reiniciar wrangler con el dist recién construido y `npm run test:e2e`.
  5. Devolver al orquestador la ruta de las capturas, para enseñárselas a Andoni antes del commit. No hacer commit.
- TDD: no (es el test de extremo a extremo en sí).
- Criterios de aceptación:
  - [ ] `v13_import.py` (móvil y web) termina con «ALL OK» y deja las capturas en `apps/web/test/browser/shots/shots13/`.
  - [ ] `npm run check` y `npm run test:e2e` en verde.
  - [ ] `apps/web/dist` construido en modo normal al terminar.
- Verificación: `timeout 1800 npm run check && npm run test:e2e` (con wrangler reiniciado)

## Riesgos / dudas abiertas

- **La web depende del Hub sin desplegar.** Leer un enlace de Spotify y enviarlo al móvil desde la web no funciona en producción hasta que se haga `hub:migrate:remote`, `deploy:hub` y `deploy` de la 0.12.0. En local y en el móvil sí funciona.
- **Decidido por Andoni:** las canciones desmarcadas no vuelven con «Traer las nuevas».
- **Decidido por Andoni:** si una playlist ya se trajo antes, se avisa «Ya tienes esta playlist» y se ofrece «Traer solo las nuevas» o «Crear otra». Solo funciona en el móvil que la trajo, porque los orígenes se guardan en él. En la web no se avisa.
- **Logos de marca.** Son aproximaciones en SVG y se usan solo para decir «funciona con». No sustituyen a la paleta ámbar. Si se prefieren los oficiales, habría que revisar sus normas de uso.
- **Java:** no hace falta ningún cambio.
- **Tamaño de `SearchPanel.tsx`** (440 líneas): no se toca. Si alguna tarea necesitara cambiarlo, debería avisar antes en vez de ampliarlo.
