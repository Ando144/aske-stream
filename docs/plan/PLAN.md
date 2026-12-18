# PLAN: Volumen igualado y transición suave entre canciones (fase 13)

Fecha: 2026-12-18 · Estado: COMPLETADO

## Objetivo

Que todas las canciones suenen a un volumen parecido (normalización medida al reproducir, sin tocar
el almacenamiento ni Java) y que, si el usuario quiere, la siguiente canción empiece mientras se
apaga la actual (fundido cruzado de 0 a 12 s, desactivado por defecto). Ajustes en
**Ajustes → Reproducción**, traducidos (es/en/eu) y con artículo de ayuda. El ecualizador queda fuera.

## Decisiones de arquitectura

- **El `<audio>` principal NUNCA pasa por un grafo Web Audio** (no `createMediaElementSource`) — rompería
  el sonido en segundo plano en Android y dejaría en silencio la radio y los streams sin CORS
  (ver el comentario de `stores/player.ts`).
- **Medición con Web Audio sobre una copia, SOLO de canciones que ya están en el móvil**: únicamente si la
  fuente es un `blob:` (canción del dispositivo o de la caché sin conexión; `player.ts` ya las sirve así).
  **Nunca** se descarga nada solo para medir: los streams de Cloudflare/Drive por internet no se miden y
  suenan con ganancia 1; se medirán la próxima vez que suenen desde la caché. Se lee el blob y se decodifica con
  `OfflineAudioContext` a **16 000 Hz** (poca memoria: ~20 MB para 5 min) y se calcula la sonoridad
  integrada (ITU-R BS.1770 simplificada) — sin tocar el reproductor ni el almacenamiento.
- **La ganancia se aplica con `audio.volume`**: `volumenEfectivo = volumenUsuario × ganancia × fundido`.
  Solo **baja** las canciones fuertes (tope 1, mínimo −12 dB) — `volume` no puede pasar de 1.
  Objetivo −18 LUFS.
- **Resultado guardado en IndexedDB** (almacén nuevo `loudness`, BD v8) — no se mide dos veces; sirve
  para toda la biblioteca existente.
- **No se mide**: podcasts, radio, archivos > 40 MB y cualquier fuente que no sea `blob:` (streams por
  internet). Cero datos extra. Si la medición falla, ganancia 1 (sin cambios) y sin aviso al usuario.
- **Fundido cruzado con un segundo elemento «cola» (`tail`) solo para la canción que se va**: el
  `<audio>` principal salta a la siguiente canción como ahora (misma lógica de `advance`, Media Session,
  watchdog, caché), solo que unos segundos antes; la cola sigue sonando la canción vieja y baja.
  Así no cambia nada del motor actual cuando el fundido está a 0 s.
- **La cola hereda el blob** (`rt.objectUrl`) para que `resetSource()` no lo revoque; lo revoca ella al terminar.
- **Sin fundido** con: podcast, radio, repetir una, sin siguiente canción, stream sin red, canción
  más corta que 3× el fundido (se acorta a duración/3; si queda < 1 s, no hay fundido).
- Pausa del usuario, «siguiente» o cualquier carga nueva durante el fundido → la cola se para al instante.
- Curvas de igual potencia (sin/cos); el ticker es un `setInterval` de 50 ms (las páginas que suenan
  no se ralentizan en segundo plano).
- Preferencias en `stores/prefs.ts`: `normalizeVolume` (por defecto `true`, decidido por el usuario) y
  `crossfadeSeconds` (por defecto `0` = desactivado).

## Contratos (interfaces compartidas)

### `apps/web/src/audio/loudness.ts` (T1, lógica pura)

```ts
export const TARGET_LUFS = -18;
export const MAX_CUT_DB = 12;
export interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}
/** Two K-weighting stages (shelf, high-pass) for any sample rate (libebur128 formulas). */
export function kWeighting(sampleRate: number): [Biquad, Biquad];
/** Integrated loudness in LUFS; null when everything is gated out (silence). */
export function integratedLoudness(channels: Float32Array[], sampleRate: number): number | null;
/** Linear factor for audio.volume: 10^((TARGET-lufs)/20) clamped to [10^(-MAX_CUT_DB/20), 1]; null → 1. */
export function normalizationGain(lufs: number | null): number;
```

