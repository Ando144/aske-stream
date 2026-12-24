# PLAN: Mixes ya descargados, cola con prioridades y play que siempre responde (fase 20)

Fecha: 2026-12-24 · Estado: COMPLETADO

## Objetivo

Un mix solo aparece cuando suena entero al instante: hoy se prepara el de mañana. Lo recomendado se descarga
antes que el resto y lo que se acaba de tocar, antes que nada. El mix diario pasa a 15 propias y 15 nuevas. El
play de la notificación funciona a la primera aunque haya pasado mucho rato, y la música sigue sola cuando otra
app deja de sonar. Sin publicar, desplegar ni subir la versión.

| Grupo | Tareas     | Depende de |
| ----- | ---------- | ---------- |
| A     | T1, T2, T3 | nada       |
| B     | T4, T5, T6 | A          |
| C     | T7, T8     | B          |
| D     | T9         | C          |

Dos partes: **play y prioridad** (T1, T2, T4, T5) y **mixes** (T3, T6, T7, T8). T9 prueba las dos.

## Diagnóstico

### El play de la notificación no hace nada

**Demostrado leyendo el código:**

1. **Tras una descarga, la app deja la web sin prioridad cuando no se ve.** `DownloaderPlugin.java:379` llama a
   `setRendererPriorityPolicy(IMPORTANT, !downloading)`. El segundo valor significa «renuncia a la prioridad si
   no se ve». Se llama con `active: false` al acabar una tanda de descargas (`downloads/notifier.ts:43`) y ya no
   se deshace hasta cerrar la app. El comentario (línea 372) y `docs/android.md:138` dicen que eso es «lo normal
   de Android», pero lo normal es **no** renunciar nunca.
2. **El botón depende de que la web esté despierta.** `MediaSessionCallback.java:15` solo reenvía el toque a
   JavaScript (`MediaSessionPlugin.java:327`). Si la web está congelada, nadie responde y el icono no cambia.
3. **Hay un caso en que JavaScript ignora el play.** Mientras se espera una recomendada, `isPlaying` es `true`
   con el audio parado (`stores/player.ts:310-315`), pero la notificación recibe `paused`
   (`player/audioEvents.ts:92`) y enseña play. Al pulsarlo, `player/mediaSession.ts:142` solo actúa si
   `!isPlaying`: no hace nada.
4. **Los fallos se callan.** Si `audio.play()` falla, solo se pone `isPlaying: false` (`stores/player.ts:586`): ni
   reintento, ni aviso, ni registro.

**Descartado:** el servicio de la música no se para al pausar, porque `paused` cuenta como activo
(`MediaSessionPlugin.java:128` y `171`); y Capacitor no exige un toque para sonar (`Bridge.java:592`).

**Supuesto, sin demostrar:** que a Andoni le pasó por 1 + 2: Android congeló la web oculta un rato después de
parar la música. Encaja con «bastante tiempo» y con que se arregle al abrir la app. La 3 encaja si en ese momento
esperaba una canción del mix. También puede ser que Android niegue el foco de audio o que caduque la conexión de
una canción de la nube. El plan cubre todas.

**Posible fallo aparte:** en Android 12 o anterior, el plugin crea los botones con dos acciones a la vez
(`MediaSessionService.java:150-164`) y, según recuerdo de la librería de Android, eso da un botón vacío. No está
comprobado. Si fuera así, ni play ni pausa funcionarían nunca en la notificación. Hace falta saber qué Android tiene.

### De dónde salen los 3 minutos

- **Una sola cola, en orden de llegada y de una en una** (`DownloadQueue.java:68`, `DownloadWorker.java:27`): la
  canción tocada espera a la que se descarga y a todas las anteriores, incluidas las del usuario.
- **Un fallo de red para toda la cola** entre 15 s y 10 min (`DownloadService.java:47` y `255`).
- **El reproductor espera 180 s como mucho** y salta a otra (`similar/wait.ts:1`). Los 3 minutos son ese tope;
  que Andoni llegara justo a él es una suposición.

### Cómo comprobarlo en el móvil

Antes de instalar nada, con la 0.23.1 (confirma o descarta la causa 1):

1. Forzar la detención de la app, abrirla y **no descargar nada**. Poner música guardada en el móvil, ver un vídeo
   con sonido en Twitter, esperar 15 min y pulsar play en la notificación.
2. Repetirlo, pero descargando antes una canción y esperando a que termine.

Si falla solo el 2, la causa 1 queda confirmada. Si fallan los dos, hay otra. Con la versión nueva, los dos deben
funcionar a la primera, y además:

| Prueba                                                           | Resultado esperado                              |
| ---------------------------------------------------------------- | ----------------------------------------------- |
| Vídeo con sonido en otra app, y pararlo                          | La música sigue sola a los 2-3 s                |
| Pausar a mano y después ver un vídeo                             | No sigue sola                                   |
| Quitar los auriculares                                           | Se para y no sigue por el altavoz               |
| Llamada entrante, y colgar                                       | Sigue sola                                      |
| Play tras 1 h en pausa, con batería «optimizada» y «sin límites» | Suena a la primera                              |
| Varias descargas en marcha y tocar una recomendada sin descargar | Es la siguiente en bajar; la otra sigue después |
| Dejar la app con wifi y abrirla al día siguiente sin internet    | El mix del día sale y suena entero              |

## Decisiones de arquitectura

**Play**

- No se vuelve a renunciar a la prioridad de la web: se borra `setRendererPriority`. — Sin música ni descargas
  la app pierde igualmente la prioridad entera, así que no gasta más batería.
