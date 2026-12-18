# PLAN: 0.17 — limpiar «Problemas conocidos» + motor de reserva de YouTube + SoundCloud/Bandcamp

Fecha: 2026-12-18 · Estado: COMPLETADO

Fuera de este plan: subir versión, tag, APK y despliegues (los hace el orquestador cuando Andoni lo
pida). Hay tres fases; cada una se cierra con `npm run check` en verde antes de empezar la siguiente.

## Objetivo

1. **Fase 1 (T1-T7):** arreglar todos los fallos de «Problemas conocidos» de `docs/ESTADO.md`
   (letras, Android Auto, MEDIO, importador, seguridad BAJO y varios), sin letra a pantalla completa.
2. **Fase 2 (T8-T9):** motor de reserva de YouTube: si un cliente de YouTube falla, se prueban otros
   en silencio; solo si fallan todos se avisa con un texto sencillo (es/en/eu).
3. **Fase 3 (T10-T12):** enlaces de SoundCloud y Bandcamp (una canción, sin listas ni álbumes) al
   pegarlos en la búsqueda y con «Compartir → Aske Stream», descargados con yt-dlp en el móvil.

## Decisiones de arquitectura

- Letras: la búsqueda sigue en `lyrics/lrclib.ts` (lógica pura con tests); se sube
  `LYRICS_MATCHER_VERSION` a 3 para invalidar la caché vieja — sin tocar la UI.
- Desfase de letras por **consenso**: si varias versiones sincronizadas que caben en la duración
  coinciden en el inicio y la elegida no, se usa una del consenso — es lo único medible sin el audio.
- Android Auto: al conectarse el coche con la app cerrada, el servicio intenta abrir `MainActivity`
  (puede que Android lo bloquee en 10+); si no puede, muestra un mensaje claro y una notificación en
  el móvil que abre la app al tocarla — Android limita abrir pantallas desde segundo plano.
- Motor de reserva **en Java** (`DownloadWorker`), no en la web: así funciona con la app cerrada y
  sin dar vueltas por la cola. La web solo distingue el nuevo código `all_clients_failed`.
- El último cliente que funcionó se recuerda (SharedPreferences) y se prueba primero la próxima vez
  — evita repetir 3-4 fallos por canción mientras YouTube esté roto para el cliente por defecto.
- SoundCloud/Bandcamp: `TrackSource` pasa a `'youtube' | 'file' | 'soundcloud' | 'bandcamp'`;
  `sourceRef` = URL canónica. El job de descarga lleva `url` opcional; sin `url` todo sigue igual.
- Lista blanca de dominios (`soundcloud.com`, `m.soundcloud.com`, `on.soundcloud.com`,
  `*.bandcamp.com`) validada en la web **y** en Java — el texto compartido viene de cualquier app.
- Sin recodificar: se guarda el formato que dé yt-dlp (Opus si existe; si no, MP3/M4A tal cual).
- Worker viejo + SoundCloud/Bandcamp (decidido por Andoni): **no** se guarda como `file`; se lanza
  `ApiError('server_outdated')` y se muestra el aviso existente «Necesita actualizar tu servidor»
  (`useServerUpdate.markOutdated()`). Drive y este dispositivo no se ven afectados.
- «Enviar al móvil» desde la web **fuera** (decidido por Andoni): en la web, al pegar un enlace de
  SoundCloud/Bandcamp solo se explica, con texto sencillo (es/en/eu), que se baja desde el móvil.

## Contratos (interfaces compartidas)

### Letras (`apps/web/src/lyrics/lrclib.ts`)

```ts
export function cleanTitle(title: string): string; // ampliada, misma firma
export function cleanArtist(artist: string): string; // misma firma
/** Variantes de búsqueda en orden: [limpio+artista, sin paréntesis finales, "Artista - Título" partido…], sin repetidos. */
export function titleVariants(title: string, artist: string): { title: string; artist: string }[];
/** Índice del candidato sincronizado a usar (consenso de inicio), o -1 si no hay consenso. */
export function pickByConsensus(starts: number[], chosen: number): number;
export const LRCLIB_CLIENT = 'Aske Stream (https://github.com/Ando144/aske-stream)';
// Todas las peticiones: headers { 'Lrclib-Client': LRCLIB_CLIENT }
```

`lyrics/cache.ts`: `LYRICS_MATCHER_VERSION = 3`.

### Repair (`stores/repair.ts`)

Un id sale de `health.broken` solo cuando el job con `replaceTrackId === id` termina en `done`;
si termina en `error` o `canceled`, sigue en la lista (el aviso se mantiene).

