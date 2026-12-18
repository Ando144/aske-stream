# Estado del proyecto

Actualizado: 2026-12-17

## Hecho

- **Hasta v0.11.x:** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube; ayuda eu/es/en; Hub y panel `/admin`; Recap; modo estudio; podcasts; sin internet; estadísticas con permiso.
- **v0.12.0–v0.14.0 (APK publicados):** importar de Spotify (enlace, Compartir o Exportify), Descargar rediseñado, pasar playlists a Spotify / YT Music (CSV para TuneMyMusic y `watch_videos`, enlace probado por Andoni) y rodeo del bucle de la llave de Cloudflare.
- **Web y Hub en la 0.14.0 desplegados** en `aske-stream.pages.dev` / `aske-hub.pages.dev` (proyectos de Pages en `deploy/`; no renombrar el subdominio workers.dev, lo usan las apps antiguas).

## En curso / siguiente

- **AQUÍ SE QUEDÓ (2026-12-17): `/equipo` para diseñar 6 mejoras, parado por Andoni antes de que el arquitecto escribiera nada.** Para seguir: lanzar el `arquitecto` con esto, sin volver a preguntar; `docs/plan/PLAN.md` aún es el de la 0.14.0 y se sustituye.
  - Alcance: diseñar las 6, programar solo 1 y 2 (tras visto bueno del plan). 0.15 = 1-4, 0.16 = 5-6. TDD por tarea. Verificar solo con `check` y `test:e2e`.
  - 1, música en otro dispositivo: asistente en Ajustes y en la primera pantalla; «Todo sincronizado» (Cloudflare + copiar + QR) o «Solo pasar mis listas» (la 2). Ojo: `pages.dev` es el Worker de Andoni, los amigos tienen el suyo.
  - 2, copia en archivo: solo listas, me gusta y enlaces, sin audio. Restaurar junta, nunca borra; en el móvil pregunta antes de descargar (ahora / luego / solo wifi).
  - 3, descargas rotas: revisión automática y pregunta si bajarlas otra vez. 4, YouTube roto: actualiza yt-dlp solo, reintenta y avisa si sigue mal.
  - 5, letras con LRCLIB: activadas de serie, apagables, actualizar `PRIVACY.md`. 6, Android Auto: proponer alcance mínimo.
  - La 0.14.1 (arreglos ya en `main`) sigue sin publicar.

- **Aviso de dirección nueva** en el link viejo de la web (`lib/movedAddress.ts`, host comparado por hash porque lleva parte del email): desplegado el 2026-12-17 junto con los arreglos de Spotify. Falta verlo en pantalla.
- **Andoni, probar la 0.14.0:** que el CSV se guarde en Descargas, que TuneMyMusic lo acepte y que Aske lea la playlist que TuneMyMusic crea en YT Music.
- **Andoni, probar en producción:** pegar un enlace de Spotify en la web y enviarlo al móvil con alguna canción desmarcada (no debe volver con «Traer las nuevas»). Falta también ver en pantalla «No traer ninguna».
- **Andoni, comprobar en el móvil** que ya no pasa el bucle login/profile al crear la llave de Cloudflare (rodeo publicado, causa sin confirmar) y que la importación baja las canciones correctas.
- **Andoni:** autorizar `https://aske-stream.pages.dev` en Google Cloud (Drive); pasar `.secrets/admin-key` a su gestor de contraseñas; subir `docs/media/social-preview.png` en GitHub.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare tope 10 GB, playlists de 1000. Aleatorio: orden fijo por semilla. Serie de podcast = `album`. Más de 95 MB (o 30-95 MB tras 2 fallos) van a `local-extras`; nada debe bloquear la cola.
- Spotify sin login ni API oficial (5 usuarios por app y Premium); el enlace lee 100 canciones, para más: por YT Music o Exportify. La API de YouTube para exportar, descartada por ahora (unas 200 canciones/día entre todos) — elegido por Andoni.
- Las canciones desmarcadas al traer una playlist no vuelven con «Traer las nuevas», tampoco las desmarcadas en la web — elegido por Andoni.
- Jam: saltan todos, sin confirmación, 1 cada 2 s; ejecuta el anfitrión. Grupos: cualquiera cambia nombre y foto; compartir con ellos es un permiso aparte.
- Cada subida a Cloudflare lleva un `uploadId` y cancelar borra solo ese. Con un Worker antiguo la cancelación queda pendiente con la pista `ref`/`since` — aprobado por Andoni.
- Estadísticas: un solo Sí/No para Recap y envío anónimo, solo escuchas posteriores al «Sí»; datos ampliados con segundo permiso — elegido por Andoni.
- Dependabot no propone mayores de `@types/node` ni de `gradle-wrapper`. La CI de las PR no compila Android.

## Problemas conocidos

- `v5`, `v7` y `v9_095` (tests de navegador) se bloquean con el aviso «¿Activar las estadísticas?» porque no lo contestan.
- Importador, MEDIO: `maybeTruncated` se calcula tras sanear; «Traer las nuevas» pierde sin avisar lo que pasa de 1000; el aviso de partición suma mal si se quita una parte; «Atrás» cambia de sitio.
- Seguridad, BAJO: redirecciones de `spotify.link` sin validar, sanear en cliente lo que llega del Hub, tope al HTML del embed en el móvil y entradas de zip que repiten offset.
- Los CSV compartidos en Android 7-9 no se borran de `cache/exports`. `seed:demo` genera altas posteriores al último envío. `nothingToPlay` dice «Sin internet» también con red.
- La pista `ref`/`since` puede borrar una canción sin `upload_id` del mismo vídeo creada por otra vía en esos 10 min.
- «Usuario N» es por instalación. La caché sin conexión puede guardar canciones de playlists ocultas. Las apps ≤ 0.9.7 no ocultan playlists. Safari < 16.4 sin ecualizador en el arranque.
