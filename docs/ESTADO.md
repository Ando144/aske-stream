# Estado del proyecto

Actualizado: 2026-12-18

## Hecho

- **Hasta v0.14.0:** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube; Hub y `/admin`; Recap; estudio; podcasts; sin internet; importar de Spotify; pasar playlists a Spotify / YT Music. No renombrar el subdominio workers.dev (lo usan las apps antiguas).
- **v0.16.0 etiquetada, subida y desplegada** (web y hub; sin migraciones nuevas). Incluye la 0.14.1, la 0.15 y la 0.16. `check`, `test:e2e` y `v15_youtube.py`/`v16_lyrics.py` en verde; revisor APROBADO; CI de Android compiló bien antes del tag.
  - 0.15: copia en archivo y asistente «Música en otro dispositivo»; «Bajar otra vez» (`downloads/health.ts`, `PUT /api/ingest/tracks/:id/audio`); YouTube roto con recuperación automática (`engineRecovery*.ts`, canal nightly).
  - 0.16: letras con LRCLIB (`lyrics/`, `stores/lyrics.ts`, ajuste «Mostrar letras», `PRIVACY.md`); Android Auto (`auto/`, `native/auto.ts`, `AskeAutoService`/`AskeAutoPlugin`/`AutoHub`, artículo «Fuentes desconocidas»).

## En curso / siguiente

- **Para la 0.16.2 (sin commitear):** arreglos de ancho en móvil (Copia de listas, «Música en otro dispositivo») y espacio de «Volver a mostrar consejos»; se quita el panel suelto «Vincular otro dispositivo» de Ajustes (queda dentro del asistente); **«Conectar con mi móvil»**: la web muestra un QR, el móvil (Android, ya en Cloudflare) lo escanea desde el asistente y le manda cifrado (ECDH P-256 + AES-GCM) la dirección y un código de un solo uso por un buzón del Hub (`/hub/v1/device-links`, migración 0009, 5 min). Falta probarlo en un móvil real. Antes de la web: `npm run hub:migrate:remote` y `npm run deploy:hub`.

- Comprobar que el CI del tag `v0.16.0` (`gh run list --workflow=android.yml`) publicó el APK en la release.
- Andoni, probar Android Auto en el coche o con el Desktop Head Unit (nadie lo ha probado de verdad; si la sesión doble falla, la alternativa es usar la del plugin `@capgo/capacitor-media-session`).
- Andoni, probar en Android real: «Bajar otra vez» y YouTube roto; «Todo sincronizado» con Drive en dos dispositivos; restaurar copia; CSV con TuneMyMusic; enlace de Spotify con canciones desmarcadas; bucle login/profile de la llave de Cloudflare; aviso de dirección nueva.
- Los amigos con Cloudflare deben actualizar su Worker (endpoint nuevo de «Bajar otra vez»).
- Andoni: autorizar `https://aske-stream.pages.dev` en Google Cloud (Drive); pasar `.secrets/admin-key` a su gestor de contraseñas; subir `docs/media/social-preview.png` en GitHub.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare tope 10 GB, playlists de 1000 — límites del plan gratuito y no perder calidad.
- Estadísticas con un solo Sí/No — RGPD, desactivadas por defecto.
- Copia en archivo: solo listas, me gusta y enlaces; restaurar nunca borra — evita perder datos.
- «Bajar otra vez» solo con prueba clara de rotura — un fallo de red no marca nada.
- yt-dlp: estable primero, nightly solo si falla; descargas en espera y reintento cada 12 h.
- Android Auto con sesión propia, solo para Android Auto — el plugin guarda la suya privada y solo existe mientras suena.
- Letras: se piden solo título, artista, álbum y duración, sin cabeceras propias (CORS); nunca para podcasts ni radio.

## Problemas conocidos

- 0.16: sin letra en muchas canciones de YouTube con títulos raros; con la app cerrada el coche muestra «Abre Aske Stream en el móvil»; sin cabecera `Lrclib-Client` (si LRCLIB la exige, añadirla con preflight CORS); letra a pantalla completa no hecha; el panel de letras no tiene test propio.
- MEDIO fase 2: `catch {}` de `updateEngine` sin registrar; `import()` dinámico de `serverUpdate` en `save.ts` ineficaz; archivo huérfano en Drive si falla `change()`; `repairAll` quita el aviso aunque el guardado falle.
- `v5`, `v7` y `v9_095` (navegador) se bloquean con el aviso de estadísticas.
- Importador, MEDIO: `maybeTruncated` tras sanear; «Traer las nuevas» pierde lo que pasa de 1000; aviso de partición suma mal.
- Seguridad, BAJO: redirecciones de `spotify.link`; sanear en cliente lo del Hub; tope al HTML del embed; zip con offsets repetidos.
- CSV compartidos en Android 7-9 no se borran de `cache/exports`; `nothingToPlay` dice «Sin internet» con red; la pista `ref`/`since` puede borrar una canción del mismo vídeo en 10 min; la caché sin conexión puede guardar canciones de playlists ocultas.
