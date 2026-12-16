# PLAN: Salir del bucle de carga al crear o borrar la llave de Cloudflare

Fecha: 2026-12-16 · Estado: COMPLETADO

Pendiente del plan anterior (v0.12.0): T22 a medias. El APK está publicado; faltan `hub:migrate:remote`, `deploy:hub` y `deploy`, y los hace Andoni.

## Objetivo

Al actualizar el servidor, Andoni pulsó «Abrir la página de la llave», inició sesión en Cloudflare y el navegador se quedó recargando hasta mostrar «Rate limit exceeded». Hay que conseguir que nadie se quede atascado ahí. Para eso: primero se entra en Cloudflare desde una página que no sea `/profile`, después se abre la página de la llave, y siempre hay una salida «¿Se queda cargando?» que explica qué hacer y cómo crear la llave a mano.

## Diagnóstico (hipótesis, no reproducido)

- `TokenStep.tsx:29` abre `TOKEN_CREATE_URL` (`/profile/api-tokens?permissionGroupKeys=…`) con `<a target="_blank">`. En Android se abre en el navegador del sistema, que no siempre tiene la sesión de Cloudflare iniciada.
- Nuestra app no recarga nada. **Hipótesis**: sin sesión, Cloudflare manda `/profile` a `/login`, y tras iniciar sesión `/login` devuelve a `/profile`, y así en bucle hasta que salta su límite de peticiones. No se ha comprobado y no se puede arreglar del lado de Cloudflare. Por eso el arreglo **rodea** el problema: entrar antes desde otra página y tener siempre una salida. No se asegura que el bucle desaparezca.
- `DoneStep.tsx:13` abre `/profile/api-tokens` sin parámetros, así que puede pasarle lo mismo.
- El montaje inicial y la actualización usan el mismo `TokenStep`. En el montaje inicial, `AccountStep` (`/sign-up`) y `R2Step` (`/?to=/:account/r2/overview`) también abren Cloudflare antes. Normalmente el usuario ya ha iniciado sesión al llegar a la llave, aunque puede que en otro navegador.

## Decisiones de arquitectura

- **Paso 1 «Entra en Cloudflare»** con `CF_LOGIN_URL = 'https://dash.cloudflare.com/login'`: no lleva `/profile` ni parámetros de vuelta, así que no puede rebotar a `/profile`. Que `/login` redirija al panel si ya hay sesión es una suposición (ver dudas).
- **Paso 2 «Crea la llave»**: el mismo `TOKEN_CREATE_URL` de hoy, con los permisos ya marcados.
- En el montaje inicial, el paso 1 añade «Si acabas de crear la cuenta, seguramente ya has entrado: pasa al paso 2». Por eso `TokenStep` recibe `mode`.
- **Componente compartido `StuckHelp`** (desplegable con `<details>`), con estos bloques:
  - qué hacer si se queda cargando;
  - copiar el enlace para abrirlo en otro navegador o en un ordenador;
  - instrucciones a mano: crear la llave, o borrarla en el caso de `DoneStep`.

  Se usa en `TokenStep`, `DoneStep` y `R2Step`. `R2Step` también pasa por la redirección de Cloudflare y solo lleva la parte genérica.

- **Permisos a mano**: se crea una constante con los nombres tal como salen en Cloudflare (en inglés, sin traducir). Sale de `TOKEN_PERMISSIONS`, que se exporta, y un test comprueba que ambas tienen la misma longitud.
- **Copiar**: se usa `navigator.clipboard.writeText`, igual que en `LinkDevicePanel.tsx`. Si falla, se muestra el enlace como texto seleccionable y un mensaje traducido. Sin dependencias nuevas.
- **Artículo de ayuda nuevo `cloudflare-stuck`**. Lo enlazan el botón de ayuda de `StuckHelp` y los artículos `cloudflare-setup`, `cloudflare-token` y `cloudflare-update`.
- Fuera de este plan: subir la versión, la release y el deploy. `AccountStep` (`/sign-up`) no cambia.

## Contratos (interfaces compartidas)

### `apps/web/src/cloudflare/types.ts` (T1)

```ts
export const TOKEN_PERMISSIONS = [ /* the same 4 as today, now exported */ ];
export const CF_LOGIN_URL = 'https://dash.cloudflare.com/login';
export const CF_TOKENS_URL = 'https://dash.cloudflare.com/profile/api-tokens';
export const TOKEN_CREATE_URL = /* unchanged */;
/** Labels as Cloudflare shows them in "Create Custom Token", same order as TOKEN_PERMISSIONS. */
export const TOKEN_MANUAL_PERMISSIONS = [
  'Account · Workers Scripts · Edit',
  'Account · D1 · Edit',
  'Account · Workers R2 Storage · Edit',
  'Account · Account Settings · Read',
] as const;
```