- Acción nueva `resume()`: «que suene», segura aunque se repita. La usan la notificación, el coche y los widgets.
  — `togglePlay` depende de un estado que puede no coincidir con el audio.
- Mientras se prepara una recomendada, la notificación enseña lo que quiere el usuario (sonando o en pausa).
- Si `play()` falla, se vuelve a cargar la canción en el mismo segundo, una vez. Si falla otra vez, aviso y registro.
- **Seguir sola:** Android no avisa cuando la otra app pide el audio para siempre, como suelen hacer las de vídeo.
  Se mira qué suena en el móvil (`AudioPlaybackCallback`, sin permiso nuevo): si otra app empezó a sonar al
  cortarnos y lleva 2 s callada, seguimos.
- No sigue si pausó el usuario, se quitaron los auriculares, no se vio sonar a otra app en 5 s o pasaron 30 min.

**Prioridad de descarga**

| Nivel | Nombre   | Qué es                                                      |
| ----- | -------- | ----------------------------------------------------------- |
| 3     | `now`    | La recomendada que se acaba de tocar y se está esperando    |
| 2     | `soon`   | Recomendadas que van a sonar (la actual y las 2 siguientes) |
| 1     | `mix`    | Mixes por adelantado                                        |
| 0     | `normal` | El resto: descargas del usuario, playlists importadas       |

- Solo hay una `now`: la última tocada. La anterior baja a `soon`. Dentro del mismo nivel, orden de llegada.
- **Descarga en marcha:** solo `now` la interrumpe, y solo si va por debajo del 70 %. La interrumpida vuelve a ser
  la primera de su nivel, sin contar como fallo, y empieza de cero (son 3-4 MB). Los demás niveles esperan su turno.
- `now` se salta la espera que deja un fallo de red.

**Mixes**

- Dos huecos por mix: el **visible** (`mixes`) y el **siguiente** (`next`). El siguiente pasa a visible solo si está
  completo y el visible ya no es de hoy (o de esta semana).
- Si la app no se abre en varios días, el siguiente que quedó listo sale como el de hoy: nadie lo ha visto aún.
- El diario de mañana se prepara en cuanto el de hoy es visible. Las próximas Novedades, desde el viernes.
  — Con toda una semana de adelanto no aprenderían de lo último escuchado.
- **Primera vez:** la tarjeta dice «Descargando tu mix: 12 de 30» y no se puede abrir; o por qué espera (internet,
  wifi, espacio).
- **Canción propia borrada:** se quita del mix. Si quedan menos de 3 canciones, se tira y se hace otro.
- **Canción que falla siempre:** se quita del mix al segundo fallo que cuenta. Un fallo cuenta al momento si en la
  misma pasada llegan otras canciones. Si no llega ninguna, o fallan 3 seguidas (y entonces se para 30 min), puede ser
  YouTube o la red: solo cuenta si esa canción ya fallaba así hace 1 h o más, sin ninguna descarga buena entre medias.
  Primero se prueban las no intentadas y las intentadas hace más tiempo. Así un corte de hasta 1 h no quita ninguna.
  La hora de cada duda se guarda en `mixes-v2`, así que cerrar la app no reinicia la cuenta.
- **Otro almacenamiento:** se tiran los dos huecos y se empieza de nuevo, como en la fase 19.
- **Poco espacio:** con menos de 500 MB libres no se descarga y sigue el anterior.
- **Mix que cambia mientras suena:** la cola sigue igual y sus canciones no se borran hasta poner otra lista.
- **Limpieza:** las nuevas del mix viejo las borra `useSimilar.cleanup()`, ya que dejan de estar protegidas. Las
  propias pasan a ser descargas automáticas normales, y decide la rotación.
- Las propias de Cloudflare y Drive usan un modo nuevo, `mix`, que no gasta la cuota de «Música sin conexión».
  — Con la cuota por defecto (120 min), un solo mix la llenaría.
- El siguiente ya no se hace «solo con propias» sin internet: se queda el anterior. Desaparece `pendingNew`.
- **Desde la 0.23:** el diario guardado y las Novedades de esta semana entran como «siguiente». Si están completos
  aparecen al momento; si no, se terminan de descargar antes de salir. Unas Novedades de otra semana se tiran.
- Gasto calculado con 3,5 MB por canción: unos 400 MB a la semana y 200 MB ocupados, solo de nuevas. Con la música
  en la nube, además, las propias que falten.
- No cambian el aprendizaje, su permiso (ADR 0014) ni las reglas de la fase 19 que no se citan aquí.

## Contratos (interfaces compartidas)

Rutas web relativas a `apps/web/`. Código y comentarios en inglés.

