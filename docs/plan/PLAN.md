# PLAN: Widgets de Android (fase 16) + arreglos web (detalle de la canción, espaciado, medios de la fase 15)

Fecha: 2026-12-20 · Estado: COMPLETADO

## Objetivo

1. Fase 16: tres widgets de Android («Aske Stream», «Reproductor», «Accesos»), cada uno de 4x1 a 4x2,
   que muestran la canción y mandan órdenes al reproductor. Si la app está viva, sin abrirla; si no,
   abriéndola y reanudando la última canción. Nunca un botón muerto.
2. Web: arreglar que no se pueda abrir el detalle ni el reproductor grande de la canción que suena
   (ni borrarla), el bloque del APK pegado a la línea de arriba y los 3 medios de la revisión de la fase 15.

Fuera de alcance: versión, tag, release y deploy.

## Decisiones de arquitectura

- **El audio sigue en el `<audio>` del WebView**: no hay reproductor nativo. Un widget no puede hacer
  sonar nada si el proceso de la app está muerto; por eso hay dos caminos (ver «Flujo de órdenes»).
- **El widget reutiliza lo que ya manda Android Auto.** `auto/sync.ts` empuja siempre (haya coche o no)
  `setNowPlaying` (con portada en data URL) y `setPlayback` a `AutoHub`. Se añade a `AutoHub` una lista
  de observadores para que el widget se entere, sin tocar `AskeAutoService`. Las órdenes del widget
  (play/pause/next/previous) entran por `AutoHub.dispatch(...)` → evento `action` del plugin
  `AskeAuto` → `handleAutoAction` de la web, que ya existe. Cero puentes nuevos para los controles.
- **Plugin nuevo `AskeWidget` solo para «la app se abrió desde el widget»** (como `ShareTarget`):
  lee el extra del intent de arranque (`play`, `shuffle`, `library`, `search`) y lo entrega a la web.
- **Lo último que sonó se guarda en nativo** (`SharedPreferences` + portada en `filesDir/widget/art.jpg`,
  ≤ 256 px), para que el widget siga mostrando título y portada con la app cerrada. Solo canciones,
  no radio (la web tampoco recuerda la radio al arrancar).
- **Sin portada, el dibujo ámbar** como vector nativo (`widget_art_placeholder.xml`), igual en espíritu a
  `components/art/`. Nunca un título sin imagen: también el 4x1 lleva miniatura (40 dp).
- **Un proveedor por widget, redimensionable de 4x1 a 4x2.** API ≥ 31: `RemoteViews(Map<SizeF, RemoteViews>)`;
  API < 31: se elige la disposición por `OPTION_APPWIDGET_MIN_HEIGHT` (≥ 100 dp = grande).
- **Los accesos siempre abren la app** (`PendingIntent.getActivity`, nunca bloqueado al tocar un widget).
  «Aleatorio» abre la app y empieza el aleatorio de toda la biblioteca; «Buscar» abre la Biblioteca con
  el buscador enfocado; «Biblioteca» abre la Biblioteca.
- **Lógica del widget probada con JUnit** (`WidgetDisplay`, Java puro, sin Android) y un paso
  `testReleaseUnitTest` en `android.yml`. La lógica web (qué hace cada orden de arranque) con Vitest.
- **Repintado solo si cambia algo visible** (clave título|estado|portada|aviso): el `ticker` de 5 s de
  `auto/sync.ts` no debe repintar el widget cada 5 s.
- `AutoNowPlaying` gana `kind: 'track' | 'radio'` (opcional en Java: ausente = canción) para saber qué guardar.

### Flujo de órdenes (botón play del widget)

| Estado del widget                                            | Qué hace el botón                                                                                                                                                                                                           |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App viva (`WidgetStore.appAlive`)                            | Broadcast a `WidgetActionReceiver` → `AutoHub.dispatch({action})`. Sin abrir nada.                                                                                                                                          |
| App no viva, hay última canción                              | `PendingIntent.getActivity(MainActivity, extra aske_widget=play)`: se abre la app y la web reanuda (plan B, siempre permitido).                                                                                             |
| Sin canción nunca                                            | Abre la app en la Biblioteca.                                                                                                                                                                                               |
| El proceso murió sin avisar (el widget aún tenía broadcasts) | El receiver ve `appAlive=false`: intenta `startActivity(play)`; a los 4 s, si la app no está viva, repinta en modo «Toca para seguir escuchando» (botón = abrir la app) y muestra una notificación como la de Android Auto. |