### `apps/web/src/components/cloudflareSetup/StuckHelp.tsx` (T1)

```ts
export function StuckHelp(props: {
  link: string; // what "Copy the link" copies
  manual: 'create' | 'delete' | null; // which hand-made instructions to show
}): JSX.Element;
```

- Es un `<details className="cfsetup-stuck">` y su `<summary>` es `cfsetup.stuck.summary`.
- Dentro van, en orden:
  1. `why`;
  2. una lista `do1..do4`;
  3. el botón `copy`, con su estado `copied`/`copyFailed`. Si falla, se muestra el enlace en un `<code>` seleccionable;
  4. si `manual` = `create`: el título `manualTitle`, los pasos `manual1..manual4` (después de `manual3`, la lista de `TOKEN_MANUAL_PERMISSIONS`) y `manual5`;
  5. si `manual` = `delete`: `deleteManual`;
  6. `HelpButton id="cloudflare-stuck"` con la etiqueta `cfsetup.stuck.help`.
- Funciones de menos de 50 líneas. Las listas pueden ir en subcomponentes dentro del mismo archivo.

### Claves i18n nuevas en `apps/web/src/i18n/cloudflareSetup.ts` (T1)

Van en en/es/eu. El texto de referencia está en español; se traduce con el mismo tono. Las palabras entre «» que son botones de Cloudflare se dejan en inglés, como ya hacen los textos en euskera de hoy.

| Clave                          | Texto (es)                                                                                                            |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `cfsetup.token.loginStep`      | 1. Entra en Cloudflare                                                                                                |
| `cfsetup.token.loginText`      | Abre Cloudflare e inicia sesión con tu cuenta. Cuando veas tu panel de Cloudflare, vuelve aquí.                       |
| `cfsetup.token.loginTextSetup` | Si acabas de crear la cuenta, seguramente ya has entrado: puedes pasar al paso 2.                                     |
| `cfsetup.token.loginOpen`      | Entrar en Cloudflare                                                                                                  |
| `cfsetup.token.createStep`     | 2. Crea la llave                                                                                                      |
| `cfsetup.done.loginStep`       | 1. Entra en Cloudflare (si no lo estás ya)                                                                            |
| `cfsetup.done.deleteStep`      | 2. Borra la llave temporal                                                                                            |
| `cfsetup.stuck.summary`        | ¿Se queda cargando o sale «Rate limit exceeded»?                                                                      |
| `cfsetup.stuck.why`            | A veces la página de Cloudflare se recarga una y otra vez. No has hecho nada mal y tu cuenta está bien.               |
| `cfsetup.stuck.do1`            | Cierra esa pestaña del navegador para que deje de recargarse.                                                         |
| `cfsetup.stuck.do2`            | Si salió «Rate limit exceeded», espera unos 15 minutos sin abrir Cloudflare: es un bloqueo que se quita solo.         |
| `cfsetup.stuck.do3`            | Después pulsa «Entrar en Cloudflare», inicia sesión y, cuando veas tu panel, vuelve aquí y sigue con el paso 2.       |
| `cfsetup.stuck.do4`            | Si vuelve a pasar, copia el enlace y ábrelo en otro navegador o en un ordenador donde ya hayas entrado en Cloudflare. |
| `cfsetup.stuck.copy`           | Copiar el enlace                                                                                                      |
| `cfsetup.stuck.copied`         | Enlace copiado                                                                                                        |
| `cfsetup.stuck.copyFailed`     | No se ha podido copiar. Mantén pulsado el enlace de abajo para copiarlo.                                              |
| `cfsetup.stuck.manualTitle`    | O crea la llave a mano                                                                                                |
| `cfsetup.stuck.manual1`        | En Cloudflare, abre tu perfil (el icono de persona, arriba a la derecha) y entra en «API Tokens».                     |
| `cfsetup.stuck.manual2`        | Pulsa «Create Token» y, abajo del todo, en «Create Custom Token», pulsa «Get started».                                |
| `cfsetup.stuck.manual3`        | Ponle de nombre «Aske Stream». En «Permissions», añade estas cuatro líneas (con «+ Add more»):                        |
| `cfsetup.stuck.manual4`        | En «Account Resources» elige «Include» y «All accounts». Pulsa «Continue to summary», luego «Create Token» y «Copy».  |
| `cfsetup.stuck.manual5`        | Vuelve aquí y pega la llave.                                                                                          |
| `cfsetup.stuck.deleteManual`   | Para borrarla a mano: en tu perfil de Cloudflare, entra en «API Tokens», busca «Aske Stream» y pulsa «Delete».        |
| `cfsetup.stuck.help`           | Más ayuda si se queda cargando                                                                                        |

