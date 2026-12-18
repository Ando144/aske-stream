# Estado del proyecto

Actualizado: 2026-12-18

## Hecho

- **Hasta v0.14.0:** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube; Hub y `/admin`; Recap; estudio; podcasts; sin internet; importar de Spotify. No renombrar el subdominio workers.dev (lo usan las apps antiguas).
- **0.15 y 0.16.0:** copia en archivo y asistente «Música en otro dispositivo»; «Bajar otra vez»; YouTube roto con recuperación automática; letras con LRCLIB; Android Auto.
- **0.16.1:** letras sin saltos de pantalla, sin caja si no hay letra, y descarta versiones con tiempos pasados del final (caché de letras con `LYRICS_MATCHER_VERSION`).
- **0.16.2 (tag `v0.16.2`, `main` subido, Hub y web desplegados con migración 0009):** botones que caben en el móvil; se quita el panel suelto «Vincular otro dispositivo»; **«Conectar con mi móvil»** (la web muestra un QR, el móvil Android lo escanea y manda cifrado la dirección y un código de un solo uso por `/hub/v1/device-links`, 5 min). Revisor APROBADO; `check` en verde.

## En curso / siguiente

- Comprobar que el CI de `v0.16.2` publicó el APK (`gh run list --workflow=android.yml`).
- Andoni, probar en Android real: el QR «Conectar con mi móvil», Android Auto, «Bajar otra vez», Drive en dos dispositivos, restaurar copia.
- Ideas aprobadas, **sin empezar** (antes, hacer a Andoni las preguntas de aclaración):
  - reproducción: normalización de volumen, ecualizador y transición suave; widget de Android; cola «parecidas a esta» desde la propia biblioteca;
  - si YouTube falla: motor de reserva con varios clientes (sin avisar salvo que todos fallen) y enlaces de SoundCloud y Bandcamp;
  - Cloudflare de los amigos: con Worker viejo la app sigue y esconde lo nuevo («Necesita actualizar tu servidor»); mover al Hub o a la app lo que no necesite el Worker.
- Antes de más funciones: pruebas reales en móvil y limpiar «Problemas conocidos».
- Andoni: autorizar `https://aske-stream.pages.dev` en Google Cloud (Drive); guardar `.secrets/admin-key` en su gestor (se mostró en una sesión; valorar cambiarla); subir `docs/media/social-preview.png`.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare 10 GB, playlists de 1000 — límites del plan gratuito y no perder calidad.
- Estadísticas con un solo Sí/No — RGPD, desactivadas por defecto.
- QR «Conectar con mi móvil» por el Hub, cifrado de extremo a extremo, solo código de un solo uso (nunca la clave maestra), sin confirmación en el móvil, solo web — simple y sin exponer la clave.
- Descartado: ver y controlar dónde suena (estilo Spotify Connect); actualizar el Worker solo con llave permanente — poco valor o riesgo de seguridad.
- Letras: solo se envían título, artista, álbum y duración; nunca para podcasts ni radio.

## Problemas conocidos

- Letras: sin letra en muchas canciones de YouTube con títulos raros; una versión desfasada que cabe en la duración no se detecta; sin cabecera `Lrclib-Client`; letra a pantalla completa no hecha.
- Android Auto: con la app cerrada el coche muestra «Abre Aske Stream en el móvil».
- MEDIO: `catch {}` de `updateEngine` sin registrar; `import()` dinámico de `serverUpdate` en `save.ts` ineficaz; archivo huérfano en Drive si falla `change()`; `repairAll` quita el aviso aunque falle el guardado.
- Importador: `maybeTruncated` tras sanear; «Traer las nuevas» pierde lo que pasa de 1000; aviso de partición suma mal.
- Seguridad, BAJO: redirecciones de `spotify.link`; sanear en cliente lo del Hub; tope al HTML del embed; zip con offsets repetidos.
- `v5`, `v7` y `v9_095` (navegador) se bloquean con el aviso de estadísticas; CSV en Android 7-9 no se borran de `cache/exports`; `nothingToPlay` dice «Sin internet» con red; la pista `ref`/`since` puede borrar una canción del mismo vídeo en 10 min; la caché sin conexión puede guardar canciones de playlists ocultas.