Tras un arranque en frío desde el widget con `play`, cuando la web informa `playing`, la app vuelve
sola a segundo plano (`moveTaskToBack(true)`), para acercarse a «sin abrir la app» (ver duda 1).

## Contratos (interfaces compartidas)

### Web (TypeScript)

```ts
// apps/web/src/native/auto.ts  (cambio)
export interface AutoNowPlaying {
  title;
  artist;
  album;
  durationMs;
  artwork?: string;
  kind?: 'track' | 'radio';
}

// apps/web/src/native/widget.ts  (nuevo) y apps/web/test/fake-native/widget.ts (misma API)
export type WidgetCommand = 'play' | 'shuffle' | 'library' | 'search';
export function takeWidgetCommand(): Promise<WidgetCommand | null>; // null fuera de Android
export function onWidgetCommand(cb: (c: WidgetCommand) => void): Promise<() => void>;
// Plugin nativo 'AskeWidget': takePending(): Promise<{ command: WidgetCommand | null }>;
//                             evento 'command' { command }  (retenido)

// apps/web/src/widget/launch.ts  (nuevo, puro)
export interface WidgetLaunchDeps {
  player: {
    currentId: string | null;
    isPlaying: boolean;
    togglePlay(): void;
    playTracks(ids: string[], startId: string | null, opts?: PlayOptions): void;
  };
  libraryIds(): string[]; // ids de la biblioteca principal (mainLibraryIds)
  navigate(path: string): void;
  notify(key: 'widget.nothingToResume' | 'widget.emptyLibrary'): void; // toast traducido
}
export function applyWidgetCommand(cmd: WidgetCommand, deps: WidgetLaunchDeps): void;
export function startWidgetLaunch(navigate: (p: string) => void): () => void; // lo usa App.tsx
```

Rutas: Biblioteca `/`; Buscar `/?focus=search`; sin música → `/download`.
i18n nuevas (archivo `i18n/widget.ts`, es/en/eu): `widget.nothingToResume`, `widget.emptyLibrary`.

### Android (Java, paquete `io.github.ando144.askestream`)

```java
// AutoHub (cambio): observadores extra, en el hilo principal
interface Observer { void onHubChanged(); }
void addObserver(Observer o); void removeObserver(Observer o);
// se llama a todos en setNowPlaying, setPlayback y setPluginAlive (después de los listeners actuales)

// WidgetStore (nuevo, T4)
final class WidgetStore {
  static volatile boolean appAlive;                  // lo pone WidgetPlugin en load/handleOnDestroy
  static void saveNowPlaying(Context c, @Nullable JSONObject info); // ignora kind=="radio"; null no borra
  static void savePlaying(Context c, boolean playing);
  static void setNeedsOpen(Context c, boolean v);    // aviso «Toca para seguir escuchando»
  static WidgetSnapshot snapshot(Context c);
  @Nullable static Bitmap loadArt(Context c);        // filesDir/widget/art.jpg o null
}
final class WidgetSnapshot { final String title, artist; final boolean hasSong, playing, appAlive, needsOpen, hasArt; String key(); }

// WidgetDisplay (nuevo, T4, Java puro sin imports de android.*)
enum PlayTarget { BROADCAST, OPEN_APP_RESUME, OPEN_APP_LIBRARY }
final class WidgetDisplay {
  final boolean showPause, showSkip; final PlayTarget playTarget;
  final int subtitle;   // SUB_ARTIST, SUB_EMPTY (Toca para elegir música), SUB_TAP_TO_RESUME
  static WidgetDisplay of(boolean hasSong, boolean playing, boolean appAlive, boolean needsOpen);
}
// Reglas: !hasSong → OPEN_APP_LIBRARY, sin skip, SUB_EMPTY.
//  appAlive && !needsOpen → BROADCAST, showSkip, showPause = playing, SUB_ARTIST.
//  si no → OPEN_APP_RESUME, sin skip, icono play, SUB_TAP_TO_RESUME si needsOpen, si no SUB_ARTIST.

// WidgetActions (nuevo, T5): constantes compartidas
final class WidgetActions {
  static final String ACTION = "io.github.ando144.askestream.WIDGET_ACTION";
  static final String EXTRA_ACTION = "action";      // "play" | "pause" | "next" | "previous"
  static final String EXTRA_LAUNCH = "aske_widget"; // en el intent de MainActivity: play|shuffle|library|search
  static PendingIntent broadcast(Context c, String action);   // a WidgetActionReceiver, FLAG_IMMUTABLE
  static PendingIntent openApp(Context c, String launch);     // a MainActivity, NEW_TASK|SINGLE_TOP, FLAG_IMMUTABLE
}

// WidgetUpdater (nuevo, T6)
final class WidgetUpdater { static void refreshAll(Context c); static void refreshIfChanged(Context c); }
```