Fórmulas K (libebur128), con `K = tan(π·f0/fs)`:

- Etapa 1 (shelf): `f0=1681.974450955533, G=3.999843853973347, Q=0.7071752369554196`,
  `Vh=10^(G/20)`, `Vb=Vh^0.4996667741545416`, `a0=1+K/Q+K²`;
  `b0=(Vh+Vb·K/Q+K²)/a0, b1=2(K²−Vh)/a0, b2=(Vh−Vb·K/Q+K²)/a0, a1=2(K²−1)/a0, a2=(1−K/Q+K²)/a0`.
- Etapa 2 (paso alto): `f0=38.13547087602444, Q=0.5003270373238773`, `d=1+K/Q+K²`;
  `b0=1, b1=−2, b2=1, a1=2(K²−1)/d, a2=(1−K/Q+K²)/d`.
- Bloques de 400 ms con paso de 100 ms; potencia del bloque = Σ canales (peso 1) de la media de
  cuadrados filtrados; `L = −0.691 + 10·log10(potencia)`. Puerta absoluta −70 LUFS; puerta relativa
  10 LU por debajo de la media de los bloques que pasan la absoluta. Integrada = −0.691 + 10·log10(media
  de potencias de los bloques que pasan ambas puertas).

### `apps/web/src/audio/crossfade.ts` (T2, lógica pura)

```ts
import type { RepeatMode } from '../player/types'; // o donde esté definido RepeatMode hoy
export const MAX_CROSSFADE_S = 12;
export const MIN_CROSSFADE_S = 1;
/** Integer seconds in [0, 12]; NaN/negative → 0. */
export function clampCrossfade(seconds: number): number;
/** min(seconds, duration / 3); 0 if the result is < MIN_CROSSFADE_S or duration is not finite/positive. */
export function effectiveCrossfade(seconds: number, duration: number): number;
export interface CrossfadeCheck {
  seconds: number; // preference
  currentTime: number;
  duration: number;
  isPodcast: boolean;
  repeat: RepeatMode;
  hasNext: boolean;
  offline: boolean; // !canUseNetwork()
  streamed: boolean; // source is not a blob: URL
  alreadyStarted: boolean;
}
/** True when the remaining time is ≤ effectiveCrossfade and > 0.25 s, and nothing forbids it. */
export function shouldStartCrossfade(c: CrossfadeCheck): boolean;
/** Equal-power curves, progress clamped to [0, 1]: fadeIn = sin(p·π/2), fadeOut = cos(p·π/2). */
export function fadeIn(progress: number): number;
export function fadeOut(progress: number): number;
/** Automatic advance would find a next song: queue not empty or nextIndex(context.length, index, repeat) !== null. */
export function hasNextSong(s: {
  queue: string[];
  context: string[];
  index: number;
  repeat: RepeatMode;
}): boolean;
```

### `apps/web/src/player/gain.ts` (T4)

```ts
/** Single place that writes audio.volume. */
export function initVolume(userVolume: number): void;
export function setUserVolume(volume: number): void; // clamps 0..1, applies
export function setNormGain(gain: number, rampMs?: number): void; // default ramp 1500 ms
export function setFadeGain(gain: number): void; // used by the crossfade, no ramp
export function currentNormGain(): number;
export function userVolume(): number;
/** Pure: userVolume × normGain × fadeGain clamped to [0, 1]. */
export function effectiveVolume(user: number, norm: number, fade: number): number;
```

### `apps/web/src/audio/analyze.ts` (T4)

```ts
/** True only for sources already on the device (blob: URLs). Never measure anything else. */
export function canMeasure(src: string): boolean;
/** Cached LUFS if known (IndexedDB 'loudness'); otherwise, if canMeasure(src), measures, stores and returns it. null = cannot measure. */
export function loudnessFor(trackId: string, src: string): Promise<number | null>; // returns LUFS
export function cachedLoudness(trackId: string): Promise<number | null | undefined>; // undefined = never measured
```

IndexedDB: `openDB('aske', 8)`, `if (oldVersion < 8) db.createObjectStore('loudness', { keyPath: 'trackId' })`,
valor `{ trackId: string; lufs: number | null; measuredAt: number }`.

