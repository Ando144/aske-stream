# PLAN: Guardar bien lo recomendado, mezcla sin tirón y compartir hacia fuera (fase 22, v0.26.0)

Fecha: 2026-12-30 · Estado: COMPLETADO

## Objetivo

Arreglar lo que falla al guardar una canción recomendada y preguntar en qué playlist va. Quitar el tirón de la mezcla y
la función de igualar el volumen. Que el modo estudio no corte la canción que suena. Poder pasar canciones y playlists a
gente sin Aske, con YouTube y Spotify. Queda lista la v0.26.0, **sin publicar ni desplegar**.

- **Parte 1, código:** grupo A (T1, T2, T3) y grupo B (T4, T5, T6).
- **Parte 2, comprobación y entrega:** grupo C (T7, T8).

Cada grupo depende del anterior. Commits, push, tag y despliegue los decide el usuario después.

## Diagnóstico

**Demostrado leyendo el código:**

- **El marcapáginas se apaga.** Al guardar, `KeepButton` (`MiniPlayer.tsx`) se pone `disabled`, y
  `styles.css:109` deja todo botón desactivado al 45 % de opacidad. El ámbar encendido se ve apagado.
- **Tarda en reaccionar.** `keep()` marca la canción después de `await enqueue(...)`, que pide el permiso de avisos y puede
  arrancar el motor de descargas.
- **Los tres puntos no hacen nada.** El reproductor abre el menú con el id temporal (`sg-…`), pero `TrackMenu` solo busca en
  la biblioteca, no la encuentra y no dibuja nada. Pasa con toda recomendada, guardada o no. Además `ui.trackMenu` queda
  puesto y se come una pulsación de Atrás.
- **No se arregla al acabar la descarga.** Guardar baja la canción otra vez y la guarda con otro id. La que suena sigue con
  `sg-…`, y nada une los dos ids hasta que se vuelve a poner desde la biblioteca.
- **A los 15 minutos de sonar se borra la copia temporal**, aunque esté guardada. Volver a ella la salta.
- **Si la descarga falla, el botón queda desactivado para siempre**: `keptAt` ya está puesto y no se puede reintentar.
- **Canción repetida:** si suena toda la biblioteca, la recién guardada entra también en «A continuación» con su id nuevo.
- **El corte de la mezcla.** `begin()` (`crossfadeTail.ts`) crea un segundo reproductor para la canción que acaba, llama a
  `play()` sin esperar y en el mismo instante pone a 0 el principal. Hasta que el segundo carga el archivo, salta al punto y
  suena, no se oye la canción. Además arranca en la posición de antes de cargar, así que repite un trocito.
- **El estudio cambia de canción** porque `start()` y `changeSource()` llaman siempre a `playTracks()`.
- **Compartir en la app de Android solo copia el enlace**: su navegador interno no tiene `navigator.share`.

**Supuesto, sin demostrar:**

- Que ese hueco sea exactamente el tirón que oye el usuario. Encaja en momento y síntoma, pero su duración no está medida.
- Que contribuya la medida del volumen, que descodifica la canción entera al empezar por primera vez. T1 la elimina.
- Que en la WebView de Android el segundo reproductor se pueda alinear a menos de 30 ms. Hay que oírlo en un móvil.

## Decisiones de arquitectura

- **Unir los dos ids al buscar, no cambiarlos en el reproductor** — `findTrack('sg-X')` devuelve la copia guardada si existe.
  Cambiar `currentId` a mitad de canción partiría estadísticas y gusto y dispararía el temporizador de dormir.
- **El estado del marcapáginas se calcula** de la biblioteca y de la cola de descargas, no de `keptAt`. Vale tras reiniciar
  y tras un fallo.
- **Mientras suena esa recomendada, el marcapáginas queda relleno y encendido**, sin pasar a corazón: un corazón vacío
  parecería que se ha apagado otra vez. «Me gusta» está en los tres puntos.
- **Playlist elegida antes de acabar la descarga: lista propia de pendientes** (`localStorage`). No se reutiliza
  `rememberImport`, porque coloca las canciones al principio y reordena la playlist del usuario.
- **Se sigue descargando de nuevo al guardar** — así pasa por la vía normal, igual en dispositivo, Drive y Cloudflare.
- **Mezcla: el segundo reproductor se prepara antes, en silencio, y se alinea.** Solo se baja el principal cuando el otro ya
  suena. Si no llega a tiempo, no hay mezcla y la canción acaba normal: nunca un corte.
- **Igualar el volumen: fuera sin migración.** El ajuste guardado se ignora. El almacén `loudness` de IndexedDB se queda
  vacío de uso y la base sigue en la versión 9. Las copias de seguridad y el servidor no guardan nada de esto. El fundido y
  la bajada del estudio usan `setFadeGain` y `setVolume`, que se quedan.
- **Estudio: `playTracks` gana `keepCurrent`** — cambia lo que viene detrás sin cargar nada. La cola del usuario ya suena
  antes que la lista.
- **«Música puesta» quiere decir que hay una canción cargada, sonando o en pausa** (decisión del usuario, 2026-12-30). Si está
  en pausa, al empezar se reanuda y la fuente elegida se encadena detrás de ella y de la cola, igual que si sonara.
- **Radio puesta:** «Seguir» la mantiene. Otra fuente la sustituye, porque una emisora no acaba nunca.
- **Compartir canción: enlaces normales, sin claves ni Hub.** Spotify es una búsqueda por título y artista y se dice así.
- **Botón de compartir de Android con un método propio** (`AskeNative.shareText`), sin dependencia nueva.
- **Hub: sin cambios de código ni migraciones.** Pero el Worker del Hub sirve la web de `apps/web/dist`: la página de lista
  compartida solo cambia para la gente **cuando se ejecute `npm run deploy:hub`**.
