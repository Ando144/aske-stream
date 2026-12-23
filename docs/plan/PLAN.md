# PLAN: Recomendaciones que aprenden, chispa de Parecidas y mixes (fase 19)

Fecha: 2026-12-23 · Estado: COMPLETADO

## Objetivo

La app aprende, solo en el móvil y con permiso aparte, de lo que se escucha, se salta y se guarda.
Parecidas pasa a encenderse y apagarse con una chispa en el reproductor grande y ordena mejor. En
Playlists aparecen «Mix de hoy» y «Novedades de la semana». Todo solo en Android (`isNative`) y en la
misma versión. No se publica, no se despliega y no se sube la versión.

Dos partes en un solo plan: **parte 1, aprender y chispa** (T1–T5) y **parte 2, mixes** (T6–T10).
Los grupos A–D mandan sobre el orden. Máximo 3 programadores a la vez.

| Grupo | Tareas     | Depende de |
| ----- | ---------- | ---------- |
| A     | T1, T2, T3 | nada       |
| B     | T4, T6, T7 | A          |
| C     | T5, T8, T9 | B          |
| D     | T10        | C          |

## Decisiones de arquitectura

**Aprender**

- Almacén nuevo `taste` (IndexedDB versión 9), separado de `plays`. — Es otro permiso: no se lee el
  historial de estadísticas para el gusto ni al revés, y cada uno se borra por su lado.
- Registrador propio (`taste/tracker.ts`) que reutiliza las funciones puras de `stats/listen.ts`, no
  `createListenTracker`. — Aquel escribe a medias mientras suena; este escribe solo al cerrar la escucha.
- Al cerrarse la app (`pagehide`) solo se guarda si ya va por el 80 %. — Un cierre nunca cuenta como salto.
- No es salto si la escucha empezó avanzada (canción retomada) o si llegó al final adelantando.
- Se calculan dos perfiles (vida media 7 y 60 días), cada uno acotado a −1…1, y se mezclan al 60/40.
  — Si se sumaran sin acotar, el fondo acumulado aplastaría a la semana.
- Un salto suelto se amortigua (`n / (n + 2)`), por canción y por artista. — Uno solo apenas pesa.
- Los registros de más de 180 días se borran al arrancar. Con el permiso apagado no se registra nada.
- Cerrar la hoja del permiso sin contestar no es una respuesta: Parecidas se enciende y se pregunta la
  próxima vez.

**Parecidas**

- Semillas: la que suena y las 3 siguientes propias (4 en total, antes 3 de 6). La que suena pesa el
  doble. Cada coincidencia entre semillas suma. — Más coincidencias sin disparar las peticiones.
- El gusto multiplica la nota de parecido entre 0,5 y 1,5. — Reordena; no trae canciones ajenas a la que suena.
- 1 de cada 5 sugeridas, si hay candidatas, es de un artista que no está en la biblioteca.
- Apagar cambia un número de turno (`epoch`): una búsqueda o reposición en vuelo comprueba su turno
  antes de tocar la cola y, si es viejo, no hace nada ni avisa. La chispa no se bloquea mientras busca:
  un toque la cancela.

**Mixes**

- `similar/protect.ts` es un registro sin dependencias: el almacén de mixes dice qué ids no se borran y
  `stores/similar.ts` lo consulta. — Evita la importación circular; `similar` nunca importa `mixes`.
- Las nuevas de los mixes viven en `useSimilar.tracks`. — Carátula, reproducción, espera y «Guardar» ya funcionan.
- Mix de hoy: hasta 20 propias y 5 nuevas (nunca más de la mitad de las propias). Novedades: 15 nuevas.
  — Son unos 200 MB a la semana y 100 MB ocupados, lo que Andoni aceptó.
- Con menos de 5 canciones en la biblioteca no hay mixes ni tarjetas.
- Sin internet, el Mix de hoy se hace solo con propias y se completa después. Las Novedades de la
  semana pasada siguen hasta que se pueden hacer las nuevas.
- Un mix guarda su almacenamiento (`home`). Si no coincide con el actual, se tira y se rehace.
- Si un mix caduca mientras suena, lo que queda en la cola no se borra hasta dejar la lista (ya lo hace `inUse`).
- Descarga previa de una en una, solo con `isOnWifi() === true`, sin descargas del usuario activas y con
  `mayRotateOfflineNow`. Al pulsar play en un mix se perdona lo marcado como `failed`.
- Fila propia para la vista del mix (`MixRow`), sin `TrackList` ni `TrackMenu`. — Ambos exigen canciones de la biblioteca.
- `similar-seen-v1` (sugeridas que ya sonaron, para no repetirlas) se queda como está, también sin permiso.
  Se cuenta en la política de privacidad.

## Contratos (interfaces compartidas)

Rutas relativas a `apps/web/`. Código y comentarios en inglés.