```ts
// src/downloads/types.ts (T4)
/** 3 now · 2 soon · 1 mix · 0 normal (default). Same numbers as DownloadOrder.java. */
export type DownloadPriority = 0 | 1 | 2 | 3;
export const PRIORITY = { normal: 0, mix: 1, soon: 2, now: 3 } as const;
// NativeJob gains `priority?: DownloadPriority`. Downloader.queue with a known jobId only raises it.

// src/stores/similar.ts (T4)
preload(id: string): Promise<WaitOutcome>; // same signature; priority `mix`, waits up to 10 min

// src/native/askeNative.ts (T5), implemented in Java by T2
watchInterruption(options: { active: boolean }): Promise<void>;
addListener(event: 'interruptionEnded', listener: () => void): Promise<PluginListenerHandle>;
// Headphones unplugged (emitted while playing or watching): the web treats it as a user pause.
addListener(event: 'becomingNoisy', listener: () => void): Promise<PluginListenerHandle>;

// src/player/types.ts (T5): added to PlayerState
/** Makes it sound; does nothing if it already does. */
resume: () => void;

// src/lib/power.ts (T3)
/** Wi-Fi, or mobile data if the user allows it. Unknown (undefined) is not Wi-Fi. */
export function mixNetworkAllowed(wifi: boolean | undefined, allowMobile: boolean): boolean;
/** Visible: yes. Hidden: only while playing, and charging or with battery saver off. */
export function mayDownloadMixNow(playing: boolean): Promise<boolean>;

// src/stores/prefs.ts (T3): mixesOnMobileData: boolean (default false)

// src/offline/planner.ts (T6): OfflineMode = 'pinned' | 'auto' | 'mix'
// src/stores/offline.ts (T6)
/** Saves a cloud song for a mix; true if its audio is on the phone at the end. Never rejects. */
downloadForMix(trackId: string): Promise<boolean>;
/** 'auto' → 'mix' for the ids in `keep`; 'mix' → 'auto' for the others. 'pinned' never changes. */
syncMixSongs(keep: ReadonlySet<string>): Promise<void>;

// src/mixes/types.ts (T6)
export interface Mix {
  kind: MixKind; key: string; builtAt: number; ids: string[]; newIds: string[]; // no pendingNew
}
export interface NextMix extends Mix { fails: Record<string, number> }
export type MixStatus =
  | 'idle' | 'building' | 'downloading' | 'needsNetwork' | 'needsWifi' | 'noSpace' | 'failed' | 'small';

// src/mixes/cycle.ts (T6), pure
export type AudioState = 'ready' | 'missing' | 'gone';
export type AudioOf = (id: string) => AudioState;
export const MIN_SONGS = 3, MAX_FAILS = 2;
export function currentKey(kind: MixKind, now: number): string;
export function nextKey(kind: MixKind, now: number): string;      // tomorrow, or next Monday
export function isCurrent(mix: Mix | undefined, now: number): boolean;
export function shouldPrepare(kind: MixKind, visible: Mix | undefined, now: number): boolean;
export function withoutGone<T extends Mix>(mix: T, audio: AudioOf): T;      // same object if unchanged
export function missingIds(mix: Mix, audio: AudioOf): string[];
export function isComplete(mix: Mix, audio: AudioOf): boolean;    // nothing missing and >= MIN_SONGS
export function withFailures(next: NextMix, ids: readonly string[]): NextMix; // drops at MAX_FAILS
export function promote(next: NextMix, now: number): Mix;         // key = currentKey, builtAt = now
export function fromV1(saved: unknown, now: number): Partial<Record<MixKind, NextMix>>;

// src/mixes/preload.ts (T6)
export type PreloadBlock = 'off' | 'offline' | 'wifi' | 'space' | 'power';
export interface PreloadDeps {
  pending(): readonly string[];                 // read again before each song
  blocked(): Promise<PreloadBlock | null>;      // checked before each song
  download(id: string): Promise<WaitOutcome>;
  onSettled(id: string, ok: boolean): void;     // after each one: progress and promotion
  onFailed(ids: readonly string[]): void;       // failures that count
  doubts(): Readonly<Doubts>;                   // Record<songId, first doubtful failure>, from types.ts
  setDoubts(doubts: Doubts): void;              // the store saves them in mixes-v2
  now(): number;
}
export function createPreloader(deps: PreloadDeps): () => Promise<PreloadBlock | 'broken' | 'done'>;

// src/stores/mixes.ts (T7): the rest of the store API stays as it is
next: Partial<Record<MixKind, NextMix>>;
progress: Partial<Record<MixKind, { done: number; total: number }>>;
```

```java
// DownloadOrder.java (T1), pure: no android.*
static final int NORMAL = 0, MIX = 1, SOON = 2, NOW = 3, PREEMPT_BELOW_PCT = 70;
interface Item { String id(); int priority(); void setPriority(int value); }
static <T extends Item> void insert(List<T> queue, T item);       // last of its level; NOW: first, others go to SOON
static <T extends Item> boolean raise(List<T> queue, String id, int priority);
static <T extends Item> void putBack(List<T> queue, T item);      // first of its level
static boolean shouldPreempt(int running, int incoming, int pct);

// InterruptionRules.java (T2), pure: no android.*
enum Outcome { WAIT, ENDED, CANCELED }
InterruptionRules(long startedAt);
Outcome check(long now, boolean otherAudio, boolean inCall);
```

Guardado: `mixes-v2` en el almacén `kv` (`{ home, mixes, next, doubts }`; `doubts` puede faltar y solo guarda
canciones que sigan en algún mix). `mixes-v1` se lee una vez y se deja en `null`.

## Tareas

### T1 · Cola de Android con prioridades · Grupo A · Estado: HECHA

- Archivos (exclusivos), en `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/`:
  `DownloadOrder.java` (nuevo), `DownloadQueue.java`, `DownloadService.java`, `DownloaderPlugin.java`; y
  `apps/mobile/android/app/src/test/java/io/github/ando144/askestream/DownloadOrderTest.java` (nuevo)