- **Canciones sin origen de YouTube:** siguen fuera del enlace de playlist (`HubSong` exige `videoId`) y se avisa de
  cuántas. Una a una sí se comparten, con una búsqueda en YouTube y en Spotify.

## Contratos (interfaces compartidas)

```ts
// lib/savedCopy.ts (T2). Pure; index by sourceRef cached in a WeakMap per `tracks` object.
export function savedCopyOf(
  id: string | null | undefined,
  tracks: Record<string, LocalTrack>,
): LocalTrack | undefined; // only for 'sg-' ids: library song with source 'youtube' and that video

// similar/keepStatus.ts (T2). Pure.
export type KeepStatus = 'none' | 'saving' | 'saved';
export function keepStatusOf(o: {
  videoId: string;
  saved: boolean;
  sending: boolean;
  jobs: readonly { videoId: string; status: JobStatus }[];
}): KeepStatus;
export function playingPlaylistId(
  context: PlayContext | null,
  playlists: readonly { id: string }[],
): string | null; // from path '/playlist/<id>', only if it still exists

// stores/similar.ts (T2)
keep(id: string): Promise<boolean>; // false: unknown song. No toast any more.

// stores/keep.ts (T2)
export interface PendingAdd { videoId: string; playlistId: string; at: number }
interface KeepState {
  sheet: { suggestionId: string } | null;
  sending: Record<string, true>; // by videoId, while keep() runs
  pending: PendingAdd[];
  init(): void;
  /** Bookmark: saves if needed and opens the sheet at once. */
  open(suggestionId: string): void;
  close(): void;
  /** Adds now if saved; otherwise when its download ends. */
  addTo(suggestionId: string, playlistId: string): Promise<void>;
  createAndAdd(suggestionId: string, name: string): Promise<void>;
}
export const useKeep; // zustand store
export function useKeepStatus(suggestionId: string | null): KeepStatus;

// components/player/usePlayingInfo.ts (T6): PlayingInfo gains
suggestionId: string | null; // the 'sg-' id in the player, even when trackId is the saved copy

// share/outLinks.ts (T3). Pure.
export interface SongToShare { title: string; artist: string; videoId?: string | null }
export interface OutLinks { youtube: string; youtubeIsSearch: boolean; spotify: string }
export function songOutLinks(song: SongToShare): OutLinks;
// share/shareOut.ts (T3)
export function shareOut(o: { text: string; url: string }): Promise<'shared' | 'copied' | 'dismissed'>;
// native/askeNative.ts (T3)
shareText(options: { text: string }): Promise<void>; // rejects 'invalid' or 'share_failed'
// stores/ui.ts (T3)
songShare: SongToShare | null; openSongShare(song: SongToShare): void; closeSongShare(): void;
// export/youtubeWatch.ts (T3)
export function watchLinksForIds(videoIds: readonly string[]): WatchLinks['links'];

// player/gain.ts after T1
effectiveVolume(userVol, fadeGain); initVolume; setUserVolume; setFadeGain; userVolume;

// player/types.ts (T5): playTracks options gain
keepCurrent?: boolean; // the loaded song goes on; `ids` come after it and after the queue
// study/session.ts (T5)
export type StudySource = { kind: 'keep' } | { kind: 'library' } | { kind: 'calm' } | { kind: 'playlist'; id: string };
```

## Tareas

### T1 · Quitar «Igualar el volumen» · Grupo A · Estado: HECHA

- Archivos (exclusivos), en `apps/web/`: `src/player/{normalizer,gain,crossfadeTail,radioEngine}.ts`, `src/stores/player.ts`,
  `src/audio/{analyze,loudness}.ts`, `src/stores/prefs.ts`, `src/offline/db.ts`,
  `src/components/settings/GeneralSections.tsx`, `src/i18n/{es,en,eu}.ts`,
  `test/{normalizer,loudness,gain,crossfadeTail,radioEngine,offlineDb}.test.ts`, `test/prefs.test.ts` (nuevo)
- Qué hacer:
  - Borrar `normalizer.ts`, `analyze.ts`, `loudness.ts` y sus dos tests.
  - `gain.ts`: quitar `norm`, `setNormGain`, `currentNormGain` y la rampa. Dejar la firma del contrato.
  - `stores/player.ts`: quitar los imports, `watchNormalizePref()`, `normalizeFor(...)` y corregir el comentario de cabecera.
  - `radioEngine.ts`: quitar `resetNormalizer`. `crossfadeTail.ts`: quitar solo `oldNorm`; el resto lo cambia T4.
  - `prefs.ts`: quitar `normalizeVolume` del tipo y de los valores por defecto. Al cargar, descartar esa clave si viene
    guardada, para que no se reescriba.
  - `GeneralSections.tsx`: quitar el interruptor. i18n: quitar `settings.normalizeVolume` y `settings.normalizeVolumeHint`.
  - `db.ts`: **no** subir la versión ni borrar el almacén. Dejar el tipo y un comentario: ya no se usa y se conserva para no
    migrar.
  - No tocar la ayuda ni `docs/` (T8), ni `test/browser` (T7).
- TDD: no, salvo el test de `prefs`.
- Criterios de aceptación:
  - [ ] Con `prefs` guardadas que incluyen `normalizeVolume: true`, la app carga el resto igual y no vuelve a escribir la clave.
  - [ ] Una base en versión 9 con filas en `loudness` se abre sin error y sigue en la 9.
  - [ ] `audio.volume` es siempre volumen del usuario × fundido.
  - [ ] No queda ninguna mención a `normalizeVolume`, `normalizer` ni `NormGain` en `apps/web/src`, salvo el descarte en `prefs.ts`.
