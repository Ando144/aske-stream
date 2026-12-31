# Aske Stream

App de música tipo Spotify, de código abierto (MIT), de Andoni Ortiz de Zarate Urruela (GitHub `Ando144`).
Es para amigos sin perfil técnico. Cada uno elige dónde se guarda su música: **este dispositivo**,
**su Google Drive** o **su propio Cloudflare** (Worker + D1 + R2, plan gratuito).
Incluye app web/PWA y app Android (APK por GitHub Releases), descarga de YouTube en el móvil,
radio en directo, podcasts y caché sin conexión que se renueva sola.

## Stack

- Monorepo npm workspaces, Node ≥ 24, TypeScript estricto, Prettier.
- `apps/web`: React 19 + Vite 8 + zustand + wouter + idb. Vitest.
- `apps/api`: Cloudflare Worker con Hono + zod, D1 (SQL) y R2 (audio). Vitest.
- `apps/mobile`: Capacitor 9 (Android 8 o posterior). Plugins Java propios en
  `android/app/src/main/java/io/github/ando144/askestream/`:
  - `AskeNative`: actualizaciones, almacenamiento y batería.
  - `Downloader`: yt-dlp vía youtubedl-android, servicio en primer plano.
  - `GoogleDrive`: Play services Identity, permiso `drive.file`.
  - `StudyLock`: modo estudio (fijar pantalla y campanilla con alarma exacta). Los `.ogg` están en
    `.gitignore` salvo `apps/web/src/study/sounds/`.
  - `StudyGuard`: modo estudio con apps permitidas (vigilante y sus dos permisos). Reglas puras en `GuardRules`.
  - `AskeNotices`: avisos de versión nueva y de Recap, con un trabajo diario (`NoticeJobService`). Reglas puras en
    `NoticeRules`, que repiten las de `native/releases.ts` y `stats/ready.ts`: si cambia una, cambia la otra.
  - `AskeIcy`: qué canción suena en la radio (`IcyReader`, `IcyParser`).
  - `ShareTarget`: recibe «Compartir → Aske Stream» (`ACTION_SEND` de texto).
  - Widgets (`Widget*`, `*WidgetProvider`, plugin `WidgetPlugin`): tres widgets que leen `AutoHub`. La lógica
    pura vive en `WidgetDisplay` (sin `android.*`) con JUnit en `src/test`.
  - Tests de Java: en CI (`android.yml`) y en el Linux de Andoni, desde `apps/mobile/android`:
    `ANDROID_HOME=~/Android/Sdk ./gradlew :app:testReleaseUnitTest`.
- `apps/hub`: Worker aparte (Hono, D1 y Durable Object) para playlists compartidas, Jams, estadísticas
  anónimas (`/hub/v1/telemetry`) y el panel `/admin` (secreto `ADMIN_KEY`; copia local en
  `.secrets/admin-key`). Nunca guarda música. API en `/hub/v1/*`; se despliega con
  `npm run deploy:hub`; ver `docs/hub.md`.
- `packages/shared`: tipos, límites (`LIMITS`) y parser de YouTube InnerTube.
- `tools/ingest`: CLI para subir música a Cloudflare.

## Comandos (en Windows usar PowerShell)

- Instalar: `npm ci`. **Nunca `npm install`**: en Windows reescribe `package-lock.json`.
- Desarrollo: `npm run dev` (Worker en :8787 y Vite en :5173; crea `apps/api/.dev.vars`).
  La primera vez, `npm run db:migrate:local`.
- Comprobar todo antes de entregar: `npm run check` (formato, tipos, tests, build).
  Después `npm run test:e2e`, el smoke test contra wrangler dev con un dist recién construido;
  reinicia wrangler tras cada build.
- Tests sueltos: `npx vitest run <archivo> --root apps/web`. Nunca `vitest -w` ni modo watch: deja procesos colgados.
- Tests de navegador: ver `apps/web/test/browser/README.md`. Build como si fuera Android: `npm run build -w @aske/web -- --mode fakenative`
  (con `npx vite build … -w` Vite entiende `-w` como watch y se queda colgado); después reconstruye el dist normal.
  Cambia `src/native/*` por `apps/web/test/fake-native/*`.
  Si Python no tiene Playwright, instálalo en un venv temporal y usa `CHROME_PATH` (Chrome instalado).
  Todo test de navegador debe fijar `aske:stats-consent-v2` = `"off"` en localStorage; si no, lo bloquea el aviso de estadísticas.
- APK: `npm run android:apk` (necesita ANDROID_HOME y `.secrets/keystore.properties`).
  En Windows necesita JDK 21 (p. ej. `JAVA_HOME` = `C:\Program Files\Android\Android Studio\jbr`, no el Java 8 global) y `ANDROID_HOME` = `%LOCALAPPDATA%\Android\Sdk`. La primera vez tarda ~5 min; después ~1,5 min.
- Publicar web: `npm run deploy`. El Linux de Andoni no tiene IPv6 y `workers.dev` solo resuelve por IPv6: `curl` a veces falla (depende de la IP que dé el DNS; prueba `--resolve host:443:IP`); comprueba el despliegue con `npx wrangler deployments list` (en `apps/api`) y que Andoni abra la web. Migraciones en producción: `npm run db:migrate:remote`.
  Si cambió el hub, antes que la web: `npm run hub:migrate:remote` y `npm run deploy:hub`.
  La versión se cambia con `node`, no con `sed`.
