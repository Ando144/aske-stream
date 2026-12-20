# Estado del proyecto

Actualizado: 2026-12-20

## Hecho

- **Hasta v0.19.0 (tags y APK publicados; la web de v0.19.0 NO se ha desplegado):** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube con motor de reserva; SoundCloud/Bandcamp solo móvil; Hub y `/admin`; Recap; estudio; podcasts; sin internet; importar de Spotify; copia; letras (LRCLIB); Android Auto; QR; volumen parejo y transición suave (fase 13); «parecidas» solo nuevas con espera y reposición (fase 14); Cloudflare viejo con un solo aviso (fase 15). No renombrar el subdominio workers.dev.
- **Sin publicar, ya en commits locales (`9db8880`, `eb1f3d2`, sin push):**
  - Web: el enlace del APK tiene margen; los medios de la fase 15 están arreglados; se puede abrir el detalle y el reproductor grande de la canción que suena (portada, título y artista abren el grande; botón ⋮ con «Eliminar»).
  - Fase 16, tres widgets de Android (Aske Stream, Reproductor, Accesos) de 4x1 a 4x2. Con la app viva mandan órdenes por `AutoHub`. Con la app cerrada abren la app, reanudan la última canción y vuelven al inicio en 15 s; si Android lo impide, dicen «Toca para seguir escuchando». Ayuda `android-widget`, `docs/android.md`, JUnit en `android.yml`.

## En curso / siguiente

- `git push` (en Linux con `git -c credential.helper= -c credential.helper='!gh auth git-credential' push`) y después `gh workflow run android.yml --ref main`: **el Java de los widgets no se ha compilado nunca**; puede fallar a la primera.
- Ejecutar `apps/web/test/browser/v20_now_playing.py` con Playwright (solo pasó la sintaxis).
- Probar widgets en el móvil: añadir los tres, estirarlos, play/pausa/siguiente con la app viva, play con la app cerrada del todo, Aleatorio, Buscar, Biblioteca, ahorro de batería.
- Desplegar la web (`npm run deploy`; el Hub no cambió) y sacar v0.20.0 con los widgets.
- Probar en Android real lo anterior: fundido con pantalla apagada, Cloudflare viejo, SoundCloud, Bandcamp, Android Auto, QR, Drive en dos dispositivos, restaurar copia, «Sin internet» con red.
- Andoni: subir `docs/media/social-preview.png`.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare 10 GB, playlists de 1000 — límites del plan gratuito y no perder calidad.
- Estadísticas con un solo Sí/No (RGPD, desactivadas por defecto); QR por el Hub, cifrado, solo web.
- Volumen parejo: el `<audio>` principal no pasa por Web Audio (rompería segundo plano y radio).
- Parecidas: reposición perezosa para no arriesgar límites de YouTube ni batería.
- Widgets: la música suena dentro de la app, así que con la app cerrada del todo no se puede reanudar sin abrirla — plan B obligatorio, nunca un botón muerto. Combinado 4x1 solo reproductor (accesos al estirar a 4x2); «Buscar» busca en tu música; tres widgets estirables y no seis entradas.
- La lógica del widget (`WidgetDisplay`) no importa `android.*` para poder probarla con JUnit sin SDK.
- Una versión ya publicada no se retagea: lo nuevo va en una versión nueva.

## Problemas conocidos

- Medios de la revisión de widgets, sin arreglar: la portada se decodifica y reescribe cada 5 s mientras suena (guardar solo si cambia `getNowPlaying()`); el artículo `android-widget` en euskera dice «Sakatu» y `strings.xml` «Ukitu»; el comentario de `native/widget.ts` nombra `AskeWidgetPlugin.java` en vez de `WidgetPlugin.java`.
- La reposición de parecidas puede no encontrar nada si YouTube no da relacionadas nuevas; solo se ve en el móvil.
- Si «Añadir parecidas» bloquea una reposición, esta no se reevalúa hasta el siguiente cambio de canción.