```ts
// src/taste/types.ts (T2)
export interface SongRef { title: string; artist: string }
/** -1 (skipped a lot) … 0 (unknown) … 1 (loved). */
export type Affinity = (song: SongRef) => number;
export interface TasteEvent {
  id: string;
  kind: 'listen' | 'keep';
  trackId: string;
  title: string;
  artist: string;
  /** True for temporary suggestions (`sg-…`). */
  suggested: boolean;
  at: number; // epoch ms
  /** Share of the song really listened to, 0…1. Always 1 for 'keep'. */
  ratio: number;
}

// src/taste/score.ts (T2)
export function artistKey(artist: string): string;
export function buildAffinity(events: readonly TasteEvent[], now: number): Affinity;

// src/taste/repo.ts (T2)
export interface TasteRepo {
  put(event: TasteEvent): Promise<void>;
  list(): Promise<TasteEvent[]>;
  purgeBefore(at: number): Promise<void>;
  clear(): Promise<void>;
}
export const idbTasteRepo: TasteRepo;
export function memoryTasteRepo(): TasteRepo;

// src/taste/tracker.ts (T2)
export function startTasteTracker(): () => void;

// src/stores/taste.ts (T2) — must not import player, similar, library or mixes
export type TasteConsent = 'unset' | 'on' | 'off';
export const useTaste: UseBoundStore<StoreApi<{
  consent: TasteConsent;
  /** Off also deletes everything learnt; false if deleting failed (a toast says so). */
  setEnabled(on: boolean): Promise<boolean>;
  /** Deletes what was learnt and keeps the permission. */
  clear(): Promise<boolean>;
}>>;
export function isLearning(): boolean;
/** null without permission or if reading fails (logged): callers then work without taste. */
export function loadAffinity(now?: number): Promise<Affinity | null>;
/** Does nothing without permission; never throws. */
export function recordKeep(song: SongRef & { trackId: string }): void;

// src/similar/youtube.ts (T3)
export interface Candidate extends RelatedVideo { relation: number } // > 0, higher is closer
export function youtubeCandidates(
  seeds: readonly LocalTrack[], lang: string,
  opts?: { maxSeeds?: number; equalWeight?: boolean }, // defaults: 4, false
): Promise<Candidate[] | null>;

// src/similar/rank.ts (T3)
export const SIMILAR_TASTE_WEIGHT = 0.5;
export const MIX_TASTE_WEIGHT = 1;
export function rankCandidates(
  candidates: readonly Candidate[], affinity: Affinity | null, tasteWeight: number,
): Candidate[];
export function withNewArtists<T extends { author: string }>(
  videos: readonly T[], limit: number, isNewArtist: (author: string) => boolean, share: number,
): T[];

// src/similar/pick.ts (T3): LibraryContext gains `affinity?: Affinity | null`

// src/similar/protect.ts (T3)
export function setProtectedSuggestions(provider: () => ReadonlySet<string>): void;
export function protectedSuggestions(): ReadonlySet<string>;

// src/similar/expiry.ts (T3): new last parameter
expiredSuggestions(records, now, inUse, currentId, protectedIds?: ReadonlySet<string>): string[];

// src/player/types.ts + src/stores/player.ts (T3): new action in PlayerState
stopSimilar: () => void;

// src/stores/similar.ts (T4): added to SimilarState (tracks, busy, init, shuffleIn, keep and cleanup stay)
ready: boolean;                                   // init() finished
toggle(): Promise<void>;                          // on or searching → turnOff(); otherwise shuffleIn()
turnOff(): void;
adopt(videos: readonly RelatedVideo[]): string[]; // adds the missing ones; returns their sg- ids
preload(id: string): Promise<WaitOutcome>;        // clears `failed`, downloads, resolves at the end
retryFailed(ids: readonly string[]): void;        // clears `failed`; downloads nothing
known(): KnownSongs;                              // a fresh object on every call

// src/mixes/types.ts (T6)
export type MixKind = 'daily' | 'weekly';
export const MIX_KINDS: readonly MixKind[];
export interface Mix {
  kind: MixKind;
  key: string;          // dayKey or weekKey
  builtAt: number;
  ids: string[];        // playing order, own and sg- ids
  newIds: string[];     // the sg- ones
  pendingNew: boolean;  // daily built without its new songs
}
/** 'small': fewer than MIN_LIBRARY songs, so there is no card. */
export type MixStatus = 'idle' | 'building' | 'needsNetwork' | 'failed' | 'small';

// src/mixes/dates.ts (T6), local time
export function dayKey(now: number): string;   // '2026-12-23'
export function weekKey(now: number): string;  // the Monday of that week, '2026-12-21'

// src/mixes/compose.ts (T6), pure
export const MIN_LIBRARY = 5, DAILY_OWN = 20, DAILY_NEW = 5, WEEKLY_NEW = 15;
export function seededRng(key: string): () => number;
export interface OwnPool {
  tracks: readonly LocalTrack[]; affinity: Affinity | null;
  previousIds: ReadonlySet<string>; now: number; rng: () => number;
}
export function pickOwn(pool: OwnPool, limit: number): string[];
export function pickSeeds(pool: OwnPool, count: number): LocalTrack[]; // one per artist
export function newSongsFor(ownCount: number): number; // min(DAILY_NEW, floor(ownCount / 2))
export function spreadNew(own: readonly string[], fresh: readonly string[]): string[];

// src/stores/mixes.ts (T8)
export const useMixes: UseBoundStore<StoreApi<{
  mixes: Partial<Record<MixKind, Mix>>;
  status: Record<MixKind, MixStatus>;
  load(): Promise<void>;      // saved mixes of the current home; call before useSimilar.init()
  refresh(): Promise<void>;   // builds what is missing or out of date, then downloads ahead
  play(kind: MixKind, startId?: string | null): void;
  saveAsPlaylist(kind: MixKind): Promise<boolean>;
  setEnabled(on: boolean): Promise<void>;
}>>;
// src/mixes/watch.ts (T8)
export function startMixWatch(): () => void;

// src/stores/prefs.ts (T1): mixesEnabled: boolean (default true)
```

Claves guardadas: `aske:taste-consent-v1` (localStorage, con `loadValue`/`savePref`) y `mixes-v1`
(almacén `kv`: `{ home, mixes }`). Ruta de la vista: `/mix/daily` y `/mix/weekly`.

## Tareas

### T1 · Textos y preferencia de mixes · Grupo A · Estado: HECHA

- Archivos (exclusivos): `src/i18n/recommend.ts` (nuevo), `src/i18n/es.ts`, `src/i18n/en.ts`,
  `src/i18n/eu.ts`, `src/stores/prefs.ts`
- Leer como contexto: `src/i18n/sessions.ts` (forma de un archivo de textos)
- Qué hacer:
  - `prefs.ts`: añadir `mixesEnabled: boolean`, con comentario y valor `true` por defecto.
  - `recommend.ts`: exportar `recommendEn`, `recommendEs` y `recommendEu` y añadirlos con `...` a cada idioma.
    Es la tabla de abajo, tal cual; el inglés se traduce con el mismo tono sencillo y el euskera viene dado.
  - Cambiar en los tres idiomas (el inglés, equivalente):
    - `similar.button`: «Canciones parecidas» / «Similar songs» / «Antzeko abestiak». Es el nombre de la chispa.
    - `similar.nothingPlaying`: «Pon una canción y después pulsa la chispa.» / eu «Jarri abesti bat eta gero sakatu txinparta.»
    - `settings.similarIncludeOwnHint`: «Apagado, solo se añaden canciones nuevas que aún no tienes.» /
      eu «Itzalita dagoenean, oraindik ez dituzun abesti berriak bakarrik gehitzen dira.»

