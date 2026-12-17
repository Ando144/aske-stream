/** Texts for searching, reviewing and finishing a Spotify import. English is the source. */
export const spotifyRunEn = {
  'spRun.progress.waiting': 'Waiting for its turn',
  'spRun.progress.searching': 'Searching for {n} of {total}',
  'spRun.progress.saving': 'Saving your playlist…',
  'spRun.progress.left': '{count} songs left to search',
  'spRun.progress.left.one': '1 song left to search',
  'spRun.progress.next': 'After this: {count} more playlists',
  'spRun.progress.next.one': 'After this: 1 more playlist',
  'spRun.progress.text':
    'You can use the rest of the app. If you close the app, it will carry on where it left off when you open it again.',
  'spRun.progress.cancel': 'Cancel',
  'spRun.progress.cancelConfirm':
    'Stop bringing “{name}”? What we have searched so far for this playlist will be lost.',
  'spRun.progress.cancelYes': 'Stop bringing it',

  'spRun.review.intro':
    'We’re not sure about these {count} songs. Listen and pick the right one; if you don’t know, skip it.',
  'spRun.review.intro.one':
    'We’re not sure about this song. Listen and pick the right one; if you don’t know, skip it.',
  'spRun.review.counter': 'Question {n} of {total}',
  'spRun.review.original': 'In your Spotify playlist',
  'spRun.review.question': 'Which of these is it?',
  'spRun.review.this': 'This one',
  'spRun.review.skip': 'I don’t know, skip it',
  'spRun.review.back': 'Back',
  'spRun.review.readyTitle': 'That’s all of them',
  'spRun.review.readyText':
    'You picked {chosen} and skipped {skipped}. If you want to change something, go back.',
  'spRun.review.finish': 'Get my songs',

  'spRun.preview.play': 'Listen to {title}',
  'spRun.preview.pause': 'Pause {title}',
  'spRun.preview.loading': 'Getting it ready, it takes a few seconds…',
  'spRun.preview.failed': 'We can’t play this one here. You can listen to it on YouTube.',
  'spRun.preview.youtube': 'Watch on YouTube',

  'spRun.result.title': 'Your playlist is ready',
  'spRun.result.noneTitle': 'We couldn’t bring any songs',
  'spRun.result.brought': 'We brought {count} songs.',
  'spRun.result.brought.one': 'We brought 1 song.',
  'spRun.result.had': 'You already had {count} of them.',
  'spRun.result.had.one': 'You already had 1 of them.',
  'spRun.result.downloading': '{count} are downloading: you can close the app.',
  'spRun.result.downloading.one': '1 is downloading: you can close the app.',
  'spRun.result.skipped': 'You skipped {count} songs.',
  'spRun.result.skipped.one': 'You skipped 1 song.',
  'spRun.result.overflow':
    '{count} songs didn’t fit: a playlist holds 1000 at most. You can search for them and put them in another playlist.',
  'spRun.result.overflow.one':
    '1 song didn’t fit: a playlist holds 1000 at most. You can search for it and put it in another playlist.',
  'spRun.result.split':
    '“{name}” has {tracks} songs and only {max} fit in one playlist, so it is split into {count} playlists, with these names:',
  'spRun.result.splitSome':
    '“{name}” has {tracks} songs and only {max} fit in one playlist, so it is split into {count} playlists. These are the ones here:',
  'spRun.result.splitPending': 'The other parts will appear as we finish them.',
  'spRun.result.missing': '{count} songs were not found',
  'spRun.result.missing.one': '1 song was not found',
  'spRun.result.missingText':
    'Tap “Search myself” to look for each one. When you find it, download it and add it to your playlist.',
  'spRun.result.search': 'Search myself',
  'spRun.result.searchFailed':
    'We couldn’t search for {count} songs. Check that you have Wi-Fi or mobile data.',
  'spRun.result.searchFailed.one':
    'We couldn’t search for 1 song. Check that you have Wi-Fi or mobile data.',
  'spRun.result.searchAgain': 'Search for them again',
  'spRun.result.searchAgain.one': 'Search for it again',
  'spRun.result.help': 'Why are songs missing?',
  'spRun.result.listen': 'Listen to the playlist',
  'spRun.result.another': 'Bring another playlist',
  'spRun.result.failedTitle': 'We couldn’t finish this playlist',
  'spRun.result.failedText':
    'Something went wrong while bringing “{name}”. Check that you have Wi-Fi or mobile data and free space on your phone, then bring it again.',
  'spRun.result.retry': 'Bring it again',
} as const;

