# PLAN: Sesiones revocables en Cloudflare (fase 17)

Fecha: 2026-12-23 · Estado: COMPLETADO

## Objetivo

Poder cerrar la sesión de un dispositivo conectado a Cloudflare sin cambiar la clave. Ajustes muestra
la lista de dispositivos (nombre, último uso, «Este dispositivo», renombrar, cerrar una, cerrar todas
las demás). Los dispositivos ya conectados siguen funcionando y se apuntan solos. Un dispositivo con
la sesión cerrada borra su copia sin conexión de Cloudflare y pide conectar otra vez.
Todo queda en local: no se publica, no se despliega, no se migra producción y no se sube la versión.

## Decisiones de arquitectura

**Servidor**

- Token nuevo `v2.<id>.<hmac>`: `id` aleatorio de 128 bits, firmado con `ACCESS_KEY`. — La firma
  rechaza basura sin tocar D1, y cambiar la clave sigue desconectando a todos. D1 solo guarda el `id`,
  que no sirve para entrar: ni el token ni su firma se guardan o se devuelven.
- Los `v1` siguen valiendo. Su `id` sale del propio token (hash de `v1.<issuedAt>`) y la fila se crea
  sola en la primera petición. — Es determinista, así que nadie puede apuntarse dos veces.
- Dos `v1` emitidos en el mismo milisegundo son el **mismo** token: comparten fila y se cierran juntos.
  — No se pueden distinguir; es el resultado seguro.
- Una sesión cerrada no se borra: se marca (`ended_at`, `ended_reason`). El autorregistro usa
  `ON CONFLICT DO NOTHING`, así que nunca revive una fila cerrada.
- «Cerrar las demás» guarda además un corte en `meta` (`v1_sessions_cutoff`): un `v1` sin fila emitido
  hasta ese momento queda revocado. El `INSERT` del autorregistro comprueba el corte en la misma sentencia.
- Las filas viejas se limpian a los 401 días de cerrarse o de su último uso. — Para entonces un `v1`
  ya está caducado por fecha y no puede volver a apuntarse.
- `ended_reason` separa `revoked` (cerrada desde otro dispositivo) de `logout` (se desconectó él mismo).
  Solo `revoked` responde `session_revoked`; `logout` da el 401 genérico.
- Las acciones comprueban dentro del mismo `batch` de D1 (transacción) que quien las pide sigue activo.
  — Si dos dispositivos se cierran a la vez, gana el primero y no caen los dos.
- Cerrar una o todas borra los códigos de vinculación. Crear un código exige sesión activa en la misma
  transacción, y canjearlo crea la sesión en la misma transacción que lo borra. — Así no se cuela un
  código creado o canjeado justo durante el cierre.
- Coste en D1: cada petición con token añade **1 lectura** por clave primaria. El último uso se escribe
  como mucho **1 vez por hora** y dispositivo (máximo 24 escrituras al día).
- Caducidad: 400 días desde `last_used_at`. Un `v1` sin fila: 400 días desde su emisión.
- Con cookie, el último uso y el `maxAge` se renuevan juntos y **solo** en `GET /api/auth/status` y
  `GET /api/library`. — La app llama a ambas al abrir; una respuesta lenta de otra ruta podría pisar
  una cookie más nueva. Con Bearer o `?t=` se renueva en cualquier ruta.
- Si D1 falla o falta la tabla: **503 `sessions_unavailable`**, nunca se deja pasar. La `ACCESS_KEY`
  (CLI) no consulta sesiones y sigue funcionando. Si solo falla la renovación, se registra y se sigue.
- El nombre automático lo saca el servidor del `User-Agent`. — Vale también para los `v1` y para apps
  antiguas, sin cambiar la petición de vincular. Se guardan partes neutras y la app las traduce.
- CORS: no cambia. `cors()` de Hono ya permite PATCH y DELETE por defecto; el smoke test lo comprueba.

**App**

- Borrado solo con **doble confirmación**: un 401 con código `session_revoked` y después una consulta a
  `/api/auth/status` con esa misma conexión que responda `reason: 'session_revoked'`. Un fallo de red,
  un 5xx, un 401 genérico o una respuesta tardía de una sesión anterior no borran nada.
- Se guarda una marca antes de borrar. Si la app se cierra a medias, termina al abrirse, también sin red.
- Se borra: audio sin conexión y portadas de Cloudflare, y la biblioteca guardada (`library:cloudflare`).
  No se toca: «Este dispositivo», Drive, canciones solo de este móvil (`local-extras`), historial ni letras.
- Cambios sin sincronizar: con Cloudflare las ediciones van directas al servidor y se deshacen si fallan,
  no hay cola que perder. Las descargas pendientes de subir, las cancelaciones (`uploadCancels`) y las
  copias a medias **se conservan** y siguen al reconectar.