| Clave                | es                                                                                                                                                                                                                                                                                      | eu                                                                                                                                                                                                                                                                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `similar.turnedOff`  | Parecidas apagadas. Hemos quitado las que no habían sonado.                                                                                                                                                                                                                             | Antzekoak itzalita. Entzun gabeko iradokizunak kendu ditugu.                                                                                                                                                                                                                                                                              |
| `taste.ask.title`    | ¿Aprendo de lo que escuchas?                                                                                                                                                                                                                                                            | Entzuten duzunetik ikasiko dut?                                                                                                                                                                                                                                                                                                           |
| `taste.ask.body`     | Si dices que sí, la app apunta qué canciones escuchas enteras, cuáles saltas y cuáles guardas, para acertar más con las parecidas y los mixes. Todo se queda en este móvil: no se envía nada a nadie. Si dices que no, funcionan igual, pero sin aprender. Puedes cambiarlo en Ajustes. | Baietz esaten baduzu, aplikazioak apuntatzen du zein abesti entzuten dituzun osorik, zein saltatzen dituzun eta zein gordetzen dituzun, antzekoekin eta nahasketekin hobeto asmatzeko. Dena mugikor honetan geratzen da: ez zaio inori ezer bidaltzen. Ezetz esaten baduzu, berdin dabiltza, baina ikasi gabe. Ezarpenetan alda dezakezu. |
| `taste.ask.yes`      | Sí, aprende                                                                                                                                                                                                                                                                             | Bai, ikasi                                                                                                                                                                                                                                                                                                                                |
| `taste.ask.no`       | No, gracias                                                                                                                                                                                                                                                                             | Ez, eskerrik asko                                                                                                                                                                                                                                                                                                                         |
| `recommend.section`  | Recomendaciones                                                                                                                                                                                                                                                                         | Gomendioak                                                                                                                                                                                                                                                                                                                                |
| `taste.setting`      | Aprender de lo que escucho                                                                                                                                                                                                                                                              | Entzuten dudanetik ikasi                                                                                                                                                                                                                                                                                                                  |
| `taste.settingHint`  | Apunta qué escuchas entero, qué saltas y qué guardas para acertar más. Se queda en este móvil y no se envía. Al apagarlo se borra lo aprendido.                                                                                                                                         | Osorik entzuten, saltatzen eta gordetzen duzuna apuntatzen du hobeto asmatzeko. Mugikor honetan geratzen da eta ez da bidaltzen. Itzaltzean ikasitakoa ezabatzen da.                                                                                                                                                                      |
| `taste.offConfirm`   | ¿Dejo de aprender y borro lo aprendido? Tu música no se toca.                                                                                                                                                                                                                           | Ikasteari utzi eta ikasitakoa ezabatuko dut? Zure musika ez da ukitzen.                                                                                                                                                                                                                                                                   |
| `taste.offButton`    | Apagar y borrar                                                                                                                                                                                                                                                                         | Itzali eta ezabatu                                                                                                                                                                                                                                                                                                                        |
| `taste.clear`        | Empezar de cero                                                                                                                                                                                                                                                                         | Hutsetik hasi                                                                                                                                                                                                                                                                                                                             |
| `taste.clearHint`    | Borra lo aprendido hasta hoy y sigue aprendiendo desde ahora.                                                                                                                                                                                                                           | Gaur arte ikasitakoa ezabatzen du eta hemendik aurrera ikasten jarraitzen du.                                                                                                                                                                                                                                                             |
| `taste.clearConfirm` | ¿Borro lo aprendido hasta hoy? Tu música no se toca.                                                                                                                                                                                                                                    | Gaur arte ikasitakoa ezabatuko dut? Zure musika ez da ukitzen.                                                                                                                                                                                                                                                                            |
| `taste.clearButton`  | Borrar                                                                                                                                                                                                                                                                                  | Ezabatu                                                                                                                                                                                                                                                                                                                                   |
| `taste.cleared`      | Hemos borrado lo aprendido                                                                                                                                                                                                                                                              | Ikasitakoa ezabatu dugu                                                                                                                                                                                                                                                                                                                   |
| `taste.err.clear`    | No hemos podido borrar lo aprendido. Prueba otra vez.                                                                                                                                                                                                                                   | Ezin izan dugu ikasitakoa ezabatu. Saiatu berriro.                                                                                                                                                                                                                                                                                        |
| `mixes.daily`        | Mix de hoy                                                                                                                                                                                                                                                                              | Gaurko nahasketa                                                                                                                                                                                                                                                                                                                          |
| `mixes.weekly`       | Novedades de la semana                                                                                                                                                                                                                                                                  | Asteko berriak                                                                                                                                                                                                                                                                                                                            |
| `mixes.dailyHint`    | Tus canciones y alguna nueva. Cambia cada día.                                                                                                                                                                                                                                          | Zure abestiak eta berriren bat. Egunero aldatzen da.                                                                                                                                                                                                                                                                                      |
| `mixes.weeklyHint`   | Canciones que aún no tienes. Cambia cada lunes.                                                                                                                                                                                                                                         | Oraindik ez dituzun abestiak. Astelehenero aldatzen da.                                                                                                                                                                                                                                                                                   |
| `mixes.preparing`    | Preparando tu mix…                                                                                                                                                                                                                                                                      | Zure nahasketa prestatzen…                                                                                                                                                                                                                                                                                                                |
| `mixes.needsNetwork` | Se prepara cuando tengas internet.                                                                                                                                                                                                                                                      | Internet duzunean prestatuko da.                                                                                                                                                                                                                                                                                                          |
| `mixes.failed`       | No hemos podido prepararlo. Lo intentamos más tarde.                                                                                                                                                                                                                                    | Ezin izan dugu prestatu. Geroago saiatuko gara.                                                                                                                                                                                                                                                                                           |
| `mixes.note`         | Las nuevas llevan una chispa y se borran cuando cambia el mix. Si te gusta una, guárdala en tu música.                                                                                                                                                                                  | Berriek txinparta bat dute eta nahasketa aldatzean ezabatzen dira. Bat gustatzen bazaizu, gorde zure musikan.                                                                                                                                                                                                                             |
| `mixes.save`         | Guardar como playlist                                                                                                                                                                                                                                                                   | Gorde playlist gisa                                                                                                                                                                                                                                                                                                                       |
| `mixes.saveName`     | {name} ({date})                                                                                                                                                                                                                                                                         | {name} ({date})                                                                                                                                                                                                                                                                                                                           |
| `mixes.saved`        | Guardado en tus playlists. Las canciones nuevas se descargan ahora.                                                                                                                                                                                                                     | Zure playlistetan gordeta. Abesti berriak orain deskargatzen dira.                                                                                                                                                                                                                                                                        |
| `mixes.setting`      | Mixes diario y semanal                                                                                                                                                                                                                                                                  | Eguneko eta asteko nahasketak                                                                                                                                                                                                                                                                                                             |
| `mixes.settingHint`  | Prepara dos listas en Playlists y descarga sus canciones nuevas solo con wifi: unos 200 MB a la semana y 100 MB ocupados.                                                                                                                                                               | Bi zerrenda prestatzen ditu Playlistak atalean eta abesti berriak wifiarekin bakarrik deskargatzen ditu: 200 MB inguru astean eta 100 MB beteta.                                                                                                                                                                                          |
| `mixes.offConfirm`   | ¿Quitamos los mixes y borramos sus canciones descargadas? Las que has guardado se quedan.                                                                                                                                                                                               | Nahasketak kendu eta deskargatutako abestiak ezabatuko ditugu? Gorde dituzunak geratzen dira.                                                                                                                                                                                                                                             |
| `mixes.offButton`    | Quitar los mixes                                                                                                                                                                                                                                                                        | Kendu nahasketak                                                                                                                                                                                                                                                                                                                          |

