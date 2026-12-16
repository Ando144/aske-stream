# PLAN: Pasar playlists a Spotify / YouTube Music y aviso de las 100 canciones (0.14.0)

Fecha: 2026-12-16 · Estado: EN CURSO

Fuera de este plan: subir versión, tag, APK y despliegues (los hace el orquestador cuando Andoni lo pida).

## Objetivo

1. Desde el menú «…» de cualquier playlist (Android y web), **«Pasar a Spotify o YouTube Music»**: una hoja con
   logos donde eliges destino; la app guarda (Android) o descarga (web) un archivo CSV que se puede
   subir en TuneMyMusic, ofrece abrir tunemymusic.com y explica 3 pasos sin jerga. Antes avisa «Se pasan N de M»
   y enseña, con imagen, las que se quedan fuera. Segundo método separable: «Abrir en YouTube» (`watch_videos`).
2. Rehacer el **aviso de las 100 canciones** al leer una playlist de Spotify por enlace: dos caminos guiados,
   primero «Por YouTube Music» (TuneMyMusic → playlist de YT Music → compartirla con Aske) y debajo
   Exportify (flujo `/spotify`) para «Me gusta», privadas o muy largas.

## Decisiones de arquitectura

- **Sin APIs oficiales ni Hub**: todo pasa en el cliente; el archivo se genera con lógica pura en
  `apps/web/src/export/` — fácil de testear y sin cupos.
- **Formato del archivo: CSV con cabecera estilo Exportify** (`Track Name,Artist Name(s),Album Name,Duration (ms)`)
  — el lector de Aske (`parseExportifyCsv`) ya lo entiende (ida y vuelta testeable) y es el CSV que la gente
  sube habitualmente a TuneMyMusic. **A VERIFICAR** que TuneMyMusic lo acepta en su opción de subir archivo; la
  cabecera es una constante (`EXPORT_CSV_HEADER`) para cambiarla sin tocar nada más. UTF-8 sin BOM, CRLF.
- **Inyección de fórmulas**: un campo que empieza por `=`, `+`, `-`, `@`, tabulador o retorno de carro se prefija
  con `'` (recomendación OWASP). Todos los campos van entre comillas con `"` duplicadas; los saltos de línea
  internos se cambian por espacio. Coste asumido: un título que empiece por `-` llega como `'-…`.
- **Qué entra**: canciones (`kind !== 'podcast'`) con título no vacío, en el orden de la playlist, con títulos
  limpios de coletillas de YouTube («(Official Video)», «[Lyrics]», « - Topic» en el artista…). Las que faltan en
  la biblioteca solo se cuentan. Sin partir: más de `EXPORT_LIMITS.largeOver` (500) solo activa un aviso.
- **Textos sin cifras de TuneMyMusic**: «Es una lista muy larga: puede que TuneMyMusic te pida pagar para pasarla
  entera». El 500 es solo un umbral interno.
- **Android, guardar el archivo: hace falta Java (comprobado)**. Hoy la app no guarda ni comparte archivos: el
  WebView de Capacitor no tiene `DownloadListener` (un `<a download>` con `blob:` no hace nada) y `navigator.share`
  no existe en el WebView de Android (por eso `SharePlaylistSheet` cae a copiar). No hay `@capacitor/filesystem`
  ni `@capacitor/share`. Se añade **un método a `AskeNative`** (`saveTextFile`), sin plugins nuevos: en
  Android 10+ guarda en **Descargas** con MediaStore (sin permisos); en Android 7-9 lo pasa al menú «Compartir» del
  sistema con el `FileProvider` que ya existe. Ver duda 1 si Andoni prefiere evitar Java.
- **Abrir enlaces externos en Android: no hace falta nada nativo**. Un `<a href target="_blank" rel="noreferrer">`
  pulsado por el usuario navega dentro del WebView, `BridgeWebViewClient.shouldOverrideUrlLoading` →
  `Bridge.launchIntent` lanza `ACTION_VIEW` y se abre el navegador (o la app que reclame el enlace). Es lo que ya
  usa «Abrir Exportify» en `SpotifyGuide.tsx`. Regla: **enlaces reales `<a>`, nunca `window.open`**.
- **Web**: `Blob` + `<a download>` + `URL.revokeObjectURL` (diferido).
- **Aviso de las 100**: componente inline `TruncatedHelp` (no una hoja anidada, porque `SpotifyPicker` ya vive
  dentro de una hoja) + nuevo tema de guía ilustrada `viaYtMusic` en `SpotifyGuide`, accesible por
  `/spotify?guide=viaYtMusic`. Aske ya lee enlaces `music.youtube.com/playlist?list=…` (`isYoutubeUrl`).
