/** Texts of the automatic recovery when YouTube changes. English is the source. */
export const ytEngineEn = {
  'ytEngine.parked':
    'YouTube has changed something and the app does not have the fix yet. It will try again by itself every 12 hours; your songs wait in the queue.',
  'ytEngine.tryNow': 'Try now',
  'ytEngine.recovering': 'Updating the downloader to fix the downloads…',
  'ytEngine.err.changed':
    'YouTube has changed something and this song cannot be downloaded now. Try later.',
  'ytEngine.err.allClients':
    'YouTube is not letting this song download right now. We have tried several ways. Try again later.',
};

export const ytEngineEs: Record<keyof typeof ytEngineEn, string> = {
  'ytEngine.parked':
    'YouTube ha cambiado algo y la app aún no tiene el arreglo. Lo intentaremos sola cada 12 horas; tus canciones esperan en la cola.',
  'ytEngine.tryNow': 'Probar ahora',
  'ytEngine.recovering': 'Actualizando el descargador para arreglar las descargas…',
  'ytEngine.err.changed':
    'YouTube ha cambiado algo y esta canción no se puede bajar ahora. Prueba más tarde.',
  'ytEngine.err.allClients':
    'YouTube no deja bajar esta canción ahora mismo. Hemos probado varias formas. Prueba de nuevo más tarde.',
};

export const ytEngineEu: Record<keyof typeof ytEngineEn, string> = {
  'ytEngine.parked':
    'YouTubek zerbait aldatu du eta aplikazioak oraindik ez du konponbiderik. Berez saiatuko da 12 orduro; zure abestiak ilaran itxaroten daude.',
  'ytEngine.tryNow': 'Probatu orain',
  'ytEngine.recovering': 'Deskargatzailea eguneratzen, deskargak konpontzeko…',
  'ytEngine.err.changed':
    'YouTubek zerbait aldatu du eta abesti hau ezin da orain deskargatu. Saiatu geroago.',
  'ytEngine.err.allClients':
    'YouTubek ez du uzten abesti hau orain deskargatzen. Hainbat modu probatu ditugu. Saiatu berriro geroago.',
};
