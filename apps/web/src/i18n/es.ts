import type { Messages } from './en';
import { cloudflareSetupEs } from './cloudflareSetup';
import { pairingEs } from './pairing';
import { movedEs } from './moved';
import { backupEs } from './backup';
import { repairEs } from './repair';
import { oldWorkerEs } from './oldWorker';
import { updateAndroidEs } from './updateAndroid';
import { widgetEs } from './widget';
import { deviceLinkEs } from './deviceLink';
import { lyricsEs } from './lyrics';
import { autoEs } from './auto';
import { ytEngineEs } from './ytEngine';
import { otherDeviceEs } from './otherDevice';
import { shareEs } from './share';
import { parcelEs } from './parcel';
import { pickEs } from './pick';
import { jamEs } from './jam';
import { statsEs } from './stats';
import { studyEs } from './study';
import { groupsEs } from './groups';
import { podcastsEs } from './podcasts';
import { playbackEs } from './playback';
import { libraryScopeEs } from './libraryScope';
import { downloadsEs } from './downloads';
import { jamRemoteEs } from './jamRemote';
import { groupListEs } from './groupList';
import { groupLookEs } from './groupLook';
import { youtubeMoreEs } from './youtubeMore';
import { spotifyGuideEs } from './spotifyGuide';
import { spotifyStartEs } from './spotifyStart';
import { spotifyRunEs } from './spotifyRun';
import { spotifySendEs } from './spotifySend';
import { importHubEs } from './importHub';
import { exportOutEs } from './exportOut';
import { spotifyAccessEs } from './spotifyAccess';
import { spotifyViewEs } from './spotifyView';
import { sessionsEs } from './sessions';
import { recommendEs } from './recommend';
import { settingsMenuEs } from './settingsMenu';
import { radioLiveEs } from './radioLive';
import { posterEs } from './poster';
import { noticesEs } from './notices';
import { insightsEs } from './insights';
import { radioEditEs } from './radioEdit';
import { radioHomeEs } from './radioHome';
import { storiesEs } from './stories';