- **`watch_videos` separable**: vive en sus propios archivos y en una sola línea de `ExportSheet.tsx`; quitarlo es
  borrar esa línea, sus archivos, sus claves `exp.yt.*` y su párrafo de ayuda.

## Contratos (interfaces compartidas)

### Lógica pura — `apps/web/src/export/playlistExport.ts` (T1)

```ts
import type { Playlist, Track } from '@aske/shared';

export const EXPORT_LIMITS = { largeOver: 500 } as const;
export const EXPORT_CSV_HEADER = [
  'Track Name',
  'Artist Name(s)',
  'Album Name',
  'Duration (ms)',
] as const;
export const EXPORT_MIME = 'text/csv';

export type ExportExclusion = 'podcast' | 'noTitle';
export interface ExportRow {
  trackId: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
}
export interface ExportPlan {
  total: number; // playlist.trackIds.length
  included: ExportRow[]; // playlist order, cleaned
  excluded: { trackId: string; reason: ExportExclusion }[]; // playlist order
  missing: number; // ids not found in `tracks`
  large: boolean; // included.length > EXPORT_LIMITS.largeOver
}
export function planExport(
  playlist: Pick<Playlist, 'trackIds'>,
  tracks: Readonly<Record<string, Track>>,
): ExportPlan;
export function cleanTitle(title: string): string;
export function cleanArtist(artist: string): string;
export function csvField(value: string): string; // neutralised + quoted
export function toExportCsv(rows: readonly ExportRow[]): string; // header + rows, CRLF, ends with CRLF
export function exportFileName(playlistName: string): string; // "<safe name>.csv"
```

### Entrega del archivo — `apps/web/src/export/deliver.ts` (T2)

```ts
export interface DeliveredFile {
  where: 'downloads' | 'shared' | 'browser';
  fileName: string;
}
/** Android: AskeNative.saveTextFile. Web: blob download. Throws on failure (the caller shows the error). */
export async function deliverTextFile(file: {
  fileName: string;
  mimeType: string;
  text: string;
}): Promise<DeliveredFile>;
export const EXPORT_MAX_CHARS = 2_000_000; // rejects bigger texts with Error('too_big')
```

### Puente nativo — `apps/web/src/native/askeNative.ts` (T2)

```ts
saveTextFile(options: { fileName: string; mimeType: string; text: string }):
  Promise<{ where: 'downloads' | 'shared'; fileName: string }>; // fileName = final name (Android may add " (1)")
```

El falso (`apps/web/test/fake-native/askeNative.ts`) guarda cada llamada en `window.__savedFiles` (array de
`{ fileName, mimeType, text }`) y responde `{ where: 'downloads', fileName }`.

### Constantes y rutas

- `TUNEMYMUSIC_URL = 'https://www.tunemymusic.com/'`, exportada desde
  `apps/web/src/components/spotify/guide/SpotifyGuide.tsx` junto a `EXPORTIFY_URL` (T3). T4 la importa de ahí.
- Guía nueva: `GuideTopic` incluye `'viaYtMusic'`; ruta `/spotify?guide=viaYtMusic` (T3).
- Componente `TruncatedHelp` en `apps/web/src/components/spotify/TruncatedHelp.tsx` (T3):
  `export function TruncatedHelp(props: { onLeave?(): void; onFile?(): void }): JSX.Element`.
- Hoja de exportar `apps/web/src/components/export/ExportSheet.tsx` (T4):
  `export function ExportSheet(props: { playlist: Playlist; onClose(): void })`. Calcula
  `const plan = useMemo(() => planExport(playlist, tracks), …)` y deja en su vista principal, al final, la línea
  `{/* youtube-watch */}` donde T6 inserta `<YoutubeWatchOption trackIds={plan.included.map((r) => r.trackId)} />`.
- Opción de YouTube (T6): `apps/web/src/export/youtubeWatch.ts`
  ```ts
  export const WATCH_VIDEOS_MAX = 50; // unofficial, a verificar
  export interface WatchLinks {
    links: { url: string; from: number; to: number }[];
    withoutId: number;
    duplicates: number;
  }
  export function watchVideosLinks(
    trackIds: readonly string[],
    tracks: Readonly<Record<string, Track>>,
  ): WatchLinks;
  ```
  Vídeo conocido = `track.source === 'youtube' && track.sourceRef && isVideoId(track.sourceRef)`
  (`isVideoId` de `@aske/shared/hub`). `sourceRef` lo rellena `downloads/save.ts` con `job.videoId` (YouTube y las
  traídas de Spotify, que se bajan de YouTube); en archivos importados es un hash y en Cloudflare/ingest puede ser `null`.
