/** Texts for the list of connected devices and for a closed session. English is the source. */
export const sessionsEn = {
  'sessions.title': 'Connected devices',
  'sessions.intro':
    'These phones and computers can get into your Cloudflare. Sign out any you do not use or do not recognise.',
  'sessions.current': 'This device',
  'sessions.browserOn': '{browser} on {os}',
  'sessions.unknownDevice': 'Unknown device',
  'sessions.usedRecently': 'Used a moment ago',
  'sessions.usedToday': 'Used today',
  'sessions.usedYesterday': 'Used yesterday',
  'sessions.usedOn': 'Last used on {date}',
  'sessions.rename': 'Rename',
  'sessions.renameTitle': 'Device name',
  'sessions.renamePlaceholder': 'For example, Ane’s phone',
  'sessions.renameSave': 'Save',
  'sessions.renamed': 'Name saved',
  'sessions.close': 'Sign out',
  'sessions.closeConfirm':
    'Sign out “{name}”? When that device is online again, the Cloudflare songs saved on it to listen offline will be deleted from it. Your music stays in your Cloudflare.',
  'sessions.closed': '“{name}” has been signed out',
  'sessions.closeOthers': 'Sign out all the others',
  'sessions.closeOthersConfirm':
    'Sign out all the other devices? When each one is online again, the Cloudflare songs saved on it to listen offline will be deleted from it. Your music stays in your Cloudflare.',
  'sessions.closedOthers': 'The other devices have been signed out',
  'sessions.actionFailed': 'It could not be done. Check your connection and try again.',
  'sessions.alreadyClosed': 'That device had already been signed out.',
  'dl.st.waitingPairing': 'Downloaded · it will be saved when you connect your Cloudflare again',
  'sessions.loadFailed': 'Your devices could not be loaded. Check your connection.',
  'sessions.retry': 'Try again',
  'sessions.onlyThis': 'Only this device appears for now.',
  'sessions.olderNote':
    'A device you connected before updating the server appears here the next time you use it.',
  'sessions.outdated':
    'To see your devices and sign them out, your server needs an update. Your music keeps working as usual.',
  'sessions.serverNotReady':
    'Your server cannot check devices right now. Wait a moment and try again. If it stays like this, its update may be only half done.',
  'sessionClosed.title': 'This device has been signed out',
  'sessionClosed.wiped':
    'Someone signed this device out from another one. We have deleted from here the Cloudflare songs saved to listen offline. Your music is still in Cloudflare, and the music in “This device” and Google Drive has not been touched.',
  'sessionClosed.pending':
    'Someone signed this device out from another one. We are deleting from here the Cloudflare songs saved to listen offline. If it does not finish, it will carry on when you open the app. Your music is still in Cloudflare, and the music in “This device” and Google Drive is not touched.',
  'sessionClosed.toast':
    'This device was signed out of your Cloudflare from another one. The Cloudflare songs saved offline have been deleted from here.',
} as const;

export const sessionsEs: Record<keyof typeof sessionsEn, string> = {
  'sessions.title': 'Dispositivos conectados',
  'sessions.intro':
    'Estos móviles y ordenadores pueden entrar en tu Cloudflare. Cierra la sesión de los que no uses o no reconozcas.',
  'sessions.current': 'Este dispositivo',
  'sessions.browserOn': '{browser} en {os}',
  'sessions.unknownDevice': 'Dispositivo desconocido',
  'sessions.usedRecently': 'Usado hace un momento',
  'sessions.usedToday': 'Usado hoy',
  'sessions.usedYesterday': 'Usado ayer',
  'sessions.usedOn': 'Usado por última vez el {date}',
  'sessions.rename': 'Cambiar nombre',
  'sessions.renameTitle': 'Nombre del dispositivo',
  'sessions.renamePlaceholder': 'Por ejemplo, Móvil de Ane',
  'sessions.renameSave': 'Guardar',
  'sessions.renamed': 'Nombre guardado',
  'sessions.close': 'Cerrar sesión',
  'sessions.closeConfirm':
    '¿Cerrar la sesión de «{name}»? Cuando ese dispositivo vuelva a tener internet, se borrarán de él las canciones de Cloudflare guardadas para escuchar sin conexión. Tu música sigue en tu Cloudflare.',
  'sessions.closed': 'Sesión de «{name}» cerrada',
  'sessions.closeOthers': 'Cerrar todas las demás',
  'sessions.closeOthersConfirm':
    '¿Cerrar la sesión de todos los demás dispositivos? Cuando cada uno vuelva a tener internet, se borrarán de él las canciones de Cloudflare guardadas para escuchar sin conexión. Tu música sigue en tu Cloudflare.',
  'sessions.closedOthers': 'Se ha cerrado la sesión de los demás dispositivos',
  'sessions.actionFailed': 'No se ha podido hacer. Revisa tu conexión e inténtalo de nuevo.',
  'sessions.alreadyClosed': 'La sesión de ese dispositivo ya estaba cerrada.',
  'dl.st.waitingPairing': 'Descargada · se guardará cuando vuelvas a conectar tu Cloudflare',
  'sessions.loadFailed': 'No se han podido cargar tus dispositivos. Revisa tu conexión.',
  'sessions.retry': 'Reintentar',
  'sessions.onlyThis': 'De momento solo aparece este dispositivo.',
  'sessions.olderNote':
    'Un dispositivo que conectaste antes de actualizar el servidor aparece aquí la próxima vez que lo uses.',
  'sessions.outdated':
    'Para ver tus dispositivos y cerrar su sesión hay que actualizar tu servidor. Tu música sigue funcionando igual.',
  'sessions.serverNotReady':
    'Tu servidor no puede comprobar los dispositivos ahora mismo. Espera un poco y vuelve a intentarlo. Si sigue igual, puede que su actualización esté a medias.',
  'sessionClosed.title': 'Se ha cerrado la sesión de este dispositivo',
  'sessionClosed.wiped':
    'Alguien ha cerrado la sesión de este dispositivo desde otro. Hemos borrado de aquí las canciones de Cloudflare guardadas para escuchar sin conexión. Tu música sigue en Cloudflare, y la de «Este dispositivo» y Google Drive no se ha tocado.',
  'sessionClosed.pending':
    'Alguien ha cerrado la sesión de este dispositivo desde otro. Estamos borrando de aquí las canciones de Cloudflare guardadas para escuchar sin conexión. Si no termina, seguirá al abrir la app. Tu música sigue en Cloudflare, y la de «Este dispositivo» y Google Drive no se toca.',
  'sessionClosed.toast':
    'Desde otro dispositivo se ha cerrado la sesión de tu Cloudflare en este. Se han borrado de aquí las canciones de Cloudflare guardadas sin conexión.',
};

