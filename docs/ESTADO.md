# Estado del proyecto

Actualizado: 2026-12-18

## Hecho

- **Hasta v0.17.0 (publicada: web, Hub, migración 0010, tag y APK en GitHub Releases):** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube con recuperación; Hub y `/admin`; Recap; estudio; podcasts; sin internet; importar de Spotify; copia y «Música en otro dispositivo»; letras con LRCLIB; Android Auto; «Conectar con mi móvil» por QR. No renombrar el subdominio workers.dev (lo usan las apps antiguas).
- **v0.17.0:** arreglo de fallos conocidos, motor de reserva de YouTube y enlaces de SoundCloud y Bandcamp (solo móvil).
- **Sin publicar:** igualar el volumen (se mide al reproducir canciones ya guardadas en el móvil, activado de serie) y transición suave entre canciones (0 a 12 s, desactivada de serie). Ecualizador descartado por decisión de Andoni: aporta poco. Test de navegador `v17_audio.py` escrito, pendiente de ejecutar.

## En curso / siguiente

- Probar en Android real: SoundCloud, Bandcamp, motor de reserva, Android Auto (coche o DHU), QR, «Bajar otra vez», Drive en dos dispositivos, restaurar copia, «Sin internet» con red.
- Ideas aprobadas, **sin empezar** (antes, preguntas de aclaración): widget de Android; cola «parecidas a esta»; Cloudflare viejo (esconder lo nuevo, mover al Hub lo que no necesite el Worker); letra a pantalla completa.
- Andoni: guardar `.secrets/admin-key` en su gestor (valorar cambiarla); subir `docs/media/social-preview.png`.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare 10 GB, playlists de 1000 — límites del plan gratuito y no perder calidad.
- Estadísticas con un solo Sí/No — RGPD, desactivadas por defecto.
- QR por el Hub, cifrado, solo código de un solo uso, solo web.
- Motor de reserva en Java (funciona con la app cerrada); SoundCloud/Bandcamp solo con lista blanca de dominios, sin listas ni álbumes y sin «Enviar al móvil» desde la web.
- Con Worker viejo, SoundCloud/Bandcamp no se guardan como `file`: se pide actualizar.
- Descartado: ver y controlar dónde suena (Spotify Connect); actualizar el Worker solo con llave permanente.
- Letras: solo título, artista, álbum y duración; nunca podcasts ni radio.

## Problemas conocidos

- Ninguno abierto salvo lo que salga de las pruebas en móvil.