- Ayuda: artículo nuevo `playlist-export` (sección `music`) en `apps/web/src/help/articles/export.ts`, y artículo
  nuevo `spotify-long` («Playlists de más de 100 canciones») en `apps/web/src/help/articles/spotify.ts` (T5).
- i18n: claves de exportar con prefijo `exp.` en el archivo nuevo `apps/web/src/i18n/exportOut.ts`
  (`exportOutEn`, `exportOutEs: Record<keyof typeof exportOutEn, string>`, `exportOutEu`), enganchado en
  `en.ts`/`es.ts`/`eu.ts` (T4). Claves del aviso de las 100: `imp.trunc.*` en `i18n/importHub.ts` (T3) y
  `spGuide.viaYtMusic.*` en `i18n/spotifyGuide.ts` (T3). Singulares en `clave.one`.

## Tareas

### T1 · Lógica pura del archivo de exportación · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/export/playlistExport.ts`, `apps/web/test/playlistExport.test.ts`
- Leer como contexto: `packages/shared/src/index.ts` (`Track`, `Playlist`), `packages/shared/src/spotify/csv.ts`
  (`parseExportifyCsv`, para el test de ida y vuelta)
- Qué hacer: implementar exactamente el contrato «Lógica pura».
  - `planExport`: recorre `trackIds` en orden; id ausente → `missing++`; `kind === 'podcast'` → excluida `podcast`;
    título limpio vacío → excluida `noTitle`; si no, fila con `cleanTitle`, `cleanArtist`, `album` recortado y
    `durationMs` (0 si no es número finito positivo). Duplicados se mantienen (la playlist los tiene).
  - `cleanTitle`: recorta, quita al final grupos `(...)`/`[...]` que contengan (sin mayúsculas) `official`,
    `video`, `lyric`, `letra`, `audio`, `visualizer`, `hd`, `4k`, `mv`; colapsa espacios. Si quedara vacío, devuelve
    el original recortado.
  - `cleanArtist`: recorta, quita sufijos ` - Topic` y `VEVO` final; colapsa espacios.
  - `csvField`: saltos `\r\n|\r|\n` → espacio; si empieza por `= + - @ \t \r` → prefijo `'`; comillas → `""`;
    siempre entre comillas.
  - `toExportCsv`: cabecera `EXPORT_CSV_HEADER` (también con `csvField`), una fila por `ExportRow`, duración vacía
    si es 0, separador CRLF y CRLF final.
  - `exportFileName`: quita `\ / : * ? " < > |` y caracteres de control, colapsa espacios, recorta, máx. 80
    caracteres, sin punto inicial; vacío → `Aske Stream`; añade `.csv`.
  - Comentarios en inglés, funciones < 50 líneas.
- TDD: sí
- Criterios de aceptación:
  - [ ] `planExport` cuenta `total`, `missing`, excluye podcasts y sin título y respeta el orden.
  - [ ] `large` es `false` con 500 incluidas y `true` con 501.
  - [ ] `csvField` neutraliza `=1+1`, `+34`, `-x`, `@SUM`, tabulador y CR; escapa comillas y comas; quita saltos.
  - [ ] Ida y vuelta: `parseExportifyCsv(toExportCsv(rows), 'x.csv')` devuelve los mismos títulos y artistas
        (con artistas sin coma) y duraciones.
  - [ ] `cleanTitle('Song (Official Video)') === 'Song'`, `cleanTitle('Live (2004)')` intacto,
        `cleanArtist('Queen - Topic') === 'Queen'`.
  - [ ] `exportFileName('a/b:c*')` sin caracteres prohibidos y acaba en `.csv`; nombre vacío → `Aske Stream.csv`.
- Verificación: `npx vitest run test/playlistExport.test.ts --root apps/web`

### T2 · Guardar el archivo en Android y descargarlo en la web · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/AskeNativePlugin.java`,
  `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/TextFileSaver.java` (nuevo),
  `apps/mobile/android/app/src/main/res/xml/file_paths.xml`, `apps/web/src/native/askeNative.ts`,
  `apps/web/test/fake-native/askeNative.ts`, `apps/web/src/export/deliver.ts`, `apps/web/test/exportDeliver.test.ts`