### Motor de reserva (Java ↔ web)

- Java `PlayerClients.java` (nuevo, puro):
  ```java
  static List<String> order(String lastGood); // null = por defecto de yt-dlp; p. ej. [lastGood?, null, "tv", "web_safari", "mweb", "android_vr"] sin repetidos
  static boolean worthRetrying(String errorLine); // mismas pistas que CHANGED_HINTS de downloads/errors.ts
  ```
  Cliente no nulo → `req.addOption("--extractor-args", "youtube:player_client=" + client)`.
- Resultado de fallo cuando se agotan los clientes: `{ ok:false, code:'all_clients_failed', error:<última línea ERROR>, clientsTried:<n> }`.
- Resultado de éxito: añade `client` (string, `"default"` si fue el de yt-dlp).
- Web `downloads/types.ts`: `NativeResult.code` añade `'all_clients_failed'`; `clientsTried?: number`; `client?: string`.
- `stores/downloads.ts`: `raw = result.code === 'all_clients_failed' ? 'youtube_changed' : …` (antes de `recovery.onFailure`).
- i18n nueva (es/en/eu, archivo `i18n/ytEngine.ts`): `ytEngine.err.allClients` — «YouTube no deja
  bajar esta canción ahora mismo. Hemos probado varias formas. Lo volveremos a intentar solo; no
  tienes que hacer nada.» (adaptar en/eu).

### SoundCloud / Bandcamp

- `packages/shared/src/audioLinks.ts` (nuevo):
  ```ts
  export type AudioSite = 'soundcloud' | 'bandcamp';
  export type AudioLink =
    | { kind: 'track'; site: AudioSite; url: string /* canónica https, sin query ni hash */ }
    | { kind: 'unsupported'; site: AudioSite; what: 'playlist' | 'album' | 'profile' }
    | null;
  export function parseAudioLink(input: string): AudioLink;
  export function isAudioSiteUrl(input: string): boolean;
  export const AUDIO_LINK_MAX = 300;
  ```
  SoundCloud pista: `soundcloud.com/<user>/<slug>` (rechaza `/sets/`, `/likes`, `/tracks`, perfil
  solo); `on.soundcloud.com/<code>` se acepta como `track` tal cual (yt-dlp lo resuelve).
  Bandcamp pista: `<sub>.bandcamp.com/track/<slug>`; `/album/` → unsupported `album`.
- `packages/shared/src/index.ts`: `TrackSource = 'youtube' | 'file' | 'soundcloud' | 'bandcamp'`.
- API (`apps/api/src/lib/uploads.ts`, `routes/ingest.ts`): `z.enum(['youtube','file','soundcloud','bandcamp'])`.
- Versión mínima del Worker: `packages/shared/src/audioLinks.ts` exporta
  `export const AUDIO_SITES_MIN_SERVER = '0.17.0';`. En la web, antes de subir a Cloudflare una pista
  con `source` `soundcloud`/`bandcamp`: si `isServerOutdated(serverVersion, AUDIO_SITES_MIN_SERVER)`
  (de `@aske/shared/version`) **o** el Worker responde 400 de validación a esa subida → `markOutdated()`
  y `throw new ApiError(400, 'server_outdated', …)`; `friendlyError` ya lo traduce
  (`repair.err.serverOutdated`). Nunca se reintenta como `file`.
- i18n nueva (es/en/eu, en `i18n/downloads.ts`): `downloads.audioLink.phoneOnly` — «Las canciones de
  SoundCloud y Bandcamp se bajan desde la app del móvil. Abre Aske Stream en tu móvil y pega allí
  este enlace.» (adaptar en/eu).
- Native job (`NativeJob` y `DownloaderPlugin.queue`): `{ jobId, videoId, title?, url? }`. Con `url`:
  Java valida la lista blanca, ignora `videoId` y no usa clientes de reserva.
  `Downloader.list({ url })` acepta también URLs de la lista blanca (título y autor de una pista).
- Info de yt-dlp (`DownloadWorker.summary`): añade `thumbnail`, `webpage_url`, `extractor_key`.
- `DownloadJob` añade `source?: AudioSite` y `url?: string`; en esos jobs `videoId` = URL canónica
  (sigue siendo la clave de duplicados) y nada debe construir URLs de YouTube con él.
- `SharedLink` añade `{ kind: 'audio'; site: AudioSite; url: string }` y `blocked.reason` añade
  `'audioList'`.

## Tareas

### FASE 1 — fallos conocidos

