/** Texts for shared playlists (links through the Hub). English is the source. */
export const shareEn = {
  'shareIn.audioList':
    'Aske Stream only downloads single songs from SoundCloud and Bandcamp, not playlists or albums. Open one song and share its link.',
  'hub.err.invalid_request': 'Something went wrong with that request. Try again.',
  'hub.err.not_found':
    'This link does not exist. Maybe it was deleted. Ask your friend for a new one.',
  'hub.err.expired': 'This link has expired. Links last 90 days: ask your friend for a new one.',
  'hub.err.rate_limited': 'You are doing this too often. Wait a few minutes and try again.',
  'hub.err.too_many_songs': 'This playlist has too many songs to be shared.',
  'hub.err.jam_full': 'This Jam is full. Ask the host to make room.',
  'hub.err.queue_full': 'The queue is full. Wait until some songs have played.',
  'hub.err.member_limit':
    'You have added too many songs that are still waiting. Wait for some to play.',
  'hub.err.not_host': 'Only the host can do that.',
  'hub.err.search_unavailable': 'Search is not available right now. Try again in a moment.',
  'hub.err.app_outdated': 'Your app is too old to receive this. Update Aske Stream and try again.',
  'hub.err.spotify_not_found':
    'We cannot find that Spotify playlist. Check the link and make sure the playlist is public.',
  'hub.err.spotify_unavailable': 'We cannot read Spotify right now. Try again in a few minutes.',
  'hub.err.internal_error': 'Something went wrong on our side. Try again in a moment.',
  'hub.err.network': 'No connection. Check your internet and try again.',
  'hub.err.unavailable': 'This feature is coming soon.',

  'share.button': 'Share',
  'share.title': 'Share this playlist',
  'share.intro':
    'Anyone who opens the link sees the list and can listen to each song on YouTube or Spotify. With Aske, they can download it too.',
  'share.comingSoon': 'Coming soon',
  'share.comingSoonText': 'Sharing playlists is not ready yet. It will arrive in a future update.',
  'share.noYoutube':
    'This playlist has no songs that come from YouTube, so there is nothing to share. Only songs downloaded from YouTube can be shared.',
  'share.creating': 'Creating the link…',
  'share.qrLabel': 'QR code with the link to the playlist',
  'share.link': 'Link',
  'share.shareLink': 'Share link',
  'share.copyLink': 'Copy link',
  'share.shareText': 'Listen to my playlist "{name}" in Aske Stream',
  'share.copied': 'Link copied',
  'share.expires': 'Expires on {date}',
  'share.skipped': '{count} songs cannot be shared because they do not come from YouTube',
  'share.skipped.one': '1 song cannot be shared because it does not come from YouTube',
  'share.stop': 'Stop sharing',
  'share.stopped': 'This playlist is no longer shared',
  'share.open': 'Open a shared link',
  'share.openTitle': 'Open a shared link',
  'share.openText': 'Paste the link a friend sent you, or scan its QR code.',
  'share.openPlaceholder': 'Paste the link here',
  'share.openGo': 'Open',
  'share.scan': 'Scan QR code',
  'share.invalidLink': 'That is not a shared playlist link. Check it and try again.',
  'share.scannerUnavailable': 'The scanner cannot open on this phone. Paste the link instead.',

  'shared.title': 'Shared playlist',
  'shared.loading': 'Loading the playlist…',
  'shared.have': 'You already have {count} of these songs',
  'shared.have.one': 'You already have 1 of these songs',
  'shared.expires': 'The link expires on {date}',
  'shared.download': 'Download to my library',
  'shared.webOnly': 'To download these songs, open this link in the Android app.',
  'shared.start': 'Start using Aske Stream',
  'shared.nothingToDownload': 'You already have all of these songs. They were added to a playlist.',
  'shared.queued': 'Downloading the missing songs',
  'shared.back': 'Back',

  'share.friendsTitle': 'With friends',
  'share.receive': 'Receive',
  'share.tipFriends':
    'Here you receive your friends’ playlists, start a Jam or enter your groups. To share a playlist, open its ⋮ menu.',

  'plsel.count': '{count} playlists',
  'plsel.count.one': '1 playlist',
  'plsel.queue': 'Queue',
  'plsel.download': 'Download',

  'shareOut.menu': 'Share outside Aske',
  'shareOut.title': 'Share this song',
  'shareOut.youtube': 'YouTube link',
  'shareOut.youtubeSearch': 'Search on YouTube',
  'shareOut.spotify': 'Search on Spotify',
  'shareOut.spotifyHint': 'Spotify opens a search with the song name. Another version may come up.',
  'shareOut.searchHint': 'This song does not come from YouTube, so a search is sent.',
  'shareOut.text': 'Listen to “{title}” by {artist}',
  'shareOut.textNoArtist': 'Listen to “{title}”',
  'shareOut.failed': 'It could not be shared. Try again.',
  'shared.openHint':
    'No Aske Stream? Tap YouTube or Spotify next to a song to listen there. Spotify opens a search.',
  'shared.openYoutube': 'Open “{title}” on YouTube',
  'shared.openSpotify': 'Search for “{title}” on Spotify',
} as const;

