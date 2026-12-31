# PLAN: Ajustes por categorías, avisos, estadísticas, Recap para compartir y radio nueva (fase 23, v0.27.0)

Fecha: 2026-12-30 · Estado: EN CURSO

## Objetivo

Que la gente actualice y encuentre los ajustes, que activar el Recap compense (gráficos, póster mensual e historias
anuales) y que la radio se vea bien y no se corte. Queda lista la v0.27.0 en **una sola versión, sin publicar ni
desplegar**: commit, push, tag y despliegue los decide el usuario después.

- **Base:** grupo A (T1).
- **Piezas:** grupos B (T2, T3, T4) y C (T5, T6, T7).
- **Pantallas:** grupos D (T8, T9, T10), E (T11, T12) y F (T13, T14).
- **Comprobación en navegador:** grupos G (T15) y H (T16), uno detrás de otro porque comparten `apps/web/dist`.

Cada grupo depende del anterior. Nunca hay más de 3 tareas a la vez.

## Reglas para todas las tareas

- Leer antes `CLAUDE.md` y, de este plan, «Contratos» y la tarea propia. No hacer commits.
- Textos en es, en y eu, en el módulo de i18n propio de la tarea (los crea T1). No añadir claves a `es.ts`, `en.ts` ni
  `eu.ts`: rondan el límite de 800 líneas.
- CSS en un archivo propio importado desde el componente. No tocar `styles.css`. Usar sus variables (`--bg`,
  `--bg-elevated`, `--text`, `--accent`…) para que valgan el modo claro y el oscuro.
- Los tests comparan con `t('clave')`, nunca con texto literal. `npx vitest run <archivo> --root apps/web`, sin watch.
- `stores/player.ts` tiene 776 líneas: cualquier cambio ahí es mínimo y la lógica va en otro archivo.
- No tocar archivos de otra tarea. Si hace falta, parar y decirlo al orquestador.

## Decisiones de arquitectura

- **Radio y podcasts siguen fuera de las estadísticas** (decidido por el usuario el 2026-12-30). No se registran ni se
  enseñan, y la ayuda sigue diciendo que no cuentan. IndexedDB se queda en la versión 9.
- **No se envía nada nuevo al Hub ni a los grupos.** El contador anónimo de usos de radio y podcasts ya existía
  (`telemetry/usage.ts`) y no se toca.
- **El permiso de notificaciones se pide con una tarjeta en inicio** que explica para qué, y después la pregunta de Android
  (decidido por el usuario).
- **Avisos en Android con `JobScheduler`, no WorkManager.** Es del sistema (Android 8 o posterior), sin dependencia
  nueva. Dos trabajos diarios: versión nueva (con red) y Recap listo (sin red).
- **El móvil no lee IndexedDB desde Java.** La web le deja preparada una configuración con interruptores, meses con
  música y textos ya traducidos al idioma de la app.
- **Póster e historias se dibujan en `<canvas>` con las mismas funciones** para la pantalla y para la imagen: lo que se
  comparte es exactamente lo que se ve. En historias, la función recibe el progreso de la animación; compartir es dibujar
  con progreso 1.
- **Sin librería de gráficos:** barras en SVG propias.
- **Anton se guarda en el repo** (`woff2` latin y latin-ext) con su `OFL.txt`. Así no hay que tocar dependencias.
- **La música de las historias suena en otro `<audio>`.** No pasa por `usePlayer`, así que no cuenta como escucha, no
  enseña a las recomendaciones, no cambia la cola y no marca canciones como escuchadas.
- **La reconexión de radio es un módulo propio**, no una ampliación del vigilante de canciones: en directo no hay segundo
  al que volver ni canción siguiente a la que saltar.
- **Qué canción suena:** el `<audio>` no da esos datos. Un plugin abre una segunda conexión corta cada 30 s, lee el primer
  bloque ICY y cierra. Encendido por defecto y apagado con «Ahorro de datos» (decidido por el usuario).
- **Imagen de una emisora propia:** JPEG de 192 px como `data:` en el campo `favicon` que ya existe. Sin migraciones ni
  subida de archivos. El Worker de cada uno tiene que aceptarla (función `stationImage`, desde 0.27.0).
- **Recientes de radio en `localStorage`**, solo en el dispositivo, con botón para borrarlas.
- **La versión sube a 0.27.0 en T1** para que la comprobación de funciones del Worker sea coherente durante el desarrollo.

## Contratos (interfaces compartidas)

### Módulos de i18n (los crea y registra T1)

Cada uno exporta `<nombre>En`, `<nombre>Es` y `<nombre>Eu`, como `i18n/stats.ts`.

| Archivo                | Prefijo de claves | Lo rellena |
| ---------------------- | ----------------- | ---------- |
| `i18n/settingsMenu.ts` | `settingsMenu.`   | T3         |
| `i18n/radioLive.ts`    | `radioLive.`      | T6         |
| `i18n/poster.ts`       | `poster.`         | T7         |
| `i18n/notices.ts`      | `notices.`        | T8         |
| `i18n/insights.ts`     | `insights.`       | T9         |
| `i18n/radioEdit.ts`    | `radioEdit.`      | T10        |
| `i18n/radioHome.ts`    | `radioHome.`      | T11        |
| `i18n/stories.ts`      | `stories.`        | T12 y T13  |

### Estadísticas calculadas (`stats/insights.ts`, `stats/ready.ts`)

```ts
export interface TopAlbum {
  album: string;
  artist: string;
  plays: number;
  minutes: number;
}
export interface Insights {
  recap: RecapSummary; // tops of 25
  hours: number[]; // 24, minutes, local time
  weekdays: number[]; // 7, minutes, Monday first
  /** Days of the month, or the 12 months of the year. `key`: '2026-12-05' | '2026-12'. */
  series: { key: string; minutes: number }[];
  topAlbums: TopAlbum[]; // up to 25, records without album left out
  /** Per calendar day that counts: from the first record (or the start) to now (or the end). */
  averageMinutes: number;
  countedDays: number;
  /** Same number of days of the previous period; null if there is no history covering it. */
  previous: { minutes: number; changePct: number } | null;
  /** First listen ever inside the period; null without at least 30 days of earlier history. */
  discoveries: { tracks: number; artists: number; topArtist: string | null } | null;
  /** First record ever kept; null if there is none. */
  firstRecordAt: number | null;
  /** The history begins after the period does, so part of it is missing. */
  partial: boolean;
}
/** `records`: everything up to the end of the period, older ones included. */
export function buildInsights(records: PlayRecord[], period: RecapPeriod, now: number): Insights;

// ready.ts
export type ReadyRecap =
  | { kind: 'month'; key: string; year: number; month: number } // key 'm:2026-12'
  | { kind: 'year'; key: string; year: number }; // key 'y:2026'
/** The year (all January) wins over the month (days 1 to 10); null if nothing or no plays. */
export function readyRecap(playMonths: string[], now: number): ReadyRecap | null;
/** The year is over and has plays. No limit on how old it is. */
export function yearAvailable(year: number, playMonths: string[], now: number): boolean;
```

`useStats` gana `loadInsights(period): Promise<Insights>` y `loadPlayMonths(): Promise<string[]>` (meses `'2026-12'`
con alguna escucha no saltada, de todo el historial). `useStats.loadRecap` se queda como está.

### Plugins nativos (`apps/web/src/native/`)

