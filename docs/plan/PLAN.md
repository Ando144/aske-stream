# PLAN: Arreglos de la auditoría de seguridad (fase pequeña)

Fecha: 2026-12-20 · Estado: COMPLETADO

## Objetivo

Cerrar los hallazgos pequeños de la auditoría: validar `homepage`/`favicon` de emisoras en la API,
endurecer `isListable` del descargador nativo, subir dependencias de desarrollo vulnerables
(wrangler y transitivas), reducir permisos del workflow de Android, documentar `usesCleartextTraffic`
y añadir un artículo de ayuda «Perdí el móvil». Las sesiones revocables en D1 quedan como fase futura.

## Decisiones de arquitectura

- `homepage`/`favicon` inválidos se **convierten en `''`** en vez de devolver 400 — son datos
  decorativos que llegan de Radio Browser; rechazar rompería «Me gusta» en emisoras con datos raros.
  Igual criterio que `httpUrl()` de `apps/web/src/backup/format.ts`.
- `isListable` y `isAllowedAudioUrl` pasan a una clase Java pura nueva `LinkRules` (solo `java.*`),
  con JUnit en `src/test` — la validación debe vivir en la frontera nativa (lo que llega a yt-dlp);
  un test en la web no protegería el plugin. Mismo patrón que `WidgetDisplay`. Los tests corren en
  `android.yml` (`testReleaseUnitTest`); aquí no hay SDK.
- `DownloadWorker.isAllowedAudioUrl` se queda como envoltorio de una línea que delega en `LinkRules`
  — así no se tocan sus llamadas y el diff Java es mínimo y revisable.
- No se añade `--` a la petición de yt-dlp — `YoutubeDLRequest` ordena opciones y URL por su cuenta y
  no se puede comprobar sin SDK; la lista blanca (nada que empiece por `-`) basta.
- Workflow: `permissions: contents: read` arriba y `contents: write` solo en el job `apk`, más
  `persist-credentials: false` en checkout — el token deja de quedarse en `.git/config` mientras corren
  `npm ci`/Gradle. No se fijan actions por SHA (sin SHAs verificados no se inventan).
- Dependencias: en Linux se permite **solo en esta tarea** `npm install`/`npm audit fix` acotados, con
  revisión del diff del lockfile y comprobación final con `npm ci` limpio.
- Token de 400 días: sin cambios de API/BD; solo artículo de ayuda que explica cambiar la clave.

## Contratos (interfaces compartidas)

Java (paquete `io.github.ando144.askestream`), archivo nuevo `LinkRules.java`:

```java
final class LinkRules {
    private LinkRules() {}
    /** SoundCloud/Bandcamp only: https, exact hosts, no user info, <= 300 chars. */
    static boolean isAllowedAudioUrl(String url);
    /** "ytsearch<N>:<query>", YouTube https links, or isAllowedAudioUrl. Never starts with '-'. */
    static boolean isListable(String url);
}
```

Reglas de `isListable(url)`:

- `null`, vacío, más de 300 caracteres, o que empiece por `-` → `false`.
- Coincide con `^ytsearch\d{0,3}:.+` (regex con `(?s)` no hace falta; sin saltos de línea: rechazar
  si contiene `\n` o `\r`) → `true`.
- `isAllowedAudioUrl(url)` → `true`.
- URI parseable con `java.net.URI`, esquema `https` (ignorar mayúsculas), sin user-info, y host (en
  minúsculas) exactamente uno de: `youtube.com`, `www.youtube.com`, `m.youtube.com`,
  `music.youtube.com`, `youtu.be` → `true`.
- Todo lo demás (`http://…`, `file:…`, `--exec …`, `ytsearch` sin `:`, hosts parecidos como
  `youtube.com.evil.com` o `evilyoutube.com`) → `false`.

API (`apps/api/src/routes/stations.ts`), exportar para el test:

