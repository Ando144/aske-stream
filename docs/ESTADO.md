# Estado del proyecto

Actualizado: 2026-12-16

## Hecho

- **Hasta v0.9.5:** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube y «Compartir → Aske Stream»; ayuda eu/es/en; copia; QR; Hub (playlists compartidas, Jam, grupos, Enviar); estadísticas y Recap; modo estudio; podcasts; aleatorio fijo; gestos; portadas en todas partes.
- **v0.9.6 (publicada):** cancelar borra solo lo propio, un solo aviso al compartir, flechas en el modo estudio, título de Biblioteca entero a 390 px, límite de foto en el Hub.
- **v0.9.7 (publicada):** animación del logo al arrancar (web y Android), aprobada por Andoni, y arreglados los cuatro fallos de la v0.9.6. Notas en `docs/releases/v0.9.7.md`.
- **v0.10.0 (lista, sin publicar):** reproducción sin internet, cola que se mantiene, playlists fuera de la biblioteca, permiso único «Estadísticas» (Recap y envío anónimo), panel `/admin` en el Hub y resueltos los pendientes MEDIO de la revisión v0.9.7. Notas en `docs/releases/v0.10.0.md`; pasos de publicación en `docs/plan/PLAN.md`.
- **Documentación (publicada en `main`):** README en/es/eu, imágenes (`npm run docs:media`), API, arquitectura, ADR, guías, archivos de comunidad, `docs:check`, cobertura en CI y Dependabot. Revisión aprobada.

## En curso / siguiente

- **Documentación:** Andoni revisa en GitHub README, diagramas y euskera, y sube a mano la imagen social (`docs/media/social-preview.png`, Settings → General). Pendiente aparte: actualizar ando144.github.io.
- **Andoni, probar v0.10.0:** modo avión con una canción en streaming que también está en la caché; matar la app y reabrirla sin red; ocultar una playlist y verlo en dos dispositivos; actualizar desde v0.9.7 con el Recap encendido (debe salir la pregunta y no enviarse nada hasta aceptar); aceptar y después borrar las estadísticas; compartir con grupos sin el permiso de estadísticas; abrir `/admin`.
- **Andoni, probar v0.9.7** (los amigos con Cloudflare deben actualizar su servidor desde la app): la animación en un móvil real (arranque normal y lento, sin icono nativo antes en el APK, sin tirones); cancelar mientras se guarda en Drive sin internet y volver a conectar; cancelar con un servidor de Cloudflare antiguo y actualizarlo después.
- **Andoni, probar v0.9.6 y v0.9.5:** cancelar descargas mientras se guardan, «Reintentar», compartir desde YouTube y YouTube Music (app cerrada y abierta), «Cargar más», deslizar reproductores y filas.
- **Andoni, probar v0.9.4 en dos móviles:** salto remoto (también con la pantalla del anfitrión apagada), barra de la Jam, «Nombre y foto» desde quien no creó el grupo, guardar en modo avión, vista previa al unirse, «Seleccionar» en carpetas, Ordenar con teclado y modo estudio. **v0.9.3:** descargas atascadas y podcast de más de 2 h sin conexión; VERIFICAR memoria con audios de 120-200 MB y subidas de 80-95 MB. Corte de música: 30-60 min con pantalla apagada y modo avión 1-2 min (debe volver en ≤ 10 s); si falla, `adb logcat | findstr aske-stall`.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare tope 10 GB, playlists de 1000; estadísticas solo con permiso (RGPD). Aleatorio: orden fijo por semilla; solo «Barajar de nuevo» lo cambia. Serie de podcast = `album` (evita migraciones). Más de 95 MB (o 30-95 MB tras 2 fallos) van a `local-extras`; nada debe bloquear la cola.
- Jam: saltan todos, sin confirmación, 1 cada 2 s; ejecuta el anfitrión — así lo eligió Andoni. Grupos: cualquiera cambia nombre y foto; las tarjetas solo cuentan a quien comparte (RGPD).
- Cada subida a Cloudflare lleva un `uploadId` (se renueva al reintentar) y cancelar borra solo ese — nunca tocar música ajena. Con un Worker antiguo la cancelación queda pendiente y, al actualizarlo, lleva la pista `ref`/`since` (mismo vídeo de YouTube, sin `uploadId`, creado desde 10 min antes de empezar a guardar); se descarta si esa canción se vuelve a guardar o sale repetida — aprobado por Andoni.
- Dependabot no propone versiones mayores de `@types/node` (deben seguir al Node mínimo, el 22) ni de `gradle-wrapper` (se actualiza a mano junto al plugin de Android y Capacitor). La CI de las PR no compila Android: antes de aceptar una de Gradle, compilar el APK.
- La animación de arranque es igual aunque el móvil tenga «Reducir movimiento» — elegido por Andoni.

## Problemas conocidos

- Riesgo asumido de la pista `ref`/`since`: con el margen de 10 min puede borrar una canción sin `upload_id` del mismo vídeo creada por otra vía (copia a Cloudflare, `tools/ingest` o una app antigua).
- En Safari anterior a 16.4 la animación no tiene ecualizador. La PWA instalada en Android muestra antes su propio icono (no se puede quitar desde la web).
- Riesgos asumidos de la v0.10.0:
  - Quien tenía el Recap y responde «No» deja de verlo y grabarlo, pero su historial se queda en el móvil (no se envía); lo recupera si dice «Sí» o lo borra en Ajustes.
  - Quien comparte con grupos y dice «No» a Estadísticas sigue grabando el historial en su móvil, sin Recap ni envío anónimo.
  - «Usuario N» es por instalación: móvil y ordenador cuentan como dos, y quien borra y vuelve a aceptar es uno nuevo. Las cifras solo incluyen a quien acepta.
  - Los títulos y artistas de lo más escuchado llegan al Hub con seudónimo. El contador de fallos no lleva títulos.
  - La caché sin conexión puede seguir guardando canciones de playlists ocultas si se escuchan.
  - Las apps ≤ 0.9.7 muestran todas las canciones de las playlists ocultas, pero no borran la marca.
