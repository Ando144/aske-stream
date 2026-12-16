# PLAN: Importar playlists de Spotify (v0.12.0)

Fecha: 2026-12-16 · Estado: PENDIENTE DE APROBAR

## Objetivo

Quitar el muro de entrada a quien viene de Spotify: traer sus playlists sin pasar por YouTube Music.

## Decidido con Andoni

- Entrada por **enlace** de playlist pública y por **CSV o zip de Exportify** (playlists largas y «Me gusta»).
- **Revisar solo las dudosas**: 3 candidatas por canción, elegir una o saltarla.
- **Android** hace todo; la **web** prepara la lista y la manda al móvil.
- Si la canción **ya está en la biblioteca, se reutiliza**.
- Acceso: **bienvenida** («¿Vienes de Spotify?»), pantalla **Descargar** y **Compartir → Aske Stream**.
- **Varias playlists** de una vez, en cola.
- Botón **«Traer las nuevas»**: baja solo lo que falta, nunca borra.
- Canciones no encontradas: **lista final con botón de buscar a mano**.
- Sale en la **0.12.0**, junto con el envío de estadísticas a los 15 min (ya hecho en local). No se publica 0.11.2.

## Requisito principal: llevar al usuario de la mano

Pedido por Andoni. Manda sobre cualquier atajo de diseño, y el revisor lo comprueba pantalla por pantalla: una tarea de UI que funcione pero no se entienda **no está terminada**.

Persona de referencia: alguien sin perfil técnico, que nunca ha usado Aske Stream, no sabe qué es un CSV y viene de Spotify con el móvil en la mano.

- **Asistente por pasos**, una sola decisión por pantalla, con «Paso X de Y» y siempre se puede volver atrás.
- **Tutorial ilustrado dentro del propio flujo**, justo donde se necesita (no solo en Ayuda): cómo copiar el enlace de una playlist en Spotify, cómo hacerla pública y cómo sacar el archivo con Exportify, incluidos los «Me gusta». Se puede saltar y se puede volver a ver.
- **Un camino por defecto.** Se empieza por el enlace; el archivo se ofrece solo cuando hace falta («tiene más de 100 canciones», «quiero mis Me gusta», «el enlace no funciona»). Sin jerga: «archivo de tus playlists», no «CSV».
- **Siempre se ve qué está pasando y cuánto queda**: «Buscando 23 de 80», y si se puede salir de la app mientras tanto.
- **La revisión de dudosas se explica sola**: por qué se pregunta, poder escuchar cada candidata antes de elegir y un «No lo sé, sáltala».
- **Ningún error sin salida**: cada uno dice qué ha pasado y trae el botón para arreglarlo. Si la playlist es privada, enseña cómo hacerla pública; si hay 100 canciones justas, avisa de que pueden faltar y lleva al archivo.
- **Final claro**: qué se ha traído, qué falta, qué hacer con lo que falta y un botón para escuchar la playlist.
- **En la web**, explica paso a paso cómo recibirla en el móvil, incluido instalar o actualizar la app.

## Arquitectura

- **Todo acaba en el mismo formato.** Enlace y CSV producen `SourcePlaylist { name, sourceUrl?, tracks: { title, artists, durationMs }[] }`. De ahí en adelante no se sabe de dónde vino.
- **La búsqueda se hace en el móvil** con `searchOnPhone`. No pasa por el Hub (60 búsquedas cada 10 min), con 2-3 búsquedas en paralelo como mucho.
- **Leer el enlace:** en Android con `CapacitorHttp` sobre `open.spotify.com/embed/playlist/{id}`; en la web a través del Hub (CORS), con el id validado y sin aceptar URLs arbitrarias.
- **La web no empareja.** Manda `SourcePlaylist` al móvil con un tipo nuevo de envío; el emparejamiento y la revisión ocurren en el móvil. Si el móvil tiene una app antigua, se le dice que la actualice.
- **«Traer las nuevas» sin migraciones.** El origen (`playlistId → sourceUrl + pistas ya tratadas`) se guarda en el móvil que importó. No cambia `Playlist`, ni D1, ni el documento de Drive, ni los Workers de cada amigo. Límite asumido: el botón sale solo en ese móvil.
- **La descarga no se toca.** Con los vídeos elegidos se llama a `useDownloads.enqueue` con `playlistName`, como hoy.
- **Spotify puede cerrar la lectura del enlace.** El lector está aislado en un módulo; si falla, el error ofrece el CSV.

## Tareas

### Grupo A: lógica pura, en paralelo

- **T1. Leer la página de Spotify.** `packages/shared/src/spotify/link.ts`: reconocer enlaces (también `spotify.link` y con `?si=`) y parsear `__NEXT_DATA__` a `SourcePlaylist`. Tests con HTML de ejemplo, playlist vacía, privada y formato cambiado.
- **T2. Leer Exportify.** `packages/shared/src/spotify/csv.ts`: CSV con comillas, comas y saltos de línea; zip con varios CSV. Límites de tamaño y de filas. Tests.
- **T3. Emparejar.** `packages/shared/src/spotify/match.ts`: puntuar resultados por título, artista y duración; penalizar live, remix, cover, karaoke, sped up salvo que estén en el original. Devuelve `sure`, `doubtful` (top 3) o `missing`. Tests con casos reales, incluidos acentos y títulos en euskera.
- **T4. Reutilizar lo que ya hay.** `packages/shared/src/spotify/library.ts`: encontrar en la biblioteca por título + artista normalizados y duración parecida. Tests.

### Grupo B: estado y conexiones (tras A)

- **T5. Store del importador** en `apps/web/src/stores/spotifyImport.ts`: cola de playlists, progreso, cancelar, reanudar si se cierra la app, y paso a `useDownloads`. Respetar el tope de 1000 canciones por playlist.
- **T6. Ruta del Hub** `GET /hub/v1/spotify/playlist/:id` con límite por IP, timeout y tope de tamaño. Tests.
- **T7. Envío web → móvil**: tipo nuevo de envío en el Hub y en `stores/parcel.ts`, compatible con apps antiguas. Tests.
- **T8. «Traer las nuevas»**: guardar el origen y calcular solo lo que falta. Tests.

### Grupo C: pantallas (tras B)

- **T9. Pantalla de importar**: pegar enlaces o elegir archivo, progreso, revisión de dudosas, lista de no encontradas. Ninguna canción sin imagen al lado. Textos en es, en y eu.
- **T10. Accesos**: bienvenida, Descargar, Compartir → Aske Stream y «Traer las nuevas» en el menú de la playlist.
- **T11. Ayuda**: artículo en eu/es/en, con cómo hacer pública una playlist y cómo sacar el CSV. Errores en lenguaje sencillo (playlist privada, sin red, Spotify ha cambiado).

### Grupo D: cierre

- **T12.** `npm run check`, `npm run test:e2e` y test de navegador en modo `fakenative` del flujo completo.
- **T13.** Revisión de código y de seguridad (entra contenido de terceros: HTML, CSV y zip).
- **T14.** APK de prueba para que Andoni lo pruebe **con sus playlists reales antes de publicar**.
- **T15.** Solo con el visto bueno: versión 0.12.0, notas (incluyendo lo de `docs/releases/v0.11.2.md`, que se borra), migraciones o deploy del Hub si hacen falta, web, tag y APK.

## Fuera de esta versión

- Login con Spotify (su API lo limita a 5 usuarios).
- Sincronización automática.
- Álbumes y artistas seguidos.
- Descargar en iPhone.
