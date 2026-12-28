# PLAN: Modo estudio renovado: aro, música que sigue y apps permitidas (fase 21, v0.25.0)

Fecha: 2026-12-28 · Estado: EN CURSO

## Objetivo

Renovar el modo estudio con el diseño «Aro». Al acabar suena la campanilla, se suelta el bloqueo y la música sigue.
Quien quiera puede elegir apps permitidas, y un vigilante devuelve a Aske si abre otra. La pantalla no cambia de
tamaño, no gira y no deja hacer zoom durante la sesión. Sale como v0.25.0.

- **Parte 1, base:** grupo A (T1, T2, T3) y grupo B (T4, T5, T6).
- **Parte 2, pantallas y entrega:** grupo C (T7, T8, T9) y grupo D (T10, T11).

Cada grupo depende del anterior. Commit, push, tag, CI y despliegue los hace el orquestador.

## Diagnóstico

**Demostrado leyendo el código:**

- La música se para porque `playChime()` (`stores/study.ts`) llama a `pause()` tras la campanilla. `ChimePlayer` no pide
  foco de audio, así que la campanilla no corta nada por sí sola.
- Con la pantalla apagada y música sonando, el reloj de la web sigue en marcha. Con la música en pausa, Android puede
  dormir la web: la alarma nativa toca a su hora, pero al despertar la web baja el volumen y espera 6,6 s sin motivo.
- La rama `ended` de `restoreStudySession` no pausa ni arranca nada: es correcta. La rama `resume` no vuelve a
  programar la alarma, que se pierde si el móvil se reinicia.
- Durante la sesión no hay márgenes para las barras del sistema (`.study-focus` no los pone y `.main` no se dibuja).
  Fijar la pantalla esconde esas barras.
- `pin` empieza en `none`, así que el aviso de «no está fijada» sale siempre al empezar, y se va hasta 2 s después,
  empujando todo. El reloj mide `22vw` y no hay bloqueo de giro: en horizontal crece mucho.

**Supuesto, sin demostrar:** cuál de esas cosas vio el amigo. Lo del aviso y las barras encaja con «dos formatos». El
zoom con los dedos no encaja con el código, porque Capacitor ya lo apaga (`Bridge.java:618`). También pudo ser la
lupa de accesibilidad de Android, que una app no puede apagar. Se cubren zoom, giro y saltos.

## Decisiones de arquitectura

- **Vigilante con acceso a uso (`UsageStatsManager.queryEvents`) y «mostrar sobre otras apps»** — el primero dice qué app
  está delante; el segundo permite abrir Aske desde segundo plano a partir de Android 10. En Android 8 y 9 solo hace
  falta el primero.
- **Accesibilidad, descartada** — es un solo permiso, pero deja leer toda la pantalla, y se bloquea ya desde Android 13 en
  apps instaladas por APK.
- **Servicio propio en primer plano, tipo `specialUse`** — sin límite de horas. No se apoya en el de la música porque es de
  una librería y se para cuando no hay nada cargado; tampoco en el de descargas, que tiene límite de 6 h.
- **Nunca atrapa.** El servicio se apaga solo al llegar la hora (reloj propio y alarma de la campanilla), si falta un
  permiso, si se quita Aske de recientes, si muere el proceso (`START_NOT_STICKY`) y si tres regresos seguidos no
  obtienen respuesta de la web. Tras reiniciar el móvil no arranca nada.
- **Siempre permitido:** Aske, pantalla de inicio, interfaz del sistema, teclado, teléfono, reloj, avisos de permisos y
  selector de archivos y fotos. La pantalla de inicio va aquí porque desde ella se llega a las apps permitidas. Con una
  llamada en curso, también de WhatsApp, no se echa a nadie. **Ajustes nunca**, aunque coincida con otra regla.
- **Sin apps elegidas no cambia nada:** `startLockTask`, sin permisos nuevos. Con apps elegidas no se fija la pantalla.
- **Si el vigilante se cae a mitad, la sesión sigue** y un aviso ofrece fijar la pantalla.
- **Las apps permitidas no se cambian durante la sesión** — sería la forma fácil de saltárselo.
- **Lista de apps con `<queries>` MAIN/LAUNCHER** — basta para todas las que tienen icono, sin `QUERY_ALL_PACKAGES`.
- **«Ajustes restringidos» no se puede consultar de forma fiable.** Si alguien vuelve de Ajustes sin el permiso, se le
  enseñan los pasos para desbloquearlo. El permiso concedido se detecta solo al volver a la app.
- **Las funciones que la maqueta no enseña:**
  - Preparar: ayuda en la cabecera; estadísticas en una línea bajo «Empezar» que abre una hoja; los minutos exactos,
    tocando el número del aro.
  - Estudiando: volumen, música y sonido de fondo en una hoja «Sonido», con un botón arriba a la derecha.
  - Fin: aro completo, tarjeta de la canción con pausa, «Estudiar otra vez» y «Cerrar».
- **Giro bloqueado en vertical solo durante la sesión.** Desde Android 16 las pantallas grandes lo ignoran, así que la
  pantalla también debe verse bien en horizontal.
- **Privacidad:** la app que está delante solo vive en memoria. Se guardan en el móvil la lista elegida (id y nombre) y
  nada más. No va al Hub ni a las estadísticas.

## Contratos (interfaces compartidas)

### Java, paquete `io.github.ando144.askestream`

