# PLAN: Cloudflare viejo — esconder lo que no funciona, un solo aviso y búsqueda por el Hub (fase 15)

Fecha: 2026-12-19 · Estado: COMPLETADO

## Objetivo

Con un Worker de Cloudflare sin actualizar, la app no enseña funciones que ese Worker no puede hacer
(nada de botones que fallan). Hay un solo aviso, claro y para gente no técnica, que dice qué falta y
cómo actualizar, y que enlaza a un artículo de ayuda. Lo que no necesita el Worker («Cargar más» en
la búsqueda de la web) pasa al Hub. Entra en la v0.18.0, que aún no tiene tag.

## Inventario: qué exige un Worker nuevo

Versiones sacadas de `docs/releases/*.md` y de `apps/api/migrations/`. **T1 las confirma con git**
(ver T1). El asistente que monta el Cloudflare de los amigos llegó en la v0.6.0, así que ningún
amigo tiene un Worker más antiguo.

| Función (lo que ve la persona)                                 | Necesita en el Worker                             | Desde                             | ¿Al Hub?                                                                         | Recomendación                                                                                                         |
| -------------------------------------------------------------- | ------------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| «Cargar más» en la búsqueda de YouTube (web con Cloudflare)    | `continuation` en `/api/youtube/search`           | 0.9.5                             | **Sí**: el Hub ya tiene `GET /hub/v1/search` con `continuation` y no guarda nada | Con Worker < 0.9.5, la web busca canciones y vídeos por el Hub. «Listas» sigue por el Worker (el Hub no busca listas) |
| Cancelar una subida sin que se quede la canción                | `DELETE /api/ingest/uploads/:id` (migración 0008) | 0.9.6                             | No: borra en D1/R2                                                               | No se ve nada. Sigue igual: se guarda y se reenvía al actualizar. Sale en la lista del aviso                          |
| «Sacar de la biblioteca principal»                             | campo `hiddenFromLibrary` (migración 0009)        | 0.10.0                            | No: es la biblioteca de la persona (D1)                                          | Esconder la opción del menú de la playlist                                                                            |
| «Bajar otra vez» canciones rotas                               | `PUT /api/ingest/tracks/:id/audio`                | 0.16.0                            | No: sube audio a R2                                                              | Esconder el botón (el cartel de canciones rotas sigue, con «Ahora no»)                                                |
| Guardar de SoundCloud y Bandcamp                               | `source` `soundcloud`/`bandcamp` (migración 0010) | 0.17.0 (`AUDIO_SITES_MIN_SERVER`) | No: guarda audio                                                                 | La tarjeta del enlace no ofrece «Descargar»; dice en una frase que hay que actualizar y lleva a Ajustes (ver dudas)   |
| «Vincular otro dispositivo» y «Escanear un QR de un navegador» | `POST /api/auth/pairing-codes` (migración 0007)   | 0.6.0 (confirmar)                 | No: lo firma el Worker de la persona                                             | Esconder si el Worker es anterior (casi nunca pasa)                                                                   |
| Carpetas, portadas de playlist, ordenar y fijar                | migraciones 0004–0006                             | 0.5.3–0.5.5                       | No                                                                               | **No se esconden**: todos los Worker de amigos son ≥ 0.6.0. Queda el aviso que ya existe si fallan                    |
| Radio, enviar al móvil, biblioteca, playlists, me gusta        | rutas base                                        | ≤ 0.3.0                           | —                                                                                | Nada que hacer                                                                                                        |

Nada de esto cambia el Hub: **no hay migración ni despliegue del Hub** en esta fase.

## Decisiones de arquitectura

- Capacidades por versión en `packages/shared/src/workerFeatures.ts` (tabla de versiones mínimas) — una sola fuente, pura y con tests; la usan el aviso y los sitios que esconden.
- La versión del Worker se guarda en `localStorage` (`server-version`) — al abrir sin internet se esconde lo mismo que la última vez, sin parpadeos.
- Versión desconocida (aún no se ha preguntado nunca) = se enseña todo — mejor un fallo raro que esconder funciones a quien tiene el Worker al día. Si `/api/health` no trae versión, cuenta como `0.0.0` (muy viejo).
- Lo que se detecte al fallar (404 «Unknown endpoint», 400 de `source`) también cuenta como función que falta (`markOutdated(feature)`).
- El cartel de arriba solo sale si **falta algo** (antes salía con cualquier versión menor aunque no hiciera falta, como en la 0.18.0). Se cierra y no vuelve hasta que falte algo nuevo (se guarda la lista de lo que faltaba, no la versión de la app).
- El aviso de verdad vive en **Ajustes → Tu servidor**: lista de lo que no aparece, qué sigue funcionando, cómo actualizar y botón de ayuda `cloudflare-old`. El cartel solo lleva ahí.
- La búsqueda por el Hub se elige con una función pura `pickSearchRoute` — se prueba sin React.
- Sin cambios en `apps/api` ni en `apps/hub`.

