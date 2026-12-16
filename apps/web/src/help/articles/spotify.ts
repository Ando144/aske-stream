import type { HelpArticle } from './types';

export const spotifyArticles: HelpArticle[] = [
  {
    id: 'spotify-import',
    section: 'music',
    title: {
      es: 'Traer tus playlists de Spotify',
      en: 'Bringing your playlists from Spotify',
      eu: 'Spotifyko zure zerrendak ekarri',
    },
    body: {
      es: `Aske Stream lee qué canciones tiene tu playlist de Spotify, las busca en YouTube y te las descarga en una playlist con el mismo nombre. No tienes que darle tu contraseña de Spotify ni se cambia nada en Spotify.

**En el móvil**
1. Abre la playlist en Spotify. Tiene que ser pública: mira [[spotify-public-playlist|cómo hacerla pública]].
2. Pulsa **Compartir** y elige **Aske Stream**.
3. Verás sus canciones. Quita las que no quieras y pulsa **Descargar**.
4. La app busca cada canción. Si de alguna no está segura, te lo dice en la tarjeta de **Descargar**: pulsa **Elegir**, escucha las opciones y quédate con la buena, o sáltala.
5. Al final ves qué se ha traído y qué falta. Si falta algo, mira [[spotify-missing|por qué faltan canciones]].

Si no te sale Aske Stream al compartir, copia el enlace de la playlist y usa **Descargar → Traer una playlist de otra app → Más opciones → Pegar el enlace de una playlist**.

Con el enlace llegan **100 canciones como mucho**. Si tu playlist es más larga, pulsa **Cómo traerlas todas** cuando salga el aviso: tienes los pasos en [[spotify-long|playlists de más de 100 canciones]]. Para tus «Me gusta» tienes **Más opciones** y [[spotify-exportify|el archivo de tus playlists]]. Si una playlist pasa de 1.000 canciones, se reparte en varias y la app te dice con qué nombres.

**Desde el ordenador**
En Aske Stream, ve a **Descargar → Traer una playlist de otra app**, pega el enlace de la playlist y pulsa **Enviar al móvil**. La app te enseña un código y los pasos para recibirla. Las canciones se buscan y se descargan en el móvil.

**Cuánto tarda y si puedes salir**
Depende de cuántas canciones sean: una playlist corta son unos minutos y una muy larga puede llevar horas. Mientras **busca**, es mejor dejar la app abierta; si la cierras, seguirá por donde iba cuando la vuelvas a abrir. Mientras **descarga**, puedes cerrarla.

**Si has añadido canciones en Spotify después**, abre la playlist en Aske Stream y elige **Traer las nuevas**. Solo baja lo que falta y nunca borra nada; las canciones que quitaste al traerla no vuelven. Sale en el mismo móvil con el que la trajiste.

**Si compartes una playlist que ya trajiste**, la app te pregunta si quieres **Traer solo las nuevas**, que se añaden a la que ya tienes, o **Crear otra**, con todas las canciones.

**Si algo falla**
- **«No hemos encontrado esa playlist. Puede que sea privada, o que el enlace esté incompleto o ya no funcione.»**: comprueba el enlace. Si la playlist es tuya, hazla pública y prueba otra vez.
- **«No hemos podido conectar. Mira si tienes wifi o datos y prueba otra vez.»**: conéctate a una red wifi o activa los datos y vuelve a intentarlo.
- **«Ahora mismo Spotify no nos deja leer el enlace.»**: trae la playlist con [[spotify-exportify|el archivo de tus playlists]].
- **«Tu móvil tiene una versión antigua de la app.»**: sale en el ordenador, al enviar la playlist. Actualiza la app en el móvil y vuelve a escanear el mismo código.`,
      en: `Aske Stream reads which songs are in your Spotify playlist, finds them on YouTube and downloads them into a playlist with the same name. You do not give it your Spotify password and nothing changes in Spotify.

**On the phone**
1. Open the playlist in Spotify. It has to be public: see [[spotify-public-playlist|how to make it public]].
2. Tap **Share** and choose **Aske Stream**.
3. You will see its songs. Untick the ones you do not want and tap **Download**.
4. The app looks for each song. If it is not sure about one, it tells you on the card in **Download**: tap **Choose**, listen to the options and keep the right one, or skip it.
5. At the end you see what came across and what is missing. If something is missing, see [[spotify-missing|why songs are missing]].

If Aske Stream does not show up when you share, copy the link to the playlist and use **Download → Bring a playlist from another app → More options → Paste the link of a playlist**.

A link brings **100 songs at most**. If your playlist is longer, tap **How to bring them all** when the notice appears: the steps are in [[spotify-long|playlists with more than 100 songs]]. For your Liked Songs you have **More options** and [[spotify-exportify|the file with your playlists]]. If a playlist has more than 1,000 songs, it is split into several and the app tells you their names.

**From the computer**
In Aske Stream, go to **Download → Bring a playlist from another app**, paste the link to the playlist and click **Send to phone**. The app shows you a code and the steps to receive it. The songs are found and downloaded on the phone.

**How long it takes, and whether you can leave**
It depends on how many songs there are: a short playlist takes a few minutes and a very long one can take hours. While it is **searching**, it is best to keep the app open; if you close it, it carries on from where it was when you open it again. While it is **downloading**, you can close it.

**If you have added songs in Spotify since**, open the playlist in Aske Stream and choose the option to bring the new ones. It only downloads what is missing and never deletes anything; the songs you unticked when you brought it do not come back. It shows up on the same phone you brought the playlist in with.

**If you share a playlist you already brought**, the app asks whether you want to **Bring only the new ones**, which are added to the one you have, or **Create another**, with all the songs.

**If something goes wrong**
- **“We couldn’t find that playlist. It may be private, or the link may be incomplete or no longer work.”**: check the link. If the playlist is yours, make it public and try again.
- **“We couldn’t connect. Check that you have Wi-Fi or mobile data and try again.”**: connect to Wi-Fi or turn on mobile data and try again.
- **“Spotify isn’t letting us read the link right now.”**: bring the playlist with [[spotify-exportify|the file with your playlists]].
- **“Your phone has an old version of the app.”**: you see this on the computer, when you send the playlist. Update the app on your phone and scan the same code again.`,
      eu: `Aske Streamek zure Spotifyko zerrendak zein abesti dituen irakurtzen du, YouTuben bilatzen ditu eta izen bereko zerrenda batean deskargatzen dizkizu. Ez diozu Spotifyko pasahitza eman behar, eta Spotifyn ez da ezer aldatzen.

**Mugikorrean**
1. Ireki zerrenda Spotifyn. Publikoa izan behar du: ikusi [[spotify-public-playlist|nola egin publiko]].
2. Sakatu **Partekatu** eta aukeratu **Aske Stream**.
3. Bere abestiak ikusiko dituzu. Kendu nahi ez dituzunak eta sakatu **Deskargatu**.
4. Aplikazioak abesti bakoitza bilatzen du. Baten batekin ziur ez badago, **Deskargatu** ataleko txartelean esaten dizu: sakatu **Aukeratu**, entzun aukerak eta hartu egokia, edo saltatu.
5. Amaieran zer ekarri den eta zer falta den ikusiko duzu. Zerbait falta bada, ikusi [[spotify-missing|zergatik falta diren abestiak]].

Partekatzean Aske Stream agertzen ez bazaizu, kopiatu zerrendaren esteka eta erabili **Deskargatu → Ekarri playlist bat beste aplikazio batetik → Aukera gehiago → Itsatsi playlist baten esteka**.

Estekarekin **100 abesti gehienez** datoz. Zure zerrenda luzeagoa bada, sakatu **Nola ekarri denak** abisua agertzean: urratsak hemen dituzu, [[spotify-long|100 abesti baino gehiagoko zerrendak]]. Gogoko abestietarako, **Aukera gehiago** eta [[spotify-exportify|zure zerrenden fitxategia]] dituzu. Zerrenda batek 1.000 abesti baino gehiago baditu, hainbatetan banatzen da eta aplikazioak haien izenak esaten dizkizu.

**Ordenagailutik**
Aske Streamen, joan **Deskargatu → Ekarri playlist bat beste aplikazio batetik** atalera, itsatsi zerrendaren esteka eta sakatu **Bidali mugikorrera**. Aplikazioak kode bat eta jasotzeko urratsak erakusten dizkizu. Abestiak mugikorrean bilatu eta deskargatzen dira.

**Zenbat behar duen eta atera zaitezkeen**
Abesti kopuruaren araberakoa da: zerrenda labur batek minutu batzuk behar ditu eta oso luze batek orduak behar ditzake. **Bilatzen** ari den bitartean, hobe da aplikazioa irekita uztea; ixten baduzu, berriro irekitzean utzitako tokitik jarraituko du. **Deskargatzen** ari den bitartean, itxi dezakezu.

**Geroztik Spotifyn abestiak gehitu badituzu**, ireki zerrenda Aske Streamen eta aukeratu berriak ekartzeko aukera. Falta dena bakarrik deskargatzen du eta ez du inoiz ezer ezabatzen; ekartzean kendu zenituen abestiak ez dira itzultzen. Zerrenda ekarri zenuen mugikor berean agertzen da.

**Lehendik ekarritako zerrenda bat partekatzen baduzu**, aplikazioak galdetuko dizu **Ekarri berriak bakarrik** nahi duzun, lehendik duzunari gehitzen zaizkionak, edo **Sortu beste bat**, abesti guztiekin.

**Zerbaitek huts egiten badu**
- **«Ez dugu zerrenda hori aurkitu. Baliteke pribatua izatea, edo esteka osatu gabe egotea edo jada ez ibiltzea.»**: begiratu esteka. Zerrenda zurea bada, egin publiko eta saiatu berriro.
- **«Ezin izan dugu konektatu. Begiratu wifia edo datuak dituzun eta saiatu berriro.»**: konektatu wifira edo piztu datuak eta saiatu berriro.
- **«Oraintxe Spotifyk ez digu esteka irakurtzen uzten.»**: ekarri zerrenda [[spotify-exportify|zure zerrenden fitxategiarekin]].
- **«Zure mugikorrak aplikazioaren bertsio zahar bat du.»**: ordenagailuan agertzen da, zerrenda bidaltzean. Eguneratu mugikorreko aplikazioa eta eskaneatu kode bera berriro.`,
    },
  },
  {
    id: 'spotify-public-playlist',
    section: 'music',
    title: {
      es: 'Hacer pública una playlist de Spotify',
      en: 'Making a Spotify playlist public',
      eu: 'Spotifyko zerrenda bat publiko egin',
    },
    body: {
      es: `Aske Stream no entra en tu cuenta de Spotify: lee la playlist desde su enlace, como lo haría cualquier persona a la que se lo mandaras. Si la playlist es **privada**, ese enlace no enseña nada. Por eso tiene que ser pública, al menos mientras la traes.

**En el móvil**
1. Abre Spotify y entra en la playlist.
2. Pulsa los tres puntos (**⋯**) que hay debajo del nombre.
3. Pulsa **Hacer pública**. En algunos móviles pone **Añadir al perfil**. Si lo que ves es **Hacer privada**, ya es pública.
4. Vuelve a los tres puntos, pulsa **Compartir** y luego **Copiar enlace**.

**En el ordenador**
1. Abre Spotify y entra en la playlist.
2. Pulsa los tres puntos (**⋯**) y elige **Hacer pública** o **Añadir al perfil**.
3. En los mismos tres puntos, elige **Compartir** y luego **Copiar enlace a la playlist**.

Con la playlist ya pública, compártela con **Aske Stream** o pega el enlace en **Descargar → Traer una playlist de otra app → Más opciones**.

Cuando termines de traerla, puedes volver a ponerla privada. Las canciones se quedan en Aske Stream, pero **Traer las nuevas** necesitará que sea pública otra vez.

Tus **«Me gusta» no se pueden hacer públicos**, y tampoco podrás cambiar una playlist que no sea tuya. Para eso, usa [[spotify-exportify|el archivo de tus playlists]].`,
      en: `Aske Stream does not sign in to your Spotify account: it reads the playlist from its link, like anyone you sent it to would. If the playlist is **private**, that link shows nothing. That is why it has to be public, at least while you bring it over.

**On the phone**
1. Open Spotify and go into the playlist.
2. Tap the three dots (**⋯**) under its name.
3. Tap **Make public**. On some phones it says **Add to profile**. If what you see is **Make private**, it is already public.
4. Go back to the three dots, tap **Share** and then **Copy link**.

**On the computer**
1. Open Spotify and go into the playlist.
2. Click the three dots (**⋯**) and choose **Make public** or **Add to profile**.
3. In the same three dots, choose **Share** and then **Copy link to playlist**.

Once the playlist is public, share it with **Aske Stream** or paste the link in **Download → Bring a playlist from another app → More options**.

When you have finished bringing it over, you can make it private again. The songs stay in Aske Stream, but bringing the new ones later will need it to be public again.

Your **Liked Songs cannot be made public**, and you cannot change a playlist that is not yours. For those, use [[spotify-exportify|the file with your playlists]].`,
      eu: `Aske Stream ez da zure Spotifyko kontuan sartzen: zerrenda bere estekatik irakurtzen du, esteka bidaliko zenion edonork egingo lukeen bezala. Zerrenda **pribatua** bada, esteka horrek ez du ezer erakusten. Horregatik izan behar du publikoa, ekartzen duzun bitartean behintzat.

**Mugikorrean**
1. Ireki Spotify eta sartu zerrendan.
2. Sakatu izenaren azpiko hiru puntuak (**⋯**).
3. Sakatu **Egin publiko** (ingelesez, Make public). Mugikor batzuetan **Gehitu profilera** (Add to profile) jartzen du. **Egin pribatu** (Make private) ikusten baduzu, publikoa da dagoeneko.
4. Itzuli hiru puntuetara, sakatu **Partekatu** eta gero **Kopiatu esteka**.

**Ordenagailuan**
1. Ireki Spotify eta sartu zerrendan.
2. Sakatu hiru puntuak (**⋯**) eta aukeratu **Egin publiko** edo **Gehitu profilera**.
3. Hiru puntu horietan bertan, aukeratu **Partekatu** eta gero **Kopiatu zerrendaren esteka**.

Zerrenda publikoa denean, partekatu **Aske Stream**ekin edo itsatsi esteka **Deskargatu → Ekarri playlist bat beste aplikazio batetik → Aukera gehiago** atalean.

Ekartzen amaitzean, berriro pribatu jar dezakezu. Abestiak Aske Streamen geratzen dira, baina gero berriak ekartzeko berriro publikoa izan beharko du.

**Gogoko abestiak ezin dira publiko egin**, eta zurea ez den zerrenda bat ere ezin duzu aldatu. Horretarako, erabili [[spotify-exportify|zure zerrenden fitxategia]].`,
    },
  },
  {
    id: 'spotify-exportify',
    section: 'music',
    title: {
      es: 'El archivo de tus playlists (y tus «Me gusta»)',
      en: 'The file with your playlists (and your Liked Songs)',
      eu: 'Zure zerrenden fitxategia (eta gogoko abestiak)',
    },
    body: {
      es: `Es un archivo pequeño con la **lista de nombres** de tus canciones de Spotify (un archivo CSV). No lleva música ni tu contraseña, y no tienes que abrirlo: solo dárselo a Aske Stream.

Te hace falta si tu playlist tiene más de 100 canciones, si quieres tus **«Me gusta»**, si no quieres hacer pública la playlist o si el enlace no funciona.

**Cómo sacarlo**
Se saca con **Exportify**, una web gratuita que no es nuestra ni de Spotify. Es más cómodo en el ordenador, pero también funciona en el navegador del móvil.

1. Abre [exportify.app](https://exportify.app).
2. Pulsa el botón para entrar con Spotify y acepta. Verás la lista de tus playlists.
3. Busca la playlist y pulsa **Export** a su derecha. Se descarga el archivo.
4. Para tus «Me gusta», haz lo mismo en la fila **Liked Songs**.
5. Si las quieres todas, pulsa **Export All**. Se descarga un solo archivo comprimido (un zip) con todas dentro. No hace falta abrirlo.

**Cómo pasarlo al móvil**
- Si lo has sacado en el móvil, ya está en la carpeta **Descargas**.
- Si lo has sacado en el ordenador, mándatelo por correo o por WhatsApp a ti, súbelo a Google Drive o pásalo con un cable. También puedes abrir Aske Stream en el ordenador, elegir ahí el archivo y enviar la playlist al móvil.

**Cómo dárselo a Aske Stream**
Ve a **Descargar → Traer una playlist de otra app → Más opciones**, elige **Mis «Me gusta» o más de 100 canciones** y selecciona lo que has descargado. Puedes escoger varios a la vez. Los demás pasos están en [[spotify-import|traer tus playlists de Spotify]].

**Si dice que el archivo no vale**, comprueba que es el que te dio Exportify, sin abrirlo ni guardarlo con otro programa. Si hace falta, sácalo otra vez.`,
      en: `It is a small file with the **list of names** of your Spotify songs (a CSV file). It has no music and no password in it, and you do not need to open it: you just give it to Aske Stream.

You need it if your playlist has more than 100 songs, if you want your **Liked Songs**, if you do not want to make the playlist public or if the link does not work.

**How to get it**
You get it with **Exportify**, a free website that is neither ours nor Spotify’s. It is easier on a computer, but it also works in the phone’s browser.

1. Open [exportify.app](https://exportify.app).
2. Tap the button to sign in with Spotify and accept. You will see the list of your playlists.
3. Find the playlist and tap **Export** on its right. The file downloads.
4. For your Liked Songs, do the same on the **Liked Songs** row.
5. If you want them all, tap **Export All**. A single compressed file (a zip) downloads with all of them inside. You do not need to open it.

**How to get it onto your phone**
- If you got it on the phone, it is already in your **Downloads** folder.
- If you got it on the computer, send it to yourself by email or WhatsApp, upload it to Google Drive or copy it over with a cable. You can also open Aske Stream on the computer, pick the file there and send the playlist to the phone.

**How to give it to Aske Stream**
Go to **Download → Bring a playlist from another app → More options**, choose **My Liked Songs or more than 100 songs** and pick what you downloaded. You can pick several at once. The rest of the steps are in [[spotify-import|bringing your playlists from Spotify]].

**If it says the file is not right**, check that it is the one Exportify gave you, without opening or saving it in another program. If needed, get it again.`,
      eu: `Zure Spotifyko abestien **izenen zerrenda** duen fitxategi txiki bat da (CSV fitxategi bat). Ez darama musikarik ez zure pasahitzik, eta ez duzu ireki behar: Aske Streami eman besterik ez.

Behar duzu zure zerrendak 100 abesti baino gehiago baditu, **gogoko abestiak** nahi badituzu, zerrenda publiko egin nahi ez baduzu edo estekak funtzionatzen ez badu.

**Nola atera**
**Exportify** erabiliz ateratzen da: doako webgune bat, gurea ez dena eta Spotifyrena ere ez. Ordenagailuan erosoagoa da, baina mugikorreko nabigatzailean ere badabil.

1. Ireki [exportify.app](https://exportify.app).
2. Sakatu Spotifyrekin sartzeko botoia eta onartu. Zure zerrenden zerrenda ikusiko duzu.
3. Bilatu zerrenda eta sakatu **Export** bere eskuinean. Fitxategia deskargatzen da.
4. Gogoko abestietarako, egin gauza bera **Liked Songs** lerroan.
5. Denak nahi badituzu, sakatu **Export All**. Fitxategi konprimatu bakarra (zip bat) deskargatzen da, denak barruan dituela. Ez duzu ireki beharrik.

**Nola pasatu mugikorrera**
- Mugikorrean atera baduzu, **Deskargak** karpetan dago dagoeneko.
- Ordenagailuan atera baduzu, bidali zeure buruari posta edo WhatsApp bidez, igo Google Drivera edo pasatu kable batekin. Aske Stream ordenagailuan ireki, fitxategia bertan aukeratu eta zerrenda mugikorrera bidali ere egin dezakezu.

**Nola eman Aske Streami**
Joan **Deskargatu → Ekarri playlist bat beste aplikazio batetik → Aukera gehiago** atalera, aukeratu **Nire gogoko abestiak edo 100 abesti baino gehiago** eta hautatu deskargatu duzuna. Hainbat aldi berean har ditzakezu. Gainerako urratsak hemen daude: [[spotify-import|Spotifyko zure zerrendak ekarri]].

**Fitxategiak ez duela balio esaten badu**, egiaztatu Exportifyk eman zizuna dela, beste programa batekin ireki edo gorde gabe. Behar bada, atera berriro.`,
    },
  },
  {
    id: 'spotify-long',
    section: 'music',
    title: {
      es: 'Playlists de más de 100 canciones',
      en: 'Playlists with more than 100 songs',
      eu: '100 abesti baino gehiagoko zerrendak',
    },
    body: {
      es: `Cuando traes una playlist de Spotify con su enlace, Spotify solo nos enseña **las primeras 100 canciones como mucho**. No es que se haya roto nada ni que hayas hecho algo mal. Si puede que falten, la app te saca un aviso: pulsa **Cómo traerlas todas** y elige uno de estos dos caminos.

**Por YouTube Music (el recomendado)**
Para playlists públicas. Aske Stream sí puede traerlas desde YouTube Music.

1. Abre TuneMyMusic, una web que no es nuestra y que pasa playlists de una app de música a otra.
2. Elige Spotify como el sitio donde está ahora tu playlist, entra con tu cuenta y escoge la playlist.
3. Elige YouTube Music como el sitio al que va, entra y empieza. Si es muy larga, puede que te pidan pagar: en ese caso, usa el archivo de Exportify.
4. Abre la playlist nueva en YouTube Music, pulsa **Compartir** y elige **Aske Stream**. En el ordenador, copia su enlace y pégalo en **Traer tu música**.
5. Si Aske Stream no puede leerla, ponla como **Pública** o **No listada** en YouTube Music y prueba otra vez.

**Con un archivo de Exportify**
Para tus **«Me gusta»**, para playlists **privadas** y para las **muy largas**. Sacas la lista de canciones en un archivo y se lo das a Aske Stream. Los pasos están en [[spotify-exportify|el archivo de tus playlists]].

Si ya la trajiste y se quedó en 100, puedes usar cualquiera de los dos caminos para traerla entera. Lo demás está en [[spotify-import|traer tus playlists de Spotify]].`,
      en: `When you bring a Spotify playlist with its link, Spotify only shows us **the first 100 songs at most**. Nothing is broken and you have not done anything wrong. If songs may be missing, the app shows you a notice: tap **How to bring them all** and choose one of these two ways.

**Through YouTube Music (recommended)**
For public playlists. Aske Stream can bring them over from YouTube Music.

1. Open TuneMyMusic, a website that is not ours and that moves playlists from one music app to another.
2. Choose Spotify as the place your playlist is now, sign in with your account and pick the playlist.
3. Choose YouTube Music as the place it goes to, sign in and start. If it is very long, they may ask you to pay: in that case, use the Exportify file.
4. Open the new playlist in YouTube Music, tap **Share** and choose **Aske Stream**. On a computer, copy its link and paste it in **Bring your music**.
5. If Aske Stream cannot read it, make it **Public** or **Unlisted** in YouTube Music and try again.

**With an Exportify file**
For your **Liked Songs**, for **private** playlists and for **very long** ones. You get the list of songs as a file and give it to Aske Stream. The steps are in [[spotify-exportify|the file with your playlists]].

If you already brought it and it stopped at 100, you can use either way to bring the whole playlist. Everything else is in [[spotify-import|bringing your playlists from Spotify]].`,
      eu: `Spotifyko zerrenda bat bere estekarekin ekartzen duzunean, Spotifyk **lehen 100 abestiak gehienez** erakusten dizkigu. Ez da ezer hondatu eta ez duzu ezer gaizki egin. Abestiak falta badaitezke, aplikazioak abisu bat erakusten dizu: sakatu **Nola ekarri denak** eta aukeratu bi bide hauetako bat.

**YouTube Music bidez (gomendatua)**
Zerrenda publikoetarako. Aske Streamek YouTube Music-etik ekar ditzake.

1. Ireki TuneMyMusic, gurea ez den webgune bat, zerrendak musika-aplikazio batetik bestera pasatzen dituena.
2. Aukeratu Spotify, zure zerrenda orain dagoen lekua, sartu zure kontuarekin eta hautatu zerrenda.
3. Aukeratu YouTube Music, zerrenda joango den lekua, sartu eta hasi. Oso luzea bada, baliteke ordaintzeko eskatzea: kasu horretan, erabili Exportify fitxategia.
4. Ireki zerrenda berria YouTube Music-en, sakatu **Partekatu** eta aukeratu **Aske Stream**. Ordenagailuan, kopiatu bere esteka eta itsatsi **Ekarri zure musika** atalean.
5. Aske Streamek ezin badu irakurri, jarri **Publikoa** edo **Zerrendatu gabea** YouTube Music-en eta saiatu berriro.

**Exportify fitxategi batekin**
Zure **gogoko abestietarako**, zerrenda **pribatuetarako** eta **oso luzeetarako**. Abestien zerrenda fitxategi batean ateratzen duzu eta Aske Streami ematen diozu. Urratsak hemen daude: [[spotify-exportify|zure zerrenden fitxategia]].

Lehendik ekarri bazenuen eta 100ean geratu bazen, bietako edozein bide erabil dezakezu osorik ekartzeko. Gainerakoa hemen dago: [[spotify-import|Spotifyko zure zerrendak ekarri]].`,
    },
  },
  {
    id: 'spotify-missing',
    section: 'music',
    title: {
      es: 'Faltan canciones de mi playlist de Spotify',
      en: 'Songs are missing from my Spotify playlist',
      eu: 'Spotifyko nire zerrendako abestiak falta dira',
    },
    body: {
      es: `Aske Stream no saca la música de Spotify: busca cada canción en YouTube. Por eso alguna puede quedarse por el camino. Lo normal es que sea por esto:

- **No está en YouTube**, o está con otro título u otro artista.
- **La saltaste** cuando te preguntamos cuál era.
- **Falló la búsqueda**, por ejemplo porque se fue internet un momento.
- **La playlist es larga** y la trajiste con el enlace, que da 100 canciones como mucho. Pulsa **Cómo traerlas todas** en el aviso o mira [[spotify-long|cómo traer una playlist de más de 100 canciones]].
- **No cabía**: una playlist de Aske Stream admite hasta 1.000 canciones.
- **Se encontró pero no se descargó**. Míralo en **Descargar** y pulsa **Reintentar**. Si sigue fallando, mira [[downloader-update|cómo actualizar el descargador]].

**Cómo buscarlas a mano**
1. Al terminar de traer la playlist verás la lista de las que faltan.
2. Pulsa **Buscar a mano** en la canción. Se abre **Descargar** con su nombre ya escrito.
3. Si no sale, prueba a escribir solo el título, o el título y «directo». También puedes buscar en **Vídeos**.
4. Descárgala y añádela a tu playlist desde el menú **⋮** de la canción.

Con **Traer las nuevas**, la app vuelve a buscar las que no encontró la otra vez. Los pasos completos están en [[spotify-import|traer tus playlists de Spotify]].`,
      en: `Aske Stream does not take the music from Spotify: it looks for each song on YouTube. That is why a few can get left behind. It is usually one of these:

- **It is not on YouTube**, or it is there under another title or artist.
- **You skipped it** when we asked you which one it was.
- **The search failed**, for example because the internet dropped for a moment.
- **The playlist is long** and you brought it with the link, which gives 100 songs at most. Tap **How to bring them all** on the notice or see [[spotify-long|how to bring a playlist with more than 100 songs]].
- **It did not fit**: an Aske Stream playlist holds up to 1,000 songs.
- **It was found but not downloaded**. Check in **Download** and tap **Retry**. If it keeps failing, see [[downloader-update|how to update the downloader]].

**How to search for them by hand**
1. When the playlist has been brought over, you see the list of the missing ones.
2. Tap the button to search by hand on the song. **Download** opens with its name already typed.
3. If it does not show up, try typing only the title, or the title and “live”. You can also search in **Videos**.
4. Download it and add it to your playlist from the song’s **⋮** menu.

When you bring the new songs of that playlist, the app looks again for the ones it did not find last time. The full steps are in [[spotify-import|bringing your playlists from Spotify]].`,
      eu: `Aske Streamek ez du musika Spotifytik ateratzen: abesti bakoitza YouTuben bilatzen du. Horregatik gera daiteke baten bat bidean. Normalean, hauetako bat izaten da:

- **Ez dago YouTuben**, edo beste izenburu edo artista batekin dago.
- **Saltatu egin zenuen** zein zen galdetu genizunean.
- **Bilaketak huts egin du**, adibidez Internet une batez joan delako.
- **Zerrenda luzea da** eta estekarekin ekarri zenuen, eta estekak 100 abesti ematen ditu gehienez. Sakatu **Nola ekarri denak** abisuan edo ikusi [[spotify-long|nola ekarri 100 abesti baino gehiagoko zerrenda bat]].
- **Ez zen sartzen**: Aske Streameko zerrenda batek 1.000 abesti arte onartzen ditu.
- **Aurkitu da baina ez da deskargatu**. Begiratu **Deskargatu** atalean eta sakatu **Saiatu berriro**. Huts egiten jarraitzen badu, ikusi [[downloader-update|nola eguneratu deskargatzailea]].

**Nola bilatu eskuz**
1. Zerrenda ekartzen amaitzean, falta direnen zerrenda ikusiko duzu.
2. Sakatu eskuz bilatzeko botoia abestian. **Deskargatu** irekitzen da, izena idatzita duela.
3. Agertzen ez bada, saiatu izenburua bakarrik idazten, edo izenburua eta «zuzenean». **Bideoak** atalean ere bila dezakezu.
4. Deskargatu eta gehitu zure zerrendara abestiaren **⋮** menutik.

Zerrenda horretako abesti berriak ekartzean, aplikazioak berriro bilatzen ditu aurrekoan aurkitu ez zituenak. Urrats guztiak hemen daude: [[spotify-import|Spotifyko zure zerrendak ekarri]].`,
    },
  },
];
