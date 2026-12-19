# PLAN: Parecidas 2 — solo nuevas, que se reproduzcan y que no se acaben (fase 14)

Fecha: 2026-12-19 · Estado: EN CURSO

## Objetivo

Arreglar la cola «parecidas a esta» tras la prueba de Andoni: (1) por defecto solo canciones
nuevas, que no estén en su biblioteca (interruptor en Ajustes para incluir las suyas); (2) que una
sugerida de YouTube aún sin descargar se reproduzca al llegar su turno o al saltar a ella, esperando
con un estado claro en vez de saltarla; (3) que las sugeridas no se acaben: reponer otras al
acercarse al final.

## Causa raíz del fallo de reproducción (investigada)

- Una sugerida de YouTube sin descargar tiene `locations: {}`. En `stores/player.ts`,
  `canPlayNow(id)` devuelve `false` (no hay `device`, ni caché, ni `cloudflare`/`drive`) y
  `sourceFor(id)` → `resolveAudio` devuelve `null`.
- `findTarget` trata ese `null` como «no se puede reproducir»: la salta, `commitSkip` muestra
  `playback.skippedUnavailable` y pasa a la siguiente canción propia. Nadie espera a la descarga.
- Mientras se resuelve, el `<audio>` sigue con la canción anterior (de ahí «ponía la canción
  anterior»): `startSource` solo cambia el `src` cuando ya hay destino.
- La descarga solo se pide cuando la sugerida entra en la ventana de 3 (`idsToPrefetch`), y en el
  móvil yt-dlp tarda de 10 a 30 s (más si hay otras descargas en la cola nativa, que es FIFO y de
  una en una). Al saltar rápido o tocar una sugerida lejana en la cola, nunca está lista.
- `v18_similar.py` no lo detectó porque el teléfono simulado descarga en ~320 ms.

## Decisiones de arquitectura

- **Sugerida pendiente = reproducible si hay red.** El reproductor pregunta a una «puerta»
  (`player/suggestionGate.ts`) que registra `stores/similar.ts`; así `stores/player.ts` no importa
  el store de parecidas ni crece mucho (ya tiene ~700 líneas).
- **Esperar, no saltar.** Al llegar a una sugerida pendiente: se para el audio anterior, se fija
  `preparingId`, se pide la descarga en ese momento y se espera (hasta 3 min). Si la descarga
  falla o se agota el tiempo, aviso claro `similar.couldNotPrepare` y se pasa a la siguiente.
  Cualquier acción del usuario (siguiente, otra lista, radio) cancela la espera con `AbortSignal`.
- **Solo nuevas por defecto** (`prefs.similarIncludeOwn = false`). Con el interruptor apagado no se
  usan canciones de la biblioteca y todas las sugeridas salen de YouTube. Con él encendido se
  mantiene la mezcla actual. En ambos casos, YouTube nunca trae canciones que ya tienes.
- **Comparación robusta** en `similar/dedupe.ts`: por id de vídeo y por clave título+artista
  normalizada (sin acentos, sin «(Official Video)», «[Lyrics]», «VEVO», «- Topic»…, y probando el
  formato de YouTube «Artista - Título»).
- **Historial de ya sonadas** (`similar-seen-v1` en kv, máximo 500): una sugerida que sonó no vuelve
  aunque ya se haya borrado su audio (15 min).
- **Reposición perezosa:** cuando quedan ≤ 2 sugeridas por sonar (y la lista tiene parecidas
  activas, `similarOn`), se piden `10 − pendientes` nuevas, sembradas con la canción actual y la
  última sugerida que sonó, y se intercalan entre las canciones propias que vienen detrás de la
  última sugerida pendiente (si ya no quedan propias, al final). Silenciosa: sin aviso si va bien;
  si falla, se reintenta como pronto 5 min después.