```java
/** Pure, no android.*. Times: any monotonic clock, in ms. */
final class GuardRules {
    enum Action { NONE, RETURN, STOP_ENDED, STOP_PERMISSION, STOP_UNANSWERED }
    static final long GRACE_MS = 800L;      // a forbidden app must stay this long in front
    static final long RETRY_MS = 4_000L;    // minimum time between two returns
    static final int MAX_UNANSWERED = 3;
    GuardRules(Set<String> allowed, Set<String> blocked, long deadline)
    /** foreground may be null (unknown): NONE. blocked wins over allowed. */
    Action check(long now, String foreground, boolean inCall, boolean hasPermission)
    void answered();                        // the web page confirmed it is in front
}

final class SystemPackages {
    static Set<String> alwaysAllowed(Context ctx)
    static Set<String> blocked(Context ctx)  // Settings
}

final class GuardPermissions {
    static boolean usage(Context ctx)
    static boolean overlay(Context ctx)      // true below API 29
    static boolean all(Context ctx)
}

public class StudyGuardService extends Service {
    interface Listener { void onReturned(String id, String label); void onStopped(String reason); }
    static void setListener(Listener l)      // null to remove
    /** Throws if Android refuses to start it. */
    static void start(Context ctx, long endsAt, ArrayList<String> allowed, String title, String text)
    static void stop(Context ctx, String reason)  // no effect if not running
    static void answered()
    static boolean isActive()
    static String stoppedBy()                // null while active or never started
}
```

Motivos de parada: `ended`, `requested`, `permission`, `unanswered`, `closed` (quitada de recientes).

### TypeScript, puente `apps/web/src/native/studyGuard.ts`

```ts
export interface InstalledApp {
  id: string;
  label: string;
  icon: string;
} // icon: data URI, '' if none
export interface GuardPermissions {
  usage: boolean;
  overlay: boolean;
}
export type GuardStopReason = 'ended' | 'requested' | 'permission' | 'unanswered' | 'closed';
export interface StudyGuardPlugin {
  listApps(o?: { ids?: string[] }): Promise<{ apps: InstalledApp[] }>;
  permissions(): Promise<GuardPermissions>;
  openPermission(o: { which: 'usage' | 'overlay' | 'appInfo' }): Promise<void>;
  /** Rejects with code 'permission' or 'start_failed'. */
  start(o: { endsAt: number; allowed: string[]; title: string; text: string }): Promise<void>;
  stop(): Promise<void>;
  status(): Promise<{ active: boolean; stoppedBy: GuardStopReason | null }>;
  /** Rejects with code 'not_found'. */
  openApp(o: { id: string }): Promise<void>;
  ack(): Promise<void>;
  addListener(
    e: 'guardReturned',
    fn: (d: { id: string; label: string }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    e: 'guardStopped',
    fn: (d: { reason: GuardStopReason }) => void,
  ): Promise<PluginListenerHandle>;
}
export const StudyGuard = registerPlugin<StudyGuardPlugin>('StudyGuard');
```

`StudyLock` gana `setPortrait(o: { on: boolean }): Promise<void>`.

### Sesión y store

```ts
// study/session.ts
export type LockMode = 'pin' | 'guard';
// StudySession gains `lock: LockMode`; a saved session without it is read as 'pin'.
export function chimeWaitMs(s: StudySession, now: number): number; // CHIME_TOTAL_MS minus the delay, never < 0

// study/lock.ts
export type LockState = 'starting' | 'on' | 'off';
export interface AllowedApp { id: string; label: string }

// stores/study.ts: `pin` is replaced by `lock`
lock: LockState;
allowedApps: AllowedApp[];                      // pref 'study-allowed-apps'
setAllowedApps(apps: AllowedApp[]): void;
start(minutes: number, source: StudySource, lock?: LockMode): Promise<void>;
// default lock: allowedApps.length ? 'guard' : 'pin'
repin(): Promise<void>;                         // always pins; the session becomes lock: 'pin'
```

### Aro

```ts
// study/dial.ts (one turn = 60 minutes)
export function dialParts(minutes: number): { laps: number; fraction: number }; // 25 → 0, 25/60; 60 → 0, 1; 90 → 1, .5
export function minutesFromPoint(dx: number, dy: number, previous: number): number; // from the centre, y down
export function dialKey(key: string, minutes: number): number | null;
export function fitScale(available: number, actual: number): number; // ≤ 1

// components/study/TimeRing.tsx
<TimeRing fraction laps? size="setup" | "focus" knob?>{children}</TimeRing>
// components/study/TimeDial.tsx
<TimeDial minutes onChange onEdit />            // onEdit: the number was tapped
```

## Tareas

## Parte 1: base

### T1 · Final de sesión: la música sigue · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/study.ts`, `apps/web/src/study/session.ts`,
  `apps/web/test/studyStore.test.ts`, `apps/web/test/studyStoreEdge.test.ts`, `apps/web/test/studySession.test.ts`
- Leer como contexto: `apps/web/src/player/actions.ts` (`setVolume` quita el silencio y guarda el volumen)
- Qué hacer:
  - Quitar el `pause()` del final. No llamar a `pause`, `resume` ni `togglePlay` en ningún final.
  - Añadir `chimeWaitMs` y esperar solo ese tiempo. Si la web despierta tarde y ya no queda espera, no bajar el volumen.
  - Orden al completar: parar el reloj, apagar el sonido de fondo, campanilla y espera, devolver el volumen, soltar el
    bloqueo, guardar el registro y pasar a `done`.
  - Devolver el volumen en unos 1,2 s y 6 pasos al completar; de golpe al salir antes de tiempo. El último paso deja el
    valor exacto y borra `study-base-volume`.
  - Si el usuario mueve el volumen durante la bajada (el actual no es el último aplicado), el suyo pasa a ser el bueno.
  - Si el reproductor está en silencio (`muted`), no tocar el volumen: `setVolume` lo quitaría.
  - Soltar el bloqueo aunque falle cualquier otro paso (`try/finally`).
  - En la rama `resume`, volver a llamar a `scheduleChime`.
- TDD: sí
- Criterios de aceptación:
  - [ ] Al completar, `pause` no se llama nunca y el último volumen es el original.
  - [ ] Con la música en pausa antes del final, nada la arranca.
  - [ ] El sonido de fondo se apaga al empezar la campanilla, no después.
  - [ ] Con la web despierta 60 min tarde, no se llama a `setVolume` y se llega a `done` sin esperar 6,6 s.
  - [ ] Con silencio puesto, `setVolume` no se llama.
  - [ ] Si falla `stopAllAmbient` o el registro, se llama igualmente a `unpin`.
  - [ ] Una sesión recuperada programa otra vez la alarma.