Recursos (T6 los crea; T5 solo los usa): `R.string.widget_channel`, `R.string.widget_notification`
(«Toca aquí para seguir escuchando»), `R.drawable.ic_stat_download` (ya existe).
Proveedores (T6): `ComboWidgetProvider`, `PlayerWidgetProvider`, `ShortcutsWidgetProvider`.
Manifest (T6): los 3 proveedores (`exported=true`, `APPWIDGET_UPDATE`) y `WidgetActionReceiver`
(`exported=false`).

## Tareas

### T1 · Web: medios de la fase 15 + espaciado del bloque del APK · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/serverUpdate.ts`, `apps/web/test/serverUpdate.test.ts`,
  `apps/web/test/searchRoute.test.ts`, `apps/web/src/i18n/cloudflareSetup.ts`,
  `apps/web/src/help/articles/cloudflareSetup.ts`, `apps/web/src/components/AppUpdatePanel.tsx`
  (y, solo si el bloque resulta ser otro, `apps/web/src/views/DownloadView.tsx` o
  `apps/web/src/components/share/SpotifyPicker.tsx`). **No tocar `styles.css`** (es de T2).
- Leer como contexto: `apps/web/src/components/ServerUpdateBanner.tsx`, `apps/web/src/i18n/oldWorker.ts`,
  `apps/web/src/downloads/searchRoute.ts`.
- Qué hacer:
  1. (a) En `serverUpdate.ts`, el cartel (`outdated`) solo debe volver si en `missing` aparece algo que
     **no** estaba en la lista cerrada (`dismissedKey`, separada por comas). Extrae y exporta una función
     pura `hasNewMissing(missing: WorkerFeature[], dismissedKey: string | null): boolean` y úsala en
     `derive`. Si la lista solo se acorta o queda igual: no sale. `dismissedKey === null` y algo falta: sale.
     Tests primero en `serverUpdate.test.ts`: cerrar con [A,B] → pasa a [A] → no sale; pasa a [A,C] → sale.
  2. (b) Borra las claves sin uso `serverUpdate.banner` y `serverUpdate.outdated` en en/es/eu
     (comprueba con Grep que nadie más las usa). Actualiza el artículo `cloudflare-update` en es/en/eu:
     el texto citado del cartel pasa a ser el de `oldWorker.banner` («Tu servidor necesita una
     actualización para algunas funciones nuevas.» / «Your server needs an update for some new features.» /
     «Zure zerbitzariak eguneraketa behar du funtzio berri batzuetarako.»); deja claro que no vuelve
     hasta que falte algo nuevo. El botón del cartel sigue siendo «Abrir Ajustes» (`serverUpdate.bannerOpen`).
  3. (c) En `searchRoute.test.ts` añade el caso sin Cloudflare ni Hub (`via: null, hub: false`, web) →
     `'worker'`, y el de `via: null, hub: true` → `'worker'` (documenta el comportamiento actual).
  4. Espaciado: en Ajustes → Aplicación, en la web (rama `!isNative` de `AppUpdatePanel`), el enlace
     «Descargar la app (archivo APK)» va pegado a la línea inferior de `.setting`. Dale `marginTop: 12`
     (estilo en línea, como ya se hace en otros sitios), coherente con `.update-box` (12 px). Abre también
     la vista web «Enviar al móvil» (`DownloadView`, `.dl-explain`) y `SpotifyPicker` por si el bloque
     del APK está igual de pegado; corrige solo lo que lo esté.
- TDD: sí (a y c); no (b, espaciado).
- Criterios de aceptación:
  - [ ] Test: tras cerrar, acortar la lista no reabre el cartel; añadir algo nuevo sí.
  - [ ] `serverUpdate.banner` y `serverUpdate.outdated` no existen en ningún idioma; paridad OK.
  - [ ] El artículo `cloudflare-update` cita el texto actual del cartel en los 3 idiomas.
  - [ ] Test nuevo de `pickSearchRoute` sin Cloudflare ni Hub.
  - [ ] El botón del APK en Ajustes (web) tiene aire respecto a la línea de arriba.
- Verificación: `npx vitest run test/serverUpdate.test.ts test/searchRoute.test.ts --root apps/web`
  y `npm run check`.