### Pantallas (T3)

- `TokenStep({ mode, onSubmit, onBack })`, con `mode: SetupMode`. Se muestra en este orden:
  1. `what`;
  2. `h2` `loginStep`, `loginText`, y en `mode === 'setup'` también `loginTextSetup`; botón secundario `ExternalButton(CF_LOGIN_URL, loginOpen)`;
  3. `h2` `createStep`, botón principal `ExternalButton(TOKEN_CREATE_URL, token.open)` y la lista `step1..3`;
  4. `<StuckHelp link={TOKEN_CREATE_URL} manual="create" />`;
  5. el formulario de pegar la llave, igual que hoy.
- `DoneStep`: debajo del texto, `done.loginStep` con un botón a `CF_LOGIN_URL`, y `done.deleteStep` con el botón actual a `CF_TOKENS_URL`. Después `<StuckHelp link={CF_TOKENS_URL} manual="delete" />` y «Terminar».
- `R2Step`: debajo del botón de abrir, `<StuckHelp link={R2_URL} manual={null} />`.
- `ExternalButton` gana la prop opcional `variant?: 'primary' | 'secondary'` (por defecto `primary`), porque en cada pantalla solo debe destacar un botón.

## Tareas

Comandos siempre con `timeout`, nunca en modo watch. Ninguna tarea hace commits, push ni deploy.

### T1 · Constantes, textos y componente `StuckHelp` · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/cloudflare/types.ts`, `apps/web/test/cloudflare/api.test.ts`, `apps/web/src/i18n/cloudflareSetup.ts`, `apps/web/src/components/cloudflareSetup/StuckHelp.tsx`, `apps/web/src/components/cloudflareSetup/StepFrame.tsx`, y el CSS donde viven hoy los estilos `.cfsetup` (búscalo con `grep -rl "\.cfsetup" apps/web/src`).
- Leer como contexto: `apps/web/src/components/LinkDevicePanel.tsx` (patrón de copiar y toast), `apps/web/src/components/HelpSheet.tsx` (`HelpButton`) y la sección Contratos.
- Qué hacer:
  - En `types.ts`, exportar `TOKEN_PERMISSIONS` y añadir `CF_LOGIN_URL`, `CF_TOKENS_URL` y `TOKEN_MANUAL_PERMISSIONS`, como en Contratos. `TOKEN_CREATE_URL` no cambia.
  - Añadir todas las claves de la tabla en en, es y eu.
  - Crear `StuckHelp.tsx` según Contratos.
  - Añadir `variant` a `ExternalButton` en `StepFrame.tsx`. Con `secondary` usa la clase `btn` sin `primary`.
  - Estilos mínimos para `.cfsetup-stuck` (separación y `summary` con aspecto de enlace), en la paleta ámbar existente.
- TDD: sí (constantes)
- Criterios de aceptación:
  - [ ] Test: `CF_LOGIN_URL` empieza por `https://dash.cloudflare.com/` y no contiene `/profile` ni `redirect`.
  - [ ] Test: `TOKEN_MANUAL_PERMISSIONS.length === TOKEN_PERMISSIONS.length`.
  - [ ] Los tests existentes de `TOKEN_CREATE_URL` siguen en verde.
  - [ ] Paridad i18n y `typecheck` de web en verde.
- Verificación: `timeout 300 npx vitest run test/cloudflare/api.test.ts test/i18n.test.ts --root apps/web && timeout 300 npm run typecheck -w @aske/web`

