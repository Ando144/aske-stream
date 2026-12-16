/** Texts for the illustrated Spotify tutorial. English is the source. */
export const spotifyGuideEn = {
  'spGuide.step': 'Step {n} of {total}',
  'spGuide.back': 'Back',
  'spGuide.next': 'Next',
  'spGuide.done': 'Got it',
  'spGuide.skip': 'Skip, I know how',
  'spGuide.openExportify': 'Open Exportify',
  'spGuide.openTuneMyMusic': 'Open TuneMyMusic',
  'spGuide.viaYtMusic.title': 'How to bring a playlist with more than 100 songs',
  'spGuide.viaYtMusic.open':
    'TuneMyMusic is a free website, not made by us, that moves playlists from one music app to another. Open it.',
  'spGuide.viaYtMusic.from':
    'Choose Spotify as the place your playlist is now. Sign in with your usual account and pick the playlist.',
  'spGuide.viaYtMusic.to':
    'Choose YouTube Music as the place it goes to. Sign in and start. If it’s very long, they may ask you to pay: in that case, bring it with an Exportify file.',
  'spGuide.viaYtMusic.share':
    'Open the new playlist in YouTube Music, tap “Share” and choose Aske Stream.',
  'spGuide.viaYtMusic.shareWeb':
    'Open the new playlist in YouTube Music, tap “Share” and then “Copy link”. Come back to Aske Stream and paste it in “Bring your music”.',
  'spGuide.viaYtMusic.public':
    'If Aske Stream can’t read it, open the playlist in YouTube Music, change it to “Public” or “Unlisted” and try again.',

  'spGuide.label.share': 'Share',
  'spGuide.label.copyLink': 'Copy link',
  'spGuide.label.paste': 'Paste',
  'spGuide.label.makePublic': 'Make public',
  'spGuide.label.likedSongs': 'Liked Songs',
  'spGuide.label.downloads': 'Downloads',
  'spGuide.label.pickFile': 'Choose the file',

  'spGuide.copyLink.title': 'How to copy the link to your playlist',
  'spGuide.copyLink.more': 'Open the playlist in Spotify and tap the three dots (⋯).',
  'spGuide.copyLink.share': 'In the menu that opens, tap “Share”.',
  'spGuide.copyLink.copy': 'Now tap “Copy link”. You don’t need to send it to anyone.',
  'spGuide.copyLink.paste': 'Come back to Aske Stream and tap “Paste”. That’s it.',

  'spGuide.makePublic.title': 'How to make your playlist public',
  'spGuide.makePublic.more':
    'We can only see playlists that are public. Open yours in Spotify and tap the three dots (⋯).',
  'spGuide.makePublic.choose':
    'Tap “Make public” or “Add to profile”. If you see “Make private”, it’s already public: don’t touch it.',
  'spGuide.makePublic.done':
    'Done, now we can read it. You can make it private again when your songs are here.',
  'spGuide.makePublic.retry': 'Copy the playlist’s link, come back to Aske Stream and paste it.',

  'spGuide.exportify.title': 'How to get the file with your playlists',
  'spGuide.exportify.open':
    'Exportify is a free website, not made by us, that saves the list of songs in your playlists as a file. Open it.',
  'spGuide.exportify.login':
    'Sign in with your usual Spotify account and accept. You do this on their page: Aske Stream never sees your password.',
  'spGuide.exportify.export':
    'Find your playlist and tap “Export” next to it. If you want all of them at once, tap “Export All”.',
  'spGuide.exportify.saved':
    'The file is saved in your “Downloads” folder. You don’t need to open or change it, even if it’s a compressed folder.',
  'spGuide.exportify.pick': 'Come back to Aske Stream, tap “Choose the file” and pick that file.',

  'spGuide.liked.title': 'How to bring your Liked Songs',
  'spGuide.liked.open':
    'Spotify doesn’t give a link to your Liked Songs, but Exportify, a free website not made by us, can save them as a file. Open it.',
  'spGuide.liked.export':
    'Look for “Liked Songs”, usually the first one in the list, and tap “Export” next to it.',
} as const;