### `apps/web/src/stores/prefs.ts` (T3)

```ts
normalizeVolume: boolean; // default true
crossfadeSeconds: number; // default 0, always passed through clampCrossfade by the consumer
```

### Claves i18n (T3; en es, en y eu)

`settings.normalizeVolume`, `settings.normalizeVolumeHint`, `settings.crossfade`,
`settings.crossfadeHint`, `settings.crossfadeOff`, `settings.crossfadeSeconds` (con `{n}`, y
`settings.crossfadeSeconds.one` para 1 s). Artículo de ayuda id `volume-crossfade` en la sección `listen`.

### Enganche en `player.ts` (T4 y T5)

- T4: en `startSource` (y `reloadCurrent` no) llamar `void normalizeFor(id, src, podcast)` del nuevo
  módulo `player/normalizer.ts`; al cargar la radio, `setNormGain(1, 0)`.
- T5: `attachCrossfade(deps)` al final de `player.ts`, junto a `attachAudioEvents`, con
  `deps = { store: usePlayer, isPodcast, advance: (auto) => engine.advance(auto) }`.

## Tareas

### T1 · Cálculo de sonoridad (LUFS) y ganancia · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/audio/loudness.ts`, `apps/web/test/loudness.test.ts`
- Leer como contexto: este PLAN (Contratos → loudness.ts)
- Qué hacer: implementar exactamente el contrato. Filtros biquad en forma directa I/II por canal;
  sin dependencias nuevas. Funciones < 50 líneas.
- TDD: sí
- Criterios de aceptación:
  - [ ] Seno de 997 Hz, amplitud 1, mono, 48 000 Hz, 5 s → ≈ −3.01 LUFS (±0.15).
  - [ ] Lo mismo a 16 000 Hz → ±0.3 de −3.01; amplitud 0.5 → ≈ −9.03.
  - [ ] Estéreo con el mismo seno en ambos canales → ≈ 0 LUFS (±0.15).
  - [ ] Silencio → `null`; 3 s de seno + 3 s de silencio → igual que solo el seno (±0.2).
  - [ ] `normalizationGain(-8)` ≈ 0.316; `(-30)` = 1; `(-2)` = 10^(−12/20); `(null)` = 1.
- Verificación: `npx vitest run test/loudness.test.ts --root apps/web`

### T2 · Reglas y curvas del fundido cruzado · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/audio/crossfade.ts`, `apps/web/test/crossfade.test.ts`
- Leer como contexto: `apps/web/src/player/queue.ts` (`nextIndex`), `apps/web/src/player/types.ts`
- Qué hacer: implementar el contrato de `crossfade.ts` (importa `RepeatMode` de donde ya exista).
- TDD: sí
- Criterios de aceptación:
  - [ ] `clampCrossfade`: 5.6→6, −1→0, 30→12, NaN→0.
  - [ ] `effectiveCrossfade(12, 30)`=10, `(6, 2)`=0, `(6, Infinity)`=0.
  - [ ] `shouldStartCrossfade` es false con seconds 0, podcast, repeat `one`, sin siguiente,
        offline+streamed, ya empezado, o restante ≤ 0.25 s; true con restante ≤ efectivo.
  - [ ] `fadeIn(0)=0, fadeIn(1)=1, fadeOut(0)=1, fadeOut(1)=0`, `fadeIn(p)²+fadeOut(p)²≈1`, clamp fuera de [0,1].
  - [ ] `hasNextSong`: cola no vacía → true; última de la lista con repeat `off` → false; con `all` → true.
- Verificación: `npx vitest run test/crossfade.test.ts --root apps/web`

### T3 · Ajustes, textos y ayuda · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/prefs.ts`, `apps/web/src/components/settings/GeneralSections.tsx`,
  `apps/web/src/i18n/es.ts`, `apps/web/src/i18n/en.ts`, `apps/web/src/i18n/eu.ts`,
  `apps/web/src/help/articles/listen.ts`