### T2 · Web: no se abre el detalle ni el reproductor grande de la canción que suena · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/player/MiniPlayer.tsx`,
  `apps/web/src/components/player/NowPlaying.tsx`, `apps/web/src/components/TrackMenu.tsx`,
  `apps/web/src/styles.css`, `apps/web/test/browser/v20_now_playing.py` (nuevo); si el fallo es de
  lógica, un test Vitest nuevo `apps/web/test/nowPlayingOpen.test.ts`.
- Leer como contexto: `apps/web/src/stores/ui.ts`, `apps/web/src/components/gestures/useSwipe.ts`,
  `apps/web/src/components/Sheet.tsx`, `apps/web/src/player/libraryLinks.ts`,
  `apps/web/src/stores/player.ts` (`forgetTracks`), `apps/web/src/App.tsx` (líneas ~435-445, solo leer),
  `apps/web/test/browser/README.md`, `apps/web/test/browser/v19_old_worker.py` (plantilla).
- Qué hacer:
  1. **Reproducir primero** con Playwright (build normal, `aske:stats-consent-v2`=`"off"`), con una
     biblioteca «En este dispositivo» y una canción sonando, a 1280 px (barra `PlayerBar`) y a 400 px
     (`MiniPlayer`): ¿se abre el reproductor grande al pulsar? ¿hay forma de abrir el menú ⋮ de la
     canción que suena? Anota la causa real antes de arreglar.
  2. Hipótesis a comprobar (en este orden):
     - En escritorio (`PlayerBar`) solo la portada de 56 px es botón; título y artista no abren nada y no
       hay ⋮: desde la barra no se llega al detalle ni a «Borrar».
     - Algo tapa la barra o la pantalla (z-index: `.player-bar` 31, `.selection-bar` 40, `.now-playing` 50,
       `.backdrop` 60, toasts) o el `pushState` de `NowPlaying` la cierra al momento en la web.
     - El ⋮ de `NowPlaying` abre `TrackMenu`, pero el `Sheet` queda detrás o se cierra solo.
  3. Arreglo mínimo según la causa. Como mínimo, en `PlayerBar`: que portada **y** título/artista abran el
     reproductor grande, y un botón ⋮ (`common.more`, icono `EllipsisVertical`) que abra
     `openTrackMenu(trackId)` cuando suena una canción (no radio). Texto existente, sin claves nuevas.
  4. Borrar la que suena desde el menú: debe pasar a la siguiente (si la había y estaba sonando, sigue
     sonando) o pararse y cerrar el reproductor grande si no queda nada. `forgetTracks` ya lo hace: añade
     al test de navegador la comprobación y, si falla, arréglalo con un test Vitest primero. Si el
     reproductor grande queda abierto sin canción, ciérralo (`NowPlaying` ya devuelve null con
     `info.kind === 'none'`; comprueba que no queda el `history.state` colgado).
- TDD: sí si la causa es lógica (store/estado); no si es solo de interfaz (entonces la prueba es el test
  de navegador).
- Criterios de aceptación:
  - [ ] En la web (1280 px y 400 px) se abre el reproductor grande de la canción que suena.
  - [ ] Desde la barra de escritorio y desde el reproductor grande se abre el menú ⋮ de esa canción.
  - [ ] Borrarla deja el reproductor en la siguiente o parado, sin canción fantasma.
  - [ ] Ningún cambio en Android rompe el gesto de deslizar del `MiniPlayer`.
- Verificación: `python apps/web/test/browser/v20_now_playing.py` (ver README) y `npm run check`.

### T3 · Web: órdenes que llegan desde el widget · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/native/widget.ts` (nuevo), `apps/web/test/fake-native/widget.ts`
  (nuevo), `apps/web/src/widget/launch.ts` (nuevo), `apps/web/test/widgetLaunch.test.ts` (nuevo),
  `apps/web/src/i18n/widget.ts` (nuevo), `apps/web/src/i18n/es.ts`, `apps/web/src/i18n/en.ts`,
  `apps/web/src/i18n/eu.ts` (solo importar y esparcir `widget*`), `apps/web/src/App.tsx`,
  `apps/web/src/views/LibraryView.tsx`, `apps/web/src/native/auto.ts`, `apps/web/test/fake-native/auto.ts`,
  `apps/web/src/auto/sync.ts`.
- Leer como contexto: `apps/web/src/native/shareTarget.ts`, `apps/web/src/stores/shareIn.ts`,
  `apps/web/src/i18n/oldWorker.ts` (formato), `apps/web/src/lib/mainLibrary.ts`,
  `apps/web/src/player/shuffleCycle.ts` (`LIBRARY_CYCLE_KEY`), cómo se muestran los toasts en `stores/ui.ts`,
  y cómo se cambia `src/native/*` por `test/fake-native/*` en el modo fakenative (vite config).