- Leer como contexto: `AskeNativePlugin.java` (patrón `downloadUpdate`/`installUpdate`: `executor`, `FileProvider`),
  `apps/mobile/android/app/src/main/AndroidManifest.xml` (proveedor `${applicationId}.fileprovider`),
  `apps/web/src/native/platform.ts` (`isNative`)
- Qué hacer:
  - Java: `TextFileSaver` con la lógica; `AskeNativePlugin.saveTextFile(PluginCall)` valida `fileName` (no vacío,
    sin `/`, ≤ 120), `mimeType` y `text` (≤ 2 000 000 caracteres; si no, `call.reject("too_big")`) y lo ejecuta en
    `executor`.
    - API ≥ 29: `MediaStore.Downloads.EXTERNAL_CONTENT_URI` con `DISPLAY_NAME`, `MIME_TYPE`,
      `RELATIVE_PATH = Environment.DIRECTORY_DOWNLOADS`, `IS_PENDING` 1 → escribir UTF-8 → `IS_PENDING` 0; leer el
      `DISPLAY_NAME` final y resolver `{ where: "downloads", fileName }`. Si falla, borrar la fila a medias.
    - API 24-28: escribir en `cacheDir/exports/<fileName>`, URI de `FileProvider`, `Intent.ACTION_SEND` con
      `EXTRA_STREAM`, `FLAG_GRANT_READ_URI_PERMISSION`, `Intent.createChooser`, `startActivity` en el hilo principal;
      resolver `{ where: "shared", fileName }`.
    - Errores: `call.reject` con mensaje corto en inglés y `Log.e` con el detalle. Sin permisos nuevos en el manifiesto.
  - `file_paths.xml`: añadir `<cache-path name="exports" path="exports/" />`.
  - `askeNative.ts`: añadir `saveTextFile` al interfaz (contrato). Falso: guarda en `window.__savedFiles` (declara
    el tipo global en el propio archivo falso).
  - `deliver.ts`: contrato «Entrega del archivo». Nativo → `AskeNative.saveTextFile`. Web → `Blob`
    (`${mimeType};charset=utf-8`), `<a download>` añadido al `body`, `click()`, quitarlo y `revokeObjectURL` a los
    60 s; resuelve `{ where: 'browser', fileName }`. Texto mayor que `EXPORT_MAX_CHARS` → `Error('too_big')` sin llamar a nada.
  - Test `exportDeliver.test.ts` (con `vi.mock` de `../src/native/platform` y de `askeNative`): rama web crea y
    pulsa el enlace con el nombre correcto; rama nativa llama a `saveTextFile` y devuelve su resultado; `too_big`.
- TDD: no (Java sin tests; el test de `deliver.ts` se escribe junto al código)
- Criterios de aceptación:
  - [ ] Ningún plugin de Capacitor nuevo ni cambios en `apps/mobile/package.json` ni en `package-lock.json`.
  - [ ] `npm run check` pasa (tipos del interfaz, falso y `deliver.ts`).
  - [ ] El APK compila: `gh workflow run android.yml --ref main` en verde (en el Linux de Andoni no hay SDK; lo lanza
        el orquestador cuando todo el plan esté en `main`).
- Verificación: `npx vitest run test/exportDeliver.test.ts --root apps/web` y `npm run check`

### T3 · Aviso de las 100 canciones con dos caminos guiados · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/spotify/TruncatedHelp.tsx` (nuevo),
  `apps/web/src/components/spotify/guide/SpotifyGuide.tsx`, `apps/web/src/components/spotify/guide/illustrations.tsx`,
  `apps/web/src/views/SpotifyImportView.tsx`, `apps/web/src/components/share/SpotifyPicker.tsx`,
  `apps/web/src/components/spotify/steps/CheckStep.tsx`, `apps/web/src/components/importHelp/MoreOptions.tsx`,
  `apps/web/src/i18n/importHub.ts`, `apps/web/src/i18n/spotifyStart.ts`, `apps/web/src/i18n/spotifyGuide.ts`,
  `apps/web/src/importHelp.css` (estilos del aviso, reutilizando `.imp-option`)