export const es: Messages = {
  'app.name': 'Aske Stream',

  'nav.library': 'Biblioteca',
  'nav.playlists': 'Playlists',
  'nav.radio': 'Radio',
  'nav.offline': 'Sin conexión',
  'nav.settings': 'Ajustes',

  'common.cancel': 'Cancelar',
  'common.save': 'Guardar',
  'common.create': 'Crear',
  'common.delete': 'Eliminar',
  'common.close': 'Cerrar',
  'common.retry': 'Reintentar',
  'common.loading': 'Cargando…',
  'part.loadFailed':
    'No se ha podido abrir esta parte de la app. Comprueba la conexión y vuelve a cargarla; tu música sigue a salvo.',
  'part.reload': 'Volver a cargar',
  'common.play': 'Reproducir',
  'common.pause': 'Pausar',
  'common.more': 'Más opciones',
  'common.back': 'Atrás',
  'common.song': '1 canción',
  'common.songs': '{count} canciones',
  'common.offlineBanner': 'Sin buena conexión: mostrando tu música descargada',
  'common.offlineBannerHint': 'Lo volveremos a intentar solos; no tienes que hacer nada.',
  'boot.loading': 'Abriendo Aske Stream…',

  'pair.title': 'Conectar con tu Cloudflare',
  'pair.subtitle':
    'Escribe la dirección y la clave de tu Aske Stream. Solo hay que hacerlo una vez en cada móvil u ordenador; luego la app entra sola.',
  'pair.keyLabel': 'Clave',
  'pair.submit': 'Conectar',
  'pair.invalid': 'Esa clave no es válida.',
  'pair.notConfigured':
    'Tu servidor está a medio montar: todavía no tiene clave. Quien lo instaló tiene que terminar ese paso de la guía.',
  'pair.help':
    'La dirección y la clave las tiene quien montó tu Cloudflare. Si fuiste tú, están en el archivo .env de la carpeta del proyecto, en las líneas ASKE_URL y ASKE_ACCESS_KEY.',

  'library.title': 'Tu biblioteca',
  'library.search': 'Busca canciones, artistas o álbumes',
  'library.filterAll': 'Todo',
  'library.filterLiked': 'Me gusta',
  'library.filterDownloaded': 'Descargadas',
  'library.sortRecent': 'Añadidas recientemente',
  'library.sortTitle': 'Título',
  'library.sortArtist': 'Artista',
  'library.sort': 'Ordenar',
  'library.sortLabel': 'Ordenar: {criterion}',
  'library.sortShortRecent': 'Recientes',
  'library.sortShortTitle': 'Título',
  'library.sortShortArtist': 'Artista',
  'library.empty': 'Tu biblioteca está vacía',
  'library.emptyHint':
    'Para añadir música, ve a «Descargar»: desde la app de Android buscas y descargas canciones, y desde el ordenador se las envías al móvil.',
  'library.noResults': 'Ninguna canción coincide con tu búsqueda',
  'library.unknownArtist': 'Artista desconocido',

  'liked.title': 'Canciones que te gustan',
  'liked.empty':
    'Aquí aparecerán las canciones que te gusten. Pulsa el corazón de cualquier canción.',

  'playlists.title': 'Playlists',
  'playlists.new': 'Nueva playlist',
  'playlists.namePlaceholder': 'Nombre de la playlist',
  'playlists.empty': 'Aún no tienes playlists. Crea una para organizar tu música.',
  'playlists.emptyPlaylist':
    'Esta playlist está vacía. Añade canciones desde el menú ⋮ de cualquier canción.',
  'playlists.rename': 'Cambiar nombre',
  'playlists.delete': 'Eliminar playlist',
  'playlists.deleteConfirm': '¿Eliminar «{name}»? Las canciones seguirán en tu biblioteca.',
  'playlists.download': 'Descargar',
  'playlists.downloaded': 'Descargada',
  'playlists.notFound': 'Esta playlist ya no existe.',

  'track.playNext': 'Reproducir a continuación',
  'track.addToQueue': 'Añadir a la cola',
  'track.like': 'Añadir a Me gusta',
  'track.unlike': 'Quitar de Me gusta',
  'track.addToPlaylist': 'Añadir a una playlist…',
  'track.removeFromPlaylist': 'Quitar de esta playlist',
  'track.download': 'Descargar (guardar sin conexión)',
  'track.removeDownload': 'Eliminar descarga',
  'track.delete': 'Eliminar de la biblioteca',
  'track.deleteConfirm':
    '¿Eliminar «{title}» de tu biblioteca? Se borrará para siempre, también el archivo de la canción.',
  'track.notAvailable': 'No descargada',

  'sheet.addToPlaylist': 'Añadir a una playlist',
  'sheet.inPlaylist': 'Añadida',

  'player.nowPlaying': 'Reproduciendo',
  'player.upNext': 'A continuación',
  'player.queueEmpty': 'No hay nada más en la cola',
  'player.shuffle': 'Aleatorio',
  'player.shuffleOn': 'Aleatorio activado: las canciones suenan mezcladas',
  'player.shuffleOff': 'Aleatorio desactivado: suenan en el orden de la lista',
  'player.repeatOffHint': 'Sin repetir: al acabar la lista, la música para',
  'player.repeatAllHint': 'Repetir lista: al acabar, vuelve a empezar',
  'player.repeatOneHint': 'Repetir canción: suena esta una y otra vez',
  'player.repeatOff': 'Repetición desactivada',
  'player.repeatAll': 'Repetir todo',
  'player.repeatOne': 'Repetir una',
  'player.previous': 'Anterior',
  'player.next': 'Siguiente',
  'player.volume': 'Volumen',
  'player.live': 'En directo',
  'player.radio': 'Radio',
  'player.minimize': 'Minimizar reproductor',
  'player.open': 'Abrir reproductor',

  'radio.title': 'Radio',
  'radio.myStations': 'Tus emisoras',
  'radio.catalog': 'Explorar emisoras',
  'radio.search': 'Buscar emisoras',
  'radio.allCountries': 'Todos los países',
  'radio.allGenres': 'Todo',
  'radio.orderVotes': 'Más votadas',
  'radio.orderTrend': 'Tendencia',
  'radio.orderClicks': 'Más escuchadas',
  'radio.orderName': 'A–Z',
  'radio.loadMore': 'Cargar más',
  'radio.noResults': 'No se han encontrado emisoras',
  'radio.catalogError': 'El catálogo de emisoras no está disponible ahora mismo.',
  'radio.addCustom': 'Añadir una emisora con su enlace',
  'radio.customName': 'Nombre',
  'radio.customUrl': 'Enlace de la emisora',
  'radio.customUrlHint':
    'Lo encuentras en la web de la emisora (a veces pone «escuchar en otro reproductor»). Empieza por https:// o http://. Las que empiezan por http:// solo suenan en la app de Android.',
  'radio.like': 'Me gusta esta emisora',
  'radio.unlike': 'Quitar me gusta',
  'radio.remove': 'Quitar emisora',
  'radio.removeConfirm': '¿Quitar «{name}» de tus emisoras?',
  'radio.streamError': 'Esta emisora no se puede reproducir ahora mismo.',
  'radio.offline': 'La radio necesita conexión a internet.',

  'offline.title': 'Sin conexión',
  'offline.subtitle':
    'Una selección rotativa de tu biblioteca se guarda en este móvil. Las canciones que ya has escuchado se cambian por otras nuevas pasado un tiempo.',
  'offline.quota': 'Música sin conexión',
  'offline.rotateAfter': 'Cambiar las ya escuchadas tras',
  'offline.autoFill': 'Rellenar automáticamente',
  'offline.autoFillHint': 'Elige canciones al azar de tu biblioteca hasta llegar al límite.',
  'offline.allowCellular': 'Descargar con datos móviles',
  'offline.allowCellularHint':
    'Si está desactivado, las descargas automáticas esperan al Wi-Fi (solo Android).',
  'offline.usage': '{used} de {quota} usados',
  'offline.pinnedCount': 'Descargadas por ti: {count}',
  'offline.autoCount': 'Automáticas: {count}',
  'offline.pinned': 'Elegida por ti',
  'offline.auto': 'Automática',
  'offline.modeMix': 'Del mix',
  'offline.heard': 'Escuchada',
  'offline.rotatesIn': 'se cambia {time}',
  'offline.rotatesSoon': 'se cambiará en la próxima actualización',
  'offline.refresh': 'Actualizar ahora',
  'offline.running': 'Actualizando…',
  'offline.lastRun': 'Última actualización: {time}',
  'offline.never': 'nunca',
  'offline.clearAuto': 'Eliminar descargas automáticas',
  'offline.clearAutoConfirm':
    '¿Eliminar todas las descargas automáticas de este dispositivo? Las fijadas se mantienen.',
  'offline.empty': 'Todavía no hay nada descargado.',
  'offline.storage': 'Almacenamiento usado: {size}',
  'offline.pinnedOverQuota':
    'Tus descargas manuales superan el límite, así que no se añade nada automáticamente.',
  'offline.hours': '{n} h',
  'offline.days': '{n} días',
  'offline.minutes': '{n} min',

  'settings.title': 'Ajustes',
  'settings.language': 'Idioma',
  'settings.device': 'Este dispositivo',
  'settings.unpair': 'Desconectar de Cloudflare',
  'settings.unpairConfirm':
    '¿Desconectar este dispositivo de tu Cloudflare? Tu música sigue guardada allí y las descargas se mantienen, pero para volver a conectarte necesitarás la clave de acceso.',
  'settings.app': 'Aplicación',
  'android.title': 'App para Android',
  'android.text':
    'En un móvil Android puedes instalar la app: sigue sonando con la pantalla apagada, muestra los controles en la pantalla de bloqueo y se actualiza desde aquí mismo.',
  'android.download': 'Descargar la app (archivo APK)',
  'update.version': 'Versión instalada: {version}',
  'update.check': 'Buscar actualizaciones',
  'update.checking': 'Buscando actualizaciones…',
  'update.upToDate': 'Tienes la versión más reciente.',
  'update.howItWorks': 'La app mira sola cada día si hay una versión nueva y te avisa.',
  'update.available': 'Hay una versión nueva: {version}',
  'update.whatsNew': 'Ver novedades',
  'update.explain':
    'Se descarga un archivo de {size}. Después Android te preguntará si quieres instalar la actualización: pulsa «Actualizar». Tu música, tus playlists y tus ajustes se mantienen.',
  'update.install': 'Actualizar ahora',
  'update.downloading': 'Descargando la actualización… {percent}',
  'update.permissionText':
    'Falta un permiso. Android solo deja instalar actualizaciones que no vienen de Play Store si tú lo permites, y se pide una sola vez. Pulsa «Dar permiso», activa «Permitir de esta fuente» y vuelve a la app con el botón Atrás: la actualización seguirá sola.',
  'update.permissionButton': 'Dar permiso',
  'update.retry': 'Volver a intentarlo',
  'update.error': 'No se pudo comprobar o descargar: {error}',
  'update.noReleases': 'todavía no hay ninguna versión publicada',
  'nav.download': 'Descargar',
  'settings.offline': 'Música sin conexión',
  'settings.offlineHint': 'Cuánta música se guarda en este móvil para escucharla sin internet',
  'dl.title': 'Descargar',
  'dl.introTitle': 'Busca y descarga música de YouTube',
  'dl.introText':
    'Escribe el nombre de una canción, un grupo o una playlist, o pega un enlace de YouTube o YouTube Music. Pulsa el botón de descargar y la canción se guarda en tu biblioteca. Puedes salir de la app mientras se descarga: verás el progreso en las notificaciones. La primera vez, Android te pedirá permiso para mostrar notificaciones: sirve para ver cómo van las descargas.',
  'dl.legal': 'Descarga solo música para tu uso personal y respeta los derechos de los artistas.',
  'dl.searchPlaceholder': 'Canción, artista, playlist o enlace',
  'dl.kind.songs': 'Canciones',
  'dl.kind.videos': 'Vídeos',
  'dl.kind.playlists': 'Playlists',
  'dl.searching': 'Buscando…',
  'dl.searchFailed': 'No se pudo buscar ahora. Prueba otra vez o pega un enlace de YouTube.',
  'dl.noResults': 'No hay resultados. Prueba con otras palabras.',
  'dl.songsCount': '{count} canciones',
  'dl.inLibrary': 'Ya la tienes',
  'dl.inQueue': 'En cola',
  'dl.download': 'Descargar',
  'dl.openPlaylist': 'Ver playlist',
  'dl.linkSong': 'Canción de YouTube',
  'dl.linkPlaylist': 'Playlist de YouTube',
  'dl.linkInvalid': 'Este enlace no es de una canción ni de una playlist.',
  'dl.linkFailed': 'No se pudo leer ese enlace. Comprueba que la playlist es pública.',
  'dl.nothingNew': 'Ya tienes todas esas canciones o ya están en la cola.',
  'dl.alreadyHad': '{count} ya las tenías: están en la playlist, no se descargan otra vez',
  'dl.alreadyHad.one': '1 ya la tenías: está en la playlist, no se descarga otra vez',
  'dl.playlistExists': 'Ya tienes una playlist llamada «{name}». ¿Qué hacemos?',
  'dl.playlistMerge': 'Juntarlas: añadir las canciones a la que ya tienes',
  'dl.playlistNew': 'Crear otra: «{name}»',
  'dl.playlistFailed': 'No se pudo leer la playlist. Puede ser privada.',
  'dl.makePlaylist': 'Crear también la playlist «{name}» en tu biblioteca',
  'dl.downloadAll': 'Descargar {count} canciones',
  'dl.whereDevice': 'Las canciones se guardan en este móvil. Ocupan unos 4 MB cada una.',
  'dl.whereCloud':
    'Las canciones se suben a tu Cloudflare, así también las tienes en el ordenador.',
  'dl.keepOffline': 'Guardar también una copia en este móvil para escucharlas sin internet',
  'dl.queueTitle': 'Descargando · faltan {count}',
  'dl.failedTitle': 'No se pudieron descargar',
  'dl.finishedTitle': 'Terminadas ({count})',
  'dl.retry': 'Reintentar',
  'dl.retryAll': 'Reintentar todas',
  'dl.cancelAll': 'Cancelar todo',
  'dl.clearList': 'Vaciar lista',
  'dl.queued': '{count} añadidas a la cola de descargas',
  'dl.allDone': 'Listo: {count} canciones nuevas en tu biblioteca',
  'dl.notifTitle': 'Descargando {done} de {total}',
  'dl.notifText': '{title} · quedan {count} en la cola',
  'dl.st.queued': 'En cola',
  'dl.st.downloading': 'Descargando… {percent} %',
  'dl.st.saving': 'Guardando en tu biblioteca…',
  'dl.st.done': 'En tu biblioteca',
  'dl.st.skipped': 'Ya la tenías',
  'dl.st.canceled': 'Cancelada',
  'dl.err.bot':
    'YouTube ha pedido comprobar que no eres un robot. Espera un rato, actualiza el descargador (abajo) y vuelve a intentarlo.',
  'dl.err.unavailable': 'Este vídeo ya no está disponible o es privado.',
  'dl.err.age':
    'YouTube pide iniciar sesión para este vídeo (restricción de edad). No se puede descargar.',
  'dl.err.blocked': 'Este vídeo está bloqueado en tu país o por derechos de autor.',
  'dl.err.network':
    'No se pudo descargar por falta de conexión, ni tras varios intentos. Pulsa «Reintentar» cuando tengas buena cobertura.',
  'dl.err.tooBig': 'El archivo es demasiado grande (más de 95 MB).',
  'dl.err.generic':
    'Algo falló al descargar. Actualiza el descargador (abajo) y vuelve a intentarlo.',
  'dl.engine': 'Descargador (yt-dlp)',
  'dl.engineHint':
    'YouTube cambia a menudo. La app actualiza el descargador sola cada semana; si algo deja de funcionar, actualízalo aquí.',
  'dl.engineError': 'El descargador no ha podido arrancar. Prueba a actualizarlo con internet.',
  'dl.engineUpdate': 'Actualizar',
  'dl.engineUpdating': 'Actualizando…',
  'dl.engineUpdated': 'Descargador actualizado a la versión {version}',
  'dl.engineCurrent': 'El descargador ya está en la última versión',
  'dl.engineUpdateFailed': 'No se pudo actualizar el descargador. Comprueba la conexión.',
  'send.title': 'Enviar al móvil',
  'send.introTitle': 'Elige música aquí y la descarga tu móvil',
  'send.introText':
    'Busca una canción o playlist, o pega un enlace de YouTube, y pulsa «Enviar al móvil». La próxima vez que abras la app en el móvil, la descargará y la subirá a tu biblioteca: luego podrás escucharla aquí y allí. (Los ordenadores no pueden descargar de YouTube desde la web; el móvil sí.)',
  'send.needsApp':
    'Para descargar música de YouTube necesitas la app de Android. Si además conectas tu Cloudflare, desde aquí podrás elegir canciones y enviarlas al móvil para que las descargue.',
  'send.send': 'Enviar al móvil',
  'send.sendPlaylist': 'Enviar la playlist al móvil',
  'send.playlistHint':
    'El móvil descargará todas las canciones de la playlist y creará una playlist con el mismo nombre.',
  'send.sent': 'Enviado. Se descargará la próxima vez que abras la app en el móvil.',
  'send.sentShort': 'Enviada',
  'send.failed': 'No se pudo enviar. Comprueba la conexión.',
  'send.listTitle': 'Enviado al móvil',
  'send.empty': 'Todavía no has enviado nada.',
  'send.pill.pending': 'Esperando al móvil',
  'send.pill.taken': 'Descargando',
  'send.pill.done': 'Hecho',
  'send.pill.error': 'Error',
  'send.st.pending': 'Se descargará cuando abras la app en el móvil',
  'send.st.taken': 'El móvil lo está descargando',
  'send.st.done': 'Ya está en tu biblioteca',
  'send.st.error': 'No se pudo descargar',
  'send.detailDone': 'Canciones en tu biblioteca: {count}',
  'send.detailPartial': '{ok} descargadas, {failed} con error',
  'send.detailAlready': 'Ya lo tenías todo',
  'send.pickedUp': 'Descargando {count} envíos del ordenador',
  'dl.queued.one': '1 canción añadida a la cola de descargas',
  'dl.allDone.one': 'Listo: 1 canción nueva en tu biblioteca',
  'dl.songsCount.one': '1 canción',
  'dl.downloadAll.one': 'Descargar 1 canción',
  'send.pickedUp.one': 'Descargando 1 envío del ordenador',
  'dl.st.preparing': 'Preparando el descargador… (la primera vez tarda un poco)',
  'dl.notifText.one': '{title} · queda 1 en la cola',
  'dl.notifTextLast': '{title} · es la última',
  'dl.st.downloaded': 'Descargada · se guardará en tu biblioteca enseguida',
  'dl.st.retrying': 'La conexión falló al guardar. Lo intentará de nuevo sola en un momento',
  'dl.st.waitingNetwork': 'Esperando cobertura',
  'dl.waitingNetwork':
    'No hay conexión. Las descargas están en pausa y seguirán solas cuando vuelva la cobertura. No hace falta que hagas nada.',
  'dl.resumed': 'Ha vuelto la conexión: las descargas siguen',
  'dl.closeOk':
    'Puedes cerrar la app: las canciones seguirán bajando. Se guardarán en tu biblioteca cuando vuelvas a abrirla.',
  'dl.savedAfterClose':
    '{count} canciones descargadas mientras la app estaba cerrada ya están en tu biblioteca',
  'dl.savedAfterClose.one':
    '1 canción descargada mientras la app estaba cerrada ya está en tu biblioteca',
  'dl.notifWaiting': 'Sin conexión · seguirá sola cuando vuelva la cobertura',
  'dl.notifOpenToSave': '{count} canciones descargadas. Abre Aske Stream para guardarlas',
  'dl.notifPaused': 'Descargas en pausa. Abre Aske Stream para seguir',
  'dl.notifSavingTitle': 'Guardando {done} de {total}',
  'dl.notifDone': '{count} canciones guardadas en tu biblioteca',
  'dl.notifDone.one': '1 canción guardada en tu biblioteca',
  'dl.notifDoneSomeFailed':
    'Guardadas: {count}. No se pudieron bajar: {failed}. Abre Aske Stream para reintentarlas',
  'dl.notifOpenToSave.one': '1 canción descargada. Abre Aske Stream para guardarla',
  'dl.batteryText':
    'Para que las descargas sigan con la pantalla apagada, Android tiene que dejar a la app funcionar en segundo plano. Pulsa «Permitir» y acepta.',
  'dl.batteryButton': 'Permitir',
  'dl.playlistSlow': 'YouTube tarda demasiado en responder. Inténtalo de nuevo en un rato.',
  'dl.playlistPartial':
    'Solo hemos podido leer {count} de {total} canciones. Puedes descargar estas ahora y volver a intentarlo luego para el resto.',
  'storage.title': 'Almacenamiento',
  'storage.cloud': 'Tu Cloudflare',
  'storage.ofLimit': '{used} de {limit}',
  'storage.cloudLeft': 'Caben unas {count} canciones más sin pagar nada',
  'storage.cloudFull':
    'Lleno: no se suben más canciones para no pasar de lo gratis. Borra alguna para hacer sitio.',
  'storage.cloudAlmostFull':
    'Casi lleno. Cuando llegue al límite, la app dejará de subir canciones para que no tengas que pagar.',
  'storage.cloudHint':
    'Cloudflare regala 10 GB. La app nunca sube más de eso, así que no te cobrarán.',
  'storage.cloudUnavailable': 'No se puede consultar ahora (¿sin conexión?).',
  'storage.onDevice': 'Canciones en este móvil',
  'storage.offlineCopies': 'Copias para escuchar sin conexión',
  'storage.songsSize': '{count} canciones · {size}',
  'storage.songsSize.one': '1 canción · {size}',
  'storage.phoneFree': 'Espacio libre en el móvil',
  'storage.browserFree': 'Espacio que el navegador deja a la app',
  'storage.fitsSongs': 'Caben unas {count} canciones',
  'dl.err.cloudFull':
    'Tu Cloudflare está lleno (10 GB gratis). Borra canciones para hacer sitio; mira Ajustes → Mi música y dispositivos → Almacenamiento.',
  'dl.err.phoneFull': 'No queda espacio en el móvil. Libera espacio y vuelve a intentarlo.',
  'dl.cloudUsed': 'Usado en tu Cloudflare: {used} de {limit} gratis',
  'storage.freeOf': '{free} libres de {total}',
  'help.title': 'Ayuda',
  'help.subtitle': 'Respuestas cortas a las dudas más comunes. Busca o elige un tema.',
  'help.search': 'Busca en la ayuda (por ejemplo: playlist, radio, espacio)',
  'help.noResults': 'No hay artículos con esas palabras. Prueba con otras más sencillas.',
  'help.related': 'Más sobre este tema',
  'help.learnMore': 'Más información',
  'settings.helpCenter': 'Centro de ayuda',
  'settings.helpCenterHint': 'Preguntas frecuentes y guías paso a paso',
  'settings.replayIntro': 'Ver la introducción otra vez',
  'settings.resetTips': 'Volver a mostrar los consejos',
  'settings.tipsReset': 'Los consejos volverán a aparecer en cada pantalla',
  'tips.gotIt': 'Entendido',
  'tips.library':
    'Toca una canción para escucharla. Mantén pulsada una para elegir varias a la vez, y deslízala a la derecha para añadirla a la cola.',
  'tips.playlists':
    'Crea playlists para ordenar tu música y agrúpalas en carpetas. Pulsa «…» para más opciones. Con el asa ⠿ llevas una playlist a una carpeta o cambias el orden de las carpetas. «Canciones que te gustan» se llena sola cuando pulsas el corazón.',
  'tips.podcasts':
    'Aquí van las charlas y entrevistas, separadas de la música. La app recuerda por dónde ibas en cada episodio.',
  'tips.radio':
    'Busca emisoras por nombre, país o género. Pulsa el corazón para tenerlas siempre arriba, en «Tus favoritas».',
  'tips.offline':
    'Aquí decides cuánta música guarda el móvil para cuando no tengas internet. La app la va renovando sola.',
  'firstSteps.title': 'Primeros pasos',
  'firstSteps.progress': '{done} de {total}',
  'firstSteps.hide': 'Ocultar primeros pasos',
  'firstSteps.song': 'Consigue tu primera canción',
  'firstSteps.playlist': 'Crea una playlist',
  'firstSteps.radio': 'Guarda tu emisora de radio favorita',
  'firstSteps.help': 'Echa un vistazo a la ayuda',
  'welcome.1.title': 'Tu música, de verdad tuya',
  'welcome.1.text':
    'Aske Stream es como Spotify, pero la música es tuya: la consigues una vez y la escuchas cuando quieras, sin anuncios ni suscripciones.',
  'welcome.2.title': 'Consigue música en segundos',
  'welcome.2.text':
    'Busca canciones o playlists de YouTube y descárgalas con un toque desde la app de Android. También puedes importar tus archivos o enviar canciones desde el ordenador.',
  'welcome.3.title': 'Escucha donde sea',
  'welcome.3.text':
    'Sin internet, con la pantalla apagada y desde la pantalla de bloqueo. Con playlists, podcasts y miles de radios de todo el mundo.',
  'welcome.4.title': 'Tú decides dónde se guarda',
  'welcome.4.text':
    'Ahora eliges dónde guardar tu música: en este móvil (lo más sencillo), en tu Google Drive (para no perderla y tenerla también en el ordenador) o en tu propio Cloudflare. Puedes cambiarlo cuando quieras, y nadie más puede verla.',
  'welcome.next': 'Siguiente',
  'welcome.skip': 'Saltar',
  'welcome.start': 'Empezar',
  'welcome.step': 'Paso {n} de {total}',
  'setup.helpChoose': '¿No sabes cuál elegir?',
  'pair.problemsLink': '¿No conecta? Mira las soluciones',
  'pair.subtitleKeyOnly':
    'Escribe la clave de tu Aske Stream. Solo hay que hacerlo una vez en cada móvil u ordenador; luego la app entra sola.',
  'pair.helpKeyOnly':
    'La clave la tiene quien montó tu Cloudflare. Si fuiste tú, está en el archivo .env de la carpeta del proyecto, en la línea ASKE_ACCESS_KEY.',
  'settings.madeBy': 'Creada por',
  'settings.authorGithub': 'Otros proyectos del autor en GitHub',
  'settings.about': 'Acerca de',
  'settings.aboutText':
    'Aske Stream es una app de música de código abierto: la música es tuya y tú decides dónde se guarda: en el dispositivo, en tu Google Drive o en tu propio servidor gratuito de Cloudflare.',
  'settings.source': 'Código fuente en GitHub',
  'settings.persistent': 'Proteger las canciones descargadas',
  'settings.persistentOn': 'Activado: el navegador no las borrará',
  'settings.persistentOff':
    'Desactivado: si el ordenador se queda sin espacio, el navegador podría borrarlas',

  'toast.offline': 'Estás sin conexión',
  'folders.new': 'Nueva carpeta',
  'folders.namePlaceholder': 'Nombre de la carpeta',
  'folders.rename': 'Cambiar nombre',
  'folders.delete': 'Eliminar carpeta',
  'folders.deleteConfirm':
    '¿Eliminar la carpeta «{name}»? Sus playlists no se borran: vuelven a la lista principal.',
  'folders.empty':
    'Esta carpeta está vacía. Mueve aquí alguna playlist desde su menú «…» o arrastrándola.',
  'folders.notFound': 'Esta carpeta ya no existe.',
  'folders.playlistCount': '{count} playlists',
  'folders.playlistCount.one': '1 playlist',
  'playlists.menu': 'Más opciones',
  'playlists.moveToFolder': 'Mover a una carpeta',
  'playlists.moveOut': 'Sacar de la carpeta',
  'playlists.pickFolder': 'Elige una carpeta',
  'playlists.newFolderHere': 'Crear carpeta nueva',
  'playlists.merge': 'Juntar con otra playlist',
  'playlists.mergePick': 'Elige la playlist que quieres juntar',
  'playlists.coverPick': 'Elegir portada',
  'playlists.coverRemove': 'Quitar portada',
  'merge.title': 'Juntar playlists',
  'merge.explain':
    'Las canciones de «{source}» se añadirán al final de «{target}». Las que ya estén no se repiten.',
  'merge.deleteOther': 'Borrar «{source}» después',
  'merge.deleteOtherHint': 'Las canciones no se borran: siguen en tu biblioteca.',
  'merge.swap': 'Cambiar el orden',
  'merge.confirm': 'Juntar',
  'pin.pin': 'Fijar arriba',
  'pin.unpin': 'Quitar de arriba',
  'pin.pinned': 'Fijada arriba',
  'toast.pinFailed': 'No se ha podido fijar. Comprueba tu conexión y vuelve a probar.',
  'drag.handle': 'Arrastra para cambiarla de sitio o llevarla a una carpeta',
  'drag.folderHandle': 'Arrastra para cambiar el orden de la carpeta',
  'drag.dropRoot': 'Suelta aquí para sacarla de la carpeta',
  'toast.merged': 'Juntadas: {count} canciones nuevas en «{name}»',
  'toast.merged.one': 'Juntadas: 1 canción nueva en «{name}»',
  'toast.mergeTooBig':
    'No caben: juntas tendrían {total} canciones y una playlist admite hasta {max}. Quita algunas de una de las dos y vuelve a probar.',
  'toast.movedToFolder': 'Movida a la carpeta «{name}»',
  'toast.movedOut': 'Sacada de la carpeta',
  'toast.folderCreated': 'Carpeta creada',
  'toast.coverSaved': 'Portada guardada',
  'toast.coverBadImage': 'No se ha podido usar esa imagen. Prueba con otra foto.',
  'toast.coverStorageFull':
    'No hay espacio para guardar la portada. Libera espacio y vuelve a probar.',
  'toast.error': 'Algo ha salido mal',
  'toast.playlistTooBig':
    'Una playlist puede tener como máximo {max} canciones. Elige menos canciones.',
  'toast.playlistFull':
    'Una playlist puede tener como máximo {max} canciones: en «{name}» solo caben {free} más.',
  'toast.addedToPlaylist': 'Añadida a {name}',
  'toast.removedFromPlaylist': 'Quitada de {name}',
  'toast.liked': 'Añadida a Me gusta',
  'toast.unliked': 'Quitada de Me gusta',
  'toast.downloaded': 'Descargada',
  'toast.downloading': 'Descargando {count} canciones…',
  'toast.downloadFailed': 'La descarga ha fallado',
  'toast.downloadRemoved': 'Descarga eliminada',
  'toast.deleted': 'Eliminada',
  'toast.playlistCreated': 'Playlist creada',
  'toast.addedToQueue': 'Añadida a la cola',
  'toast.playNext': 'Sonará a continuación',
  'toast.notOffline': 'Esta canción no está descargada',
  'toast.playbackError': 'No se ha podido reproducir esta canción',
  'toast.stationSaved': 'Emisora guardada',
  'track.onDevice': 'Guardada en este dispositivo',
  'setup.title': '¿Dónde guardamos tu música?',
  'setup.subtitle':
    'Elige una opción. Podrás cambiarla después en Ajustes y no se borrará nada al hacerlo.',
  'setup.recommended': 'Recomendado',
  'setup.pros': 'Ventajas',
  'setup.cons': 'A tener en cuenta',
  'setup.choose': 'Usar esta opción',
  'setup.soon': 'Llegará en una próxima versión',
  'setup.device.title': 'Este dispositivo',
  'setup.device.desc':
    'Tu música se guarda dentro de la app, en este móvil u ordenador. No hay que configurar nada.',
  'setup.device.pros': 'Sin cuentas ni configuración|Suena sin internet|Totalmente gratis',
  'setup.device.cons':
    'Ocupa espacio de este dispositivo|La música solo está en este dispositivo|Si pierdes el dispositivo o desinstalas la app, se pierde la música',
  'setup.drive.title': 'Google Drive',
  'setup.drive.desc':
    'Tu música se guarda en tu propio Google Drive, en una carpeta privada que solo usa esta app.',
  'setup.drive.pros':
    'A salvo si pierdes el móvil|También la escuchas en el ordenador|Solo hay que iniciar sesión con Google|La app solo ve sus propios archivos, no el resto de tu Drive',
  'setup.drive.cons':
    '15 GB gratis, compartidos con Gmail y Google Fotos|Necesita internet, salvo las canciones guardadas para escuchar sin conexión|En el navegador, Google pide de vez en cuando un toque para seguir conectado',
  'setup.cloudflare.title': 'Cloudflare (avanzado)',
  'setup.cloudflare.desc':
    'Tu propio servidor de música privado, en el plan gratuito de Cloudflare. Ideal si alguien te ayuda a montarlo la primera vez.',
  'setup.cloudflare.pros':
    'La reproducción más rápida, en todos tus dispositivos|10 GB gratis (unas 2.500 canciones)|El móvil guarda una selección para escuchar sin conexión que se va renovando sola',
  'setup.cloudflare.cons':
    'Unos 10 minutos de configuración, con un ordenador|Cloudflare pide una tarjeta para activar el plan gratuito (no cobra nada dentro de los 10 GB)',
  'setup.sizeTitle': '¿Cuánto ocupa la música?',
  'setup.sizeIntro': 'Una canción normal (3–4 minutos) ocupa unos 4 MB.',
  'setup.sizeSongs': '{songs} canciones',
  'setup.sizeNote': 'Truco: tu móvil muestra el espacio libre en Ajustes → Almacenamiento.',
  'pair.urlLabel': 'Dirección de tu app en Cloudflare',
  'pair.urlHint': 'Tiene esta forma: https://aske-stream.tu-nombre.workers.dev',
  'setup.changeTitle': 'Cambiar dónde se guarda tu música',
  'setup.changeSubtitle':
    'Al cambiar no se borra nada. Si vuelves a una opción que ya usaste, tu música seguirá ahí y no tendrás que configurarla de nuevo.',
  'setup.cancel': 'Volver sin cambiar nada',
  'setup.current': 'En uso',
  'setup.keep': 'Seguir usando esta',
  'pair.problem.noInternet':
    'No hay conexión a internet. Revisa el Wi-Fi o los datos móviles y vuelve a intentarlo.',
  'pair.problem.unreachable':
    'No se encuentra tu servidor en esa dirección. Revisa que esté bien escrita (tiene esta forma: https://aske-stream.tu-nombre.workers.dev). Truco: ábrela en el navegador del móvil; si ves la app, la dirección es correcta.',
  'pair.problem.blocked':
    'Tu servidor responde, pero no deja entrar a la app. Suele pasar cuando tiene una versión antigua: pide a quien lo montó que lo actualice (en su ordenador: npm run deploy).',
  'pair.notAske': 'En esa dirección hay algo, pero no parece tu Aske Stream. Revisa la dirección.',
  'pair.details': 'Detalles técnicos (por si alguien te ayuda)',
  'pair.back': 'Elegir otra opción',
  'pair.notSetUp': '¿Dónde encuentro la dirección y la clave?',
  'library.import': 'Importar archivos',
  'library.importHint': 'Añade canciones que ya tengas en este dispositivo (MP3, M4A, FLAC, OGG…).',
  'library.emptyDevice':
    'Pulsa «Importar archivos» para añadir canciones que ya tengas, o usa «Descargar» en la app de Android para buscarlas en YouTube.',
  'toast.importing': 'Importando {count} canciones…',
  'toast.imported': '{count} canciones añadidas',
  'toast.importSkipped': '{count} ya estaban en tu biblioteca',
  'toast.importFailed': 'No se ha podido importar «{name}»',
  'offline.deviceHome':
    'Toda tu música está guardada en este dispositivo, así que ya suena sin internet. Los cambios automáticos de esta pantalla son para la música guardada en Google Drive o en Cloudflare.',
  'settings.storage': 'Dónde se guarda tu música',
  'settings.storageChange': 'Cambiar',
  'nav.podcasts': 'Podcasts',
  'podcasts.title': 'Podcasts',
  'podcasts.empty':
    'Aún no hay podcasts. Aquí van las charlas, entrevistas y vídeos largos, separados de tu música. Para mover algo aquí, abre su menú ⋮ y elige «Mover a Podcasts».',
  'podcasts.episodes': '{count} episodios',
  'podcasts.finished': 'Escuchado',
  'podcasts.left': 'Quedan {time}',
  'podcasts.markPlayed': 'Marcar como escuchado',
  'podcasts.markUnplayed': 'Marcar como no escuchado',
  'podcasts.speed': 'Velocidad de reproducción',
  'podcasts.back': 'Atrás 15 segundos',
  'podcasts.forward': 'Adelante 30 segundos',
  'track.toPodcasts': 'Mover a Podcasts',
  'track.toMusic': 'Mover a Música',
  'toast.movedToPodcasts': 'Movido a Podcasts',
  'toast.movedToMusic': 'Movido a Música',
  'queue.title': 'Cola',
  'queue.clear': 'Vaciar',
  'similar.button': 'Canciones parecidas',
  'similar.buttonAgain': 'Cambiar parecidas',
  'similar.working': 'Buscando canciones parecidas…',
  'similar.added': 'Añadidas {count} canciones parecidas',
  'similar.added.one': 'Añadida 1 canción parecida',
  'similar.none': 'No encontramos canciones parecidas. Prueba con otra canción.',
  'similar.offline': 'Para buscar parecidas hace falta internet. Conéctate y vuelve a probar.',
  'similar.youtubeFailed':
    'YouTube no responde ahora mismo. No hemos añadido nada; prueba en un rato.',
  'similar.nothingPlaying': 'Pon una canción y después pulsa la chispa.',
  'similar.sparkLabel': 'Sugerida',
  'similar.removed': 'Hemos quitado las sugeridas al cambiar de lista',
  'similar.keep': 'Guardar en mi música',
  'similar.tip':
    'La chispa marca las canciones sugeridas. Las que vienen de YouTube se descargan solas y se borran 15 minutos después de sonar, salvo que pulses «Guardar en mi música».',
  'settings.similarIncludeOwn': 'Parecidas: incluir también tus canciones',
  'settings.similarIncludeOwnHint': 'Apagado, solo se añaden canciones nuevas que aún no tienes.',
  'similar.preparing': 'Preparando esta canción… Tarda unos segundos.',
  'similar.couldNotPrepare': 'No hemos podido preparar «{title}». Pasamos a la siguiente.',
  'similar.noneNew':
    'No encontramos canciones nuevas parecidas. Prueba con otra canción o, en Ajustes, incluye también las tuyas.',
  'queue.nextFrom': 'A continuación de: {name}',
  'queue.next': 'A continuación',
  'queue.empty':
    'No hay nada más para reproducir. Añade canciones con «Añadir a la cola» o deslizando una canción hacia la derecha.',
  'queue.hint':
    'Arrastra ⠿ para cambiar el orden. Las canciones de la cola siempre suenan primero.',
  'queue.remove': 'Quitar',
  'queue.drag': 'Arrastra para reordenar',
  'toast.addedManyToQueue': '{count} canciones añadidas a la cola',
  'select.start': 'Seleccionar',
  'select.count': '{count} seleccionadas',
  'select.all': 'Seleccionar todas',
  'select.addToPlaylist': 'Playlist',
  'select.queue': 'Cola',
  'select.like': 'Me gusta',
  'select.download': 'Descargar',
  'select.cancel': 'Cancelar selección',
  'select.addTo': 'Añadir a «{name}»',
  'select.hint': 'Truco: mantén pulsada una canción para seleccionar varias a la vez.',
  'select.pickHint': 'Toca las canciones que quieras añadir a «{name}» y pulsa el botón de abajo.',
  'playlists.addSongs': 'Añadir canciones',
  'toast.likedMany': '{count} canciones añadidas a Me gusta',
  'settings.appearance': 'Apariencia',
  'settings.theme': 'Claro u oscuro',
  'settings.themeDark': 'Oscuro',
  'settings.themeLight': 'Claro',
  'settings.themeAuto': 'Automático',
  'settings.themeHint': 'Automático usa el mismo modo que tu móvil u ordenador.',
  'settings.playback': 'Reproducción',
  'settings.dataSaver': 'Ahorro de datos',
  'settings.dataSaverHint':
    'Cuando pulsas Reproducir en una lista, primero suenan las canciones guardadas en este dispositivo y después las que necesitan internet. Si tocas una canción concreta, suena esa.',
  'settings.crossfade': 'Transición entre canciones',
  'settings.crossfadeHint':
    'La siguiente canción empieza mientras se apaga la actual. Con 0 s, una detrás de otra como siempre.',
  'settings.crossfadeOff': 'Sin transición',
  'settings.crossfadeSeconds': '{n} s',
  'settings.crossfadeSeconds.one': '{n} s',
  'radio.httpOnly':
    'Esta emisora usa una conexión antigua (http://) que los navegadores bloquean. En la app de Android sí suena.',
  'common.settings': 'Ajustes',
  'playlists.reorder': 'Cambiar orden',
  'playlists.reorderDone': 'Hecho',
  'setup.drive.connect': 'Conectar con Google',
  'setup.drive.whatHappens':
    'Se abrirá una ventana de Google para elegir tu cuenta y dar permiso. La app solo puede ver los archivos que ella misma crea: el resto de tu Drive sigue siendo privado.',
  'setup.drive.unverified':
    'Google puede avisarte de que la app no está verificada. Es normal en apps gratuitas como esta: pulsa «Configuración avanzada», luego «Ir a Aske Stream (no seguro)» y «Continuar».',
  'setup.drive.unverifiedHelp': 'Ver los pasos con detalle',
  'setup.drive.err.canceled':
    'Has cerrado la ventana de Google sin terminar. Pulsa «Conectar con Google» para intentarlo otra vez.',
  'setup.drive.err.offline':
    'No hay conexión a internet. Revisa el Wi-Fi o los datos móviles y vuelve a intentarlo.',
  'setup.drive.err.notRegistered':
    'Google no deja entrar a esta copia de la app porque aún no está dada de alta en Google. No es culpa tuya: avisa a quien te pasó la app (tiene que registrarla en Google Cloud; los pasos están en docs/google-drive.md).',
  'setup.drive.err.blocked':
    'El navegador ha bloqueado la ventana de Google, o no se ha dado permiso. Permite las ventanas emergentes para esta página, vuelve a intentarlo y, en la ventana de Google, pulsa «Continuar» o «Permitir».',
  'setup.drive.err.other':
    'Google no ha dejado conectar. Vuelve a intentarlo en un momento; si sigue pasando, abre los detalles y enséñaselos a quien te ayude.',
  'toast.importingDrive': 'Subiendo {count} canciones a tu Google Drive…',
  'library.importHintDrive':
    'Sube a tu Google Drive canciones que ya tengas en este dispositivo (MP3, M4A, FLAC, OGG…).',
  'library.emptyDrive':
    'Pulsa «Importar archivos» para subir canciones que ya tengas, o usa «Descargar» en la app de Android para buscarlas en YouTube. Todo se guarda en tu Google Drive.',
  'dl.whereDrive':
    'Las canciones se guardan en tu Google Drive (carpeta «Aske Stream»), así también las tienes en el ordenador.',
  'dl.err.driveFull':
    'Tu Google Drive está lleno. Libera espacio en Drive (o en Gmail o Google Fotos, que comparten esos 15 GB) y vuelve a intentarlo.',
  'dl.err.driveAuth':
    'Google pide que vuelvas a confirmar el acceso. Pulsa «Volver a conectar» arriba y luego «Reintentar».',
  'drive.reconnectText':
    'Para seguir usando tu Google Drive, Google pide que confirmes que eres tú.',
  'drive.reconnect': 'Volver a conectar',
  'drive.reconnectFailed': 'No se ha podido conectar con Google. Inténtalo otra vez.',
  'storage.drive': 'Tu Google Drive',
  'storage.driveMusic': 'Tu música ocupa {size} ({count} canciones)',
  'storage.driveMusic.one': 'Tu música ocupa {size} (1 canción)',
  'storage.driveFull': 'Tu Google Drive está lleno: no caben más canciones.',
  'storage.driveAlmostFull':
    'Tu Google Drive está casi lleno. Borra canciones que ya no escuches, o libera espacio en Gmail o Google Fotos.',
  'storage.driveHint':
    'Los 15 GB gratis de Google se comparten entre Drive, Gmail y Google Fotos. La barra muestra todo lo que usa tu cuenta, no solo la música.',
  'storage.driveUnavailable': 'Ahora no se puede consultar tu Google Drive (¿sin internet?).',
  'settings.driveDisconnect': 'Desconectar de Google Drive',
  'settings.driveDisconnectConfirm':
    '¿Desconectar tu cuenta de Google en este dispositivo? Tu música sigue en tu Google Drive y no se borra nada. Para volver, elige Google Drive e inicia sesión otra vez.',
  'settings.driveDisconnected': 'Desconectado de Google Drive',
  'copy.title': 'Copiar tu música',
  'copy.from': 'De: {place}',
  'copy.to': 'A: {place}',
  'copy.place.device': 'Este dispositivo',
  'copy.place.drive': 'Google Drive',
  'copy.place.cloudflare': 'Cloudflare',
  'copy.offer':
    '¿Copiamos {count} canciones, con tus «me gusta», tus playlists y tus radios favoritas?',
  'copy.offer.one':
    '¿Copiamos 1 canción, con tus «me gusta», tus playlists y tus radios favoritas?',
  'copy.explain':
    'No se borra nada del sitio de origen. Se copian también tus carpetas y las portadas de tus playlists. Puedes parar cuando quieras: al volver a pulsar, sigue por donde iba y no copia nada dos veces. Mejor con Wi-Fi.',
  'copy.start': 'Copiar',
  'copy.later': 'Ahora no',
  'copy.resume': 'Seguir copiando',
  'copy.cancel': 'Cancelar',
  'copy.progress': '{done} de {total}',
  'copy.keepOpen': 'Deja la app abierta y la pantalla encendida hasta que termine.',
  'copy.notEnoughSpace':
    'Parece que no hay sitio suficiente: faltan unos {size}. Libera espacio en el destino o copia solo una parte.',
  'copy.stopped.cancelled': 'Has parado la copia. Pulsa «Seguir copiando» cuando quieras.',
  'copy.stopped.offline': 'Se ha cortado internet. Cuando vuelva, pulsa «Seguir copiando».',
  'copy.stopped.auth':
    'Hay que volver a entrar en la cuenta del destino o del origen. Conéctate otra vez y pulsa «Seguir copiando».',
  'copy.stopped.full': 'El destino está lleno: libera espacio y pulsa «Seguir copiando».',
  'copy.reconnectGoogle': 'Volver a conectar con Google',
  'copy.done': 'Listo: {copied} copiadas, {already} ya estaban.',
  'copy.unsupported':
    '{count} canciones no se copiarán porque Cloudflare solo admite el formato Opus (el de YouTube). Siguen donde estaban.',
  'copy.unsupported.one':
    '1 canción no se copiará porque Cloudflare solo admite el formato Opus (el de YouTube). Sigue donde estaba.',
  'copy.failed':
    '{count} canciones no se han podido copiar. Pulsa «Seguir copiando» para intentarlo otra vez.',
  'copy.failed.one':
    '1 canción no se ha podido copiar. Pulsa «Seguir copiando» para intentarlo otra vez.',
  'copy.playlistFull':
    'La playlist «{name}» tiene {count} canciones y no caben todas en el destino: se han copiado las primeras que caben.',
  'copy.close': 'Cerrar',
  'copy.fromOther': 'Copiar música de otro sitio',
  'copy.nothing': 'No hay música que copiar desde otro sitio.',

  'sleep.title': 'Temporizador para dormir',
  'sleep.minutes': '{count} min',
  'sleep.seconds': '{count} s',
  'sleep.hours': '{count} h',
  'sleep.custom': 'Otro tiempo',
  'sleep.customHint': 'Hasta 8 horas',
  'sleep.endOfTrack': 'Al acabar la canción',
  'sleep.remove': 'Quitar temporizador',
  'sleep.change': 'Cambiar el tiempo',
  'sleep.remaining': 'Se apaga en {time}',
  'sleep.set': 'La música se parará en {time}',
  'sleep.setEndOfTrack': 'La música se parará al acabar esta canción',
  'sleep.stopped': 'Temporizador: música parada',
  'sleep.start': 'Activar',
  'sleep.hoursLabel': 'Horas',
  'sleep.minutesLabel': 'Minutos',
  ...pairingEs,
  ...sessionsEs,
  ...movedEs,
  ...backupEs,
  ...repairEs,
  ...oldWorkerEs,
  ...updateAndroidEs,
  ...widgetEs,
  ...deviceLinkEs,
  ...lyricsEs,
  ...autoEs,
  ...ytEngineEs,
  ...otherDeviceEs,
  ...shareEs,
  ...parcelEs,
  ...pickEs,
  ...jamEs,
  ...statsEs,
  ...studyEs,
  ...groupsEs,
  ...podcastsEs,
  ...playbackEs,
  ...libraryScopeEs,
  ...downloadsEs,
  ...jamRemoteEs,
  ...groupListEs,
  ...groupLookEs,
  ...cloudflareSetupEs,
  ...youtubeMoreEs,
  ...spotifyGuideEs,
  ...spotifyStartEs,
  ...spotifyRunEs,
  ...spotifySendEs,
  ...spotifyAccessEs,
  ...importHubEs,
  ...exportOutEs,
  ...spotifyViewEs,
  ...recommendEs,
  ...settingsMenuEs,
  ...radioLiveEs,
  ...posterEs,
  ...noticesEs,
  ...insightsEs,
  ...radioEditEs,
  ...radioHomeEs,
  ...storiesEs,
};