- Clientes secundarios (`apiFor`): si su conexión es la guardada en este dispositivo, es la misma sesión:
  se borra la copia de Cloudflare y se olvida la conexión, sin salir del almacenamiento en uso. Si es
  otra conexión, no pasa nada. Un 401 genérico en ellos sigue sin afectar.
- Un 5xx al arrancar deja la app abierta con lo guardado, en vez de mandar a vincular.
- `WORKER_FEATURE_MIN.sessions = '0.21.0'`, y la app no anuncia como «falta» una función más nueva que
  su propia versión. — Hoy la versión es 0.20.1: sin esto saldría el aviso en local. El panel no mira la
  versión: prueba el endpoint, y un 404 «Unknown endpoint» significa servidor antiguo.

**Despliegue parcial**

| Situación                           | Qué pasa                                                                               |
| ----------------------------------- | -------------------------------------------------------------------------------------- |
| Migración aplicada, Worker antiguo  | Nada cambia (la tabla no se usa)                                                       |
| Worker nuevo, migración sin aplicar | 503 `sessions_unavailable`; la app sigue con lo guardado; nada se borra                |
| App nueva, servidor antiguo         | Todo igual; el panel explica que hay que actualizar el servidor                        |
| App antigua, servidor nuevo         | Funciona (trata el token como opaco); si la cierran, pide vincular sin borrar la copia |
| Vuelta atrás a un Worker antiguo    | Los tokens `v2` dan 401 genérico: hay que vincular otra vez, nada se borra             |

El orden correcto (migración y después Worker) ya es el de `setup.ts` y el de `docs/deployment.md`.

## Contratos (interfaces compartidas)

### D1: `apps/api/migrations/0011_sessions.sql`

```sql
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  key_tag TEXT NOT NULL,
  name TEXT,
  kind TEXT NOT NULL DEFAULT 'browser',
  os TEXT NOT NULL DEFAULT '',
  label TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  last_used_at INTEGER NOT NULL,
  ended_at INTEGER,
  ended_reason TEXT CHECK (ended_reason IN ('revoked', 'logout'))
);
```

`key_tag` identifica la clave con la que se firmó: la lista solo muestra las de la clave actual.
Sin `;` dentro de textos ni comentarios al final de línea (lo exige `splitSql` de la app).

### `@aske/shared` (`packages/shared/src/index.ts`)

```ts
export interface SessionInfo {
  id: string;
  name: string | null; // el que puso el usuario; null = automático
  kind: 'app' | 'browser';
  os: string; // 'Android', 'Windows'…; '' = desconocido
  label: string; // app: modelo ('Pixel 8'); browser: navegador ('Chrome'); '' = desconocido
  createdAt: number;
  lastUsedAt: number;
  current: boolean;
}
// LIMITS.sessionNameMax = 60
```

`WorkerFeature` gana `'sessions'`, el último de `WORKER_FEATURES`, con mínimo `'0.21.0'`.

### HTTP

| Ruta                                   | Respuesta                                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------ |
| `GET /api/auth/status`                 | `{ paired: true }`, `{ paired: false }` o `{ paired: false, reason: 'session_revoked' }`   |
| `POST /api/auth/pair`                  | Como hoy, con token `v2.…`                                                                 |
| `GET /api/auth/sessions`               | 200 `{ sessions: SessionInfo[] }`, último uso primero                                      |
| `PATCH /api/auth/sessions/:id`         | Cuerpo `{ name }`: 1 a 60 caracteres tras limpiar. 200 `SessionInfo`; 404 `not_found`      |
| `DELETE /api/auth/sessions/:id`        | 204 (también si ya estaba cerrada); 404 `not_found`; 400 `current_session` si es la propia |
| `POST /api/auth/sessions/close-others` | 200 `{ closed: number }`                                                                   |
| `POST /api/auth/logout`                | `{ paired: false }`; cierra la sesión con motivo `logout` y borra la cookie                |

- Las cuatro rutas de `sessions` exigen autenticación. Con la `ACCESS_KEY` no hay sesión propia:
  ninguna sale como `current` y `close-others` las cierra todas.
- Errores nuevos: **401 `session_revoked`** (cualquier ruta protegida) y **503 `sessions_unavailable`**.
- El 404 de una sesión dice `Session not found`, nunca `Unknown endpoint`.
- El nombre se limpia de caracteres de control (`\p{Cc}`) y de dirección (U+202A–202E, U+2066–2069).

### Servidor: `lib/crypto.ts`, `lib/deviceInfo.ts`, `lib/sessions.ts`