- Leer como contexto: `apps/web/src/components/importHelp/ImportHelpSheet.tsx`, `apps/web/src/native/platform.ts`
- Qué hacer:
  - `SpotifyGuide.tsx`: exportar `TUNEMYMUSIC_URL`; cambiar `exportifyLink?: boolean` por
    `link?: 'exportify' | 'tunemymusic'` (adaptar las diapositivas existentes); añadir `textWeb?: MessageKey`
    (se usa si `!isNative`). Tema `viaYtMusic` con 5 diapositivas:
    1. web de TuneMyMusic (gratuita, no es nuestra, pasa playlists de una app a otra) + botón «Abrir TuneMyMusic»;
    2. como origen, Spotify: inicia sesión y elige la playlist;
    3. como destino, YouTube Music: inicia sesión y empieza; si es muy larga puede pedir pagar → usa el archivo (sin cifras);
    4. abre la playlist nueva en YouTube Music → Compartir → Aske Stream (web: Compartir → Copiar enlace y pégalo en
       «Traer tu música»);
    5. si Aske no puede leerla, en YouTube Music cámbiala a «Pública» o «No listada».
  - `illustrations.tsx`: el dibujo `website` hoy pinta «exportify.app»; añadir `tmmWebsite` (igual, con
    «tunemymusic.com») y, si hace falta, `transfer` (dos círculos de color genéricos con flecha, sin logos ajenos).
    Resto de diapositivas: reutilizar `login`, `shareSheet`, `public`.
  - `SpotifyImportView.tsx`: añadir `'viaYtMusic'` a `GUIDE_TOPICS`.
  - `TruncatedHelp.tsx` (contrato): plegado muestra «Puede que falten canciones: con el enlace llegan 100 como
    mucho.» y un botón «Cómo traerlas todas» (`aria-expanded`); desplegado, dos filas estilo `.imp-option`:
    1. «Por YouTube Music» + «Recomendado» + pista «Gratis con TuneMyMusic. Luego la compartes con Aske Stream.» →
       `onLeave?.()` y `navigate('/spotify?guide=viaYtMusic')`;
    2. «Con un archivo de Exportify» + pista «Para tus «Me gusta», listas privadas o muy largas.» → `onFile` si
       existe; si no, `onLeave?.()` y `navigate('/spotify')`.
  - `SpotifyPicker.tsx` (`SelectionHeader`): cambiar la barra actual por `<TruncatedHelp onLeave={onClose} />`.
  - `CheckStep.tsx`: cambiar la nota `spStart.truncated.note` por `<TruncatedHelp onFile={onBack} />` (una sola vez
    bajo la lista si alguna fila trae `maybeTruncated`, no en cada fila). Borrar `spStart.truncated.note` si queda sin uso.
  - `MoreOptions.tsx`: fila nueva «Más de 100 canciones» / «Pasándola por YouTube Music» → `go('/spotify?guide=viaYtMusic')`
    antes de la de archivo; la de archivo pasa a «Mis «Me gusta» o listas muy largas» con la pista actual.
  - Textos en es/en/eu (claves `imp.trunc.*`, `imp.more.long*`, `spGuide.viaYtMusic.*`, `spGuide.openTuneMyMusic`);
    quitar las claves `imp.pick.truncated*` que queden sin uso en los tres idiomas.
- TDD: no (interfaz; la paridad de i18n y los tipos lo cubren)
- Criterios de aceptación:
  - [ ] Con `maybeTruncated` en el selector de compartir se ve el aviso; al desplegar, las dos opciones en ese orden.
  - [ ] `/spotify?guide=viaYtMusic` muestra 5 pasos con dibujo; el paso 1 tiene un `<a target="_blank">` a TuneMyMusic.
  - [ ] Ningún texto nuevo da cifras de TuneMyMusic; ninguno tiene jerga (CSV, URL, API…).
  - [ ] Las guías `exportify` y `liked` siguen mostrando «Abrir Exportify».
  - [ ] `npm run check` pasa (paridad i18n incluida).
- Verificación: `npm run check`

### T4 · Hoja «Pasar a Spotify o YouTube Music» y entrada en el menú · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/export/ExportSheet.tsx`,
  `apps/web/src/components/export/ExportSummary.tsx`, `apps/web/src/components/export/ExportSteps.tsx`,
  `apps/web/src/exportSheet.css`, `apps/web/src/components/PlaylistMenu.tsx`, `apps/web/src/i18n/exportOut.ts`,
  `apps/web/src/i18n/en.ts`, `apps/web/src/i18n/es.ts`, `apps/web/src/i18n/eu.ts`