### T2 · Artículo de ayuda «Se queda cargando» · Grupo A · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/help/articles/cloudflareSetup.ts`, `docs/ESTADO.md`
- Leer como contexto: la sección Contratos (textos de los botones, que deben coincidir) y `apps/web/src/help/articles/types.ts`.
- Qué hacer:
  - Añadir el artículo `id: 'cloudflare-stuck'` (sección `cloudflare`) en es, en y eu, con el título «Cloudflare se queda cargando o dice "Rate limit exceeded"». Contenido:
    - Qué pasa, en lenguaje sencillo: la página de Cloudflare se recarga sola, no es culpa tuya y tu cuenta y tu música están bien.
    - Qué hacer: cerrar la pestaña; si sale «Rate limit exceeded», esperar unos 15 minutos; pulsar **Entrar en Cloudflare**, iniciar sesión, volver y pulsar **Abrir la página de la llave**.
    - Si sigue pasando: **Copiar el enlace** y abrirlo en otro navegador o en un ordenador.
    - Crear la llave a mano, con los mismos pasos que `manual1..5` y los cuatro permisos de `TOKEN_MANUAL_PERMISSIONS` escritos literalmente.
    - Borrarla a mano.
  - Actualizar el paso 4 de `cloudflare-setup` y el paso 2 de `cloudflare-update` con el nuevo flujo de dos pasos («Entrar en Cloudflare» y luego «Abrir la página de la llave»). En los tres artículos (`cloudflare-setup`, `cloudflare-token`, `cloudflare-update`) poner un enlace `[[cloudflare-stuck|…]]`.
  - En `docs/ESTADO.md`, una línea: «Arreglo del bucle de carga de la llave de Cloudflare: en local, sin publicar».
- TDD: no
- Criterios de aceptación:
  - [ ] Los tests de ayuda (enlaces internos e idiomas) en verde.
  - [ ] Los nombres de los botones citados coinciden con los textos de Contratos en cada idioma.
  - [ ] Sin jerga. Se puede decir «token», pero explicado como «llave».
- Verificación: `timeout 300 npx vitest run test/help.test.ts --root apps/web`

### T3 · Pantallas: dos pasos y salida en llave, borrar llave y R2 · Grupo B · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/components/cloudflareSetup/TokenStep.tsx`, `apps/web/src/components/cloudflareSetup/DoneStep.tsx`, `apps/web/src/components/cloudflareSetup/R2Step.tsx`, `apps/web/src/views/CloudflareSetupView.tsx`
- Leer como contexto: `apps/web/src/components/cloudflareSetup/StuckHelp.tsx`, `StepFrame.tsx`, `apps/web/src/cloudflare/types.ts` y la sección Contratos «Pantallas».
- Qué hacer:
  - Seguir Contratos «Pantallas». En `CloudflareSetupView`, pasar `mode` a `TokenStep`.
  - Quitar la constante local `TOKENS_URL` de `DoneStep` y usar `CF_TOKENS_URL`.
  - Botones: en `TokenStep` el principal es «Abrir la página de la llave» y «Entrar en Cloudflare» es secundario. En `DoneStep`, «Borrar la llave temporal» sigue siendo como hoy y «Entrar en Cloudflare» es secundario.
  - No cambiar la lógica del formulario ni del store.
- TDD: no
- Criterios de aceptación:
  - [ ] En actualización y en montaje inicial, `TokenStep` muestra los pasos 1 y 2, la salida «¿Se queda cargando…?» y el formulario. `loginTextSetup` sale solo en el montaje inicial.
  - [ ] `DoneStep` y `R2Step` muestran la salida.
  - [ ] Archivos de menos de 800 líneas y funciones de menos de 50.
  - [ ] `npm run check` en verde: formato, tipos, tests y build.
- Verificación: `timeout 1800 npm run check`

## Riesgos / dudas abiertas

1. **La causa no está confirmada.** El arreglo rodea el bucle; no lo elimina. Si vuelve a pasar con el paso 1, quedan la salida «¿Se queda cargando?», el enlace copiado y la llave a mano. Si Andoni puede, conviene probarlo en el móvil tras el arreglo, aunque no es obligatorio.
2. **Página del paso 1.** Opciones:
   - **`https://dash.cloudflare.com/login` (Recomendada):** sin `/profile` ni parámetros de vuelta. Inconveniente: no está comprobado que, con la sesión ya iniciada, lleve al panel sin más.
   - `https://dash.cloudflare.com/`: la raíz del panel. Inconveniente: sin sesión puede mandar a login con una vuelta a la raíz; es menos explícito.

   La recomiendo porque es la página que menos depende de redirecciones hacia `/profile`. Cambiarla es tocar una sola constante.

3. **Duración del «Rate limit exceeded».** No se conoce con certeza; el texto dice «unos 15 minutos» como orientación.
4. **Nombres de la pantalla de Cloudflare** («Create Custom Token», «Account Resources», nombres de permisos): son los de hoy en inglés. Si Cloudflare los cambia o el usuario tiene el panel en otro idioma, las instrucciones a mano pueden no coincidir del todo.