```ts
// notices.ts, plugin 'AskeNotices'
export type NoticeTarget = 'update' | 'recap-month' | 'recap-year';
export interface NoticesConfig {
  updates: boolean;
  recaps: boolean; // switch on AND recapVisible(consent)
  playMonths: string[]; // last 13 months with music
  texts: {
    updatesChannel: string;
    recapsChannel: string;
    updateTitle: string; // with {version}
    updateText: string;
    monthTitle: string;
    monthText: string;
    yearTitle: string;
    yearText: string;
  };
}
export interface AskeNoticesPlugin {
  configure(options: { config: NoticesConfig }): Promise<void>;
  status(): Promise<{ granted: boolean }>;
  request(): Promise<{ granted: boolean }>;
  /** Already shown inside the app: never notify it. Keys: 'v:0.28.0', 'm:2026-12', 'y:2026'. */
  markSeen(options: { key: string }): Promise<void>;
  takePending(): Promise<{ target: NoticeTarget | null }>;
  addListener(
    event: 'open',
    listener: (p: { target: NoticeTarget }) => void,
  ): Promise<PluginListenerHandle>;
}
// icy.ts, plugin 'AskeIcy'
export interface AskeIcyPlugin {
  /** One short connection. `title: null` when the station does not say what is playing. */
  read(options: { url: string }): Promise<{ supported: boolean; title: string | null }>;
}
// askeNative.ts: the existing interface gains
export interface AskeNativePlugin {
  /** PNG, without the data: prefix. */
  shareImage(options: { base64: string; fileName: string }): Promise<void>;
}
```

### Radio en directo (`stores/radioLive.ts`)

```ts
export type RadioFault = 'offline' | 'interrupted' | 'unreachable' | 'httpOnly';
export interface RadioLiveState {
  key: string | null; // station these values belong to
  status: 'ok' | 'reconnecting' | 'waitingNetwork' | 'failed';
  fault: RadioFault | null; // only with 'failed'
  nowTitle: string | null; // as the station sends it
}
```

### Dibujo y compartir

```ts
// apps/web/src/draw/canvas.ts — logical size 540 × 960, exported at scale 2 (1080 × 1920)
export const W = 540;
export const H = 960;
export const INK = '#2a1702',
  AMBER = '#f2a93b',
  RAY = '#f7bd62',
  CREAM = '#fff0d2',
  RUST = '#c4650f';
export function loadPosterFonts(): Promise<void>;
/** Largest size between min and max that fits `text` in the box, in 1 to `maxLines` lines. */
export function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  box: { width: number; height: number; max: number; min: number; maxLines: number },
): { lines: string[]; size: number };
export function drawSunburst(ctx: CanvasRenderingContext2D, angle?: number): void;
export function drawSun(ctx: CanvasRenderingContext2D, y?: number): void;
export function drawHills(ctx: CanvasRenderingContext2D): void;
export function toPng(draw: (ctx: CanvasRenderingContext2D) => void): Promise<Blob>;
// apps/web/src/share/shareImage.ts
export function shareImage(
  blob: Blob,
  fileName: string,
): Promise<'shared' | 'downloaded' | 'dismissed'>;
// apps/web/src/components/stats/PosterSheet.tsx
export function PosterSheet(props: { year: number; month: number; onClose: () => void }): ReactNode;
```

### Historias (`apps/web/src/stories/`)

```ts
// model.ts (T12)
export type SceneId =
  | 'intro'
  | 'minutes'
  | 'artist'
  | 'songs'
  | 'clock'
  | 'streak'
  | 'discoveries'
  | 'personality'
  | 'summary';
export interface Scene {
  id: SceneId;
  /** Whole content as text: aria-label and tests. */
  label: string;
  /** Songs whose music fits this scene, best first. */
  music: { title: string; artist: string }[];
}
export interface StoryDeck {
  year: number;
  scenes: Scene[];
  data: StoryData;
}
export function buildDeck(year: number, insights: Insights): StoryDeck;
// scenes/index.ts (T12). progress 0..1 is the entrance; timeMs moves the background. Share = (1, 0).
export function drawScene(
  ctx: CanvasRenderingContext2D,
  deck: StoryDeck,
  index: number,
  progress: number,
  timeMs: number,
): void;
/** Covers and fonts, ready before the first frame. */
export function prepareDeck(deck: StoryDeck): Promise<void>;
```

### Emisoras

`updateStation(id, patch: { liked?: boolean; name?: string; favicon?: string })` en los tres almacenamientos, la API y
`storage/types.ts`. `favicon` admite `''`, una dirección `http(s)` de hasta `LIMITS.urlMax` o
`data:image/jpeg;base64,…` de hasta `LIMITS.stationImageMax` (40 000 caracteres). Lo decide
`isStationImage(value: string): boolean`, en `packages/shared/src/stationImage.ts`.

### Rutas

- `/settings`, `/settings/:section` con `music`, `library`, `recap`, `groups`, `app`, `help`; `?item=<id>` lleva a un ajuste.
- `/radio`, `/radio/explore` (`?tag=`, `?focus=search`) y `/radio/mine`.
- `/recap` y `/recap/:year` (historias).

## Tareas

### T1 · Cimientos · Grupo A · Estado: HECHA

- Archivos (exclusivos): los 7 `package.json` y `package-lock.json` (solo versión); `apps/web/src/i18n/{en,es,eu}.ts`; los 8
  módulos de i18n de «Contratos»; `apps/web/src/native/{notices,icy,askeNative}.ts`;
  `apps/web/test/fake-native/{notices,icy,askeNative}.ts`; `apps/web/vite.config.ts`; `apps/web/src/fonts.css`;
  `apps/web/src/assets/fonts/anton/*`
- Leer como contexto: `apps/web/src/i18n/stats.ts`, `apps/web/src/native/widget.ts`,
  `apps/web/test/fake-native/widget.ts`
- Qué hacer:
  - Subir la versión a 0.27.0 con un script de `node`, no con `sed`: raíz, `apps/{web,api,mobile,hub}`, `packages/shared` y
    `tools/ingest`, más sus entradas en `package-lock.json`. No ejecutar `npm install`.
  - Crear los 8 módulos de i18n con al menos una clave real cada uno (el título de su pantalla) y registrarlos en los tres idiomas.
  - Puentes de los dos plugins nuevos y `shareImage`, con ayudantes que en web no hagan nada y registren los fallos. Falsos
    para pruebas: guardan lo recibido en `window.__notices`, `window.__icyTitle` y `window.__sharedImages`, y dejan simular
    un aviso tocado. Añadir los alias en `vite.config.ts`.
  - Anton: bajar el paquete `@fontsource/anton` con `npm pack` en una carpeta temporal **fuera del repo** y copiar solo
    `anton-latin-400-normal.woff2`, `anton-latin-ext-400-normal.woff2` y su licencia como `OFL.txt`. Comprobar que es la
    SIL OFL 1.1. Declarar `@font-face` con `font-display: swap` y los `unicode-range` de Manrope.
- TDD: no
- Criterios de aceptación:
  - [ ] Test de paridad de idiomas en verde y proyecto web sin errores de tipos.
  - [ ] Los 7 paquetes y el lock dicen 0.27.0.
- Verificación: `npx vitest run test/i18n.test.ts --root apps/web && npm run typecheck -w @aske/web`

### T2 · Avisos nativos de versión nueva y de Recap · Grupo B · Estado: HECHA

