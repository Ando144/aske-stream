# Estado del proyecto

Actualizado: 2026-12-18

## Hecho

- **Hasta v0.16.2 (publicada):** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube con recuperación; Hub y `/admin`; Recap; estudio; podcasts; sin internet; importar de Spotify; copia y «Música en otro dispositivo»; letras con LRCLIB; Android Auto; «Conectar con mi móvil» por QR. No renombrar el subdominio workers.dev (lo usan las apps antiguas).
- **Sin publicar (en `main`, subido; CI de Android compila y firma el APK, sin tag):** arreglo de todos los fallos conocidos (letras con consenso y cabecera `Lrclib-Client`, Android Auto que intenta abrir la app o avisa, MEDIO, importador con desborde a «Nombre · N+1», seguridad BAJO, tests de navegador); motor de reserva de YouTube con varios clientes (silencioso; si fallan todos, texto claro); enlaces de SoundCloud y Bandcamp (pegar o compartir; solo en el móvil; con Worker viejo pide actualizar el servidor). Revisor APROBADO; `check` en verde.

## En curso / siguiente

- Publicar como v0.17.0: subir versión en los 7 `package.json` y lock, `docs/releases/v0.17.0.md`, desplegar (Hub si cambió, `npm run deploy`) y tag.
- Al publicar: `npm run db:migrate:remote` (migración 0010, tabla `tracks`) antes de desplegar; `AUDIO_SITES_MIN_SERVER` = 0.17.0 exige esa versión.
- Probar en Android real: SoundCloud, Bandcamp, motor de reserva, Android Auto (coche o DHU), QR, «Bajar otra vez», Drive en dos dispositivos, restaurar copia, «Sin internet» con red.
- Ideas aprobadas, **sin empezar** (antes, preguntas de aclaración): normalización de volumen, ecualizador y transición suave; widget de Android; cola «parecidas a esta»; Cloudflare viejo (esconder lo nuevo, mover al Hub lo que no necesite el Worker); letra a pantalla completa.
- Andoni: autorizar `https://aske-stream.pages.dev` en Google Cloud (Drive); guardar `.secrets/admin-key` en su gestor (valorar cambiarla); subir `docs/media/social-preview.png`.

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