- Qué hacer:
  1. `native/widget.ts` según «Contratos», copiando el patrón de `shareTarget.ts` (plugin `AskeWidget`,
     `takePending` + evento `command`, errores con `console.error`, fuera de Android no hace nada).
     Fake con la misma API y `window.__fakeWidget.emit(cmd)` para tests de navegador.
  2. `widget/launch.ts`: `applyWidgetCommand` puro:
     - `play`: si hay `currentId`, `togglePlay()` si no suena; si no hay, `navigate('/')` y
       `notify('widget.nothingToResume')`.
     - `shuffle`: con los ids de la biblioteca principal, `playTracks(ids, null, { shuffle: true,
context: { label: t('nav.library'), path: '/', live: 'library', cycleKey: LIBRARY_CYCLE_KEY } })`
       (igual que el aleatorio de `LibraryView`); si no hay canciones, `navigate('/download')` y
       `notify('widget.emptyLibrary')`.
     - `library`: `navigate('/')`. `search`: `navigate('/?focus=search')`.
     - `startWidgetLaunch(navigate)`: lee `takeWidgetCommand()` y escucha `onWidgetCommand`; espera a
       que la biblioteca esté cargada antes de aplicar `play`/`shuffle` (la web restaura `currentId` al
       arrancar, pero la biblioteca llega después). Devuelve la función de parar.
  3. `App.tsx`: en `Shell`, `useEffect(() => (isNative ? startWidgetLaunch(navigate) : undefined), [navigate])`.
  4. `LibraryView.tsx`: con `?focus=search` en la URL, enfoca el campo de búsqueda al montar.
  5. `i18n/widget.ts` (en/es/eu, inglés como fuente): `widget.nothingToResume` («No hay ninguna canción
     a medias. Elige una para empezar.»), `widget.emptyLibrary` («Aún no tienes canciones. Busca una para
     descargarla.»). Esparcir en es/en/eu.
  6. `AutoNowPlaying.kind`: añadir `kind?: 'track' | 'radio'` en `native/auto.ts`; `auto/sync.ts` pone
     `'radio'` o `'track'` en `currentNowPlaying()`.
- TDD: sí (`widgetLaunch.test.ts` primero: los 4 comandos, con y sin canción, con y sin biblioteca,
  y que `play` no llama a `togglePlay` si ya suena).
- Criterios de aceptación:
  - [ ] Tests de `applyWidgetCommand` en verde; paridad i18n OK.
  - [ ] Build normal y `--mode fakenative` compilan (el fake existe y tiene la misma API).
  - [ ] `?focus=search` enfoca el buscador de la Biblioteca.
- Verificación: `npx vitest run test/widgetLaunch.test.ts --root apps/web`, `npm run check`,
  `npm run build -w @aske/web -- --mode fakenative` (y después reconstruir el dist normal).

### T4 · Android: estado del widget (AutoHub, WidgetStore, WidgetDisplay + JUnit) · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/AutoHub.java`,
  `.../askestream/WidgetStore.java` (nuevo), `.../askestream/WidgetSnapshot.java` (nuevo),
  `.../askestream/WidgetDisplay.java` (nuevo),
  `apps/mobile/android/app/src/test/java/io/github/ando144/askestream/WidgetDisplayTest.java` (nuevo),
  `.github/workflows/android.yml`.
- Leer como contexto: `AskeAutoService.java` (`decodeDataUrl`, `sampleSize`), `PlayerClients.java`
  (patrón de `SharedPreferences`), `apps/web/src/auto/sync.ts` (qué se envía y cuándo).
- Qué hacer:
  1. `AutoHub`: añadir observadores según «Contratos» (lista `CopyOnWriteArrayList`, avisados con `post`
     tras los listeners actuales en `setNowPlaying`, `setPlayback` y `setPluginAlive`). No cambiar nada más.
  2. `WidgetStore`: prefs `aske_widget` (claves `title`, `artist`, `playing`, `needs_open`). `saveNowPlaying`
     ignora `null` y `kind == "radio"`; si llega una canción nueva sin `artwork`, borra `art.jpg`; si trae
     `artwork`, la decodifica (≤ 256 px, como `decodeDataUrl`) y la guarda en JPEG. Errores con `Log.w`.
  3. `WidgetSnapshot` con `key()` = título|artista|playing|appAlive|needsOpen|hasArt.
  4. `WidgetDisplay` Java puro con las reglas de «Contratos». Test JUnit 4 primero (`WidgetDisplayTest`):
     los 5 estados de la tabla «Flujo de órdenes» más «suena + app viva = pausa y saltos».
  5. `android.yml`: tras «Build APK», paso «Unit tests» que ejecute
     `cd apps/mobile/android && ./gradlew testReleaseUnitTest --no-daemon` (si `npm run apk` usa
     `scripts/gradle.mjs` por algo que el test necesite, úsalo igual: `node scripts/gradle.mjs testReleaseUnitTest`).
