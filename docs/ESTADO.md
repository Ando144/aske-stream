# Estado del proyecto

Actualizado: 2026-12-16

## Hecho

- **Hasta v0.9.7:** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube; ayuda eu/es/en; Hub (playlists compartidas, Jam, grupos, Enviar); Recap; modo estudio; podcasts; animación de arranque. Probado por Andoni.
- **v0.10.0 y v0.11.x (publicadas):** reproducción sin internet, permiso «Estadísticas», panel `/admin` en el Hub y direcciones `aske-stream.pages.dev` / `aske-hub.pages.dev` (proyectos de Pages en `deploy/`; no renombrar el subdominio workers.dev, lo usan las apps antiguas).
- **v0.12.0 (tag y APK publicados):** importar playlists de Spotify (enlace o archivo de Exportify) y envío de estadísticas a los 15 min. La 0.11.2 no se publicó aparte.
- **v0.13.0 (tag y APK publicados):** traer playlists compartiendo, Descargar rediseñado y rodeo del bucle de la llave de Cloudflare.
- **v0.14.0 (tag y APK publicados):** pasar playlists a Spotify / YT Music (CSV para TuneMyMusic y enlaces `watch_videos`, probados por Andoni) y aviso de las 100 canciones con dos caminos.

## En curso / siguiente

- **0.14.0, Andoni por probar:** si TuneMyMusic acepta el CSV, si guarda en Descargas en el móvil y si Aske lee la playlist que TuneMyMusic crea en YT Music.
- **0.13.0, pendiente:** «No traer ninguna» sin probar en pantalla; `v5`, `v7` y `v9_095` se bloquean si nadie contesta el aviso de estadísticas.
- **Bucle login/profile al crear la llave de Cloudflare:** rodeo publicado en la 0.13.0, causa sin confirmar. Falta que Andoni compruebe en el móvil que ya no pasa.
- **Desplegar Hub y web (0.14.0)**, cuando Andoni lo pida, en este orden: `hub:migrate:remote` (0008), `deploy:hub`, `deploy`. Hasta entonces no funcionan leer el enlace desde la web, el envío web → móvil ni que las canciones desmarcadas en la web no vuelvan.
- **Andoni, probar v0.12.0 en el móvil:** enlace público y privado, «Me gusta» con Exportify, escuchar una dudosa, cerrar la app a mitad, «Traer las nuevas» y si baja las canciones correctas.
- **Sugerencias MEDIO del importador:** `maybeTruncated` se calcula tras sanear; «Traer las nuevas» pierde sin avisar lo que pasa de 1000; el aviso de partición suma mal si se quita una parte; «Atrás» cambia de sitio entre pantallas.
- **Seguridad, BAJO:** validar destinos de redirección de `spotify.link`, sanear en cliente lo que llega del Hub, tope al HTML del embed en el móvil y entradas de zip que repiten offset.
- **Otras MEDIO:** `seed:demo` genera altas posteriores al último envío; `nothingToPlay` dice «Sin internet» también con red.
- **Andoni:** autorizar `https://aske-stream.pages.dev` en Google Cloud (Drive); pasar `.secrets/admin-key` a su gestor de contraseñas; subir `docs/media/social-preview.png` en GitHub.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare tope 10 GB, playlists de 1000. Aleatorio: orden fijo por semilla. Serie de podcast = `album`. Más de 95 MB (o 30-95 MB tras 2 fallos) van a `local-extras`; nada debe bloquear la cola.
- Spotify: sin login (su API lo limita a 5 usuarios); se busca en el móvil; más de 1000 canciones se parten y se informa al usuario — elegido por Andoni.
- Jam: saltan todos, sin confirmación, 1 cada 2 s; ejecuta el anfitrión. Grupos: cualquiera cambia nombre y foto; compartir con ellos es un permiso aparte.
- Cada subida a Cloudflare lleva un `uploadId` y cancelar borra solo ese. Con un Worker antiguo la cancelación queda pendiente con la pista `ref`/`since` — aprobado por Andoni.
- Estadísticas: un solo Sí/No para Recap y envío anónimo, solo escuchas posteriores al «Sí»; datos ampliados con segundo permiso — elegido por Andoni.
- «Me gusta» cuenta como playlist normal. Dependabot no propone mayores de `@types/node` ni de `gradle-wrapper`. La CI de las PR no compila Android. La animación de arranque es igual con «Reducir movimiento».

## Problemas conocidos

- La pista `ref`/`since` puede borrar una canción sin `upload_id` del mismo vídeo creada por otra vía en esos 10 min.
- En Safari anterior a 16.4 la animación no tiene ecualizador; la PWA en Android muestra antes su propio icono.
- «Usuario N» es por instalación. La caché sin conexión puede guardar canciones de playlists ocultas. Las apps ≤ 0.9.7 no ocultan playlists.
