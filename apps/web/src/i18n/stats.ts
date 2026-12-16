/** Texts for local listening stats and the Recap. English is the source. */
export const statsEn = {
  'nav.recap': 'Recap',
  'stats.title': 'Your Recap',
  'stats.help': 'Help about the Recap',
  'stats.consent.title': 'Turn on Statistics?',
  'stats.consent.accept': 'Yes, turn it on',
  'stats.consent.decline': 'No, thanks',
  'stats.off.text': 'Statistics are off, so there is no Recap and nothing anonymous is sent.',
  'stats.off.enable': 'Turn on Statistics',
  'stats.period.month': 'Month',
  'stats.period.year': 'Year',
  'stats.period.prev': 'Previous',
  'stats.period.next': 'Next',
  'stats.empty':
    'Nothing here yet. A song counts as listened after 30 seconds (or halfway, if it is very short). Play some music and come back.',
  'stats.card.minutes': 'Minutes listened',
  'stats.card.plays': 'Plays',
  'stats.card.skipped': 'Skipped',
  'stats.card.tracks': 'Different songs',
  'stats.card.artists': 'Different artists',
  'stats.card.activeDays': 'Days with music',
  'stats.card.streak': 'Longest streak',
  'stats.card.topTracks': 'Your top songs',
  'stats.card.topArtists': 'Your top artists',
  'stats.days': '{count} days',
  'stats.days.one': '1 day',
  'stats.playsCount': '{count} plays',
  'stats.playsCount.one': '1 play',
  'stats.minutesCount': '{count} min',
  'stats.minutesCount.one': '1 min',
  'stats.unknownArtist': 'Unknown artist',
  'stats.settings.section': 'Statistics',
  'stats.settings.open': 'Open my Recap',
  'stats.settings.openHint': 'See what you listened to this month or this year.',
  'stats.settings.enable': 'Statistics (Recap and anonymous sending)',
  'stats.settings.enableHint':
    'Shows your Recap and sends anonymous usage figures to the Aske Stream server. No name, email or location.',
  'stats.settings.clear': 'Delete my history',
  'stats.settings.clearHint':
    'Deletes the listening history saved on this device. It does not turn anything on or off.',
  'stats.settings.clearConfirm':
    'Your listening history will be deleted and it cannot be recovered.',
  'stats.settings.clearButton': 'Delete history',
  'stats.settings.disableConfirm':
    'If you turn it off, your listening history will be deleted and it cannot be recovered. What was sent anonymously will be deleted from the server too.',
  'stats.settings.disableButton': 'Turn off and delete',
  'stats.cleared': 'History deleted',
  'stats.err.load': 'Your summary could not be opened. Close the app and open it again.',
  'stats.err.clear': 'The history could not be deleted. Try again.',
  'stats.consent.intro':
    'It turns on two things: your Recap (a summary of what you listen to, on this phone or computer) and an anonymous report that is sent to the Aske Stream server, so we know how the app is used and what fails.',
  'stats.consent.sent':
    'What is sent: the app version, whether it is Android or web, your minutes listened, your top songs and artists (titles and names) and how many times something failed (without song names).',
  'stats.consent.never': 'What is never sent: your name, your email or where you are.',
  'stats.consent.control':
    'It is off until you say yes. You can turn it off and delete what was sent whenever you want, in Settings.',
  'stats.consent.legacy':
    'Your Recap stays as it is until you answer. If you say no, it turns off, but your history stays on your phone: if you turn it on later, you get it back.',
  'stats.settings.legacy':
    'Your Recap is still on and nothing is being sent. There is a new question about Statistics waiting for your answer.',
  'stats.settings.legacyButton': 'Read and answer',
  'stats.settings.erasePending':
    'What was sent has not been deleted from the server yet. It will be done on its own when you have internet.',
  'stats.settings.disableConfirmSharing':
    'If you turn it off, the Recap is hidden and what was sent anonymously is deleted from the server. Your history is kept for now, because you share your listening with your groups.',
  'stats.settings.disableButtonSharing': 'Turn off',
};