- TDD: sí (el test JUnit se escribe primero; aquí no se puede ejecutar: corre en el workflow).
- Criterios de aceptación:
  - [ ] `WidgetDisplay` no importa nada de `android.*`; sus tests cubren todos los estados.
  - [ ] `AutoHub` mantiene el comportamiento actual para Android Auto.
  - [ ] Funciones < 50 líneas, sin código muerto.
- Verificación: revisión de código + `gh workflow run android.yml --ref main` (lo lanza el orquestador
  tras el push, antes de cualquier tag).

### T5 · Android: plugin AskeWidget y receptor de botones · Grupo B · Estado: HECHA

- Archivos (exclusivos): `.../askestream/WidgetPlugin.java` (nuevo), `.../askestream/WidgetActionReceiver.java`
  (nuevo), `.../askestream/WidgetActions.java` (nuevo), `.../askestream/MainActivity.java`.
- Leer como contexto: `ShareTargetPlugin.java`, `AskeAutoPlugin.java`, `AskeAutoService.java`
  (`requestAppLaunch`, `showOpenAppNotification`), los archivos de T4 y «Contratos».
- Qué hacer:
  1. `WidgetActions` según «Contratos» (request codes distintos por acción para que los `PendingIntent`
     no se pisen).
  2. `WidgetPlugin` (`@CapacitorPlugin(name = "AskeWidget")`):
     - `load()`: `WidgetStore.appAlive = true`; registra un `AutoHub.Observer` que guarda
       `getNowPlaying()` y el `playing` de `getPlayback()` en `WidgetStore`, pone `needsOpen=false` y llama
       a `WidgetUpdater.refreshIfChanged`; consume el extra `aske_widget` del intent de arranque
       (marcando el intent como usado y descartando `FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY`, como ShareTarget).
     - `handleOnNewIntent`: igual, y `notifyListeners("command", {command}, true)`.
     - `takePending` devuelve `{command}` (`JSONObject.NULL` si no hay).
     - Si el arranque fue con `play` y en frío, la primera vez que el observador ve `playing`, llama a
       `getActivity().moveTaskToBack(true)` (solo una vez; ver duda 1).
     - `handleOnDestroy`: `appAlive=false`, quita el observador, `WidgetUpdater.refreshAll`.
     - Solo acepta los 4 comandos conocidos; cualquier otro valor se ignora.
  3. `WidgetActionReceiver` (`BroadcastReceiver`): valida `EXTRA_ACTION` ∈ {play,pause,next,previous}.
     Si `WidgetStore.appAlive`: `AutoHub.get().dispatch({"action": ...})`. Si no: intenta abrir
     `MainActivity` con `aske_widget=play` (try/catch + `Log.w`); con `goAsync()` espera 4 s y, si sigue
     sin estar viva, `WidgetStore.setNeedsOpen(true)`, `WidgetUpdater.refreshAll` y notificación
     (canal `widget_channel`, texto `widget_notification`, solo si hay permiso de notificaciones, como en
     `AskeAutoService`).
  4. `MainActivity`: `registerPlugin(WidgetPlugin.class)`.
- TDD: no (Java de integración; no compila aquí).
- Criterios de aceptación:
  - [ ] Ningún botón queda muerto: con la app muerta siempre se abre la app o aparece el aviso.
  - [ ] El texto del intent no se registra en logs; solo comandos de la lista blanca.
  - [ ] Funciones < 50 líneas, `PendingIntent.FLAG_IMMUTABLE` en todos.
- Verificación: revisión de código + `gh workflow run android.yml --ref main`.

### T6 · Android: los tres widgets (proveedores, diseños, textos, manifest) · Grupo B · Estado: HECHA

