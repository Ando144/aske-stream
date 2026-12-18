# Estado del proyecto

Actualizado: 2026-12-18

## Hecho

- **Hasta v0.17.0 (con motor de reserva de YouTube y SoundCloud/Bandcamp solo móvil; publicada: web, Hub, migración 0010, tag y APK en GitHub Releases):** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube con recuperación; Hub y `/admin`; Recap; estudio; podcasts; sin internet; importar de Spotify; copia y «Música en otro dispositivo»; letras con LRCLIB; Android Auto; «Conectar con mi móvil» por QR. No renombrar el subdominio workers.dev (lo usan las apps antiguas).
- **Fase 13, commit 16ce4ec, sin subir ni publicar:** igualar el volumen (se mide al reproducir canciones ya guardadas en el móvil, activado de serie) y transición suave entre canciones (0 a 12 s, desactivada de serie). Ecualizador descartado por Andoni: aporta poco.

## En curso / siguiente

- Fase 13: `v17_audio.py` ya pasa (en Linux con un venv temporal de Playwright). Encontró y arregló la CSP, que bloqueaba medir el volumen (`connect-src` sin `blob:`). Falta probar en Android el fundido con la pantalla apagada. **No se publica sola**: va junto con la fase 14 en una sola versión; las pruebas en Android se hacen al final.
- **Fase 14, cola «parecidas a esta» (decidida, sin código):** botón en la cola, como el de Spotify, que mezcla tus canciones con sugeridas. Las sugeridas salen de la biblioteca (artista, álbum, playlists en común, lo que se escucha seguido) y de los relacionados de YouTube, sin analizar audio. Se intercala una sugerida cada 2 o 3 canciones, **máximo 10 en total** (para no descargar de más). Las de YouTube se descargan solas al acercarse su turno (solo Android). Se marcan solo con una chispa ámbar, con portada o miniatura al lado y un consejo de pantalla que explique la chispa.
- Probar en Android real: SoundCloud, Bandcamp, motor de reserva, Android Auto (coche o DHU), QR, «Bajar otra vez», Drive en dos dispositivos, restaurar copia, «Sin internet» con red.
- Ideas aprobadas, **sin empezar** (antes, preguntas de aclaración): widget de Android; Cloudflare viejo (esconder lo nuevo, mover al Hub lo que no necesite el Worker); letra a pantalla completa.
- Andoni: guardar `.secrets/admin-key` en su gestor (valorar cambiarla); subir `docs/media/social-preview.png`.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare 10 GB, playlists de 1000 — límites del plan gratuito y no perder calidad.
- Estadísticas con un solo Sí/No (RGPD, desactivadas por defecto); QR por el Hub, cifrado, solo código de un solo uso, solo web.
- Motor de reserva en Java (funciona con la app cerrada); SoundCloud/Bandcamp solo con lista blanca de dominios, sin listas ni álbumes y sin «Enviar al móvil» desde la web.
- Con Worker viejo, SoundCloud/Bandcamp no se guardan como `file`: se pide actualizar.
- Descartado: ver y controlar dónde suena (Spotify Connect); actualizar el Worker solo con llave permanente.
- Volumen parejo: el `<audio>` principal no pasa por Web Audio (rompería el segundo plano en Android y la radio); se mide una copia con `OfflineAudioContext`, solo blobs locales y sin descargar nada para medir.
- Letras: solo título, artista, álbum y duración; nunca podcasts ni radio.

## Problemas conocidos

- Ninguno abierto salvo lo que salga de las pruebas en móvil.
- Quien escuche casi todo por internet notará poco el volumen parejo hasta que se llene la caché.