### T1 · Letras: mejor búsqueda, consenso y cabecera · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/lyrics/lrclib.ts`, `apps/web/src/lyrics/cache.ts`,
  `apps/web/test/lrclib.test.ts`, `apps/web/test/lyricsCache.test.ts`
- Leer como contexto: `apps/web/src/stores/lyrics.ts`, `apps/web/src/lyrics/lrc.ts`
- Qué hacer:
  - `cleanTitle`: quitar también `(Official Video)`, `[Official Music Video]`, `(Lyrics)`,
    `(Video Oficial)`, `(Videoclip Oficial)`, `(Letra)`, `(Audio Oficial)`, `(Visualizer)`,
    `(Live)`/`(En directo)` **no** (es otra versión), `(feat. X)`/`(ft. X)`/`(with X)` entre
    paréntesis o corchetes, `- Remastered 2011`, `- Radio Edit` al final, emojis y comillas tipográficas
    alrededor del título. `Artista - Título` en el título: si el artista coincide (normalizado),
    quitarlo del título.
  - `titleVariants`: lista sin repetidos para probar en orden con `/get` y `/search` (como máximo 3
    variantes para no saturar LRCLIB; parar en cuanto haya una sincronizada válida).
  - Consenso de desfase: tras `/get` sincronizado, hacer igualmente `/search` (una vez) y con los
    candidatos sincronizados dentro de la tolerancia de duración calcular el inicio de la primera
    línea con texto; si ≥ 2 candidatos coinciden entre sí (± 1,5 s) y la elegida se separa > 2 s de
    ellos, usar el más cercano en duración del grupo de consenso (`pickByConsensus`).
  - Enviar `Lrclib-Client` en todas las peticiones. Antes, comprobar a mano que LRCLIB lo permite en
    CORS: `curl -si -X OPTIONS 'https://lrclib.net/api/get' -H 'Origin: https://aske-stream.pages.dev' -H 'Access-Control-Request-Headers: lrclib-client'`.
    Si **no** aparece en `Access-Control-Allow-Headers`, no enviarlo en el navegador y apuntarlo en la
    entrega (la web seguiría sin cabecera).
  - `LYRICS_MATCHER_VERSION = 3`.
- TDD: sí
- Criterios de aceptación:
  - [ ] Tests de `cleanTitle` con al menos 12 títulos reales raros (es/en, feat., remaster, «Official Video», `Artista - Título`).
  - [ ] Test: con un `/get` desfasado y dos candidatos de `/search` que coinciden, se devuelve uno del consenso.
  - [ ] Test: el `fetch` falso recibe la cabecera `Lrclib-Client` (si se envía).
  - [ ] Test: nunca más de 1 + 3 variantes × 2 peticiones por canción.
- Verificación: `npx vitest run test/lrclib.test.ts test/lyricsCache.test.ts test/lyricsStore.test.ts --root apps/web`

### T2 · Android Auto con la app cerrada · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/AskeAutoService.java`,
  `apps/mobile/android/app/src/main/res/values/strings.xml`, `.../res/values-es/strings.xml`,
  `.../res/values-eu/strings.xml`, `apps/mobile/android/app/src/main/AndroidManifest.xml` (solo si hace falta)
- Leer como contexto: `AutoHub.java`, `MainActivity.java`, `docs/android.md`
- Qué hacer:
  - En `childrenOf` (o `onGetRoot`), si `!isPluginAlive()`: una sola vez por conexión, intentar
    `startActivity(new Intent(this, MainActivity.class).addFlags(FLAG_ACTIVITY_NEW_TASK | FLAG_ACTIVITY_NO_ANIMATION))`
    dentro de `try/catch` (registrar con `Log.w` si falla). En cuanto el WebView arranque, el plugin
    pasa a vivo y `onPluginAliveChanged` ya refresca el árbol.
  - Si tras ~4 s el plugin sigue sin vivir: publicar una notificación en el móvil (canal existente o
    nuevo «Coche») con `PendingIntent` a `MainActivity`: «Toca aquí para usar Aske Stream en el coche».
  - El elemento del coche pasa a título + subtítulo claros (es/en/eu), p. ej. título «Aske Stream se
    está abriendo…» y, si no abre, «Abre Aske Stream en el móvil una vez» con subtítulo «Después
    podrás elegir música desde el coche». Mantener `OPEN_APP_ID` no reproducible.
  - Comprobar el permiso `POST_NOTIFICATIONS` (Android 13+): si no está concedido, no notificar.