- Archivos (exclusivos): en `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/`: `NoticesPlugin.java`,
  `NoticeJobService.java`, `NoticeStore.java`, `NoticeRules.java`, `ReleaseCheck.java`, `MainActivity.java`;
  `res/drawable/ic_stat_aske.xml`; `AndroidManifest.xml`; en `src/test`: `NoticeRulesTest.java`
- Leer como contexto: `WidgetPlugin.java` (orden pendiente e intención repetida), `AskeAutoService.java` (canal y permiso),
  `DownloaderPlugin.java` (`requestNotifications`), `apps/web/src/native/{notices,releases}.ts`
- Qué hacer:
  - `NoticesPlugin` cumple el contrato. `configure` guarda la configuración en `SharedPreferences` y programa o cancela los
    trabajos. **No reprogramar uno que ya está pendiente** (`getPendingJob`): se reiniciaría su plazo cada vez.
  - Dos trabajos periódicos de 24 h, con `setPersisted(true)`: versión (`NETWORK_TYPE_ANY`) y Recap (sin red). Permiso
    `RECEIVE_BOOT_COMPLETED` y servicio con `BIND_JOB_SERVICE`, los dos comentados en el manifiesto como el resto.
  - Versión: pedir `releases/latest` a la API de GitHub en otro hilo, con tiempos de espera y tamaño máximo. Avisar si es
    más nueva que la instalada, no es borrador ni prelanzamiento, tiene APK para el procesador y esa clave no está ya
    avisada o vista. Mismas reglas que `releases.ts`. Un fallo se registra y se reintenta al día siguiente.
  - Recap: misma regla que `readyRecap` (año durante todo enero, mes del 1 al 10, gana el año), con los `playMonths`
    guardados. Una vez por clave.
  - Notificaciones con dos canales propios y textos de la configuración. Entre las 22:00 y las 9:00, sin sonido. Tocarla
    abre `MainActivity` con el destino; se entrega con `takePending` o con el evento `open` retenido. Reabrir desde
    recientes no repite la orden. Sin permiso, no hacer nada ni marcarla como avisada.
  - La lógica pura vive en `NoticeRules`, sin `android.*`.
- TDD: sí (`NoticeRules`)
- Criterios de aceptación:
  - [ ] Tests: comparación de versiones, borrador, sin APK válido, ya avisada, ya vista, 1 de enero, 11 del mes, mes sin
        música, y diciembre más año (sale solo el año).
  - [ ] Con los dos interruptores apagados no queda ningún trabajo programado.
  - [ ] Compila sin Firebase ni dependencias nuevas.
- Verificación: `cd apps/mobile/android && ANDROID_HOME=~/Android/Sdk ./gradlew :app:testReleaseUnitTest`

### T3 · Ajustes por categorías con buscador · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/views/SettingsView.tsx`, `apps/web/src/App.tsx`, `apps/web/src/settings/{registry,search}.ts`,
  `apps/web/src/components/settings/*`, `apps/web/src/settingsMenu.css`, `apps/web/src/i18n/settingsMenu.ts`,
  `apps/web/src/stats/prompt.ts`, `apps/web/src/components/ServerUpdateBanner.tsx`,
  `apps/web/src/components/downloads/AudioLinkCard.tsx`, `apps/web/src/views/GroupsView.tsx` (solo el enlace),
  `apps/web/test/{settingsRegistry,statsPrompt}.test.ts`
- Leer como contexto: `apps/web/src/help/search.ts`, `apps/web/src/components/SettingsLink.tsx`, `apps/web/src/native/shell.ts`,
  los paneles que importa hoy `SettingsView`
- Qué hacer:
  - `/settings`: título, buscador y 6 filas grandes con icono, nombre y una frase. Cada fila abre `/settings/:section`, con
    flecha de volver y su título. Una sección desconocida lleva a `/settings`.
  - Reparto completo de lo que hay hoy; **no puede faltar nada**:

    | Categoría                  | Contenido                                                                                                                                                                                                                                                                               |
    | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
    | `music` Música             | `PlaybackSection` (sin conexión, barajar de nuevo, ahorro de datos, letras, incluir tus canciones, transición) y `RecommendationsSection` (aprender, empezar de cero, mixes, mixes con datos)                                                                                           |
    | `library` Mi música…       | `StoragePanel`, `CopyPanel`, `DeviceSection` (proteger canciones, dónde se guarda, copiar de otro sitio, desconectar Drive, desconectar Cloudflare), `SessionsPanel` y `ServerUpdatePanel` (solo Cloudflare), «Música en otro dispositivo» con su `LazyOtherDeviceSheet`, `BackupPanel` |
    | `recap` Recap y privacidad | `StatsSettingsPanel` entero, con sus avisos de respuesta y borrado pendientes                                                                                                                                                                                                           |
    | `groups` Grupos            | `GroupsSection`; la fila no sale si `!hubAvailable()`                                                                                                                                                                                                                                   |
    | `app` App                  | Idioma, apariencia y `AppUpdatePanel`                                                                                                                                                                                                                                                   |
    | `help` Ayuda               | `HelpSection` y `AboutSection` (añadir «Fuente Anton, licencia OFL»)                                                                                                                                                                                                                    |

  - `registry.ts`: un elemento por ajuste con id, sección, claves de etiqueta y pista, id del elemento en pantalla y si se
    ve ahora (Android, Cloudflare, Drive…). El buscador ignora tildes y mayúsculas, busca en etiqueta y pista, enseña
    también la categoría y dice qué hacer si no hay resultados.
  - Tocar un resultado abre la sección con `?item=<id>`, se desplaza hasta el ajuste y lo resalta 2 s (sin animación con
    `prefers-reduced-motion`). `App.tsx` pone el desplazamiento a 0 **después** de los efectos de los hijos: hacerlo en
    `requestAnimationFrame`.
  - Enlaces: `ServerUpdateBanner`, `AudioLinkCard` y la salida de `/server-update` van a `/settings/library`; `GroupsView` a
    `/settings/groups`; `SettingsLink` y el menú lateral siguen en `/settings`. En `stats/prompt.ts`, `/settings` vale
    también para sus secciones.
  - Atrás de Android ya usa `history.back()`: comprobar sección → menú → pantalla anterior.
- TDD: sí (registro, buscador y `prompt.ts`); no en lo visual
- Criterios de aceptación:
  - [ ] Test: ids únicos, claves existentes, las 6 secciones con elementos y todos los ajustes del reparto en el registro.
  - [ ] Buscar «canción», «cancion» o «CANCION» da lo mismo.
  - [ ] El aviso de estadísticas no sale en ninguna sección de Ajustes.
  - [ ] A 360 px, con letra grande y en los tres idiomas, nada cortado.
- Verificación: `npx vitest run test/settingsRegistry.test.ts test/statsPrompt.test.ts test/i18n.test.ts --root apps/web`

### T4 · Cálculo de estadísticas · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stats/{insights,ready}.ts`, `apps/web/src/stores/stats.ts`,
  `apps/web/test/{insights,ready,statsStore}.test.ts`
- Leer como contexto: `apps/web/src/stats/{recap,repo}.ts`, `apps/web/src/telemetry/{habits,detail}.ts`
- Qué hacer:
  - `insights.ts` y `ready.ts` según los contratos, puros. Reutilizar `buildRecap`. Días de calendario y no de 24 h, por el
    cambio de hora. En un periodo en curso, comparar con los mismos días del anterior.
  - `stores/stats.ts`: `loadInsights` y `loadPlayMonths`, que leen solo `plays`. No cambiar qué se registra (`tracker.ts`) ni
    los permisos.