## Contratos (interfaces compartidas)

### `packages/shared/src/workerFeatures.ts` (T1; exportado como `@aske/shared/workerFeatures`)

```ts
export type WorkerFeature =
  'searchMore' | 'uploadCancels' | 'hidePlaylists' | 'redownload' | 'audioSites' | 'pairing';
/** Display order in the notice. */
export const WORKER_FEATURES: readonly WorkerFeature[];
/** Minimum Worker version per feature; audioSites reuses AUDIO_SITES_MIN_SERVER. */
export const WORKER_FEATURE_MIN: Readonly<Record<WorkerFeature, string>>;
/** `null` = version unknown → true. */
export function workerHas(version: string | null, feature: WorkerFeature): boolean;
/** `null` → []. Ordered like WORKER_FEATURES. */
export function missingWorkerFeatures(version: string | null): WorkerFeature[];
```

### `apps/web/src/stores/serverUpdate.ts` (T1) — estado nuevo

```ts
interface ServerUpdateState {
  serverVersion: string | null; // persisted pref 'server-version'; null = never known
  missing: WorkerFeature[]; // from version ∪ detected, ordered like WORKER_FEATURES
  detected: WorkerFeature[]; // found at runtime by markOutdated(feature)
  behind: boolean; // version < app version (as today; downloads.ts subscribes to it)
  outdated: boolean; // show the top banner: missing.length > 0 && key !== dismissedKey
  dismissedKey: string | null; // pref 'server-update-dismissed-v2' = missing.join(',') when closed
  check(): Promise<void>;
  markOutdated(feature?: WorkerFeature): void; // no argument keeps today's behaviour (behind = true)
  dismiss(): void;
}
```

`dismissedVersion` desaparece (solo lo usan el store y su test).

### `apps/web/src/stores/workerFeatures.ts` (T1)

```ts
/** True when the home is not Cloudflare or the Worker has the feature. Non-React. */
export function canUseWorkerFeature(feature: WorkerFeature): boolean;
/** Same, as a React hook (subscribes to useServerUpdate and useSetup). */
export function useWorkerFeature(feature: WorkerFeature): boolean;
```

### Textos (T2, archivo nuevo `apps/web/src/i18n/oldWorker.ts`, exporta `oldWorkerEn`, `oldWorkerEs`, `oldWorkerEu`)

| Clave                             | Español (orientativo)                                                                     |
| --------------------------------- | ----------------------------------------------------------------------------------------- |
| `oldWorker.banner`                | Tu servidor necesita una actualización para algunas funciones nuevas.                     |
| `oldWorker.title`                 | Falta actualizar tu servidor                                                              |
| `oldWorker.intro`                 | Hasta que lo actualices, esto no aparece en la app:                                       |
| `oldWorker.feature.searchMore`    | «Cargar más» en la búsqueda del ordenador (ya funciona: ahora busca a través de Aske Hub) |
| `oldWorker.feature.uploadCancels` | Si cancelas una descarga mientras se guarda, la canción puede quedarse en tu música       |
| `oldWorker.feature.hidePlaylists` | Sacar una playlist de la biblioteca principal                                             |
| `oldWorker.feature.redownload`    | Bajar otra vez las canciones que se han roto                                              |
| `oldWorker.feature.audioSites`    | Guardar canciones de SoundCloud y Bandcamp                                                |
| `oldWorker.feature.pairing`       | Conectar otro móvil o un navegador con un QR                                              |
| `oldWorker.keep`                  | Tu música, tus playlists y la radio siguen funcionando igual.                             |
| `oldWorker.howNative`             | Pulsa «Actualizar». Tarda unos minutos y no se borra nada.                                |
| `oldWorker.optional`              | Todo funciona. Hay una versión nueva del servidor, pero no hace falta actualizarla.       |
| `oldWorker.linkNeedsUpdate`       | Para guardar canciones de SoundCloud o Bandcamp hay que actualizar tu servidor.           |
| `oldWorker.linkOpenSettings`      | Ver cómo                                                                                  |

