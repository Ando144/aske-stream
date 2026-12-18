# PLAN: 0.16 fase 3 — letras con LRCLIB (D3) + Android Auto (D4)

Fecha: 2026-12-18 · Estado: COMPLETADO

Fuera de este plan: subir versión, tag, APK y despliegues (los hace el orquestador cuando Andoni lo
pida). Cambia Java: antes del tag, `gh workflow run android.yml --ref main` (el Linux de Andoni no
compila Android). La prueba real de Android Auto (coche o DHU) la hace Andoni.
Decisiones ya tomadas por Andoni (2026-12-18): alcance D3 + D4 completos; TDD por tarea;
verificación `check` + `test:e2e` + test de navegador de letras; artículo con «Fuentes desconocidas».

| Fase | Mejoras                                                   | Versión | Estado                 |
| ---- | --------------------------------------------------------- | ------- | ---------------------- |
| 1    | 1 música en otro dispositivo · 2 copia en archivo         | 0.15    | HECHA (`16e7d7b`)      |
| 2    | 4 MEDIO de la fase 1 · 3 descargas rotas · 4 YouTube roto | 0.15    | HECHA (`6127a15`)      |
| 3    | 5 letras con LRCLIB · 6 Android Auto                      | 0.16    | **COMPLETADO** (T1-T6) |

### Hecho en fases 1-2 (resumen)

- Fase 1: copia en archivo (`backup/`, `stores/backup.ts`) y asistente «Música en otro dispositivo»
  (`components/otherDevice/`).
- Fase 2: 4 MEDIO de la fase 1 corregidos (hoja única, `mergePending`, `save_too_big`, carga perezosa);
  «Bajar otra vez» (`downloads/health.ts`, `stores/repair.ts`, `PUT /api/ingest/tracks/:id/audio`);
  YouTube roto con recuperación estable → nightly → en espera 12 h (`engineRecovery*.ts`).
  Revisor APROBADO, `check`, `test:e2e` y `v15_youtube.py` en verde. MEDIO pendientes en `docs/ESTADO.md`.

## Objetivo

Mostrar la letra de la canción que suena, sincronizada línea a línea, buscándola en LRCLIB (servicio
público y gratuito), con caché local y apagable en Ajustes (D3). Y que la app Android aparezca en
Android Auto con «Ahora suena», controles y un nivel para elegir: «Seguir escuchando», «Me gusta» y
hasta 5 playlists fijadas (D4). Sin búsqueda, radio, podcasts ni voz en el coche.

## Decisiones de arquitectura

- D3 lógica pura separada (`lyrics/lrc.ts`, `lyrics/lrclib.ts`, `lyrics/cache.ts`) con tests; el store y la UI solo la usan — patrón de `downloads/health.ts`.
- LRCLIB: `GET https://lrclib.net/api/get` y, si 404, `GET /api/search?q=` eligiendo la de duración más cercana (±3 s) — `get` exige casi coincidencia exacta.
- Sin cabeceras propias en la petición (ni `Lrclib-Client`): una cabecera propia fuerza preflight CORS y podría romper la web; LRCLIB responde con `Access-Control-Allow-Origin: *`.
- Caché en IndexedDB, almacén nuevo `lyrics` (versión 7 de `aske`): «encontrada» no caduca; «no hay» caduca a los 7 días; errores de red no se guardan — evita repetir peticiones sin falsos «no hay».
- Nunca se piden letras de podcasts ni radio, ni con `lyricsEnabled = false` (de serie `true`) — privacidad y datos.
- El panel de letras va como tarjeta debajo de los controles del reproductor grande (no sustituye la portada) — así el título sigue con su imagen (regla del proyecto).
- D4: sesión multimedia propia en `AskeAutoService` (`MediaBrowserServiceCompat` + `MediaSessionCompat`), no la del plugin `@capgo/capacitor-media-session` — su token es privado (habría que usar reflexión) y su servicio solo existe mientras suena; la nuestra existe mientras Android Auto está conectado.
- D4: `onGetRoot` solo responde a Android Auto (`com.google.android.projection.gearhead`) y al propio paquete; al resto `null` — evita un segundo reproductor en la «reanudación multimedia» de Android 11+.
- D4: comunicación Java plugin ↔ servicio en el mismo proceso por un singleton `AutoHub` (estado + oyentes) — sin AIDL ni broadcasts.
- D4: si la app (WebView) no está abierta, el coche muestra un único elemento «Abre Aske Stream en el móvil» (cadenas Android en `values`, `values-es`, `values-eu`) — el reproductor vive en la WebView y Android no deja abrir la actividad desde segundo plano.
- D4: la lógica JS (árbol de navegación, ids, mapeo de acciones) es pura en `auto/tree.ts` y `auto/sync.ts` con tests; `native/auto.ts` es un puente fino y tiene fake para `--mode fakenative`.
- D4: el árbol solo lleva texto (sin portadas por elemento): Android Auto pinta el icono de la app — mandar portadas en data URL por cada canción pesaría demasiado. «Ahora suena» sí lleva portada.
- Textos en módulos propios `i18n/lyrics.ts` e `i18n/auto.ts`, creados y registrados en una sola tarea (T2) para no chocar en `en/es/eu.ts`.