export const spotifyGuideEs: Record<keyof typeof spotifyGuideEn, string> = {
  'spGuide.step': 'Paso {n} de {total}',
  'spGuide.back': 'Atrás',
  'spGuide.next': 'Siguiente',
  'spGuide.done': 'Entendido',
  'spGuide.skip': 'Saltar, ya lo sé',
  'spGuide.openExportify': 'Abrir Exportify',
  'spGuide.openTuneMyMusic': 'Abrir TuneMyMusic',
  'spGuide.viaYtMusic.title': 'Cómo traer una playlist de más de 100 canciones',
  'spGuide.viaYtMusic.open':
    'TuneMyMusic es una web gratis, que no es nuestra, y pasa playlists de una app de música a otra. Ábrela.',
  'spGuide.viaYtMusic.from':
    'Elige Spotify como el sitio donde está ahora tu playlist. Entra con tu cuenta de siempre y escoge la playlist.',
  'spGuide.viaYtMusic.to':
    'Elige YouTube Music como el sitio al que va. Entra y empieza. Si es muy larga, puede que te pidan pagar: en ese caso, tráela con un archivo de Exportify.',
  'spGuide.viaYtMusic.share':
    'Abre la playlist nueva en YouTube Music, toca «Compartir» y elige Aske Stream.',
  'spGuide.viaYtMusic.shareWeb':
    'Abre la playlist nueva en YouTube Music, toca «Compartir» y luego «Copiar enlace». Vuelve a Aske Stream y pégalo en «Traer tu música».',
  'spGuide.viaYtMusic.public':
    'Si Aske Stream no puede leerla, abre la playlist en YouTube Music, cámbiala a «Pública» o «No listada» y prueba otra vez.',

  'spGuide.label.share': 'Compartir',
  'spGuide.label.copyLink': 'Copiar enlace',
  'spGuide.label.paste': 'Pegar',
  'spGuide.label.makePublic': 'Hacer pública',
  'spGuide.label.likedSongs': 'Liked Songs',
  'spGuide.label.downloads': 'Descargas',
  'spGuide.label.pickFile': 'Elegir el archivo',

  'spGuide.copyLink.title': 'Cómo copiar el enlace de tu playlist',
  'spGuide.copyLink.more': 'Abre la playlist en Spotify y toca los tres puntos (⋯).',
  'spGuide.copyLink.share': 'En el menú que se abre, toca «Compartir».',
  'spGuide.copyLink.copy': 'Ahora toca «Copiar enlace». No hace falta enviárselo a nadie.',
  'spGuide.copyLink.paste': 'Vuelve a Aske Stream y toca «Pegar». Ya está.',

  'spGuide.makePublic.title': 'Cómo hacer pública tu playlist',
  'spGuide.makePublic.more':
    'Solo podemos ver las playlists que son públicas. Abre la tuya en Spotify y toca los tres puntos (⋯).',
  'spGuide.makePublic.choose':
    'Toca «Hacer pública» o «Añadir al perfil». Si te sale «Hacer privada», ya es pública: no lo toques.',
  'spGuide.makePublic.done':
    'Listo, ahora ya podemos leerla. Cuando tengas aquí tus canciones, puedes volver a ponerla privada.',
  'spGuide.makePublic.retry': 'Copia el enlace de la playlist, vuelve a Aske Stream y pégalo.',

  'spGuide.exportify.title': 'Cómo sacar el archivo de tus playlists',
  'spGuide.exportify.open':
    'Exportify es una web gratis, que no es nuestra, y guarda en un archivo la lista de canciones de tus playlists. Ábrela.',
  'spGuide.exportify.login':
    'Entra con tu cuenta de Spotify de siempre y acepta. Lo haces en su página: Aske Stream nunca ve tu contraseña.',
  'spGuide.exportify.export':
    'Busca tu playlist y toca «Export» a su lado. Si las quieres todas de una vez, toca «Export All».',
  'spGuide.exportify.saved':
    'El archivo se guarda en tu carpeta «Descargas». No tienes que abrirlo ni cambiarlo, aunque sea una carpeta comprimida.',
  'spGuide.exportify.pick': 'Vuelve a Aske Stream, toca «Elegir el archivo» y escoge ese archivo.',

  'spGuide.liked.title': 'Cómo traer tus Me gusta',
  'spGuide.liked.open':
    'Spotify no da un enlace de tus Me gusta, pero Exportify, una web gratis que no es nuestra, puede guardarlos en un archivo. Ábrela.',
  'spGuide.liked.export':
    'Busca «Liked Songs» (así llama Exportify a tus Me gusta), suele ser la primera, y toca «Export» a su lado.',
};