- TDD: sí
- Criterios de aceptación:
  - [ ] Tests con mes vacío, un solo día, año parcial, cambio de hora, periodo en curso y sin historial anterior
        (`previous` y `discoveries` nulos, nunca «+100 %» inventado).
  - [ ] `yearAvailable(2026)` es falso el 31-12-2026 a las 23:59 y verdadero el 1-1-2027 a las 00:00, hora local.
- Verificación: `npx vitest run test/insights.test.ts test/ready.test.ts test/statsStore.test.ts --root apps/web`

### T5 · Nativo: qué canción suena y compartir imagen · Grupo C · Estado: HECHA

- Archivos (exclusivos): en `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/`: `IcyPlugin.java`,
  `IcyReader.java`, `IcyParser.java`, `ImageSharer.java`, `AskeNativePlugin.java`, `MainActivity.java`;
  `res/xml/file_paths.xml`; en `src/test`: `IcyParserTest.java`
- Leer como contexto: `TextFileSaver.java`, `apps/web/src/native/{icy,askeNative}.ts`
- Qué hacer:
  - `IcyReader`: petición con `Icy-MetaData: 1`, solo `http(s)`, hasta 5 redirecciones, 8 s de espera, una lectura a la vez.
    Sin `icy-metaint` válido (1 a 1 000 000) → `supported: false`. Leer hasta el primer bloque, **cerrar la conexión** y
    no pasar de 1 MB. Un bloque vacío es `title: null`.
  - `IcyParser` (sin `android.*`): saca `StreamTitle` también con comillas dentro; UTF-8 y, si no es válido, ISO-8859-1; quita
    caracteres de control, recorta a 200. Vacío, un guion o una dirección web → `null`. No separa artista y título.
  - `shareImage`: escribe el PNG en `cache/shared/` (vaciándola antes; 8 MB como mucho; nombre saneado) y abre el menú con
    `ACTION_SEND` `image/png` por `FileProvider` y permiso de lectura, sin Aske en la lista. Lógica en `ImageSharer`.
- TDD: sí (`IcyParser`)
- Criterios de aceptación:
  - [ ] Tests: título normal, con apóstrofo, con acentos en las dos codificaciones, vacío, sin `StreamTitle` y bloque cortado.
  - [ ] Todos los caminos cierran la conexión.
  - [ ] El proyecto compila entero.
- Verificación: `cd apps/mobile/android && ANDROID_HOME=~/Android/Sdk ./gradlew :app:testReleaseUnitTest`

### T6 · Motor de radio: reconexión, causas y canción actual · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/player/{radioReconnect,radioRecovery,radioNow,radioEngine,audioEvents,mediaSession}.ts`,
  `apps/web/src/stores/{player,radioLive}.ts`, `apps/web/src/auto/sync.ts`, `apps/web/src/components/player/usePlayingInfo.ts`,
  `apps/web/src/components/radio/RadioFaultBanner.tsx`, `apps/web/src/radioLive.css`, `apps/web/src/App.tsx` (montar el
  aviso), `apps/web/src/i18n/radioLive.ts`, `apps/web/test/{radioReconnect,radioRecovery,radioNow,radioEngine}.test.ts`
- Leer como contexto: `apps/web/src/player/{resume,runtime,stallRecovery,interruption}.ts`, `apps/web/src/stores/connectivity.ts`
- Qué hacer:
  - `radioReconnect.ts`, puro. Si ya había sonado: esperas de 1, 2, 5, 10, 20 y 30 s (la última se repite) hasta 5 minutos;
    después, fallo `interrupted`. Si nunca sonó: a los 2 y 5 s, y fallo `unreachable`. 30 s seguidos sonando ponen la cuenta
    a cero. Sin internet no gasta intentos: espera a que vuelva, 10 minutos como mucho, y fallo `offline`.
  - `radioRecovery.ts` lo conecta: error del `<audio>`, `ended` (en directo es un corte), error fatal de `hls.js` (hoy no se
    escucha) y 12 s sin avanzar (20 s en la primera conexión). Seguir probando `https` antes que `http`; en la web, si solo hay
    `http`, fallo `httpOnly` sin reintentos.
  - Pausar, cambiar de emisora o poner una canción cancela los reintentos. Un corte de otra app sigue siendo cosa de
    `interruption.ts`. No duplicar los reintentos de `createRetryingPlay`.
  - Mientras reconecta: `isPlaying` sigue en verdadero, `buffering` activo, bloqueos nativos mantenidos y el texto dice
    «Reconectando…». Los fallos salen en un aviso con la causa en lenguaje sencillo y «Reintentar», no en un toast fugaz.
  - `radioNow.ts` (solo Android, sin HLS): consulta al sonar y cada 30 s, o 60 s con la app oculta. No consulta con ahorro de
    datos activado. Sin soporte o con 3 fallos seguidos deja de preguntar a esa emisora hasta volver a ponerla. Al cambiar
    de emisora o parar, borra el título.
  - Enseñar el título en `usePlayingInfo` («En directo: …»), notificación y pantalla de bloqueo, y Android Auto (los widgets lo
    leen de ahí). Sin título, el texto de siempre.
- TDD: sí (el aviso visual, no)
- Criterios de aceptación:
  - [ ] Tests con reloj falso de cada causa, vuelta de internet, pausa durante la espera, cambio de emisora y `hls.js` fatal.
  - [ ] Una respuesta ICY que llega tarde no pone el título en otra emisora.
  - [ ] Los tests del reproductor que ya existen siguen en verde y `stores/player.ts` no llega a 800 líneas.
- Verificación: `npx vitest run test/radioReconnect.test.ts test/radioRecovery.test.ts test/radioNow.test.ts test/radioEngine.test.ts test/playerResume.test.ts test/playerPauseDuringLoad.test.ts test/interruption.test.ts test/stallWatchdog.test.ts --root apps/web`

### T7 · Póster mensual y compartir como imagen · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/draw/{canvas,fitText,monthPoster}.ts`, `apps/web/src/share/shareImage.ts`,
  `apps/web/src/components/stats/PosterSheet.tsx`, `apps/web/src/poster.css`, `apps/web/src/i18n/poster.ts`,
  `apps/web/test/{fitText,monthPoster,shareImage}.test.ts`