```ts
// crypto.ts (SESSION_MAX_AGE_S no cambia)
export type TokenClaims = { version: 1; issuedAt: number } | { version: 2; id: string };
export function createSessionTokenV2(key: string, id: string): Promise<string>;
export function readSessionToken(key: string, token: string): Promise<TokenClaims | null>; // solo formato y firma
export function sessionKeyTag(key: string): Promise<string>; // HMAC de un texto fijo, 12 caracteres

// deviceInfo.ts
export interface DeviceInfo {
  kind: 'app' | 'browser';
  os: string;
  label: string;
}
export function deviceFromUserAgent(ua: string | undefined): DeviceInfo;

// sessions.ts
export const TOUCH_INTERVAL_MS = 60 * 60 * 1000;
export interface NewSession extends DeviceInfo {
  id: string;
  keyTag: string;
}
export type SessionCheck =
  | { status: 'active'; id: string; touchDue: boolean }
  | { status: 'revoked' }
  | { status: 'invalid' };
export function newSessionId(): string; // 16 bytes en base64url (22 caracteres)
export function legacySessionId(issuedAt: number): Promise<string>; // 'v1_' + 22 caracteres del SHA-256
export function checkSession(
  db: D1Database,
  claims: TokenClaims,
  ctx: { keyTag: string; device: DeviceInfo; now: number },
): Promise<SessionCheck>;
export function touchSession(
  db: D1Database,
  id: string,
  keyTag: string,
  now: number,
): Promise<void>;
export function createSession(db: D1Database, s: NewSession, now: number): Promise<void>;
export function insertSessionFromCode(
  db: D1Database,
  s: NewSession,
  codeHash: string,
  maxAttempts: number,
  now: number,
): D1PreparedStatement;
export function purgeSessions(db: D1Database, now: number): Promise<void>;
export function listSessions(
  db: D1Database,
  keyTag: string,
  currentId: string | null,
  now: number,
): Promise<SessionInfo[]>;
export function renameSession(
  db: D1Database,
  id: string,
  name: string,
  currentId: string | null,
): Promise<SessionInfo | null>;
export function revokeSession(
  db: D1Database,
  id: string,
  actorId: string | null,
  now: number,
): Promise<'ok' | 'not_found' | 'actor_inactive'>;
export function revokeOthers(
  db: D1Database,
  actorId: string | null,
  now: number,
): Promise<number | null>; // null = quien lo pide ya no está activo
export function endByLogout(db: D1Database, id: string, now: number): Promise<void>;
```

### App: `api/client.ts`, `stores/offline.ts`, `offline/cloudflareWipe.ts`, `stores/setup.ts`

```ts
// client.ts
export interface AuthStatus { paired: boolean; reason?: 'session_revoked' }
export function onSessionRevoked(listener: (conn: ApiTarget) => void): () => void;
export function notifySessionRevoked(conn: ApiTarget): void;
// métodos de `api` y `apiFor`: status(): Promise<AuthStatus>, sessions(): Promise<SessionInfo[]>,
// renameSession(id, name): Promise<SessionInfo>, closeSession(id): Promise<void>,
// closeOtherSessions(): Promise<number>
// Con un servidor antiguo, los cuatro últimos lanzan ApiError(404, 'server_outdated').

// offline.ts (acción de useOffline)
forgetTracks(shouldForget: (trackId: string) => boolean): Promise<void>;

// cloudflareWipe.ts
export async function wipeCloudflareCopy(homeIsCloudflare: boolean): Promise<void>;

// setup.ts (estado)
closedSession: 'pending' | 'wiped' | null;
// preferencia persistida con savePref: 'session-closed' (mismos valores)
```

### Textos: `apps/web/src/i18n/sessions.ts` (T3 los crea; T5 y T6 los usan)

`sessions.` + `title`, `intro`, `current`, `browserOn` ({browser} {os}), `unknownDevice`, `usedRecently`,
`usedToday`, `usedYesterday`, `usedOn` ({date}), `rename`, `renameTitle`, `renamePlaceholder`, `renameSave`,
`renamed`, `close`, `closeConfirm` ({name}), `closed` ({name}), `closeOthers`, `closeOthersConfirm`,
`closedOthers`, `actionFailed`, `loadFailed`, `retry`, `onlyThis`, `olderNote`, `outdated`, `serverNotReady`.
`sessionClosed.` + `title`, `wiped`, `pending`, `toast`. Y `oldWorker.feature.sessions`.

## Tareas

### T1 · Servidor: tabla, tokens y lógica de sesiones · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/api/migrations/0011_sessions.sql`, `apps/api/src/lib/crypto.ts`,
  `apps/api/src/lib/deviceInfo.ts`, `apps/api/src/lib/sessions.ts`, `apps/api/test/sqliteD1.ts`,
  `apps/api/test/sessions.test.ts`, `apps/api/test/deviceInfo.test.ts`