```ts
/** '' or an http(s) URL; anything else becomes ''. */
export const optionalHttpUrl: z.ZodType<string>; // usado en homepage y favicon
export const SaveStation; // ya existe, solo añadir `export`
```

Ayuda: id de artículo nuevo `lost-device`, sección `problems`, en `apps/web/src/help/articles/problems.ts`.

## Tareas

### T1 · Validar homepage y favicon de emisoras · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/api/src/routes/stations.ts`, `apps/api/test/stations.test.ts` (nuevo)
- Leer como contexto: `apps/web/src/backup/format.ts` (función `httpUrl`), `apps/api/test/unit.test.ts` (estilo)
- Qué hacer:
  1. Escribe primero `apps/api/test/stations.test.ts` (Vitest) que importe `optionalHttpUrl` y
     `SaveStation` y compruebe: `''` → `''`; ausente → `''` (default); `'  https://a.com/x.png '` →
     recortado; `'http://a.com'` se acepta; `'javascript:alert(1)'`, `'data:image/png;base64,AA'`,
     `'ftp://a.com'`, `'not a url'` → `''`; texto de más de `LIMITS.urlMax` → `''`. Y que
     `SaveStation.safeParse` de una emisora válida con `favicon: 'javascript:x'` tiene éxito con
     `favicon === ''`.
  2. Sustituye `optionalUrl` por `optionalHttpUrl`: string, trim, y transformación a `''` si no es
     `''` ni una URL que pase `new URL()` con protocolo `http:`/`https:` o supera `LIMITS.urlMax`.
     Usa `.default('')` y que nunca falle con un string (sí puede fallar con no-string). Añade
     `export` a `SaveStation` y a `optionalHttpUrl`. Comentario corto en inglés con el porqué
     (datos decorativos de Radio Browser; no romper «me gusta»).
- TDD: sí
- Criterios de aceptación:
  - [ ] Los casos de arriba pasan en `apps/api/test/stations.test.ts`.
  - [ ] Los tests existentes de `apps/api` siguen en verde.
- Verificación: `npx vitest run test/stations.test.ts --root apps/api` y `npm test -w @aske/api`

### T2 · LinkRules: lista blanca para yt-dlp · Grupo A · Estado: HECHA

- Archivos (exclusivos):
  `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/LinkRules.java` (nuevo),
  `apps/mobile/android/app/src/test/java/io/github/ando144/askestream/LinkRulesTest.java` (nuevo),
  `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/DownloaderPlugin.java`,
  `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/DownloadWorker.java`
- Leer como contexto: `.../src/test/java/io/github/ando144/askestream/WidgetDisplayTest.java` (estilo JUnit 4),
  `apps/web/src/native/downloader.ts` (qué URLs manda la web: `ytsearch20:<q>`, enlaces de YouTube y SoundCloud/Bandcamp)
- Qué hacer:
  1. Escribe primero `LinkRulesTest.java` (JUnit 4, como `WidgetDisplayTest`) con los casos del
     contrato: aceptados `ytsearch20:lofi beats`, `ytsearch:-hola` (la query puede empezar por `-`),
     `https://www.youtube.com/playlist?list=PL123`, `https://youtu.be/abcdefghijk`,
     `https://music.youtube.com/watch?v=abc`, `https://soundcloud.com/a/b`,
     `https://artist.bandcamp.com/album/x`; rechazados `null`, `""`, `--exec rm`, `-o /x`,
     `http://www.youtube.com/watch?v=x`, `https://youtube.com.evil.com/x`, `https://evilyoutube.com/x`,
     `https://user@www.youtube.com/x`, `file:///etc/passwd`, `ytsearch20`, `ytsearch20:a\nb`,
     `https://example.com/x`, y una URL de YouTube de 301 caracteres.
  2. Crea `LinkRules.java` (solo imports `java.*`; ninguno de `android.*`, Capacitor ni youtubedl),
     moviendo el cuerpo actual de `DownloadWorker.isAllowedAudioUrl` y añadiendo `isListable` según
     el contrato. Funciones cortas; Javadoc en inglés.
  3. En `DownloadWorker.java`: `isAllowedAudioUrl` queda como `return LinkRules.isAllowedAudioUrl(url);`
     (mismo Javadoc). No tocar nada más. Si el import de `java.net.URI` queda sin uso, quítalo
     (comprueba con Grep que no se usa en otra parte del archivo).
  4. En `DownloaderPlugin.java`: borra el método privado `isListable` y en `list()` usa
     `LinkRules.isListable(url)`. Nada más.
  - No se puede compilar en este Linux: revisa a mano paréntesis, `;`, imports y que `LinkRules` sea
    `final class` sin modificador `public` (como el resto de clases internas del paquete).