- Leer como contexto: el bloque «lyrics» de `GeneralSections.tsx` y el artículo `lyrics` de `listen.ts` (patrón a copiar)
- Qué hacer:
  - Añadir `normalizeVolume` y `crossfadeSeconds` a `Prefs` y `DEFAULTS` (contrato).
  - En `PlaybackSection`: interruptor «Igualar el volumen» (`id="normalize-volume"`) y, debajo, un
    deslizador `<input type="range" id="crossfade-seconds" min=0 max=12 step=1>` con etiqueta
    «Transición entre canciones» y valor visible: `settings.crossfadeOff` si 0, si no `settings.crossfadeSeconds`.
    No importar `audio/crossfade.ts` (se hace en paralelo): usar `Math.round` y los límites 0..12 directamente.
  - Textos sencillos, sin jerga (nada de «LUFS», «normalización», «crossfade»). Ejemplo es:
    «Igualar el volumen» / «Baja las canciones que suenan mucho más fuerte que el resto, para no tener que tocar el volumen.»;
    «Transición entre canciones» / «La siguiente canción empieza mientras se apaga la actual. Con 0 s, una detrás de otra como siempre.».
  - Artículo de ayuda `volume-crossfade` (es/en/eu) en `listen.ts`: qué hace cada ajuste, que la primera
    vez que suena una canción el volumen puede cambiar a los pocos segundos (se mide una vez y se recuerda),
    que viene encendido de serie, que solo se igualan las canciones que ya están en el móvil (guardadas en
    el dispositivo o en la caché sin conexión) sin gastar datos, que las que suenan por internet se igualan
    cuando entran en la caché, que no se aplica a podcasts ni radio, y la ruta **Ajustes → Reproducción**.
- TDD: no (pasa el test de paridad i18n y el de enlaces de ayuda)
- Criterios de aceptación:
  - [ ] Todas las claves nuevas existen en es, en y eu (incluida `.one`).
  - [ ] En una instalación nueva (sin prefs guardadas) el interruptor sale encendido y la transición en 0 s.
  - [ ] Cambiar los ajustes se guarda y sobrevive a recargar la página.
  - [ ] `npm run check` pasa.
- Verificación: `npx vitest run --root apps/web test/i18n` (o el test de paridad que exista) y `npm run check`

### T4 · Volumen efectivo y medición al reproducir · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/player/gain.ts`, `apps/web/src/audio/analyze.ts`,
  `apps/web/src/player/normalizer.ts`, `apps/web/src/offline/db.ts`, `apps/web/src/player/actions.ts`,
  `apps/web/src/player/audioEvents.ts`, `apps/web/src/stores/player.ts`, `apps/web/src/player/radioEngine.ts`,
  `apps/web/test/gain.test.ts`, `apps/web/test/normalizer.test.ts`
- Leer como contexto: `apps/web/src/audio/loudness.ts`, `apps/web/src/stores/prefs.ts`,
  `apps/web/src/lyrics/cache.ts` (patrón de caché IDB)
- Qué hacer:
  - `gain.ts` según contrato. Es el ÚNICO que escribe `audio.volume`. La rampa de `setNormGain` usa
    `setInterval` 50 ms y se cancela si llega otra.
  - `actions.ts`: `setVolume` → `setUserVolume(v)`, `audio.muted=false`, `set({ volume })` y
    `savePref('volume', { volume, muted })`. `audioEvents.ts`: el listener `volumechange` solo
    sincroniza y guarda `muted` (el volumen del usuario ya no se lee de `audio.volume`).
  - `player.ts`: sustituir `audio.volume = savedVolume.volume` por `initVolume(savedVolume.volume)`;
    en `startSource` llamar `void normalizeFor(id, src, podcast)`. Comentar en el bloque de cabecera que
    el elemento sigue sin grafo Web Audio (la medición se hace sobre una copia).
  - `radioEngine.ts`: al empezar una emisora, `setNormGain(1, 0)`.
  - `analyze.ts`: `canMeasure(src) = src.startsWith('blob:')`. Si no se puede medir y no hay caché → `null`
    sin hacer ninguna petición de red (ni `fetch` a http(s), ni Drive). Si se puede: `fetch(src)` del blob,
    abortar si `blob.size` > 40 MB, `new OfflineAudioContext(2, 1, 16000).decodeAudioData(buf)`,
    `integratedLoudness`, guardar en IDB. Si no existe `OfflineAudioContext` (tests, navegadores viejos) → `null`.
    Una sola medición a la vez (cola simple); errores → `null` guardado no, para reintentar otro día; registrar con `countError('loudness', e)` si existe ese helper, sin toast.
  - `normalizer.ts`: `normalizeFor(trackId, src, isPodcast)`: si `!usePrefs.normalizeVolume` o podcast → `setNormGain(1, 0)`;
    si hay valor en caché → `setNormGain(gain, 0)` antes de que suene; si no → `setNormGain(1, 0)`, medir y,
    si la canción sigue siendo la actual (`rt.loadedId === trackId`), `setNormGain(gain)` con rampa.
    Una canción por internet sin valor en caché se queda en ganancia 1 (no se mide); cuando más tarde suene
    desde la caché sin conexión (fuente `blob:`), se mide entonces. Suscribirse a `usePrefs`: al apagar el ajuste,
    `setNormGain(1)`; al encenderlo, normalizar la canción actual.
  - `db.ts`: versión 8 con el almacén `loudness` (contrato).
