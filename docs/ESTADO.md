# Estado del proyecto

Actualizado: 2026-12-20

## Hecho

- **Hasta v0.19.0:** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube; SoundCloud/Bandcamp solo móvil; Hub y `/admin`; Recap; estudio; podcasts; sin internet; Spotify; copia; letras; Android Auto; QR; volumen parejo; parecidas; Cloudflare viejo (fase 15). No renombrar el subdominio workers.dev.
- **v0.20.0 (release publicada con 2 APK; web desplegada el 2026-12-20, versión `d051e6be`; sin migraciones, Hub sin cambios):** fase 16 con tres widgets de Android; detalle y reproductor grande de la canción que suena; auditoría de seguridad (homepage/favicon validados, `LinkRules` solo https y `ytsearch`, permisos de `android.yml` por job, cleartext documentado, artículo `lost-device`, trim de enlaces pegados, wrangler 4.176). CI compila y pasa el Java de widgets y `LinkRules` con JUnit.

- **Tras v0.20.0 (solo web, sin versión nueva):** el paso 1 de Cloudflare abre `dash.cloudflare.com/` y trae un desplegable por si el login con Google se queda cargando (es/en/eu y artículo `cloudflare-stuck`). Que el cambio del enlace arregle el bucle no está comprobado.

## En curso / siguiente

- Abrir la web desplegada en el navegador para confirmarla (desde este Linux no se puede por IPv6).
- Ejecutar `apps/web/test/browser/v20_now_playing.py` con Playwright (solo pasó la sintaxis) y probar en el móvil: los tres widgets (estirarlos, play/pausa/siguiente, play con la app cerrada, Aleatorio, Buscar, Biblioteca, batería), fundido con pantalla apagada, Cloudflare viejo, SoundCloud, Bandcamp, Android Auto, QR, Drive en dos dispositivos, restaurar copia, «Sin internet».
- Andoni: subir `docs/media/social-preview.png`.
- Fases aparte: Capacitor 9 completo con Node 24 (cerraría el aviso de `tar`) y sesiones revocables en D1 (fase 17 en `docs/v2/architecture.md`).

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare 10 GB, playlists de 1000 — plan gratuito y calidad. Estadísticas con un solo Sí/No (RGPD, desactivadas por defecto).
- Widgets: la música suena dentro de la app, así que con la app cerrada del todo se abre la app (plan B, nunca un botón muerto). `WidgetDisplay` y `LinkRules` no importan `android.*` para probarlos con JUnit.
- Token de 400 días sin revocación individual, mitigado con el artículo `lost-device` — las sesiones por dispositivo son una fase propia.
- Node 22 y CLI 8: el CLI 9 con core/android 8 rompe Gradle (`cdvPluginPostBuildExtras`, e2ec311 revertido) — hay que subir Capacitor entero.
- Una versión ya publicada no se retagea: lo nuevo va en una versión nueva.

## Problemas conocidos

- Medios de widgets sin arreglar: la portada se reescribe cada 5 s mientras suena (guardar solo si cambia `getNowPlaying()`); en euskera el artículo `android-widget` dice «Sakatu» y `strings.xml` «Ukitu»; el comentario de `native/widget.ts` nombra `AskeWidgetPlugin.java` en vez de `WidgetPlugin.java`; `docs/android.md` mezcla un párrafo en español con el resto en inglés.
- Parecidas puede no encontrar nada si YouTube no da relacionadas nuevas; si «Añadir parecidas» bloquea una reposición, no se reevalúa hasta el siguiente cambio de canción.
- `npm audit`: 5 avisos solo de herramientas de desarrollo: `tar` (alta, por `@capacitor/cli` 8) y 4 moderadas (`glob`, `workbox-build`, `minimatch`, `vite-plugin-pwa`; el arreglo baja `vite-plugin-pwa` a 1.1.0, incompatible).