- Leer como contexto: `apps/web/src/components/Sheet.tsx`, `apps/web/src/share/shareOut.ts`, `apps/web/src/stats/recap.ts`
- Qué hacer: el cartel de festival, dibujado en canvas con estas medidas (lienzo lógico 540 × 960, se exporta a 1080 × 1920):
  - **Fondo** `#f2a93b`. **Rayos** `#f7bd62`: 15 triángulos con vértice en (270, 690) y radio 900, de 6° de ancho y 12° de
    paso, el primero de 0° a -6°. **Sol** `#fff0d2`: círculo en (270, 705) de radio 128.
  - **Colina de atrás** `#c4650f`: `M0 700 C90 640 170 655 260 700 C350 745 440 660 540 690 L540 960 L0 960 Z`.
    **Colina de delante** `#2a1702`: `M0 765 C120 715 210 780 320 760 C420 742 480 720 540 745 L540 960 L0 960 Z`.
  - **Cabecera** a 40 de arriba y 32 de los lados: «Aske Stream» a la izquierda y el mes con el año a la derecha, Manrope 800 de
    18, tinta `#2a1702`.
  - **Artista principal** centrado, Anton en mayúsculas, hasta 142 px con interlineado 1,08, ancho 476. Debajo, «Tu cabeza de
    cartel, con N escuchas» en Manrope 700 de 18.
  - **Resto de artistas** en Anton: fila de 2 a 42 px (separación 28), fila de 2 a 31 px (separación 26) y, si cabe, fila de 3 a
    24 px. Interlineado 1,2 y 14 px entre bloques. Nada de texto por debajo de y = 570, donde empieza el sol.
  - **Pie** a 36 de abajo y 32 de los lados: minutos en Anton 84 `#f2a93b` con «minutos de música» debajo; a la derecha,
    canciones distintas y días con música en Manrope 700 de 18 con interlineado 1,5, `#fff0d2`.
  - **Casos difíciles:** nombre largo en 1 a 3 líneas, reduciendo hasta 56 px y después con «…»; una fila que no cabe baja hasta
    22 px, luego pierde nombres; un solo artista, sin filas; ninguno conocido, el título de la canción más escuchada con «Tu
    canción del mes» y su portada o dibujo ámbar de 96 px; mes sin escuchas, no hay póster. Con pocos minutos, las mismas cifras
    sin adornos. Singulares bien puestos y miles según el idioma. Letras que Anton no tiene usan la fuente del sistema.
  - `PosterSheet`: vista previa con la misma imagen, texto alternativo con todo el contenido, «Compartir» y «Cerrar». Si el
    mes no ha acabado, avisar de que el póster aún puede cambiar.
  - `shareImage`: plugin en Android; en web, `navigator.share` con archivos si `canShare`; si no, descarga. Cancelar no es un
    error. Esperar a que carguen las fuentes antes de dibujar.
- TDD: sí (ajuste de texto, elección de contenido y compartir); el dibujo se mira
- Criterios de aceptación:
  - [ ] Tests de `fitText` con nombre corto, de 60 letras, de una sola palabra enorme y vacío: nunca se sale de la caja.
  - [ ] Tests del contenido con 0, 1, 2, 5 y 10 artistas y con mes casi vacío.
  - [ ] Capturas de 4 casos (normal, nombre largo, un artista, casi vacío) comparadas con las medidas de arriba.
- Verificación: `npx vitest run test/fitText.test.ts test/monthPoster.test.ts test/shareImage.test.ts --root apps/web`

### T8 · Tarjetas de inicio, avisos y permiso · Grupo D · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/{updater,notices}.ts`, `apps/web/src/notices/{homeCard,sync,launch}.ts`,
  `apps/web/src/components/home/{HomeCard,UpdateCard,RecapReadyCard,NoticesAskCard}.tsx`, `apps/web/src/homeCards.css`,
  `apps/web/src/components/AppUpdatePanel.tsx`, `apps/web/src/components/settings/NoticeSwitches.tsx`,
  `apps/web/src/views/{LibraryView,SettingsView}.tsx`, `apps/web/src/settings/registry.ts`, `apps/web/src/App.tsx`,
  `apps/web/src/i18n/notices.ts`, `apps/web/test/{updater,homeCard,noticesSync,settingsRegistry}.test.ts`
- Leer como contexto: `apps/web/src/widget/launch.ts`, `apps/web/src/native/notices.ts`, `apps/web/src/stats/ready.ts`,
  `apps/web/src/components/stats/StatsSettingsPanel.tsx`
- Qué hacer:
  - `updater.ts`: guardar la última versión encontrada. Hoy, si se reinicia la app antes de 12 h, se olvida que hay una nueva y
    la tarjeta desaparecería. Restaurarla solo si sigue siendo más nueva que la instalada. Mirar también al volver a la app si
    han pasado 12 h. Quitar el toast: lo sustituye la tarjeta.
  - `homeCard.ts`, puro: elige **una** tarjeta con este orden: actualizar, Recap listo, pedir permiso. Sin nada que decir, no
    ocupa sitio ni deja hueco. No sale mientras se eligen canciones para una playlist.
  - Actualizar: «Actualizar» y «Más tarde» (vuelve a los 3 días; una versión nueva sale en el momento). La tarjeta enseña el
    progreso y el paso del permiso de instalación. La misma va fija arriba en `/settings`, sin «Más tarde». No sale si el móvil
    no puede instalarla.
  - Recap listo, web y Android, solo con `recapVisible`: «Ver mi Recap» (`/recap` en ese mes o `/recap/:year`) y «Cerrar», que
    no vuelve para esa clave. Abrir ese Recap también la quita. Al enseñarla, `markSeen`.
  - Permiso de notificaciones: solo Android, sin permiso, y no en la primera apertura. Tarjeta «¿Te avisamos?» que explica
    para qué; «Sí, avisadme» abre la pregunta de Android y «No, gracias» no insiste.
  - Interruptores: «Avisarme de versiones nuevas» en App y «Avisarme cuando mi Recap esté listo» en Recap y privacidad;
    encendidos por defecto. El segundo apaga aviso y tarjeta. Si falta el permiso, decirlo con un botón para darlo. En web solo
    existe el del Recap, y habla de la tarjeta.
  - `sync.ts`: enviar la configuración nativa al arrancar y al cambiar idioma, interruptores, permiso del Recap o mes con música.
  - `launch.ts`: destino `update` → `/settings` y buscar versión si no hay ninguna guardada; `recap-month` → `/recap` en el
    mes pasado (`?month=2026-12`, lo lee T9); `recap-year` → `/recap/<año pasado>`.
- TDD: sí (orden, aplazamientos, `updater` y `sync`); no en las tarjetas
- Criterios de aceptación:
  - [ ] Tests: reinicio antes de 12 h, «Más tarde» y vuelta a los 3 días, versión nueva durante el aplazamiento, y ya instalada.
  - [ ] Apagar el Recap manda `recaps: false` en el acto.
  - [ ] Nunca hay dos tarjetas a la vez.
- Verificación: `npx vitest run test/updater.test.ts test/homeCard.test.ts test/noticesSync.test.ts test/settingsRegistry.test.ts test/i18n.test.ts --root apps/web`

### T9 · Pantalla de estadísticas con gráficos · Grupo D · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/views/RecapView.tsx`, `apps/web/src/components/stats/{RecapCards,PeriodPicker,Insights,BarChart,TopList,ArtistArt}.tsx`,
  `apps/web/src/stats/chartScale.ts`, `apps/web/src/insights.css`, `apps/web/src/i18n/insights.ts`,
  `apps/web/test/chartScale.test.ts`
- Leer como contexto: `apps/web/src/stores/stats.ts`, `apps/web/src/stats/insights.ts`,
  `apps/web/src/components/art/{StatTrackArt,GeneratedArt}.tsx`, `apps/web/src/components/stats/PosterSheet.tsx`