- **Descartado: rellenar toda la cola de golpe.** Coste estimado con una lista de 500 canciones:
  ~200 sugeridas (1 cada 2,5) → ~70 llamadas a «relacionados» de YouTube y hasta ~70 búsquedas
  (1–2 s cada una en el móvil): 1–3 min de red y batería al pulsar el botón; riesgo real de que
  YouTube limite o pida verificación, lo que también rompería las descargas con yt-dlp; casi todo
  se tira si el usuario cambia de lista o salta (se quitan al cambiar de lista); la cola de 700
  filas y los datos guardados (`player-v2`, `similar-v1`) crecen sin aportar nada. La reposición
  perezosa da la misma experiencia («no se acaban») con 1–3 llamadas cada ~25 canciones.

## Contratos (interfaces compartidas)

### `apps/web/src/similar/dedupe.ts` (nuevo, T1)

```ts
export interface SongLike {
  title: string;
  artist: string;
  sourceRef?: string | null;
}
export interface KnownSongs {
  videoIds: Set<string>;
  keys: Set<string>;
}
/** Normalised "title|artist": lowercase, no accents, no bracketed parts, no noise words. */
export function songKey(title: string, artist: string): string;
/** Keys a YouTube video may match: (title, author) and, if the title is "A - B", (B, A). */
export function videoKeys(video: { title: string; author: string }): string[];
/** Index of songs the user already has or already heard. extraVideoIds: ids with no title. */
export function knownSongs(songs: Iterable<SongLike>, extraVideoIds?: Iterable<string>): KnownSongs;
export function isKnown(
  video: { id: string; title: string; author: string },
  known: KnownSongs,
): boolean;
```

### `apps/web/src/similar/pick.ts` (T1, cambia la firma)

```ts
/** YouTube candidates new to the user, in input order; adds the picked ones to `known`. */
export function filterYoutube(
  candidates: readonly RelatedVideo[],
  known: KnownSongs,
  limit: number,
): RelatedVideo[];
```

### `apps/web/src/similar/mix.ts` (T1, añadidos)

```ts
export const REFILL_AT = 2;
/** Suggestions still to play: in queue + context after index; the current one does not count. */
export function pendingCount(p: {
  queue: readonly string[];
  context: readonly string[];
  index: number;
  suggested: readonly string[];
}): number;
export function shouldRefill(pending: number, on: boolean, busy: boolean): boolean; // on && !busy && pending <= REFILL_AT
export function refillSize(pending: number): number; // max(0, MAX_SUGGESTIONS - pending)
/** New picks go among the own songs after the last pending suggestion (interleave); leftovers at the end. */
export function placeRefill(
  upcoming: readonly string[],
  suggested: ReadonlySet<string>,
  picks: readonly string[],
  rng: () => number,
): string[];
```

### `apps/web/src/similar/wait.ts` (nuevo, T2)

```ts
export const SUGGESTION_WAIT_MS = 180_000;
export type WaitOutcome = 'ready' | 'failed' | 'timeout' | 'cancelled';
export type SuggestionState = 'ready' | 'pending' | 'failed' | 'missing';
export interface SuggestionWaitDeps {
  state(id: string): SuggestionState;
  subscribe(listener: () => void): () => void;
  /** Starts the download now if it has not started; idempotent. */
  request(id: string): void;
  signal: AbortSignal;
  timeoutMs: number;
}
/** Resolves once the suggestion is downloaded, failed/missing, timed out or aborted. Never rejects. */
export function waitForSuggestion(id: string, deps: SuggestionWaitDeps): Promise<WaitOutcome>;
```

### `apps/web/src/player/suggestionGate.ts` (nuevo, T2)

```ts
import type { WaitOutcome } from '../similar/wait';
export type GateStatus = 'none' | 'pending' | 'failed'; // none = not a suggestion, or already downloaded
export interface SuggestionGate {
  status(id: string): GateStatus;
  wait(id: string, signal: AbortSignal): Promise<WaitOutcome>;
}
export function registerSuggestionGate(gate: SuggestionGate | null): void;
export function suggestionStatus(id: string): GateStatus; // 'none' without a gate
export function waitForSuggestionReady(id: string, signal: AbortSignal): Promise<WaitOutcome>; // 'ready' without a gate
```