- Release Android: subir la versión en los 7 `package.json` y en `package-lock.json`, añadir
  `docs/releases/vX.Y.Z.md`, hacer `git push` y después el tag `vX.Y.Z`. CI construye y publica los APK.
  Antes de tagear comprueba con `git ls-remote --tags origin` que el tag no existe: un tag publicado no se mueve, lo nuevo va en la versión siguiente.
  No llames `vX.Y.Z` a una rama: choca con el tag y git rechaza el push.
  Si cambió código Java, antes del tag `gh workflow run android.yml --ref main`: compila y firma el APK sin publicar
  (el Linux de Andoni tiene SDK de Android, pero no keystore: el APK firmado solo sale del CI). El workflow compila el `main` del remoto: haz `git push` antes.
  En Linux git no tiene credenciales para el remoto HTTPS; se usa la sesión de `gh` solo para ese comando:
  `git -c credential.helper= -c credential.helper='!gh auth git-credential' push …`.
  Si el push cambia `.github/workflows/*`, `gh` necesita el permiso `workflow`: `! gh auth refresh -h github.com -s workflow` (interactivo).
  Capacitor se sube completo (core, android, plugins y CLI, también en `apps/web`) junto con Node, Gradle y AGP.
  `targetSdk` se queda en 36 y R8 apagado hasta probarlos en un móvil: 37 limita el audio en segundo plano.

## Estructura

```
apps/web/src/
  storage/        homes (device, cloudflare, drive/), copy/ (plan, run, endpoints) + types.ts (LibraryHome, LocalTrack.locations)
  stores/         estado zustand: library, player, offline, downloads, setup, send, copy, tips…
  views/ components/  pantallas y piezas de UI
  native/         puentes a plugins nativos (sustituidos en modo fakenative)
  offline/        IndexedDB (db.ts), Cache Storage de audio, planner de rotación
  help/articles.ts + help/articles/*.ts  centro de ayuda (eu/es/en), un archivo por sección   i18n/{es,en,eu}.ts  textos
  config.ts       repo, autor, GOOGLE_WEB_CLIENT_ID (público)
apps/api/src/     routes/ + lib/ ; migrations/000N_*.sql
docs/             architecture.md, android.md, google-drive.md, PRIVACY.md (política que enlaza Google Cloud), v2/architecture.md (fases), releases/
```

## Convenciones de código

- Prettier: 100 columnas, comillas simples, `trailingComma: all`. Comentarios y código en inglés.
- Toda la UI va traducida: cada clave existe en es, en y eu (hay un test de paridad). Los singulares van en `clave.one`.
- Toda funcionalidad visible necesita:
  - texto claro para gente no técnica, que diga qué pasa, qué hacer y sin jerga;
  - consejo de pantalla o artículo de ayuda si hace falta;
  - errores traducidos a lenguaje sencillo.
    Los enlaces entre artículos se validan en un test.
- Los tests no dependen del idioma: el CI corre en inglés y tu máquina en español; compara con `t('clave')`, no con texto literal.
- Lógica pura con tests unitarios, por ejemplo `storage/drive/doc.ts`, `offline/planner.ts` o `shared/youtube.ts`.
- Cambios optimistas en `stores/library.ts`, que revierte si falla.
- Una sola paleta de color: ámbar. No añadir temas.
- Ningún nombre de canción o playlist sin imagen al lado: portada, miniatura de YouTube o dibujo
  ámbar (`components/art/`).
- La pantalla de arranque vive solo en `apps/web/index.html` (HTML y CSS en línea, sin textos);
  la controla `lib/bootSplash.ts`. En Android la pantalla nativa es solo fondo oscuro.
  Se graba y comprueba con `test/browser/v11_097.py`.

## Reglas acordadas (obligatorias)

- **Commits:** autor `Andoni Ortiz de Zarate Urruela <Ando144@users.noreply.github.com>`.
  El git del Linux de Andoni tiene otro nombre y correo: usa `git -c user.name=… -c user.email=… commit`.
  **Sin** `Co-Authored-By` ni ninguna línea que mencione a Claude, en ningún proyecto de Andoni.
- **Nunca subir al repo:**
  - `.secrets/` (keystore y contraseñas), `.env`, `.dev.vars` ni la `ACCESS_KEY`;
  - el email personal de Andoni.
- Las estadísticas de uso (fase 8) solo con consentimiento explícito (RGPD) y desactivadas por defecto.
- No hay límite de canciones, salvo:
  - playlists de hasta 1000 canciones;
  - Cloudflare con tope de 10 GB (`STORAGE_LIMIT_GB`), y al 95 % la API responde 507 `storage_full`.
- El audio de YouTube se guarda en Opus tal cual, sin recodificar.
- Antes de implementar algo grande, hacer a Andoni muchas preguntas de aclaración, cada una con
  la opción recomendada marcada y una explicación breve de las opciones.
- Mantener al día `docs/ESTADO.md` y la tabla de fases de `docs/v2/architecture.md`.