- Verificación: `npx vitest run test/studyStore.test.ts test/studyStoreEdge.test.ts test/studySession.test.ts --root apps/web`

### T2 · Vigilante nativo: reglas y servicio · Grupo A · Estado: HECHA

- Archivos (exclusivos), en `apps/mobile/android/app/src/`: `main/java/io/github/ando144/askestream/GuardRules.java`,
  `SystemPackages.java`, `GuardPermissions.java`, `ForegroundReader.java`, `StudyGuardService.java`,
  `StudyChimeReceiver.java` (mismo directorio), `test/java/io/github/ando144/askestream/GuardRulesTest.java`,
  `main/AndroidManifest.xml`, `main/res/values/strings.xml`, `values-es/strings.xml`, `values-eu/strings.xml`
- Leer como contexto: `InterruptionRules.java`, `InterruptionRulesTest.java` (estilo), `DownloadService.java:123-223`
- Qué hacer:
  - `GuardRules` según el contrato. Orden: hora, permiso, llamada, app. Contar un regreso sin respuesta en cada
    `RETURN`; `answered()` pone la cuenta a cero. Al ir a hacer el cuarto sin respuesta, `STOP_UNANSWERED`.
  - `ForegroundReader`: cada lectura pide los eventos de los últimos 10 s, y la primera, los del último minuto. Se queda
    con el paquete del último `MOVE_TO_FOREGROUND` (vale 1, igual que `ACTIVITY_RESUMED`) por fecha. Sin eventos
    nuevos, mantiene el anterior. Tolera `null`. No guarda ni escribe en el registro ningún nombre de app.
  - `SystemPackages.alwaysAllowed`: el propio paquete, `android`, `com.android.systemui`, `com.android.intentresolver`,
    inicio por defecto (`resolveActivity` de MAIN/HOME), teclados activos, `TelecomManager.getDefaultDialerPackage()`,
    apps que responden a `AlarmClock.ACTION_SHOW_ALARMS` y estos fijos: `com.android.server.telecom`,
    `com.android.phone`, `com.android.incallui`, `com.samsung.android.incallui`, `com.google.android.dialer`,
    `com.google.android.gms`, `com.android.permissioncontroller`, `com.google.android.permissioncontroller`,
    `com.android.documentsui`, `com.google.android.documentsui`, `com.android.providers.media.module`,
    `com.google.android.providers.media.module`.
  - `SystemPackages.blocked`: `com.android.settings` y el paquete que resuelve `Settings.ACTION_SETTINGS`.
  - `GuardPermissions.usage`: `OPSTR_GET_USAGE_STATS` con `unsafeCheckOpNoThrow` (API 29+) o `checkOpNoThrow`; con
    `MODE_DEFAULT`, mirar `checkCallingOrSelfPermission(PACKAGE_USAGE_STATS)`.
  - `StudyGuardService`:
    - Mira cada segundo en el hilo principal, solo con la pantalla encendida (receptor de `SCREEN_ON`/`SCREEN_OFF`; al
      encender, mira al momento). Comprueba los permisos cada 5 s. Llamada: `AudioManager.getMode() != MODE_NORMAL`.
    - Límite: `elapsedRealtime() + (endsAt - currentTimeMillis())`, como mucho 241 min. Para también si
      `currentTimeMillis() >= endsAt`.
    - `RETURN`: `startActivity` de `MainActivity` con `FLAG_ACTIVITY_NEW_TASK`, y `onReturned` con el nombre de la app
      (si no se puede leer, el nombre va vacío). Un fallo al abrir se registra sin el nombre y cuenta como sin respuesta.
    - Notificación discreta, sin botón de salir, que abre Aske. Con API 34+, `startForeground` con
      `FOREGROUND_SERVICE_TYPE_SPECIAL_USE`; en anteriores, `startForeground(id, n)`. Id distinto de los existentes.
    - `START_NOT_STICKY`; `onTaskRemoved` para con `closed`. `onDestroy` quita siempre receptor y temporizador. Un
      segundo `start` sustituye las reglas sin duplicar nada. Con `intent` nulo, se para.
  - `StudyChimeReceiver`: además de tocar, llama a `StudyGuardService.stop(app, "ended")`, también si la campanilla falla.
  - Manifiesto: servicio no exportado `specialUse` con su `<property
android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE">`; permisos `FOREGROUND_SERVICE_SPECIAL_USE`,
    `PACKAGE_USAGE_STATS` (con `tools:ignore="ProtectedPermissions"`) y `SYSTEM_ALERT_WINDOW`, cada uno con su
    comentario; `<queries>` para MAIN/LAUNCHER, MAIN/HOME, `DIAL` y `SHOW_ALARMS`. No añadir `BOOT_COMPLETED`.
  - Textos nativos: solo el nombre del canal, `study_channel` («Study mode», «Modo estudio», «Ikasketa modua»).
- TDD: sí, en `GuardRules`
- Criterios de aceptación:
  - [ ] JUnit cubre: permitida, prohibida antes y después de `GRACE_MS`, `RETRY_MS`, Ajustes aunque esté en permitidas,
        app desconocida, llamada, permiso retirado, hora cumplida con una app prohibida delante, tres regresos sin
        respuesta y respuesta que pone la cuenta a cero.
  - [ ] `GuardRules` no importa `android.*`.
  - [ ] Todas las salidas del servicio pasan por un solo método que limpia y avisa una vez.
- Verificación: aquí no hay SDK. Si hay JDK, compila `GuardRules.java` con `javac` en una carpeta temporal; si no, repasa a
  mano firmas e importaciones. El JUnit y la compilación los ejecuta el CI.