- Leer como contexto: `apps/hub/test/sqliteD1.ts`, `apps/api/src/lib/pairing.ts`, `apps/api/test/uploads.test.ts` (primera línea y `createDb`)
- Qué hacer:
  - Crear la migración y las funciones de «Contratos». `SessionInfo` se importa como tipo (lo crea T3).
  - `crypto.ts`: añadir las funciones nuevas y dejar `createSessionToken` y `verifySessionToken`, que
    todavía se usan (T4 las quita). `readSessionToken` valida formato exacto y firma con `safeEqual`.
    No mira la caducidad.
  - `checkSession`: una lectura por `id`. Fila cerrada: `revoked` si el motivo es `revoked`, `invalid` si
    es `logout`. Fila sin uso en más de 400 días: `invalid`. Activa: `touchDue` si pasó ≥ 1 h.
    `v2` sin fila: `invalid`. `v1` sin fila: `invalid` si se emitió hace más de 400 días o más de 60 s en
    el futuro; si no, `batch` de un `INSERT … SELECT … WHERE issuedAt > corte ON CONFLICT(id) DO NOTHING`
    y la relectura. Sin fila tras eso: `revoked`. Recién apuntada: `created_at = issuedAt`, `touchDue: true`.
  - `touchSession`: `UPDATE` condicionado a `ended_at IS NULL`; actualiza también `key_tag`.
  - `insertSessionFromCode`: `INSERT INTO sessions … SELECT … FROM pairing_codes` solo si el código existe,
    no ha caducado y no agotó los intentos.
  - `revokeSession` y `revokeOthers`: un solo `batch`, con cada sentencia condicionada a que `actorId` sea
    null o siga activo. Marcan `revoked`, borran `pairing_codes` y, en `revokeOthers`, guardan el corte
    en `meta`. `revokeOthers` afecta a filas de cualquier `key_tag`.
  - `listSessions`: activas, no caducadas y con el `key_tag` actual; máximo 200.
  - `purgeSessions`: borra las que llevan más de 401 días cerradas o sin uso.
  - `deviceFromUserAgent`: WebView de Android (`; wv`) y Dalvik: `app` con el modelo. Navegadores: Chrome,
    Edge, Firefox, Safari, Opera y Samsung Internet; sistemas: Android, iPhone, iPad, Windows, macOS, Linux
    y ChromeOS. Lo desconocido, `''`. Sin caracteres de control y máximo 60 caracteres por parte.
  - `test/sqliteD1.ts`: como el del Hub, pero con las migraciones de la API. En `batch`, un `SELECT` debe
    devolver `results` y una escritura `meta.changes`.
- TDD: sí
- Criterios de aceptación:
  - [ ] Un `v1` se apunta solo una vez, también con dos `checkSession` a la vez.
  - [ ] Un `v1` cerrado devuelve `revoked` siempre y no vuelve a apuntarse.
  - [ ] Tras `revokeOthers`, un `v1` sin fila devuelve `revoked` y el dispositivo que lo pidió sigue activo.
  - [ ] Dos `v1` del mismo milisegundo comparten `id` y se cierran juntos.
  - [ ] Si A cierra las demás y después B, ya cerrada, lo intenta, A sigue activa (`actor_inactive` / null).
  - [ ] Cerrar una o todas deja `pairing_codes` vacía; si quien lo pide no está activo, no cambia nada.
  - [ ] 400 días se cuentan desde el último uso; `logout` da `invalid`, no `revoked`.
  - [ ] La limpieza no permite que un `v1` cerrado vuelva a apuntarse.
  - [ ] Ninguna columna contiene el token ni su firma.
  - [ ] La migración se puede ejecutar dos veces.
- Verificación: `npx vitest run test/sessions.test.ts test/deviceInfo.test.ts --root apps/api`

### T2 · App: cliente de la API y borrado de la copia · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/api/client.ts`, `apps/web/src/stores/offline.ts`,
  `apps/web/src/offline/cloudflareWipe.ts`, `apps/web/test/apiClient.test.ts`, `apps/web/test/cloudflareWipe.test.ts`
- Leer como contexto: `apps/web/src/offline/audioCache.ts`, `apps/web/src/offline/db.ts`,
  `apps/web/src/stores/library.ts`, `apps/web/src/stores/libraryCache.ts`, `apps/web/src/player/libraryLinks.ts`
- Qué hacer:
  - `client.ts`: leer primero el cuerpo del error y avisar después. 401 con `session_revoked`: avisar a
    `onSessionRevoked` con la conexión usada, desde `api` y desde `apiFor`, también en `/api/auth/*`, y
    **no** a `onUnauthorized`. Cualquier otro 401: como hoy. Añadir los métodos de «Contratos»; la
    conversión a `server_outdated` que hace `replaceAudio` pasa a una función común.
  - `offline.ts`: acción `forgetTracks`. Trabaja sobre lo que hay de verdad (Cache Storage más el almacén
    `offline`), aunque `init()` no haya corrido. Cancela la rotación programada y sube un contador; `run`,
    `download` y `adopt` lo comprueban tras cada espera para no volver a guardar una canción ya borrada.
  - `wipeCloudflareCopy(homeIsCloudflare)`:
    1. Leer los ids de `library:cloudflare` y `library:drive` (almacén `kv`).
    2. Si Cloudflare está en uso, vaciar `useLibrary` (`tracks`, `order`, `playlists`, `folders`,
       `loaded: false`, `error: null`). El reproductor suelta esas canciones solo (`watchRemovals`).
    3. `forgetTracks`: ids de Cloudflare y, solo si Cloudflare está en uso, los que tampoco sean de Drive.
    4. Borrar `library:cloudflare` y la caché `aske-covers` (solo contiene portadas de Cloudflare).
  - Se puede repetir sin problema. Si algo falla, lanza el error después de intentar los demás pasos.