- Verificación: `npx vitest run test/gain.test.ts test/crossfadeTail.test.ts test/radioEngine.test.ts test/offlineDb.test.ts test/prefs.test.ts test/i18n.test.ts --root apps/web`

### T2 · Guardar una recomendada: lógica · Grupo A · Estado: HECHA

- Archivos (exclusivos), en `apps/web/`: `src/lib/{savedCopy,trackLookup}.ts`, `src/similar/keepStatus.ts`,
  `src/stores/{similar,keep}.ts`, `src/player/{target,libraryLinks,mediaSession}.ts`, `src/i18n/recommend.ts`,
  `test/{savedCopy,keepStatus,keepStore}.test.ts` (nuevos), `test/{trackLookup,similarStore,similarStoreModes,mediaSession,libraryLinksHidden,playerOffline}.test.ts`,
  `test/{similarStoreMocks,similarStoreSetup}.ts`
- Leer como contexto: `src/downloads/{jobsStore,imports,types}.ts`, `src/stores/{downloads,libraryPlaylistActions}.ts`,
  `src/storage/localExtras.ts`, `src/similar/types.ts`, `src/player/suggestionGate.ts`
- Qué hacer:
  - **Unir ids.** `findTrack` y `useTrackById`: biblioteca, después `savedCopyOf`, después la sugerencia. Ojo: el `id` de la
    canción devuelta puede no ser el pedido. Por eso:
    - `target.ts`: mirar `useOffline.entries` con el `id` de la canción encontrada, no con el pedido.
    - `mediaSession.ts`: comparar con el `currentId` guardado antes de cargar la portada, no con `track.id`.
    - `libraryLinks.ts`, canciones protegidas: añadir también el `id` de la copia guardada.
  - **`similar.ts`:** con copia guardada, `gateStatus` devuelve `'none'` y `needsDownload` es falso, aunque la temporal ya no
    exista. `keep()`: si ya hay copia guardada, no descarga; si su último trabajo está en `error`, `retry(jobId)`; si no,
    `enqueue` como ahora con `quiet`. Marcar `keptAt` y llamar a `recordKeep` **antes** de esperar y solo la primera vez.
  - **`libraryLinks.ts`:** en `addNewSongs`, no añadir una canción cuyo `sg-<videoId>` ya esté en la lista, en la cola o
    sonando. En `watchRemovals`, tratar como quitados los `sg-` cuya copia guardada se ha borrado y que ya no tienen
    sugerencia.
  - **`stores/keep.ts`:**
    - `open()` abre la hoja en el acto. Con estado `none`, borra los pendientes viejos de ese vídeo y llama a `similar.keep`,
      con `sending` puesto mientras dura. Si `keep` lanza, registrar y avisar con `similar.keepFailed`.
    - `addTo()`: si hay copia guardada, `addToPlaylist`. Si no, guardar el pendiente en `localStorage` (`keep-pending-v1`) en
      el acto, y avisar con `similar.keepQueued`. No duplicar pendientes. Cerrar la hoja en ambos casos.
      Si la playlist está llena (`LIMITS.playlistMaxTracks`), usar el aviso que ya da `addToPlaylist` y no dejar pendiente.
    - `createAndAdd()`: con copia guardada, crear la playlist con la canción; si no, crearla vacía y dejar el pendiente.
    - `init()` (una sola vez): carga los pendientes, descarta los de más de 30 días y se suscribe a la biblioteca y a
      `online`. Por cada pendiente cuya canción ya esté: `addToPlaylist(playlistId, [id], true)`, de una en una.
      `addToPlaylist` no lanza: comprobar después que la playlist la contiene; si no, conservar el pendiente para otro intento.
      Descartar el pendiente si la playlist ya no existe, si está llena o si la canción quedó solo en el móvil
      (`isOnlyOnDevice`), en estos dos últimos casos con aviso (llamada no silenciosa).
      Con la biblioteca aún sin cargar, no descartar nada.
    - Si una canción guardada en esta sesión pasa a `error`, avisar una vez con `similar.keepFailed`.
  - **Textos** en `recommend.ts` (es / en / eu):
    - `similar.keepFailed`: «No se ha podido guardar “{title}”. Toca el marcapáginas para probar otra vez.» / «“{title}” could
      not be saved. Tap the bookmark to try again.» / «Ezin izan da “{title}” gorde. Sakatu orri-marka berriro saiatzeko.»
    - `similar.keepQueued`: «Se añadirá a “{name}” cuando acabe de descargarse.» / «It will be added to “{name}” when it
      finishes downloading.» / «“{name}” zerrendara gehituko da deskarga amaitzean.»
- TDD: sí
- Criterios de aceptación (con tests):
  - [ ] `findTrack('sg-X')` devuelve la guardada si existe, también si la temporal se borró; si no, la temporal.
  - [ ] Con la temporal borrada y la copia guardada (en el móvil, en caché o en la nube), la canción se puede volver a poner.
  - [ ] Estados: sin nada `none`; en cola, bajando, descargada o guardándose `saving`; en biblioteca `saved`; en error o
        cancelada `none`, y `open()` reintenta.
  - [ ] `open()` pone la hoja y el estado `saving` antes de que resuelva `enqueue`.
  - [ ] Elegir playlist a mitad de descarga la añade al final de la playlist, sin mover las demás, también tras reiniciar.
  - [ ] Sin conexión el pendiente se conserva y entra al volver internet. Vale con biblioteca en dispositivo, Drive y Cloudflare.
  - [ ] Guardar mientras suena la biblioteca no repite la canción en «A continuación».
  - [ ] El `currentId` del reproductor no cambia al guardar.
  - [ ] La notificación conserva la portada de una recomendada ya guardada.