### Estado del reproductor (`player/types.ts`, T5)

- `PlayerState.preparingId: string | null` — sugerida que se está descargando para sonar (no se
  guarda). La UI muestra «Preparando…» cuando `preparingId === currentId`.
- `PlayerState.similarOn: boolean` y `SavedPlayer.similarOn?: boolean` — la lista tiene parecidas
  activas. `setUpcoming` lo pone a `true`; `dropSuggestions` (otra lista, radio) a `false`.

### Preferencia (`stores/prefs.ts`, T3)

- `similarIncludeOwn: boolean`, por defecto `false`.

### Textos nuevos (es/en/eu, T3)

| Clave                            | es                                                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `settings.similarIncludeOwn`     | Parecidas: incluir también tus canciones                                                                     |
| `settings.similarIncludeOwnHint` | Apagado, «Añadir parecidas» solo trae canciones nuevas que aún no tienes.                                    |
| `similar.preparing`              | Preparando esta canción… Tarda unos segundos.                                                                |
| `similar.couldNotPrepare`        | No hemos podido preparar «{title}». Pasamos a la siguiente.                                                  |
| `similar.noneNew`                | No encontramos canciones nuevas parecidas. Prueba con otra canción o, en Ajustes, incluye también las tuyas. |

### Teléfono simulado (`test/fake-native/downloader.ts`, T7)

- `relatedOnPhone(videoId)` devuelve 8 vídeos con ids de 11 caracteres que dependen de la semilla
  (para que la reposición encuentre nuevos), más uno con el id de una canción de la biblioteca de
  prueba y otro con su mismo título y artista (para probar «solo nuevas»).
- `localStorage['aske:test-suggestion-delay-ms']`: duración total de las descargas `sg-…`.
- `localStorage['aske:test-suggestion-fail'] = '1'`: las descargas `sg-…` fallan.

## Tareas

### T1 · Lógica pura: solo nuevas y reposición · Grupo A · Estado: PENDIENTE

- Archivos (exclusivos): `apps/web/src/similar/dedupe.ts` (nuevo), `apps/web/src/similar/pick.ts`,
  `apps/web/src/similar/mix.ts`, `apps/web/test/similarDedupe.test.ts` (nuevo),
  `apps/web/test/similarPick.test.ts`, `apps/web/test/similarMix.test.ts`
- Leer como contexto: `apps/web/src/lib/format.ts` (`normalizeText`), `apps/web/src/stores/similar.ts`
  (solo para ver cómo se usa `filterYoutube`; NO lo edites, lo adapta T4)
- Qué hacer:
  - `dedupe.ts` según el contrato. `songKey`: `normalizeText`, quitar `(...)` y `[...]`, quitar
    palabras de relleno (`official video|audio|music video|lyric video|lyrics|letra|hd|4k|visualizer`),
    del artista quitar `vevo`, `- topic`, `official`; colapsar espacios y signos. `videoKeys`:
    además, si el título tiene « - », probar (parte derecha, parte izquierda).
  - `filterYoutube` con la nueva firma: descarta lo que `isKnown`, mantiene duración 60 s–15 min y
    máximo 2 por autor; al elegir uno, añade su id y sus claves a `known` (evita dos subidas de la
    misma canción en el mismo lote). Quita de `pick.ts` el código que ya cubre `dedupe.ts`.
  - `mix.ts`: añadir `REFILL_AT`, `pendingCount`, `shouldRefill`, `refillSize`, `placeRefill`
    (reutiliza `interleave`).