export const shareEs: Record<keyof typeof shareEn, string> = {
  'shareIn.audioList':
    'Aske Stream solo baja canciones sueltas de SoundCloud y Bandcamp, no listas ni álbumes. Abre una canción y comparte su enlace.',
  'hub.err.invalid_request': 'Algo ha ido mal con esa petición. Inténtalo otra vez.',
  'hub.err.not_found': 'Este enlace no existe. Quizá lo han borrado. Pide a tu amigo uno nuevo.',
  'hub.err.expired':
    'Este enlace ha caducado. Los enlaces duran 90 días: pide a tu amigo uno nuevo.',
  'hub.err.rate_limited':
    'Lo estás haciendo demasiado seguido. Espera unos minutos y prueba otra vez.',
  'hub.err.too_many_songs': 'Esta playlist tiene demasiadas canciones para compartirla.',
  'hub.err.jam_full': 'Esta Jam está llena. Pide al anfitrión que haga hueco.',
  'hub.err.queue_full': 'La cola está llena. Espera a que suenen algunas canciones.',
  'hub.err.member_limit':
    'Has añadido demasiadas canciones que siguen esperando. Espera a que suenen algunas.',
  'hub.err.not_host': 'Solo el anfitrión puede hacer eso.',
  'hub.err.search_unavailable': 'La búsqueda no está disponible ahora. Prueba en un momento.',
  'hub.err.app_outdated':
    'Tu app es demasiado antigua para recibir esto. Actualiza Aske Stream y vuelve a intentarlo.',
  'hub.err.spotify_not_found':
    'No encontramos esa playlist de Spotify. Revisa el enlace y comprueba que la playlist es pública.',
  'hub.err.spotify_unavailable':
    'Ahora no podemos leer Spotify. Vuelve a intentarlo en unos minutos.',
  'hub.err.internal_error': 'Algo ha fallado por nuestra parte. Prueba en un momento.',
  'hub.err.network': 'Sin conexión. Revisa tu internet y vuelve a intentarlo.',
  'hub.err.unavailable': 'Esta función llegará pronto.',

  'share.button': 'Compartir',
  'share.title': 'Compartir esta playlist',
  'share.intro':
    'Quien abra el enlace verá la lista y podrá escuchar cada canción en YouTube o Spotify. Si tiene Aske, también puede descargarla.',
  'share.comingSoon': 'Próximamente',
  'share.comingSoonText':
    'Compartir playlists aún no está listo. Llegará en una próxima actualización.',
  'share.noYoutube':
    'Esta playlist no tiene canciones que vengan de YouTube, así que no hay nada que compartir. Solo se pueden compartir las canciones descargadas de YouTube.',
  'share.creating': 'Creando el enlace…',
  'share.qrLabel': 'Código QR con el enlace a la playlist',
  'share.link': 'Enlace',
  'share.shareLink': 'Compartir enlace',
  'share.copyLink': 'Copiar enlace',
  'share.shareText': 'Escucha mi playlist «{name}» en Aske Stream',
  'share.copied': 'Enlace copiado',
  'share.expires': 'Caduca el {date}',
  'share.skipped': '{count} canciones no se pueden compartir porque no vienen de YouTube',
  'share.skipped.one': '1 canción no se puede compartir porque no viene de YouTube',
  'share.stop': 'Dejar de compartir',
  'share.stopped': 'Esta playlist ya no está compartida',
  'share.open': 'Abrir enlace compartido',
  'share.openTitle': 'Abrir enlace compartido',
  'share.openText': 'Pega el enlace que te ha enviado un amigo, o escanea su código QR.',
  'share.openPlaceholder': 'Pega aquí el enlace',
  'share.openGo': 'Abrir',
  'share.scan': 'Escanear código QR',
  'share.invalidLink': 'Eso no es un enlace de playlist compartida. Revísalo y prueba otra vez.',
  'share.scannerUnavailable': 'El escáner no se puede abrir en este móvil. Pega el enlace.',

  'shared.title': 'Playlist compartida',
  'shared.loading': 'Cargando la playlist…',
  'shared.have': 'Ya tienes {count} de estas canciones',
  'shared.have.one': 'Ya tienes 1 de estas canciones',
  'shared.expires': 'El enlace caduca el {date}',
  'shared.download': 'Descargar en mi biblioteca',
  'shared.webOnly': 'Para descargar estas canciones, abre este enlace en la app de Android.',
  'shared.start': 'Empezar a usar Aske Stream',
  'shared.nothingToDownload': 'Ya tienes todas estas canciones. Se han añadido a una playlist.',
  'shared.queued': 'Descargando las canciones que faltan',
  'shared.back': 'Volver',

  'share.friendsTitle': 'Con amigos',
  'share.receive': 'Recibir',
  'share.tipFriends':
    'Aquí recibes las playlists de tus amigos, haces una Jam o entras en tus grupos. Para compartir una playlist, abre su menú ⋮.',

  'plsel.count': '{count} playlists',
  'plsel.count.one': '1 playlist',
  'plsel.queue': 'Cola',
  'plsel.download': 'Descargar',

  'shareOut.menu': 'Compartir fuera de Aske',
  'shareOut.title': 'Compartir esta canción',
  'shareOut.youtube': 'Enlace de YouTube',
  'shareOut.youtubeSearch': 'Buscarla en YouTube',
  'shareOut.spotify': 'Buscarla en Spotify',
  'shareOut.spotifyHint':
    'En Spotify se abre una búsqueda con el nombre de la canción. Puede salir otra versión.',
  'shareOut.searchHint': 'Esta canción no viene de YouTube, así que se manda una búsqueda.',
  'shareOut.text': 'Escucha “{title}”, de {artist}',
  'shareOut.textNoArtist': 'Escucha “{title}”',
  'shareOut.failed': 'No se ha podido compartir. Prueba otra vez.',
  'shared.openHint':
    '¿No tienes Aske Stream? Toca YouTube o Spotify junto a una canción para escucharla allí. En Spotify se abre una búsqueda.',
  'shared.openYoutube': 'Abrir “{title}” en YouTube',
  'shared.openSpotify': 'Buscar “{title}” en Spotify',
};