- TDD: no
- Criterios de aceptación:
  - [ ] Todas las claves existen en es, en y eu, y ningún texto usa jerga.
  - [ ] No queda «Añadir parecidas» en `src/i18n`.
  - [ ] `mixesEnabled` vale `true` también para quien ya tenía preferencias guardadas.
- Verificación: `npx vitest run test/i18n.test.ts --root apps/web`

### T2 · Gusto: guardar, medir y permiso · Grupo A · Estado: HECHA

- Archivos (exclusivos): `src/offline/db.ts`, `src/taste/types.ts`, `src/taste/score.ts`,
  `src/taste/repo.ts`, `src/taste/tracker.ts`, `src/stores/taste.ts`, `src/main.tsx`,
  `test/offlineDb.test.ts`, `test/tasteScore.test.ts`, `test/tasteTracker.test.ts`, `test/tasteStore.test.ts`
- Leer como contexto: `src/stats/listen.ts`, `src/stats/tracker.ts`, `src/stats/repo.ts`,
  `src/similar/dedupe.ts`, `src/similar/types.ts`, `src/lib/trackLookup.ts`, `src/lib/storage.ts`
- Qué hacer:
  - `db.ts`: versión 9, almacén `taste` (`keyPath: 'id'`, índice `by-at` sobre `at`). No tocar los demás.
  - `score.ts`:
    - Clave de canción: `songKey` de `dedupe.ts`. `artistKey(a)`: primer artista (cortar en `,`, `feat.`,
      `ft.`) y `songKey('', primero).slice(1)`. Ignorar claves vacías.
    - Señal de una escucha: `ratio < 0.2` → −1 si es sugerida, −0.5 si es propia; `0.2 ≤ ratio < 0.8` → +0.1;
      `ratio ≥ 0.8` → +1, o +1.5 si la misma canción ya tuvo otra ≥ 0.8 en las 24 h anteriores. `keep` → +2.
    - Por cada clave (canción y, aparte, artista) y cada vida media H (7 y 60 días):
      `S = Σ positivas·2^(−edad/H) + (Σ negativas·2^(−edad/H))·n/(n+2)`, con `n` = número de negativas de esa clave.
      Valor acotado `S / (|S| + 2)`. Resultado de la clave: `0.6·valor(7 d) + 0.4·valor(60 d)`.
    - Afinidad: `0.6·artista + 0.4·canción`, entre −1 y 1. Desconocidos, 0. Edades negativas (reloj cambiado) = 0.
  - `tracker.ts`: separar `createTasteTracker(deps)` (puro, con `repo`, `isEnabled`, `lookup`, `newId`) de
    `startTasteTracker()`, que lo conecta a `usePlayer`, `useTaste` y `pagehide`. Usa `startSession`,
    `advanceSession` e `isRestart`. Solo `mode === 'track'` y sin podcasts; `lookup` usa `findTrack`, así
    ve también las `sg-`. Al cerrar la escucha:
    - no se guarda si se oyó menos de 3 s o no se sabe la duración;
    - `ratio = min(1, oído / duración)`;
    - si `ratio < 0.2` y (empezó pasado el 20 % de la canción o la última posición quedó a menos de 15 s del
      final), no se guarda.
    - En `pagehide` se guarda solo si `ratio ≥ 0.8`, con el mismo `id`, para que el cierre normal lo sobrescriba.
    - Si se apaga el permiso, se tira la escucha abierta.
    - Al arrancar, con permiso, `purgeBefore(now − 180 días)`.
  - `stores/taste.ts`: según el contrato. `setEnabled(false)` guarda primero el «no» y después borra. Los
    fallos van a `console.error` y al toast `taste.err.clear`. Exportar `setTasteRepo`/`getTasteRepo` para tests.
  - `main.tsx`: `if (isNative) startTasteTracker();` junto al de estadísticas, con un comentario de una línea.