- TDD: sí
- Criterios de aceptación:
  - [ ] `songKey('Bohemian Rhapsody (Official Video)', 'QueenVEVO') === songKey('Bohemian Rhapsody', 'Queen')`
  - [ ] Un vídeo «Queen - Bohemian Rhapsody [Lyrics]» de autor «Lyrics Channel» se reconoce como conocido si la biblioteca tiene «Bohemian Rhapsody» de «Queen».
  - [ ] `filterYoutube` descarta por id, por clave, repetidos dentro del lote, duración fuera de rango y >2 por autor.
  - [ ] `placeRefill` deja intactos los ids hasta la última sugerida pendiente, no pone dos sugeridas seguidas salvo al final y conserva todas las canciones propias.
  - [ ] `pendingCount` no cuenta la actual; `shouldRefill(2, true, false)` es `true`, `shouldRefill(3, true, false)` y `shouldRefill(0, false, false)` son `false`.
- Verificación: `npx vitest run test/similarDedupe.test.ts test/similarPick.test.ts test/similarMix.test.ts --root apps/web`

### T2 · Espera de descarga y puerta del reproductor · Grupo A · Estado: PENDIENTE

- Archivos (exclusivos): `apps/web/src/similar/wait.ts` (nuevo),
  `apps/web/src/player/suggestionGate.ts` (nuevo), `apps/web/test/similarWait.test.ts` (nuevo)
- Leer como contexto: `apps/web/src/similar/types.ts`
- Qué hacer: implementar ambos módulos según el contrato. `waitForSuggestion`: si el estado ya es
  `ready` → `'ready'` sin llamar a `request`; `failed`/`missing` → `'failed'`; `pending` → llama a
  `request(id)`, se suscribe y resuelve al cambiar el estado, al vencer `timeoutMs` (`'timeout'`) o al
  abortar la señal (`'cancelled'`, también si ya venía abortada). Siempre desuscribe y limpia el
  temporizador. La puerta es un registro de módulo; sin puerta registrada: `status` → `'none'`,
  `wait` → `'ready'`.
- TDD: sí
- Criterios de aceptación:
  - [ ] Tests con temporizadores falsos para los 4 resultados, incluida la señal ya abortada.
  - [ ] Tras resolver no quedan suscripciones ni temporizadores (comprobable con contadores en el test).
  - [ ] `request` se llama una sola vez por espera.
- Verificación: `npx vitest run test/similarWait.test.ts --root apps/web`

### T3 · Textos, ayuda y preferencia · Grupo A · Estado: PENDIENTE

- Archivos (exclusivos): `apps/web/src/i18n/es.ts`, `apps/web/src/i18n/en.ts`, `apps/web/src/i18n/eu.ts`,
  `apps/web/src/help/articles/listen.ts`, `apps/web/src/stores/prefs.ts`
- Qué hacer:
  - Añadir las 5 claves de la tabla de Contratos en los tres idiomas (junto a las `similar.*` y
    `settings.*` existentes), en lenguaje sencillo, sin jerga.
  - `prefs.ts`: campo `similarIncludeOwn: boolean` con comentario y por defecto `false`.
  - Artículo `similar-songs` (es/en/eu): por defecto solo canciones nuevas que no tienes, cómo
    incluir las tuyas (Ajustes), que se añaden más solas cuando se van acabando, que si una aún se
    está preparando verás «Preparando esta canción…» y se espera, y que si no se puede preparar se
    pasa a la siguiente con un aviso. Quitar lo que ya no sea cierto (p. ej. que salen siempre de tu
    música, «hasta 10 en total»).
- TDD: no
- Criterios de aceptación:
  - [ ] Test de paridad de i18n y test de enlaces de ayuda pasan.
  - [ ] El artículo describe el comportamiento nuevo en los tres idiomas.
- Verificación: `npx vitest run --root apps/web test/i18n` (o el test de paridad y de ayuda que exista; búscalos con `Glob apps/web/test/*{i18n,help}*`)

### T4 · Store de parecidas: solo nuevas, historial, reposición y puerta · Grupo B · Estado: PENDIENTE

- Archivos (exclusivos): `apps/web/src/stores/similar.ts`, `apps/web/test/similarStore.test.ts`
- Leer como contexto: `apps/web/src/similar/{dedupe,pick,mix,wait,youtube,types}.ts`,
  `apps/web/src/player/suggestionGate.ts`, `apps/web/src/player/types.ts`, `apps/web/src/stores/prefs.ts`