export const spotifyRunEs: Record<keyof typeof spotifyRunEn, string> = {
  'spRun.progress.waiting': 'Esperando su turno',
  'spRun.progress.searching': 'Buscando {n} de {total}',
  'spRun.progress.saving': 'Guardando tu playlist…',
  'spRun.progress.left': 'Quedan {count} canciones por buscar',
  'spRun.progress.left.one': 'Queda 1 canción por buscar',
  'spRun.progress.next': 'Después: {count} playlists más',
  'spRun.progress.next.one': 'Después: 1 playlist más',
  'spRun.progress.text':
    'Puedes usar el resto de la app. Si cierras la app, seguirá por donde iba al abrirla.',
  'spRun.progress.cancel': 'Cancelar',
  'spRun.progress.cancelConfirm':
    '¿Dejar de traer «{name}»? Se perderá lo que llevamos buscado de esta playlist.',
  'spRun.progress.cancelYes': 'Dejar de traerla',

  'spRun.review.intro':
    'No estamos seguros de estas {count} canciones. Escucha y elige la buena; si no lo sabes, sáltala.',
  'spRun.review.intro.one':
    'No estamos seguros de esta canción. Escucha y elige la buena; si no lo sabes, sáltala.',
  'spRun.review.counter': 'Duda {n} de {total}',
  'spRun.review.original': 'En tu playlist de Spotify',
  'spRun.review.question': '¿Cuál de estas es?',
  'spRun.review.this': 'Esta',
  'spRun.review.skip': 'No lo sé, sáltala',
  'spRun.review.back': 'Atrás',
  'spRun.review.readyTitle': 'Ya están todas',
  'spRun.review.readyText':
    'Has elegido {chosen} y te has saltado {skipped}. Si quieres cambiar algo, vuelve atrás.',
  'spRun.review.finish': 'Traer mis canciones',

  'spRun.preview.play': 'Escuchar {title}',
  'spRun.preview.pause': 'Pausar {title}',
  'spRun.preview.loading': 'Preparándola, tarda unos segundos…',
  'spRun.preview.failed': 'Esta no podemos ponerla aquí. Puedes escucharla en YouTube.',
  'spRun.preview.youtube': 'Ver en YouTube',

  'spRun.result.title': 'Tu playlist está lista',
  'spRun.result.noneTitle': 'No hemos podido traer ninguna canción',
  'spRun.result.brought': 'Hemos traído {count} canciones.',
  'spRun.result.brought.one': 'Hemos traído 1 canción.',
  'spRun.result.had': '{count} ya las tenías.',
  'spRun.result.had.one': '1 ya la tenías.',
  'spRun.result.downloading': '{count} se están descargando: puedes cerrar la app.',
  'spRun.result.downloading.one': '1 se está descargando: puedes cerrar la app.',
  'spRun.result.skipped': 'Te has saltado {count} canciones.',
  'spRun.result.skipped.one': 'Te has saltado 1 canción.',
  'spRun.result.overflow':
    '{count} canciones no han cabido: en una playlist caben 1000 como mucho. Puedes buscarlas y ponerlas en otra playlist.',
  'spRun.result.overflow.one':
    '1 canción no ha cabido: en una playlist caben 1000 como mucho. Puedes buscarla y ponerla en otra playlist.',
  'spRun.result.split':
    '«{name}» tiene {tracks} canciones y en una playlist caben {max}, así que queda partida en {count} playlists, con estos nombres:',
  'spRun.result.splitSome':
    '«{name}» tiene {tracks} canciones y en una playlist caben {max}, así que se parte en {count} playlists. Aquí están estas:',
  'spRun.result.splitPending': 'Las demás partes irán apareciendo según las terminemos.',
  'spRun.result.missing': '{count} canciones no se han encontrado',
  'spRun.result.missing.one': '1 canción no se ha encontrado',
  'spRun.result.missingText':
    'Toca «Buscar a mano» para buscar cada una. Cuando la encuentres, descárgala y añádela a tu playlist.',
  'spRun.result.search': 'Buscar a mano',
  'spRun.result.searchFailed':
    'No hemos podido buscar {count} canciones. Mira si tienes wifi o datos.',
  'spRun.result.searchFailed.one': 'No hemos podido buscar 1 canción. Mira si tienes wifi o datos.',
  'spRun.result.searchAgain': 'Volver a buscarlas',
  'spRun.result.searchAgain.one': 'Volver a buscarla',
  'spRun.result.help': '¿Por qué faltan canciones?',
  'spRun.result.listen': 'Escuchar la playlist',
  'spRun.result.another': 'Traer otra playlist',
  'spRun.result.failedTitle': 'No hemos podido terminar esta playlist',
  'spRun.result.failedText':
    'Algo ha fallado mientras traíamos «{name}». Mira si tienes wifi o datos y espacio libre en el móvil, y tráela otra vez.',
  'spRun.result.retry': 'Traerla otra vez',
};