- Leer como contexto: `DownloadWorker.java`, `WidgetDisplayTest.java` (estilo de JUnit)
- Qué hacer:
  - `DownloadOrder` según el contrato. Al subir una a `NOW`, las demás `NOW` bajan a `SOON`.
  - `DownloadQueue.Job`: campo `priority`, que implementa `Item`. Guardarlo en el JSON; si falta, 0; al leer del disco,
    `NOW` baja a `SOON`. `add` usa `insert`; si el id ya está en cola o en marcha, solo sube su prioridad. Si la nueva
    es `NOW`, la que está en marcha baja a `SOON` si lo era. `requeueCurrent` usa `putBack`.
  - `DownloaderPlugin.queue`: leer `priority` (0 por defecto, limitada a 0-3). Si llega alguna `NOW`, avisar al servicio.
  - `DownloadService`: aviso «hay una urgente», en el hilo principal: `notBefore = 0` y, si `shouldPreempt`, parar el
    proceso con `destroyProcessById` y recordar su id **solo si devolvió `true`**. En `onResult`, si ese id acaba con
    `canceled`, `requeueCurrent(false)` y `pump()`, sin avisar a la web. Si acabó bien, es un resultado normal.
  - Si el usuario cancela la interrumpida antes de que vuelva a la cola, no debe volver: `cancel` borra ese recuerdo.
  - Borrar `setRendererPriority` y su llamada, con un comentario breve de por qué no se toca la prioridad.
- TDD: sí (`DownloadOrder`)
- Criterios de aceptación:
  - [ ] Con `normal, normal`, llega `mix`, `soon` y `now`: el orden es `now, soon, mix, normal, normal`.
  - [ ] Dos `now` seguidas: primera la última, y la otra queda como `soon`.
  - [ ] `shouldPreempt` es `true` solo con `NOW` contra un nivel menor por debajo del 70 %.
  - [ ] Una cola guardada por la 0.23 se lee sin perder nada.
  - [ ] No queda ninguna llamada a `setRendererPriorityPolicy`.
- Verificación: releer el diff; compila y prueba JUnit solo en CI (ver «Verificación final»)

### T2 · Saber cuándo deja de sonar la otra app · Grupo A · Estado: HECHA

- Archivos (exclusivos), en las mismas carpetas: `InterruptionRules.java` (nuevo), `InterruptionWatcher.java` (nuevo),
  `AskeNativePlugin.java`, y en `src/test`, `InterruptionRulesTest.java` (nuevo)
- Qué hacer:
  - `InterruptionRules`: `CANCELED` si en 5 s no se ha visto audio ajeno, o a los 30 min; `ENDED` si se vio y lleva 2 s
    seguidos sin audio ajeno ni llamada; si no, `WAIT`. Una llamada cuenta como audio ajeno.
  - `InterruptionWatcher`: con `active: true`, mira cada segundo en el hilo principal y además con
    `AudioManager.registerAudioPlaybackCallback`. «Audio ajeno» es alguna configuración activa con uso `MEDIA`, `GAME`,
    `UNKNOWN`, `ASSISTANT` o `VOICE_COMMUNICATION` (no notificaciones ni sonidos del sistema). «Llamada» es
    `getMode() != MODE_NORMAL`. `ACTION_AUDIO_BECOMING_NOISY` lo recibe `AskeNativePlugin` y cancela. Al acabar por lo que sea, soltar el temporizador,
    el aviso y el receptor. Empezar dos veces reinicia; parar dos veces no falla.
  - `AskeNativePlugin`: método `watchInterruption` y evento `interruptionEnded`, solo con `ENDED`. Parar en
    `handleOnDestroy`.
- TDD: sí (`InterruptionRules`)
- Criterios de aceptación:
  - [ ] Un silencio de 1 s entre dos vídeos no da `ENDED`; uno de 2 s, sí.
  - [ ] Sin audio ajeno en los primeros 5 s, `CANCELED` (auriculares quitados).
  - [ ] Durante una llamada nunca da `ENDED`.
  - [ ] Ningún permiso nuevo en el manifiesto.
- Verificación: releer el diff; compila y prueba JUnit solo en CI

### T3 · Textos, preferencia e interruptor de datos · Grupo A · Estado: HECHA

- Archivos (exclusivos): `src/i18n/recommend.ts`, `src/i18n/es.ts`, `src/i18n/en.ts`, `src/i18n/eu.ts`,
  `src/stores/prefs.ts`, `src/lib/power.ts`, `src/components/settings/RecommendationsSection.tsx`, `test/power.test.ts`
- Qué hacer:
  - Textos de la tabla en los tres idiomas; el inglés, equivalente y sencillo. `offline.modeMix` va en `es/en/eu.ts`, junto
    a `offline.auto`; el resto, en `recommend.ts`.
  - `prefs.ts`: `mixesOnMobileData`, `false` por defecto; quitar «on wifi» del comentario de `mixesEnabled`.
  - `power.ts`: las dos funciones del contrato, junto a las que hay. Datos desconocidos cuentan como «no».
  - Ajustes: interruptor `id="mixes-mobile-data"` debajo del de mixes, visible solo si los mixes están encendidos. Al
    cambiarlo, guarda la preferencia y llama a `useMixes.getState().refresh()`.