- Leer como contexto: `apps/web/src/export/playlistExport.ts`, `apps/web/src/export/deliver.ts`,
  `apps/web/src/components/importHelp/ImportHelpSheet.tsx` (estilo de pasos y logos), `apps/web/src/importHelp.css`,
  `apps/web/src/components/art/AppLogos.tsx`, `apps/web/src/components/Cover.tsx`, `apps/web/src/components/Sheet.tsx`,
  `apps/web/src/components/HelpSheet.tsx` (`HelpButton`), `apps/web/src/components/spotify/guide/SpotifyGuide.tsx`
  (`TUNEMYMUSIC_URL`), `apps/web/src/stores/ui.ts` (`toast`)
- Qué hacer:
  - `PlaylistMenu.tsx`: `Step` gana `'export'`; entrada «Pasar a Spotify o YouTube Music» (icono `ArrowRightLeft`)
    justo antes de `CoverItems`, solo si `playlist.trackIds.length > 0`, en Android y web (no depende del Hub).
    `step === 'export'` → `<ExportSheet playlist={playlist} onClose={onClose} />`.
  - `ExportSheet.tsx` (vista `choose` → `done`):
    - `choose`: logos (`AppLogos` 52), título, `<ExportSummary plan={plan} />`, dos botones grandes con
      `SpotifyLogo`/`YtMusicLogo` («A Spotify», «A YouTube Music»), botón deshabilitado y mensaje si
      `plan.included.length === 0`, `HelpButton id="playlist-export"`, y la línea `{/* youtube-watch */}` al final.
    - Al elegir: `deliverTextFile({ fileName: exportFileName(name), mimeType: EXPORT_MIME, text: toExportCsv(plan.included) })`;
      evitar doble pulsación; error → `console.error` + `toast(t('exp.err.save'), 'error')` (`too_big` con su texto).
    - `done`: `<ExportSteps destination where fileName />`.
  - `ExportSummary.tsx`: «Se pasan {count} de {total} canciones» (con `.one`); si hay excluidas, «Se quedan fuera»
    con cada canción en fila con `<Cover trackId hasCover size={40} />`, título y motivo («Es un podcast» / «No tiene
    título»); si son más de 20, enseñar 20 y «y {count} más». `missing > 0` → «{count} ya no están en tu
    biblioteca». `plan.large` → aviso «Es una lista muy larga: puede que TuneMyMusic te pida pagar para pasarla
    entera.»
  - `ExportSteps.tsx`: frase de dónde está el archivo según `where` («Lo hemos guardado en Descargas como «X».» /
    «Guárdalo donde quieras, por ejemplo en Archivos.» / «Se ha descargado «X».»), y 3 pasos numerados (clases
    `imp-step*`): 1) abre TuneMyMusic y elige subir un archivo; escoge «X»; 2) elige {Spotify|YouTube Music} e inicia
    sesión; 3) empieza; al acabar la playlist aparece en tu app. Botón-enlace `<a className="btn primary"
href={TUNEMYMUSIC_URL} target="_blank" rel="noreferrer">` «Abrir TuneMyMusic» y nota «TuneMyMusic es una web
    gratuita que no es nuestra». No nombrar botones exactos de TuneMyMusic (a verificar).
  - `exportOut.ts` con todas las claves `exp.*` (es/en/eu) y engancharlo en `en.ts`, `es.ts`, `eu.ts`.
  - `exportSheet.css`: solo lo que no cubra `importHelp.css`; paleta ámbar, sin colores nuevos salvo los logos.
- TDD: no (interfaz; la lógica está en T1/T2)
- Criterios de aceptación:
  - [ ] La entrada sale en el menú de una playlist con canciones (web y fakenative) y abre la hoja con logos.
  - [ ] Con un podcast en la playlist se ve «Se pasan N de M» y el podcast con su imagen en «Se quedan fuera».
  - [ ] En fakenative, pulsar «A Spotify» deja un CSV en `window.__savedFiles` y muestra los 3 pasos con el enlace.
  - [ ] En la web se descarga `<nombre>.csv`.
  - [ ] Archivos < 200 líneas, funciones < 50; `npm run check` pasa.
- Verificación: `npm run check`

### T5 · Ayuda: pasar playlists y playlists de más de 100 · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/help/articles/export.ts` (nuevo), `apps/web/src/help/articles.ts`,
  `apps/web/src/help/articles/spotify.ts`
