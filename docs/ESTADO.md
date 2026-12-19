# Estado del proyecto

Actualizado: 2026-12-19

## Hecho

- **Hasta v0.17.0 (con motor de reserva de YouTube y SoundCloud/Bandcamp solo móvil; publicada: web, Hub, migración 0010, tag y APK en GitHub Releases):** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube con recuperación; Hub y `/admin`; Recap; estudio; podcasts; sin internet; importar de Spotify; copia y «Música en otro dispositivo»; letras con LRCLIB; Android Auto; «Conectar con mi móvil» por QR. No renombrar el subdominio workers.dev (lo usan las apps antiguas).
- **v0.18.0 (publicada: tag y APK en GitHub Releases, 2026-12-19):** fase 13, igualar el volumen (se mide al reproducir canciones ya guardadas en el móvil, activado de serie) y transición suave entre canciones (0 a 12 s, desactivada de serie). Ecualizador descartado por Andoni: aporta poco. Y la primera versión de las «parecidas a esta» (fase 14).

## En curso / siguiente

- Fase 13: `v17_audio.py` ya pasa (en Linux con un venv temporal de Playwright). Encontró y arregló la CSP, que bloqueaba medir el volumen (`connect-src` sin `blob:`). Falta probar en Android el fundido con la pantalla apagada. Salió en la v0.18.0 sin esa prueba en Android.
- **Fase 14, cola «parecidas a esta», con la mejora de «solo nuevas», subida y lista para la v0.19.0 (sin publicar):** botón «Añadir parecidas» en la cola (solo Android). Por defecto trae solo canciones nuevas de los relacionados de YouTube (nada que ya tengas ni hayas oído); un interruptor en Ajustes («incluir también tus canciones») las mezcla con las tuyas. Máximo 10, intercaladas, con una chispa ámbar. Si tocas una sugerida que aún no se ha descargado, se ve «Preparando…» y suena al terminar (antes se saltaba); si falla, avisa y pasa a otra. Al quedar 2 o menos por sonar, se añaden más solas. Se borran 15 minutos después de sonar; «Guardar en mi música» las baja como descarga normal. `v18_similar.py` pasa (incluye espera, fallo, reposición e interruptor). Falta probarla en Android real. **Va junto con la fase 13 en una sola versión.**
- **Fase 15, Cloudflare viejo, hecha, subida y lista para la v0.19.0 (sin publicar):** con un Worker sin actualizar la app esconde lo que no puede hacer (cancelar subidas, «Sacar de la biblioteca principal», «Bajar otra vez», SoundCloud/Bandcamp con una frase que lleva a Ajustes, vincular por QR). Un cartel avisa una vez por cada novedad que falte; **Ajustes → Tu servidor** lista lo que falta y abre la ayuda `cloudflare-old`. En la web, con Worker anterior a la 0.9.5, la búsqueda de canciones y vídeos (y «Cargar más») va por el Hub; está explicado en `docs/PRIVACY.md`. Sin cambios en `apps/api` ni en el Hub. `v19_old_worker.py` (móvil y `--web`) pasa con un Worker viejo simulado.
- Probar en Android real: SoundCloud, Bandcamp, motor de reserva, Android Auto (coche o DHU), QR, «Bajar otra vez», Drive en dos dispositivos, restaurar copia, «Sin internet» con red.
- Ideas aprobadas, **sin empezar** (antes, preguntas de aclaración): widget de Android. Letra a pantalla completa: descartada por Andoni.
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