- TDD: sí
- Criterios de aceptación:
  - [ ] Un salto suelto de una sugerida da una afinidad de su artista entre −0,1 y 0; cinco, por debajo de −0,3.
  - [ ] Saltar una propia resta menos que saltar una sugerida; repetir suma más que oír una vez.
  - [ ] Lo de hoy pesa más que lo de hace 30 días, y lo de hace 30 días sigue contando.
  - [ ] Sin permiso no se escribe nada, ni escuchas ni `recordKeep`; apagarlo a mitad de canción tampoco escribe.
  - [ ] Cerrar la app al 30 % no guarda nada; repetir una canción guarda dos escuchas.
  - [ ] Retomar una canción en el 95 % y acabarla no cuenta como salto.
  - [ ] Pasar de la versión 8 a la 9 solo crea `taste`.
- Verificación: `npx vitest run test/offlineDb.test.ts test/tasteScore.test.ts test/tasteTracker.test.ts test/tasteStore.test.ts --root apps/web`

### T3 · Motor de parecidas y acción del reproductor · Grupo A · Estado: HECHA

- Archivos (exclusivos): `src/similar/youtube.ts`, `src/similar/rank.ts` (nuevo), `src/similar/pick.ts`,
  `src/similar/expiry.ts`, `src/similar/protect.ts` (nuevo), `src/stores/player.ts`, `src/player/types.ts`,
  `test/similarYoutube.test.ts`, `test/similarRank.test.ts` (nuevo), `test/similarPick.test.ts`,
  `test/similarExpiry.test.ts`, `test/playerSuggested.test.ts`
- Leer como contexto: `src/similar/mix.ts`, `src/player/reorder.ts`
- Qué hacer:
  - `youtubeCandidates`: hasta `maxSeeds` semillas (4 por defecto), en tandas de 3 peticiones. Cada vídeo sale
    una vez, con `relation = Σ peso(semilla)·10/(10 + posición)`; posición desde 0. Peso 1 para la primera
    semilla y 0.5 para las demás; con `equalWeight`, 1 para todas. Ordenar por `relation` y, a igualdad, por
    aparición. `null` si fallan todas; `[]` si no hay nada.
  - `rankCandidates`: nota `relation · (1 + tasteWeight · affinity({ title, artist: author }))`; sin afinidad,
    mismo orden. Orden estable.
  - `withNewArtists`: los `limit` primeros, pero con al menos `ceil(limit · share)` de artistas nuevos si los
    hay: los que falten sustituyen a los últimos que no lo son. Conserva el orden relativo.
  - `pickFromLibrary`: el corte `score >= 1` se mantiene; después se ordena por `score · (1 + 0.5 · affinity)`.
  - `expiredSuggestions`: un id protegido no caduca nunca. `protect.ts`: proveedor en memoria; por defecto, vacío.
  - `stopSimilar()` en el reproductor: quita de `context` las `suggested` que van después de `index`, deja en
    `suggested` solo las que siguen en `context` hasta `index` incluido, pone `similarOn: false` y guarda. No
    toca `queue`, `original`, la canción que suena ni la posición, y no enseña avisos.
  - El tipo `Affinity` se importa con `import type` de `../taste/types`, que crea T2 a la vez.
- TDD: sí
- Criterios de aceptación:
  - [ ] Un vídeo que sale en dos semillas supera a otro igual de alto que sale en una secundaria.
  - [ ] Un artista muy saltado baja y uno querido sube, sin añadir ni quitar candidatas.
  - [ ] `stopSimilar` con una sugerida sonando la deja sonar y quita las pendientes, con y sin aleatorio.
  - [ ] Un id protegido con más de 15 minutos no caduca; sin protección, sí.
- Verificación: `npx vitest run test/similarYoutube.test.ts test/similarRank.test.ts test/similarPick.test.ts test/similarExpiry.test.ts test/playerSuggested.test.ts --root apps/web`

### T4 · Almacén de Parecidas: gusto, encender y apagar · Grupo B · Estado: HECHA

- Archivos (exclusivos): `src/stores/similar.ts`, `test/similarStore.test.ts`
- Leer como contexto: los archivos de T3 en `src/similar/`, `src/stores/taste.ts`, `src/taste/score.ts`,
  `src/similar/mix.ts`, `src/similar/wait.ts`
- Qué hacer:
  - `SEED_LOOKAHEAD = 3`. En `refillSeeds`, no usar la última sugerida que sonó si su afinidad es negativa.
  - En `mixIntoUpcoming` y `refill`: `loadAffinity()`, `rankCandidates(…, SIMILAR_TASTE_WEIGHT)`,
    `filterYoutube(…, known, Infinity)` y `withNewArtists(…, límite de antes, esArtistaNuevo, 0.2)`. Es nuevo
    el artista cuyo `artistKey` no está en la biblioteca. Pasar la afinidad también en `LibraryContext`.
    Sacar lo común de las dos a una función.
  - `epoch`: `turnOff()` lo sube, pone `busy: false`, da por terminada la reposición en curso
    (`refilling = false`, `refillDone = Promise.resolve()`), llama a `player().stopSimilar()`, muestra
    `similar.turnedOff` y lanza `cleanup()`. `shuffleIn` y `refill` guardan su `epoch` al empezar y, si ha
    cambiado, no tocan la cola, no avisan (tampoco de errores) y no cambian `busy`, `refilling` ni
    `lastRefillFailAt`.
  - `toggle`, `adopt`, `preload` (con `waitForSuggestion` y `SUGGESTION_WAIT_MS`), `retryFailed`, `known` y
    `ready` según el contrato. `adopt` no pisa las que ya existen.
  - `keep(id)`: además, `recordKeep({ trackId: id, title, artist })`.
  - `cleanup()`: pasar `protectedSuggestions()`. Si una que se borra se está descargando, `Downloader.cancel`
    con el error registrado, sin romper nada.
- TDD: sí
- Criterios de aceptación:
  - [ ] Apagar durante una búsqueda o una reposición: al llegar la respuesta, la cola no cambia y no hay avisos.
  - [ ] Apagar y encender enseguida funciona sin esperar a la búsqueda anterior.
  - [ ] Sin permiso, `loadAffinity` da `null` y todo funciona como antes.
  - [ ] Una protegida que ya sonó no se borra a los 15 minutos.
  - [ ] `preload` reintenta una marcada como `failed`. Los tests de antes siguen valiendo, salvo los de semillas.