- Qué hacer:
  - **Solo nuevas:** en `mixIntoUpcoming`, si `!usePrefs.getState().similarIncludeOwn`, no llamar a
    `pickFromLibrary` y pedir a YouTube `count` (no `count/2`). `known = knownSongs([...toda la
biblioteca (useLibrary tracks, incluidos podcasts no hace falta), ...sugeridas en el store,
...historial], ids de vídeo del store)`. Si no sale nada: con el interruptor apagado
    `toast(t('similar.noneNew'))`, encendido `similar.none`.
  - **Historial:** `seen` en kv `similar-seen-v1` (`Record<videoId, {title, artist, at}>`, recortar a
    los 500 más recientes). Se añade en `markPlayed`. Cargar en `init`.
  - **Puerta:** extraer de `prefetch` una función `startDownload(id)` (idempotente con `inFlight`).
    En `init`, `registerSuggestionGate({ status, wait })`: `status` → `'none'` si no es `sg-` o ya
    tiene `locations.device`; `'failed'` si no existe o `suggestion.failed`; si no, `'pending'`.
    `wait` usa `waitForSuggestion` con `useSimilar.subscribe`, `request: startDownload` y
    `SUGGESTION_WAIT_MS`.
  - **Reposición:** `maybeRefill()` tras cada cambio de `currentId` (y de `queue`/`context`) en
    `watchPlayer`: si `shouldRefill(pendingCount(p), p.similarOn, busy || refilling)`, hay red y
    pasaron 5 min desde el último fallo → `refill()`. Semillas: canción actual y última sugerida
    que sonó (sin repetir), máx. 3. Tamaño `refillSize`. Con interruptor encendido, mezclar también
    `pickFromLibrary` (excluyendo actual, cola y próximas) con `mergePicks`. Si durante la espera
    cambió `currentId`/`context`/`index`, descartar (se reintenta en el siguiente cambio). Aplicar
    con `player().setUpcoming(placeRefill(context tras index, new Set(p.suggested), picks, Math.random), [...p.suggested, ...picks])`. Sin aviso si va bien; si falla, `console.warn` y guardar la hora del fallo.
  - Mantener funciones < 50 líneas y el archivo < 500 (si hace falta, mover helpers puros a `similar/`
    en un archivo nuevo, p. ej. `similar/seen.ts`, que es exclusivo de esta tarea).
- TDD: sí
- Criterios de aceptación:
  - [ ] Con el interruptor apagado, ninguna sugerida es de la biblioteca ni coincide por id o título+artista; encendido, puede haberlas.
  - [ ] Una sugerida que sonó no vuelve a salir en lotes posteriores aunque se haya borrado del store.
  - [ ] Con `similarOn` y 2 pendientes, al cambiar de canción se piden nuevas y quedan ≤ 10 pendientes sin duplicados; con 3 pendientes no se pide nada; con `similarOn = false` nunca.
  - [ ] `status`/`wait` de la puerta devuelven lo indicado y `wait` arranca la descarga si no había empezado.
- Verificación: `npx vitest run test/similarStore.test.ts --root apps/web`

### T5 · Reproductor: esperar a la sugerida en vez de saltarla · Grupo B · Estado: PENDIENTE

- Archivos (exclusivos): `apps/web/src/stores/player.ts`, `apps/web/src/player/types.ts`,
  `apps/web/test/playerSuggestionWait.test.ts` (nuevo)
- Leer como contexto: `apps/web/src/player/suggestionGate.ts`, `apps/web/src/player/playable.ts`,
  `apps/web/src/player/runtime.ts`, `apps/web/test/playerSuggested.test.ts` (para copiar cómo se
  monta el reproductor en tests)