### T3 · Textos y artículo de ayuda · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/i18n/study.ts`, `apps/web/src/help/articles/study.ts`
- Leer como contexto: `apps/web/src/i18n/en.ts` (qué claves `common.*` ya existen, para no repetirlas)
- Qué hacer: añadir estas claves en en, es y eu, con frases cortas y sin jerga. **No borrar claves todavía** (lo hace T10).
  Texto en español:
  - `study.minutesWord` «minutos» · `study.dial` «Minutos de estudio» · `study.dial.edit` «Escribir los minutos»
  - `study.endsAt` «Terminas a las {time}» · `study.of` «de {minutes} minutos» · `study.sound` «Sonido»
  - `study.ambient.none` «Ninguno» · `study.openStats` «Ver tu tiempo de estudio»
  - `study.stats.line` «Hoy {today} min · Esta semana {week} min»
  - `study.apps` «Apps permitidas» · `study.apps.none` «Ninguna: se fija la pantalla»
  - `study.apps.intro` «Elige las apps que podrás abrir mientras estudias. Si abres otra, volverás a Aske. El teléfono y el
    despertador funcionan siempre. Los Ajustes, no.»
  - `study.apps.private` «Tu lista se queda en este móvil. No guardamos ni enviamos qué apps abres.»
  - `study.apps.search` «Buscar una app» · `study.apps.empty` «No hay ninguna app con ese nombre.»
  - `study.apps.clear` «Quitar todas» · `study.apps.err` «No se han podido leer tus apps. Inténtalo otra vez.»
  - `study.apps.errOpen` «No se ha podido abrir {app}. Puede que ya no esté instalada.»
  - `study.apps.open` «Abrir {app}»
  - `study.perm.title` «Faltan permisos» · `study.perm.intro` «Android los pide para saber qué app está abierta y poder volver
    a Aske.» · `study.perm.usage` «Acceso a datos de uso» · `study.perm.usageHint` «Busca Aske Stream en la lista y actívalo.»
  - `study.perm.overlay` «Mostrar sobre otras apps» · `study.perm.overlayHint` «Busca Aske Stream en la lista y permítelo.»
  - `study.perm.give` «Dar permiso» · `study.perm.given` «Concedido» · `study.perm.ready` «Todo listo»
  - `study.perm.blocked` «¿Android no te deja activarlo?» · `study.perm.step1` «Intenta activarlo una vez. Si sale “Ajuste
    restringido”, ciérralo.» · `study.perm.step2` «Abre la ficha de Aske Stream con el botón de abajo.» ·
    `study.perm.step3` «Toca los tres puntos de arriba y “Permitir ajustes restringidos”.» · `study.perm.step4` «Vuelve
    aquí y dale el permiso otra vez.» · `study.perm.appInfo` «Abrir la ficha de Aske»
  - `study.perm.withoutApps` «Empezar sin apps permitidas»
  - `study.guard.explain` «Mientras estudias, solo podrás abrir las apps de tu lista.»
  - `study.guard.returned` «{app} no está en tu lista» · `study.guard.returnedUnknown` «Esa app no está en tu lista»
  - `study.guard.title` «Modo estudio» · `study.guard.text` «Vigilando hasta las {time}. Toca para volver a Aske.»
  - `study.guard.off` «Las apps ya no se vigilan.» · `study.err.guard` «No se han podido vigilar las apps. Puedes fijar la
    pantalla.» · `study.lock.off` «La pantalla no está fijada.» · `study.lock.fix` «Arreglar»
  - Cambiar `study.tip` por «Arrastra el aro para elegir los minutos y pulsa Empezar.»
  - Artículo `study-mode`, en los tres idiomas y con el mismo id: la música sigue al acabar y el sonido de fondo se apaga;
    cómo elegir apps, los dos permisos y por qué se piden, los pasos de «ajustes restringidos» (Android 15 o posterior),
    qué se permite siempre, que durante una llamada no se vigila, que quitar Aske de recientes, forzar el cierre o
    reiniciar el móvil apaga el vigilante, cómo quitar los permisos, y dónde están ahora volumen, estadísticas y minutos
    exactos. Mantener que es una ayuda, no un candado, y los enlaces `[[…]]`.
- TDD: no
- Criterios de aceptación:
  - [ ] Paridad de claves y enlaces entre artículos en verde.
  - [ ] Ningún texto dice ya que la música se pausa al acabar.
- Verificación: `npx vitest run i18n help --root apps/web`

### T4 · Plugin del vigilante, giro y zoom · Grupo B · Estado: HECHA

- Archivos (exclusivos), en `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/`:
  `StudyGuardPlugin.java`, `AppCatalog.java`, `StudyLockPlugin.java`, `MainActivity.java`
- Leer como contexto: `StudyGuardService.java`, `GuardPermissions.java`, `SystemPackages.java`,
  `AskeNativePlugin.java:409-420` (abrir una pantalla de Ajustes)
- Qué hacer:
  - `StudyGuardPlugin` (nombre `StudyGuard`) con los métodos y códigos del contrato. `load()` pone el `Listener`, que
    emite los eventos con `notifyListeners(nombre, datos, true)`; `handleOnDestroy()` lo quita y para el servicio
    (`closed`). `stop()` siempre resuelve.
  - `start`: sin permisos, `permission`; cualquier excepción al arrancar, `start_failed`. Validar `endsAt` y la lista.
  - `openPermission`: uso, `ACTION_USAGE_ACCESS_SETTINGS`; superposición, `ACTION_MANAGE_OVERLAY_PERMISSION`; ficha,
    `ACTION_APPLICATION_DETAILS_SETTINGS`. Primero con `package:` y, si falla, sin él.
  - `AppCatalog`: apps MAIN/LAUNCHER sin repetir, ordenadas por nombre con `Collator`, sin Aske, sin Ajustes y sin las
    siempre permitidas. Con `ids`, solo esas. Icono de 72 px en WebP con calidad 80 y base64. En un hilo aparte; un icono
    que falle va vacío y no rompe la lista.
  - `openApp`: `getLaunchIntentForPackage`; si es `null`, `not_found`.
  - `StudyLockPlugin.setPortrait`: `SCREEN_ORIENTATION_PORTRAIT` o `UNSPECIFIED`, en el hilo principal.
  - `MainActivity`: registrar el plugin y, tras `super.onCreate`, apagar de forma explícita `setSupportZoom` y
    `setBuiltInZoomControls` en los ajustes de la web. No tocar `setTextZoom`: el texto grande del sistema se respeta.
