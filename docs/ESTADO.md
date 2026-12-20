# Estado del proyecto

Actualizado: 2026-12-19

## Hecho

- **Hasta v0.17.0 (publicada: web, Hub, migración 0010, tag y APK):** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube con recuperación y motor de reserva; SoundCloud/Bandcamp solo móvil; Hub y `/admin`; Recap; estudio; podcasts; sin internet; importar de Spotify; copia y «Música en otro dispositivo»; letras con LRCLIB; Android Auto; «Conectar con mi móvil» por QR. No renombrar el subdominio workers.dev (lo usan las apps antiguas).
- **v0.18.0 (tag y APK publicados el 2026-12-19):** fase 13, volumen parejo (activado de serie) y transición suave de 0 a 12 s (desactivada de serie); y la primera versión de las «parecidas a esta» (fase 14).
- **v0.19.0 (tag y APK publicados el 2026-12-19; la web NO se ha desplegado):**
  - Parecidas, ahora solo canciones nuevas por defecto (interruptor en Ajustes, solo Android, para incluir las tuyas).
  - Una sugerida aún sin descargar espera con «Preparando esta canción…» en vez de saltarse.
  - Reposición automática cuando quedan 2 o menos por sonar.
  - Fase 15, Cloudflare viejo: con un Worker sin actualizar se esconde lo que no funciona, un cartel avisa una vez por novedad y Ajustes → Tu servidor lo detalla (ayuda `cloudflare-old`). En la web, con Worker anterior a la 0.9.5, la búsqueda va por el Hub (explicado en `docs/PRIVACY.md`). Sin cambios en `apps/api` ni en el Hub.

## En curso / siguiente

- Desplegar la web con `npm run deploy` (el Hub no cambió: sin `deploy:hub` ni migración).
- Probar en Android real: parecidas nuevas (espera, reposición), fundido con la pantalla apagada, Cloudflare viejo de verdad, SoundCloud, Bandcamp, motor de reserva, Android Auto, QR, «Bajar otra vez», Drive en dos dispositivos, restaurar copia, «Sin internet» con red.
- Ideas aprobadas, **sin empezar** (antes, preguntas de aclaración): widget de Android.
- Medios de la revisión de la fase 15, sin arreglar: el cartel vuelve si la lista de lo que falta solo se acorta; el artículo `cloudflare-update` aún cita el cartel viejo y quedan claves `serverUpdate.banner` y `serverUpdate.outdated` sin uso; falta el test de `pickSearchRoute` sin Cloudflare ni Hub.
- Andoni: guardar `.secrets/admin-key` en su gestor (valorar cambiarla); subir `docs/media/social-preview.png`.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare 10 GB, playlists de 1000 — límites del plan gratuito y no perder calidad.
- Estadísticas con un solo Sí/No (RGPD, desactivadas por defecto); QR por el Hub, cifrado, solo código de un solo uso, solo web.
- Motor de reserva en Java; SoundCloud/Bandcamp solo con lista blanca de dominios y sin «Enviar al móvil» desde la web.
- Volumen parejo: el `<audio>` principal no pasa por Web Audio (rompería el segundo plano y la radio); se mide una copia con `OfflineAudioContext`.
- Letras: solo título, artista, álbum y duración; nunca podcasts ni radio.
- Parecidas: reposición perezosa (1 a 3 llamadas cada ~25 canciones) y no rellenar toda la cola, para no arriesgar límites de YouTube ni batería.
- Cloudflare viejo: se oculta lo que no funciona y hay un solo aviso, sin botones muertos; lo único que pasa al Hub es «Cargar más» de la búsqueda web; no se esconde nada anterior a la 0.6.0 (nadie tiene un Worker así).
- Descartados: Spotify Connect; actualizar el Worker solo con llave permanente; ecualizador; letra a pantalla completa.
- Una versión ya publicada no se retagea: lo nuevo va en una versión nueva.

## Problemas conocidos

- La reposición puede no encontrar nada si las canciones de partida ya no dan relacionadas nuevas en YouTube; solo se ve en el móvil.
- Si «Añadir parecidas» bloquea una reposición, esta no se reevalúa hasta el siguiente cambio de canción.
- Quien escuche casi todo por internet notará poco el volumen parejo hasta que se llene la caché.