- TDD: sí
- Criterios de aceptación:
  - [ ] `session_revoked` avisa solo a `onSessionRevoked`; 401 genérico, 503 y fallo de red, nunca.
  - [ ] `apiFor` avisa con su propia conexión y sigue sin avisar a `onUnauthorized`.
  - [ ] Un 404 «Unknown endpoint» en `sessions()` da `server_outdated`.
  - [ ] El borrado quita audio y biblioteca de Cloudflare y conserva las entradas de Drive, y los almacenes
        `tracks`, `playlists` y `local-extras`.
  - [ ] Una descarga en marcha durante el borrado no deja la canción guardada.
- Verificación: `npx vitest run test/apiClient.test.ts test/cloudflareWipe.test.ts test/offlineHidden.test.ts --root apps/web`

### T3 · Tipos compartidos, textos y ayuda · Grupo A · Estado: HECHA

- Archivos (exclusivos): `packages/shared/src/index.ts`, `packages/shared/src/workerFeatures.ts`,
  `packages/shared/test/workerFeatures.test.ts`, `apps/web/src/stores/serverUpdate.ts`,
  `apps/web/test/serverUpdate.test.ts`, `apps/web/src/i18n/sessions.ts`, `apps/web/src/i18n/oldWorker.ts`,
  `apps/web/src/i18n/es.ts`, `apps/web/src/i18n/en.ts`, `apps/web/src/i18n/eu.ts`,
  `apps/web/src/help/articles/problems.ts`, `apps/web/src/help/articles/cloudflare.ts`,
  `apps/web/src/help/articles/cloudflareSetup.ts`
- Leer como contexto: `apps/web/src/i18n/pairing.ts` (patrón), `apps/web/test/help.test.ts`
- Qué hacer:
  - Tipos, límite y función `sessions` de «Contratos».
  - `serverUpdate.ts`: de lo que falta **por versión**, quitar las funciones que ni la propia app tiene
    todavía (`workerHas(__APP_VERSION__, f)`). Lo detectado al usar la app (`detected`) cuenta siempre.
    Ajustar los tests calculando lo esperado, para que pasen con 0.20.1 y también con 0.21.0.
  - `i18n/sessions.ts` con todas las claves en en, es y eu, incluido en los tres diccionarios. Sin jerga.
    Textos clave en español:
    - `closeConfirm`: «¿Cerrar la sesión de «{name}»? Cuando ese dispositivo vuelva a tener internet, se
      borrarán de él las canciones de Cloudflare guardadas para escuchar sin conexión. Tu música sigue en
      tu Cloudflare.»
    - `olderNote`: «Un dispositivo que conectaste antes de actualizar el servidor aparece aquí la próxima
      vez que lo uses.»
    - `outdated`: «Para ver tus dispositivos y cerrar su sesión hay que actualizar tu servidor. Tu música
      sigue funcionando igual.»
    - `serverNotReady`: «Tu servidor no puede comprobar los dispositivos ahora mismo. Espera un poco y
      vuelve a intentarlo. Si sigue igual, puede que su actualización esté a medias.»
    - `sessionClosed.wiped`: «Alguien ha cerrado la sesión de este dispositivo desde otro. Hemos borrado de
      aquí las canciones de Cloudflare guardadas para escuchar sin conexión. Tu música sigue en Cloudflare,
      y la de «Este dispositivo» y Google Drive no se ha tocado.»
    - `sessionClosed.pending`: lo mismo, pero «Estamos borrando… Si no termina, seguirá al abrir la app».
  - Artículo nuevo `cloudflare-sessions` en `cloudflare.ts`: ver la lista, renombrar, cerrar una o todas,
    qué le pasa al otro dispositivo, 400 días sin uso, y que con el servidor antiguo no aparece
    (enlace a `cloudflare-update`). Enlazarlo desde `cloudflare-connect`.
  - `lost-device`, parte de Cloudflare, en este orden: (1) desde otro dispositivo conectado, **Ajustes →
    Dispositivos conectados → Cerrar sesión**; no hace falta cambiar la clave y los demás siguen conectados;
    (2) si ahí pone que hay que actualizar el servidor, actualizarlo primero, y el móvil perdido aparece
    cuando se use, o usar «Cerrar todas las demás»; (3) cambiar la clave solo si no hay otro dispositivo
    conectado, si no se puede actualizar o si alguien puede tener la clave, con los pasos actuales.
    Drive y «Este dispositivo» no cambian.
  - `cloudflare-old`: añadir la línea de los dispositivos conectados.
  - Los enlaces entre artículos van en el mismo orden en los tres idiomas.