- Verificación: `npx vitest run test/savedCopy.test.ts test/keepStatus.test.ts test/keepStore.test.ts test/trackLookup.test.ts test/similarStore.test.ts test/similarStoreModes.test.ts test/mediaSession.test.ts test/libraryLinksHidden.test.ts test/playerOffline.test.ts --root apps/web`

### T3 · Compartir canciones y playlists hacia fuera · Grupo A · Estado: HECHA

- Archivos (exclusivos): en `apps/web/`: `src/share/{outLinks,shareOut}.ts`, `src/components/share/ShareSongSheet.tsx`,
  `src/components/{TrackMenu,SharePlaylistSheet}.tsx`, `src/components/send/ParcelSheet.tsx`,
  `src/components/export/YoutubeWatchOption.tsx`, `src/export/youtubeWatch.ts`, `src/views/SharedListView.tsx`,
  `src/stores/ui.ts`, `src/native/{askeNative,shell}.ts`, `src/App.tsx`, `src/i18n/share.ts`, `src/socialCovers.css`,
  `test/fake-native/askeNative.ts`, `test/{outLinks,shareOut}.test.ts` (nuevos), `test/youtubeWatch.test.ts`;
  en `apps/mobile/android/app/src/main/java/io/github/ando144/askestream/`: `AskeNativePlugin.java`
- Leer como contexto: `src/components/art/AppLogos.tsx`, `src/hub/sharedList.ts`, `TextFileSaver.java` (método `share`)
- Qué hacer:
  - **`outLinks.ts`:** con `videoId` válido (`isVideoId`), `https://www.youtube.com/watch?v=<id>`; si no,
    `https://www.youtube.com/results?search_query=<título artista>`. Spotify: `https://open.spotify.com/search/<título artista>`.
    Juntar espacios y codificar con `encodeURIComponent`. Sin artista, solo el título.
  - **`shareOut.ts`:** en Android `AskeNative.shareText({ text: texto + ' ' + url })`; en web `navigator.share`; si no existe o
    falla (menos `AbortError`, que es `dismissed`), copiar el enlace. Si copiar falla, lanzar: quien llama avisa.
  - **Java `shareText`:** texto obligatorio, máximo 2.000 caracteres (si no, rechazar con `invalid`). `ACTION_SEND` con
    `text/plain`, `createChooser`, excluir la propia app con `EXTRA_EXCLUDE_COMPONENTS` y rechazar con `share_failed` si no abre.
  - **`ShareSongSheet`**, montada en `App.tsx` y movida por `ui.songShare`: portada (`SongThumb` con `videoId`, dibujo ámbar si
    no hay), título, artista y dos botones con logo: YouTube y Spotify. Debajo, la nota de Spotify y, si YouTube es una
    búsqueda, la suya. Atrás la cierra (`shell.ts`, antes que `trackMenu`).
  - **`TrackMenu`:** opción «Compartir fuera de Aske», con `videoId` solo si `source === 'youtube'`. No en podcasts.
    No cambiar nada más: T6 vuelve sobre este archivo.
  - **`SharePlaylistSheet`:** el botón usa `shareOut`, así en Android sale el menú de compartir. Cambiar `share.intro`.
  - **`SharedListView`:** cada canción lleva dos enlaces con logo, a YouTube y a Spotify (`target="_blank"`, `rel="noreferrer"`,
    al menos 44 px de zona táctil, nombre accesible con el título). `SongRows` gana una prop opcional
    `actions?: (song: HubSong) => ReactNode`; sin ella no cambia. Encima de la lista, la frase `shared.openHint` y los botones de
    escuchar en YouTube por tandas de 50. Debe funcionar igual en `readOnly`, antes de configurar nada.
  - **No duplicar:** sacar de `watchVideosLinks` la función `watchLinksForIds` y de `YoutubeWatchOption` la parte que pinta los
    botones, y usarlas en los dos sitios.
  - **Textos** en `share.ts` (es / en / eu):
    - `shareOut.menu`: «Compartir fuera de Aske» / «Share outside Aske» / «Partekatu Asketik kanpo»
    - `shareOut.title`: «Compartir esta canción» / «Share this song» / «Partekatu abesti hau»
    - `shareOut.youtube`: «Enlace de YouTube» / «YouTube link» / «YouTubeko esteka»
    - `shareOut.youtubeSearch`: «Buscarla en YouTube» / «Search on YouTube» / «Bilatu YouTuben»
    - `shareOut.spotify`: «Buscarla en Spotify» / «Search on Spotify» / «Bilatu Spotifyn»
    - `shareOut.spotifyHint`: «En Spotify se abre una búsqueda con el nombre de la canción. Puede salir otra versión.» / «Spotify
      opens a search with the song name. Another version may come up.» / «Spotifyn abestiaren izenarekin bilaketa bat irekitzen da.
      Beste bertsio bat ager daiteke.»
    - `shareOut.searchHint`: «Esta canción no viene de YouTube, así que se manda una búsqueda.» / «This song does not come from
      YouTube, so a search is sent.» / «Abesti hau ez dator YouTubetik, beraz bilaketa bat bidaltzen da.»
    - `shareOut.text`: «Escucha “{title}”, de {artist}» / «Listen to “{title}” by {artist}» / «Entzun “{title}” ({artist})»; y
      `shareOut.textNoArtist` sin el artista.
    - `shareOut.failed`: «No se ha podido compartir. Prueba otra vez.» / «It could not be shared. Try again.» / «Ezin izan da
      partekatu. Saiatu berriro.»
    - `share.intro`: «Quien abra el enlace verá la lista y podrá escuchar cada canción en YouTube o Spotify. Si tiene Aske, también
      puede descargarla.» / «Anyone who opens the link sees the list and can listen to each song on YouTube or Spotify. With Aske,
      they can download it too.» / «Esteka irekitzen duenak zerrenda ikusiko du eta abesti bakoitza YouTuben edo Spotifyn entzun
      ahal izango du. Aske badu, deskargatu ere bai.»
    - `shared.openHint`: «¿No tienes Aske Stream? Toca YouTube o Spotify junto a una canción para escucharla allí. En Spotify se
      abre una búsqueda.» / «No Aske Stream? Tap YouTube or Spotify next to a song to listen there. Spotify opens a search.» /
      «Ez duzu Aske Stream? Sakatu YouTube edo Spotify abesti baten ondoan, han entzuteko. Spotifyn bilaketa bat irekitzen da.»
    - `shared.openYoutube` / `shared.openSpotify`: «Abrir “{title}” en YouTube» / «Buscar “{title}” en Spotify», y en en/eu igual.