- Verificación: `npx vitest run test/similarStore.test.ts test/trackLookup.test.ts test/playerSuggestionWait.test.ts --root apps/web`

### T5 · Chispa, hoja de permiso y Ajustes · Grupo C · Estado: HECHA

- Archivos (exclusivos): `src/components/player/SparkButton.tsx` (nuevo),
  `src/components/player/TasteConsentSheet.tsx` (nuevo), `src/components/player/NowPlaying.tsx`,
  `src/components/player/SimilarButton.tsx`, `src/components/player/QueuePanel.tsx`,
  `src/components/settings/RecommendationsSection.tsx` (nuevo), `src/views/SettingsView.tsx`
- Leer como contexto: `src/components/stats/ConsentSheet.tsx`, `src/components/stats/StatsSettingsPanel.tsx`,
  `src/components/player/MiniPlayer.tsx` (`LikeButton`), `src/stores/similar.ts`, `src/stores/taste.ts`
- Qué hacer:
  - `SparkButton({ onAsk })`: `Sparkles` de 24 px en `icon-btn`, dentro del mismo `span` del corazón que corta
    `onPointerDown`. Solo si `isNative` y la canción no es un podcast. Encendida (`on`, `aria-pressed`) con
    `similarOn || busy`; buscando, `Loader2` girando y etiqueta `similar.working`, pero **sin** desactivarse. La
    etiqueta normal es `similar.button`. Al tocar para encender con `consent === 'unset'`, llama a `onAsk`; en
    los demás casos, `toggle()`. Cortar también la propagación del clic.
  - `TasteConsentSheet`: usa `Sheet`, los textos `taste.ask.*` y el enlace a la política (`stats.consent.privacy`).
    «Sí» y «No» guardan la respuesta y encienden Parecidas; cerrarla solo enciende Parecidas. Se pinta en
    `NowPlaying`, junto a `SleepTimerSheet`, fuera de `SwipeableSong`.
  - `SimilarButton`: queda solo «Cambiar parecidas», visible con `similarOn` y alguna en `suggested`.
  - `RecommendationsSection` (solo Android, después de `PlaybackSection`): interruptor de aprender
    (`id="taste-enable"`, con confirmación al apagar), «Empezar de cero» si está encendido, e interruptor de
    mixes (`id="mixes-enable"`, `prefs.mixesEnabled`, con confirmación al apagar) que llama a `useMixes.setEnabled`.
- TDD: no
- Criterios de aceptación:
  - [ ] Tocar la chispa no arrastra la portada ni cambia de canción.
  - [ ] La pregunta sale solo la primera vez, y no vuelve tras contestar sí o no.
  - [ ] En la web no aparecen ni la chispa ni la sección de Ajustes.
  - [ ] Con títulos largos a 360 px de ancho, la chispa y el corazón se ven enteros.
- Verificación: revisión manual con el build `fakenative` y `npx vitest run test/i18n.test.ts --root apps/web`

### T6 · Lógica pura de los mixes · Grupo B · Estado: HECHA

- Archivos (exclusivos): `src/mixes/types.ts`, `src/mixes/dates.ts`, `src/mixes/compose.ts`,
  `test/mixesDates.test.ts`, `test/mixesCompose.test.ts`
- Leer como contexto: `src/taste/types.ts`, `src/taste/score.ts` (`artistKey`), `src/storage/types.ts`
- Qué hacer:
  - Fechas con la hora local (`getFullYear`, `getDate`…), nunca con `toISOString`. La semana empieza el lunes.
  - `seededRng(key)`: generador pequeño y estable a partir de un texto, para que un mismo día dé lo mismo.
  - `pickOwn`: nota `1.5·afinidad + 0.5 si es favorita + 0.2 si se añadió en los últimos 30 días + 0.6·rng() − 0.5
si estaba en el mix anterior`; de mayor a menor, máximo 3 por artista. Si así no se llega a `limit`, se
    completa sin ese tope. Nunca repite.
  - `pickSeeds`: la misma nota, una por artista.
  - `spreadNew`: reparte las nuevas de forma uniforme, empieza por una propia y no pone dos nuevas seguidas
    mientras haya propias de sobra. Sin propias, devuelve las nuevas.
- TDD: sí
- Criterios de aceptación:
  - [ ] El domingo a las 23:59 y el lunes a las 00:00 dan semanas distintas, también en el cambio de hora y de año.
  - [ ] Misma clave y mismos datos, mismo resultado; al día siguiente, otro.
  - [ ] Sin afinidad salen sobre todo favoritas; con afinidad manda lo escuchado y lo muy saltado queda fuera.
  - [ ] Con 6 canciones propias salen 6 y como mucho 3 nuevas; con 0, lista vacía.
- Verificación: `npx vitest run test/mixesDates.test.ts test/mixesCompose.test.ts --root apps/web`

### T7 · Ayuda, privacidad y documentos · Grupo B · Estado: HECHA

- Archivos (exclusivos): `src/help/articles/listen.ts`, `src/help/articles/privacy.ts` y, en la raíz del
  repositorio, `docs/PRIVACY.md`, `docs/adr/0014-on-device-taste.md` (nuevo), `docs/adr/README.md`,
  `docs/v2/architecture.md`, `docs/ESTADO.md`
