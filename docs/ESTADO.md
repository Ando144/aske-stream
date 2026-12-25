# Estado del proyecto

Actualizado: 2026-12-25

## Hecho

- **Hasta v0.20.1:** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube; SoundCloud/Bandcamp solo móvil; Hub y `/admin`; Recap; estudio; podcasts; sin internet; Spotify; copia; letras; Android Auto; QR; volumen parejo; parecidas; Cloudflare viejo (fase 15); tres widgets de Android (fase 16); auditoría de seguridad. Widgets, fundido, SoundCloud y Bandcamp probados en el móvil. No renombrar el subdominio workers.dev.
- **v0.21.0, v0.21.1 y v0.22.0 (2026-12-23, publicadas y con la web desplegada; migración `0011` aplicada):** Dispositivos conectados (fase 17); aviso de que Android 7 se queda en la 0.21; Capacitor 9, Node 24, AGP 9 y Gradle 9 con mínimo Android 8 (fase 18). La 0.22 está probada en el móvil y bien, salvo Android Auto.
- **v0.23.0 (2026-12-23, release con 2 APK; web desplegada, versión `c2d7b336`; sin migraciones, Hub sin cambios):** fase 19: aprender en el móvil con permiso aparte (ADR 0014), chispa de Parecidas en el reproductor, «Mix de hoy» y «Novedades de la semana» (solo Android, interruptor en Ajustes, encendido). Al cambiar de almacenamiento ya no puede quedarse la biblioteca anterior, y un mix que cambia mientras suena conserva sus canciones hasta que se pone otra lista. Falta probarla en un móvil.
- **v0.23.1 (2026-12-23, release con 2 APK; web en la v0.23.1, versión `4279a93c`; sin migraciones, Hub sin cambios):** optimización. Las listas de más de 60 canciones solo dibujan las filas cercanas a la pantalla, el arranque espera como mucho 1 s a un servidor lento si hay biblioteca guardada, y volver a la app no redibuja ni guarda si nada cambió. Con 2.500 canciones y la CPU frenada 4 veces en el ordenador, abrir baja de 8,3 a 2,5 s.

## En curso / siguiente

- **v0.24.0, fase 20 (2026-12-24, release con 2 APK; web desplegada, versión `2e55503f`; sin migraciones, Hub sin cambios). Falta probarla en un móvil:** mixes que salen ya descargados (diario 15 propias y 15 nuevas), recomendadas con prioridad en la cola, play que responde y música que sigue sola tras otra app.
  - Por probar en el móvil (tabla en `docs/android.md`): seguir sola, play tras 1 h, tocar una recomendada con descargas en marcha y el mix sin internet. También quitar los auriculares, sonando y durante un vídeo. Riesgo sin comprobar: que un corte en el que la otra app no llega a sonar reanude hacia los 12 s. La causa del fallo del play es una suposición.
  - Hechas también las cinco mejoras menores de la revisión. Queda un caso rarísimo en `DownloadService.onResult`: si el límite de 6 h de Android coincide con una interrupción, una canción podría bajarse dos veces.