| Clave                  | es                                                                                                                                                                               | eu                                                                                                                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `mixes.dailyHint`      | Mitad tuyas, mitad nuevas. Cambia cada día.                                                                                                                                      | Erdiak zureak, erdiak berriak. Egunero aldatzen da.                                                                                                                                                          |
| `mixes.previousHint`   | El nuevo se está preparando. Mientras, tienes el anterior.                                                                                                                       | Berria prestatzen ari da. Bitartean, aurrekoa duzu.                                                                                                                                                          |
| `mixes.downloading`    | Descargando tu mix: {done} de {total}                                                                                                                                            | Zure nahasketa deskargatzen: {done}/{total}                                                                                                                                                                  |
| `mixes.needsWifi`      | Se descarga cuando tengas wifi. En Ajustes puedes permitir datos móviles.                                                                                                        | Wifia duzunean deskargatuko da. Ezarpenetan datu mugikorrak baimen ditzakezu.                                                                                                                                |
| `mixes.noSpace`        | No queda sitio en el móvil. Libera espacio y lo preparamos.                                                                                                                      | Ez dago lekurik mugikorrean. Egin lekua eta prestatuko dugu.                                                                                                                                                 |
| `mixes.settingHint`    | Prepara dos listas en Playlists y las descarga enteras antes de enseñarlas. Las nuevas son unos 400 MB a la semana y ocupan unos 200 MB; si tu música está en la nube, algo más. | Bi zerrenda prestatzen ditu Zerrendak atalean eta osorik deskargatzen ditu erakutsi aurretik. Berriak 400 MB inguru dira astean eta 200 MB inguru hartzen dute; zure musika hodeian badago, zerbait gehiago. |
| `mixes.mobileData`     | Descargar los mixes con datos móviles                                                                                                                                            | Deskargatu nahasketak datu mugikorrekin                                                                                                                                                                      |
| `mixes.mobileDataHint` | Apagado, solo se descargan con wifi. Encendido, gasta datos: unos 3-4 MB por canción.                                                                                            | Itzalita, wifiarekin bakarrik deskargatzen dira. Piztuta, datuak gastatzen ditu: 3-4 MB inguru abesti bakoitzeko.                                                                                            |
| `offline.modeMix`      | Del mix                                                                                                                                                                          | Nahasketakoa                                                                                                                                                                                                 |

- TDD: sí (`power.ts`); no en el resto
- Criterios de aceptación:
  - [ ] Todas las claves están en es, en y eu, y el interruptor nace apagado también para quien ya tenía preferencias.
  - [ ] Sin saber si hay wifi y con el interruptor apagado, `mixNetworkAllowed` da `false`.
  - [ ] Ningún texto dice ya «solo con wifi» sin nombrar el interruptor, ni «200 MB a la semana».
- Verificación: `npx vitest run test/i18n.test.ts test/power.test.ts --root apps/web`

### T4 · Prioridad desde la web · Grupo B · Estado: HECHA

- Archivos (exclusivos): `src/downloads/types.ts`, `src/similar/download.ts`, `src/similar/wait.ts`,
  `src/stores/similar.ts`, `test/fake-native/downloader.ts`, `test/similarStore.test.ts`,
  `test/similarStoreModes.test.ts`, `test/similarStoreMocks.ts`, `test/similarStoreSetup.ts`,
  `test/similarDownload.test.ts`, `test/similarWait.test.ts`
- Leer como contexto: `DownloadOrder.java` (T1), `src/player/suggestionGate.ts`, `src/similar/mix.ts`
- Qué hacer:
  - `downloadSuggestion(track, priority)` pasa la prioridad en el trabajo.
  - En `similar.ts`, `inFlight` pasa de `Set` a un mapa con la prioridad pedida. La espera del reproductor pide `now`;
    `prefetch`, `soon`; `preload`, `mix`. Se vuelve a pedir si la nueva prioridad es mayor. `now` se pide **siempre**,
    aunque ya constara: el móvil pudo bajarla a `soon` al tocar otra. Lo recuperado de `Downloader.pending()` entra con 0.
  - `preload` espera hasta 10 min (`MIX_WAIT_MS` en `wait.ts`); el reproductor sigue en 180 s.
  - `fake-native/downloader.ts`: imitar el orden y la interrupción del móvil. Registrar `priority <videoId> <n>` solo si no
    es 0 y `preempt <videoId>`, sin cambiar los registros que ya leen otros tests.
- TDD: sí
- Criterios de aceptación:
  - [ ] Tocar una que ya estaba pedida como `mix` la vuelve a pedir como `now`.
  - [ ] Tocar A, luego B y otra vez A deja A como `now`.
  - [ ] `prefetch` y `preload` no repiten una petición igual o menor.
  - [ ] Las descargas del usuario siguen sin prioridad (0).
- Verificación: `npx vitest run test/similarStore.test.ts test/similarStoreModes.test.ts test/similarDownload.test.ts test/similarWait.test.ts --root apps/web`

### T5 · Play que siempre responde y seguir sola · Grupo B · Estado: HECHA

- Archivos (exclusivos): `src/native/askeNative.ts`, `src/player/resume.ts` (nuevo), `src/player/interruption.ts` (nuevo),
  `src/player/runtime.ts`, `src/player/audioEvents.ts`, `src/player/mediaSession.ts`, `src/player/stallRecovery.ts`,
  `src/player/types.ts`, `src/stores/player.ts`, `src/auto/sync.ts`, `src/widget/launch.ts`,
  `test/fake-native/askeNative.ts`, `test/playerResume.test.ts` (nuevo), `test/interruption.test.ts` (nuevo),
  `test/mediaSession.test.ts` (nuevo), `test/autoSync.test.ts`, `test/widgetLaunch.test.ts` y, solo si hay que adaptarlos,
  `test/player{Offline,PauseDuringLoad,Shuffle,Suggested,SuggestionWait}.test.ts`