- TDD: sí (`effectiveVolume`, rampa con timers falsos, `canMeasure`, y `normalizer` con `analyze` simulado: caché, canción cambiada, ajuste apagado, podcast, stream http sin caché)
- Criterios de aceptación:
  - [ ] Con una fuente `https://…` sin valor guardado no se llama a `fetch` y la ganancia queda en 1.
  - [ ] Con una fuente `https://…` que ya tiene valor guardado (medida antes desde la caché) se aplica ese valor.
  - [ ] Mover el deslizador de volumen guarda el volumen del usuario, no el efectivo.
  - [ ] Con ganancia 0.5 y volumen de usuario 0.8, `audio.volume` = 0.4.
  - [ ] Si cambia la canción antes de acabar la medición, no se aplica la ganancia vieja.
  - [ ] Los tests existentes del reproductor (`playerOffline`, `playerShuffle`, `playerPauseDuringLoad`…) siguen pasando.
  - [ ] `player.ts` sigue por debajo de 800 líneas.
- Verificación: `npx vitest run test/gain.test.ts test/normalizer.test.ts --root apps/web` y `npm run check`

### T5 · Fundido cruzado con elemento «cola» · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/player/crossfadeTail.ts`, `apps/web/src/stores/player.ts`,
  `apps/web/test/crossfadeTail.test.ts`
- Leer como contexto: `apps/web/src/audio/crossfade.ts`, `apps/web/src/player/gain.ts`,
  `apps/web/src/player/runtime.ts`, `apps/web/src/player/audioEvents.ts`, `apps/web/test/playerOffline.test.ts` (cómo se simula el reproductor)
- Qué hacer:
  - `attachCrossfade({ store, isPodcast, advance })`: escucha `timeupdate` del `audio` principal; con
    `shouldStartCrossfade` (preferencia `usePrefs.crossfadeSeconds`, `hasNextSong(store.getState())`,
    `offline = !canUseNetwork()`, `streamed = !audio.currentSrc.startsWith('blob:')`, `alreadyStarted`
    por `rt.loadedId`) arranca el fundido:
    1. Crea (una vez) `tail = new Audio()`; `tail.src = audio.currentSrc`, `tail.currentTime = audio.currentTime`,
       `tail.muted = audio.muted`, `tail.playbackRate = audio.playbackRate`; guarda `owned = rt.objectUrl` y pone `rt.objectUrl = null`.
    2. `tail.volume = userVolume() × currentNormGain()` y `void tail.play()`.
    3. `setFadeGain(0)`, guarda `seqAntes = rt.userPauseSeq`, llama `advance(true)` y luego guarda `loadSeq = rt.loadSeq`.
    4. Ticker 50 ms: `p = elapsed/efectivo`; `tail.volume = user × normVieja × fadeOut(p)`; `setFadeGain(fadeIn(p))`.
    5. Fin (p ≥ 1, `tail` `ended`/`error`, `rt.userPauseSeq !== seqAntes` o `rt.loadSeq !== loadSeq`):
       `tail.pause()`, `tail.removeAttribute('src')`, `tail.load()`, revocar `owned`, `setFadeGain(1)`, parar ticker.
       Si fue pausa del usuario, la canción nueva queda como la deje `userPause` (no reanudar nada).
  - El `ended` de la canción vieja ya no llega (el principal cambió de fuente): no tocar `audioEvents.ts`.
  - Un fundido nunca empieza si `rt.hls` existe (radio) o `store.getState().mode !== 'track'`.
  - `player.ts`: llamar a `attachCrossfade` junto a `attachAudioEvents`.
