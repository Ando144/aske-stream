/** Texts for the Spotify import assistant as a whole. English is the source. */
export const spotifyViewEn = {
  'spView.title': 'Bring from Spotify',
  'spView.help': 'How does it work?',
  'spView.back': 'Back',
  'spView.step': 'Step {n} of {total}',
  'spView.confirm.phone': 'Bring these songs',
  'spView.confirm.web': 'Continue',
  'spView.result.counter': 'Playlist {n} of {total}',
  'spView.result.next': 'See the next playlist',
  'spView.result.previous': 'See the previous playlist',
  'spView.nothingNew': 'There are no new songs: you already have everything in that playlist.',
  'spView.addFailed': 'We couldn’t start bringing your playlist. Try again.',
  'spView.resumeFailed':
    'We couldn’t pick up the Spotify playlist you were bringing. Close the app and open it again.',
} as const;

export const spotifyViewEs: Record<keyof typeof spotifyViewEn, string> = {
  'spView.title': 'Traer de Spotify',
  'spView.help': '¿Cómo funciona?',
  'spView.back': 'Atrás',
  'spView.step': 'Paso {n} de {total}',
  'spView.confirm.phone': 'Traer estas canciones',
  'spView.confirm.web': 'Continuar',
  'spView.result.counter': 'Playlist {n} de {total}',
  'spView.result.next': 'Ver la siguiente playlist',
  'spView.result.previous': 'Ver la playlist anterior',
  'spView.nothingNew': 'No hay canciones nuevas: ya tienes todo lo de esa playlist.',
  'spView.addFailed': 'No hemos podido empezar a traer tu playlist. Vuelve a intentarlo.',
  'spView.resumeFailed':
    'No hemos podido seguir con la playlist de Spotify que estabas trayendo. Cierra la app y vuelve a abrirla.',
};

export const spotifyViewEu: Record<keyof typeof spotifyViewEn, string> = {
  'spView.title': 'Ekarri Spotifytik',
  'spView.help': 'Nola funtzionatzen du?',
  'spView.back': 'Atzera',
  'spView.step': '{total} urratsetatik {n}.a',
  'spView.confirm.phone': 'Ekarri abesti hauek',
  'spView.confirm.web': 'Jarraitu',
  'spView.result.counter': '{total} playlistetatik {n}.a',
  'spView.result.next': 'Ikusi hurrengo playlista',
  'spView.result.previous': 'Ikusi aurreko playlista',
  'spView.nothingNew': 'Ez dago abesti berririk: playlist horretako guztia daukazu jada.',
  'spView.addFailed': 'Ezin izan gara zure playlista ekartzen hasi. Saiatu berriro.',
  'spView.resumeFailed':
    'Ezin izan dugu jarraitu ekartzen ari zinen Spotifyko playlistarekin. Itxi aplikazioa eta ireki berriro.',
};