- Leer como contexto: «Diagnóstico» de este plan, `src/player/stallWatchdog.ts`, `src/player/suggestionGate.ts`
- Qué hacer:
  - `resume()`: en `idle`, nada; preparando una recomendada, marca que debe sonar; radio parada, la arranca; sin fuente o
    con error, `loadCurrent(true, posición)`; audio parado, `play()`; si ya suena, nada. No mira `isPlaying`.
  - `resume.ts`: si `play()` falla y no es `AbortError` ni hubo otra carga o una pausa del usuario, `console.warn` y recargar
    en el mismo segundo, una vez. Si vuelve a fallar, `isPlaying: false` y `toast.playbackError`. `togglePlay` usa lo mismo.
  - Notificación: `play` llama a `resume()`; se mantiene `retryHandler` si está atascada y el audio no está en pausa.
    `auto/sync.ts` y `widget/launch.ts` también usan `resume()`.
  - Preparando una recomendada, la notificación recibe `playing` o `paused` según lo que quiera el usuario, también al
    pulsar pausa y play durante la espera.
  - `runtime.ts`: `pauseAudio()` marca la pausa como nuestra (solo si estaba sonando) y pausa. Todas las pausas del audio
    principal pasan por ahí: `userPause`, las de `stores/player.ts` y la de `stallRecovery.ts`. `play` limpia la marca.
  - `interruption.ts` (con dependencias inyectadas; solo Android): una pausa que no es nuestra, ni fin de canción, ni error, es
    un corte y llama a `watchInterruption({ active: true })`. Con `interruptionEnded`, si sigue parada, es la misma canción o
    emisora y el usuario no ha tocado nada, `resume()`. Un `play`, una pausa del usuario u otra carga anulan la vigilancia.
  - `fake-native/askeNative.ts`: guardar si se vigila y ofrecer `window.__endInterruption()` para los tests.
  - `stores/player.ts` tiene 741 líneas: lo nuevo va en los archivos nuevos y no debe pasar de 800.
- TDD: sí
- Criterios de aceptación:
  - [ ] Con una recomendada preparándose, el play de la notificación hace que suene al estar lista.
  - [ ] Con `isPlaying: true` y el audio parado, `resume()` arranca el audio.
  - [ ] `play()` falla una vez: suena tras recargar, en el mismo segundo. Falla dos: aviso y sin bucle.
  - [ ] Corte ajeno y fin del corte: sigue sola. Pausa del usuario antes, o durante el corte: no sigue.
  - [ ] Fin de lista, fin de canción, temporizador de sueño y modo estudio no cuentan como corte.
- Verificación: `npx vitest run test/playerResume.test.ts test/interruption.test.ts test/mediaSession.test.ts test/autoSync.test.ts test/widgetLaunch.test.ts test/playerOffline.test.ts test/playerPauseDuringLoad.test.ts test/playerShuffle.test.ts test/playerSuggested.test.ts test/playerSuggestionWait.test.ts --root apps/web`

### T6 · Lógica del mix siguiente y canciones de la nube · Grupo B · Estado: HECHA

- Archivos (exclusivos): `src/mixes/types.ts`, `src/mixes/dates.ts`, `src/mixes/compose.ts`, `src/mixes/cycle.ts` (nuevo),
  `src/mixes/preload.ts`, `src/offline/planner.ts`, `src/stores/offline.ts`, `src/views/OfflineView.tsx`,
  `test/mixesDates.test.ts`, `test/mixesCompose.test.ts`, `test/mixesCycle.test.ts` (nuevo), `test/mixesPreload.test.ts`,
  `test/planner.test.ts`, `test/offlineMix.test.ts` (nuevo)
- Leer como contexto: «Decisiones» de este plan, `test/offlineHidden.test.ts`, `src/similar/wait.ts`
- Qué hacer:
  - `compose.ts`: `DAILY_OWN = 15`, `DAILY_NEW = 15` y `newSongsFor(n) = min(DAILY_NEW, n)`. `spreadNew` no cambia.
  - `cycle.ts` según el contrato. Fechas con aritmética de calendario, como `dates.ts`. `shouldPrepare`: siempre en el diario;
    en el semanal, si el visible no es de esta semana o es viernes, sábado o domingo. `fromV1` acepta datos rotos o vacíos y
    aplica la regla de migración de «Decisiones».
  - `preload.ts`: una canción cada vez y nunca dos bucles. Una canción no se repite antes de 10 min; van primero las no
    intentadas y las intentadas hace más tiempo. Con 3 fallos seguidos para, devuelve `broken` y no vuelve a empezar en
    30 min. Un fallo cuenta (`onFailed`) si en la pasada llega alguna canción y la pasada no acaba en `broken`; si no,
    solo si esa canción ya fallaba así hace 1 h o más (un acierto borra esas dudas). Las dudas entran y salen por
    `doubts()` y `setDoubts()`; una hora futura (cambio de reloj) vuelve a contar desde ahora. `cancelled` no cuenta; `timeout`
    cuenta como fallo y para el bucle. Un fallo sin red no cuenta.
  - Modo `mix`: la rotación no lo borra ni lo suma a la cuota, salvo que la canción ya no esté en la biblioteca. «Eliminar
    descargas automáticas» no lo toca. Fijar la canción a mano la pasa a `pinned`.
  - `downloadForMix`: si ya está en el móvil, no descarga. Reutiliza `download()`; los errores se registran.
  - `OfflineView`: las `mix` se ven en la lista con la etiqueta `offline.modeMix`.
- TDD: sí (no en `OfflineView`)
- Criterios de aceptación:
  - [ ] Con 15 y 15 se alternan, empezando por una propia; con 6 propias salen como mucho 6 nuevas.
  - [ ] Un siguiente incompleto nunca es `isComplete`; si lo único que falta está borrado, sí.
  - [ ] Dos fallos que cuentan quitan la canción; 3 o 5 canciones malas no dejan el mix sin completar; un corte de
        YouTube de hasta 1 h no quita ninguna.
  - [ ] Cambio de hora, de semana y de año correctos en `nextKey`.
  - [ ] Con la cuota llena, las canciones del mix siguen en el móvil; al soltarlas decide la rotación.