## Contratos (interfaces compartidas)

### D3 — lógica pura (T1)

```ts
// apps/web/src/lyrics/lrc.ts
export interface LrcLine {
  timeMs: number;
  text: string;
}
export function parseLrc(text: string): LrcLine[];
// - acepta [mm:ss], [mm:ss.x], [mm:ss.xx], [mm:ss.xxx] y varias marcas en una línea ([00:10.00][01:20.00]texto)
// - ignora etiquetas de metadatos ([ar:], [ti:], [al:], [by:], [length:]…) y líneas sin marca
// - aplica [offset:+/-ms] (positivo = la letra sale antes: timeMs - offset), nunca < 0
// - texto con trim(); líneas vacías se conservan con text '' (pausas); orden estable por timeMs
export function lineAt(lines: readonly LrcLine[], ms: number): number;
// índice de la última línea con timeMs <= ms; -1 antes de la primera (búsqueda binaria)

// apps/web/src/lyrics/lrclib.ts
export const LRCLIB_BASE = 'https://lrclib.net/api';
export interface LyricsQuery {
  title: string;
  artist: string;
  album: string;
  durationSec: number;
}
export interface LyricsResult {
  synced: LrcLine[] | null;
  plain: string | null;
  instrumental: boolean;
}
export class LyricsNetworkError extends Error {}
export function cleanTitle(title: string): string;
// quita (Official Video|Audio|Music Video|Lyric Video|Lyrics|Visualizer|HD|4K|Remastered…) entre () o [],
// «| …» final, «ft./feat. …» final; colapsa espacios. Nunca devuelve '' (si queda vacío, el original).
export function cleanArtist(artist: string): string;
// quita « - Topic», «VEVO» final, y lo que vaya tras « & », «, », « x », « feat. » (primer artista)
export async function fetchLyrics(
  q: LyricsQuery,
  fetchFn?: typeof fetch,
  signal?: AbortSignal,
): Promise<LyricsResult | null>;
// 1) GET /get?track_name&artist_name&album_name&duration (limpios; album_name y duration solo si hay)
//    200 → resultado; 404 → paso 2; otro status o fallo de red → throw LyricsNetworkError
// 2) GET /search?q=<título limpio> <artista limpio>; de la lista, la de |duration - durationSec| <= 3
//    más cercana; ninguna → null. (Sin durationSec válido: la primera con artista que coincida sin
//    distinguir mayúsculas, o null.)
// Respuesta LRCLIB: { syncedLyrics: string|null, plainLyrics: string|null, instrumental: boolean, duration: number, artistName: string }
// synced = parseLrc(syncedLyrics) o null si vacío; si no hay ni synced, ni plain, ni instrumental → null.

// apps/web/src/lyrics/cache.ts
export const LYRICS_MISS_TTL_MS = 7 * 24 * 3600 * 1000;
export interface CachedLyrics {
  trackId: string;
  fetchedAt: number;
  result: LyricsResult | null;
} // null = «no hay»
export function isCacheFresh(entry: CachedLyrics, now: number): boolean;
// result !== null → true; null → now - fetchedAt < LYRICS_MISS_TTL_MS
export function readLyrics(trackId: string): Promise<CachedLyrics | undefined>; // getDb().get('lyrics', id)
export function writeLyrics(entry: CachedLyrics): Promise<void>;
export function clearLyrics(): Promise<void>; // al apagar las letras en Ajustes

// apps/web/src/offline/db.ts: versión 7; `lyrics: { key: string; value: CachedLyrics }`,
// `if (oldVersion < 7) db.createObjectStore('lyrics', { keyPath: 'trackId' })`
```