- TDD: no
- Criterios de aceptación:
  - [ ] Compila (`gh workflow run android.yml --ref main` tras subir, lo lanza el orquestador).
  - [ ] Textos nuevos en los 3 `strings.xml`.
  - [ ] Ningún bucle: el intento de abrir se hace una vez por conexión del coche.
  - [ ] Prueba manual (Andoni, con coche o el emulador DHU): app cerrada → conectar → abre o aparece el mensaje nuevo.
- Verificación: build de CI de Android; revisión manual del código.

### T3 · Fallos MEDIO (motor, guardado, Drive, reparar) · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/downloads/engineRecoveryRunner.ts`, `apps/web/src/downloads/save.ts`,
  `apps/web/src/storage/drive/home.ts`, `apps/web/src/stores/repair.ts`,
  `apps/web/test/engineRecoveryRunner.test.ts`, `apps/web/test/repairStore.test.ts`,
  `apps/web/test/replaceDownload.test.ts`, test nuevo `apps/web/test/driveOrphan.test.ts`
- Leer como contexto: `apps/web/src/stores/serverUpdate.ts`, `apps/web/src/downloads/uploadCancels.ts`
  (importa `useServerUpdate` de forma estática), `apps/web/src/stores/downloads.ts`
- Qué hacer:
  - `installEngine`: `catch (err)` que registre (`console.warn` con el detalle, como en el resto) y
    `countError('download', { code: 'engine_update_failed' })` si ese código existe en
    `telemetry/errorCause.ts` (si no, solo registrar).
  - `save.ts`: el `import()` dinámico no ahorra nada porque `uploadCancels.ts` ya importa el store de
    forma estática; cambiar a import estático de `useServerUpdate`.
  - Drive: en cada operación de `home.ts` que sube un archivo (audio/portada) y luego llama a
    `change()`, si `change()` falla borrar el archivo recién subido (mejor esfuerzo, registrar si el
    borrado también falla) y relanzar el error original.
  - `repairAll`: no quitar los ids al encolar; quitarlos cuando el job de reemplazo termina `done`
    (suscripción a `useDownloads` o callback existente). Si `enqueue` lanza, el aviso sigue.
- TDD: sí
- Criterios de aceptación:
  - [ ] Test: fallo de `updateEngine` queda registrado y devuelve `false`.
  - [ ] Test: si falla `change()` tras subir, se llama al borrado del archivo subido.
  - [ ] Test: `repairAll` con guardado fallido mantiene el id en `broken`; con `done` lo quita.
- Verificación: `npx vitest run test/engineRecoveryRunner.test.ts test/repairStore.test.ts test/replaceDownload.test.ts test/driveOrphan.test.ts --root apps/web`

### T4 · Importador de Spotify · Grupo B · Estado: HECHA

- Archivos (exclusivos): `packages/shared/src/spotify/link.ts`, `apps/web/src/spotify/refresh.ts`,
  `apps/web/src/spotify/readErrors.ts`, `apps/web/src/spotify/finish.ts`, sus tests en
  `packages/shared/test/` y `apps/web/test/` (`spotifyReadErrors.test.ts`, `spotifyImportStore.test.ts`, nuevos si hace falta)
- Leer como contexto: `packages/shared/src/spotify/text.ts`, `packages/shared/src/spotify/types.ts`,
  `apps/web/src/spotify/origins.ts`, `apps/web/src/stores/spotifyImport.ts`
- Qué hacer:
  - `maybeTruncated`: calcularlo con el número de elementos **antes** de sanear (si el embed trae
    100 y al sanear quedan 98, sigue siendo `true`).
  - «Traer las nuevas»: si lo nuevo no cabe en la última parte (1000), lo que sobra va a una parte
    nueva `Nombre · N+1` (mismo formato que `PART_NAME`), en vez de perderse. Devolver en
    `RefreshPlan` los items extra con `playlistId: null` o el campo que use `finish.ts` para crear
    lista nueva (seguir el patrón existente de partes).
  - Aviso de partición: la suma debe contar las canciones totales de la lista original, no solo las
    partes leídas/llenas; revisar `splitNotices` y corregir con test que reproduzca el error.
- TDD: sí
- Criterios de aceptación:
  - [ ] Test: embed de 100 con 2 inválidas → `maybeTruncated: true`.
  - [ ] Test: parte con 990 + 30 nuevas → 10 a la parte actual y 20 a una parte nueva.
  - [ ] Test: aviso con 2 partes (1000 + 345) dice 1345.
- Verificación: `npx vitest run --root packages/shared` y `npx vitest run test/spotify --root apps/web`