- Leer como contexto: este plan (Decisiones), `src/i18n/recommend.ts`, `docs/adr/0013-opt-in-listening-stats.md`
- Qué hacer (ayuda en es, en y eu, en lenguaje sencillo y con los mismos enlaces en los tres):
  - Artículo `similar-songs`: chispa junto al corazón (un toque enciende, otro apaga y quita las que no han
    sonado), «Cambiar parecidas» en la cola, **la que suena y las 3 siguientes**, qué aprende si dices que sí
    (escuchar entera, saltar, guardar; esta semana pesa más), que un salto suelto casi no cuenta y cómo borrarlo.
  - Artículo nuevo `mixes` (sección `listen`): qué son, cuándo cambian, 5 canciones como mínimo, solo wifi para
    descargar antes, qué pasa sin wifi (se baja poco antes de su turno y gasta datos), que las nuevas se borran
    al cambiar el mix, cómo guardar una o toda la lista, cómo apagarlos y que solo está en Android.
  - Artículo `privacy`: un párrafo sobre lo aprendido, con enlace a `similar-songs`.
  - `docs/PRIVACY.md` (en y es, y la fecha): permiso aparte del de estadísticas; qué se guarda (título,
    artista, porcentaje, si era sugerida, fecha y si la guardaste); 180 días; nunca se envía; cómo apagarlo y
    borrarlo. Decir también que, con o sin permiso, el móvil recuerda hasta 500 sugeridas que ya sonaron para no
    repetirlas, y que para buscar parecidas y mixes se pregunta a YouTube por algunas de tus canciones.
  - ADR 0014: por qué se aprende en el móvil, con permiso propio y porcentaje en vez de minutos. En «Introduced
    in» poner «phase 19». Añadirlo a la tabla del README.
  - `docs/v2/architecture.md`: fila 19 sin marcar y nota breve. `docs/ESTADO.md`: la fase 19 en curso, pendiente
    de probar en un móvil: descarga con wifi, cambio de día y chispa.
- TDD: no
- Criterios de aceptación:
  - [ ] No queda «las 5 siguientes» ni «Añadir parecidas» en la ayuda, en ningún idioma.
  - [ ] Ningún texto promete más de lo que hace la app (datos móviles, sugeridas recordadas).
- Verificación: `npx vitest run test/help.test.ts --root apps/web && npm run docs:check`

### T8 · Almacén de mixes y descarga previa · Grupo C · Estado: HECHA

- Archivos (exclusivos): `src/stores/mixes.ts`, `src/mixes/preload.ts`, `src/mixes/watch.ts`,
  `test/mixesStore.test.ts`, `test/mixesPreload.test.ts`
- Leer como contexto: `src/mixes/*`, `src/stores/similar.ts`, `src/similar/rank.ts`, `src/similar/protect.ts`,
  `src/similar/pick.ts`, `src/lib/power.ts`, `src/lib/mainLibrary.ts`, `src/stores/libraryCache.ts` (`homeKind`),
  `src/downloads/jobsStore.ts` (`isActive`, `enqueue`)
- Qué hacer:
  - Registrar la protección al crear el almacén: todos los `newIds` de los mixes en memoria.
  - `load()`: leer `mixes-v1`; si `home` no es el actual o los mixes están apagados, empezar vacío y guardarlo.
    Recordar para qué `home` se ha cargado.
  - `refresh()`: no hace nada si no es Android, está apagado, ya hay otro en marcha, `load()` no se ha hecho para
    el `home` actual, `useSimilar.ready` es falso o la biblioteca no está cargada, está cargando o tiene `error`.
    Usa `mainLibraryIds`. Con menos de `MIN_LIBRARY`, estado `small`.
  - Mix de hoy, si cambió `dayKey`: `pickOwn` (20) y `newSongsFor`. Las nuevas salen de `pickSeeds` (5),
    `youtubeCandidates` con `equalWeight`, `rankCandidates` con `MIX_TASTE_WEIGHT`, `filterYoutube` con
    `useSimilar.known()`, `withNewArtists` (0.2) y `spreadNew`. Sin red o si falla YouTube, se guarda con
    `pendingNew: true` y se completa después, sin cambiar las propias.
  - Novedades, si cambió `weekKey`: 8 semillas, 15 nuevas y cuota 0.4. Sin red, `needsNetwork`; si falla o no
    sale ninguna, `failed`. En ambos casos se conserva el mix anterior.
  - Tras un fallo de YouTube, no reintentar en 30 minutos.
  - `adopt()` y el cambio de `mixes` van seguidos, sin `await` en medio, para que `cleanup()` no borre las nuevas.
    Tras sustituir un mix, `useSimilar.cleanup()`.
  - Una construcción en curso se descarta si cambia el `home` o se apagan los mixes.
  - `play`: solo ids que `findTrack` encuentra; `retryFailed(newIds)` y `playTracks` con
    `context: { label, path: '/mix/<kind>', cycleKey: 'mix:<kind>:<key>' }`.
  - `saveAsPlaylist`: `createPlaylist(nombre con fecha local corta, ids propias)`; si da `null`, devolver `false`.
    Después `enqueue(nuevas, { playlistId, quiet: true })` y el toast `mixes.saved`, o solo la playlist si no hay
    nuevas. Los fallos se registran y se avisan con `toast.error`.
  - `setEnabled(false)`: guarda la preferencia, vacía los mixes, los guarda y llama a `cleanup()`. `true`: `refresh()`.
  - `preload.ts`: bucle con dependencias inyectadas, una canción cada vez, primero las de hoy. Antes de **cada**
    una comprueba todo: encendido, `isOnWifi() === true`, `canUseNetwork()`, ninguna descarga del usuario activa y
    `mayRotateOfflineNow`. Máximo 2 intentos por canción y sesión. Si el resultado es `timeout`, parar. Nunca dos
    bucles a la vez.
  - `watch.ts`: llama a `refresh()` al volver a la app, con `online`, cuando la biblioteca termina de cargar, cuando
    `useSimilar.ready` pasa a verdadero y cada 15 minutos. Devuelve la limpieza. En la web no hace nada.
- TDD: sí
- Criterios de aceptación:
  - [ ] El mismo día no se rehace; al día siguiente sí, y las nuevas de ayer dejan de estar protegidas.
  - [ ] Otro `home`, biblioteca sin cargar o red caída: nunca sale un mix con canciones de otra biblioteca.
  - [ ] Sin wifi, o sin saber si la hay, no se descarga nada por adelantado.
  - [ ] Apagar a mitad de una construcción no vuelve a crear el mix.
  - [ ] Guardar las novedades crea la playlist y encola sus 15 canciones con ese `playlistId`.
- Verificación: `npx vitest run test/mixesStore.test.ts test/mixesPreload.test.ts --root apps/web`