- TDD: sí en `outLinks`, `shareOut` y `watchLinksForIds`; no en pantallas ni Java.
- Criterios de aceptación:
  - [ ] Títulos con `&`, `/`, `#`, tildes o emojis dan enlaces válidos.
  - [ ] Una canción de archivo, SoundCloud o Bandcamp se comparte como búsqueda y lo dice.
  - [ ] En Android sale el menú de compartir, y Aske no está en él. Cancelar no da error.
  - [ ] La lista compartida se abre sin cuenta ni ajustes y cada canción se abre en YouTube y en Spotify.
  - [ ] El Hub y `packages/shared` no cambian. El envío por QR (`ParcelSheet`) se ve igual que antes.
- Verificación: `npx vitest run test/outLinks.test.ts test/shareOut.test.ts test/youtubeWatch.test.ts test/sharedList.test.ts test/i18n.test.ts --root apps/web`
  y, para el Java, `ANDROID_HOME=~/Android/Sdk ./gradlew :app:compileReleaseJavaWithJavac` en `apps/mobile/android`

### T4 · Mezcla sin tirón · Grupo B · Estado: HECHA

- Archivos (exclusivos), en `apps/web/`: `src/player/{crossfadeTail,fadeTail}.ts` (el segundo, nuevo), `src/audio/handover.ts` (nuevo),
  `test/crossfadeTail.test.ts`, `test/handover.test.ts` (nuevo)
- Leer como contexto: `src/audio/crossfade.ts`, `src/player/{gain,runtime,audioEvents,interruption}.ts`, y en `stores/player.ts`
  `advance`, `loadCurrent`, `startSource`, `prepareSuggestion` y `resetSource`
- Qué hacer. **Regla principal: el reproductor principal no baja hasta que el segundo está sonando y alineado.** Fases:
  1. **Preparar**, cuando quedan `fundido + 6 s`: crear el segundo reproductor con el mismo `src`, `preload='auto'` y volumen 0, y
     colocarlo en `inicio del fundido − 1,5 s` al llegar los metadatos. El blob sigue siendo de `rt.objectUrl`.
  2. **Arrancar en silencio** al llegar el principal a ese punto, si `readyState >= 3` y no está buscando.
  3. **Alinear** cada 50 ms, cuando `currentTime` del segundo ya avanza: diferencia = segundo − principal, leídas juntas. Hasta
     0,5 s, corregir con `playbackRate` (como mucho ±25 % sobre el del principal); más, un solo salto. Al bajar de 30 ms, volver a
     la velocidad del principal. La regla de corrección es una función pura en `handover.ts`.
  4. **Relevo de unos 120 ms**, en el inicio del fundido y solo si está alineado: el segundo sube y el principal baja en línea recta
     (es la misma señal: la suma debe quedar constante). Después pasar el blob al segundo (`rt.objectUrl = null`), `advance(true)` y
     el fundido como ahora.
  5. **Si no está listo**, seguir intentándolo y hacer un fundido más corto con lo que quede. Con menos de 1 s, tirar el segundo y
     dejar que la canción acabe con `ended`.
  - **Cancelar antes del relevo**, sin tocar el volumen ni revocar el blob: cambia `loadedId`, `loadSeq` o `userPauseSeq`; el
    principal se pausa; se retrocede fuera de la zona; se pone repetir una, se vacía lo siguiente, se apaga el ajuste o cambia el
    `src`. Tras un retroceso, la mezcla debe poder volver a empezar.
  - **Cancelar durante el relevo:** devolver el principal a su volumen. Después del relevo, como ahora; además, si el segundo se
    pausa solo (otra app corta el audio), terminar.
  - `isCrossfadeHandoverPending()` es cierto desde el principio del relevo hasta que `loadedId` cambia.
  - Silencio y volumen del usuario se aplican a los dos en cada paso. Ajuste a 0 s: no se crea ningún segundo reproductor.
  - Nunca más de un segundo reproductor vivo, y soltarlo siempre (`pause`, quitar `src`, `load`).
  - Funciones de menos de 50 líneas; no tocar `stores/player.ts`.
- TDD: sí. Primero, un test que falle con el código actual: `play()` del segundo tarda 400 ms y el principal no baja mientras.
- Criterios de aceptación (con tests):
  - [ ] Con arranque lento, rechazado o que nunca llega, el principal sigue a su volumen y la canción acaba normal.
  - [ ] En todo el relevo, la suma de los dos volúmenes queda entre el 95 % y el 105 % del volumen del usuario.
  - [ ] No hay relevo con más de 30 ms de diferencia.
  - [ ] Saltar, pausar o retroceder durante la preparación no cambia el volumen, no revoca el blob y no avanza la canción.
  - [ ] `advance` se llama una sola vez. El blob se revoca una sola vez, al final.
  - [ ] Siguen pasando los casos actuales: podcast, repetir una, sin siguiente, silencio y 0 s.