### T5 · Seguridad BAJO · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/hub/src/lib/spotify.ts`, `apps/hub/test/spotify.test.ts`,
  `apps/web/src/hub/client.ts`, `apps/web/test/hubClient.test.ts`, `apps/web/src/spotify/source.ts`,
  `packages/shared/src/spotify/zip.ts`, su test en `packages/shared/test/`
- Leer como contexto: `packages/shared/src/spotify/text.ts` (`sanitizeSourcePlaylist`),
  `apps/web/src/native/spotify.ts`
- Qué hacer:
  - Hub `resolveShortLink`: `fetch` con `redirect: 'manual'`, seguir como máximo 5 saltos y solo a
    hosts `spotify.link`, `*.spotify.link`, `open.spotify.com`, `spotify.app.link`; cualquier otro →
    `notFound()`. Solo `https:`.
  - Web `hub/client.ts`: sanear en el cliente lo que viene del Hub (playlists de Spotify y
    compartidas): pasar por `sanitizeSourcePlaylist`/límites de `LIMITS` antes de devolver.
  - Tope al HTML del embed leído en el móvil (`readOnPhone` en `source.ts`): si
    `html.length > 2 MiB` → `ReadFailure('changed')` (mismo tope que el Hub, `EMBED_MAX_BYTES`).
  - `zip.ts`: rechazar (`not_zip`) entradas del directorio central con `localOffset` repetido o
    cuyos datos se solapen.
- TDD: sí
- Criterios de aceptación:
  - [ ] Test: redirección a un host ajeno → 404 `spotify_not_found`; cadena válida → id.
  - [ ] Test: respuesta del Hub con nombres de 5000 caracteres llega recortada.
  - [ ] Test: zip con dos entradas apuntando al mismo offset → `ZipError('not_zip')`.
- Verificación: `npx vitest run --root apps/hub`, `npx vitest run --root packages/shared`, `npx vitest run test/hubClient.test.ts test/spotifySource.test.ts --root apps/web`

### T6 · Varios: «Sin internet», borrado `ref/since`, caché de ocultas · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/player.ts`, `apps/api/src/lib/uploads.ts`,
  `apps/api/test/` (test de cancelación existente o nuevo), `apps/web/src/stores/offline.ts`,
  tests `apps/web/test/playlistHidden.test.ts` (o nuevo `offlineHidden.test.ts`), test de player si existe
- Leer como contexto: `apps/web/src/lib/mainLibrary.ts`, `apps/web/src/downloads/cancel.ts`,
  `apps/web/src/lib/network*` (donde esté `canUseNetwork`), `apps/web/src/i18n/playback.ts`
- Qué hacer:
  - `nothingToPlay`: decide entre «Sin internet» y «nada reproducible» con `canUseNetwork()`;
    revisar por qué da `false` con red (p. ej. usa un estado de conexión viejo o `navigator.onLine`
    falso en WebView) y usar la misma fuente que `ConnectionBanner`. Test que lo cubra.
  - API: el borrado heredado (`ref`+`since`) solo puede borrar **una** pista: la más antigua con
    `created_at` entre `since` y `since + 10 min`, vía `id = (SELECT id … ORDER BY created_at LIMIT 1)`.
    Consulta parametrizada.
  - Caché sin conexión: excluir de la rotación las canciones que solo están en playlists ocultas
    (usar el helper de `lib/mainLibrary.ts`). Las fijadas a mano no se tocan.
- TDD: sí
- Criterios de aceptación:
  - [ ] Test API: dos pistas del mismo vídeo en la ventana → solo se borra una.
  - [ ] Test: canción solo en playlist oculta no entra en `planRotation`.
  - [ ] Test: con red y nada reproducible, el aviso es `playback.nothingPlayable`.
- Verificación: `npx vitest run --root apps/api` y `npx vitest run test/playlistHidden.test.ts --root apps/web`

### T7 · Tests de navegador, CSV en Android 7-9 y ESTADO · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/test/browser/v5_fakenative.py`, `apps/web/test/browser/v7_drive.py`,
  `apps/web/test/browser/v9_095.py`, `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/TextFileSaver.java`,
  `docs/ESTADO.md`