### D3 — store y preferencia (T4)

```ts
// stores/prefs.ts: Prefs += lyricsEnabled: boolean (DEFAULTS true)
// stores/lyrics.ts
export type LyricsStatus =
  'idle' | 'loading' | 'synced' | 'plain' | 'instrumental' | 'none' | 'offline' | 'error';
interface LyricsState {
  trackId: string | null;
  status: LyricsStatus;
  lines: LrcLine[]; // synced
  plain: string | null; // plain
  load(trackId: string): Promise<void>;
  // no-op si trackId ya cargado/cargando; si !lyricsEnabled o track.kind === 'podcast' → 'idle'.
  // caché fresca → estado sin red; si no, !canUseNetwork() → 'offline';
  // fetchLyrics({ title, artist, album, durationSec: durationMs/1000 }) → escribe caché y estado;
  // LyricsNetworkError → 'error' (sin caché, console.warn con detalle). Ignora respuestas de una canción anterior.
  reset(): void;
}
```

### D4 — puente nativo (T3 lo crea; T5 lo usa)

```ts
// apps/web/src/native/auto.ts (registerPlugin('AskeAuto'); en web todo es no-op)
export interface AutoItem {
  id: string;
  title: string;
  subtitle?: string;
  playable: boolean;
}
export interface AutoTree {
  root: AutoItem[];
  children: Record<string, AutoItem[]>;
}
export interface AutoNowPlaying {
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  artwork?: string; /* data URL JPEG */
}
export interface AutoPlayback {
  state: 'none' | 'paused' | 'playing';
  positionMs: number;
  speed: number;
}
export type AutoAction =
  | { action: 'play' | 'pause' | 'stop' | 'next' | 'previous' }
  | { action: 'seek'; positionMs: number }
  | { action: 'playItem'; mediaId: string };
export interface AutoBridge {
  setTree(tree: AutoTree): Promise<void>;
  setNowPlaying(info: AutoNowPlaying | null): Promise<void>;
  setPlayback(p: AutoPlayback): Promise<void>;
  onAction(cb: (a: AutoAction) => void): () => void; // devuelve quitar oyente
  onConnection(cb: (connected: boolean) => void): () => void; // coche conectado (para empujar el árbol)
}
export const autoBridge: AutoBridge;
// Fake (test/fake-native/auto.ts): guarda las llamadas en window.__fakeNative.calls ('auto setTree', …)
// y expone window.__fakeAuto = { emit(action), connect(bool), tree, nowPlaying, playback }.
```

Plugin Java `AskeAuto`: métodos `setTree({tree})`, `setNowPlaying({info})` (info null = nada),
`setPlayback({state, positionMs, speed})`; eventos `action` (forma `AutoAction`) y `connection`
(`{ connected: boolean }`). Ids reservados del árbol: `root`; un hijo de `root` con `playable: false`
es carpeta (`FLAG_BROWSABLE`), con `playable: true` es reproducible (`FLAG_PLAYABLE`).

### D4 — árbol y acciones (T5)

```ts
// apps/web/src/auto/tree.ts (puro)
export const AUTO_MAX_PINNED = 5;
export const AUTO_MAX_ITEMS = 200; // por carpeta
export type AutoTarget =
  | { kind: 'resume' }
  | { kind: 'liked'; trackId: string }
  | { kind: 'playlist'; playlistId: string; trackId: string };
export function buildAutoTree(
  lib: { tracks: Record<string, LocalTrack>; playlists: Record<string, Playlist> },
  labels: { resume: string; liked: string; resumeSubtitle?: string },
): AutoTree;
// root: [ {id:'resume', title: labels.resume, playable:true} (solo si hay canciones),
//         {id:'liked', title: labels.liked, playable:false} (solo si hay me gusta),
//         hasta 5 playlists fijadas (pinnedAt != null, !hiddenFromLibrary, con canciones), orden pinnedAt asc:
//         {id:'pl:<playlistId>', title: name, playable:false} ]
// children.liked: me gusta music (no podcast) por likedAt desc → {id:'liked:<trackId>', title, subtitle: artist, playable:true}
// children['pl:<id>']: trackIds existentes en tracks → {id:'pl:<id>:<trackId>', …}; máx AUTO_MAX_ITEMS
export function parseMediaId(id: string): AutoTarget | null;

// apps/web/src/auto/sync.ts
export function startAutoSync(deps?: { bridge?: AutoBridge; now?: () => number }): () => void;
// solo isNative (si no, no hace nada). Empuja el árbol al conectar y cuando cambian tracks/playlists
// (debounce 1 s); empuja nowPlaying al cambiar la canción (radio: nombre de emisora, sin portada;
// track con portada: resolveCoverDataUrl); playback al cambiar isPlaying, al buscar (salto > 2 s) y
// cada 5 s mientras suena. Acciones: play/pause → togglePlay/pause (play solo si no suena),
// stop → pause, next/previous, seek → player.seek(positionMs/1000),
// playItem: resume → si hay currentId togglePlay (si no suena), si no reproduce el primero de me gusta;
// liked → playTracks(idsDeMeGusta, trackId, { context: { label: t('auto.liked') } });
// playlist → playTracks(playlist.trackIds filtrados, trackId, { context: { label: nombre, path: `/playlist/<id>` } }).
```