- Verificación: `npx vitest run test/mixesDates.test.ts test/mixesCompose.test.ts test/mixesCycle.test.ts test/mixesPreload.test.ts test/planner.test.ts test/offlineMix.test.ts test/offlineHidden.test.ts --root apps/web`

### T7 · Almacén de mixes y tarjetas · Grupo C · Estado: HECHA

- Archivos (exclusivos): `src/stores/mixes.ts`, `src/mixes/build.ts` (nuevo), `src/mixes/watch.ts`,
  `src/components/mixes/MixCards.tsx`, `src/views/MixView.tsx`, `test/mixesStore.test.ts`, `test/mixesWatch.test.ts`
- Leer como contexto: lo hecho en T3, T4 y T6; `src/stores/similar.ts`, `src/native/askeNative.ts` (`storageInfo`)
- Qué hacer:
  - Sacar a `mixes/build.ts` la búsqueda y composición de hoy; ningún archivo pasa de 400 líneas.
  - `load()`: `mixes-v2`; si no existe, `fromV1`. Si cambia el almacenamiento, vacío. Nunca rechaza. Al guardar por primera
    vez en `mixes-v2`, dejar `mixes-v1` en `null`.
  - `refresh()`, en este orden: quitar lo borrado; **pasar a visible lo que ya esté completo, sin esperar a la red**; preparar
    lo que toque (`shouldPrepare` y sin `next`); descargar por adelantado. Exige además `useOffline.ready`.
  - Diario: 8 semillas (antes 5), porque ahora hacen falta 15 nuevas; penaliza las del visible. Sin red o si falla YouTube no
    se crea el siguiente: `needsNetwork` o `failed`, con la espera de 30 min que ya había.
  - Orden de descarga: lo que falte del visible; los siguientes de un tipo que aún no tiene visible (diario y semanal); el diario
    siguiente y el semanal siguiente. Las `sg-` con
    `useSimilar.preload`; las propias, con `downloadForMix`.
  - Bloqueos: apagado, sin red, `mixNetworkAllowed(isOnWifi(), mixesOnMobileData)`, menos de 500 MB libres y
    `mayDownloadMixNow`. Si `storageInfo` falla, se registra y se sigue. **Quitar** la espera a las descargas del usuario.
  - Tras cada canción, actualizar `progress` y pasar a visible si está completo; entonces, volver a llamar a `refresh()` para
    preparar el siguiente. `onFailed` aplica `withFailures`; si quedan menos de `MIN_SONGS`, se tira y se espera 30 min.
  - Protección y `syncMixSongs`: ids de `mixes` y `next`, más las que sigan en la lista que suena (`original`). Después,
    `cleanup()`. Al apagar los mixes, `syncMixSongs` se queda solo con la lista que suena.
  - `status` explica por qué no avanza el siguiente (`wifi` → `needsWifi`, `space` → `noSpace`, `broken` → `failed`).
  - Tarjetas: con mix de hoy, el texto de siempre; con uno anterior, `previousHint`; sin ninguno, el estado, con `downloading`
    y sus números. Sin mix no hay enlace. `MixView` usa los mismos textos.
  - `watch.ts`: llamar también cuando `useOffline.ready` pase a verdadero y cuando cambie `mixesOnMobileData`.
- TDD: sí (no en tarjetas ni vista)
- Criterios de aceptación:
  - [ ] En ningún momento hay en `mixes` un mix con una canción sin audio al pasar a visible.
  - [ ] Preparado ayer y sin internet hoy: sale el nuevo al momento. Sin preparar: sigue el de ayer entero.
  - [ ] Tres días sin abrir la app: sale el que estaba listo, con la fecha de hoy, y se prepara el de mañana.
  - [ ] Con datos y el interruptor apagado no se descarga nada; al encenderlo, sí.
  - [ ] Descargas del usuario en marcha no paran los mixes.
  - [ ] Con la biblioteca en Cloudflare, el mix espera también a sus canciones propias.
  - [ ] Borrar una propia, quedarse sin espacio, cambiar de almacenamiento o una canción que falla siempre no deja el mix
        bloqueado ni enseña uno a medias.
  - [ ] Datos de la 0.23: completo sale al momento; incompleto, al terminar.
- Verificación: `npx vitest run test/mixesStore.test.ts test/mixesWatch.test.ts test/i18n.test.ts --root apps/web`

### T8 · Ayuda, privacidad y documentos · Grupo C · Estado: HECHA

- Archivos (exclusivos): `src/help/articles/listen.ts`, `src/help/articles/problems.ts` y, en la raíz, `docs/PRIVACY.md`,
  `docs/android.md`, `docs/v2/architecture.md`, `docs/ESTADO.md`