- TDD: sí (JUnit; corre solo en CI)
- Criterios de aceptación:
  - [ ] `LinkRules.java` no importa nada fuera de `java.*`.
  - [ ] `DownloaderPlugin` ya no contiene `isListable` propio; `git diff --stat` de los dos archivos
        existentes es pequeño (< 15 líneas cambiadas).
  - [ ] Todos los casos del paso 1 están en `LinkRulesTest.java`.
- Verificación: revisión manual del diff aquí; en CI, tras `git push`,
  `gh workflow run android.yml --ref main` (paso «Unit tests»). La lanza el orquestador.

### T3 · Permisos del workflow y cleartext documentado · Grupo A · Estado: HECHA

- Archivos (exclusivos): `.github/workflows/android.yml`,
  `apps/mobile/android/app/src/main/AndroidManifest.xml`, `docs/android.md`
- Qué hacer:
  1. `android.yml`: el bloque global pasa a `permissions:\n  contents: read`; en el job `apk` añade
     `permissions:\n      contents: write` con un comentario en inglés: solo el paso «Publish the
     release» lo necesita (GitHub no permite permisos por paso). En `actions/checkout@v7` añade
     `with:\n          persist-credentials: false` (ningún paso hace `git push`; `gh` usa `GH_TOKEN`).
     No cambies versiones ni etiquetas de actions; no añadas SHAs.
  2. `AndroidManifest.xml`: comentario XML justo encima de `<application` (no dentro de la etiqueta)
     que explique en inglés: cleartext es necesario porque muchas emisoras de radio solo emiten por
     `http://`; la app solo carga `http` para esos streams de audio; ver `docs/android.md`.
  3. `docs/android.md`: junto a la fila existente de la tabla (línea ~31) o en una sección corta
     «Seguridad: tráfico http», explica en español el porqué, el riesgo (audio sin cifrar en la red)
     y por qué es aceptable (es audio público de radio; las llamadas a la API y a Google van por https).
     Menciona también el cambio de permisos del workflow en una línea.
- TDD: no
- Criterios de aceptación:
  - [ ] El YAML sigue siendo válido (`python3 -c "import yaml,sys;yaml.safe_load(open('.github/workflows/android.yml'))"`).
  - [ ] El manifest es XML válido (`python3 -c "import xml.dom.minidom as m;m.parse('apps/mobile/android/app/src/main/AndroidManifest.xml')"`).
  - [ ] `npm run format:check` (o `npx prettier --check docs/android.md .github/workflows/android.yml`) sin errores.
- Verificación: los dos comandos python de arriba y Prettier. La ejecución real se ve en el mismo
  `gh workflow run android.yml` de T2.

### T4 · Artículo de ayuda «Perdí el móvil» · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/help/articles/problems.ts`, `apps/web/src/help/articles/cloudflare.ts`
- Leer como contexto: `apps/web/src/help/articles/devices.ts` (tono), `apps/web/test/help.test.ts`,
  `docs/deployment.md` (sección 5: cómo cambiar la clave), `apps/web/src/help/articles.ts` (marcado)