### Textos (T2 los crea; T4 y T5 los usan; es/en/eu, singulares en `.one`)

`i18n/lyrics.ts` (`lyricsEn/Es/Eu`):

- `lyrics.title` «Letra» · `lyrics.loading` «Buscando la letra…»
- `lyrics.none` «No hemos encontrado la letra de esta canción.»
- `lyrics.offline` «Sin internet no podemos buscar la letra. Cuando vuelva la conexión, aparecerá aquí.»
- `lyrics.error` «No hemos podido buscar la letra ahora. Prueba más tarde.» · `lyrics.retry` «Reintentar»
- `lyrics.instrumental` «Esta canción es instrumental: no tiene letra.»
- `lyrics.notSynced` «Esta letra no va al ritmo de la canción.»
- `lyrics.credit` «Letras de LRCLIB»
- `lyrics.setting` «Mostrar letras» · `lyrics.settingHint` «Busca la letra en LRCLIB, un servicio gratuito. Solo se envía el título, el artista, el álbum y la duración de la canción.»

`i18n/auto.ts` (`autoEn/Es/Eu`):

- `auto.resume` «Seguir escuchando» · `auto.liked` «Me gusta»

Ayuda: `lyrics` en `listen.ts` («Letras de las canciones»), `android-auto` en `android.ts`
(«Usar Aske Stream en el coche»), y una línea sobre LRCLIB en `privacy` (`privacy.ts`).

## Tareas

### T1 · D3 lógica pura de letras (LRC, LRCLIB, caché) · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/lyrics/lrc.ts`, `apps/web/src/lyrics/lrclib.ts`,
  `apps/web/src/lyrics/cache.ts`, `apps/web/src/offline/db.ts`, `apps/web/test/lrc.test.ts`,
  `apps/web/test/lrclib.test.ts`, `apps/web/test/lyricsCache.test.ts`
- Leer como contexto: sección «D3 — lógica pura» de este plan, `apps/web/src/downloads/health.ts` (estilo)
- Qué hacer: implementar exactamente el contrato. `fetchLyrics` construye las URLs con
  `URLSearchParams`, sin cabeceras propias, y pasa `signal`. En `db.ts` subir a versión 7 con el
  almacén `lyrics` (tipo `CachedLyrics` importado de `lyrics/cache.ts` con `import type`).
  `readLyrics`/`writeLyrics`/`clearLyrics` capturan errores de IndexedDB: lectura → `undefined`,
  escritura → `console.warn` y seguir (la letra se muestra igual).
- TDD: sí
- Criterios de aceptación:
  - [ ] Test `parseLrc`: marcas de 2 y 3 decimales, varias marcas por línea, metadatos ignorados, `[offset:]`, líneas vacías, orden.
  - [ ] Test `lineAt`: antes de la primera (-1), exacto en una marca, entre marcas, después de la última.
  - [ ] Test `cleanTitle`/`cleanArtist`: «Song (Official Video)», «Song [Lyrics] | Artist», «Song ft. X», «Artist - Topic», «A & B», nunca vacío.
  - [ ] Test `fetchLyrics` con `fetch` simulado: `get` 200; `get` 404 → `search` elige la más cercana dentro de ±3 s; ninguna cerca → `null`; 500 y fallo de red → `LyricsNetworkError`; instrumental.
  - [ ] Test `isCacheFresh`: encontrada siempre fresca; «no hay» fresca 7 días y caducada después.