Para la web se reutiliza `serverUpdate.webOnly` («Actualízalo desde la app Android.»).
Artículo de ayuda nuevo: id **`cloudflare-old`**, sección `cloudflare`.

### Búsqueda (T5, `apps/web/src/downloads/searchRoute.ts`)

```ts
export type SearchRoute = 'phone' | 'hub' | 'worker';
export function pickSearchRoute(o: {
  native: boolean;
  via: 'cloudflare' | 'hub' | null;
  kind: SearchKind;
  workerSearchMore: boolean;
  hub: boolean; // hub = hubAvailable()
}): SearchRoute;
// native → phone; via 'hub' → hub; via 'cloudflare' && !workerSearchMore && hub && kind !== 'playlists' → hub; else worker
```

## Tareas

### T1 · Capacidades del Worker (shared + store + hook) · Grupo A · Estado: PENDIENTE

- Archivos (exclusivos): `packages/shared/src/workerFeatures.ts` (nuevo), `packages/shared/package.json` (solo añadir `"./workerFeatures"` a `exports`), `packages/shared/test/workerFeatures.test.ts` (nuevo), `apps/web/src/stores/serverUpdate.ts`, `apps/web/test/serverUpdate.test.ts`, `apps/web/src/stores/workerFeatures.ts` (nuevo), `apps/web/test/workerFeatures.test.ts` (nuevo)
- Leer como contexto: `packages/shared/src/version.ts`, `packages/shared/src/audioLinks.ts`, `apps/web/src/stores/setup.ts`, `apps/web/src/lib/storage.ts`, `apps/web/src/stores/downloads.ts` (líneas 348-357, usa `behind`)
- Qué hacer:
  1. Confirmar las versiones mínimas con git: para cada migración (`0007`, `0008`, `0009`, `0010`) y para la ruta `PUT /tracks/:id/audio` y el `continuation` de `routes/youtube.ts`, `git log --diff-filter=A --format=%h -- <archivo>` (o `git log -S'<texto>' --format=%h -- <archivo>`) y después `git tag --contains <hash> | sort -V | head -1`. Si alguna no coincide con la tabla del inventario, usar la de git y anotarlo en el informe.
  2. Escribir `workerFeatures.ts` según el contrato, usando `compareVersions` de `version.ts`. `audioSites` = `AUDIO_SITES_MIN_SERVER`.
  3. Cambiar `serverUpdate.ts` según el contrato: guardar/leer `server-version` con `savePref`/`loadValue`; `check()` pone `'0.0.0'` si `/api/health` no trae versión; si la casa no es Cloudflare, borra versión, `missing`, `detected` y el pref; sin internet conserva lo que había. `markOutdated(feature)` añade a `detected` y recalcula. `dismiss()` guarda `missing.join(',')`. `missing` se recalcula en un helper puro interno.
  4. `workerFeatures.ts` del web con `canUseWorkerFeature` y `useWorkerFeature`.
  5. Actualizar `serverUpdate.test.ts` (quitar `dismissedVersion`).
- TDD: sí
- Criterios de aceptación:
  - [ ] `workerHas('0.9.4','searchMore')` es false; `'0.9.5'` true; `null` true; texto inválido cuenta como 0.0.0.
  - [ ] `missingWorkerFeatures('0.16.0')` = `['audioSites']`; con la versión de la app, `[]`; ordenado como `WORKER_FEATURES`.
  - [ ] `check()` con versión 0.17.0 y app 0.18.0: `behind` true, `missing` [] y `outdated` false.
  - [ ] Sin versión en `/api/health`: `serverVersion` `'0.0.0'` y faltan todas.
  - [ ] Tras `dismiss()`, `outdated` false; si después falta una función más (`markOutdated('redownload')` o versión menor), vuelve a true.
  - [ ] La versión se guarda y se lee de `localStorage`; un fallo de red no la borra.
  - [ ] `canUseWorkerFeature` devuelve true con casa `device`/`drive` aunque el Worker guardado sea viejo, y true con versión desconocida.
- Verificación: `npx vitest run test/workerFeatures.test.ts test/version.test.ts --root packages/shared` y `npx vitest run test/serverUpdate.test.ts test/workerFeatures.test.ts --root apps/web`