- Probar en un móvil. v0.23.1: deslizar rápido por una lista larga, texto del sistema grande y abrir con mala cobertura. Fase 19: chispa y permiso, que los mixes se bajen solos con wifi, cambio de día y de lunes, y actualizar desde la 0.22 sin perder nada. De antes: widgets con la batería restringida (debe salir «Toca para seguir escuchando»), Cloudflare viejo, Android Auto, QR, Drive en dos dispositivos, restaurar copia; de la v0.21.0, nombre automático del dispositivo y cierre de sesión.
- Hecho en `main` después de la v0.24.0, sin publicar ni desplegar: los artículos de ayuda se cargan aparte, unos 5 s después de abrir (el archivo principal baja de 495 a 301 KB comprimidos; si una parte no carga sale un aviso, `components/lazyPart.tsx`), y `/api/library` mira la versión antes de leer las canciones (cada servidor lo gana al actualizarse, sin obligar).
- También en `main` sin publicar (2026-12-25): al reordenar una playlist de más de 60 canciones solo se dibujan las filas cercanas a la pantalla. Con 1.000 canciones y la CPU frenada 4 veces en el ordenador, coger una baja de 2,4 a 0,1 s y abrir «reordenar», de 1,1 a 0,1 s. Falta probarlo con el dedo en un móvil.
- Optimización pendiente, sin urgencia: con Cloudflare desvinculado, una descarga a medias puede frenar la descarga previa; `useSimilar` es una función demasiado larga (partirla después de probar la 0.24 en el móvil). Descartado avisar menos de la posición a la notificación: el plugin reutiliza la última posición al pausar y saldría un minuto equivocado.
- PR de Dependabot #14 (npm) y #6 (Gradle 9.9.4) fusionados el 2026-12-24, después de la v0.24.0; no queda ninguno abierto. Con Gradle 9.9.4 el APK compila en CI, pero aún no se ha publicado ninguno.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare 10 GB, playlists de 1000 — plan gratuito y calidad. Estadísticas con un solo Sí/No (RGPD, desactivadas por defecto).
- Widgets: con la app cerrada del todo se abre la app (plan B, nunca un botón muerto); `WidgetDisplay` y `LinkRules` sin `android.*` para probarlos con JUnit.
- Sesiones por dispositivo en D1 (fase 17): caducan a los 400 días sin usarlas, cualquiera conectado puede cerrar las demás y no hay aviso al conectarse uno nuevo — una sola persona y sin cuentas.
- Capacitor 9: mínimo Android 8 (lo exige), `targetSdk` 36 (37 limita el audio en segundo plano) y R8 apagado (podría romper yt-dlp y los plugins propios).
- Gusto (fase 19): porcentaje escuchado, no minutos; 60 % reciente (vida media 7 días) y 40 % de fondo (60 días), sin reinicio semanal — se adapta a la semana sin olvidar. La lista de sugeridas ya sonadas se guarda aunque se diga «No», solo para no repetirlas.
- Sin miniaturas de portadas (medido el 2026-12-25 en el ordenador, 1.000 canciones y CPU frenada 4 veces): con portadas de 160 px en vez de 512, deslizar mejora un 6 % y rellenar la pantalla, unos 35 ms. Solo ahorrarían datos la primera vez que se ven portadas de la nube (unos 12 MB en vez de 72 por 1.000), y eso obliga a crearlas al subir y a actualizar cada servidor.
- Listas largas con código propio (`useWindowedRows`), sin librería; a cambio, Ctrl+F del navegador solo encuentra lo dibujado. Si Cloudflare responde tarde que la sesión no vale, se pide emparejar entonces — abrir rápido importa más.

## Problemas conocidos

- El 2026-12-20 (domingo, tarde) `workers.dev` iba a ratos: por la IP `188.114.96.5` se agotaba el tiempo y por `172.67.135.190` respondía bien. El 2026-12-23, sin partidos, el servidor salía al día y ya no aparecía el aviso de conexión: lo más probable es el bloqueo de IPs de Cloudflare por LaLiga, aunque no está demostrado. Si falla la comprobación de versión, la app se fía de la última guardada y puede pedir actualizar el servidor sin necesidad. Decidido: no añadir aviso de «tu operador puede bloquear Cloudflare» ni ignorar el aviso de actualizar si no se pudo comprobar la versión (propuesto el 2026-12-20, Andoni lo dejó) — sin pruebas de que sea el bloqueo.
- `npm audit`: 10 avisos. `tar` ya no sale; 5 altos por `plist` (vía `@capacitor/cli`, solo desarrollo y para iOS), 4 moderados (`glob`, `workbox-build`, `minimatch`, `vite-plugin-pwa`; el arreglo baja `vite-plugin-pwa` a una versión incompatible) y 1 bajo de `hono` (solo AWS Lambda).