- Verificación: `npx vitest run test/lrc.test.ts test/lrclib.test.ts test/lyricsCache.test.ts --root apps/web`

### T2 · Textos es/en/eu, ayuda y política de privacidad · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/i18n/lyrics.ts` (nuevo), `apps/web/src/i18n/auto.ts` (nuevo),
  `apps/web/src/i18n/en.ts`, `apps/web/src/i18n/es.ts`, `apps/web/src/i18n/eu.ts`,
  `apps/web/src/help/articles/listen.ts`, `apps/web/src/help/articles/android.ts`,
  `apps/web/src/help/articles/privacy.ts`, `docs/PRIVACY.md`
- Leer como contexto: `apps/web/src/i18n/repair.ts` (patrón de módulo), `apps/web/src/help/articles/types.ts`,
  `apps/web/src/help/articles/problems.ts` (estilo de artículos), sección «Textos» de este plan
- Qué hacer:
  - Crear los dos módulos con las claves de «Textos» y registrarlos con `...` en `en.ts`, `es.ts`, `eu.ts`.
  - Artículo `lyrics` (sección `listen`): en el reproductor grande, debajo de los botones, sale la
    letra y va marcando la línea que suena; tocar una línea salta a ese momento; las letras vienen de
    LRCLIB (gratuito); se envía solo título, artista, álbum y duración; se guardan en el móvil para no
    pedirlas otra vez; no hay letras para podcasts ni radio; se apaga en Ajustes → Reproducción →
    «Mostrar letras»; si no sale, puede que LRCLIB no la tenga.
  - Artículo `android-auto` (sección `android`), «Usar Aske Stream en el coche»: solo app Android; pasos
    sencillos: 1) abre Aske Stream en el móvil antes de conectar; 2) en el móvil abre Ajustes de
    Android Auto, toca muchas veces «Versión» hasta activar el modo desarrollador, menú ⋮ → «Ajustes
    para desarrolladores» → activa «Fuentes desconocidas» (Android Auto esconde las apps que no vienen
    de Google Play); 3) en el coche, abre el menú de apps y elige Aske Stream; qué se puede hacer
    («Ahora suena», pausa, siguiente, «Seguir escuchando», «Me gusta», tus 5 primeras playlists
    fijadas — fíjalas con «Fijar arriba»); qué no (buscar, radio, podcasts, voz); si sale «Abre Aske
    Stream en el móvil», ábrela y vuelve a mirar. Enlazar a `background` si encaja (los enlaces se
    validan en test).
  - `privacy.ts`: añadir un párrafo corto (es/en/eu) sobre LRCLIB y cómo apagarlo.
  - `docs/PRIVACY.md`: en «Other services the app talks to» / su equivalente en Español, un punto
    LRCLIB (lrclib.net): qué se envía (título, artista, álbum, duración; también la IP, como en toda
    petición web), cuándo (al abrir una canción en el reproductor grande con las letras activadas),
    que no se envía nada de la cuenta ni de la biblioteca, caché local, cómo apagarlo. Android Auto:
    una frase de que no envía nada a terceros (todo queda entre el móvil y el coche).
- TDD: no
- Criterios de aceptación:
  - [ ] Tests de paridad de idiomas y de enlaces entre artículos en verde.
  - [ ] Textos sin jerga, frases cortas, en los 3 idiomas.
- Verificación: `npx vitest run --root apps/web` (paridad y ayuda) y `npm run check`

### T3 · D4 servicio Android Auto (Java), puente y fake · Grupo A · Estado: HECHA

- Archivos (exclusivos):
  `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/AskeAutoService.java` (nuevo),
  `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/AskeAutoPlugin.java` (nuevo),
  `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/AutoHub.java` (nuevo),
  `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/MainActivity.java`,
  `apps/mobile/android/app/src/main/AndroidManifest.xml`,
  `apps/mobile/android/app/src/main/res/xml/automotive_app_desc.xml` (nuevo),
  `apps/mobile/android/app/src/main/res/values/strings.xml`,
  `apps/mobile/android/app/src/main/res/values-es/strings.xml` (nuevo),
  `apps/mobile/android/app/src/main/res/values-eu/strings.xml` (nuevo),
  `apps/mobile/android/app/build.gradle`, `apps/mobile/android/variables.gradle`,
  `apps/web/src/native/auto.ts` (nuevo), `apps/web/test/fake-native/auto.ts` (nuevo),
  `apps/web/vite.config.ts`, `docs/android.md`
