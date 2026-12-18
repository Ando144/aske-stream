# Estado del proyecto

Actualizado: 2026-12-18

## Hecho

- **Hasta v0.14.0 (APK, web y Hub publicados):** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube; Hub y `/admin`; Recap; estudio; podcasts; sin internet; importar de Spotify; pasar playlists a Spotify / YT Music. No renombrar el subdominio workers.dev (lo usan las apps antiguas).
- **0.15, fase 2 programada (sin commit aún; plan COMPLETADO, revisor APROBADO, `check`, `test:e2e` y `v15_youtube.py` en verde):** arreglados los 4 MEDIO de la fase 1; D1 «Bajar otra vez» (`downloads/health.ts`, `stores/repair.ts`, endpoint PUT de audio) y D2 YouTube roto (`engineRecovery*.ts`, canal nightly en `DownloaderPlugin.java`). Falta probar en Android real.
- **0.15, fase 1 programada y commiteada en `main` (`16e7d7b`, sin push, 2026-12-18; plan en `docs/plan/PLAN.md`, revisor APROBADO, `check` y `test:e2e` en verde):** copia en archivo (`apps/web/src/backup/`, `stores/backup.ts`, `components/backup/`) y asistente «Música en otro dispositivo» (`components/otherDevice/`, `pairNeedsAddress` en `stores/setup.ts`), con ayuda eu/es/en.

## Siguiente

- Hacer push y publicar la 0.15 (la 0.14.1 con arreglos ya en `main` sigue sin publicar). Orden: `hub:migrate:remote` si hace falta, `deploy:hub` (causa `youtube_changed`), `deploy` web; antes del tag, `gh workflow run android.yml --ref main` (cambia Java: canal nightly, puede que `_NIGHTLY` no exista en youtubedl-android 0.18.1). Los amigos con Cloudflare deben actualizar su Worker (endpoint nuevo `PUT /api/ingest/tracks/:id/audio`).
- Mejoras solo diseñadas (0.16) en `PLAN.md` (D1-D4): 5 letras con LRCLIB (actualizar `PRIVACY.md`), 6 Android Auto (+ artículo «Fuentes desconocidas»). 0.16 = 5-6.
- MEDIO sin corregir (fase 2): `catch {}` de `updateEngine` en `engineRecoveryRunner.ts` sin registrar; `import()` dinámico de `serverUpdate` en `save.ts` ineficaz; archivo huérfano en Drive si falla `change()` al sustituir audio; `repairAll` quita el aviso aunque el guardado falle.
- Andoni, probar: «Todo sincronizado» con Drive en dos dispositivos reales; restaurar una copia en el móvil (ahora / luego / solo wifi); CSV de la 0.14.0 con TuneMyMusic; enlace de Spotify con canciones desmarcadas; bucle login/profile de la llave de Cloudflare; aviso de dirección nueva en pantalla.
- Andoni: autorizar `https://aske-stream.pages.dev` en Google Cloud (Drive); pasar `.secrets/admin-key` a su gestor de contraseñas; subir `docs/media/social-preview.png` en GitHub.

## Decisiones tomadas

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare tope 10 GB, playlists de 1000. Más de 95 MB van a `local-extras`.
- Spotify sin login ni API oficial; el enlace lee 100 canciones. Estadísticas con un solo Sí/No, solo escuchas posteriores.
- Copia en archivo: solo listas, me gusta y enlaces; restaurar junta y nunca borra; canciones de archivos importados = «no recuperables» (sin buscar en YouTube); la web solo avisa de lo que hay que bajar en el móvil.
- «Todo sincronizado» con Drive = misma cuenta de Google, sin Cloudflare; con Cloudflare siempre se empareja con la dirección del otro dispositivo (`pages.dev` es el Worker de Andoni).

## Problemas conocidos

- `v5`, `v7` y `v9_095` (tests de navegador) se bloquean con el aviso de estadísticas.
- Importador, MEDIO: `maybeTruncated` tras sanear; «Traer las nuevas» pierde lo que pasa de 1000; aviso de partición suma mal.
- Seguridad, BAJO: redirecciones de `spotify.link` sin validar; sanear en cliente lo del Hub; tope al HTML del embed; zip con offsets repetidos.
- CSV compartidos en Android 7-9 no se borran de `cache/exports`. `nothingToPlay` dice «Sin internet» con red. La pista `ref`/`since` puede borrar una canción del mismo vídeo en 10 min.
- La caché sin conexión puede guardar canciones de playlists ocultas. Apps ≤ 0.9.7 no ocultan playlists.
