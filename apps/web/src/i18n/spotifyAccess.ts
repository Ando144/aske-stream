export const spotifyAccessEn = {
  'spAccess.share.onlyPlaylists':
    'From Spotify we can only bring playlists, not albums, single songs or artists. Go back to Spotify, open a playlist and tap Share.',
  'spAccess.refresh.action': 'Bring the new songs',
  'spAccess.refresh.checking': 'Checking the playlist on Spotify…',
  'spAccess.refresh.started': 'Looking for new songs',
  'spAccess.refresh.nothing_new': 'There are no new songs',
  'spAccess.refresh.unknown':
    'We no longer know which Spotify playlist this one came from. You can bring it again from Download → Bring a playlist from another app',
  'spAccess.refresh.failed': "We couldn't look for new songs. Try again in a moment.",
} as const;

export const spotifyAccessEs: Record<keyof typeof spotifyAccessEn, string> = {
  'spAccess.share.onlyPlaylists':
    'De Spotify solo podemos traer playlists, no álbumes, canciones sueltas ni artistas. Vuelve a Spotify, abre una playlist y pulsa Compartir.',
  'spAccess.refresh.action': 'Traer las nuevas',
  'spAccess.refresh.checking': 'Mirando la playlist en Spotify…',
  'spAccess.refresh.started': 'Buscando canciones nuevas',
  'spAccess.refresh.nothing_new': 'No hay canciones nuevas',
  'spAccess.refresh.unknown':
    'Ya no sabemos de qué playlist de Spotify vino esta. Puedes traerla otra vez desde Descargar → Traer una playlist de otra app',
  'spAccess.refresh.failed':
    'No hemos podido buscar canciones nuevas. Inténtalo otra vez dentro de un rato.',
};

export const spotifyAccessEu: Record<keyof typeof spotifyAccessEn, string> = {
  'spAccess.share.onlyPlaylists':
    'Spotifytik playlistak bakarrik ekar ditzakegu; ez albumak, abesti solteak edo artistak. Itzuli Spotifyra, ireki playlist bat eta sakatu Partekatu.',
  'spAccess.refresh.action': 'Ekarri abesti berriak',
  'spAccess.refresh.checking': 'Spotifyko playlista begiratzen…',
  'spAccess.refresh.started': 'Abesti berriak bilatzen',
  'spAccess.refresh.nothing_new': 'Ez dago abesti berririk',
  'spAccess.refresh.unknown':
    'Ez dakigu jada hau Spotifyko zein playlistetatik etorri zen. Berriro ekar dezakezu Deskargatu → Ekarri playlist bat beste aplikazio batetik atalean.',
  'spAccess.refresh.failed':
    'Ezin izan ditugu abesti berriak bilatu. Saiatu berriro pixka bat barru.',
};