### T9 · Tarjetas y vista de los mixes · Grupo C · Estado: HECHA

- Archivos (exclusivos): `src/components/mixes/MixArt.tsx`, `src/components/mixes/MixCards.tsx`,
  `src/components/mixes/MixRow.tsx`, `src/views/MixView.tsx`, `src/mixes.css` (todos nuevos),
  `src/views/PlaylistsView.tsx`, `src/App.tsx`
- Leer como contexto: `src/views/PlaylistView.tsx`, `src/components/art/GeneratedArt.tsx`,
  `src/lib/generatedArt.ts`, `src/components/player/MiniPlayer.tsx` (`LikeButton`), `src/lib/trackLookup.ts`
- Qué hacer:
  - `MixArt`: dibujo ámbar con `artColors` y `gen-art`; icono `Sun` para hoy y `CalendarDays` para la semana.
  - `MixCards`: dos `card-row`, justo debajo del consejo de la pantalla y antes de `FriendsRow`. No se pinta en la
    web, apagado o con estado `small`. Subtítulo: `dailyHint`/`weeklyHint` si hay mix; si no, `preparing`,
    `needsNetwork` o `failed`. Con mix, enlace a `/mix/<kind>`; sin él, no es un enlace.
  - `MixView`: cabecera como la de una playlist, play, `ShuffleToggle`, `mixes.save` (desactivado mientras guarda),
    `mixes.note` y la lista. Un tipo desconocido, la web o los mixes apagados llevan a `/playlists`. Sin mix, el
    estado correspondiente. Suscribirse a la biblioteca y a `useSimilar.tracks`; saltar los ids que ya no existen.
  - `MixRow`: botón con `Cover`, chispa si es nueva (`similar.sparkLabel`), título y artista, resaltada si es la que
    suena, y `LikeButton` a la derecha (en las nuevas ya es «Guardar en mi música»).
  - `App.tsx`: ruta `/mix/:kind`; en `useBackgroundSync`, `await useMixes.getState().load()` **antes** de
    `useSimilar.init()` y `void useMixes.getState().refresh()` después; en `Shell`, `useEffect(() => startMixWatch(), [])`.
- TDD: no
- Criterios de aceptación:
  - [ ] Toda canción lleva imagen, y tocar una reproduce el mix desde ella.
  - [ ] `load()` termina antes de la primera limpieza de sugeridas.
  - [ ] En la web, Playlists se ve igual que antes.
- Verificación: revisión manual con el build `fakenative` y `npx vitest run test/autoSync.test.ts --root apps/web`

### T10 · Tests de navegador · Grupo D · Estado: HECHA

- Archivos (exclusivos): `test/browser/v18_similar.py`, `test/browser/v22_mixes.py` (nuevo),
  `test/browser/README.md`
- Leer como contexto: `test/browser/v9_095.py`, `test/fake-native/downloader.ts`, `src/i18n/recommend.ts`
- Qué hacer:
  - `v18`: mixes apagados (`aske:prefs` = `{"mixesEnabled":false}`) para que no pidan `related`; leer también
    `recommend.ts` con su parte española; encender con la chispa; semillas de las 4 primeras (antes 6). Añadir: la
    pregunta sale una vez, «Sí» la guarda, apagar quita las pendientes, y apagar durante la búsqueda no las devuelve.
  - `v22`: biblioteca de 8 canciones, `navigator.connection.type = 'wifi'` y reloj de Playwright. Comprueba las dos
    tarjetas, la vista, la descarga previa, reproducir una nueva, guardar como playlist, el cambio de día y de lunes,
    sin wifi (no descarga antes, pero sí al reproducir), apagar en Ajustes y el almacén `taste` vacío sin permiso.
    Capturas en `shots/shots22/`.
  - Fijar `aske:stats-consent-v2` = `"off"` en los dos. Actualizar la tabla y el texto del README.
  - Si un test descubre un fallo de la app, no lo arregles: apúntalo en tu respuesta con los pasos.
- TDD: no
- Criterios de aceptación:
  - [ ] Los dos acaban en `ALL OK`, sin errores de página.
- Verificación: `npm run build -w @aske/web -- --mode fakenative`, reiniciar `wrangler dev` y
  `python3 apps/web/test/browser/v18_similar.py && python3 apps/web/test/browser/v22_mixes.py`

## Verificación final (la ejecuta el revisor)

```
npx prettier --write docs/plan/PLAN.md            # format:check también mira este archivo
npm run check
npm run build -w @aske/web -- --mode fakenative   # y reiniciar wrangler dev
python3 apps/web/test/browser/v18_similar.py
python3 apps/web/test/browser/v22_mixes.py
python3 apps/web/test/browser/v9_095.py           # regresión: los mixes vienen encendidos
npm run build                                     # deja el dist normal; reiniciar wrangler dev
npm run test:e2e
```

Revisar además que `stores/similar.ts` y `stores/taste.ts` no importan `stores/mixes.ts`, y que ninguna
función pasa de 50 líneas ni ningún archivo de 800.

## Riesgos / dudas abiertas

- **Duda para Andoni: las sugeridas que ya sonaron.** La app guarda desde antes una lista de hasta 500, solo en el
  móvil, para no repetirlas. Con «No» al permiso se seguiría guardando.
  - Mantenerla y explicarla en la privacidad (recomendada, y es lo que hace el plan): no se repiten canciones.
  - No guardarla sin permiso: «No» significa no guardar nada, pero las sugeridas se repetirán. Afecta a T4 y T7.
- Detectar el wifi depende de `navigator.connection.type` en el WebView. Si un móvil no lo dice, no se descarga
  antes y cada canción se baja poco antes de su turno. Hay que probarlo en un móvil.
- El wifi compartido desde otro móvil cuenta como wifi. Si el wifi se corta a mitad de una canción, esa puede
  terminar con datos.
- Los mixes se preparan con la app abierta (o sonando), no con la app cerrada: el primer rato del día puede salir
  «Preparando tu mix…».
- Cada descarga previa enseña la notificación normal de descargas de Android.
- Los pesos del gusto son un punto de partida; solo se ajustan bien con unas semanas de uso real.