- Verificación: `npx vitest run test/crossfadeTail.test.ts test/handover.test.ts test/crossfade.test.ts test/gain.test.ts --root apps/web`

### T5 · Estudio sin cambiar de canción · Grupo B · Estado: HECHA

- Archivos (exclusivos), en `apps/web/`: `src/stores/{study,player}.ts`, `src/player/types.ts`, `src/study/session.ts`,
  `src/components/study/{StudySetup,SourcePicker,SoundSheet,StudyDone}.tsx`, `src/studySetup.css`, `src/i18n/study.ts`,
  `test/{studyStore,studyStoreEdge,studySession}.test.ts`, `test/playerKeepCurrent.test.ts` (nuevo)
- Leer como contexto: `src/player/{queue,reorder,shuffleCycle}.ts`, `src/components/player/{Artwork.tsx,usePlayingInfo.ts}`,
  `test/playerShuffle.test.ts`
- Qué hacer:
  - **`playTracks` con `keepCurrent`:** solo si `mode === 'track'` y hay `currentId`; si no, como ahora. Pone la canción actual la
    primera, seguida de `ids` sin ella: `context`, `original`, `index: 0` y `contextInfo`. Baraja igual que ahora con
    esa canción como primera. No cambia `currentId`, `position`, `queue`, `mode` ni `preparingId`, y no llama a `loadCurrent`.
    Termina con `persist()`. `stores/player.ts` debe quedar por debajo de 800 líneas.
  - **`session.ts`:** añadir `keep` a `StudySource` y a `isSource`.
  - **`study.ts`:**
    - `start` con `keep`: no toca lista ni cola; si está en pausa, `resume()`. Si no hay nada cargado, usa la última fuente
      elegida. Es válido aunque la biblioteca esté vacía (radio o recomendada).
    - Con otra fuente y una canción cargada (`mode === 'track'` y `currentId`), suene o esté en pausa:
      `playTracks(..., { keepCurrent: true })` y, si está en pausa, `resume()` (sigue por donde iba). Sin nada cargado o con
      radio, como ahora. Lo mismo en `changeSource`.
    - `changeSource({ kind: 'keep' })` no toca el reproductor.
    - No guardar `keep` en `lastChoice`: conservar la fuente anterior y cambiar solo los minutos.
    - Con fuente playlist, añadir `path: /playlist/<id>` al contexto (sin quitar `cycleKey`), para que al guardar una recomendada
      se sepa qué playlist suena.
  - **Pantallas:** `SourcePicker` gana `keepAvailable`. «Seguir con lo que suena» sale la primera si hay algo cargado; durante la
    sesión, solo si es la fuente actual. En `StudySetup`, sin elección hecha en esta visita, la fuente es `keep` si hay
    algo cargado (suene o esté en pausa) y la última elegida si no; se recalcula si eso cambia. La fila de música enseña la portada de lo que
    suena (`Artwork`). Al elegir otra fuente con una canción cargada, enseñar `study.source.afterHint`.
  - **`StudyDone`, «Estudiar otra vez»:** `keep` si hay algo cargado; si no, la última fuente.
  - **Textos** en `study.ts` (es / en / eu):
    - `study.source.keep`: «Seguir con lo que suena» / «Keep what is playing» / «Jarraitu entzuten ari zarenarekin»
    - `study.source.keepHint`: «No cambia ni la canción ni lo que viene después.» / «Neither the song nor what comes next changes.»
      / «Ez da aldatzen ez abestia ez ondoren datorrena.»
    - `study.source.afterHint`: «Empezará cuando acaben la canción que suena y las de tu cola.» / «It will start after the song
      playing and your queue.» / «Entzuten ari zaren abestia eta zure ilarakoak amaitzean hasiko da.»
- TDD: sí en `playTracks`, `study.ts` y `session.ts`; no en pantallas.
- Criterios de aceptación (con tests):
  - [ ] Con `keep`, `currentId`, `context`, `index` y `queue` no cambian y no se recarga el audio.
  - [ ] Con otra fuente y música puesta: no se recarga el audio, suenan primero la actual y la cola, y después la fuente.
  - [ ] La canción actual no sale repetida justo después. Aleatorio, anterior y siguiente funcionan tras encadenar.
  - [ ] Con la canción en pausa: se reanuda en su posición, sin recargar, y la fuente elegida va detrás de ella y de la cola.
  - [ ] Sin nada cargado, empezar hace lo mismo que en la v0.25.
  - [ ] Una sesión con `keep` se guarda y se recupera tras reiniciar; las guardadas por la v0.25 también.
  - [ ] Cambiar de fuente a mitad de sesión tampoco corta la canción.
- Verificación: `npx vitest run test/playerKeepCurrent.test.ts test/studyStore.test.ts test/studyStoreEdge.test.ts test/studySession.test.ts test/playerShuffle.test.ts test/playerSuggested.test.ts test/i18n.test.ts --root apps/web`

### T6 · Guardar una recomendada: pantallas · Grupo B · Estado: HECHA

- Archivos (exclusivos), en `apps/web/`: `src/components/player/{MiniPlayer,NowPlaying,KeepSheet}.tsx` (la última, nueva),
  `src/components/player/{usePlayingInfo.ts}`, `src/components/{TrackMenu,SuggestionMenu}.tsx` (la segunda, nueva), `src/App.tsx`,
  `src/native/shell.ts`, `src/i18n/{recommend,es,en,eu}.ts`, `src/keepSheet.css` (nuevo)