- Qué hacer:
  - Orden: mes o año, botón «Hacer mi póster» (mes con escuchas), cifras, **evolución** (minutos por día o por mes, media
    diaria en horas y minutos, comparación con el periodo anterior), **cuándo escuchas** (24 horas y 7 días, con una frase como
    «Sobre todo los viernes, hacia las 18:00») y **qué escuchas** (canciones, artistas y álbumes: 5 a la vista y «Ver más»
    hasta 25; descubrimientos).
  - `?month=2026-12` abre ese mes.
  - Honestidad: sin datos anteriores no hay comparación; sin historial, los descubrimientos explican por qué; si falta parte
    del periodo, «Contamos desde el {fecha}».
  - `BarChart`: SVG propio, ámbar, valor al tocar o enfocar, tabla para lectores de pantalla y sin animación con
    `prefers-reduced-motion`. A 360 px, con 31 barras, sin etiquetas pisadas.
  - Imagen al lado de cada canción, artista y álbum: portada de una canción suya o dibujo ámbar.
  - Todo solo con `recapVisible(consent)`. Dividir en componentes pequeños.
- TDD: sí (`chartScale`: escala, etiquetas y formato de horas); no en el resto
- Criterios de aceptación:
  - [ ] Año con 12 meses, mes con 28 y 31 días, y todo a cero, sin divisiones entre cero ni barras fuera.
  - [ ] Apagado, la pantalla es la de hoy: invitación a activar.
  - [ ] Capturas a 360 y 1280 px, en claro y oscuro.
- Verificación: `npx vitest run test/chartScale.test.ts test/i18n.test.ts --root apps/web && npm run typecheck -w @aske/web`

### T10 · Radio: recientes, edición y Android Auto · Grupo D · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/{radio,radioRecents}.ts`, `apps/web/src/components/radio/EditStationSheet.tsx`,
  `apps/web/src/i18n/{radioEdit,auto,oldWorker}.ts`, `apps/web/src/auto/{tree,sync}.ts`, `apps/web/src/storage/{types,homes}.ts`,
  `apps/web/src/storage/drive/home.ts`, `apps/web/src/api/client.ts`, `apps/web/src/backup/format.ts`,
  `packages/shared/src/{index,stationImage,workerFeatures}.ts` y su `package.json` si hay que exportar,
  `apps/api/src/routes/stations.ts`, `docs/api/worker.md`, y los tests `apps/web/test/{radioRecents,radioStore,autoTree,backupFormat}.test.ts`,
  `packages/shared/test/{stationImage,workerFeatures}.test.ts` y el de emisoras en `apps/api/test/`
- Leer como contexto: `apps/web/src/lib/cover.ts`, `apps/web/src/stores/workerFeatures.ts`, `apps/api/src/lib/http.ts`
- Qué hacer:
  - Recientes: hasta 12, la última primero, sin repetir. Entra al sonar de verdad, no al tocarla. Función para borrarlas.
  - Edición, solo en emisoras propias: nombre e imagen (elegir foto, vista previa, quitar). La foto pasa por
    `squareJpeg(file, 192)`; si supera el límite, bajar tamaño, y si no se puede leer, decirlo claro. Cambio optimista que
    revierte si falla. Si esa emisora suena, actualizar nombre e imagen del reproductor.
  - Los tres almacenamientos y el Worker aceptan `favicon` en guardar y editar con `isStationImage`; lo demás se rechaza al
    editar y se descarta al guardar, como hoy. Función `stationImage` desde 0.27.0: con un servidor viejo se puede cambiar el
    nombre, y la foto explica que hay que actualizarlo. Las copias de seguridad la conservan.
  - Android Auto: carpeta «Radio» justo detrás de «Me gusta», con las favoritas, `radio:<id>`; anterior y siguiente recorren
    esa lista. Sale aunque no haya canciones. Actualizar el árbol cuando cambien las emisoras.
- TDD: sí (la hoja de edición, no)
- Criterios de aceptación:
  - [ ] Tests del Worker: dirección válida, JPEG pequeño, `data:text/html`, SVG, demasiado grande y vacía.
  - [ ] Copia de seguridad de ida y vuelta con foto propia.
  - [ ] Árbol de Android Auto con y sin canciones, y emisora borrada entre medias.
- Verificación: `npx vitest run test/radioRecents.test.ts test/radioStore.test.ts test/autoTree.test.ts test/backupFormat.test.ts --root apps/web && npm run test -w @aske/api && npm run test -w @aske/shared`

### T11 · Pantallas de radio · Grupo E · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/views/{RadioView,RadioExploreView,RadioMineView}.tsx`,
  `apps/web/src/components/radio/{StationArt,StationCircle,StationCard,StationRow,GenreCards,AddStationSheet}.tsx`,
  `apps/web/src/components/player/Artwork.tsx`, `apps/web/src/lib/{stationArt,radioGenres}.ts`, `apps/web/src/radioHome.css`,
  `apps/web/src/i18n/radioHome.ts`, `apps/web/src/App.tsx` (rutas), `apps/web/test/{stationArt,radioGenres}.test.ts`
- Leer como contexto: `apps/web/src/stores/{radio,radioRecents,radioLive}.ts`, `apps/web/src/components/radio/EditStationSheet.tsx`
- Qué hacer: la portada con filas aprobada, con estas medidas (móvil de 390 px, margen 18, 14 entre bloques):
  - **Cabecera:** «Radio» en 28/800, botón redondo ámbar de 44 con «+» (tinta `#2a1702`) y el acceso a Ajustes.
  - **Buscador:** alto 46, radio 12, fondo `--bg-hover`, lupa y «Busca entre miles de emisoras». Al tocarlo abre
    `/radio/explore?focus=search`, el catálogo completo actual: país, orden, géneros, paginado, corazón y reintento.
  - **Tus favoritas** (títulos en 18/800): fila que se desliza, círculos de 78 con nombre en 13/600, y «Ver todas» →
    `/radio/mine` (todas las guardadas, corazón y, en las propias, editar y borrar). Vacía: decir cómo añadir una.
  - **Recientes** y **Populares en {país}:** rejilla de 2 columnas con separación 10; tarjetas `--bg-elevated`, radio 14, relleno
    9, imagen de 44 con radio 10, nombre 14/700 y género 13. 4 recientes con opción de borrar y 6 populares.
  - **Géneros:** tarjetas de 58 de alto, radio 14, texto 17/800, 2 columnas; abren el catálogo filtrado. Noticias
    `#f2a93b`/`#2a1702`, Pop `#8a3d10`/`#fff0d2`, Rock `#b04f0b`/`#ffffff`, Jazz `#fff0d2`/`#2a1702`, Clásica `#5a3a22`/`#fff0d2`,
    Electrónica `#e0862a`/`#2a1702`, Deportes `#c4650f`/`#fff0d2`, Latina `#f2a93b`/`#2a1702`. Etiqueta traducida, etiqueta de
    Radio Browser fija.
  - `StationArt`: logo de la emisora y, si falta o falla, dos iniciales con un color estable de la misma paleta. También en
    mini reproductor, reproductor grande y vecinas, en vez del icono genérico.
  - País de la preferencia o del idioma del móvil, nombre con `Intl.DisplayNames`; sin país, «Populares en el mundo».
  - La que suena se marca. Sin conexión, favoritas y recientes se ven y las demás filas dicen por qué no están. En ordenador,
    más columnas. Zonas de toque de 44.
- TDD: sí (iniciales, color y géneros); no en lo visual
- Criterios de aceptación:
  - [ ] No se pierde nada de la pantalla anterior.
  - [ ] Nombres largos cortados con «…», sin descolocar la rejilla, a 360 px y con letra grande.
  - [ ] Capturas a 360, 390 y 1280 px, en claro y oscuro, comparadas con estas medidas.
