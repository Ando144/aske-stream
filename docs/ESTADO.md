# Estado del proyecto

Actualizado: 2026-12-23

## Hecho

- **Hasta v0.19.0:** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube; SoundCloud/Bandcamp solo móvil; Hub y `/admin`; Recap; estudio; podcasts; sin internet; Spotify; copia; letras; Android Auto; QR; volumen parejo; parecidas; Cloudflare viejo (fase 15). No renombrar el subdominio workers.dev.
- **v0.20.0:** fase 16 con tres widgets de Android; reproductor grande de la canción que suena; auditoría de seguridad (`LinkRules`, permisos de `android.yml`, artículo `lost-device`, etc.).
- **v0.20.1 (release publicada con 2 APK; web desplegada el 2026-12-20, versión `d03fbc3a`; sin migraciones, Hub sin cambios):** desplegable de ayuda en el paso 1 de Cloudflare (el enlace abre `dash.cloudflare.com/`; que arregle el bucle de Google no está comprobado), segundo intento antes del aviso «Sin buena conexión», reposición de Parecidas tras «Añadir parecidas», portada del widget guardada solo al cambiar de canción, textos de widgets en euskera y `docs/android.md` en inglés.
- Probado en el móvil con la 0.20.1: widgets (estirar, play/pausa/siguiente, app cerrada, Aleatorio, Buscar, Biblioteca), fundido con la pantalla apagada, canciones sin conexión, SoundCloud y Bandcamp.

## En curso / siguiente

- Probar en el móvil: widgets con la batería restringida (debe salir «Toca para seguir escuchando»), Cloudflare viejo, Android Auto, QR, Drive en dos dispositivos, restaurar copia.
- **Fase 17 (cerrar la sesión de un dispositivo): lista en local, sin publicar** (irá en v0.21.0). Ajustes → Dispositivos conectados: ver, renombrar, cerrar una o todas las demás; el dispositivo cerrado borra su copia sin conexión de Cloudflare. Las subidas pendientes esperan a volver a conectar. Aprobada por el revisor; probada con tests, smoke y `v21_sessions.py`.
- Mejoras de la fase 17 pendientes: la notificación «Guardando» y su servicio de Android siguen encendidos mientras falta volver a conectar (arreglar antes de publicar); renombrar una sesión ya cerrada dice «Revisa tu conexión»; icono de ordenador para Chrome en Android; `chooseCloudflare` no explica un 5xx; `ACTOR_ACTIVE` duplicado; `smoke.mjs` deja wrangler vivo en Linux.
- Para publicarla: subir la versión a 0.21.0 y escribir las notas; `npm run db:migrate:remote` **antes** de `npm run deploy` (sin la migración, los dispositivos reciben 503); probar en un móvil real el nombre automático y el cierre. Incluirá también el arreglo del reproductor grande, que ahora se cierra de verdad al borrar la canción que suena.
- Fases aparte: Capacitor 9 completo con Node 24 (cerraría el aviso de `tar`).

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare 10 GB, playlists de 1000 — plan gratuito y calidad. Estadísticas con un solo Sí/No (RGPD, desactivadas por defecto).
- Widgets: con la app cerrada del todo se abre la app (plan B, nunca un botón muerto); `WidgetDisplay` y `LinkRules` sin `android.*` para probarlos con JUnit.
- Sesiones por dispositivo en D1 (fase 17): caducan a los 400 días sin usarlas, cualquiera conectado puede cerrar las demás y no hay aviso al conectarse uno nuevo — una sola persona y sin cuentas.
- No añadir aviso de «tu operador puede bloquear Cloudflare» ni ignorar el aviso de actualizar si no se pudo comprobar la versión (propuesto el 2026-12-20, Andoni lo dejó) — sin pruebas de que sea el bloqueo.

## Problemas conocidos

- El 2026-12-20 (domingo, tarde) `workers.dev` iba a ratos: por la IP `188.114.96.5` se agotaba el tiempo y por `172.67.135.190` respondía bien. El 2026-12-23, sin partidos, el servidor salía al día y ya no aparecía el aviso de conexión: lo más probable es el bloqueo de IPs de Cloudflare por LaLiga, aunque no está demostrado. Si falla la comprobación de versión, la app se fía de la última guardada y puede pedir actualizar el servidor sin necesidad.
- `npm audit`: 5 avisos solo de herramientas de desarrollo: `tar` (alta, por `@capacitor/cli` 8) y 4 moderadas (`glob`, `workbox-build`, `minimatch`, `vite-plugin-pwa`; el arreglo baja `vite-plugin-pwa` a 1.1.0, incompatible).