- Qué hacer:
  1. Añade al final de `problemsArticles` el artículo `id: 'lost-device'`, `section: 'problems'`,
     título es «Si pierdes el móvil o te lo roban» / en «If you lose your phone or it is stolen» /
     eu «Telefonoa galdu edo lapurtzen badizute». Cuerpo en es, en, eu (frases cortas, sin jerga,
     nombres exactos de botones en negrita), con bloques según dónde está la música:
     - **Cloudflare**: el móvil perdido sigue pudiendo entrar hasta que cambies la clave. Cambiarla
       desconecta **todos** los dispositivos; después vuelve a conectar los tuyos con la clave nueva
       ([[cloudflare-connect|…]]). Pasos para quien montó el Cloudflare (en el ordenador, dentro de la
       carpeta del proyecto): `npm run gen-key`, luego en `apps/api` `npx wrangler secret put ACCESS_KEY`
       y pegar la clave, y cambiar `ASKE_ACCESS_KEY` en `.env`. Enlace a la guía
       `[guía](https://github.com/Ando144/aske-stream/blob/main/docs/deployment.md)`. Si no lo montaste
       tú, pide a quien lo montó que lo haga.
     - **Google Drive**: entra en tu cuenta de Google desde otro dispositivo, cierra la sesión del móvil
       perdido en «Seguridad → Tus dispositivos» y cambia la contraseña si te preocupa
       (`[cuenta de Google](https://myaccount.google.com/device-activity)`).
     - **Este dispositivo**: la música estaba solo en ese móvil; nadie más puede entrar en tu Aske
       Stream desde otro sitio. Para no perder tus listas la próxima vez, [[backup-file|…]].
       Mismos enlaces `[[…]]` y en el mismo orden en los tres idiomas (lo comprueba el test). Solo
       enlaces web `https://`.
  2. En `cloudflare.ts`, al final del cuerpo de `cloudflare-connect` (en los tres idiomas), añade una
     frase: «¿Perdiste un móvil conectado? Mira [[lost-device|qué hacer]].» y equivalentes.
- TDD: no (lo cubre el test existente `help.test.ts`)
- Criterios de aceptación:
  - [ ] `help.test.ts` en verde (ids únicos, enlaces válidos y iguales en los tres idiomas, solo https).
  - [ ] Cuerpo de cada idioma > 80 caracteres; sin texto en otro idioma mezclado.
- Verificación: `npx vitest run test/help.test.ts --root apps/web`

### T5 · Subir wrangler y dependencias vulnerables · Grupo B · Estado: HECHA

- Archivos (exclusivos): `package-lock.json`, `apps/api/package.json`, `apps/hub/package.json`
  (y otros `package.json` solo si `npm audit` lo exige; ningún archivo de `src/`)
- Leer como contexto: `CLAUDE.md` (sección Comandos)
- Por qué en el grupo B: reinstala `node_modules`; en paralelo rompería los tests de otras tareas.
- Qué hacer (en Linux; la prohibición de `npm install` de CLAUDE.md es por Windows y se levanta
  solo para esta tarea):
  1. `npm audit --json > /tmp/claude-1000/s/899449061677/scratchpad/audit-before.json` y
     `npm audit` para ver qué paquete trae cada vulnerabilidad (`npm ls cross-spawn tar ws miniflare`).
  2. `npm view wrangler version` → versión `X`. Sube el rango en `apps/api` y `apps/hub` a la vez:
     `npm install -D wrangler@^X -w @aske/api -w @aske/hub` (mismo rango en ambos).
  3. Si quedan vulnerabilidades: `npm audit fix` **sin** `--force`. Si alguna solo se arregla con un
     salto de versión mayor de otro paquete, no lo hagas: apúntalo para el informe.
  4. Revisa el diff: `git diff --stat`; `git diff package-lock.json | grep '^-' | grep -E 'win32|darwin|linux-'`
     no debe mostrar binarios opcionales de plataforma eliminados; `lockfileVersion` sin cambios;
     ningún `package.json` de fuera de lo previsto modificado.
  5. Comprueba que el lockfile es coherente: `rm -rf node_modules apps/*/node_modules packages/*/node_modules tools/*/node_modules && npm ci`.
  6. `npm audit` (objetivo: 0 críticas y 0 altas), `npm run check`, y `npm run test:e2e`.
  7. Si wrangler 4.x nuevo cambia el comportamiento de `npm run dev` o de los tests, no parchees
     código: informa.