- Verificación: `npx vitest run test/stationArt.test.ts test/radioGenres.test.ts test/i18n.test.ts --root apps/web && npm run typecheck -w @aske/web`

### T12 · Historias anuales: contenido y dibujos · Grupo E · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stories/{model,personality,data,prepare}.ts`, `apps/web/src/stories/scenes/*.ts`,
  `apps/web/src/i18n/stories.ts`, `apps/web/test/{storyModel,personality}.test.ts`
- Leer como contexto: `apps/web/src/draw/*.ts`, `apps/web/src/stats/insights.ts`, `apps/web/src/lib/{generatedArt,trackLookup}.ts`,
  `apps/web/src/storage/media.ts`
- Qué hacer:
  - Nueve pantallas como mucho, todas de la misma familia que el cartel (Anton, Manrope, ámbar, rayos y colinas) pero cada una
    con su composición y su entrada animada de 1,2 a 1,8 s:

    | Escena        | Contenido                                                   | Dibujo y movimiento                                  |
    | ------------- | ----------------------------------------------------------- | ---------------------------------------------------- |
    | `intro`       | «Tu {año}», y desde cuándo hay datos                        | El sol sale por detrás de las colinas                |
    | `minutes`     | Minutos, y su equivalente en días u horas                   | Cifra que cuenta hacia arriba, 12 rayos según el mes |
    | `artist`      | Artista del año, escuchas y minutos                         | Nombre enorme que entra por líneas                   |
    | `songs`       | Las 5 canciones más escuchadas, con portada                 | Escalan una a una desde la quinta                    |
    | `clock`       | Hora y día favoritos                                        | Reloj de 24 barras que giran como rayos              |
    | `streak`      | Racha más larga y mejor mes                                 | Camino de puntos encendidos por las colinas          |
    | `discoveries` | Artistas y canciones nuevas, y el artista nuevo más oído    | Brotes que crecen                                    |
    | `personality` | Tu forma de escuchar, con el dato que lo explica            | Emblema propio de cada tipo                          |
    | `summary`     | Resumen para compartir: minutos, top 3 y tops, personalidad | Cartel completo                                      |

  - Una escena sin datos suficientes se omite, no se rellena: `discoveries` si es nulo, `streak` con menos de 3 días, `songs`
    con menos de 3 canciones. Con menos de 10 escuchas: `intro`, `minutes`, `artist` y `summary`.
  - Si `partial`, la introducción y el resumen lo dicen: «Contamos desde el 14 de noviembre: lo anterior no se guardó».
  - `personality.ts`, reglas fijas y explicables: explorador (muchos artistas nuevos), fiel (un artista con 30 % o más), búho
    (35 % o más entre las 22 y las 5), madrugador (35 % o más entre las 6 y las 10), de fin de semana (45 % o más), ecléctico (el
    primer artista por debajo del 8 % y 30 artistas o más) y constante (el resto). Con empate gana la que más supera su
    umbral. Sin psicología ni juicios.
  - `prepareDeck` carga fuentes y portadas de la biblioteca como `data:` (nada de imágenes de otro dominio: impedirían exportar)
    y usa el dibujo ámbar si faltan. `drawScene` no espera a nada ni crea objetos pesados en cada fotograma.
- TDD: sí (modelo y personalidad); los dibujos se miran
- Criterios de aceptación:
  - [ ] Año completo, parcial, casi vacío y sin artistas: escenas correctas y `label` con todo el contenido.
  - [ ] Cada personalidad tiene un caso que la da y otro que no.
  - [ ] Capturas de las nueve a progreso 1, en los tres idiomas y con nombres de 60 letras, sin texto cortado.
- Verificación: `npx vitest run test/storyModel.test.ts test/personality.test.ts test/i18n.test.ts --root apps/web`

### T13 · Historias anuales: pantalla y música · Grupo F · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/views/StoriesView.tsx`, `apps/web/src/components/stories/*.tsx`,
  `apps/web/src/stories/{timeline,music,useStories}.ts`, `apps/web/src/stories.css`, `apps/web/src/i18n/stories.ts`,
  `apps/web/src/views/RecapView.tsx`, `apps/web/src/App.tsx` (ruta), `apps/web/test/{storyTimeline,storyMusic}.test.ts`
- Leer como contexto: `apps/web/src/player/{target,runtime,gain}.ts`, `apps/web/src/stores/{player,jam,prefs}.ts`,
  `apps/web/src/lib/trackLookup.ts`
- Qué hacer:
  - Pantalla completa por encima de menús y mini reproductor, en 9:16 centrada. Barras de progreso arriba. La portada espera a
    «Empezar»: ese toque permite que el navegador deje sonar la música.
  - 7 s por escena. Toque a la derecha avanza, a la izquierda vuelve, mantener pulsado pausa. Flechas, espacio y Esc en
    teclado. Botones visibles de cerrar, silenciar y compartir (pausa y comparte esa pantalla en PNG). Atrás de Android cierra.
    Al final: «Compartir resumen» y «Verlo otra vez».
  - Canvas en pantalla a 720 × 1280; al compartir, 1080 × 1920. Con la app oculta, se paran dibujo y música.
  - Con `prefers-reduced-motion`: sin animaciones ni fondo en movimiento y **sin avance automático**. Con lector de pantalla,
    cada escena se anuncia con su `label`.
  - Música en un `<audio>` propio, con el volumen del usuario: trozo desde el 35 % de una canción de la escena, 600 ms de fundido.
    Prefiere las guardadas; con ahorro de datos, solo esas. Si ninguna puede sonar, sigue en silencio.
  - **Al entrar:** si algo suena, se pausa como si lo hiciera el usuario. **Al salir**, por cualquier camino: se corta la
    música y, si estaba sonando, continúa donde iba (la radio reconecta en directo); si estaba en pausa, sigue en pausa. Si
    durante las historias se pone algo desde la notificación o el coche, manda eso y la música de fondo se calla.
  - En una Jam activa no se toca el reproductor ni suena música de fondo: la pausa afectaría a los demás.
  - `RecapView`: en la vista de año, tarjeta grande «Ver mi {año}». Año en curso: «Disponible el 1 de enero». Los pasados con
    datos, siempre disponibles. `/recap/:year` sin permiso, sin datos o antes de tiempo lleva a `/recap` y explica por qué.
- TDD: sí (línea de tiempo y música); no en lo visual
- Criterios de aceptación:
  - [ ] Tests de entrar y salir con canción sonando, en pausa, radio, nada y Jam; y de poner algo a mitad.
  - [ ] Verlas enteras no añade nada a `plays` ni a lo aprendido, y no cambia cola ni posición.
  - [ ] Salir a media carga no deja música sonando.
- Verificación: `npx vitest run test/storyTimeline.test.ts test/storyMusic.test.ts test/i18n.test.ts --root apps/web`

### T14 · Ayuda, privacidad, notas y documentación · Grupo F · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/help/articles/*.ts`, `docs/PRIVACY.md`, `docs/android.md`, `docs/architecture.md`,
  `docs/v2/architecture.md`, `docs/adr/0016-local-notices-and-canvas-recap.md`, `docs/adr/README.md`, `docs/ESTADO.md`,
  `docs/releases/v0.27.0.md`, `CLAUDE.md` (lista de plugins y SDK de Android), y los textos de i18n que digan «Ajustes → …»
  salvo `i18n/stories.ts`