- Qué hacer:
  - `types.ts`: `preparingId` y `similarOn` (ver Contratos). En `player.ts`: estado inicial
    (`preparingId: null`, `similarOn: saved?.similarOn ?? false`), guardarlo en `persist`,
    `setUpcoming` → `similarOn: true`, `dropSuggestions` → `similarOn: false`.
  - `canPlayNow(id)`: si `suggestionStatus(id) === 'failed'` → `false`; si `'pending'` → `canUseNetwork()`.
  - `findTarget`: si el id elegido (actual o siguiente) está `'pending'`, devolver un destino
    «esperar» (`{ move, waitFor: id }`) en lugar de llamar a `sourceFor`.
  - `loadCurrent`: con destino «esperar» → si `move !== cursor`, `commitSkip`; luego una función
    nueva `prepareSuggestion(seq, id, autoplay, pauseSeq)`: `audio.pause()` y `resetSource()` (que
    no siga la canción anterior), `set({ preparingId: id, buffering: true, isPlaying: autoplay, position: 0 })`,
    `updateMediaSession()`, y `await waitForSuggestionReady(id, signal)`. Si `seq` cambió, salir.
    `set({ preparingId: null, buffering: false })`. `'ready'` → `sourceFor` + `startSource` + play
    (respetando `userPauseSeq` como ahora). Si no → `toast(t('similar.couldNotPrepare', { title }), 'error')`
    y `loadCurrent(autoplay, 0, { skipCurrent: true })`.
  - Un `AbortController` por carga: abortar el anterior al empezar `loadCurrent`, `reloadCurrent`,
    `startRadio`/`playStation` y al borrar la pista actual. Comprobar que pulsar pausa durante la
    espera deja `isPlaying = false` (mirar `userPause` en `runtime.ts`; si no lo hace, ponerlo en la
    acción `pause` del store).
  - `reloadCurrent`: si no hay `src` y el id está `'pending'`, `loadCurrent(wasPlaying, 0)` en vez de saltar.
  - El archivo no debe pasar de 800 líneas: lo nuevo, en funciones pequeñas; si hace falta, mover
    `findTarget`/`sourceFor` a `player/target.ts` (nuevo, exclusivo de esta tarea).
- TDD: sí (primero el test que reproduce el fallo: hoy salta la sugerida pendiente)
- Criterios de aceptación:
  - [ ] Con una puerta falsa en `'pending'`, `next()` hacia una sugerida deja `currentId` en ella, `preparingId` igual, el audio anterior parado y sin aviso `playback.skippedUnavailable`.
  - [ ] Al pasar la puerta a lista (`'ready'`), empieza a sonar esa sugerida.
  - [ ] Con `'failed'`/`'timeout'`, aviso `similar.couldNotPrepare` y pasa a la siguiente propia.
  - [ ] Pulsar siguiente durante la espera cancela la espera (`'cancelled'`) y no aparece ningún aviso.
  - [ ] Sin red, una sugerida pendiente se salta como hasta ahora (`playback.skippedOffline`).
  - [ ] `similarOn` se guarda, se pone con `setUpcoming` y se quita al cambiar de lista.
  - [ ] `npx vitest run test/playerSuggested.test.ts --root apps/web` sigue pasando.
- Verificación: `npx vitest run test/playerSuggestionWait.test.ts test/playerSuggested.test.ts --root apps/web`

### T6 · Interfaz: interruptor y «Preparando…» · Grupo B · Estado: PENDIENTE

- Archivos (exclusivos): `apps/web/src/components/settings/GeneralSections.tsx`,
  `apps/web/src/components/player/MiniPlayer.tsx`, `apps/web/src/components/player/NowPlaying.tsx`,
  `apps/web/src/styles.css`
- Leer como contexto: `apps/web/src/native/platform.ts` (`isNative`), `apps/web/src/player/types.ts`
- Qué hacer:
  - Ajustes: interruptor `id="similar-include-own"` con `settings.similarIncludeOwn` y su pista,
    mismo marcado que «Igualar el volumen», solo si `isNative` (la función solo existe en Android).
  - MiniPlayer y NowPlaying: si `preparingId === currentId`, debajo del título una línea
    `t('similar.preparing')` (clase `faint small`, p. ej. `.preparing-line`) en lugar del artista o
    junto a él. Ámbar, sin colores nuevos.