### T2 · Textos y artículo de ayuda · Grupo A · Estado: PENDIENTE

- Archivos (exclusivos): `apps/web/src/i18n/oldWorker.ts` (nuevo), `apps/web/src/i18n/en.ts`, `apps/web/src/i18n/es.ts`, `apps/web/src/i18n/eu.ts` (solo importar y añadir el objeto), `apps/web/src/help/articles/cloudflareSetup.ts`
- Leer como contexto: `apps/web/src/i18n/repair.ts` (formato), `apps/web/src/i18n/cloudflareSetup.ts` (claves `serverUpdate.*`), `apps/web/test/i18n.test.ts`
- Qué hacer:
  1. Crear `oldWorker.ts` con todas las claves de la tabla de Contratos en en, es y eu (el inglés es la fuente; frases cortas, sin jerga: «servidor», no «Worker»).
  2. Registrar los tres objetos en `en.ts`, `es.ts` y `eu.ts` como los demás.
  3. Añadir el artículo `cloudflare-old` («Tu servidor no tiene las novedades» / «Your server is missing the new features» / euskera) en la sección `cloudflare`: qué pasa (algunas funciones no aparecen hasta actualizar), la lista de lo que falta (la misma de las claves), qué sigue funcionando, que «Cargar más» en el ordenador busca por Aske Hub mientras tanto, y enlace `[[cloudflare-update|…]]` para actualizar.
  4. En `cloudflare-update`, cambiar el párrafo del cartel: ahora sale solo si falta algo y, al cerrarlo, no vuelve hasta que falte algo nuevo; enlazar a `[[cloudflare-old|…]]`. En los tres idiomas.
- TDD: no
- Criterios de aceptación:
  - [ ] Todas las claves del contrato existen en los tres idiomas (pasa el test de paridad).
  - [ ] El artículo `cloudflare-old` existe en es/en/eu y sus enlaces son válidos (pasa el test de enlaces).
- Verificación: `npx vitest run test/i18n.test.ts --root apps/web` y el test de artículos (`npx vitest run test/help --root apps/web` o el archivo `*articles*.test.ts` que exista)

### T3 · Aviso único: Ajustes y cartel · Grupo B · Estado: PENDIENTE

- Archivos (exclusivos): `apps/web/src/components/ServerUpdatePanel.tsx`, `apps/web/src/components/ServerUpdateBanner.tsx`
- Leer como contexto: `apps/web/src/stores/serverUpdate.ts` (tras T1), `apps/web/src/i18n/oldWorker.ts` (tras T2), `apps/web/src/components/HelpSheet.tsx`
- Qué hacer:
  1. Panel (Ajustes → Tu servidor): mantener título y versiones. Si `missing` no está vacío: `oldWorker.title`, `oldWorker.intro`, lista con `t('oldWorker.feature.<f>')` por cada función, `oldWorker.keep`, y `oldWorker.howNative` + botón «Actualizar» (Android) o `serverUpdate.webOnly` (web), y `<HelpButton id="cloudflare-old" />`. Si `missing` está vacío y `behind`: `oldWorker.optional` y el botón «Actualizar» sigue en Android. Si no: `serverUpdate.upToDate`.
  2. Cartel: se muestra con `outdated` (ya solo es true si falta algo), texto `oldWorker.banner`; «Abrir Ajustes» y cerrar como ahora.
  3. Solo clases CSS existentes y color ámbar; funciones < 50 líneas (separar la lista en un componente).
- TDD: no
- Criterios de aceptación:
  - [ ] Con Worker 0.16.0 el panel lista solo SoundCloud/Bandcamp y el botón de ayuda abre `cloudflare-old`.
  - [ ] Con Worker 0.17.0 y app 0.18.0 no hay cartel y el panel dice `oldWorker.optional`.
  - [ ] `npm run check` pasa.
- Verificación: `npm run check` (lo visual, en T6)

### T4 · Esconder en playlists, canciones rotas y enlaces de audio · Grupo B · Estado: PENDIENTE