- Leer como contexto: `apps/web/test/browser/v16_lyrics.py` (patrón `INIT_SCRIPT`), `apps/web/test/browser/README.md`
- Qué hacer:
  - Añadir a los 3 scripts el mismo `INIT_SCRIPT` que `v16_lyrics.py`
    (`localStorage.setItem('aske:stats-consent-v2', JSON.stringify('off'))`) con `add_init_script`
    en cada contexto que creen.
  - `TextFileSaver.java`: en Android 7-9 (ruta `cache/exports`), borrar al empezar cada exportación
    los archivos de `exports/` con más de 1 h, y no dejar el actual más de lo necesario.
  - `docs/ESTADO.md`: vaciar «Problemas conocidos» de lo arreglado por T1-T7 (dejar solo «letra a
    pantalla completa no hecha» como pendiente de idea, y lo que el revisor no dé por cerrado).
- TDD: no
- Criterios de aceptación:
  - [ ] `v5`, `v7` y `v9_095` pasan sin quedarse en el aviso de estadísticas (seguir el README).
  - [ ] `TextFileSaver` compila en CI.
- Verificación: ejecutar los 3 scripts según `apps/web/test/browser/README.md` (v5 con build `fakenative`, después reconstruir el normal).

### FASE 2 — motor de reserva de YouTube

### T8 · Clientes de reserva en el móvil (Java) · Grupo C · Estado: HECHA

- Archivos (exclusivos): `.../askestream/DownloadWorker.java`, `.../askestream/PlayerClients.java` (nuevo),
  `.../askestream/DownloaderPlugin.java` (solo `audioUrl`)
- Leer como contexto: `apps/web/src/downloads/errors.ts` (pistas `CHANGED_HINTS`), `DownloadQueue.java`
- Qué hacer:
  - `PlayerClients` según el contrato; guardar/leer el último bueno en SharedPreferences
    (`aske_downloader`, clave `last_player_client`).
  - `DownloadWorker.run`: bucle sobre `PlayerClients.order(lastGood)`; si falla con un error que
    `worthRetrying` y no es de red ni de vídeo no disponible, borrar la carpeta y probar el
    siguiente. Cancelación corta el bucle. Éxito → guardar cliente y añadir `client` al resultado.
    Todos fallan → `code: 'all_clients_failed'`, `clientsTried`. Cada función < 50 líneas.
  - `audioUrl`: mismo orden de clientes (máx. 3 intentos para que escuchar antes de bajar no tarde).
- TDD: no (no hay infraestructura de tests Java; la lógica se mantiene en `PlayerClients`, pequeña)
- Criterios de aceptación:
  - [ ] Un fallo del primer cliente no se ve en la web si otro funciona.
  - [ ] Errores de red o «vídeo privado» no prueban más clientes.
  - [ ] Compila en CI (`gh workflow run android.yml --ref main`).
- Verificación: CI de Android; prueba manual en móvil forzando un cliente inválido como `lastGood`.

### T9 · Motor de reserva en la web (códigos, avisos, ayuda) · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/downloads/types.ts`, `apps/web/src/downloads/errors.ts`,
  `apps/web/src/stores/downloads.ts`, `apps/web/src/i18n/ytEngine.ts`,
  `apps/web/src/help/articles/` (el artículo que explica «YouTube ha cambiado»), `apps/web/test/fake-native/downloader.ts`,
  tests `apps/web/test/downloadsStore.test.ts` y `apps/web/test/downloadErrors.test.ts` (nuevo si no existe)
- Leer como contexto: `apps/web/src/downloads/engineRecoveryRunner.ts`, `apps/web/src/telemetry/errorCause.ts`
- Qué hacer:
  - Tipos según el contrato. `all_clients_failed` entra en el flujo de recuperación existente como
    `youtube_changed` (actualizar yt-dlp, esperar…).
  - `friendlyError('all_clients_failed')` → `ytEngine.err.allClients`; texto final cuando se rinde
    usa también este texto.
  - Telemetría (solo con consentimiento, ya existente): contar `client` usado si no es `default`,
    solo si `errorCause.ts` admite añadir el código sin cambiar el Hub; si no, no contar.
  - Ayuda: un párrafo en es/en/eu: «Si YouTube cambia, la app prueba otras formas de bajar la
    canción sin que tengas que hacer nada. Solo te avisa si no funciona ninguna».
- TDD: sí
- Criterios de aceptación:
  - [ ] Test: resultado `all_clients_failed` llama a `recovery.onFailure` con `youtube_changed`.
  - [ ] Test: `friendlyError` devuelve el texto nuevo; paridad i18n y enlaces de ayuda en verde.
- Verificación: `npx vitest run test/downloadsStore.test.ts test/downloadErrors.test.ts test/engineRecoveryRunner.test.ts --root apps/web` y `npm run check`

### FASE 3 — SoundCloud y Bandcamp

### T10 · Enlaces y tipos compartidos + API · Grupo D · Estado: HECHA

