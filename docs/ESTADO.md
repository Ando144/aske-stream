# Estado del proyecto

Actualizado: 2026-12-23

## Hecho

- **Hasta v0.20.1:** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube; SoundCloud/Bandcamp solo móvil; Hub y `/admin`; Recap; estudio; podcasts; sin internet; Spotify; copia; letras; Android Auto; QR; volumen parejo; parecidas; Cloudflare viejo (fase 15); tres widgets de Android (fase 16); auditoría de seguridad. Widgets, fundido, SoundCloud y Bandcamp probados en el móvil. No renombrar el subdominio workers.dev.
- **v0.21.0 (2026-12-23, release con 2 APK; migración `0011` aplicada y web desplegada, versión `755efbaa`; Hub sin cambios):** fase 17, Ajustes → Dispositivos conectados (ver, renombrar, cerrar una sesión o todas las demás; el dispositivo cerrado borra su copia sin conexión de Cloudflare), y el reproductor grande se cierra al borrar la canción que suena.
- **v0.21.1 (2026-12-23, release con 2 APK; web desplegada, versión `f31c7f59`; sin migraciones, Hub sin cambios):** en Android 7, Ajustes explica que la 0.22 no se puede instalar en vez de ofrecerla.
- **v0.22.0 (2026-12-23, release con 2 APK; web desplegada, versión `da888edc`; sin migraciones, Hub sin cambios):** Capacitor 9, Node 24, AGP 9 y Gradle 9; mínimo Android 8. Probada en el móvil por Andoni y bien: actualización, play en frío con la pantalla apagada, barras del sistema, Atrás, descargas, Drive y widgets. Falta Android Auto.
- **v0.23.0 (2026-12-23, release con 2 APK; web desplegada, versión `c2d7b336`; sin migraciones, Hub sin cambios):** fase 19: aprender en el móvil con permiso aparte (ADR 0014), chispa de Parecidas en el reproductor, «Mix de hoy» y «Novedades de la semana» (solo Android, interruptor en Ajustes, encendido). Al cambiar de almacenamiento ya no puede quedarse la biblioteca anterior, y un mix que cambia mientras suena conserva sus canciones hasta que se pone otra lista. Falta probarla en un móvil.

## En curso / siguiente

- Optimización, terminada, **sin publicar** (iría en la v0.23.1; solo web y app, sin Java, Worker ni Hub): las listas de más de 60 canciones solo dibujan las filas cercanas a la pantalla, el arranque ya no espera a un servidor lento si hay biblioteca que enseñar (1 s como mucho) y volver a la app no redibuja ni guarda si nada cambió. Con 2.500 canciones y la CPU frenada 4 veces, abrir baja de 8,3 a 2,5 s. Falta probarla en un móvil: deslizar rápido, texto grande y abrir con mala red.
- Optimización pendiente: partir el paquete web (495 KB comprimidos), que `/api/library` mire la versión antes de leerlo todo, miniaturas de portadas y avisar menos de la posición a la notificación.
- `v16_lyrics.py` falla (no aparecen las 4 líneas de letra), también con la v0.23.0: por investigar.
- Probar la fase 19 en un móvil: chispa y permiso, que las novedades se bajen solas con wifi, cambio de día y de lunes, y actualizar desde la 0.22 sin perder nada.
- Por mirar, sin urgencia: con Cloudflare desvinculado, una descarga a medias puede frenar la descarga previa; `useSimilar` es una función demasiado larga.
- Probar en el móvil: widgets con la batería restringida (debe salir «Toca para seguir escuchando»), Cloudflare viejo, Android Auto, QR, Drive en dos dispositivos, restaurar copia; de la v0.21.0, nombre automático del dispositivo y cierre de sesión.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare 10 GB, playlists de 1000 — plan gratuito y calidad. Estadísticas con un solo Sí/No (RGPD, desactivadas por defecto).
- Widgets: con la app cerrada del todo se abre la app (plan B, nunca un botón muerto); `WidgetDisplay` y `LinkRules` sin `android.*` para probarlos con JUnit.
- Sesiones por dispositivo en D1 (fase 17): caducan a los 400 días sin usarlas, cualquiera conectado puede cerrar las demás y no hay aviso al conectarse uno nuevo — una sola persona y sin cuentas.
- Capacitor 9: mínimo Android 8 (lo exige), `targetSdk` 36 (37 limita el audio en segundo plano) y R8 apagado (podría romper yt-dlp y los plugins propios).
- No añadir aviso de «tu operador puede bloquear Cloudflare» ni ignorar el aviso de actualizar si no se pudo comprobar la versión (propuesto el 2026-12-20, Andoni lo dejó) — sin pruebas de que sea el bloqueo.
- Gusto (fase 19): porcentaje escuchado, no minutos; 60 % reciente (vida media 7 días) y 40 % de fondo (60 días), sin reinicio semanal — se adapta a la semana sin olvidar. La lista de sugeridas ya sonadas se guarda aunque se diga «No», solo para no repetirlas.

## Problemas conocidos

- El 2026-12-20 (domingo, tarde) `workers.dev` iba a ratos: por la IP `188.114.96.5` se agotaba el tiempo y por `172.67.135.190` respondía bien. El 2026-12-23, sin partidos, el servidor salía al día y ya no aparecía el aviso de conexión: lo más probable es el bloqueo de IPs de Cloudflare por LaLiga, aunque no está demostrado. Si falla la comprobación de versión, la app se fía de la última guardada y puede pedir actualizar el servidor sin necesidad.
- `npm audit`: 10 avisos. `tar` ya no sale; 5 altos por `plist` (vía `@capacitor/cli`, solo desarrollo y para iOS), 4 moderados (`glob`, `workbox-build`, `minimatch`, `vite-plugin-pwa`; el arreglo baja `vite-plugin-pwa` a una versión incompatible) y 1 bajo de `hono` (solo AWS Lambda).