- TDD: sí (con `audio` y `Audio` falsos y timers falsos: arranca a los N s del final, no arranca con 0 s / podcast /
  repetir una / sin siguiente, la cola hereda y revoca el blob, pausa del usuario corta la cola, `setFadeGain` acaba en 1)
- Criterios de aceptación:
  - [ ] Con `crossfadeSeconds = 0` no se crea ningún segundo elemento y el comportamiento es idéntico al actual.
  - [ ] Con 4 s, `advance(true)` se llama cuando quedan ≤ 4 s y solo una vez por canción.
  - [ ] El blob de la canción vieja se revoca al acabar el fundido, no antes.
  - [ ] Pausa o «siguiente» durante el fundido paran la cola en el siguiente tick.
- Verificación: `npx vitest run test/crossfadeTail.test.ts --root apps/web` y `npm run check`

### T6 · Test de navegador y documentación · Grupo D · Estado: HECHA (test de navegador escrito, sin ejecutar: falta Chrome)

- Archivos (exclusivos): `apps/web/test/browser/v17_audio.py`, `apps/web/test/browser/README.md`,
  `docs/ESTADO.md`, `docs/v2/architecture.md`
- Leer como contexto: `apps/web/test/browser/v16_lyrics.py` y `v9_095.py` (helpers, canción de prueba con ffmpeg), `CLAUDE.md`
- Qué hacer:
  - `v17_audio.py` (build fakenative; `aske:stats-consent-v2 = "off"`): genera dos canciones de 10 s con ffmpeg
    (una a −6 dB y otra a −26 dB), las añade y:
    1. Ajustes → Reproducción: ve el interruptor (encendido de serie) y el deslizador; fija la transición a 4 s; recarga y sigue en 4 s.
    2. Reproduce la primera: el título del reproductor cambia a la segunda antes de 8 s (sin fundido serían ~10 s).
    3. Con la transición a 0 s, el cambio llega a los ~10 s.
    4. Lee IndexedDB (`aske` → `loudness`) y comprueba que hay entrada de la canción fuerte con `lufs` > la de la suave.
       Capturas en `shots/shots17/`. Comparar textos con las claves, no con literales, cuando se pueda.
  - README: fila de `v17_audio.py` en la tabla.
  - `docs/ESTADO.md`: mover «normalización de volumen y transición suave» a Hecho (sin publicar), anotar que el ecualizador se descartó y por qué.
  - `docs/v2/architecture.md`: fila `| 13 | Volume levelling (measured on play, IndexedDB) and optional crossfade (0–12 s, off by default) | |`.
- TDD: no
- Criterios de aceptación:
  - [ ] `v17_audio.py` pasa contra `wrangler dev` con el build fakenative; después se reconstruye el dist normal.
  - [ ] `npm run check` pasa.
- Verificación: `npm run build -w @aske/web -- --mode fakenative`, reiniciar wrangler, `python apps/web/test/browser/v17_audio.py`; luego `npm run build -w @aske/web` y `npm run check`

## Riesgos / dudas abiertas

- Decidido por el usuario: «Igualar el volumen» encendido de serie; solo se miden canciones ya en el móvil
  (fuente `blob:`), sin descargar nada para medir. Sin dudas abiertas.
- Riesgo: quien escuche casi todo por internet (Cloudflare/Drive sin caché) notará poco la igualación hasta que la caché sin conexión vaya guardando canciones; lo explica el artículo de ayuda.
- Riesgo (no comprobable aquí): dos `<audio>` a la vez en el WebView de Android con pantalla apagada. Mitigación: el fundido está desactivado por defecto y, con 0 s, no se crea el segundo elemento. Lo probará Andoni en el móvil al publicar.
- Riesgo: al reasignar la canción vieja a la cola puede oírse un salto mínimo (decenas de ms) al inicio del fundido, sobre todo en streams; con blobs locales es casi inapreciable.
- La primera vez que suena una canción el volumen se ajusta a los pocos segundos (rampa de 1,5 s); lo explica el artículo de ayuda.