- Archivos (exclusivos): `apps/web/src/components/PlaylistMenu.tsx`, `apps/web/src/components/downloads/RepairBanner.tsx`, `apps/web/src/components/downloads/AudioLinkCard.tsx`
- Leer como contexto: `apps/web/src/stores/workerFeatures.ts` (tras T1), `apps/web/src/i18n/oldWorker.ts` (tras T2), `apps/web/src/downloads/save.ts` (líneas 145-170)
- Qué hacer:
  1. `PlaylistMenu`: no pintar `HideItem` si `!useWorkerFeature('hidePlaylists')`. Excepción: si la playlist ya está oculta (`hiddenFromLibrary`), dejar «Devolver» para que nadie se quede con una playlist atascada (si falla, el aviso que ya existe lo explica).
  2. `RepairBanner`: no pintar el botón «Bajar otra vez» si `!useWorkerFeature('redownload')`; el resto del cartel se queda.
  3. `AudioLinkCard`: si `!useWorkerFeature('audioSites')`, en vez del botón de descargar mostrar `oldWorker.linkNeedsUpdate` y un enlace `oldWorker.linkOpenSettings` a `/settings` (con su portada/dibujo ámbar como ahora). `save.ts` no se toca: su comprobación queda como red de seguridad.
- TDD: no
- Criterios de aceptación:
  - [ ] Con Worker viejo y casa Cloudflare no aparecen «Sacar de la biblioteca principal» ni «Bajar otra vez», y la tarjeta de SoundCloud no tiene botón de descargar.
  - [ ] Con casa `device` o `drive`, todo se ve como antes.
  - [ ] `npm run check` pasa.
- Verificación: `npm run check` (lo visual, en T6)

### T5 · Búsqueda por el Hub y vincular dispositivos · Grupo B · Estado: PENDIENTE

- Archivos (exclusivos): `apps/web/src/downloads/searchRoute.ts` (nuevo), `apps/web/test/searchRoute.test.ts` (nuevo), `apps/web/src/components/downloads/SearchPanel.tsx`, `apps/web/src/components/otherDevice/OtherDeviceSteps.tsx`
- Leer como contexto: `apps/web/src/hub/client.ts` (`searchViaHub`, `hubAvailable`), `apps/web/src/stores/workerFeatures.ts` (tras T1)
- Qué hacer:
  1. `pickSearchRoute` según el contrato, con tests primero.
  2. En `SearchPanel.searchFor`, decidir con `pickSearchRoute` (con `workerSearchMore: canUseWorkerFeature('searchMore')`); la ruta `hub` llama a `searchViaHub(q, kind === 'videos' ? 'videos' : 'songs', …)`. Las acciones de cada resultado (enviar al móvil por el Worker) no cambian: `via` sigue siendo `'cloudflare'`. Las pestañas no cambian.
  3. `OtherDeviceSteps`: esconder `LinkDevicePanel` y `ScanBrowserButton` si `!useWorkerFeature('pairing')`.
- TDD: sí (para `pickSearchRoute`)
- Criterios de aceptación:
  - [ ] Tests: nativo → `phone`; `via 'hub'` → `hub`; Cloudflare viejo + Hub + `songs`/`videos` → `hub`; Cloudflare viejo + `playlists` → `worker`; Cloudflare viejo sin Hub → `worker`; Cloudflare al día → `worker`.
  - [ ] En la web con Worker < 0.9.5, «Cargar más» aparece en canciones y vídeos.
  - [ ] `npm run check` pasa.
- Verificación: `npx vitest run test/searchRoute.test.ts --root apps/web` y `npm run check`

### T6 · Prueba de navegador con Worker viejo y documentación · Grupo C · Estado: PENDIENTE

