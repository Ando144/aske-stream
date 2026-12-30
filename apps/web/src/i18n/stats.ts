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
  'stats.settings.enableHint': 'Shows your Recap and sends us anonymous usage data.',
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
  'stats.consent.body':
    'You will see your Recap and send us anonymous usage data, without your name or email.',
  'stats.consent.bodyLegacy':
    'Your Recap stays as it is and, if you accept, you will also send us anonymous usage data.',
  'stats.consent.privacy': 'Privacy policy',
  'stats.consent.updateTitle': 'We have updated the privacy policy',
  'stats.consent.updateBody':
    'If you accept, you will also send us, anonymously, how much and when you listen, which features you use, your type of phone, where you keep your music and whether downloads go well. Never your name or which song you play each day.',
  'stats.consent.updateChoice':
    'If you turn off the Recap, what you sent is deleted and your history stays here. If you close this, nothing changes.',
  'stats.consent.updateAccept': 'Accept',
  'stats.consent.updateDecline': 'Turn off the Recap',
  'stats.settings.extra':
    'You have not accepted the updated privacy policy yet: nothing new is sent.',
  'stats.settings.extraButton': 'See what changes',
  'stats.settings.legacy':
    'Your Recap is still on and nothing is sent until you answer a new question.',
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
  'stats.settings.enableHint': 'Te enseña tu Recap y nos envía datos de uso anónimos.',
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
  'stats.consent.body':
    'Verás tu Recap y nos enviarás datos de uso anónimos, sin tu nombre ni tu correo.',
  'stats.consent.bodyLegacy':
    'Tu Recap sigue igual y, si aceptas, también nos enviarás datos de uso anónimos.',
  'stats.consent.privacy': 'Política de privacidad',
  'stats.consent.updateTitle': 'Hemos actualizado la política de privacidad',
  'stats.consent.updateBody':
    'Si aceptas, también nos enviarás, de forma anónima, cuánto y cuándo escuchas, qué funciones usas, tu tipo de móvil, dónde guardas la música y si las descargas salen bien. Nunca tu nombre ni qué canción pones cada día.',
  'stats.consent.updateChoice':
    'Si apagas el Recap, se borra lo que enviaste y tu historial se queda aquí. Si cierras esto, no cambia nada.',
  'stats.consent.updateAccept': 'Aceptar',
  'stats.consent.updateDecline': 'Apagar el Recap',
  'stats.settings.extra':
    'Aún no has aceptado la nueva política de privacidad: no se envía nada nuevo.',
  'stats.settings.extraButton': 'Ver qué cambia',
  'stats.settings.legacy':
    'Tu Recap sigue encendido y no se envía nada hasta que respondas a una pregunta nueva.',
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
    'Zure Recap-a erakusten dizu eta erabilera-datu anonimoak bidaltzen dizkigu.',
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
  'stats.consent.body':
    'Zure Recap-a ikusiko duzu eta erabilera-datu anonimoak bidaliko dizkiguzu, zure izenik eta posta elektronikorik gabe.',
  'stats.consent.bodyLegacy':
    'Zure Recap-ak berdin jarraitzen du eta, onartzen baduzu, erabilera-datu anonimoak ere bidaliko dizkiguzu.',
  'stats.consent.privacy': 'Pribatutasun-politika',
  'stats.consent.updateTitle': 'Pribatutasun-politika eguneratu dugu',
  'stats.consent.updateBody':
    'Onartzen baduzu, modu anonimoan hau ere bidaliko diguzu: zenbat eta noiz entzuten duzun, zein funtzio erabiltzen dituzun, zer mugikor mota duzun, non gordetzen duzun musika eta deskargak ondo ateratzen diren. Inoiz ez zure izena, ezta egun bakoitzean zein abesti jartzen duzun ere.',
  'stats.consent.updateChoice':
    'Recap-a itzaltzen baduzu, bidalitakoa ezabatuko da eta zure historiala hemen geratuko da. Hau ixten baduzu, ez da ezer aldatuko.',
  'stats.consent.updateAccept': 'Onartu',
  'stats.consent.updateDecline': 'Itzali Recap-a',
  'stats.settings.extra':
    'Oraindik ez duzu pribatutasun-politika berria onartu: ez da ezer berririk bidaltzen.',
  'stats.settings.extraButton': 'Ikusi zer aldatzen den',
  'stats.settings.legacy':
    'Zure Recap-ak piztuta jarraitzen du eta ez da ezer bidaltzen galdera berri bati erantzun arte.',
  'stats.settings.legacyButton': 'Irakurri eta erantzun',
  'stats.settings.erasePending':
    'Bidalitakoa oraindik ez da zerbitzaritik ezabatu. Berez egingo da Internet duzunean.',
  'stats.settings.disableConfirmSharing':
    'Desaktibatzen baduzu, Recap-a ezkutatu egingo da eta modu anonimoan bidalitakoa zerbitzaritik ezabatuko da. Zure historiala oraingoz geratu egingo da, zure entzunaldiak zure taldeekin partekatzen dituzulako.',
  'stats.settings.disableButtonSharing': 'Desaktibatu',
};