- TDD: no
- Criterios de aceptación:
  - [ ] Paridad de claves y de `{variables}` en en, es y eu.
  - [ ] Ningún artículo dice ya que cambiar la clave sea la única forma de echar un dispositivo.
  - [ ] Con app 0.20.1 y servidor 0.20.1 no sale ningún aviso de actualizar.
- Verificación: `npx vitest run test/i18n.test.ts test/help.test.ts test/serverUpdate.test.ts test/workerFeatures.test.ts --root apps/web && npx vitest run test/workerFeatures.test.ts --root packages/shared`

### T4 · Servidor: autenticación, rutas y smoke test · Grupo B (tras T1 y T3) · Estado: HECHA

- Archivos (exclusivos): `apps/api/src/env.ts`, `apps/api/src/lib/auth.ts`, `apps/api/src/lib/crypto.ts`,
  `apps/api/src/lib/pairing.ts`, `apps/api/src/routes/auth.ts`, `apps/api/test/unit.test.ts`,
  `apps/api/test/authRoutes.test.ts`, `scripts/smoke.mjs`
- Leer como contexto: `apps/api/src/lib/sessions.ts`, `apps/api/src/index.ts`, `apps/api/src/lib/http.ts`, `apps/api/test/sqliteD1.ts`
- Qué hacer:
  - `auth.ts`: `authenticate(c)` devuelve `key`, sesión activa (con su `id` y si vino por Bearer, `?t=` o
    cookie), `revoked` o `unauthorized`. Mismo orden que hoy: Bearer, `?t=` solo en `/media/`, cookie. Un
    Bearer que no tenga forma exacta de token se compara con la clave, sin tocar D1.
    Un error de D1 da 503 `sessions_unavailable`, con el detalle en `console.error`.
  - `requireAuth`: 401 `session_revoked` o `unauthorized`; guarda el resultado en `c.set('auth', …)`
    (`Variables` en `AppEnv`). Renovación según «Decisiones»; con cookie, `Set-Cookie` después de `next()`.
    Si falla la renovación, se registra y la petición sigue.
  - `/status`: responde según «Contratos» y renueva la cookie. **No** borrar la cookie de una sesión
    revocada: la app la necesita para confirmar.
  - `pairing.ts`: `claimPairingCode` recibe la `NewSession` y, en un `batch`, inserta la sesión, borra el
    código solo si la sesión existe y la relee. Los intentos fallidos se cuentan como hoy.
    `storePairingCode` recibe el `id` de quien lo pide (null con la clave) y solo guarda si sigue activo;
    si no, 401 `session_revoked`.
  - `/pair`: token `v2` y dispositivo según el `User-Agent`; después `purgeSessions`, sin que su fallo
    impida vincular. Error de D1: 503. Un código válido no se gasta si no se pudo crear la sesión.
  - `/logout`: cierra la sesión propia si la hay y borra la cookie siempre; un fallo de D1 se registra.
  - Rutas `sessions` de «Contratos», validadas con zod y `assertId(id, 'Session')`.
  - Quitar `createSessionToken` y `verifySessionToken` de `crypto.ts` y pasar sus tests a las nuevas.
  - `smoke.mjs`: esperar `v2.`; pasos nuevos: `v1` firmado a mano que entra y sale en la lista, renombrar,
    cerrar uno (401 `session_revoked` en `/api` y en `/media?t=`, y `reason` en `/status`), un `v1` nunca
    visto tras «cerrar las demás», código de vinculación anulado, preflight de PATCH y DELETE, la lista no
    contiene tokens, la CLI con la clave sigue entrando y `logout` invalida ese token con 401 genérico.
- TDD: sí
- Criterios de aceptación:
  - [ ] Sin la tabla `sessions`: 503 con token y normal con la `ACCESS_KEY`.
  - [ ] Dos peticiones en la misma hora escriben en D1 como mucho una vez.
  - [ ] `Set-Cookie` con 400 días sale en `status` y `library` cuando toca, y nunca en `/media/`.
  - [ ] Un código creado o canjeado por una sesión ya cerrada no da acceso.
  - [ ] Nombre vacío, de más de 60 caracteres o solo con caracteres de control: 400.
  - [ ] `npm run test:e2e` pasa.
- Verificación: `npx vitest run --root apps/api && npm run typecheck -w @aske/api && npm run test:e2e`

### T5 · App: reaccionar a una sesión cerrada · Grupo B (tras T2 y T3) · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/stores/setup.ts`, `apps/web/src/stores/sessionClosed.ts`,
  `apps/web/src/App.tsx`, `apps/web/src/views/PairView.tsx`, `apps/web/test/sessionClosed.test.ts`,
  `apps/web/test/setupInit.test.ts`
- Leer como contexto: `apps/web/src/api/client.ts`, `apps/web/src/offline/cloudflareWipe.ts`,
  `apps/web/src/lib/timeout.ts`, `apps/web/src/lib/storage.ts`, `apps/web/test/pairing.test.ts`
