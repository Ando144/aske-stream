/** Texts for sending a Spotify import from the computer to the phone. English is the source. */
export const spotifySendEn = {
  'spSend.title': 'Send it to your phone',
  'spSend.text': 'The songs are found and downloaded by the phone app. It takes three steps.',
  'spSend.step1.title': 'Get the app on your Android phone',
  'spSend.step1.text':
    'If you don’t have Aske Stream, install it. If you already have it, make sure it is version 0.12 or newer.',
  'spSend.step1.button': 'Install or update the app',
  'spSend.step2.title': 'Open it and go to Download → Receive',
  'spSend.step2.text':
    'Download is one of the buttons of the app, and Receive is at the top of that screen.',
  'spSend.step3.title': 'Scan the code',
  'spSend.step3.text':
    'Press the button below, a code will appear here. Point your phone at it and it does the rest.',
  'spSend.create': 'Create the code',
  'spSend.creating': 'Preparing the code…',
  'spSend.codeText': 'On your phone, open Aske Stream → Download → Receive and scan this code.',
  'spSend.received':
    'Done! Your phone has the playlists. Carry on there: it will show you how it finds your songs.',
  'spSend.outdated.text':
    'Your phone has an old version of the app. Update it and scan the code again.',
  'spSend.outdated.button': 'Update the app',
  'spSend.problem.title': 'We couldn’t create the code',
  'spSend.err.tooBig':
    'That’s too much for a single code. Go back, remove some playlists and send them in several goes.',
  'spSend.err.notReady': 'This isn’t ready yet. Try again in a while.',
  'spSend.err.other':
    'Check that you’re connected to the internet and press “Create the code” again in a moment.',
  'spSend.err.importFailed':
    'We got your playlists but couldn’t start bringing them, and this code is now used up. Create a new code on the computer and scan it again.',
  'spSend.file.text':
    'You can also do it without a code: take the file with your playlists to your phone and choose it there.',
  'spSend.file.button': 'Take the file to your phone',
} as const;

export const spotifySendEs: Record<keyof typeof spotifySendEn, string> = {
  'spSend.title': 'Envíala a tu móvil',
  'spSend.text': 'Las canciones las busca y las descarga la app del móvil. Son tres pasos.',
  'spSend.step1.title': 'Ten la app en tu móvil Android',
  'spSend.step1.text':
    'Si no tienes Aske Stream, instálala. Si ya la tienes, asegúrate de que es la versión 0.12 o una más nueva.',
  'spSend.step1.button': 'Instalar o actualizar la app',
  'spSend.step2.title': 'Ábrela y entra en Descargar → Recibir',
  'spSend.step2.text':
    'Descargar es uno de los botones de la app, y Recibir está arriba en esa pantalla.',
  'spSend.step3.title': 'Escanea el código',
  'spSend.step3.text':
    'Pulsa el botón de abajo y aquí aparecerá un código. Apunta con el móvil y él hace el resto.',
  'spSend.create': 'Crear el código',
  'spSend.creating': 'Preparando el código…',
  'spSend.codeText': 'Abre Aske Stream en el móvil → Descargar → Recibir y escanea este código.',
  'spSend.received':
    '¡Listo! Tu móvil ya tiene las playlists. Sigue allí: verás cómo busca tus canciones.',
  'spSend.outdated.text':
    'Tu móvil tiene una versión antigua de la app. Actualízala y vuelve a escanear el código.',
  'spSend.outdated.button': 'Actualizar la app',
  'spSend.problem.title': 'No hemos podido crear el código',
  'spSend.err.tooBig':
    'Es demasiado para un solo código. Vuelve atrás, quita alguna playlist y envíalas en varias veces.',
  'spSend.err.notReady': 'Esta función aún no está lista, prueba en un rato.',
  'spSend.err.other':
    'Mira que tienes internet y vuelve a pulsar «Crear el código» dentro de un momento.',
  'spSend.err.importFailed':
    'Han llegado tus playlists pero no hemos podido empezar a traerlas, y este código ya está gastado. Crea un código nuevo en el ordenador y vuelve a escanearlo.',
  'spSend.file.text':
    'También puedes hacerlo sin código: pasa el archivo de tus playlists al móvil y elígelo allí.',
  'spSend.file.button': 'Pasa el archivo al móvil',
};

export const spotifySendEu: Record<keyof typeof spotifySendEn, string> = {
  'spSend.title': 'Bidali zure mugikorrera',
  'spSend.text': 'Abestiak mugikorreko aplikazioak bilatu eta deskargatzen ditu. Hiru urrats dira.',
  'spSend.step1.title': 'Izan aplikazioa zure Android mugikorrean',
  'spSend.step1.text':
    'Aske Stream ez baduzu, instalatu. Baduzu dagoeneko, ziurtatu 0.12 bertsioa edo berriagoa dela.',
  'spSend.step1.button': 'Instalatu edo eguneratu aplikazioa',
  'spSend.step2.title': 'Ireki eta sartu Deskargatu → Jaso atalean',
  'spSend.step2.text':
    'Deskargatu aplikazioaren botoietako bat da, eta Jaso pantaila horren goialdean dago.',
  'spSend.step3.title': 'Eskaneatu kodea',
  'spSend.step3.text':
    'Sakatu beheko botoia eta hemen kode bat agertuko da. Zuzendu mugikorra hara eta berak egingo du gainerakoa.',
  'spSend.create': 'Sortu kodea',
  'spSend.creating': 'Kodea prestatzen…',
  'spSend.codeText': 'Ireki Aske Stream mugikorrean → Deskargatu → Jaso eta eskaneatu kode hau.',
  'spSend.received':
    'Prest! Zure mugikorrak baditu zerrendak. Jarraitu bertan: zure abestiak nola bilatzen dituen ikusiko duzu.',
  'spSend.outdated.text':
    'Zure mugikorrak aplikazioaren bertsio zahar bat du. Eguneratu eta eskaneatu kodea berriro.',
  'spSend.outdated.button': 'Eguneratu aplikazioa',
  'spSend.problem.title': 'Ezin izan dugu kodea sortu',
  'spSend.err.tooBig':
    'Gehiegi da kode bakarrerako. Itzuli atzera, kendu zerrendaren bat eta bidali hainbat alditan.',
  'spSend.err.notReady': 'Hau oraindik ez dago prest, saiatu pixka bat barru.',
  'spSend.err.other': 'Begiratu internet baduzula eta sakatu berriro «Sortu kodea» une bat barru.',
  'spSend.err.importFailed':
    'Zure zerrendak iritsi dira, baina ezin izan dugu ekartzen hasi, eta kode hau erabilita dago. Sortu kode berri bat ordenagailuan eta eskaneatu berriro.',
  'spSend.file.text':
    'Koderik gabe ere egin dezakezu: pasatu zure zerrenden fitxategia mugikorrera eta aukeratu bertan.',
  'spSend.file.button': 'Pasatu fitxategia mugikorrera',
};