export const spotifyGuideEu: Record<keyof typeof spotifyGuideEn, string> = {
  'spGuide.step': '{total} urratsetik {n}.a',
  'spGuide.back': 'Atzera',
  'spGuide.next': 'Hurrengoa',
  'spGuide.done': 'Ulertuta',
  'spGuide.skip': 'Saltatu, badakit',
  'spGuide.openExportify': 'Ireki Exportify',
  'spGuide.openTuneMyMusic': 'Ireki TuneMyMusic',
  'spGuide.viaYtMusic.title': 'Nola ekarri 100 abesti baino gehiagoko zerrenda bat',
  'spGuide.viaYtMusic.open':
    'TuneMyMusic doako webgune bat da, ez da gurea, eta zerrendak musika-aplikazio batetik bestera pasatzen ditu. Ireki.',
  'spGuide.viaYtMusic.from':
    'Aukeratu Spotify, zure zerrenda orain dagoen lekua. Sartu zure betiko kontuarekin eta hautatu zerrenda.',
  'spGuide.viaYtMusic.to':
    'Aukeratu YouTube Music, zerrenda joango den lekua. Sartu eta hasi. Oso luzea bada, baliteke ordaintzeko eskatzea: kasu horretan, ekarri Exportify fitxategi batekin.',
  'spGuide.viaYtMusic.share':
    'Ireki zerrenda berria YouTube Music-en, sakatu «Partekatu» eta aukeratu Aske Stream.',
  'spGuide.viaYtMusic.shareWeb':
    'Ireki zerrenda berria YouTube Music-en, sakatu «Partekatu» eta gero «Kopiatu esteka». Itzuli Aske Stream-era eta itsatsi «Ekarri zure musika» atalean.',
  'spGuide.viaYtMusic.public':
    'Aske Stream-ek ezin badu irakurri, ireki zerrenda YouTube Music-en, jarri «Publikoa» edo «Zerrendatu gabea» eta saiatu berriro.',

  'spGuide.label.share': 'Partekatu',
  'spGuide.label.copyLink': 'Kopiatu esteka',
  'spGuide.label.paste': 'Itsatsi',
  'spGuide.label.makePublic': 'Egin publiko',
  'spGuide.label.likedSongs': 'Liked Songs',
  'spGuide.label.downloads': 'Deskargak',
  'spGuide.label.pickFile': 'Aukeratu fitxategia',

  'spGuide.copyLink.title': 'Nola kopiatu zure zerrendaren esteka',
  'spGuide.copyLink.more': 'Ireki zerrenda Spotifyn eta sakatu hiru puntuak (⋯).',
  'spGuide.copyLink.share': 'Irekitzen den menuan, sakatu «Partekatu».',
  'spGuide.copyLink.copy': 'Orain sakatu «Kopiatu esteka». Ez diozu inori bidali behar.',
  'spGuide.copyLink.paste': 'Itzuli Aske Stream-era eta sakatu «Itsatsi». Kito.',

  'spGuide.makePublic.title': 'Nola egin publiko zure zerrenda',
  'spGuide.makePublic.more':
    'Publikoak diren zerrendak bakarrik ikus ditzakegu. Ireki zurea Spotifyn eta sakatu hiru puntuak (⋯).',
  'spGuide.makePublic.choose':
    'Sakatu «Egin publiko» edo «Gehitu profilera». «Egin pribatu» agertzen bazaizu, publikoa da dagoeneko: ez ukitu.',
  'spGuide.makePublic.done':
    'Prest, orain irakur dezakegu. Abestiak hemen dituzunean, berriro pribatu jar dezakezu.',
  'spGuide.makePublic.retry': 'Kopiatu zerrendaren esteka, itzuli Aske Stream-era eta itsatsi.',

  'spGuide.exportify.title': 'Nola atera zure zerrenden fitxategia',
  'spGuide.exportify.open':
    'Exportify doako webgune bat da, ez da gurea, eta zure zerrendetako abestien zerrenda fitxategi batean gordetzen du. Ireki.',
  'spGuide.exportify.login':
    'Sartu zure betiko Spotify kontuarekin eta onartu. Haien orrian egiten duzu: Aske Stream-ek ez du inoiz zure pasahitza ikusten.',
  'spGuide.exportify.export':
    'Bilatu zure zerrenda eta sakatu haren ondoko «Export». Denak batera nahi badituzu, sakatu «Export All».',
  'spGuide.exportify.saved':
    'Fitxategia zure «Deskargak» karpetan gordetzen da. Ez duzu ireki edo aldatu beharrik, karpeta konprimatua bada ere.',
  'spGuide.exportify.pick':
    'Itzuli Aske Stream-era, sakatu «Aukeratu fitxategia» eta hautatu fitxategi hori.',

  'spGuide.liked.title': 'Nola ekarri zure gustukoak',
  'spGuide.liked.open':
    'Spotifyk ez du zure gustukoen estekarik ematen, baina Exportify-k, gurea ez den doako webgune batek, fitxategi batean gorde ditzake. Ireki.',
  'spGuide.liked.export':
    'Bilatu «Liked Songs» (horrela deitzen die Exportify-k zure gustukoei), lehena izan ohi da, eta sakatu haren ondoko «Export».',
};