- Leer como contexto: `node_modules/@capgo/capacitor-media-session/android/src/main/java/com/capgo/mediasession/MediaSessionService.java`
  (cómo construye estado y metadatos), `ShareTargetPlugin.java` (patrón de plugin y eventos),
  `apps/web/src/native/shareTarget.ts` y `apps/web/test/fake-native/shareTarget.ts` (patrón puente/fake),
  sección «D4 — puente nativo» de este plan
- Qué hacer:
  - Gradle: `implementation "androidx.media:media:$androidxMediaVersion"`; si `variables.gradle` no
    define `androidxMediaVersion`, añadir `androidxMediaVersion = '1.7.0'` (la misma que usa el plugin).
  - `AutoHub` (singleton, hilo principal con `Handler(Looper.getMainLooper())`): guarda el último árbol
    (`JSONObject`), nowPlaying, playback y si la WebView está viva (`pluginAlive`); oyentes
    `ServiceListener` (refrescar) y `PluginListener` (acciones y conexión).
  - `AskeAutoService extends MediaBrowserServiceCompat`: en `onCreate` crea `MediaSessionCompat`
    («AskeAuto»), callback que llama a `AutoHub.dispatch(...)` para play/pause/stop/next/previous/
    seekTo/playFromMediaId, `setSessionToken`, `setActive(true)`, avisa `connection=true`; en
    `onDestroy` `connection=false`, `release()`. `onGetRoot`: solo `com.google.android.projection.gearhead`
    o el propio paquete → `BrowserRoot("root", null)`; resto `null`. `onLoadChildren`: si la WebView no
    está viva o no hay árbol → un elemento no reproducible con `@string/auto_open_app`; si no, los
    `MediaItem` del árbol (`FLAG_BROWSABLE`/`FLAG_PLAYABLE`). Al cambiar el árbol, `notifyChildrenChanged`
    para `root` y carpetas. Metadatos: título, artista, álbum, duración y portada (decodificar data URL
    base64 a `Bitmap`, máx. 512 px; si falla, sin portada). Estado: acciones PLAY, PAUSE, PLAY_PAUSE,
    STOP, SKIP_TO_NEXT, SKIP_TO_PREVIOUS, SEEK_TO, PLAY_FROM_MEDIA_ID.
  - `AskeAutoPlugin` (`@CapacitorPlugin(name = "AskeAuto")`): `setTree`, `setNowPlaying`, `setPlayback`
    → `AutoHub`; en `load()` registra `PluginListener` (`notifyListeners("action"| "connection", …)`) y
    marca `pluginAlive`; en `handleOnDestroy` lo desmarca. Registrar en `MainActivity`.
  - Manifest: `<service android:name=".AskeAutoService" android:exported="true">` con
    `<intent-filter><action android:name="android.media.browse.MediaBrowserService"/></intent-filter>`;
    en `<application>` `<meta-data android:name="com.google.android.gms.car.application" android:resource="@xml/automotive_app_desc"/>`.
    `automotive_app_desc.xml`: `<automotiveApp><uses name="media"/></automotiveApp>`.
  - Strings `auto_open_app`: en «Open Aske Stream on your phone», es «Abre Aske Stream en el móvil»,
    eu «Ireki Aske Stream mugikorrean».
  - `native/auto.ts`: el contrato; en web (`!isNative`) todo no-op. Fake según el contrato y alias en
    `vite.config.ts` (`/^.*\/native\/auto$/`).
  - `docs/android.md`: apartado corto «Android Auto» (servicio, por qué no usa la sesión del plugin,
    «Fuentes desconocidas»).
  - Funciones Java < 50 líneas; comentarios en inglés solo para el porqué.
- TDD: no (Java sin SDK local; lo compila CI con `gh workflow run android.yml --ref main`)
- Criterios de aceptación:
  - [ ] `npm run check` en verde (tipos del puente y del fake).
  - [ ] `npm run build -w @aske/web -- --mode fakenative` compila; después reconstruir el dist normal.
  - [ ] El APK compila en CI (lo lanza el orquestador antes del tag) y Andoni lo prueba en DHU/coche.
- Verificación: `npm run check`