- Qué hacer:
  - `sessionClosed.ts` exporta `startSessionWatch(): () => void`, que `App.tsx` llama **antes** de `init()`.
    Escucha `onSessionRevoked` y atiende un aviso cada vez:
    1. Ignorar si la conexión (`baseUrl` y `token`) no es la activa ni la guardada.
    2. Confirmar con `apiFor(conn).status()` y tiempo límite. Si falla o dice `paired: true`, no hacer nada.
       Si no trae `reason`, pasar a `pair` sin borrar (solo si Cloudflare está en uso).
    3. Volver a comprobar que la conexión sigue siendo la misma.
    4. Guardar `session-closed = 'pending'`. Con Cloudflare en uso: `status: 'pair'`, quitar el token muerto
       de la configuración y conservar `baseUrl`. Olvidar `savedCloudflare`.
    5. `wipeCloudflareCopy(...)` y marcar `wiped`. Si falla, registrar el error y dejar `pending`.
    6. Si Cloudflare no estaba en uso: `toast(t('sessionClosed.toast'))` y quitar la marca.
  - Al arrancar con la marca en `pending`, repetir el borrado aunque no haya red.
  - `setup.ts`: con marca y casa Cloudflare, `init()` va directo a `pair` sin red. Si `status()` responde
    `session_revoked` (en `init` y `chooseCloudflare`), llamar a `notifySessionRevoked` y mostrar `pair`.
    Un 5xx en `init` deja `ready`. `use()` con Cloudflare limpia la marca y `closedSession`; con otra casa,
    solo si ya estaba en `wiped`.
  - `PairView`: aviso con `sessionClosed.title` y el texto según `closedSession`; el código
    `sessions_unavailable` muestra `sessions.serverNotReady`.
- TDD: sí (menos el aviso visual)
- Criterios de aceptación:
  - [ ] Sin confirmación no se llama a `wipeCloudflareCopy`: red caída, 503, 401 genérico, `paired: true`.
  - [ ] Un aviso de una conexión anterior, tras vincular de nuevo, no borra nada.
  - [ ] Con la casa en Drive o en el dispositivo se borra la copia de Cloudflare y la app sigue como estaba.
  - [ ] Un borrado interrumpido termina en el siguiente arranque sin red.
  - [ ] No se tocan `aske.uploadCancels.v1`, `downloads-v1` ni `copy-job`.
- Verificación: `npx vitest run test/sessionClosed.test.ts test/setupInit.test.ts test/pairing.test.ts test/pairView.test.ts test/setupOtherDevice.test.ts --root apps/web`

### T6 · App: lista de dispositivos en Ajustes · Grupo B (tras T2 y T3) · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/settings/SessionsPanel.tsx`, `apps/web/src/lib/sessions.ts`,
  `apps/web/src/views/SettingsView.tsx`, `apps/web/test/sessionsLabel.test.ts`
- Leer como contexto: `apps/web/src/components/ServerUpdatePanel.tsx`, `apps/web/src/components/settings/DeviceSection.tsx`,
  `apps/web/src/stores/ui.ts` (`confirmDialog`, `promptDialog`), `apps/web/src/i18n/sessions.ts`
- Qué hacer:
  - `lib/sessions.ts`, funciones puras: `sessionName(session, t)` (nombre puesto; si no, «Android · Pixel 8» o
    `browserOn`; si no hay datos, `unknownDevice`) y `lastUsedText(at, now, language, t)` (menos de 2 h, hoy,
    ayer o fecha; el dato tiene una hora de margen, no fingir más precisión).
  - Panel solo con casa Cloudflare, encima de `ServerUpdatePanel`. El actual primero, con su marca y sin botón
    de cerrar (para eso está «Desconectar de Cloudflare»). Los demás: renombrar y cerrar, con confirmación.
    El actual también se renombra. «Cerrar todas las demás» si hay otros o si puede haber antiguos sin
    aparecer (mostrarlo siempre, con `olderNote`).
  - Estados: cargando, sin conexión con «Reintentar», servidor antiguo (`server_outdated`: texto `outdated`,
    ayuda `cloudflare-update` y `markOutdated('sessions')`) y lista. Tras cada acción, recargar. Botones
    desactivados mientras se espera. Un 404 al cerrar cuenta como ya cerrada.
  - Enlace de ayuda a `cloudflare-sessions`. Clases CSS que ya existen (`panel`, `setting`, `btn small`), a
    390 px sin desbordar con un nombre de 60 caracteres. Etiquetas accesibles con el nombre del dispositivo.
- TDD: no en el panel; tests normales de las dos funciones puras
- Criterios de aceptación:
  - [ ] Los cuatro estados se ven con textos traducidos.
  - [ ] Ninguna acción de cerrar se ejecuta sin confirmar.
  - [ ] Los tests comparan con `t('clave')`, no con texto literal.
- Verificación: `npx vitest run test/sessionsLabel.test.ts --root apps/web && npm run typecheck -w @aske/web`