- Leer como contexto: `src/stores/keep.ts`, `src/similar/keepStatus.ts`, `src/components/{AddToPlaylistSheet,PlaylistArt,SongThumb}.tsx`,
  `src/stores/ui.ts` (`openSongShare`)
- Qué hacer:
  - **`usePlayingInfo`:** añadir `suggestionId`.
  - **`LikeButton`/`KeepButton`:** con `suggestionId`, siempre marcapáginas; sin él, corazón. `none`: contorno. `saving` y `saved`:
    relleno y clase `on`. **Nunca `disabled`.** Etiqueta según estado y `aria-pressed`. Al tocar, `useKeep.open()`. Pasar
    `suggestionId` desde mini reproductor, barra de escritorio y reproductor grande.
  - **`KeepSheet`**, montada en `App.tsx` después de `NowPlaying` y movida por `useKeep.sheet`:
    - Cabecera con miniatura, título y una línea: guardándose, guardada, o «se guardará cuando vuelva internet» sin conexión.
    - Primero, si suena una playlist, «Añadir a [nombre]» destacada, con su imagen. Después «Nueva playlist» y las demás, con
      imagen. Las que ya la contienen o la tienen pendiente llevan una marca y no hacen nada al tocarlas.
    - Abajo, siempre visible aunque la lista sea larga, «Solo en la biblioteca», que cierra. Fondo, Atrás y Escape hacen lo mismo.
  - **`TrackMenu`:** buscar con `useTrackById`. Si es una canción de la biblioteca (también al abrir con un `sg-` ya guardado), el
    menú de siempre y todas las acciones con `track.id`. Si es una sugerencia sin guardar, `SuggestionMenu`: guardar o
    «Guardándose…», reproducir a continuación, añadir a la cola, añadir a una playlist (abre `KeepSheet`) y compartir fuera. Si la
    descarga acaba con el menú abierto, pasa solo al normal. Si el id ya no existe, cerrar el menú en vez de dejarlo puesto.
  - **`App.tsx`:** llamar a `useKeep.getState().init()` después de `useSimilar.init()`. **`shell.ts`:** Atrás cierra antes `KeepSheet`.
  - **Textos** en `recommend.ts` (es / en / eu); quitar `similar.kept` de `es/en/eu.ts`:
    - `similar.keepSaving`: «Guardándose en tu música…» / «Saving to your music…» / «Zure musikan gordetzen…»
    - `similar.keepSaved`: «Guardada en tu música» / «Saved to your music» / «Zure musikan gordeta»
    - `similar.keepOffline`: «Se guardará cuando vuelva internet.» / «It will be saved when internet is back.» / «Internet
      itzultzean gordeko da.»
    - `similar.keepAddTo`: «Añadir a “{name}”» / «Add to “{name}”» / «Gehitu “{name}” zerrendara»
    - `similar.keepPlaying`: «Es la que está sonando» / «It is the one playing» / «Entzuten ari zarena da»
    - `similar.keepOthers`: «Otras playlists» / «Other playlists» / «Beste zerrendak»
    - `similar.keepOnlyLibrary`: «Solo en la biblioteca» / «Only in the library» / «Liburutegian bakarrik»
- TDD: no (la lógica está probada en T2)
- Criterios de aceptación:
  - [ ] Al tocar el marcapáginas se rellena y se enciende en el acto, y sigue encendido al acabar la descarga.
  - [ ] Un toque basta para añadirla a una playlist. Cerrar equivale a «Solo en la biblioteca».
  - [ ] Los tres puntos abren un menú útil en una recomendada sin guardar, guardándose y guardada.
  - [ ] Si falla, el marcapáginas vuelve al contorno y se puede tocar otra vez.
  - [ ] La hoja se usa bien en 360 px de ancho, con letra grande y con 100 playlists.
- Verificación: `npm run typecheck -w @aske/web` (si falla por archivos de T4 o T5, comprobar que ninguno de los tuyos sale) y
  `npx vitest run test/i18n.test.ts test/keepStore.test.ts --root apps/web`

### T7 · Pruebas en el navegador · Grupo C · Estado: HECHA

- Archivos (exclusivos), en `apps/web/test/browser/`: `v17_audio.py`, `v18_similar.py`, `v26_study.py`, `v14_export.py`,
  `v27_keep_share.py` (nuevo), `README.md`
- Leer como contexto: los componentes de T3, T5 y T6; `test/fake-native/*`
- Qué hacer:
  - `v17_audio.py`: quitar lo del volumen parejo. Nuevo control del relevo: cada ~10 ms, mirar los reproductores que llevan la
    canción saliente y comprobar que siempre hay uno sonando de verdad (`!paused`, sin buscar, `currentTime` avanzando,
    volumen > 0) y que no se separan más de 40 ms al relevarse. Hueco máximo admitido: 60 ms, por el ruido de la medida.
    Repetir con el archivo del segundo reproductor retrasado 2 s.
  - `v18_similar.py`: la hoja nueva tras tocar el marcapáginas y que sigue encendido.
  - `v26_study.py`: empezar con música puesta: misma canción y sin salto; y encadenar una playlist con cola.
  - `v27_keep_share.py`: guardar sonando una playlist y sin ella, elegir playlist antes de acabar, fallo y reintento, menú ⋮ en los
    tres estados, compartir canción y lista compartida sin configurar. Tres idiomas, y 360 px con letra grande.
  - Fijar siempre `aske:stats-consent-v2` = `"off"`. Reconstruir el `dist` normal al terminar.
  - Si algo de la app falla, no arreglarlo aquí: devolver el fallo con los pasos.