### T4 · D3 store, panel de letras y ajuste · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/lyrics.ts` (nuevo), `apps/web/src/stores/prefs.ts`,
  `apps/web/src/components/player/LyricsPanel.tsx` (nuevo), `apps/web/src/components/player/NowPlaying.tsx`,
  `apps/web/src/components/settings/GeneralSections.tsx`, `apps/web/src/lyrics.css` (nuevo, importado
  desde `LyricsPanel.tsx`), `apps/web/test/lyricsStore.test.ts`
- Leer como contexto: `apps/web/src/lyrics/*` (T1), `apps/web/src/components/player/Controls.tsx`
  (`usePlayer((s) => s.position)`, `seek`), `apps/web/src/stores/connectivity.ts` (`canUseNetwork`),
  `apps/web/src/components/HelpButton.tsx`, sección «D3 — store» de este plan
- Qué hacer:
  - `prefs.ts`: `lyricsEnabled` (true de serie). `stores/lyrics.ts` según el contrato.
  - `LyricsPanel` (solo si `info.kind === 'track'`, canción no podcast y `lyricsEnabled`): tarjeta con
    título «Letra» + `HelpButton id="lyrics"`; llama a `load(trackId)` al cambiar la canción.
    `synced`: caja de altura fija con scroll, línea actual (`lineAt(lines, position*1000)`) resaltada
    en ámbar y centrada con `scrollIntoView({ block: 'center', behavior: 'smooth' })` solo cuando
    cambia el índice; tocar una línea → `usePlayer.getState().seek(timeMs/1000)`; líneas vacías como «♪».
    `plain`: texto con saltos de línea + `lyrics.notSynced`. Resto de estados con su texto; `error`
    con botón `lyrics.retry`. Pie `lyrics.credit` en pequeño. Nada de `dangerouslySetInnerHTML`.
  - `NowPlaying.tsx`: `<LyricsPanel />` entre `VolumeControl` y `QueuePanel`.
  - `GeneralSections.tsx` (`PlaybackSection`): interruptor `lyrics.setting` + `lyrics.settingHint`
    como el de ahorro de datos; al apagarlo `clearLyrics()` y `useLyrics.getState().reset()`.
  - Respetar «una sola paleta ámbar» (variables CSS existentes, sin colores nuevos).
- TDD: sí (store con `fetchLyrics`, caché y conectividad simulados con `vi.mock`)
- Criterios de aceptación:
  - [ ] Test: caché fresca → no llama a `fetchLyrics`; «no hay» caducado → vuelve a buscar.
  - [ ] Test: sin red y sin caché → `offline`; `LyricsNetworkError` → `error` y no escribe caché.
  - [ ] Test: podcast o `lyricsEnabled = false` → `idle` sin pedir nada; respuesta de una canción anterior se ignora.
  - [ ] En el navegador, el panel resalta la línea que suena y tocar una línea salta a ese momento.
- Verificación: `npx vitest run test/lyricsStore.test.ts --root apps/web` y `npm run check`

### T5 · D4 árbol, sincronización con el reproductor y arranque · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/auto/tree.ts` (nuevo), `apps/web/src/auto/sync.ts` (nuevo),
  `apps/web/src/App.tsx`, `apps/web/test/autoTree.test.ts`, `apps/web/test/autoSync.test.ts`
- Leer como contexto: `apps/web/src/native/auto.ts` (T3), `apps/web/src/player/mediaSession.ts`
  (cómo saca metadatos y portada), `apps/web/src/player/types.ts`, `apps/web/src/stores/library.ts`
  (forma de `tracks`/`playlists`), sección «D4 — árbol y acciones» de este plan
- Qué hacer: implementar el contrato. `startAutoSync` se suscribe a `usePlayer` y `useLibrary`
  (con `subscribe` y comparación manual de lo que cambia), recibe el `bridge` inyectable para test
  y devuelve la función de limpieza. En `App.tsx` (`Shell`), un `useEffect` que llama una vez a
  `startAutoSync()` y limpia al desmontar. Etiquetas con `t('auto.resume')` / `t('auto.liked')`.
  Funciones < 50 líneas; `sync.ts` < 300 líneas.
- TDD: sí
- Criterios de aceptación:
  - [ ] Test `buildAutoTree`: orden y tope de 5 fijadas, sin ocultas ni vacías, sin podcasts en «Me gusta», tope de 200, sin «Me gusta» si no hay.
  - [ ] Test `parseMediaId`: los 3 tipos y basura → `null` (ids de playlist con `:` en el trackId no se confunden).
  - [ ] Test `sync` con bridge falso: `playItem` de playlist llama a `playTracks` con la lista y la canción; `pause`/`next`/`seek` llegan al reproductor; un cambio de canción empuja `nowPlaying`; al conectar empuja el árbol.