- Archivos (exclusivos): `apps/web/test/browser/v19_old_worker.py` (nuevo), `apps/web/test/browser/README.md`, `docs/ESTADO.md`, `docs/v2/architecture.md`, `docs/releases/v0.18.0.md`, `docs/PRIVACY.md`, `docs/hub.md`
- Leer como contexto: `apps/web/test/browser/v4_test.py` (vincular Cloudflare con la llave local), `apps/web/test/browser/v18_similar.py` (leer textos por clave), `apps/web/test/browser/v9_095.py` (helpers)
- Qué hacer:
  1. `v19_old_worker.py` (build `fakenative`): fijar `aske:stats-consent-v2` = `"off"`; vincular Cloudflare con `KEY` como `v4_test.py`; simular el Worker viejo con `page.route('**/api/health', …)` que responde `{"ok":true,"version":"0.9.0"}`. Comprobar, leyendo los textos por clave (`oldWorker.*`): sale el cartel una vez; al cerrarlo y recargar no vuelve; Ajustes lista las funciones que faltan y tiene el botón de ayuda que abre `cloudflare-old`; el menú «…» de una playlist no tiene `scope.hide`; pegar un enlace de SoundCloud muestra `oldWorker.linkNeedsUpdate` y ningún botón de descargar. Después responder con la versión de `apps/web/package.json`, recargar y comprobar lo contrario (sin cartel, `scope.hide` visible, `serverUpdate.upToDate`). Capturas en `shots/shots19/`.
  2. Modo `--web` (build normal): con versión 0.9.0, buscar y comprobar que la petición va a `**/hub/v1/search**` (respondida por el test con 2 resultados y un `continuation`) y que aparece «Cargar más»; con la versión actual, que va a `/api/youtube/search`.
  3. README: fila de la tabla y una frase de qué comprueba.
  4. Docs: `ESTADO.md` (fase 15 hecha, sin publicar, va en la v0.18.0; quitar «Cloudflare viejo» de ideas sin empezar); fila 15 en la tabla de fases de `docs/v2/architecture.md`; en `v0.18.0.md`, la línea de «Si usas tu propio Cloudflare» explica que lo que no funciona se esconde y que Ajustes dice qué falta; en `PRIVACY.md` y `docs/hub.md`, que la búsqueda de YouTube por el Hub la usan también quienes tienen un Cloudflare antiguo en el ordenador y que no se guarda nada (solo si Andoni acepta la duda 1).
- TDD: no
- Criterios de aceptación:
  - [ ] `python apps/web/test/browser/v19_old_worker.py` y `--web` terminan sin errores ni `pageerror`.
  - [ ] `npm run check` y `npm run test:e2e` pasan.
  - [ ] Docs actualizados como se indica.
- Verificación: build `npm run build -w @aske/web -- --mode fakenative`, reiniciar wrangler dev, `python apps/web/test/browser/v19_old_worker.py`; luego `npm run build -w @aske/web`, reiniciar, `python apps/web/test/browser/v19_old_worker.py --web`; por último `npm run check` y `npm run test:e2e`

## Publicación

Solo web y APK (dentro de la v0.18.0): `npm run deploy` y el tag. No hay migraciones ni despliegue
del Hub ni cambios en el Worker de los amigos.

## Riesgos / dudas abiertas

1. **¿Buscar por Aske Hub con un Cloudflare antiguo (web)?**
   - **Sí, y explicarlo en la política de privacidad (Recomendada):** recupera «Cargar más» sin tocar el Worker; el Hub no guarda nada, pero el texto de búsqueda pasa por el servidor común en lugar del propio.
   - **No:** todo queda en el Worker de la persona; con Worker < 0.9.5 no hay «Cargar más» (como ahora).
   - Recomendada porque el Hub ya hace lo mismo para quien no tiene Cloudflare y solo afecta a Worker anteriores a la 0.9.5.
2. **¿Dónde va el aviso?**
   - **Cartel arriba una vez por cada novedad que falte + detalle en Ajustes (Recomendada):** quien casi nunca entra en Ajustes se entera; se cierra y no vuelve hasta que falte algo nuevo.
   - **Solo en Ajustes, sin cartel:** más tranquilo, pero muchos no se enterarán nunca.
   - Recomendada porque es un solo aviso que lleva siempre al mismo sitio y deja de salir en cada versión que no lo necesita.
3. **Enlace de SoundCloud/Bandcamp con Worker viejo (no se puede esconder lo que se pega o se comparte):**
   - **Tarjeta sin «Descargar» y una frase que lleva a Ajustes (Recomendada):** claro y sin botón que falle.
   - **Guardarla solo en este móvil** (como los audios de más de 95 MB): funciona ya, pero no sale en la web ni en otros aparatos y se pierde al desinstalar.
   - **No mostrar nada:** cumple «oculto», pero parece que la app no hace caso.
   - Recomendada porque es lo único que responde a algo que la persona ha hecho a propósito.
4. **Carpetas, portadas, ordenar y fijar (Worker < 0.6.0):**
   - **No esconderlas (Recomendada):** todos los Worker de amigos salen del asistente, que llegó en la 0.6.0.
   - **Esconderlas también:** más trabajo en arrastrar y en tres menús para casos que no existen.
   - Recomendada por no añadir código para algo que nadie tiene.

- Riesgo: si un Worker se actualizó pero falló su migración, la versión dice «al día» y la función falla; se cubre con `markOutdated(feature)` al detectar el fallo.
- Riesgo: las versiones mínimas salen de las notas de versión; T1 las confirma con git antes de escribirlas.