- TDD: no
- Criterios de aceptación:
  - [ ] En la build fakenative aparece el interruptor en Ajustes y cambia `prefs.similarIncludeOwn`; en web no aparece.
  - [ ] Durante la espera de una sugerida se ve «Preparando esta canción…» en el mini reproductor y en la pantalla grande.
- Verificación: `npm run check` (al acabar el grupo B)

### T7 · Prueba de navegador y documentación · Grupo C · Estado: PENDIENTE

- Archivos (exclusivos): `apps/web/test/fake-native/downloader.ts`,
  `apps/web/test/browser/v18_similar.py`, `apps/web/test/browser/README.md` (si hace falta),
  `docs/ESTADO.md`, `docs/v2/architecture.md`
- Leer como contexto: `apps/web/test/browser/README.md`, `apps/web/test/browser/v9_095.py`,
  `fakeLinkInfo` en el propio `downloader.ts`
- Qué hacer:
  - Teléfono simulado según Contratos (ids dependientes de la semilla, un duplicado por id y otro
    por título+artista de una canción de `VIDEO_IDS`; los dos interruptores de `localStorage`).
  - `v18_similar.py`: mantener las comprobaciones actuales y añadir:
    - `check_only_new`: por defecto ninguna sugerida es de la biblioteca (ni id propio, ni
      `sg-<videoId de la biblioteca>`, ni mismo título+artista).
    - `check_wait_not_skip` (reproduce el fallo): retraso de 4000 ms, «Cambiar parecidas», tocar en
      la cola una sugerida lejana (no descargada): `currentId` se queda en ella, se ve
      `similar.preparing`, no sale `playback.skippedUnavailable` y luego suena (botón pausa visible)
      sin cambiar de canción. Quitar el retraso al acabar.
    - `check_failed_prepare`: con `aske:test-suggestion-fail`, tocar una sugerida no descargada → aviso
      `similar.couldNotPrepare` y pasa a otra canción.
    - `check_refill`: saltar hasta la última sugerida pendiente y comprobar que aparecen otras nuevas
      (ids no vistos antes, sin duplicados con la biblioteca ni con las ya sonadas); repetirlo dos veces.
    - `check_include_own`: activar el interruptor en Ajustes, «Cambiar parecidas» sin errores, y apagarlo.
  - Docs: en `docs/ESTADO.md`, actualizar la línea de la fase 14 (solo nuevas con interruptor, espera
    de descarga, reposición; sin publicar; falta Android real) y la fecha. En `docs/v2/architecture.md`,
    la fila 14 de la tabla de fases con el nuevo alcance.
- TDD: no
- Criterios de aceptación:
  - [ ] `check_wait_not_skip` falla con el código anterior (comprobado con `git stash` de T5 o razonado en el informe) y pasa con el nuevo.
  - [ ] `python v18_similar.py` termina con `ALL OK` y sin errores de página.
  - [ ] Docs actualizados.
- Verificación: `npm run check`; `npm run build -w @aske/web -- --mode fakenative`, servir según el
  README y `python apps/web/test/browser/v18_similar.py` (venv temporal con Playwright y
  `CHROME_PATH` si hace falta); después reconstruir el dist normal y `npm run test:e2e`.

## Riesgos / dudas abiertas

- La cola de descargas nativa es FIFO y de una en una: si hay muchas descargas normales en curso, una
  sugerida puede tardar más de 3 min y se saltará con aviso. Priorizarla exigiría tocar Java
  (`Downloader`); no se hace en esta fase.
- La comparación título+artista es heurística: alguna versión distinta (en directo, remix) puede
  tomarse por la misma o al revés. Se acepta.
- La prueba en Android real (pantalla apagada, yt-dlp de verdad) la hace Andoni; la fase 13 sigue
  pendiente de lo mismo y se publican juntas.
- Sin dudas que requieran decisión del usuario.