- TDD: no (no hay SDK; la decisión está probada en T2)
- Criterios de aceptación:
  - [ ] Nombres de métodos, campos, eventos y códigos idénticos a los del contrato.
  - [ ] No se registra ni se guarda qué app se abre.
- Verificación: repaso a mano contra el contrato. Compila en el CI (Verificación final).

### T5 · Bloqueo en la web: fijar o vigilar · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/native/studyLock.ts`, `apps/web/src/native/studyGuard.ts`,
  `apps/web/test/fake-native/studyLock.ts`, `apps/web/test/fake-native/studyGuard.ts`, `apps/web/vite.config.ts`,
  `apps/web/src/study/lock.ts`, `apps/web/src/study/session.ts`, `apps/web/src/stores/study.ts`,
  `apps/web/src/components/study/StudyFocus.tsx` (solo lo justo para que compile con `lock`), `apps/web/test/studyLock.test.ts`,
  `apps/web/test/studyStore.test.ts`, `apps/web/test/studyStoreEdge.test.ts`, `apps/web/test/studySession.test.ts`
- Leer como contexto: `apps/web/src/native/askeNative.ts` (estilo de eventos), `apps/web/src/native/platform.ts`
- Qué hacer:
  - Puentes y dobles según el contrato, con su alias en `vite.config.ts`. El doble de `studyGuard` trae seis apps con
    iconos SVG, lee `localStorage['aske:test-guard']` (`granted` o `none`; por defecto `none`), concede el permiso al
    llamar a `openPermission` salvo que `aske:test-guard-stuck` sea `1`, y expone `window.__studyGuard` con
    `returned(label)`, `stopped(reason)`, `opened` (ids abiertas) y `active`.
  - `study/lock.ts` lleva todo lo del bloqueo, para que `stores/study.ts` no crezca:
    - Poner: vertical siempre; luego fijar o arrancar el vigilante. Si el vigilante no arranca, `lock: 'off'` y aviso
      `study.err.guard`. No fijar por sorpresa.
    - Soltar: cancelar alarma, parar vigilante, soltar pantalla y quitar el vertical. Los cuatro siempre, cada uno con su
      `try`, sea cual sea el modo.
    - Estado: `starting` al empezar; `on` en cuanto se confirma; `off` solo tras dos lecturas seguidas malas y pasados 6 s
      desde el inicio. Función pura con tests.
    - `guardReturned`: aviso con el nombre (o el texto sin nombre) y `ack()`, pero solo cuando la página se ve; si está
      oculta, espera a `visibilitychange`.
    - `guardStopped` con `permission`, `unanswered` o `closed` durante la sesión: `lock: 'off'` al momento.
  - `restoreStudySession`: en `resume`, volver a poner el bloqueo del modo guardado. En `none`, y solo en la app, parar un
    vigilante que siguiera activo.
  - Si se sale mientras se está poniendo el bloqueo, soltarlo después (ya hay un test parecido con `pin`).
  - Una app permitida sin `id` o `label` válidos en lo guardado se descarta.
- TDD: sí
- Criterios de aceptación:
  - [ ] Sin apps, se llama a `pin` y nunca a `StudyGuard.start`; con apps, al revés.
  - [ ] Completar, salir antes y restaurar una sesión acabada llaman siempre a `StudyGuard.stop`, `unpin` y
        `setPortrait({ on: false })`, aunque falle cualquiera de ellas.
  - [ ] Una sesión guardada por la 0.24, sin `lock`, se recupera como `pin`.
  - [ ] Una sola lectura mala no cambia `lock`.
  - [ ] No se llama a `ack` con la página oculta.
  - [ ] `repin` deja la sesión y lo guardado en `pin`, y para el vigilante.
- Verificación: `npx vitest run study --root apps/web` y `npm run typecheck -w @aske/web`

### T6 · El aro · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/study/dial.ts`, `apps/web/src/components/study/TimeRing.tsx`,
  `apps/web/src/components/study/TimeDial.tsx`, `apps/web/src/timeRing.css`, `apps/web/test/studyDial.test.ts`
- Leer como contexto: `apps/web/src/components/study/KnobSlider.tsx`, `apps/web/src/study/slider.ts`, la maqueta
  `/tmp/claude-1000/s/091550194061/scratchpad/canvas/project/Main.dc.html` (solo medidas)
- Qué hacer:
  - SVG de `viewBox` 300, radio 130, trazo 18, desde arriba y en el sentido del reloj. Fondo `--bg-hover`, arco
    `--accent`, tirador `--text` con centro `--accent-strong`. Las vueltas completas, con `--accent-soft`.
  - Tamaños: `setup` = `min(72vw, 36vh, 280px)`; `focus` = `min(82vw, 40vh, 320px)`. El texto va en proporción al aro
    (unidades de contenedor), con `tabular-nums`, y se encoge con `fitScale` si no cabe por el texto grande del sistema.
  - Arrastrar mueve de 5 en 5 minutos, de 5 a 240, y elige la vuelta más cercana al valor anterior. Tocar el aro fuera del
    tirador no hace nada. `touch-action: none` solo en el tirador, con zona táctil de 48 px o más.
  - `role="slider"` con texto de valor («25 minutos»). Flechas ±1, RePág y AvPág ±5, Inicio y Fin.
  - Sin animación si el sistema pide menos movimiento.