### T7 · Test de navegador con dos dispositivos y documentación · Grupo C (tras T4, T5 y T6) · Estado: HECHA

- Archivos (exclusivos): `apps/web/test/browser/v21_sessions.py`, `apps/web/test/browser/README.md`,
  `docs/architecture.md`, `docs/api/worker.md`, `docs/v2/architecture.md`, `docs/adr/0003-single-owner-auth.md`,
  `docs/deployment.md`, `docs/PRIVACY.md`, `docs/ESTADO.md`
- Leer como contexto: `apps/web/test/browser/v19_old_worker.py`, `apps/web/test/browser/v20_now_playing.py`,
  `apps/web/src/components/settings/SessionsPanel.tsx`, `apps/web/src/i18n/sessions.ts`
- Qué hacer:
  - `v21_sessions.py`, build normal, contra `wrangler dev` con la clave local; textos leídos por clave;
    `aske:stats-consent-v2` = `"off"`; capturas en `shots/shots21/`. Dos contextos de Chromium, A y B:
    1. B empieza en «Este dispositivo» e importa una canción; después pasa a Cloudflare.
    2. Hay una canción en Cloudflare (subida con la clave) y B la guarda sin conexión.
    3. B usa un token `v1` firmado en el test y puesto como cookie; aparece solo en la lista de A.
    4. A renombra B a «Móvil de Ane»; sigue tras recargar.
    5. En B, un 503 y un 401 genérico simulados no borran la copia.
    6. A cierra B y confirma. B sin red conserva la música; al volver la red ve el aviso, la caché
       `aske-audio-v1` queda sin esa canción y `library:cloudflare` no existe.
    7. En B sigue la canción de «Este dispositivo» (almacén `tracks` y archivo).
    8. B vuelve a vincularse con un código; A pulsa «Cerrar todas las demás» y sigue dentro.
    9. Servidor antiguo (404 «Unknown endpoint» simulado): el panel lo explica y la biblioteca funciona.
  - `architecture.md`: tabla `SESSIONS` en el diagrama de datos y la sección Security (tokens, autorregistro,
    corte, 503, doble confirmación). `api/worker.md`: rutas, errores y tokens `v2`. ADR 0003: apéndice de la
    fase 17. `deployment.md`: cerrar un dispositivo desde Ajustes, la clave como último recurso, y que la
    migración va **antes** del Worker porque sin ella los dispositivos reciben 503. `PRIVACY.md` (es y en):
    tu propio Cloudflare guarda el tipo o nombre de cada dispositivo y cuándo se usó; nadie más lo recibe.
  - `v2/architecture.md`: fila 17 como hecha y sin publicar (irá en v0.21.0), más unas notas breves.
    `ESTADO.md`: fase 17 lista en local, qué falta para publicarla, y quitar la decisión antigua del token
    de 400 días sin revocación. No tocar versiones ni `docs/releases/`.
- TDD: no
- Criterios de aceptación:
  - [ ] El test pasa entero dos veces seguidas contra la misma base local.
  - [ ] `npm run docs:check` pasa y ningún documento dice ya que no se puede cerrar un solo dispositivo.
- Verificación: `npm run db:migrate:local && npm run build`, con `npm run dev:api` en marcha `python3 apps/web/test/browser/v21_sessions.py`, y `npm run docs:check`

## Verificación final (la ejecuta el revisor)

```
npx prettier --write docs/plan/PLAN.md   # el arquitecto no puede ejecutarlo y `check` mira el formato
npm run check
npm run test:e2e
npm run db:migrate:local      # y reiniciar wrangler con el dist recién construido
python3 apps/web/test/browser/v21_sessions.py
```

Además, `v19_old_worker.py` y `v19_old_worker.py --web` siguen pasando (con el build que indica su README);
al acabar, reconstruir el `dist` normal. Revisar a mano que ningún token sale en la lista ni en los registros.

## Riesgos / dudas abiertas

No hay dudas que bloqueen el trabajo. Límites que conviene conocer:

- **No es un borrado remoto inmediato.** El acceso se corta al momento, pero la copia se borra cuando el
  dispositivo abre la app o vuelve a ella con internet. Con la versión antigua de la app pide vincular, pero
  no borra. Si nunca se conecta, conserva lo descargado.
- El navegador puede guardar por su cuenta trozos de audio o portadas ya vistos (caché HTTP). La app no los
  usa sin sesión y no puede borrarlos desde JavaScript.
- Quien tenga la **clave de acceso** puede volver a entrar: en ese caso sí hay que cambiarla. El móvil no la guarda.
- Volver a vincular un dispositivo crea una fila nueva; la anterior se queda hasta cerrarla o caducar.
- Al publicar la v0.21.0, quien no haya actualizado su servidor verá una vez el aviso de actualizar (como en la fase 15).
- El complemento de Android no cambia, pero el nombre automático («Android · Pixel 8») solo se confirma en un móvil real.
