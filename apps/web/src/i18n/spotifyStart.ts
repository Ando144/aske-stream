/** Texts for the first steps of the Spotify import. English is the source. */
export const spotifyStartEn = {
  'spStart.back': 'Back',

  'spStart.start.title': 'How do you want to bring it?',
  'spStart.start.text': 'We read which songs are in your playlist and get them for you.',
  'spStart.start.link': 'I have the link to the playlist',
  'spStart.start.file': 'I want my Liked Songs or a playlist with more than 100 songs',
  'spStart.start.howToCopy': 'How do I copy the link?',

  'spStart.link.title': 'Paste the link to your playlist',
  'spStart.link.text': 'If you want to bring several, put one link on each line.',
  'spStart.link.field': 'Links to your playlists',
  'spStart.link.placeholder': 'https://open.spotify.com/playlist/…',
  'spStart.link.paste': 'Paste',
  'spStart.link.pasteFailed':
    'We couldn’t paste it for you. Press and hold inside the box and tap “Paste”.',
  'spStart.link.read': 'Continue',
  'spStart.link.reading': 'Reading playlist {n} of {total}…',
  'spStart.link.readingWait': 'It takes a few seconds. Don’t leave this screen.',
  'spStart.link.failedTitle': 'We couldn’t read this',
  'spStart.link.continueWith': 'Continue with the {count} that worked',
  'spStart.link.continueWith.one': 'Continue with the one that worked',

  'spStart.truncated.title': 'Exactly 100 songs: some may be missing',
  'spStart.truncated.text':
    'A link only shows us the first 100 songs of “{name}”. If yours has more, bring it with the file and you’ll get all of them.',
  'spStart.truncated.useFile': 'Use the file',
  'spStart.truncated.keep': 'Continue with these 100',
  'spStart.truncated.note': 'Some songs may be missing: a link brings 100 at most.',

  'spStart.action.copyLink': 'Show me how to copy the link',
  'spStart.action.makePublic': 'Show me how to make it public',
  'spStart.action.file': 'Bring it with the file',
  'spStart.action.retry': 'Try again',

  'spStart.error.invalidLink': 'This doesn’t look like a link from Spotify.',
  'spStart.error.notPlaylist':
    'This link is from Spotify, but it isn’t a playlist. We can only bring playlists: copy the link to one.',
  'spStart.error.shortLink':
    'We couldn’t tell which playlist this short link is for. Copy the link again from Spotify.',
  'spStart.error.privateOrMissing':
    'We couldn’t find that playlist. It may be private, or the link may be incomplete or no longer work. If it’s yours, make it public and try again.',
  'spStart.error.empty':
    'We don’t see any songs in this playlist. If it does have them, bring it with the file.',
  'spStart.error.changed':
    'Spotify isn’t letting us read the link right now. You can bring the playlist with the file instead.',
  'spStart.error.network':
    'We couldn’t connect. Check that you have Wi-Fi or mobile data and try again.',
  'spStart.error.rateLimited':
    'We’ve asked for too many playlists in a row. Wait a few minutes and try again.',
  'spStart.error.hubOutdated': 'This isn’t ready here yet. Try again in a while.',

  'spStart.file.title': 'Choose the file with your playlists',
  'spStart.file.text':
    'It’s the file you get from Exportify. You don’t need to open it or change it, and you can pick several at once.',
  'spStart.file.pick': 'Choose the file',
  'spStart.file.reading': 'Reading your file…',
  'spStart.file.guideExportify': 'I don’t have the file, how do I get it?',
  'spStart.file.guideLiked': 'How do I get my Liked Songs?',
  'spStart.file.transferTitle': 'Is the file on your computer?',
  'spStart.file.transferText':
    'Send it to yourself by email or WhatsApp and save it on your phone, then come back here. Or open Aske Stream on the computer, choose the file there and send the playlist to your phone.',
  'spStart.file.help': 'More about the file',

  'spStart.fileError.notExportify':
    'This isn’t a file from Exportify. Choose the one Exportify gave you, without opening or saving it in another app.',
  'spStart.fileError.tooBig':
    'This file is too big. In Exportify, export your playlists one by one and choose those files.',
  'spStart.fileError.badZip':
    'This compressed file is damaged or we can’t open it. Download it again from Exportify.',
  'spStart.fileError.empty':
    'There are no songs in this file. Check that you exported the right playlist.',
  'spStart.fileError.unreadable':
    'We couldn’t open this file. Make sure it’s saved on this device and choose it again.',

  'spStart.check.title': 'Is this what you want to bring?',
  'spStart.check.text': 'Remove any playlist you don’t want.',
  'spStart.check.remove': 'Remove {name}',
  'spStart.check.none': 'There are no playlists left. Go back to choose one.',
  'spStart.check.split':
    '“{name}” has {tracks} songs and only {max} fit in one playlist, so you’ll find it here as {count} playlists, with these names:',
} as const;