- Leer como contexto: este plan, `src/i18n/recommend.ts`
- Qué hacer (ayuda en es, en y eu, sencilla y con los mismos enlaces):
  - Artículo `mixes`: mitad tuyas y mitad nuevas, hasta 15 y 15; se descargan enteros antes de aparecer; mientras, se queda el
    anterior; primera vez; wifi e interruptor de datos; espacio y gasto; canciones que no se pueden descargar se quitan; con la
    música en la nube también se guardan las tuyas. Quitar «hasta 20», «5 como mucho» y «solo con sus canciones sin internet».
  - Artículo `similar-songs`: las que van a sonar se descargan antes que las demás descargas.
  - Artículo nuevo `music-stops` en `problems.ts`: otra app corta la música, cuándo sigue sola y cuándo no, y qué hacer si no
    responde (permitir la batería sin límites, con enlace al artículo que ya lo explique, si lo hay).
  - `PRIVACY.md` (en y es, y la fecha): la app pregunta a YouTube cada día y descarga las canciones de los mixes por
    adelantado; para seguir sola mira si otra app está sonando, sin saber cuál, y no guarda ni envía nada.
  - `docs/android.md`: corregir el párrafo de la prioridad de la web (líneas 134-139); añadir los niveles de descarga, la
    interrupción, el seguir sola y la tabla de pruebas en el móvil de este plan.
  - `docs/v2/architecture.md`: fila 20 sin marcar y nota breve; la nota de la 19 debe decir que se publicó en v0.23.0.
  - `docs/ESTADO.md`: la fase 20 en curso en lugar de la petición «sin empezar», con lo pendiente de probar en el móvil.
- TDD: no
- Criterios de aceptación:
  - [ ] Ningún texto cita 20 y 5, ni «solo con wifi» sin el interruptor, ni promete que siempre siga sola.
  - [ ] Lo demostrado y lo supuesto del fallo del play aparecen separados.
- Verificación: `npx vitest run test/help.test.ts --root apps/web && npm run docs:check`

### T9 · Tests de navegador · Grupo D · Estado: HECHA

- Archivos (exclusivos): `test/browser/v22_mixes.py`, `test/browser/v24_play_priority.py` (nuevo), `test/browser/README.md`
- Leer como contexto: `test/browser/v18_similar.py`, `test/fake-native/downloader.ts`, `test/fake-native/askeNative.ts`
- Qué hacer:
  - `v22`: leer `mixes-v2`. Comprobar: la tarjeta no es un enlace hasta estar completo y cuenta «n de total»; mañana se prepara
    hoy; al cambiar de día sin red sale el nuevo y suena; con datos no se descarga y sigue el anterior con `previousHint`;
    al encender el interruptor, sí; una canción que falla no bloquea; datos de la 0.23 completos e incompletos; lunes; apagar.
  - `v24`: con descargas del usuario en marcha y una descarga lenta (`aske:test-suggestion-delay-ms`), tocar una recomendada
    la pone la primera y la interrumpida termina después; pausa del audio desde fuera y `window.__endInterruption()`: sigue
    sola; con pausa del usuario, no.
  - Fijar `aske:stats-consent-v2` = `"off"`. Actualizar la tabla y el texto del README.
  - Si un test descubre un fallo de la app, no arreglarlo: apuntarlo en la respuesta con los pasos.
- TDD: no
- Criterios de aceptación:
  - [ ] Los dos acaban en `ALL OK`, sin errores de página.
- Verificación: `npm run build -w @aske/web -- --mode fakenative`, reiniciar `wrangler dev` y
  `python3 apps/web/test/browser/v22_mixes.py && python3 apps/web/test/browser/v24_play_priority.py`

## Verificación final (la ejecuta el revisor)

```
npx prettier --write docs/plan/PLAN.md            # format:check también mira este archivo
npm run check
npm run build -w @aske/web -- --mode fakenative   # y reiniciar wrangler dev
python3 apps/web/test/browser/v18_similar.py
python3 apps/web/test/browser/v22_mixes.py
python3 apps/web/test/browser/v24_play_priority.py
python3 apps/web/test/browser/v9_095.py           # regresión de descargas
npm run build                                     # deja el dist normal; reiniciar wrangler dev
npm run test:e2e
```

Java: solo en CI. Tras el commit y el `git push`, con permiso de Andoni: `gh workflow run android.yml --ref main`. Compila,
pasa JUnit y deja el APK de prueba, sin publicar. Hasta que pase, T1 y T2 no están comprobadas.

Revisar además que `stores/similar.ts` no importa `stores/mixes.ts`, que ningún archivo pasa de 800 líneas y que los números
de prioridad son iguales en Java y TypeScript.

## Riesgos / dudas abiertas

- **Duda para Andoni: ¿cuánto tiempo puede pasar para que la música siga sola?**
  - Hasta 30 minutos (recomendada, y es lo que hace el plan): cubre un buen rato en Twitter.
  - Hasta 10 minutos: menos sorpresas, pero tras un rato largo hay que pulsar play.
  - Sin límite: podría empezar a sonar horas después.
- **Duda para Andoni: ¿qué versión de Android tiene su móvil?** Si es 12 o anterior, hay que revisar además los botones de la
  notificación (ver «Diagnóstico»). Con la 13 o posterior no hace falta nada.
- **Aviso para Andoni:** con 15 nuevas al día, el gasto sube de unos 200 a unos 400 MB a la semana, y el espacio, de 100 a 200 MB.
- La causa del fallo del play no se puede demostrar sin un móvil; por eso se prueba antes con la 0.23.1.
- Seguir sola no es seguro: un vídeo sin sonido que la otra app mantenga abierto puede contar como audio, y entre dos vídeos
  separados más de 2 s la música puede volver un momento.
- Los mixes solo se preparan con la app abierta o sonando. Quien no la abra con wifi seguirá viendo el anterior.
- Algunos fabricantes cierran apps en segundo plano aunque suenen; ahí la solución sigue siendo «batería sin límites».
- Si varias canciones fallan siempre, el mix saldrá con menos de 30.