- Archivos (exclusivos): `.../askestream/WidgetUpdater.java`, `.../askestream/WidgetViews.java`,
  `.../askestream/ComboWidgetProvider.java`, `.../askestream/PlayerWidgetProvider.java`,
  `.../askestream/ShortcutsWidgetProvider.java` (nuevos);
  `res/layout/widget_player_small.xml`, `widget_player_large.xml`, `widget_combo_small.xml`,
  `widget_combo_large.xml`, `widget_shortcuts_small.xml`, `widget_shortcuts_large.xml`;
  `res/xml/widget_combo_info.xml`, `widget_player_info.xml`, `widget_shortcuts_info.xml`;
  `res/drawable/widget_bg.xml`, `widget_art_placeholder.xml`, `ic_widget_play.xml`, `ic_widget_pause.xml`,
  `ic_widget_next.xml`, `ic_widget_previous.xml`, `ic_widget_library.xml`, `ic_widget_search.xml`,
  `ic_widget_shuffle.xml`; `res/drawable-nodpi/` vista previa si hace falta; `res/values/strings.xml`,
  `res/values-es/strings.xml`, `res/values-eu/strings.xml`, `res/values/colors.xml` (nuevo si no existe);
  `AndroidManifest.xml`. (Rutas `res/` bajo `apps/mobile/android/app/src/main/`.)
- Leer como contexto: «Contratos», `WidgetStore`/`WidgetDisplay`/`WidgetActions` (T4, T5),
  `apps/web/src/components/art/` (forma y colores del dibujo ámbar), `apps/web/src/styles.css`
  (variables `--accent`, `--bg`), `res/values/styles.xml`.
- Qué hacer:
  1. Diseños (solo ámbar sobre fondo oscuro `#14110f`, esquinas redondeadas):
     - Reproductor 4x1: miniatura 40 dp + título/subtítulo + anterior, play/pausa, siguiente.
     - Reproductor 4x2: portada grande (~96 dp) a la izquierda + título, artista y controles.
     - Combinado 4x1: igual que el reproductor 4x1 (no caben los accesos; ver duda 2).
       Combinado 4x2: reproductor 4x1 arriba + fila de 3 accesos abajo.
     - Accesos 4x1: Biblioteca, Buscar, Aleatorio (icono + etiqueta). 4x2: más grandes, etiqueta debajo.
     - Sin portada: `widget_art_placeholder` (vector ámbar). Botones con `contentDescription` traducido.
  2. `WidgetViews`: construye `RemoteViews` a partir de `WidgetSnapshot` + `WidgetDisplay`: título (si
     `!hasSong`, «Aske Stream»), subtítulo según `subtitle`, icono play/pausa, oculta saltos si
     `!showSkip`, y `PendingIntent` del play según `playTarget` (`broadcast("pause"|"play")`,
     `openApp("play")`, `openApp("library")`). Tocar la portada/título abre la app sin orden.
     Accesos: `openApp("library"|"search"|"shuffle")`.
  3. Tamaños: API ≥ 31 `new RemoteViews(Map.of(new SizeF(250, 40), small, new SizeF(250, 110), large))`;
     API < 31 por `OPTION_APPWIDGET_MIN_HEIGHT` en `onUpdate` y `onAppWidgetOptionsChanged`.
  4. `WidgetUpdater.refreshAll` repinta los 3 proveedores (`AppWidgetManager.getAppWidgetIds`);
     `refreshIfChanged` solo si cambió `snapshot.key()` (guarda la última clave en memoria).
  5. `*_info.xml`: `minWidth 250dp`, `minHeight 40dp`, `targetCellWidth 4`, `targetCellHeight 1`,
     `maxResizeHeight` para 2 filas, `resizeMode="horizontal|vertical"`, `updatePeriodMillis="0"`,
     `widgetCategory="home_screen"`, `description` y `previewLayout`/`previewImage`.
  6. Textos en `strings.xml` (en por defecto, es, eu), en lenguaje sencillo:
     `widget_combo_name` (Aske Stream), `widget_player_name` (Reproductor / Player / Erreproduzitzailea),
     `widget_shortcuts_name` (Accesos / Shortcuts / Lasterbideak), sus `*_description`,
     `widget_empty` (Toca para elegir música), `widget_tap_to_resume` (Toca para seguir escuchando),
     `widget_play`, `widget_pause`, `widget_next`, `widget_previous`, `widget_library` (Biblioteca),
     `widget_search` (Buscar), `widget_shuffle` (Aleatorio), `widget_channel` (Widget),
     `widget_notification` (Toca aquí para seguir escuchando).
  7. Manifest: los 3 `<receiver>` de widget (`exported=true`, `APPWIDGET_UPDATE`, `meta-data`
     `android.appwidget.provider`) y `WidgetActionReceiver` (`exported=false`), con comentario del porqué.
     Sin permisos nuevos.
- TDD: no (interfaz nativa).
- Criterios de aceptación:
  - [ ] Los 3 widgets aparecen en la lista con nombre y vista previa, y se pueden estirar de 4x1 a 4x2.
  - [ ] Nunca un título sin imagen; solo paleta ámbar; todos los textos en en/es/eu.
  - [ ] Ningún botón sin acción en ningún estado de `WidgetDisplay`.