export const spotifyStartEs: Record<keyof typeof spotifyStartEn, string> = {
  'spStart.back': 'Atrás',

  'spStart.start.title': '¿Cómo quieres traerla?',
  'spStart.start.text': 'Leemos qué canciones tiene tu playlist y te las conseguimos.',
  'spStart.start.link': 'Tengo el enlace de la playlist',
  'spStart.start.file': 'Quiero mis Me gusta o una playlist de más de 100 canciones',
  'spStart.start.howToCopy': '¿Cómo copio el enlace?',

  'spStart.link.title': 'Pega el enlace de tu playlist',
  'spStart.link.text': 'Si quieres traer varias, pon un enlace en cada línea.',
  'spStart.link.field': 'Enlaces de tus playlists',
  'spStart.link.placeholder': 'https://open.spotify.com/playlist/…',
  'spStart.link.paste': 'Pegar',
  'spStart.link.pasteFailed':
    'No hemos podido pegarlo por ti. Mantén pulsado dentro del recuadro y toca «Pegar».',
  'spStart.link.read': 'Continuar',
  'spStart.link.reading': 'Leyendo la playlist {n} de {total}…',
  'spStart.link.readingWait': 'Tarda unos segundos. No salgas de esta pantalla.',
  'spStart.link.failedTitle': 'Esto no hemos podido leerlo',
  'spStart.link.continueWith': 'Seguir con las {count} que sí',
  'spStart.link.continueWith.one': 'Seguir con la que sí',

  'spStart.truncated.title': 'Tiene 100 canciones justas: puede que falten',
  'spStart.truncated.text':
    'El enlace solo nos enseña las 100 primeras canciones de «{name}». Si la tuya tiene más, tráela con el archivo y te llegarán todas.',
  'spStart.truncated.useFile': 'Usar el archivo',
  'spStart.truncated.keep': 'Seguir con estas 100',
  'spStart.truncated.note': 'Puede que falten canciones: con el enlace llegan 100 como mucho.',

  'spStart.action.copyLink': 'Enséñame a copiar el enlace',
  'spStart.action.makePublic': 'Enséñame a hacerla pública',
  'spStart.action.file': 'Traerla con el archivo',
  'spStart.action.retry': 'Probar otra vez',

  'spStart.error.invalidLink': 'Esto no parece un enlace de Spotify.',
  'spStart.error.notPlaylist':
    'Este enlace es de Spotify, pero no es de una playlist. Solo podemos traer playlists: copia el enlace de una.',
  'spStart.error.shortLink':
    'No hemos podido saber de qué playlist es este enlace corto. Vuelve a copiar el enlace desde Spotify.',
  'spStart.error.privateOrMissing':
    'No hemos encontrado esa playlist. Puede que sea privada, o que el enlace esté incompleto o ya no funcione. Si es tuya, hazla pública y prueba otra vez.',
  'spStart.error.empty':
    'No vemos ninguna canción en esta playlist. Si sí que tiene, tráela con el archivo.',
  'spStart.error.changed':
    'Ahora mismo Spotify no nos deja leer el enlace. Puedes traer la playlist con el archivo.',
  'spStart.error.network':
    'No hemos podido conectar. Mira si tienes wifi o datos y prueba otra vez.',
  'spStart.error.rateLimited':
    'Hemos pedido demasiadas playlists seguidas. Espera unos minutos y prueba otra vez.',
  'spStart.error.hubOutdated': 'Esta función aún no está lista, prueba en un rato.',

  'spStart.file.title': 'Elige el archivo de tus playlists',
  'spStart.file.text':
    'Es el archivo que te da Exportify. No tienes que abrirlo ni cambiarlo, y puedes elegir varios a la vez.',
  'spStart.file.pick': 'Elegir el archivo',
  'spStart.file.reading': 'Leyendo tu archivo…',
  'spStart.file.guideExportify': 'No tengo el archivo, ¿cómo lo saco?',
  'spStart.file.guideLiked': '¿Cómo saco mis Me gusta?',
  'spStart.file.transferTitle': '¿Tienes el archivo en el ordenador?',
  'spStart.file.transferText':
    'Mándatelo por correo o por WhatsApp, guárdalo en el móvil y vuelve aquí. O abre Aske Stream en el ordenador, elige allí el archivo y envía la playlist al móvil.',
  'spStart.file.help': 'Más sobre el archivo',

  'spStart.fileError.notExportify':
    'Este no es un archivo de Exportify. Elige el que te dio Exportify, sin abrirlo ni guardarlo con otra app.',
  'spStart.fileError.tooBig':
    'Este archivo es demasiado grande. En Exportify, saca las playlists de una en una y elige esos archivos.',
  'spStart.fileError.badZip':
    'Este archivo comprimido está estropeado o no lo podemos abrir. Descárgalo otra vez de Exportify.',
  'spStart.fileError.empty':
    'Este archivo no tiene ninguna canción. Comprueba que sacaste la playlist correcta.',
  'spStart.fileError.unreadable':
    'No hemos podido abrir este archivo. Comprueba que está guardado en este dispositivo y elígelo otra vez.',

  'spStart.check.title': '¿Es esto lo que quieres traer?',
  'spStart.check.text': 'Quita la playlist que no quieras.',
  'spStart.check.remove': 'Quitar {name}',
  'spStart.check.none': 'No queda ninguna playlist. Vuelve atrás para elegir una.',
  'spStart.check.split':
    '«{name}» tiene {tracks} canciones y en una playlist caben {max}, así que aquí la verás en {count} playlists, con estos nombres:',
};