- Archivos (exclusivos): `packages/shared/src/audioLinks.ts` (nuevo), `packages/shared/test/audioLinks.test.ts` (nuevo),
  `packages/shared/src/index.ts`, `packages/shared/package.json` (exports si hace falta),
  `apps/api/src/lib/uploads.ts`, `apps/api/src/routes/ingest.ts`, test API de ingest,
  `apps/web/src/storage/drive/doc.ts` (si valida `source`) y su test
- Leer como contexto: `packages/shared/src/youtube.ts` (`youtubeVideoId`, estilo), `apps/web/src/share/sharedLink.ts`
- Qué hacer: implementar `parseAudioLink`/`isAudioSiteUrl` según contrato (solo `https`/`http`,
  host exacto en la lista blanca, recortar a `AUDIO_LINK_MAX`, quitar query y hash, minúsculas en
  host); exportar `AUDIO_SITES_MIN_SERVER = '0.17.0'`; ampliar `TrackSource` y los `z.enum` de la
  API (el Worker viejo seguirá respondiendo 400 a esos valores: es lo que la web usa para pedir
  actualizar, ver T12); Drive acepta los nuevos `source`.
- TDD: sí
- Criterios de aceptación:
  - [ ] Tests: pistas válidas de ambos sitios; sets/álbumes/perfiles → `unsupported`; hosts falsos
        (`soundcloud.com.evil.io`, `bandcamp.com@evil.io`) → `null`.
  - [ ] Test API: subir con `source: 'soundcloud'` funciona; valor desconocido → 400.
  - [ ] `AUDIO_SITES_MIN_SERVER` exportado y exportable desde `@aske/shared`.
- Verificación: `npx vitest run --root packages/shared`, `npx vitest run --root apps/api`

### T11 · Descarga por URL en el móvil (Java) · Grupo D · Estado: HECHA

- Archivos (exclusivos): `.../askestream/DownloaderPlugin.java` (`queue`, `list`), `.../askestream/DownloadQueue.java`,
  `.../askestream/DownloadWorker.java`, `apps/web/src/native/downloader.ts`, `apps/web/test/fake-native/downloader.ts`
- Leer como contexto: `PlayerClients.java` (de T8), contrato «SoundCloud / Bandcamp»
- Qué hacer:
  - `DownloadQueue.Job` con campo `url` (persistido en disco; jobs viejos sin `url` siguen igual).
  - `queue`: si viene `url`, validar con una función Java `AudioSites.isAllowed(url)` (puede ir
    dentro de `DownloadWorker` como método estático) y máx. 300 caracteres; si no, exigir `videoId` como hoy.
  - `buildRequest`: con `url` usar esa URL, `-f bestaudio[acodec=opus]/bestaudio` y sin clientes de
    YouTube. `summary` añade `thumbnail`, `webpage_url`, `extractor_key`.
  - `list`: aceptar URL de la lista blanca para leer título/autor de una pista.
  - Tipos TS de `native/downloader.ts` y el falso: `url?` en el job; `thumbnail?`, `webpage_url?`, `extractor_key?` en la info.
- TDD: no (Java); el falso de TS debe imitar el comportamiento.
- Criterios de aceptación:
  - [ ] Job sin `url` funciona igual que antes (incluido el motor de reserva de T8).
  - [ ] URL fuera de la lista blanca → `reject`.
  - [ ] Compila en CI.
- Verificación: CI de Android; `npm run check`.

### T12 · Pegar y compartir enlaces de SoundCloud/Bandcamp (web) · Grupo E · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/share/sharedLink.ts`, `apps/web/src/components/share/ShareInSheet.tsx`,
  `apps/web/src/components/downloads/SearchPanel.tsx`, `apps/web/src/stores/downloads.ts`,
  `apps/web/src/downloads/types.ts`, `apps/web/src/downloads/save.ts`, `apps/web/src/i18n/share.ts`,
  `apps/web/src/i18n/downloads.ts`, artículo de ayuda de descargas en `apps/web/src/help/articles/`,
  `apps/web/test/sharedLink.test.ts`, `apps/web/test/downloadsStore.test.ts`, `docs/ESTADO.md`, `docs/v2/architecture.md`
- Leer como contexto: `packages/shared/src/audioLinks.ts`, `apps/web/src/native/downloader.ts`,
  `packages/shared/src/youtube.ts` (`metadataFromYoutube`), `apps/web/src/components/art/`
