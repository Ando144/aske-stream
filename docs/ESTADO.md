# Estado del proyecto

Actualizado: 2026-12-18

## Hecho

- **Hasta v0.14.0 (APK, web y Hub publicados):** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube; Hub y `/admin`; Recap; estudio; podcasts; sin internet; importar de Spotify; pasar playlists a Spotify / YT Music. No renombrar el subdominio workers.dev (lo usan las apps antiguas).
- **0.15 programada y commiteada en `main`, sin push** (fase 1 `16e7d7b`, fase 2 `6127a15`; plan COMPLETADO en `docs/plan/PLAN.md`, revisor APROBADO, `check`, `test:e2e` y `v15_youtube.py` en verde):
  - Fase 1: copia en archivo y asistente «Música en otro dispositivo».
  - Fase 2: arreglados los 4 MEDIO de la fase 1; «Bajar otra vez» (`downloads/health.ts`, `stores/repair.ts`, endpoint `PUT /api/ingest/tracks/:id/audio`); YouTube roto con recuperación automática (`engineRecovery*.ts`, canal nightly en `DownloaderPlugin.java`).

## En curso / siguiente

- Publicar la 0.15: `git push`, `gh workflow run android.yml --ref main` (cambia Java; puede que `_NIGHTLY` no exista en youtubedl-android 0.18.1), `deploy:hub` (causa `youtube_changed`), `deploy` web y tag. La 0.14.1 ya en `main` sigue sin publicar. Los amigos con Cloudflare deben actualizar su Worker.
- **0.16 programada, sin commit ni push** (plan COMPLETADO en `docs/plan/PLAN.md`; `check`, `test:e2e` y `v16_lyrics.py` en verde):
  - Letras con LRCLIB: `lyrics/` (lrc, lrclib, cache), `stores/lyrics.ts`, panel en el reproductor grande, ajuste «Mostrar letras», `PRIVACY.md` al día.
  - Android Auto: `native/auto.ts`, `auto/` (árbol y sincronización), `AskeAutoPlugin`/`AskeAutoService`/`AutoHub` en Java, artículo de ayuda con «Fuentes desconocidas».
  - Revisor: APROBADO tras formatear el plan. Pendiente: `gh workflow run android.yml --ref main` (el Java no se compila en local) y prueba de Andoni en coche o DHU.
- Andoni, probar en Android real: «Bajar otra vez» (misma playlist y me gusta) y YouTube roto; «Todo sincronizado» con Drive en dos dispositivos; restaurar copia (ahora / luego / solo wifi); CSV de la 0.14.0 con TuneMyMusic; enlace de Spotify con canciones desmarcadas; bucle login/profile de la llave de Cloudflare; aviso de dirección nueva.
- Andoni: autorizar `https://aske-stream.pages.dev` en Google Cloud (Drive); pasar `.secrets/admin-key` a su gestor de contraseñas; subir `docs/media/social-preview.png` en GitHub.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare tope 10 GB, playlists de 1000 — límites del plan gratuito y sin recodificar para no perder calidad.
- Estadísticas con un solo Sí/No — RGPD, desactivadas por defecto.
- Copia en archivo: solo listas, me gusta y enlaces; restaurar junta y nunca borra — evita perder datos.
- «Todo sincronizado» con Drive = misma cuenta de Google; con Cloudflare se empareja con la dirección del otro dispositivo.
- «Bajar otra vez» solo con prueba clara de rotura (archivo vacío, 404, papelera) — un fallo de red no marca nada.
- yt-dlp: estable primero, nightly solo si falla; si sigue fallando, descargas en espera y reintento cada 12 h — el nightly está menos probado.

## Problemas conocidos

- MEDIO 0.16: la letra no se recarga sola al volver la red; JSON inválido de LRCLIB deja «Buscando…»; el coche puede quedar en «Abre Aske Stream» si se conecta antes de que la web escuche (`auto/sync.ts`).
- 0.16: sin letra para muchas canciones de YouTube con títulos raros (LRCLIB); si Android cierra la app, el coche solo muestra «Abre Aske Stream en el móvil»; sin cabecera `Lrclib-Client` (si LRCLIB la exige, hay que añadirla con preflight CORS). La letra a pantalla completa no está hecha.
- MEDIO fase 2: `catch {}` de `updateEngine` en `engineRecoveryRunner.ts` sin registrar; `import()` dinámico de `serverUpdate` en `save.ts` ineficaz; archivo huérfano en Drive si falla `change()` al sustituir audio; `repairAll` quita el aviso aunque el guardado falle.
- `v5`, `v7` y `v9_095` (tests de navegador) se bloquean con el aviso de estadísticas.
- Importador, MEDIO: `maybeTruncated` tras sanear; «Traer las nuevas» pierde lo que pasa de 1000; aviso de partición suma mal.
- Seguridad, BAJO: redirecciones de `spotify.link` sin validar; sanear en cliente lo del Hub; tope al HTML del embed; zip con offsets repetidos.
- CSV compartidos en Android 7-9 no se borran de `cache/exports`. `nothingToPlay` dice «Sin internet» con red. La pista `ref`/`since` puede borrar una canción del mismo vídeo en 10 min.
- La caché sin conexión puede guardar canciones de playlists ocultas. Apps ≤ 0.9.7 no ocultan playlists.