- TDD: no
- Criterios de aceptación:
  - [x] Los cinco archivos acaban en `ALL OK` con la build `fakenative`.
  - [x] El control de `v17_audio.py` falla con el `crossfadeTail.ts` de `cc2c861` (hueco de 70 ms). Comprobarlo en una copia temporal del repo, sin
        tocar el árbol de trabajo, y anotar el hueco medido.
- Verificación: `npm run build -w @aske/web -- --mode fakenative` y después cada `.py` como explica el `README.md` de esa carpeta

### T8 · Ayuda, documentación y versión 0.26.0 · Grupo C · Estado: HECHA

- Archivos (exclusivos): `apps/web/src/help/articles/{listen,study,friends,export}.ts`, los 7 `package.json` (raíz, `apps/{api,hub,mobile,web}`,
  `packages/shared`, `tools/ingest`), `package-lock.json`, `CHANGELOG.md`, `README.md`, `README.es.md`, `docs/releases/v0.26.0.md`,
  `docs/{ESTADO,architecture,android,hub,PRIVACY}.md`, `docs/v2/architecture.md`
- Leer como contexto: los textos nuevos de `src/i18n/{recommend,share,study}.ts`, `docs/releases/v0.25.0.md`
- Qué hacer:
  - Ayuda en es, en y eu, en lenguaje llano:
    - `volume-crossfade`: solo la transición, con título nuevo. **Conservar el id**, que puede estar enlazado. Decir que si la
      mezcla no se puede preparar a tiempo, la canción acaba normal.
    - `similar-songs` y `mixes`: el marcapáginas, la hoja, qué pasa sin internet, si falla o si se cierra la app.
    - `study-mode`: «Seguir con lo que suena» y que otra música empieza después de la actual y de la cola.
    - `share-playlist`: qué ve quien no tiene Aske, compartir una canción y por qué Spotify es una búsqueda. Enlace al
      artículo de exportar, y desde ese a este.
  - Versión de 0.25.0 a 0.26.0 con `node`, no con `sed` ni `npm install`; en el lock, solo las entradas del proyecto.
  - `CHANGELOG.md`, notas de la versión en español sencillo y fase 22 en `docs/v2/architecture.md`.
  - Quitar el volumen parejo de los README y de `docs/architecture.md`, y explicar allí el relevo de la mezcla y la unión de ids.
  - `docs/PRIVACY.md`: revisar si hay que decir que esos enlaces abren YouTube o Spotify, que tienen su propia política.
  - `docs/android.md`: añadir las pruebas a mano de abajo. `docs/hub.md`: la página de lista compartida viaja con `deploy:hub`.
  - `docs/ESTADO.md`: fase 22 lista y sin publicar, qué falta probar y que el Hub hay que desplegarlo, sin migraciones.
- TDD: no
- Criterios de aceptación:
  - [ ] La ayuda no menciona igualar el volumen y todos los enlaces entre artículos existen.
  - [ ] Las 7 versiones y el lock dicen 0.26.0, y en el lock no cambia nada más.
  - [ ] No se ha hecho commit, tag, push ni despliegue.
- Verificación: `npx vitest run test/help.test.ts --root apps/web && npm run docs:check && node -p "require('./package.json').version"`

## Verificación final (la ejecuta el revisor)

`npm run check && npm run test:e2e`

Y además:

- `ANDROID_HOME=~/Android/Sdk ./gradlew :app:testReleaseUnitTest` en `apps/mobile/android` (hay Java nuevo).
- Las pruebas de T7 con la build `fakenative`, si algo cambió después de ellas; al final, reconstruir el `dist` normal.
- Límites de tamaño: `stores/player.ts` y `stores/similar.ts` por debajo de 800 líneas y funciones de menos de 50.

### A mano, en un móvil Android

**Mezcla (lo principal):** con la transición en 4 s y en 12 s, y con auriculares.

1. Escuchar cinco cambios seguidos: sin corte, eco ni salto al empezar a entrar la siguiente.
2. Repetir con la pantalla apagada, por Bluetooth y con una descarga en marcha.
3. Repetir con música del móvil, de Drive y de Cloudflare sin guardar en el móvil, también con mala cobertura.
4. Justo antes de la mezcla: pausar, saltar, retroceder y cambiar el volumen.
5. Que entre una llamada durante la mezcla. Con una recomendada como siguiente, y con un móvil lento si lo hay.

**Guardar:** marcapáginas con y sin playlist sonando; elegir playlist antes de que acabe; ⋮ en cada momento; modo avión; cerrar la
app a medias y volver; esperar 15 minutos y volver a la canción. En dispositivo, Drive y Cloudflare.

**Estudio:** empezar con canción, con cola, con radio, con la música en pausa y sin nada. Cambiar de música a mitad.

**Compartir:** mandar una canción y una playlist por WhatsApp y abrirlas en otro móvil sin Aske. La página nueva solo se ve
después de `npm run deploy:hub`.

## Riesgos / dudas abiertas

- **La alineación en la WebView no se puede asegurar sin un móvil.** Si se oye eco, ajustar primero la tolerancia y la duración del
  relevo. Si un móvil no alinea nunca, no habrá mezcla, pero tampoco corte.
- **Resuelto: música en pausa al empezar a estudiar.** Se reanuda y se encadena detrás (decisión del usuario).
- **Repetir canción activado:** la fuente elegida para estudiar no llegaría nunca, porque la actual se repite. El plan respeta el
  ajuste del usuario.
- **Spotify es una búsqueda**: puede salir otra versión o ninguna. El enlace de YouTube de varias canciones (`watch_videos`) no es
  oficial y puede dejar de funcionar; los de cada canción, no.
- **Orden al publicar**, cuando el usuario lo decida: `deploy:hub` (sin `hub:migrate`), después `deploy` y el tag `v0.26.0`. No hay
  migraciones de D1 en ningún Worker.