export const spotifyStartEu: Record<keyof typeof spotifyStartEn, string> = {
  'spStart.back': 'Atzera',

  'spStart.start.title': 'Nola ekarri nahi duzu?',
  'spStart.start.text': 'Zure zerrendak zein abesti dituen irakurri eta lortu egiten dizkizugu.',
  'spStart.start.link': 'Zerrendaren esteka daukat',
  'spStart.start.file': 'Nire gustukoak edo 100 abesti baino gehiagoko zerrenda bat nahi dut',
  'spStart.start.howToCopy': 'Nola kopiatzen dut esteka?',

  'spStart.link.title': 'Itsatsi zure zerrendaren esteka',
  'spStart.link.text': 'Hainbat ekarri nahi badituzu, jarri esteka bat lerro bakoitzean.',
  'spStart.link.field': 'Zure zerrenden estekak',
  'spStart.link.placeholder': 'https://open.spotify.com/playlist/…',
  'spStart.link.paste': 'Itsatsi',
  'spStart.link.pasteFailed':
    'Ezin izan dugu zure ordez itsatsi. Eduki sakatuta laukiaren barruan eta sakatu «Itsatsi».',
  'spStart.link.read': 'Jarraitu',
  'spStart.link.reading': '{total} zerrendatik {n}.a irakurtzen…',
  'spStart.link.readingWait': 'Segundo batzuk behar ditu. Ez irten pantaila honetatik.',
  'spStart.link.failedTitle': 'Hau ezin izan dugu irakurri',
  'spStart.link.continueWith': 'Jarraitu ondo joan diren {count}ekin',
  'spStart.link.continueWith.one': 'Jarraitu ondo joan denarekin',

  'spStart.truncated.title': '100 abesti justu ditu: baliteke batzuk falta izatea',
  'spStart.truncated.text':
    'Estekak «{name}» zerrendaren lehen 100 abestiak bakarrik erakusten dizkigu. Zureak gehiago baditu, ekarri fitxategiarekin eta denak iritsiko zaizkizu.',
  'spStart.truncated.useFile': 'Erabili fitxategia',
  'spStart.truncated.keep': 'Jarraitu 100 hauekin',
  'spStart.truncated.note': 'Baliteke abestiak falta izatea: estekarekin 100 datoz gehienez.',

  'spStart.action.copyLink': 'Erakutsi nola kopiatu esteka',
  'spStart.action.makePublic': 'Erakutsi nola egin publiko',
  'spStart.action.file': 'Ekarri fitxategiarekin',
  'spStart.action.retry': 'Saiatu berriro',

  'spStart.error.invalidLink': 'Honek ez dirudi Spotifyko esteka bat.',
  'spStart.error.notPlaylist':
    'Esteka hau Spotifykoa da, baina ez da zerrenda batena. Zerrendak bakarrik ekar ditzakegu: kopiatu baten esteka.',
  'spStart.error.shortLink':
    'Ezin izan dugu jakin esteka labur hau zein zerrendarena den. Kopiatu esteka berriro Spotifytik.',
  'spStart.error.privateOrMissing':
    'Ez dugu zerrenda hori aurkitu. Baliteke pribatua izatea, edo esteka osatu gabe egotea edo jada ez ibiltzea. Zurea bada, egin publiko eta saiatu berriro.',
  'spStart.error.empty':
    'Ez dugu abestirik ikusten zerrenda honetan. Baldin baditu, ekarri fitxategiarekin.',
  'spStart.error.changed':
    'Oraintxe Spotifyk ez digu esteka irakurtzen uzten. Zerrenda fitxategiarekin ekar dezakezu.',
  'spStart.error.network':
    'Ezin izan dugu konektatu. Begiratu wifia edo datuak dituzun eta saiatu berriro.',
  'spStart.error.rateLimited':
    'Zerrenda gehiegi eskatu ditugu jarraian. Itxaron minutu batzuk eta saiatu berriro.',
  'spStart.error.hubOutdated': 'Hau oraindik ez dago prest, saiatu pixka bat barru.',

  'spStart.file.title': 'Aukeratu zure zerrenden fitxategia',
  'spStart.file.text':
    'Exportify-k ematen dizun fitxategia da. Ez duzu ireki edo aldatu beharrik, eta hainbat batera aukera ditzakezu.',
  'spStart.file.pick': 'Aukeratu fitxategia',
  'spStart.file.reading': 'Zure fitxategia irakurtzen…',
  'spStart.file.guideExportify': 'Ez daukat fitxategia, nola ateratzen dut?',
  'spStart.file.guideLiked': 'Nola ateratzen ditut nire gustukoak?',
  'spStart.file.transferTitle': 'Fitxategia ordenagailuan daukazu?',
  'spStart.file.transferText':
    'Bidali zure buruari posta edo WhatsApp bidez, gorde mugikorrean eta itzuli hona. Edo ireki Aske Stream ordenagailuan, aukeratu fitxategia bertan eta bidali zerrenda mugikorrera.',
  'spStart.file.help': 'Fitxategiari buruz gehiago',

  'spStart.fileError.notExportify':
    'Hau ez da Exportify-ren fitxategi bat. Aukeratu Exportify-k eman zizuna, beste aplikazio batekin ireki edo gorde gabe.',
  'spStart.fileError.tooBig':
    'Fitxategi hau handiegia da. Exportify-n, atera zerrendak banan-banan eta aukeratu fitxategi horiek.',
  'spStart.fileError.badZip':
    'Fitxategi konprimatu hau hondatuta dago edo ezin dugu ireki. Deskargatu berriro Exportify-tik.',
  'spStart.fileError.empty':
    'Fitxategi honek ez du abestirik. Egiaztatu zerrenda egokia atera zenuela.',
  'spStart.fileError.unreadable':
    'Ezin izan dugu fitxategi hau ireki. Egiaztatu gailu honetan gordeta dagoela eta aukeratu berriro.',

  'spStart.check.title': 'Hau da ekarri nahi duzuna?',
  'spStart.check.text': 'Kendu nahi ez duzun zerrenda.',
  'spStart.check.remove': 'Kendu {name}',
  'spStart.check.none': 'Ez da zerrendarik geratzen. Itzuli atzera bat aukeratzeko.',
  'spStart.check.split':
    '«{name}» zerrendak {tracks} abesti ditu eta zerrenda batean {max} sartzen dira, beraz hemen {count} zerrendatan ikusiko duzu, izen hauekin:',
};
