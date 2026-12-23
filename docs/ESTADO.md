# Estado del proyecto

Actualizado: 2026-12-23

## Hecho

- **Hasta v0.19.0:** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube; SoundCloud/Bandcamp solo móvil; Hub y `/admin`; Recap; estudio; podcasts; sin internet; Spotify; copia; letras; Android Auto; QR; volumen parejo; parecidas; Cloudflare viejo (fase 15). No renombrar el subdominio workers.dev.
- **v0.20.0:** fase 16 con tres widgets de Android; reproductor grande de la canción que suena; auditoría de seguridad (`LinkRules`, permisos de `android.yml`, artículo `lost-device`, etc.).
- **v0.20.1 (release publicada con 2 APK; web desplegada el 2026-12-20, versión `d03fbc3a`; sin migraciones, Hub sin cambios):** desplegable de ayuda en el paso 1 de Cloudflare (el enlace abre `dash.cloudflare.com/`; que arregle el bucle de Google no está comprobado), segundo intento antes del aviso «Sin buena conexión», reposición de Parecidas tras «Añadir parecidas», portada del widget guardada solo al cambiar de canción, textos de widgets en euskera y `docs/android.md` en inglés.
- **v0.21.0 (2026-12-23, release con 2 APK; migración `0011` aplicada y web desplegada, versión `755efbaa`; Hub sin cambios):** fase 17, Ajustes → Dispositivos conectados (ver, renombrar, cerrar una sesión o todas las demás; el dispositivo cerrado borra su copia sin conexión de Cloudflare), y el reproductor grande se cierra al borrar la canción que suena.
- Probado en el móvil con la 0.20.1: widgets (estirar, play/pausa/siguiente, app cerrada, Aleatorio, Buscar, Biblioteca), fundido con la pantalla apagada, canciones sin conexión, SoundCloud y Bandcamp.

## En curso / siguiente

- Probar en el móvil: widgets con la batería restringida (debe salir «Toca para seguir escuchando»), Cloudflare viejo, Android Auto, QR, Drive en dos dispositivos, restaurar copia.
- Probar en un móvil real la v0.21.0: nombre automático del dispositivo y cierre de sesión.
- **Capacitor 9 + Node 24: en la rama `capacitor-9`, sin fusionar.** Compila en CI (run 51330709150, APK en Artifacts 14 días), tests, smoke y revisor bien. Antes de fusionar, probar en el móvil: actualizar encima de la 0.21.0; play en frío unas 10 veces (que salga la notificación y siga con la pantalla apagada; el plugin multimedia 9 puede tener una carrera); barras del sistema en claro/oscuro y horizontal; Atrás, descargas, Drive, widgets y Android Auto.
- **v0.21.1 lista en la rama local `v0.21.1` (sale de `main`), sin subir ni publicar:** en Android 7, Ajustes explica que la 0.22 no se puede instalar en vez de ofrecerla. Tests y smoke bien. Publicarla antes que Capacitor 9 y dejar unos días para que los móviles la reciban; no lleva migraciones ni cambios del Hub. Capacitor 9 tiene que salir como 0.22.0 (`NEEDS_ANDROID_8` en `native/releases.ts`); antes, fusionar la 0.21.1 en `capacitor-9`.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare 10 GB, playlists de 1000 — plan gratuito y calidad. Estadísticas con un solo Sí/No (RGPD, desactivadas por defecto).
- Widgets: con la app cerrada del todo se abre la app (plan B, nunca un botón muerto); `WidgetDisplay` y `LinkRules` sin `android.*` para probarlos con JUnit.
- Sesiones por dispositivo en D1 (fase 17): caducan a los 400 días sin usarlas, cualquiera conectado puede cerrar las demás y no hay aviso al conectarse uno nuevo — una sola persona y sin cuentas.
- Capacitor 9: mínimo Android 8 (lo exige), `targetSdk` 36 (37 limita el audio en segundo plano) y R8 apagado (podría romper yt-dlp y los plugins propios).
- No añadir aviso de «tu operador puede bloquear Cloudflare» ni ignorar el aviso de actualizar si no se pudo comprobar la versión (propuesto el 2026-12-20, Andoni lo dejó) — sin pruebas de que sea el bloqueo.

## Problemas conocidos

- El 2026-12-20 (domingo, tarde) `workers.dev` iba a ratos: por la IP `188.114.96.5` se agotaba el tiempo y por `172.67.135.190` respondía bien. El 2026-12-23, sin partidos, el servidor salía al día y ya no aparecía el aviso de conexión: lo más probable es el bloqueo de IPs de Cloudflare por LaLiga, aunque no está demostrado. Si falla la comprobación de versión, la app se fía de la última guardada y puede pedir actualizar el servidor sin necesidad.
- `npm audit` en `capacitor-9`: 10 avisos. `tar` ya no sale; 5 altos por `plist` (vía `@capacitor/cli`, solo desarrollo y para iOS), 4 moderados (`glob`, `workbox-build`, `minimatch`, `vite-plugin-pwa`; el arreglo baja `vite-plugin-pwa` a una versión incompatible) y 1 bajo de `hono` (solo AWS Lambda).