- Verificación: `npx vitest run test/autoTree.test.ts test/autoSync.test.ts --root apps/web` y `npm run check`

### T6 · Test de navegador de letras, verificación final y documentación · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/test/browser/v16_lyrics.py` (nuevo), `apps/web/test/browser/README.md`,
  `docs/ESTADO.md`, `docs/v2/architecture.md`, `docs/plan/PLAN.md` (solo estados de tareas)
- Leer como contexto: `apps/web/test/browser/v15_youtube.py` y `v9_095.py` (helpers, canción de prueba),
  `apps/web/test/browser/README.md`
- Qué hacer:
  - `v16_lyrics.py` (build `--mode fakenative`, `aske:stats-consent-v2 = "off"` en localStorage):
    interceptar `https://lrclib.net/api/**` con `page.route`: `get` → 404, `search` → lista con una
    letra sincronizada (3-4 líneas, la segunda a los 2 s) de duración igual a la canción de prueba.
    Reproducir la canción, abrir el reproductor grande: sale «Letra», la línea resaltada cambia al
    avanzar; tocar la última línea salta a su tiempo. Segunda pasada: recargar sin red simulada
    (`route.abort`) y comprobar que sale de la caché sin pedir a LRCLIB. Ajustes → Reproducción →
    apagar «Mostrar letras» → el panel desaparece y no hay más peticiones. Comprobar con
    `window.__fakeAuto` que se llamó a `auto setNowPlaying` con el título de la canción. Capturas en
    `shots/shots16/`. Fila en el README.
  - Ejecutar `npm run check`, `npm run test:e2e` (dist recién construido, reiniciar wrangler tras cada
    build) y `v16_lyrics.py`; después reconstruir el dist normal.
  - Docs: `docs/ESTADO.md` (0.16 programada: qué hay, pendiente prueba de Andoni en coche/DHU y CI
    del APK; problemas conocidos nuevos), tabla de fases de `docs/v2/architecture.md` (fila 0.16) y
    estados de este plan a HECHA / COMPLETADO.
- TDD: no
- Criterios de aceptación:
  - [ ] `npm run check`, `npm run test:e2e` y `v16_lyrics.py` en verde.
  - [ ] `docs/ESTADO.md` y `docs/v2/architecture.md` al día.
- Verificación: `npm run check`, `npm run test:e2e`, `python apps/web/test/browser/v16_lyrics.py`

Al cerrar la fase (orquestador, cuando Andoni lo pida): release 0.16.0 con `docs/releases/v0.16.0.md`;
`gh workflow run android.yml --ref main` antes del tag (cambia Java); sin cambios en hub ni API.

## Riesgos / dudas abiertas

- Riesgo: el reproductor vive en la WebView; si Android cierra la app (pausada mucho tiempo), el coche
  solo muestra «Abre Aske Stream en el móvil». El artículo lo explica.
- Riesgo: Android Auto oculta las apps que no vienen de Google Play; sin «Fuentes desconocidas» no sale.
  Cubierto por el artículo `android-auto`.
- Riesgo: con el coche conectado hay dos sesiones multimedia (la del plugin para la notificación y la
  nuestra para el coche); los botones del volante van a la nuestra y llegan igual al reproductor.
  Si en la prueba real algo se duplica, la alternativa es tomar el token del plugin por reflexión.
- Riesgo: el Java no se compila en local; el CI lo valida antes del tag y Andoni lo prueba en DHU/coche.
- Riesgo: sin cabecera `Lrclib-Client` LRCLIB no sabe qué app pregunta; es un servicio sin claves ni
  cuentas y lo acepta, pero si un día exige identificación habría que añadirla (preflight CORS).
- Riesgo: LRCLIB no tiene letras de muchas canciones de YouTube con títulos raros; `cleanTitle` ayuda
  pero habrá «No hemos encontrado la letra».

### Dudas abiertas (para Andoni)

Ninguna: alcance, verificación y TDD decididos el 2026-12-18. Las decisiones técnicas nuevas (sesión
propia para el coche, panel debajo de los controles) están en «Decisiones de arquitectura»; si Andoni
prefiere la letra a pantalla completa en lugar de la portada, sería un cambio de UI en T4.