- TDD: sí, en `dial.ts`
- Criterios de aceptación:
  - [ ] Tests de `dialParts` (5, 25, 60, 90, 240), de pasar de 55 a 65 y de 65 a 55 cruzando arriba, de los topes 5 y 240, y
        de todas las teclas.
  - [ ] Ni pasar de 240 ni bajar de 5 da un salto al otro extremo.
- Verificación: `npx vitest run test/studyDial.test.ts --root apps/web`

## Parte 2: pantallas y entrega

### T7 · Pantalla de preparar y apps permitidas · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/study/StudySetup.tsx`, `StudyStats.tsx`, `SetupRow.tsx`,
  `MinutesSheet.tsx`, `AllowedAppsSheet.tsx`, `GuardPermissionSheet.tsx`, `useGuardPermissions.ts` (mismo directorio),
  `apps/web/src/studySetup.css`, `apps/web/src/study/appList.ts`, `apps/web/test/studyAppList.test.ts`
- Leer como contexto: maqueta `Main.dc.html`, `SourcePicker.tsx`, `AmbientMixer.tsx`, `TimeDial.tsx`, `stores/study.ts`,
  `native/studyGuard.ts`, `components/Sheet.tsx`, `components/HelpSheet.tsx`, `components/ScreenTip.tsx`
- Qué hacer:
  - Orden: título y ayuda, consejo (si no se ha cerrado), aro, atajos 15/25/45/60/90 con `aria-pressed`, tres filas,
    «Empezar», una línea que explica el bloqueo (`study.pinExplain` o `study.guard.explain`) y las estadísticas.
  - Cada fila enseña lo elegido y abre su hoja: Música (`SourcePicker`), Sonido de fondo (`AmbientMixer`) y Apps
    permitidas. Resumen de apps: hasta dos nombres y «+N».
  - Tocar el número abre `MinutesSheet`, con un campo de 5 a 240.
  - `StudyStats`: una línea que abre la hoja con las cuatro cifras. Si no hay permiso, la línea abre lo de ahora.
  - `AllowedAppsSheet`: explicación, privacidad, buscador (sin importar tildes ni mayúsculas), lista con icono, nombre y
    casilla, elegidas primero al abrir, «Quitar todas» y «Listo». Estados de carga, vacío y error con «Reintentar». Guardar
    al tocar. Quitar de lo guardado las que ya no estén instaladas. Filtrado y orden, en `study/appList.ts`.
  - Al cerrar con apps elegidas y sin permisos, abrir `GuardPermissionSheet`. «Empezar» también la abre en ese caso, y
    ofrece «Empezar sin apps permitidas» (`start(…, 'pin')`), que no borra la lista.
  - `GuardPermissionSheet`: un paso por permiso, con su estado; se vuelve a leer al volver a la app. Si se vuelve sin
    concederlo, se despliegan los cuatro pasos de «ajustes restringidos». En Android 8 y 9 solo sale el primero, porque
    `overlay` llega como `true`. Con todo concedido, «Todo listo» y «Empezar».
  - Los estilos nuevos van en `studySetup.css`, con las variables de color. No tocar `study.css`.
  - Para «Listo» no hay clave en `study.*`: usar `playlists.reorderDone`.
- TDD: sí, en `appList.ts`; no, en lo visual
- Criterios de aceptación:
  - [ ] Cabe sin desplazar hasta «Empezar» en 390x844 con el consejo cerrado, y se puede desplazar en 360x640 y 844x390.
  - [ ] Todo se puede hacer con teclado, con foco visible, y cada hoja tiene nombre.
  - [ ] Bien en tema claro y oscuro, sin colores escritos a mano.
  - [ ] Siguen existiendo las clases `.study-setup`, `.study-playlists`, `.study-playlist` y `.study-big` (las usan las pruebas).
- Verificación: `npx vitest run test/studyAppList.test.ts --root apps/web` y `npm run typecheck -w @aske/web`

### T8 · Pantallas de estudio y de fin · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/study/StudyFocus.tsx`, `StudyDone.tsx`, `HoldToExit.tsx`, `LockNotice.tsx`,
  `SoundSheet.tsx`, `StudySong.tsx`, `AllowedAppsRow.tsx` (mismo directorio), `apps/web/src/study.css`
- Leer como contexto: maqueta `AroEstudiando.dc.html` (misma carpeta que la otra), `TimeRing.tsx`, `stores/study.ts`,
  `native/studyGuard.ts`, `components/player/Artwork.tsx`, `components/player/usePlayingInfo.ts`,
  `components/player/Controls.tsx` (`PlayPauseButton`), `apps/web/src/App.tsx:411-420`
- Qué hacer:
  - Rejilla de filas fijas: cabecera (hora de fin en el centro y botón «Sonido» a la derecha), hueco de avisos, aro, apps,
    canción y salir. Márgenes con `--safe-top` y `--safe-bottom`.
  - **El hueco de avisos ocupa siempre lo mismo**, haya aviso o no. En una línea, con «Arreglar» si `lock` es `off`, que
    abre una hoja con el detalle, «Fijar la pantalla» y «Abrir ajustes». Con `starting` no se avisa. Ahí va también
    `study.fellBack`.
  - Aro que se vacía; dentro, el tiempo y «de N minutos». `role="timer"` con el tiempo restante.
  - Dentro del aro, usar `time-ring-value` y `time-ring-label` (`timeRing.css`), sin pasar `knob`. Si se conserva
    `.study-clock`, quitarle en `study.css` el tamaño en `vw`, el de 120 px desde 700 px y el margen de 24 px.
  - `AllowedAppsRow`: solo si la sesión es `guard`. Iconos con `listApps({ ids })`; si fallan, la inicial. Si no caben, se
    desplaza en horizontal dentro de su fila. Tocar llama a `openApp`, y un fallo avisa con `study.apps.errOpen`.
  - `StudySong`: portada, título, artista, pausa y siguiente. Se usa también en la pantalla de fin.
  - `SoundSheet`: volumen, `SourcePicker` y `AmbientMixer`.
  - `HoldToExit`: mismos 30 s. El avance rellena el propio botón y sus mensajes salen dentro, sin mover nada.
  - `StudyDone`: aro completo con marca, título, minutos, `StudySong`, «Estudiar otra vez» y «Cerrar».
  - Contra zoom y saltos en `.study-focus`: `touch-action: pan-y`, sin desbordar en horizontal y sin tamaños de letra en
    `vw`. En horizontal con poca altura, dos columnas: aro a la izquierda y el resto a la derecha.
  - En `study.css`, borrar lo que ya no se use y conservar lo que comparten las hojas (`.study-section`, `.study-slider`,
    `.knob-*`, `.study-big`, `.study-stat*`, `.study-playlist*`).