- Leer como contexto: `apps/web/src/help/articles/types.ts`, `apps/web/src/i18n/importHub.ts` y
  `apps/web/src/i18n/spotifyGuide.ts` (nombres de botones que dejó T3), `docs/plan/PLAN.md` (textos de T4)
- Qué hacer:
  - `export.ts`: `exportArticles` con `playlist-export` (sección `music`), es/en/eu: qué hace, qué entra (sin
    podcasts ni canciones sin título), dónde queda el archivo (Android: Descargas; móviles antiguos: menú Compartir;
    web: descargas del navegador), los 3 pasos en TuneMyMusic sin nombres exactos de sus botones, aviso de listas
    muy largas (sin cifras) y que TuneMyMusic no es nuestra. Engancharlo en `articles.ts` tras `spotifyArticles`.
  - `spotify.ts`: artículo nuevo `spotify-long` (sección `music`): por qué llegan 100 como mucho con el enlace y los
    dos caminos (YouTube Music con TuneMyMusic; Exportify para «Me gusta», privadas o muy largas). Cambiar en
    `spotify-import` y `spotify-missing` las menciones a «Traerlas todas» por el nombre nuevo del botón
    («Cómo traerlas todas») y un enlace `[[spotify-long|…]]`.
- TDD: no
- Criterios de aceptación:
  - [ ] Los tres idiomas tienen el mismo contenido; el test de enlaces entre artículos pasa.
  - [ ] Ningún texto de ayuda menciona «Traerlas todas» ni cifras de TuneMyMusic.
- Verificación: `npm run check`

### T6 · «Abrir en YouTube» con `watch_videos` (separable) · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/export/youtubeWatch.ts`, `apps/web/test/youtubeWatch.test.ts`,
  `apps/web/src/components/export/YoutubeWatchOption.tsx`, `apps/web/src/components/export/ExportSheet.tsx` (solo la
  línea `{/* youtube-watch */}` y su import), `apps/web/src/i18n/exportOut.ts` (solo añadir claves `exp.yt.*`),
  `apps/web/src/help/articles/export.ts` (solo añadir un párrafo al final de cada idioma)
- Leer como contexto: `packages/shared/src/hub.ts` (`isVideoId`), `apps/web/src/downloads/save.ts` (origen de `sourceRef`)
- Qué hacer:
  - `youtubeWatch.ts` (contrato): toma los vídeos conocidos en orden, quita repetidos (cuenta `duplicates`), cuenta
    `withoutId`, y parte en bloques de `WATCH_VIDEOS_MAX`; cada enlace
    `https://www.youtube.com/watch_videos?video_ids=<id1>,<id2>,…` con `from`/`to` (1-based sobre los vídeos usados).
  - `YoutubeWatchOption.tsx`: sección secundaria «O escúchala en YouTube» con una línea que diga que es un atajo
    para escucharla allí, no una playlist guardada; un `<a className="btn" target="_blank" rel="noreferrer">` por
    bloque («Abrir en YouTube» si hay uno; «Canciones {from}–{to}» si hay varios) y, si `withoutId > 0`, «{count}
    canciones no se pueden abrir así porque no vienen de YouTube». Si no hay ningún vídeo, no se pinta nada. Icono
    `YtMusicLogo` u otro de YouTube junto al texto.
  - Párrafo de ayuda en `export.ts` (es/en/eu).
  - Para quitarla si no funciona: borrar estos archivos, la línea del `ExportSheet`, las claves `exp.yt.*` y el párrafo.
- TDD: sí
- Criterios de aceptación:
  - [ ] Sin vídeos → `links` vacío; 0 < n ≤ 50 → un enlace; 120 → tres enlaces (1–50, 51–100, 101–120).
  - [ ] Ignora `source !== 'youtube'`, `sourceRef` nulo o con forma de hash y cuenta `withoutId`; quita repetidos.
  - [ ] La URL solo lleva ids válidos separados por comas, sin espacios ni codificar las comas.
  - [ ] Comprobación manual (Andoni): en el navegador y en el móvil el enlace abre una lista con esos vídeos. Si no,
        se quita la tarea entera.
- Verificación: `npx vitest run test/youtubeWatch.test.ts --root apps/web` y `npm run check`

### T7 · Test de navegador con capturas · Grupo D · Estado: HECHA

- Archivos (exclusivos): `apps/web/test/browser/v14_export.py`
- Leer como contexto: `apps/web/test/browser/README.md`, `apps/web/test/browser/v13_import.py`,
  `apps/web/test/browser/v9_095.py` (`Network`, `set_up_phone_library`, `share`), `apps/web/test/fake-native/askeNative.ts`