- TDD: no
- Criterios de aceptación:
  - [ ] `npm audit` sin críticas ni altas (o lista exacta de lo que queda y por qué).
  - [ ] `npm ci` limpio funciona y `npm run check` en verde; `npm run test:e2e` en verde.
  - [ ] Diff limitado a lockfile y los `package.json` de api/hub (más los que justifique el audit).
- Verificación: `npm audit && npm run check && npm run test:e2e`

### T6 · Documentar estado y fase futura · Grupo B · Estado: HECHA

- Archivos (exclusivos): `docs/ESTADO.md`, `docs/v2/architecture.md`, `docs/api/worker.md`
- Qué hacer:
  1. `docs/ESTADO.md`: en «Hecho», una línea con los arreglos de la auditoría (T1-T5) marcados como
     sin publicar; en «En curso / siguiente», añadir: `gh workflow run android.yml --ref main` también
     valida `LinkRules`; y como pendiente futuro «Sesiones revocables en D1 (cerrar sesión de un
     dispositivo concreto sin cambiar la clave); hoy el token dura 400 días y solo se invalida
     cambiando `ACCESS_KEY`». En «Decisiones tomadas», una línea: token de 400 días sin revocación
     individual, mitigado con el artículo `lost-device`.
  2. `docs/v2/architecture.md`: en la tabla de fases, fila nueva «Seguridad: sesiones revocables»
     como pendiente (sigue el formato existente de la tabla).
  3. `docs/api/worker.md`: junto a la línea 29 (token de 400 días), una frase: no hay revocación por
     dispositivo; para echar a un dispositivo perdido hay que cambiar la clave (artículo `lost-device`).
- TDD: no
- Criterios de aceptación:
  - [ ] Los tres archivos pasan `npx prettier --check`.
- Verificación: `npx prettier --check docs/ESTADO.md docs/v2/architecture.md docs/api/worker.md`

## Riesgos / dudas abiertas

- El Java de T2 no se compila en local: el primer `android.yml` puede fallar por un error tonto; hay
  que lanzarlo tras el push y antes de cualquier tag (además del Java de widgets que tampoco se ha
  compilado nunca).
- T2 deja de aceptar enlaces `http://` de YouTube en `list()`. La web siempre manda `https://` o
  `ytsearch…`; si alguien pega un `http://youtube…` a mano y la web lo pasa tal cual, fallaría con
  «enlace no permitido». Riesgo bajo; si aparece, normalizar a https en la web.
- T5: si `tar`/`cross-spawn` vienen de un paquete que solo se arregla con versión mayor (p. ej.
  Capacitor CLI), quedará pendiente y se preguntará al usuario.
- Mejora opcional no incluida (pregunta para más adelante): separar el workflow en dos jobs, «build»
  con `contents: read` y «publish» con `contents: write` que descargue el APK como artefacto.
  - Mantener un job con permisos a nivel de job (Recomendada): cambio mínimo, sin riesgo de romper
    releases; el token de escritura sigue visible durante la compilación.
  - Dos jobs: la compilación (código de terceros) nunca ve un token con escritura; más cambios y solo
    se prueba de verdad al publicar un tag.
    Recomendada la primera porque el alcance pedido es «4 arreglos pequeños» y no se puede probar la
    publicación sin sacar una versión.