- TDD: no (visual; lo comprueba T10 en el navegador)
- Criterios de aceptación:
  - [ ] El aro no cambia de sitio ni de tamaño al salir o irse un aviso.
  - [ ] Nada se corta en 360x640, 390x844 y 844x390, en claro y en oscuro.
  - [ ] Se conservan pausa, siguiente, volumen, cambiar de música y sonido de fondo.
  - [ ] Siguen existiendo `.study-focus` y `.study-clock`.
- Verificación: `npm run typecheck -w @aske/web` y revisión visual con el build `fakenative`

### T9 · Documentación técnica y privacidad · Grupo C · Estado: HECHA

- Archivos (exclusivos): `docs/PRIVACY.md`, `docs/android.md`, `docs/architecture.md`, `docs/adr/0015-study-guard.md`,
  `docs/adr/README.md`, `README.md`, `README.es.md`, `README.eu.md`
- Leer como contexto: «Diagnóstico», «Decisiones» y «Pruebas en un móvil real» de este plan, `docs/adr/0014-on-device-taste.md`
- Qué hacer:
  - `PRIVACY.md`, en inglés y español: apartado del vigilante. Opcional, solo durante la sesión, qué permisos usa y para qué,
    qué se guarda (la lista elegida), que la app que está delante no se guarda ni se envía, y cómo quitar los permisos.
    Actualizar la fecha.
  - `android.md`: el nuevo final, los permisos nuevos en su tabla, el servicio `specialUse`, cómo se apaga siempre, los
    ajustes restringidos, zoom, giro y saltos (sin dar por segura la causa) y la tabla de pruebas, traducida al inglés.
  - ADR 0015: acceso a uso y superposición, frente a accesibilidad, modo quiosco (`setLockTaskPackages` exige ser dueño del
    dispositivo) y VPN o bloqueo por notificaciones. Añadirlo al índice, «phase 21».
  - `architecture.md`: fila de `StudyGuard`. En los README, una frase sobre apps permitidas y que la música sigue.
- TDD: no
- Criterios de aceptación:
  - [ ] Ningún documento actual dice que la música se pausa al acabar.
  - [ ] Los permisos coinciden con los del manifiesto.
- Verificación: `npx prettier --check docs README.md README.es.md README.eu.md` y `npm run docs:check`

### T10 · Pruebas de navegador y limpieza · Grupo D · Estado: HECHA

- Archivos (exclusivos): `apps/web/test/browser/v26_study.py`, `apps/web/test/browser/v10_096.py`,
  `apps/web/test/browser/README.md`, `scripts/docs-media/capture.py`, `apps/web/src/i18n/study.ts` (solo borrar claves sin uso)
- Leer como contexto: `v22_mixes.py` (`page.clock`), `v9_095.py` (ayudas comunes), `test/fake-native/studyGuard.ts`,
  `test/fake-native/studyLock.ts`, `scripts/docs-media/capture.py:340-360`
- Qué hacer:
  - `v26_study.py`, con `aske:stats-consent-v2` en `"off"`, en 360x640, 390x844 y 844x390, en claro y oscuro, con capturas en
    `shots/shots26/`:
    1. Aro con ratón y teclado, atajos y minutos escritos.
    2. Sesión de 5 min con el reloj adelantado: al acabar, el audio sigue sonando, el volumen es el de antes y el bloqueo está
       suelto. Otra con la música en pausa: sigue en pausa.
    3. Apps: permisos que faltan, pasos de ajustes restringidos con `aske:test-guard-stuck`, conceder, empezar y abrir una.
    4. `returned('Instagram')` enseña el aviso; `stopped('permission')` enseña «Arreglar» y se puede fijar la pantalla.
    5. La caja del aro mide y está igual con aviso y sin él; no hay desplazamiento horizontal; `touch-action` correcto.
    6. Mantener pulsado 30 s sale y para el vigilante.
  - `v10_096.py` y `capture.py`: abrir antes la hoja de Música para llegar a las playlists.
  - Borrar de los tres idiomas las claves `study.*` que ya nadie use, buscando también las que se forman por partes
    (`study.ambient.${id}`).
- TDD: no
- Criterios de aceptación:
  - [ ] `v26_study.py` y `v10_096.py` acaban en «ALL OK» sin errores de página.
- Verificación: build `fakenative`, reiniciar `wrangler dev` y `python v26_study.py && python v10_096.py` desde
  `apps/web/test/browser`. Al terminar, reconstruir el dist normal.

### T11 · Preparar la v0.25.0 · Grupo D · Estado: HECHA

- Archivos (exclusivos): los 7 `package.json` (raíz, `apps/api`, `apps/hub`, `apps/mobile`, `apps/web`, `packages/shared`,
  `tools/ingest`), `package-lock.json`, `CHANGELOG.md`, `docs/releases/v0.25.0.md`, `docs/ESTADO.md`, `docs/v2/architecture.md`