- Qué hacer:
  - `parseSharedText`: detectar enlaces de audio (`kind: 'audio'`) y listas/álbumes (`blocked`,
    `reason: 'audioList'`) con texto claro: «Aske Stream solo baja canciones sueltas de SoundCloud y
    Bandcamp, no listas ni álbumes».
  - `ShareInSheet` y `SearchPanel`: mostrar la canción (título/autor vía `Downloader.list({url})`,
    con dibujo ámbar si no hay miniatura) y botón «Bajar». En la web (no nativa) **no** hay botón
    «Bajar» ni «Enviar al móvil» para estos enlaces: solo el texto `downloads.audioLink.phoneOnly`
    con el dibujo ámbar al lado. No tocar `stores/send.ts` ni el Hub.
  - `enqueue`/`enqueueUrl`: aceptar `{ source, url }`; `videoId` = URL canónica; duplicados por
    `source` + `sourceRef`. Revisar todos los usos de `videoId` que construyen URLs/miniaturas de
    YouTube (Outbox, repair, «Bajar otra vez», notificación) y saltarlos cuando `source` no es YouTube.
  - `save.ts`: `source`/`sourceRef` correctos, portada desde `info.thumbnail` (descargada en el
    móvil, mismo tratamiento `squareJpeg`), formato tal cual. Worker viejo (contrato «Versión mínima
    del Worker»): con hogar Cloudflare y `source` SoundCloud/Bandcamp, si `serverVersion` es menor que
    `AUDIO_SITES_MIN_SERVER` o la subida devuelve 400 de validación → `markOutdated()` y error
    `server_outdated` (aviso «Necesita actualizar tu servidor»). Nunca guardar como `file`.
  - Ayuda (es/en/eu) y textos en los 3 idiomas. Actualizar `docs/ESTADO.md` y la tabla de fases de
    `docs/v2/architecture.md` (motor de reserva + SoundCloud/Bandcamp).
- TDD: sí (parseo y cola); no en la parte visual
- Criterios de aceptación:
  - [ ] Tests de `parseSharedText` con textos de la app de SoundCloud y de Bandcamp reales.
  - [ ] Test: encolar una pista de SoundCloud manda `url` al nativo y no usa URLs de YouTube.
  - [ ] Test: guardar una pista de SoundCloud en Cloudflare con Worker 0.16.x (o 400 de validación)
        → error `server_outdated`, `markOutdated()` llamado y ninguna subida con `source: 'file'`.
  - [ ] Test/manual: en la web (no nativa) un enlace de Bandcamp muestra `downloads.audioLink.phoneOnly`
        y ningún botón de bajar ni de enviar al móvil.
  - [ ] Paridad i18n y enlaces de ayuda en verde; `npm run check` en verde.
  - [ ] Manual (Andoni): compartir desde la app de SoundCloud y pegar un enlace de Bandcamp en el móvil.
- Verificación: `npx vitest run test/sharedLink.test.ts test/downloadsStore.test.ts --root apps/web`, `npm run check`, `npm run test:e2e`

## Orden y paralelismo

- A: T1, T2, T3 → B: T4, T5, T6 → C: T7, T8, T9 → D: T10, T11 → E: T12.
- Choques de archivos evitados: `DownloadWorker.java` lo tocan T8 (C) y T11 (D); `stores/downloads.ts`
  y `downloads/types.ts` T9 (C) y T12 (E); `fake-native/downloader.ts` T9 (C) y T11 (D);
  `DownloaderPlugin.java` T8 (C, `audioUrl`) y T11 (D); `docs/ESTADO.md` T7 (C) y T12 (E).

## Riesgos / dudas abiertas

- Sin dudas pendientes para Andoni. Quien no actualice su Worker no podrá guardar en Cloudflare
  canciones de SoundCloud/Bandcamp hasta hacerlo (decidido; el aviso se lo pide).
- Android Auto: Android 10+ puede bloquear abrir la app desde segundo plano; si pasa, queda el
  mensaje claro y la notificación. Solo se puede comprobar en coche real o con DHU.
- `Lrclib-Client` puede no estar permitido por CORS en LRCLIB; T1 lo comprueba y, si no, no se envía
  desde el navegador.
- Los nombres de clientes de YouTube cambian con yt-dlp; la lista vive en un solo sitio
  (`PlayerClients`) para cambiarla fácil. Revisarla al actualizar yt-dlp.
- Bandcamp sirve MP3 de 128 kbps: se guarda tal cual (no hay Opus); SoundCloud puede dar Opus o MP3.
- Java sin tests automáticos: T2, T8 y T11 dependen del CI de Android y de prueba manual en móvil.