- Leer como contexto: este plan y `docs/releases/v0.26.0.md`
- Qué hacer:
  - Buscar «Ajustes →», «Settings →» y «Ezarpenak →» en ayuda, i18n y `PRIVACY.md`, y corregir **todas** las rutas a las
    categorías nuevas, en los tres idiomas. Los ajustes del propio móvil no se tocan.
  - Ayuda: estadísticas (gráficos, póster e historias), radio (portada, editar, qué canción suena y por qué a veces no sale,
    reconexión, coche), radio sin sonido, actualizar (tarjeta y aviso) y privacidad. **Se mantiene** «la radio y los podcasts
    no cuentan» en estadísticas, grupos y recomendaciones.
  - `PRIVACY.md`, en y es, con fecha nueva: recientes de radio, solo en el dispositivo; consulta diaria a GitHub (ve la
    IP; no se manda nada más) y cómo apagarla; segunda conexión a la emisora para saber la canción; imágenes que solo salen
    si se comparten.
  - `android.md`: permiso y servicio nuevos, y la lista de pruebas en móvil y coche de «Riesgos».
  - Notas de la versión: sencillas, cortas y honestas con lo no probado. Con Cloudflare propio: actualizar el servidor solo hace
    falta para poner foto a emisoras propias.
  - Fase 23 en la tabla de `docs/v2/architecture.md` y `ESTADO.md` al día.
- TDD: no
- Criterios de aceptación:
  - [ ] Ninguna ruta antigua de Ajustes en los tres idiomas.
  - [ ] Test de enlaces de la ayuda y `npm run docs:check` en verde.
- Verificación: `npx vitest run test/help.test.ts test/i18n.test.ts --root apps/web && npm run docs:check`

### T15 · Navegador: arreglar los tests que ya había · Grupo G · Estado: HECHA

- Archivos (exclusivos): los `apps/web/test/browser/*.py` que ya existen; `scripts/docs-media/**` si abre Ajustes o Radio
- Leer como contexto: `apps/web/test/browser/README.md`
- Qué hacer: adaptar a las rutas nuevas los que abren Ajustes (`v4`, `v5`, `v6`, `v7`, `v8`, `v16`, `v17`, `v18`, `v19`, `v21`,
  `v22`) o Radio, y pasarlos. Fijar en ellos lo necesario para que las tarjetas nuevas no los tapen. Un fallo de la app no
  se esconde en el test: se cuenta al orquestador.
- TDD: no
- Criterios de aceptación:
  - [ ] Pasan todos los adaptados, y `v20`, `v24`, `v27` y `v28`. Si alguno ya fallaba antes, demostrarlo.
- Verificación: cada guion con el build que indica el README, como mucho dos a la vez

### T16 · Navegador: tests nuevos · Grupo H · Estado: PENDIENTE

- Archivos (exclusivos): `apps/web/test/browser/{v29_settings_notices,v30_recap,v31_radio}.py`,
  `apps/web/test/browser/README.md`, `docs/testing.md`
- Leer como contexto: `v27_keep_share.py`, `v28_stats_update.py`, `apps/web/test/fake-native/{notices,icy}.ts`
- Qué hacer, con `page.clock` y respondiendo a GitHub y Radio Browser desde el propio test:
  - `v29`: cada ajuste en su categoría, buscador, atrás hasta el inicio, enlaces antiguos; tarjeta de versión, «Más tarde» y vuelta
    a los 3 días, también tras recargar; aviso tocado con la app abierta y cerrada; permiso concedido y negado.
  - `v30`: gráficos con un año de datos sembrado; 4 pósteres; historias completas, parciales y casi vacías; 31 de diciembre
    frente a 1 de enero; música de antes que sigue al salir; `prefers-reduced-motion`; PNG de 1080 × 1920; y **ninguna
    petición nueva al Hub**.
  - `v31`: portada, recientes, editar foto, corte y reconexión, cada causa de fallo con «Reintentar», y título ICY.
  - Buscar textos cortados en los tres idiomas a 360 px con letra grande. Al acabar, reconstruir el `dist` normal.
- TDD: no
- Criterios de aceptación:
  - [ ] Los tres pasan y sus capturas se han mirado una a una, sobre todo póster, historias y radio.
- Verificación: `npm run build -w @aske/web -- --mode fakenative` y los tres guiones

## Verificación final (la ejecuta el revisor)

1. `npx prettier --write docs/plan/PLAN.md` (se escribió sin poder ejecutar Prettier) y `npm run check`
2. Reiniciar `wrangler dev` con el `dist` recién construido y `npm run test:e2e`
3. `cd apps/mobile/android && ANDROID_HOME=~/Android/Sdk ./gradlew :app:testReleaseUnitTest :app:assembleRelease` (sin firmar;
   el firmado sale del CI)
4. Los tres guiones nuevos de navegador y `v28_stats_update.py`

Revisar con atención: que nada nuevo sale hacia el Hub, que la cola y las estadísticas quedan intactas tras las historias, que
no falta ningún ajuste, los límites de tamaño de archivos y funciones, y que no queda código muerto.

## Riesgos / dudas abiertas

No quedan dudas abiertas.

### Decidido por el usuario (2026-12-30)

1. **Radio y podcasts en las estadísticas:** fuera del alcance. No se registran ni se muestran.
2. **Permiso de notificaciones:** tarjeta en inicio que lo explica y después la pregunta de Android.
3. **Qué canción suena:** encendido, y apagado con «Ahorro de datos». Son unos pocos MB por hora, calculados y sin medir.

### Límites que conviene saber

- **Quien tiene la 0.26 o anterior no recibirá la notificación de la 0.27**: ese código aún no está en su móvil. Verá el aviso
  de siempre al abrir la app. Las notificaciones sirven a partir de la siguiente versión.
- Los avisos no tienen hora exacta: Android decide cuándo. Algunos móviles (Xiaomi, Huawei, Oppo…) los paran si la batería está
  restringida, y si se fuerza el cierre no vuelven hasta abrir la app.
- El Recap de 2026 solo tiene lo escuchado desde que cada uno lo activó. La app lo dice.
- Muchas emisoras no mandan la canción, y las HLS o los servidores Shoutcast muy antiguos no se podrán leer. Una emisora que
  admita una sola conexión por persona podría cortar: por eso se deja de preguntar tras 3 fallos.
- El navegador no dice por qué falla una emisora. Caída y dirección cambiada comparten mensaje.
- La foto de una emisora propia necesita actualizar el servidor a quien use Cloudflare. Saldrá el cartel de siempre.
- Android Auto suele enseñar pocas carpetas en la raíz. «Radio» va de las primeras, pero hay que verlo en un coche.

### Solo se puede probar en un móvil o un coche

- Los dos avisos con la app cerrada, tras reiniciar el móvil y con la batería restringida, y a dónde llevan al tocarlos.
- Compartir la imagen en WhatsApp e Instagram.
- Historias con música: fluidez en un móvil modesto y vuelta de lo que sonaba, también la radio.
- Reconexión de la radio con la pantalla apagada, al pasar de wifi a datos y tras una llamada.
- Título de la canción en la notificación, la pantalla de bloqueo, el widget y el coche.
- Radio en Android Auto: carpeta, anterior, siguiente y emisora caída.
