export const spotifyAccessEn = {
  'spAccess.welcome.action': "I'm coming from Spotify",
  'spAccess.welcome.hint': "We'll help you bring your playlists",
  'spAccess.card.title': 'Coming from Spotify?',
  'spAccess.card.text': "Bring your playlists. We'll show you how, step by step.",
  'spAccess.share.title': 'This is a Spotify playlist',
  'spAccess.share.text':
    "We'll look for its songs and make you the same playlist here. You'll see what's in it first.",
  'spAccess.share.action': 'Bring this Spotify playlist',
  'spAccess.share.onlyPlaylists':
    'From Spotify we can only bring playlists, not albums, single songs or artists. Go back to Spotify, open a playlist and tap Share.',
  'spAccess.refresh.action': 'Bring the new songs',
  'spAccess.refresh.checking': 'Checking the playlist on Spotify…',
  'spAccess.refresh.started': 'Looking for new songs',
  'spAccess.refresh.nothing_new': 'There are no new songs',
  'spAccess.refresh.unknown':
    'We no longer know which Spotify playlist this one came from. You can bring it again from Download → Coming from Spotify?',
  'spAccess.refresh.failed': "We couldn't look for new songs. Try again in a moment.",
} as const;

export const spotifyAccessEs: Record<keyof typeof spotifyAccessEn, string> = {
  'spAccess.welcome.action': 'Vengo de Spotify',
  'spAccess.welcome.hint': 'Te ayudamos a traer tus playlists',
  'spAccess.card.title': '¿Vienes de Spotify?',
  'spAccess.card.text': 'Trae tus playlists. Te explicamos cómo, paso a paso.',
  'spAccess.share.title': 'Esto es una playlist de Spotify',
  'spAccess.share.text':
    'Buscaremos sus canciones y te haremos la misma playlist aquí. Antes verás qué trae.',
  'spAccess.share.action': 'Traer esta playlist de Spotify',
  'spAccess.share.onlyPlaylists':
    'De Spotify solo podemos traer playlists, no álbumes, canciones sueltas ni artistas. Vuelve a Spotify, abre una playlist y pulsa Compartir.',
  'spAccess.refresh.action': 'Traer las nuevas',
  'spAccess.refresh.checking': 'Mirando la playlist en Spotify…',
  'spAccess.refresh.started': 'Buscando canciones nuevas',
  'spAccess.refresh.nothing_new': 'No hay canciones nuevas',
  'spAccess.refresh.unknown':
    'Ya no sabemos de qué playlist de Spotify vino esta. Puedes traerla otra vez desde Descargar → ¿Vienes de Spotify?',
  'spAccess.refresh.failed':
    'No hemos podido buscar canciones nuevas. Inténtalo otra vez dentro de un rato.',
};

export const spotifyAccessEu: Record<keyof typeof spotifyAccessEn, string> = {
  'spAccess.welcome.action': 'Spotifytik nator',
  'spAccess.welcome.hint': 'Zure playlistak ekartzen lagunduko dizugu',
  'spAccess.card.title': 'Spotifytik zatoz?',
  'spAccess.card.text': 'Ekarri zure playlistak. Pausoz pauso azalduko dizugu nola.',
  'spAccess.share.title': 'Hau Spotifyko playlist bat da',
  'spAccess.share.text':
    'Bere abestiak bilatu eta playlist bera egingo dizugu hemen. Aurretik, zer dakarren ikusiko duzu.',
  'spAccess.share.action': 'Ekarri Spotifyko playlist hau',
  'spAccess.share.onlyPlaylists':
    'Spotifytik playlistak bakarrik ekar ditzakegu; ez albumak, abesti solteak edo artistak. Itzuli Spotifyra, ireki playlist bat eta sakatu Partekatu.',
  'spAccess.refresh.action': 'Ekarri abesti berriak',
  'spAccess.refresh.checking': 'Spotifyko playlista begiratzen…',
  'spAccess.refresh.started': 'Abesti berriak bilatzen',
  'spAccess.refresh.nothing_new': 'Ez dago abesti berririk',
  'spAccess.refresh.unknown':
    'Ez dakigu jada hau Spotifyko zein playlistetatik etorri zen. Berriro ekar dezakezu Deskargatu → Spotifytik zatoz? atalean.',
  'spAccess.refresh.failed':
    'Ezin izan ditugu abesti berriak bilatu. Saiatu berriro pixka bat barru.',
};