export const statsEs: Record<keyof typeof statsEn, string> = {
  'nav.recap': 'Recap',
  'stats.title': 'Tu Recap',
  'stats.help': 'Ayuda sobre el Recap',
  'stats.consent.title': '¿Activar las estadísticas?',
  'stats.consent.accept': 'Sí, activarlo',
  'stats.consent.decline': 'No, gracias',
  'stats.off.text':
    'Las estadísticas están apagadas, así que no hay Recap ni se envía nada anónimo.',
  'stats.off.enable': 'Activar las estadísticas',
  'stats.period.month': 'Mes',
  'stats.period.year': 'Año',
  'stats.period.prev': 'Anterior',
  'stats.period.next': 'Siguiente',
  'stats.empty':
    'Aún no hay nada. Una canción cuenta como escuchada a los 30 segundos (o a la mitad, si es muy corta). Escucha algo de música y vuelve.',
  'stats.card.minutes': 'Minutos escuchados',
  'stats.card.plays': 'Escuchas',
  'stats.card.skipped': 'Saltadas',
  'stats.card.tracks': 'Canciones distintas',
  'stats.card.artists': 'Artistas distintos',
  'stats.card.activeDays': 'Días con música',
  'stats.card.streak': 'Racha más larga',
  'stats.card.topTracks': 'Tus canciones favoritas',
  'stats.card.topArtists': 'Tus artistas favoritos',
  'stats.days': '{count} días',
  'stats.days.one': '1 día',
  'stats.playsCount': '{count} escuchas',
  'stats.playsCount.one': '1 escucha',
  'stats.minutesCount': '{count} min',
  'stats.minutesCount.one': '1 min',
  'stats.unknownArtist': 'Artista desconocido',
  'stats.settings.section': 'Estadísticas',
  'stats.settings.open': 'Abrir mi Recap',
  'stats.settings.openHint': 'Mira lo que has escuchado este mes o este año.',
  'stats.settings.enable': 'Estadísticas (Recap y envío anónimo)',
  'stats.settings.enableHint':
    'Te enseña tu Recap y envía datos de uso anónimos al servidor de Aske Stream. Sin nombre, correo ni ubicación.',
  'stats.settings.clear': 'Borrar mi historial',
  'stats.settings.clearHint':
    'Borra el historial de escuchas guardado en este dispositivo. No enciende ni apaga nada.',
  'stats.settings.clearConfirm': 'Se borrará tu historial de escuchas y no se podrá recuperar.',
  'stats.settings.clearButton': 'Borrar historial',
  'stats.settings.disableConfirm':
    'Si lo desactivas, se borrará tu historial de escuchas y no se podrá recuperar. Lo que se envió de forma anónima también se borrará del servidor.',
  'stats.settings.disableButton': 'Desactivar y borrar',
  'stats.cleared': 'Historial borrado',
  'stats.err.load': 'No se ha podido abrir tu resumen. Cierra la app y vuelve a abrirla.',
  'stats.err.clear': 'No se ha podido borrar el historial. Inténtalo de nuevo.',
  'stats.consent.intro':
    'Se activan dos cosas: tu Recap (un resumen de lo que escuchas, en este móvil u ordenador) y un envío anónimo al servidor de Aske Stream, para saber cómo se usa la app y qué falla.',
  'stats.consent.sent':
    'Qué se envía: la versión de la app, si es Android o web, tus minutos escuchados, lo que más escuchas (títulos y artistas) y cuántas veces ha fallado algo (sin nombres de canciones).',
  'stats.consent.never': 'Qué no se envía nunca: tu nombre, tu correo ni dónde estás.',
  'stats.consent.control':
    'Está apagado hasta que digas que sí. Puedes apagarlo y borrar lo enviado cuando quieras, en Ajustes.',
  'stats.consent.legacy':
    'Tu Recap sigue igual hasta que respondas. Si dices que no, se apaga, pero tu historial se queda en tu móvil: si más adelante lo enciendes, lo recuperas.',
  'stats.settings.legacy':
    'Tu Recap sigue encendido y no se está enviando nada. Hay una pregunta nueva sobre las estadísticas esperando tu respuesta.',
  'stats.settings.legacyButton': 'Leer y responder',
  'stats.settings.erasePending':
    'Lo que se envió aún no se ha borrado del servidor. Se hará solo cuando tengas internet.',
  'stats.settings.disableConfirmSharing':
    'Si lo desactivas, el Recap se oculta y lo que se envió de forma anónima se borra del servidor. Tu historial se queda por ahora, porque compartes tus escuchas con tus grupos.',
  'stats.settings.disableButtonSharing': 'Desactivar',
};