export const spotifyRunEu: Record<keyof typeof spotifyRunEn, string> = {
  'spRun.progress.waiting': 'Bere txandaren zain',
  'spRun.progress.searching': '{total} abestitik {n}.a bilatzen',
  'spRun.progress.saving': 'Zure zerrenda gordetzen…',
  'spRun.progress.left': '{count} abesti falta dira bilatzeko',
  'spRun.progress.left.one': 'Abesti 1 falta da bilatzeko',
  'spRun.progress.next': 'Gero: beste {count} zerrenda',
  'spRun.progress.next.one': 'Gero: beste zerrenda 1',
  'spRun.progress.text':
    'Aplikazioaren gainerakoa erabil dezakezu. Aplikazioa ixten baduzu, berriro irekitzean zegoen lekutik jarraituko du.',
  'spRun.progress.cancel': 'Utzi',
  'spRun.progress.cancelConfirm':
    '«{name}» ekartzeari utzi? Zerrenda honetan orain arte bilatutakoa galduko da.',
  'spRun.progress.cancelYes': 'Ekartzeari utzi',

  'spRun.review.intro':
    'Ez gaude ziur {count} abesti hauekin. Entzun eta aukeratu egokia; ez badakizu, saltatu.',
  'spRun.review.intro.one':
    'Ez gaude ziur abesti honekin. Entzun eta aukeratu egokia; ez badakizu, saltatu.',
  'spRun.review.counter': '{total} zalantzatik {n}.a',
  'spRun.review.original': 'Zure Spotifyko zerrendan',
  'spRun.review.question': 'Hauetatik zein da?',
  'spRun.review.this': 'Hau',
  'spRun.review.skip': 'Ez dakit, saltatu',
  'spRun.review.back': 'Atzera',
  'spRun.review.readyTitle': 'Denak eginda',
  'spRun.review.readyText':
    'Aukeratu dituzunak: {chosen}. Saltatu dituzunak: {skipped}. Zerbait aldatu nahi baduzu, itzuli atzera.',
  'spRun.review.finish': 'Ekarri nire abestiak',

  'spRun.preview.play': 'Entzun {title}',
  'spRun.preview.pause': 'Pausatu {title}',
  'spRun.preview.loading': 'Prestatzen, segundo batzuk behar ditu…',
  'spRun.preview.failed': 'Hau ezin dugu hemen jarri. YouTuben entzun dezakezu.',
  'spRun.preview.youtube': 'Ikusi YouTuben',

  'spRun.result.title': 'Zure zerrenda prest dago',
  'spRun.result.noneTitle': 'Ezin izan dugu abestirik ekarri',
  'spRun.result.brought': '{count} abesti ekarri ditugu.',
  'spRun.result.brought.one': 'Abesti 1 ekarri dugu.',
  'spRun.result.had': '{count} lehendik zenituen.',
  'spRun.result.had.one': '1 lehendik zenuen.',
  'spRun.result.downloading': '{count} deskargatzen ari dira: aplikazioa itxi dezakezu.',
  'spRun.result.downloading.one': '1 deskargatzen ari da: aplikazioa itxi dezakezu.',
  'spRun.result.skipped': '{count} abesti saltatu dituzu.',
  'spRun.result.skipped.one': 'Abesti 1 saltatu duzu.',
  'spRun.result.overflow':
    '{count} abesti ez dira sartu: zerrenda batean 1000 sartzen dira gehienez. Bilatu eta beste zerrenda batean jar ditzakezu.',
  'spRun.result.overflow.one':
    'Abesti 1 ez da sartu: zerrenda batean 1000 sartzen dira gehienez. Bilatu eta beste zerrenda batean jar dezakezu.',
  'spRun.result.split':
    '«{name}» zerrendak {tracks} abesti ditu eta zerrenda batean {max} sartzen dira, beraz {count} zerrendatan banatuta dago, izen hauekin:',
  'spRun.result.splitSome':
    '«{name}» zerrendak {tracks} abesti ditu eta zerrenda batean {max} sartzen dira, beraz {count} zerrendatan banatzen da. Hemen daude hauek:',
  'spRun.result.splitPending': 'Gainerako zatiak bukatu ahala agertuko dira.',
  'spRun.result.missing': '{count} abesti ez dira aurkitu',
  'spRun.result.missing.one': 'Abesti 1 ez da aurkitu',
  'spRun.result.missingText':
    'Sakatu «Bilatu eskuz» bakoitza bilatzeko. Aurkitzen duzunean, deskargatu eta gehitu zure zerrendara.',
  'spRun.result.search': 'Bilatu eskuz',
  'spRun.result.searchFailed':
    'Ezin izan ditugu {count} abesti bilatu. Begiratu wifia edo datuak dituzun.',
  'spRun.result.searchFailed.one':
    'Ezin izan dugu abesti 1 bilatu. Begiratu wifia edo datuak dituzun.',
  'spRun.result.searchAgain': 'Bilatu berriro',
  'spRun.result.searchAgain.one': 'Bilatu berriro',
  'spRun.result.help': 'Zergatik falta dira abestiak?',
  'spRun.result.listen': 'Entzun zerrenda',
  'spRun.result.another': 'Ekarri beste zerrenda bat',
  'spRun.result.failedTitle': 'Ezin izan dugu zerrenda hau bukatu',
  'spRun.result.failedText':
    'Zerbaitek huts egin du «{name}» ekartzean. Begiratu wifia edo datuak eta lekua dituzun mugikorrean, eta ekarri berriro.',
  'spRun.result.retry': 'Ekarri berriro',
};