export const sessionsEu: Record<keyof typeof sessionsEn, string> = {
  'sessions.title': 'Konektatutako gailuak',
  'sessions.intro':
    'Mugikor eta ordenagailu hauek zure Cloudflarera sar daitezke. Itxi erabiltzen ez dituzunen edo ezagutzen ez dituzunen saioa.',
  'sessions.current': 'Gailu hau',
  'sessions.browserOn': '{browser}, {os}',
  'sessions.unknownDevice': 'Gailu ezezaguna',
  'sessions.usedRecently': 'Duela gutxi erabilia',
  'sessions.usedToday': 'Gaur erabilia',
  'sessions.usedYesterday': 'Atzo erabilia',
  'sessions.usedOn': 'Azken erabilera: {date}',
  'sessions.rename': 'Aldatu izena',
  'sessions.renameTitle': 'Gailuaren izena',
  'sessions.renamePlaceholder': 'Adibidez, Aneren mugikorra',
  'sessions.renameSave': 'Gorde',
  'sessions.renamed': 'Izena gordeta',
  'sessions.close': 'Itxi saioa',
  'sessions.closeConfirm':
    '«{name}» gailuaren saioa itxi? Gailu horrek berriro Internet duenean, konexiorik gabe entzuteko gordetako Cloudflareko abestiak ezabatuko dira bertatik. Zure musika zure Cloudflaren geratzen da.',
  'sessions.closed': '«{name}» gailuaren saioa itxita',
  'sessions.closeOthers': 'Itxi beste saio guztiak',
  'sessions.closeOthersConfirm':
    'Beste gailu guztien saioa itxi? Bakoitzak berriro Internet duenean, konexiorik gabe entzuteko gordetako Cloudflareko abestiak ezabatuko dira bertatik. Zure musika zure Cloudflaren geratzen da.',
  'sessions.closedOthers': 'Beste gailuen saioa itxi da',
  'sessions.actionFailed': 'Ezin izan da egin. Begiratu konexioa eta saiatu berriro.',
  'sessions.alreadyClosed': 'Gailu horren saioa itxita zegoen jada.',
  'dl.st.waitingPairing': 'Deskargatuta · zure Cloudflare berriro konektatzen duzunean gordeko da',
  'sessions.loadFailed': 'Ezin izan dira zure gailuak kargatu. Begiratu konexioa.',
  'sessions.retry': 'Saiatu berriro',
  'sessions.onlyThis': 'Oraingoz gailu hau bakarrik agertzen da.',
  'sessions.olderNote':
    'Zerbitzaria eguneratu aurretik konektatu zenuen gailu bat erabiltzen duzun hurrengo aldian agertuko da hemen.',
  'sessions.outdated':
    'Zure gailuak ikusteko eta haien saioa ixteko, zerbitzaria eguneratu behar da. Zure musikak lehen bezala funtzionatzen du.',
  'sessions.serverNotReady':
    'Zure zerbitzariak ezin ditu gailuak egiaztatu une honetan. Itxaron pixka bat eta saiatu berriro. Berdin jarraitzen badu, baliteke eguneraketa erdizka geratu izana.',
  'sessionClosed.title': 'Gailu honen saioa itxi da',
  'sessionClosed.wiped':
    'Norbaitek gailu honen saioa itxi du beste batetik. Konexiorik gabe entzuteko gordetako Cloudflareko abestiak ezabatu ditugu hemendik. Zure musika Cloudflaren dago oraindik, eta ez dira ukitu ez «Gailu hau» ataleko musika ez Google Drivekoa.',
  'sessionClosed.pending':
    'Norbaitek gailu honen saioa itxi du beste batetik. Konexiorik gabe entzuteko gordetako Cloudflareko abestiak ezabatzen ari gara hemendik. Amaitzen ez bada, aplikazioa irekitzean jarraituko du. Zure musika Cloudflaren dago oraindik, eta ez dira ukitzen ez «Gailu hau» ataleko musika ez Google Drivekoa.',
  'sessionClosed.toast':
    'Beste gailu batetik itxi dute zure Cloudflareko saioa gailu honetan. Konexiorik gabe gordetako Cloudflareko abestiak ezabatu dira hemendik.',
};