- Verificación: `gh workflow run android.yml --ref main` + prueba de Andoni en el móvil.

### T7 · Documentación y ayuda de la fase 16 · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/help/articles/android.ts`, `docs/android.md`, `docs/ESTADO.md`,
  `docs/v2/architecture.md`, `docs/plan/PLAN.md` (solo estados de las tareas).
- Leer como contexto: este plan, artículo `android-auto` (formato), lo que entregaron T1-T6.
- Qué hacer:
  1. Artículo de ayuda nuevo `android-widget` en `android.ts` (es/en/eu, sin jerga): cómo poner el widget
     (mantener pulsada la pantalla de inicio → Widgets → Aske Stream), los 3 tipos, cómo agrandarlo, y qué
     pasa si la app estaba cerrada («se abre un momento y sigue la última canción»; si el ahorro de
     batería lo impide, el widget dice «Toca para seguir escuchando»). Enlaza a artículos existentes
     de batería si los hay (los enlaces se validan en un test).
  2. `docs/android.md`: sección Widgets (arquitectura: AutoHub → WidgetStore → WidgetUpdater, flujo de
     órdenes, plan B, cómo probar en el móvil con la lista de casos de la tabla).
  3. `docs/v2/architecture.md`: fila 16 en la tabla de fases (widgets de Android, sin ✅ hasta probarlo).
  4. `docs/ESTADO.md`: mover los medios de la fase 15 a hecho, quitar el widget de «sin empezar», añadir
     la fase 16 en curso, el arreglo del detalle de la canción en la web y lo pendiente de probar en móvil.
- TDD: no.
- Criterios de aceptación:
  - [ ] Test de enlaces de ayuda y paridad en verde.
  - [ ] ESTADO y la tabla de fases reflejan la fase 16.
- Verificación: `npm run check`.

## Riesgos / dudas abiertas

1. **«Reanudar sin abrir la app» cuando la app está cerrada del todo.** El audio vive en el WebView de la
   app: si Android ha cerrado el proceso, no hay nada que pueda sonar sin arrancar la app.
   - **Abrirla un momento y volver sola al inicio cuando ya suena (Recomendada):** se ve la app 1-3 s y
     la música sigue en segundo plano. Inconveniente: un parpadeo.
   - Abrirla y quedarse en ella: lo más seguro, pero no es «directo».
     Recomendada porque es lo más parecido a lo que pidió sin arriesgar que Android corte el servicio
     (solo se manda atrás cuando el servicio de reproducción ya ha arrancado). Con la app viva en segundo
     plano los botones funcionan directamente, sin abrir nada.
2. **Combinado 4x1 sin accesos.** En una fila de 4 celdas no caben miniatura, título, 3 controles y 3
   accesos.
   - **El combinado 4x1 es solo reproductor; los accesos salen al estirarlo a 4x2 (Recomendada):** limpio y legible.
   - Cambiar anterior/siguiente por los 3 accesos en el 4x1: se pierden controles.
     Recomendada porque el que quiera accesos en una fila tiene el widget «Accesos».
3. **Qué abre «Buscar».**
   - **Buscar en tu música (Biblioteca con el buscador abierto) (Recomendada):** encaja con un widget de reproductor.
   - Buscar en YouTube para descargar (pantalla Descargar): útil para música nueva, pero sale de tu biblioteca.
     Recomendada porque lo normal desde el inicio es poner algo que ya tienes.
4. **Tamaños: 3 widgets estirables o 6 entradas.**
   - **3 entradas que se estiran de 4x1 a 4x2 (Recomendada):** lista corta; Android los coloca en 4x1.
   - 6 entradas fijas (cada tipo en 4x1 y 4x2): más visible el tamaño, pero lista larga.
     Recomendada porque es lo habitual en Android y la lista queda más clara.

- Riesgo: el Java no compila aquí. Todo lo nativo se valida con `gh workflow run android.yml --ref main`
  (ahora también ejecuta JUnit) y en el móvil de Andoni: app viva, app en segundo plano, app cerrada a la
  fuerza, ahorro de batería, radio sonando, canción sin portada.
- Riesgo: T2 parte de un diagnóstico; si la causa no es la de las hipótesis, el arreglo puede tocar otro
  componente del reproductor. Si necesita un archivo de otra tarea del grupo A, que espere al grupo B.
- Riesgo: algunos lanzadores (MIUI, One UI) tardan en repintar widgets; no es un fallo nuestro.
