import type { HelpArticle } from './types';

export const exportArticles: HelpArticle[] = [
  {
    id: 'playlist-export',
    section: 'music',
    title: {
      es: 'Pasar una playlist a Spotify o YouTube Music',
      en: 'Moving a playlist to Spotify or YouTube Music',
      eu: 'Zerrenda bat Spotifyra edo YouTube Music-era pasatu',
    },
    body: {
      es: `Aske Stream guarda en un archivo pequeño la **lista de nombres** de las canciones de tu playlist. Con ese archivo, una web llamada TuneMyMusic te crea la misma playlist en Spotify o en YouTube Music. No se envía tu música, y en Aske Stream no se borra ni se cambia nada.

**Qué se pasa**
Se pasan las canciones que tienen título. Los **podcasts** y las **canciones sin título** se quedan fuera: antes de seguir, la app te enseña cuántas se pasan y cuáles no.

**Cómo sacar el archivo**
1. Abre la playlist en Aske Stream.
2. Pulsa el menú **⋮** de la playlist y elige **Pasar a Spotify o YouTube Music**.
3. Elige a cuál de las dos la quieres llevar.

**Dónde queda el archivo**
- **En Android**, en la carpeta **Descargas**.
- **En móviles Android antiguos**, se abre el menú **Compartir**: guárdalo donde quieras, por ejemplo en Archivos o en Google Drive.
- **En la web**, con el resto de descargas de tu navegador.

**Cómo terminar en TuneMyMusic**
1. Abre TuneMyMusic desde el botón que te enseña la app, elige subir un archivo y escoge el que acabas de guardar.
2. Elige Spotify o YouTube Music e inicia sesión con tu cuenta.
3. Empieza. Cuando acabe, la playlist aparece en esa app. Échale un vistazo: puede que alguna canción no la encuentre o la confunda con otra versión.

**Si la lista es muy larga**, puede que TuneMyMusic te pida pagar para pasarla entera.

**TuneMyMusic no es nuestra.** Es una web de otras personas, con sus propias condiciones. Aske Stream no ve tus contraseñas de Spotify ni de YouTube Music.

Si lo que quieres es el camino contrario, mira [[spotify-import|traer tus playlists de Spotify]]. Y para mandársela a un amigo con un enlace, [[share-playlist|compartir una playlist o una canción]].

**Y si solo quieres escucharla en YouTube**, en esa misma pantalla, debajo, está **Abrir en YouTube** (si hay canciones que vienen de YouTube). Es un atajo para ponerla allí: no se guarda ninguna playlist. Si son más de 50, verás un botón por cada 50 canciones.`,
      en: `Aske Stream saves the **list of names** of the songs in your playlist in a small file. With that file, a website called TuneMyMusic creates the same playlist for you in Spotify or in YouTube Music. Your music is not sent, and nothing is deleted or changed in Aske Stream.

**What gets moved**
The songs that have a title are moved. **Podcasts** and **songs without a title** are left out: before you go on, the app shows you how many will be moved and which ones will not.

**How to get the file**
1. Open the playlist in Aske Stream.
2. Tap the playlist’s **⋮** menu and choose **Move to Spotify or YouTube Music**.
3. Choose which of the two you want to take it to.

**Where the file ends up**
- **On Android**, in the **Downloads** folder.
- **On older Android phones**, the **Share** menu opens: save it wherever you like, for example in Files or in Google Drive.
- **On the web**, with the rest of your browser’s downloads.

**How to finish in TuneMyMusic**
1. Open TuneMyMusic from the button the app shows you, choose to upload a file and pick the one you just saved.
2. Choose Spotify or YouTube Music and sign in with your account.
3. Start. When it finishes, the playlist appears in that app. Have a look at it: it may not find a song, or it may mistake it for another version.

**If the list is very long**, TuneMyMusic may ask you to pay to move all of it.

**TuneMyMusic is not ours.** It is someone else’s website, with its own terms. Aske Stream never sees your Spotify or YouTube Music passwords.

If what you want is the other way round, see [[spotify-import|bringing your playlists from Spotify]]. And to send it to a friend with a link, see [[share-playlist|sharing a playlist or a song]].

**And if you just want to listen to it on YouTube**, on that same screen, further down, there is **Open in YouTube** (if some songs come from YouTube). It is a shortcut to play it there: no playlist is saved. If there are more than 50, you will see one button for every 50 songs.`,
      eu: `Aske Streamek zure zerrendako abestien **izenen zerrenda** fitxategi txiki batean gordetzen du. Fitxategi horrekin, TuneMyMusic izeneko webgune batek zerrenda bera sortzen dizu Spotifyn edo YouTube Music-en. Zure musika ez da bidaltzen, eta Aske Streamen ez da ezer ezabatzen ez aldatzen.

**Zer pasatzen den**
Izenburua duten abestiak pasatzen dira. **Podcastak** eta **izenbururik gabeko abestiak** kanpoan geratzen dira: jarraitu aurretik, aplikazioak zenbat pasatzen diren eta zein ez erakusten dizu.

**Nola atera fitxategia**
1. Ireki zerrenda Aske Streamen.
2. Sakatu zerrendaren **⋮** menua eta aukeratu **Eraman Spotifyra edo YouTube Musicera**.
3. Aukeratu bietatik zeinetara eraman nahi duzun.

**Non geratzen den fitxategia**
- **Androiden**, **Deskargak** karpetan.
- **Android mugikor zaharretan**, **Partekatu** menua irekitzen da: gorde nahi duzun lekuan, adibidez Fitxategiak atalean edo Google Driven.
- **Webean**, nabigatzailearen gainerako deskargekin.

**Nola amaitu TuneMyMusic-en**
1. Ireki TuneMyMusic aplikazioak erakusten dizun botoitik, aukeratu fitxategi bat igotzea eta hautatu gorde berri duzuna.
2. Aukeratu Spotify edo YouTube Music eta hasi saioa zure kontuarekin.
3. Hasi. Amaitzean, zerrenda aplikazio horretan agertzen da. Begiratu bat eman: baliteke abestiren bat ez aurkitzea edo beste bertsio batekin nahastea.

**Zerrenda oso luzea bada**, baliteke TuneMyMusic-ek osorik pasatzeko ordaintzeko eskatzea.

**TuneMyMusic ez da gurea.** Beste batzuen webgunea da, bere baldintzekin. Aske Streamek ez ditu zure Spotifyko edo YouTube Music-eko pasahitzak ikusten.

Kontrakoa nahi baduzu, ikusi [[spotify-import|Spotifyko zure zerrendak ekarri]]. Eta lagun bati esteka batekin bidaltzeko, [[share-playlist|zerrenda edo abesti bat partekatu]].

**Eta YouTuben entzun besterik nahi ez baduzu**, pantaila horretan bertan, beherago, **Ireki YouTuben** dago (abestiren bat YouTubetik badator). Han jartzeko lasterbide bat da: ez da zerrendarik gordetzen. 50 baino gehiago badira, botoi bat ikusiko duzu 50 abestiko.`,
    },
  },
];