export const shareEu: Record<keyof typeof shareEn, string> = {
  'shareIn.audioList':
    'Aske Stream-ek SoundCloud eta Bandcamp-eko kanta bakarrak soilik jaisten ditu, ez zerrendak ezta albumak ere. Ireki kanta bat eta partekatu bere esteka.',
  'hub.err.invalid_request': 'Zerbait gaizki atera da eskaerarekin. Saiatu berriro.',
  'hub.err.not_found':
    'Esteka hau ez da existitzen. Agian ezabatu dute. Eskatu zure lagunari berri bat.',
  'hub.err.expired':
    'Esteka hau iraungi da. Esteken iraupena 90 egunekoa da: eskatu zure lagunari berri bat.',
  'hub.err.rate_limited': 'Eskaera gehiegi egin dituzu. Itxaron minutu batzuk eta saiatu berriro.',
  'hub.err.too_many_songs': 'Zerrenda honek abesti gehiegi ditu partekatzeko.',
  'hub.err.jam_full': 'Jam hau beteta dago. Eskatu antolatzaileari tokia egiteko.',
  'hub.err.queue_full': 'Ilara beteta dago. Itxaron abesti batzuk jo arte.',
  'hub.err.member_limit':
    'Itxaroten ari diren abesti gehiegi gehitu dituzu. Itxaron batzuk jo arte.',
  'hub.err.not_host': 'Antolatzaileak bakarrik egin dezake hori.',
  'hub.err.search_unavailable': 'Bilaketa ez dago erabilgarri orain. Saiatu une batean.',
  'hub.err.app_outdated':
    'Zure aplikazioa zaharregia da hau jasotzeko. Eguneratu Aske Stream eta saiatu berriro.',
  'hub.err.spotify_not_found':
    'Ez dugu Spotifyko zerrenda hori aurkitzen. Begiratu esteka eta egiaztatu zerrenda publikoa dela.',
  'hub.err.spotify_unavailable':
    'Orain ezin dugu Spotify irakurri. Saiatu berriro minutu batzuk barru.',
  'hub.err.internal_error': 'Zerbait gaizki atera da gure aldetik. Saiatu une batean.',
  'hub.err.network': 'Konexiorik ez. Egiaztatu zure internet eta saiatu berriro.',
  'hub.err.unavailable': 'Funtzio hau laster iritsiko da.',

  'share.button': 'Partekatu',
  'share.title': 'Partekatu zerrenda hau',
  'share.intro':
    'Esteka irekitzen duenak zerrenda ikusiko du eta abesti bakoitza YouTuben edo Spotifyn entzun ahal izango du. Aske badu, deskargatu ere bai.',
  'share.comingSoon': 'Laster',
  'share.comingSoonText':
    'Zerrendak partekatzea ez dago oraindik prest. Hurrengo eguneraketa batean iritsiko da.',
  'share.noYoutube':
    'Zerrenda honek ez du YouTubetik datorren abestirik, beraz ez dago partekatzeko ezer. YouTubetik deskargatutako abestiak bakarrik partekatu daitezke.',
  'share.creating': 'Esteka sortzen…',
  'share.qrLabel': 'Zerrendaren estekaren QR kodea',
  'share.link': 'Esteka',
  'share.shareLink': 'Partekatu esteka',
  'share.copyLink': 'Kopiatu esteka',
  'share.shareText': 'Entzun nire «{name}» zerrenda Aske Stream-en',
  'share.copied': 'Esteka kopiatuta',
  'share.expires': '{date}(e)an iraungitzen da',
  'share.skipped': '{count} abesti ezin dira partekatu YouTubetik ez datozelako',
  'share.skipped.one': 'Abesti 1 ezin da partekatu YouTubetik ez datorrelako',
  'share.stop': 'Utzi partekatzeari',
  'share.stopped': 'Zerrenda hau ez dago jada partekatuta',
  'share.open': 'Ireki partekatutako esteka',
  'share.openTitle': 'Ireki partekatutako esteka',
  'share.openText': 'Itsatsi lagun batek bidali dizun esteka, edo eskaneatu bere QR kodea.',
  'share.openPlaceholder': 'Itsatsi hemen esteka',
  'share.openGo': 'Ireki',
  'share.scan': 'Eskaneatu QR kodea',
  'share.invalidLink':
    'Hori ez da partekatutako zerrenda baten esteka. Egiaztatu eta saiatu berriro.',
  'share.scannerUnavailable': 'Eskanerra ezin da ireki telefono honetan. Itsatsi esteka.',

  'shared.title': 'Partekatutako zerrenda',
  'shared.loading': 'Zerrenda kargatzen…',
  'shared.have': 'Abesti hauetatik {count} badituzu dagoeneko',
  'shared.have.one': 'Abesti hauetatik 1 baduzu dagoeneko',
  'shared.expires': 'Esteka {date}(e)an iraungitzen da',
  'shared.download': 'Deskargatu nire liburutegian',
  'shared.webOnly': 'Abesti hauek deskargatzeko, ireki esteka hau Android aplikazioan.',
  'shared.start': 'Hasi Aske Stream erabiltzen',
  'shared.nothingToDownload': 'Abesti guztiak badituzu dagoeneko. Zerrenda batera gehitu dira.',
  'shared.queued': 'Falta diren abestiak deskargatzen',
  'shared.back': 'Atzera',

  'share.friendsTitle': 'Lagunekin',
  'share.receive': 'Jaso',
  'share.tipFriends':
    'Hemen zure lagunen zerrendak jasotzen dituzu, Jam bat egiten duzu edo zure taldeetan sartzen zara. Zerrenda bat partekatzeko, ireki bere ⋮ menua.',

  'plsel.count': '{count} zerrenda',
  'plsel.count.one': 'Zerrenda 1',
  'plsel.queue': 'Ilara',
  'plsel.download': 'Deskargatu',

  'shareOut.menu': 'Partekatu Asketik kanpo',
  'shareOut.title': 'Partekatu abesti hau',
  'shareOut.youtube': 'YouTubeko esteka',
  'shareOut.youtubeSearch': 'Bilatu YouTuben',
  'shareOut.spotify': 'Bilatu Spotifyn',
  'shareOut.spotifyHint':
    'Spotifyn abestiaren izenarekin bilaketa bat irekitzen da. Beste bertsio bat ager daiteke.',
  'shareOut.searchHint': 'Abesti hau ez dator YouTubetik, beraz bilaketa bat bidaltzen da.',
  'shareOut.text': 'Entzun “{title}” ({artist})',
  'shareOut.textNoArtist': 'Entzun “{title}”',
  'shareOut.failed': 'Ezin izan da partekatu. Saiatu berriro.',
  'shared.openHint':
    'Ez duzu Aske Stream? Sakatu YouTube edo Spotify abesti baten ondoan, han entzuteko. Spotifyn bilaketa bat irekitzen da.',
  'shared.openYoutube': 'Ireki “{title}” YouTuben',
  'shared.openSpotify': 'Bilatu “{title}” Spotifyn',
};