export const statsEu: Record<keyof typeof statsEn, string> = {
  'nav.recap': 'Recap',
  'stats.title': 'Zure Recap-a',
  'stats.help': 'Recap-ari buruzko laguntza',
  'stats.consent.title': 'Estatistikak aktibatu?',
  'stats.consent.accept': 'Bai, aktibatu',
  'stats.consent.decline': 'Ez, eskerrik asko',
  'stats.off.text':
    'Estatistikak itzalita daude, beraz ez dago Recap-ik eta ez da ezer anonimorik bidaltzen.',
  'stats.off.enable': 'Aktibatu estatistikak',
  'stats.period.month': 'Hilabetea',
  'stats.period.year': 'Urtea',
  'stats.period.prev': 'Aurrekoa',
  'stats.period.next': 'Hurrengoa',
  'stats.empty':
    'Oraindik ez dago ezer. Abesti bat entzundakotzat hartzen da 30 segundora (edo erdira, oso laburra bada). Entzun musika pixka bat eta itzuli.',
  'stats.card.minutes': 'Entzundako minutuak',
  'stats.card.plays': 'Entzunaldiak',
  'stats.card.skipped': 'Saltatuak',
  'stats.card.tracks': 'Abesti desberdinak',
  'stats.card.artists': 'Artista desberdinak',
  'stats.card.activeDays': 'Musika izan duten egunak',
  'stats.card.streak': 'Bolada luzeena',
  'stats.card.topTracks': 'Zure abesti gogokoenak',
  'stats.card.topArtists': 'Zure artista gogokoenak',
  'stats.days': '{count} egun',
  'stats.days.one': 'egun 1',
  'stats.playsCount': '{count} entzunaldi',
  'stats.playsCount.one': 'entzunaldi 1',
  'stats.minutesCount': '{count} min',
  'stats.minutesCount.one': '1 min',
  'stats.unknownArtist': 'Artista ezezaguna',
  'stats.settings.section': 'Estatistikak',
  'stats.settings.open': 'Ireki nire Recap-a',
  'stats.settings.openHint': 'Ikusi hilabete honetan edo urte honetan zer entzun duzun.',
  'stats.settings.enable': 'Estatistikak (Recap-a eta bidalketa anonimoa)',
  'stats.settings.enableHint':
    'Zure Recap-a erakusten dizu eta erabilera-datu anonimoak bidaltzen ditu Aske Stream-en zerbitzarira. Izenik, posta elektronikorik eta kokapenik gabe.',
  'stats.settings.clear': 'Ezabatu nire historiala',
  'stats.settings.clearHint':
    'Gailu honetan gordetako entzunaldien historiala ezabatzen du. Ez du ezer pizten ez itzaltzen.',
  'stats.settings.clearConfirm':
    'Zure entzunaldien historiala ezabatuko da eta ezin izango da berreskuratu.',
  'stats.settings.clearButton': 'Ezabatu historiala',
  'stats.settings.disableConfirm':
    'Desaktibatzen baduzu, zure entzunaldien historiala ezabatuko da eta ezin izango da berreskuratu. Modu anonimoan bidalitakoa ere zerbitzaritik ezabatuko da.',
  'stats.settings.disableButton': 'Desaktibatu eta ezabatu',
  'stats.cleared': 'Historiala ezabatuta',
  'stats.err.load': 'Ezin izan da zure laburpena ireki. Itxi aplikazioa eta ireki berriro.',
  'stats.err.clear': 'Ezin izan da historiala ezabatu. Saiatu berriro.',
  'stats.consent.intro':
    'Bi gauza aktibatzen dira: zure Recap-a (entzuten duzunaren laburpena, mugikor edo ordenagailu honetan) eta Aske Stream-en zerbitzarira egiten den bidalketa anonimo bat, aplikazioa nola erabiltzen den eta zerk huts egiten duen jakiteko.',
  'stats.consent.sent':
    'Zer bidaltzen den: aplikazioaren bertsioa, Android edo weba den, entzundako minutuak, gehien entzuten duzuna (izenburuak eta artistak) eta zenbat aldiz egin duen zerbaitek huts (abestien izenik gabe).',
  'stats.consent.never':
    'Zer ez den inoiz bidaltzen: zure izena, zure posta elektronikoa eta non zauden.',
  'stats.consent.control':
    'Baietz esan arte itzalita dago. Noiznahi itzali eta bidalitakoa ezaba dezakezu, Ezarpenetan.',
  'stats.consent.legacy':
    'Zure Recap-ak berdin jarraitzen du erantzun arte. Ezetz esaten baduzu, itzali egingo da, baina zure historiala zure mugikorrean geratuko da: aurrerago pizten baduzu, berreskuratuko duzu.',
  'stats.settings.legacy':
    'Zure Recap-ak piztuta jarraitzen du eta ez da ezer bidaltzen ari. Estatistikei buruzko galdera berri bat duzu erantzuteko zain.',
  'stats.settings.legacyButton': 'Irakurri eta erantzun',
  'stats.settings.erasePending':
    'Bidalitakoa oraindik ez da zerbitzaritik ezabatu. Berez egingo da Internet duzunean.',
  'stats.settings.disableConfirmSharing':
    'Desaktibatzen baduzu, Recap-a ezkutatu egingo da eta modu anonimoan bidalitakoa zerbitzaritik ezabatuko da. Zure historiala oraingoz geratu egingo da, zure entzunaldiak zure taldeekin partekatzen dituzulako.',
  'stats.settings.disableButtonSharing': 'Desaktibatu',
};
