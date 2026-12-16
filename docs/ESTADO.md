# Estado del proyecto

Actualizado: 2026-12-16

## Hecho

- **Hasta v0.9.7:** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube; ayuda eu/es/en; Hub (playlists compartidas, Jam, grupos, Enviar); Recap; modo estudio; podcasts; animación de arranque. Probado por Andoni.
- **v0.10.0 (publicada, APK en GitHub Releases):** reproducción sin internet, cola que se mantiene al reabrir, playlists fuera de la biblioteca, permiso único «Estadísticas» (Recap y envío anónimo) y panel `/admin` en el Hub. Notas en `docs/releases/v0.10.0.md`.
- **v0.11.0 (publicada: web, hub con migración 0007 y APK en GitHub Releases):** panel `/admin` con 5 pestañas y Chart.js, datos ampliados con permiso y aviso de 1 frase. Notas en `docs/releases/v0.11.0.md`.
- **v0.11.1 (publicada):** direcciones sin nombre personal, `aske-stream.pages.dev` y `aske-hub.pages.dev` (enlaces de compartir y Jam). Son proyectos de Pages que reenvían a los Workers, en `deploy/`; no renombrar el subdominio workers.dev, lo usan las apps antiguas.

## En curso / siguiente

- **v0.12.0:** importar playlists de Spotify (T1-T20 hechas en local, sin commit, revisión aprobada; falta T21, el APK: este Linux no tiene SDK ni keystore, se compila con «Run workflow» de `android.yml`; plan en `docs/plan/PLAN.md`) + estadísticas a los 15 min (hecho en local). Al publicar: antes, `hub:migrate:remote` (0008) y `deploy:hub`. Andoni decidió no publicar la 0.11.2 y sacarlo todo junto; `package.json` dice 0.11.2 hasta entonces. No crear tag sin su visto bueno.
- **Andoni:** autorizar `https://aske-stream.pages.dev` en Google Cloud (orígenes de JavaScript) para que Drive funcione ahí.
- **Andoni, probar v0.11.0:** contestar a la pregunta de «datos nuevos» y ver que llegan a `/admin`.
- **Andoni:** pasar `.secrets/admin-key` a su gestor de contraseñas; subir `docs/media/social-preview.png` en GitHub (Settings → Social preview).
- **Sugerencias MEDIO pendientes:** `seed:demo` genera altas posteriores al último envío; `nothingToPlay` dice «Sin internet» también con red.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare tope 10 GB, playlists de 1000. Aleatorio: orden fijo por semilla. Serie de podcast = `album`. Más de 95 MB (o 30-95 MB tras 2 fallos) van a `local-extras`; nada debe bloquear la cola.
- Jam: saltan todos, sin confirmación, 1 cada 2 s; ejecuta el anfitrión. Grupos: cualquiera cambia nombre y foto; compartir con ellos es un permiso aparte.
- Cada subida a Cloudflare lleva un `uploadId` y cancelar borra solo ese. Con un Worker antiguo la cancelación queda pendiente y lleva la pista `ref`/`since` — aprobado por Andoni.
- Estadísticas: un solo Sí/No para Recap y envío anónimo; solo se envían escuchas posteriores al «Sí»; un «No» apaga el Recap sin borrar el historial — elegido por Andoni.
- Datos ampliados: segundo permiso dentro de Estadísticas, se pregunta una vez a quien aceptó en v0.10.0; sin interruptor aparte — elegido por Andoni.
- «Me gusta» cuenta como playlist normal: rescata canciones de playlists ocultas. Dependabot no propone mayores de `@types/node` ni de `gradle-wrapper`. La CI de las PR no compila Android. La animación de arranque es igual con «Reducir movimiento» — elegido por Andoni.

## Problemas conocidos

- La pista `ref`/`since` puede borrar una canción sin `upload_id` del mismo vídeo creada por otra vía en esos 10 min.
- En Safari anterior a 16.4 la animación no tiene ecualizador; la PWA en Android muestra antes su propio icono.
- «Usuario N» es por instalación (móvil y ordenador cuentan como dos). La caché sin conexión puede guardar canciones de playlists ocultas. Las apps ≤ 0.9.7 no ocultan playlists.