- Leer como contexto: `docs/releases/v0.24.0.md` (tono)
- Qué hacer:
  - Subir de 0.24.0 a 0.25.0 con `node`, no con `sed` ni `npm install`. En el lock, solo las entradas del proyecto.
  - `CHANGELOG.md`: pasar «Unreleased» a `[0.25.0]` con la fecha y añadir lo del modo estudio. Dejar «Unreleased» vacío.
  - `v0.25.0.md`, en español sencillo: el modo estudio nuevo, la música que sigue, las apps permitidas (opcional, con permisos),
    la pantalla que no gira ni salta, y lo que ya estaba en `main` (reordenar listas largas, ayuda aparte, servidor). Decir
    que el vigilante es nuevo y pedir que cuenten si algo va raro. No prometer que el fallo del amigo está resuelto.
  - `v2/architecture.md`: fila 21. `ESTADO.md`: fase 21 hecha, sin probar en un móvil, con las pruebas pendientes y las
    decisiones. No escribir «publicada» ni versiones de despliegue: eso lo añade el orquestador después.
- TDD: no
- Criterios de aceptación:
  - [ ] No queda ningún 0.24.0 como versión actual del proyecto.
  - [ ] El diff del lock solo cambia números de versión propios.
- Verificación: `node -p "require('./package.json').version"` da 0.25.0 y `npx prettier --check` de los archivos tocados

## Verificación final (la ejecuta el revisor)

`npx prettier --write docs/plan/PLAN.md && npm run check`

Después, con el dist normal recién construido y `wrangler dev` reiniciado: `npm run test:e2e`. Revisar además a mano el Java
contra los contratos.

Entrega, en este orden y por el orquestador:

1. Commits con el autor acordado y `git push`.
2. `gh workflow run android.yml --ref main` y esperar a que compile y pase JUnit. Es la primera vez que se compila el Java
   nuevo, así que cuenta con alguna corrección.
3. Comprobar con `git ls-remote --tags origin` que no existe `v0.25.0`; crear el tag y subirlo.
4. `npm run deploy`. No hay migraciones ni cambios en el Hub.
5. Anotar en `docs/ESTADO.md` lo publicado.

## Pruebas en un móvil real

| Quién       | Prueba                                                                 | Debe pasar                                                                |
| ----------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Andoni      | Sesión de 5 min con música, sin tocar nada                             | Baja la música, suena la campanilla, vuelve el volumen y sigue            |
| Andoni      | Igual, con la pantalla apagada                                         | Lo mismo                                                                  |
| Andoni      | Igual, con la música en pausa                                          | Suena la campanilla y la música sigue en pausa                            |
| Los dos     | Sin apps elegidas                                                      | Android pregunta si fijar la pantalla; no pide permisos nuevos            |
| Los dos     | Dar los dos permisos desde cero                                        | Las instrucciones bastan, también con «Ajuste restringido»                |
| Los dos     | Abrir Claude y la calculadora desde Aske y desde la pantalla de inicio | Se quedan abiertas                                                        |
| Los dos     | Abrir Instagram, desde inicio y desde una notificación                 | Vuelve a Aske en un par de segundos (algo más tras pulsar Inicio) y avisa |
| Los dos     | Abrir Ajustes                                                          | Vuelve a Aske                                                             |
| Los dos     | Recibir una llamada normal y una de WhatsApp                           | Se puede contestar y hablar                                               |
| Los dos     | Alarma del despertador durante la sesión                               | Suena y se puede apagar                                                   |
| Andoni      | Adjuntar una foto en Claude                                            | El selector de fotos funciona                                             |
| Andoni      | Acabar el tiempo estando en Claude                                     | Suena, la música sigue y ya se puede abrir cualquier app                  |
| Andoni      | Salir manteniendo pulsado 30 s                                         | El vigilante se apaga y su notificación desaparece                        |
| Andoni      | Quitar Aske de recientes a mitad; otra vez, reiniciar el móvil         | Ninguna app queda bloqueada; al abrir Aske, la sesión continúa            |
| Amigo       | Pellizcar, girar el móvil y empezar varias veces                       | Ni zoom ni giro ni saltos                                                 |
| Amigo       | Decir modelo, versión de Android, tamaño de letra y grabar un vídeo    | Si vuelve a ir raro, sabremos la causa                                    |
| Quien pueda | Android 8 o 9, y una tableta en horizontal                             | Pide un solo permiso; la pantalla se ve entera                            |

## Riesgos / dudas abiertas

Ninguna duda bloquea el trabajo. Decisiones mías que Andoni puede cambiar:

- **La pantalla de inicio se permite durante el vigilante.** Recomendado: si no, para pasar de una app permitida a otra habría
  que volver siempre por Aske.
- **Durante una llamada no se vigila nada.** Recomendado: evita cortar una llamada de WhatsApp.
- **Quitar Aske de recientes apaga el vigilante.** Recomendado: es la salida de emergencia, aunque también sirve para saltárselo.

Riesgos:

- **Se publica sin probar en un móvil.** El CI compila y prueba las reglas, pero no el vigilante en marcha. Lo limita que es
  opcional: sin apps elegidas no se usa.
- Tras pulsar Inicio, algunos Android retrasan unos segundos que una app se abra sola. El regreso puede tardar hasta unos 5 s.
- Algunas marcas (Xiaomi, por ejemplo) piden un permiso propio para abrirse desde segundo plano o cierran servicios. Entonces
  el vigilante se para tras tres intentos y ofrece fijar la pantalla.
- Un vídeo en ventana flotante no se detecta, y una app en pantalla partida solo cuando se toca.
- Una app permitida que abre otra (la cámara o el navegador) hace volver a Aske; hay que añadir también esa otra.
- La lupa de accesibilidad de Android no se puede apagar desde la app.
- Las capturas de `docs/media/` quedan antiguas hasta ejecutar `npm run docs:media`.
- `CLAUDE.md` describe `StudyLock` pero no `StudyGuard`. No se toca en este plan: que lo decida Andoni.