- Qué hacer (mismo estilo que `v13_import.py`, capturas en `shots/shots14` o `SHOTS`):
  - Fakenative: biblioteca con una playlist que tenga canciones de YouTube y un podcast. Menú «…» → «Pasar a
    Spotify o YouTube Music» → captura; comprobar «N de M» y que cada fila de «Se quedan fuera» tiene `img` o
    `.gen-art`; pulsar «A Spotify» → leer `window.__savedFiles`: cabecera `Track Name`, una fila por canción, sin
    podcast → captura de los pasos y `href` del enlace a TuneMyMusic (no navegar). Si T6 sigue en el plan: comprobar
    el `href` de «Abrir en YouTube» con `watch_videos?video_ids=`.
  - Aviso de las 100: compartir un enlace de Spotify cuya respuesta falsa traiga `maybeTruncated: true` (ajustar el
    falso del Hub de `Network` desde este script con una ruta propia si no existe) → captura del aviso desplegado;
    «Por YouTube Music» lleva a la guía (captura del paso 1 con el enlace); en «Más opciones» de la hoja de traer
    música aparecen las filas nuevas (captura).
  - `--web` (build normal): la hoja de exportar descarga el CSV (`page.expect_download()`), y se comprueba el nombre
    y el contenido.
  - Bloquear cualquier petición a tunemymusic.com y youtube.com; nada sale de la máquina.
- TDD: no
- Criterios de aceptación:
  - [ ] Pasa en fakenative y en `--web`; capturas revisadas a ojo (ámbar, imágenes junto a cada canción, sin textos cortados).
- Verificación: build fakenative según el README, `python apps/web/test/browser/v14_export.py`; después build normal y
  `python apps/web/test/browser/v14_export.py --web`; al final reconstruir el dist normal.

## Riesgos / dudas abiertas

- **A VERIFICAR (TuneMyMusic):** que su opción de subir archivo acepta este CSV (cabecera estilo Exportify, UTF-8 sin
  BOM) y en qué paso se elige; que las playlists que crea en YouTube Music son legibles por Aske o hay que
  hacerlas públicas/no listadas; y a partir de cuántas canciones pide pagar (por eso ningún texto da cifras). Si no
  acepta el CSV, cambiar `EXPORT_CSV_HEADER` (T1) y probar otra vez; no hay que tocar la interfaz.
- **A VERIFICAR (`watch_videos`):** es no oficial; el tope de ~50 vídeos no está documentado; en Android el enlace
  puede abrirlo la app de YouTube y quizá no lo entienda. Por eso T6 es separable.
- **Java:** T2 cambia código nativo → antes del tag, `gh workflow run android.yml --ref main`. En Android 7-9 no hay
  Descargas sin permiso y se usa el menú Compartir (el usuario elige dónde guardarlo).
- **Limpieza de títulos:** quitar coletillas de YouTube mejora la búsqueda en TuneMyMusic, pero una regla demasiado
  amplia podría cortar títulos reales; los tests fijan los casos.
- **Duda 1 — cómo guardar el archivo en Android:**
  - **Un método nuevo en `AskeNative` que lo guarda en Descargas (Recomendada).** Sin plugins nuevos ni permisos; el
    usuario lo encuentra al subirlo en TuneMyMusic. Inconveniente: toca Java y obliga a compilar el APK en CI.
  - **Añadir `@capacitor/filesystem` + `@capacitor/share`.** Plugins oficiales y mantenidos; pero son dependencias
    nuevas, también requieren APK nuevo y guardar en Descargas en Android 10+ tiene sus pegas.
  - **Sin archivo en Android: copiar la lista y pegarla en TuneMyMusic.** Cero Java; pero no sabemos si TuneMyMusic
    tiene opción de pegar texto (a verificar) y es más torpe para gente no técnica.
  - Por qué la primera: es lo más sencillo para el usuario y el cambio nativo es pequeño y aislado.
- **Duda 2 — `watch_videos` con más de 50 canciones:**
  - **Varios botones de 50 en 50 («Canciones 1–50», «51–100»…) (Recomendada).** Toda la playlist llega a YouTube;
    con listas de 1000 son hasta 20 botones.
  - **Solo las 50 primeras, con aviso.** Más simple de ver; el resto se pierde.
  - Por qué la primera: no deja canciones fuera sin que el usuario pueda llegar a ellas.
