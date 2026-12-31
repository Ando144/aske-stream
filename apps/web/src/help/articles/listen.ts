import type { HelpArticle } from './types';

export const listenArticles: HelpArticle[] = [
  {
    id: 'queue',
    section: 'listen',
    title: {
      es: 'La cola y «A continuación»',
      en: 'The queue and “Up next”',
      eu: 'Ilara eta «Jarraian»',
    },
    body: {
      es: `Abre el reproductor en grande y baja: verás dos listas.

- **Cola**: las canciones que añades tú con «Añadir a la cola» o deslizando una canción hacia la derecha. Siempre suenan primero.
- **A continuación**: el resto de la lista que estabas escuchando (tu biblioteca, una playlist…).

Arrastra el asa **⠿** para cambiar el orden y pulsa la **X** para quitar una canción.

**Reproducir a continuación** (en el menú ⋮) pone la canción la primera de la cola.

**Aleatorio**: mezcla la lista una vez y **mantiene ese orden** hasta que han sonado todas. Si paras, escuchas otra cosa (por ejemplo un podcast) y vuelves a pulsar **Reproducir**, sigue por las que aún no has oído; las ya oídas quedan al final. Si tocas una canción concreta, suena esa y después continúa el mismo orden.

- Toda tu biblioteca es una sola vuelta, aunque busques o filtres. Cada playlist recuerda la suya.
- Las canciones nuevas que añadas entran en el aleatorio. Al empezar otra vuelta se mezcla de nuevo, y la primera nunca es la última que sonó.
- Es un interruptor junto al botón de reproducir (y el mismo en el reproductor): en ámbar está activado y la app se acuerda aunque la cierres. Apagarlo y encenderlo **no vuelve a mezclar**. Apagado, la lista suena en su orden normal.
- ¿Quieres un orden nuevo? Ve a **Ajustes → Música** y pulsa **Barajar de nuevo**. Lo que ya has oído sigue esperando al final.

En la biblioteca, el botón **Ordenar** cambia el orden de la lista (recientes, título o artista).

**Repetir** (el botón de la derecha): cada pulsación cambia de modo. Sin repetir: al acabar la lista, la música para. Repetir lista: al acabar, vuelve a empezar. Repetir canción (el icono lleva un «1»): suena la misma una y otra vez.

**Cambiar de canción con el dedo** (en el móvil): sobre la barra pequeña del reproductor, o sobre la portada y el título del reproductor grande, desliza a la **izquierda** para pasar a la siguiente y a la **derecha** para volver a la anterior. La otra canción entra pegada a tu dedo, así ves cuál es: si sueltas antes de tiempo, se queda la que sonaba. Si tocas la barra pequeña sin deslizar, se abre el reproductor grande. Si organizas una [[jam|Jam]] y está sonando una de sus canciones, deslizar a la izquierda la salta y a la derecha no hace nada.

**Añadir a la cola con el dedo**: en una lista, desliza una canción hacia la derecha. Aparece un círculo que va creciendo; cuando se rellena de color ámbar, suelta. Si estás conectado a una Jam, la canción va a la Jam.`,
      en: `Open the player full screen and scroll down: you see two lists.

- **Queue**: songs you add with “Add to queue” or by swiping a song to the right. They always play first.
- **Up next**: the rest of the list you were playing (your library, a playlist…).

Drag the **⠿** handle to reorder and tap **X** to remove a song.

**Play next** (in the ⋮ menu) puts the song first in the queue.

**Shuffle**: it mixes the list once and **keeps that order** until every song has played. If you stop, listen to something else (a podcast, for example) and tap **Play** again, it carries on with the ones you have not heard; the ones already heard stay at the end. If you tap a specific song, that one plays and then the same order continues.

- Your whole library is a single round, even if you search or filter. Each playlist remembers its own.
- New songs you add join the shuffle. When a new round starts it is mixed again, and the first song is never the last one that played.
- It is a switch next to the play button (and the same one in the player): amber means on, and the app remembers it even if you close it. Turning it off and on **does not mix again**. When off, the list plays in its normal order.
- Want a new order? Go to **Settings → Music** and tap **Shuffle again**. What you have already heard still waits at the end.

In the library, the **Sort** button changes the order of the list (recent, title or artist).

**Repeat** (the button on the right): each tap changes the mode. No repeat: music stops at the end of the list. Repeat list: it starts again when it ends. Repeat song (the icon has a “1”): the same song plays again and again.

**Change song with your finger** (on a phone): on the small player bar, or on the cover and title of the full player, swipe **left** to go to the next one and **right** to go back to the previous one. The other song slides in with your finger, so you see which one it is: if you let go too early, the current one stays. Tapping the small bar without swiping opens the full player. If you are hosting a [[jam|Jam]] and one of its songs is playing, swiping left skips it and swiping right does nothing.

**Add to the queue with your finger**: in a list, swipe a song to the right. A circle appears and grows; when it fills with amber, let go. If you are connected to a Jam, the song goes to the Jam.`,
      eu: `Ireki erreproduzitzailea handian eta jaitsi: bi zerrenda ikusiko dituzu.

- **Ilara**: zuk «Gehitu ilarara» erabiliz edo abesti bat eskuinera irristatuz gehitzen dituzunak. Beti lehenik entzuten dira.
- **Jarraian**: entzuten ari zinen zerrendaren gainerakoa (zure liburutegia, zerrenda bat…).

Arrastatu **⠿** heldulekua ordena aldatzeko eta sakatu **X** abesti bat kentzeko.

**Erreproduzitu hurrengoa** (⋮ menuan) abestia ilarako lehena jartzen du.

**Ausazkoa**: zerrenda behin nahasten du eta **ordena horri eusten dio** abesti guztiak entzun arte. Gelditu, beste zerbait entzun (podcast bat, adibidez) eta **Erreproduzitu** berriro sakatzen baduzu, entzun gabekoekin jarraitzen du; entzundakoak amaieran geratzen dira. Abesti zehatz bat ukitzen baduzu, hori entzuten da eta gero ordena berak jarraitzen du.

- Zure liburutegi osoa itzuli bakarra da, bilatu edo iragazi arren. Zerrenda bakoitzak berea gogoratzen du.
- Gehitzen dituzun abesti berriak ausazkoan sartzen dira. Itzuli berri bat hastean berriro nahasten da, eta lehena ez da inoiz entzundako azkena.
- Erreproduzitzeko botoiaren ondoko etengailua da (eta erreproduzigailuan bera): anbarra aktibo dagoela esan nahi du, eta aplikazioak gogoratzen du itxi arren. Itzali eta piztu arren, **ez da berriro nahasten**. Itzalita, zerrenda bere ohiko ordenan entzuten da.
- Ordena berri bat nahi duzu? Joan **Ezarpenak → Musika** atalera eta sakatu **Nahastu berriro**. Entzun dituzunak amaieran zain jarraituko dute.

Liburutegian, **Ordenatu** botoiak zerrendaren ordena aldatzen du (berrienak, izenburua edo artista).

**Errepikatu** (eskuineko botoia): sakatzen duzun bakoitzean modua aldatzen da. Errepikatu gabe: zerrenda bukatzean, musika gelditu egiten da. Errepikatu zerrenda: bukatzean, berriro hasten da. Errepikatu abestia (ikonoak «1» bat du): abesti bera behin eta berriz entzuten da.

**Abestia hatzarekin aldatu** (mugikorrean): erreproduzitzailearen barra txikiaren gainean, edo erreproduzitzaile handiko azalaren eta izenburuaren gainean, irristatu **ezkerrera** hurrengora pasatzeko eta **eskuinera** aurrekora itzultzeko. Beste abestia hatzari itsatsita sartzen da, zein den ikus dezazun: goizegi askatzen baduzu, entzuten ari zinena geratzen da. Barra txikia irristatu gabe ukituz gero, erreproduzitzaile handia irekitzen da. [[jam|Jam]] bat antolatzen ari bazara eta bertako abesti bat entzuten ari bada, ezkerrera irristatzeak saltatu egiten du eta eskuinera irristatzeak ez du ezer egiten.

**Hatzarekin ilarara gehitu**: zerrenda batean, irristatu abesti bat eskuinera. Hazten doan zirkulu bat agertzen da; anbar kolorez betetzen denean, askatu. Jam batera konektatuta bazaude, abestia Jam-era doa.`,
    },
  },
  {
    id: 'playlists',
    section: 'listen',
    title: {
      es: 'Playlists: crear, añadir muchas a la vez y ordenar',
      en: 'Playlists: create, add many at once and reorder',
      eu: 'Zerrendak: sortu, asko batera gehitu eta ordenatu',
    },
    body: {
      es: `- **Crear**: en **Playlists**, pulsa **Nueva playlist**.
- **Añadir una canción**: menú **⋮** de la canción → «Añadir a una playlist…».
- **Añadir muchas**: mantén pulsada una canción, toca las demás y pulsa **Playlist** abajo. O dentro de una playlist, pulsa **Añadir canciones**.
- **Cambiar el orden**: dentro de la playlist, pulsa **Cambiar orden** y arrastra.
- **Quitar**: menú ⋮ → «Quitar de esta playlist». La canción sigue en tu biblioteca.
- **Ordenar tus playlists**: en la lista de **Playlists**, arrastra una por su asa y suéltala sobre otra para cambiarla de sitio. Si la sueltas sobre una carpeta, entra en ella.
- **Fijar arriba**: menú **…** de una playlist o carpeta → «Fijar arriba». Se queda la primera de la lista, debajo de «Canciones que te gustan».

Cada playlist admite hasta 1.000 canciones. «Canciones que te gustan» se llena sola con tus «Me gusta».

Para ordenarlas en carpetas, ponerles foto o juntar dos, mira [[playlist-folders|Carpetas, portadas y juntar playlists]].`,
      en: `- **Create**: in **Playlists**, tap **New playlist**.
- **Add one song**: song **⋮** menu → “Add to a playlist…”.
- **Add many**: press and hold a song, tap the others and tap **Playlist** at the bottom. Or inside a playlist, tap **Add songs**.
- **Reorder**: inside the playlist, tap **Reorder** and drag.
- **Remove**: ⋮ menu → “Remove from this playlist”. The song stays in your library.
- **Sort your playlists**: in the **Playlists** list, drag one by its handle and drop it on another to change its place. Drop it on a folder to put it inside.
- **Pin to the top**: **…** menu of a playlist or folder → “Pin to top”. It stays first in the list, below “Liked songs”.

Each playlist holds up to 1,000 songs. “Liked songs” fills itself with your likes.

To sort them into folders, give them a photo or merge two, see [[playlist-folders|Folders, covers and merging playlists]].`,
      eu: `- **Sortu**: **Zerrendak** atalean, sakatu **Zerrenda berria**.
- **Abesti bat gehitu**: abestiaren **⋮** menua → «Gehitu zerrenda batera…».
- **Asko gehitu**: eutsi sakatuta abesti bat, ukitu besteak eta sakatu behean **Zerrenda**. Edo zerrenda baten barruan, sakatu **Gehitu abestiak**.
- **Ordena aldatu**: zerrendaren barruan, sakatu **Ordena aldatu** eta arrastatu.
- **Kendu**: ⋮ menua → «Kendu zerrenda honetatik». Abestiak zure liburutegian jarraitzen du.
- **Zerrendak ordenatu**: **Zerrendak** atalean, arrastatu bat heldulekutik eta askatu beste baten gainean lekua aldatzeko. Karpeta baten gainean askatzen baduzu, barrura sartzen da.
- **Goian finkatu**: zerrenda edo karpeta baten **…** menua → «Finkatu goian». Zerrendako lehena izaten da, «Gogoko abestiak» azpian.

Zerrenda bakoitzak 1.000 abesti arte onartzen ditu. «Gogoko abestiak» bere kabuz betetzen da zure «Gogokoetara» gehitutakoekin.

Karpetetan antolatzeko, argazkia jartzeko edo bi batu nahi badituzu, ikusi [[playlist-folders|Karpetak, azalak eta zerrendak batzea]].`,
    },
  },
  {
    id: 'playlist-folders',
    section: 'listen',
    title: {
      es: 'Carpetas, portadas y juntar playlists',
      en: 'Folders, covers and merging playlists',
      eu: 'Karpetak, azalak eta zerrendak batzea',
    },
    body: {
      es: `**Crear una carpeta**: en **Playlists**, pulsa **Nueva carpeta**. Las carpetas son de un solo nivel.

**Mover una playlist a una carpeta**:
- Abre la playlist, pulsa **…** → «Mover a una carpeta» y elige una (o crea una nueva).
- O en la lista, arrastra el asa **⠿** de la playlist y suéltala sobre la carpeta. Para sacarla, suéltala en la zona «sacar de la carpeta».

**Ordenar las carpetas**: arrastra el asa **⠿** de una carpeta hacia arriba o abajo. Si llegas al borde de la pantalla, la lista se mueve sola. El orden se guarda donde está tu música. Al copiar a otro almacenamiento, las carpetas que no existían allí se añaden al final, sin mover las que ya había.

**Borrar una carpeta no borra las playlists**: vuelven a la lista principal y todas las canciones siguen donde estaban.

**Foto propia**: en **…** → «Elegir portada» y escoge una imagen de tu móvil. Para volver al mosaico automático, **…** → «Quitar portada».

**Juntar dos playlists**: en **…** → «Juntar con otra playlist» y elige la otra.
- La playlist desde la que empiezas es la que se queda. Con **Cambiar el orden** eliges cuál se queda.
- Las canciones de la otra se añaden al final, **sin repetir** las que ya estén.
- La casilla **Borrar la otra** viene marcada: la otra playlist desaparece, pero **sus canciones no se borran** de tu biblioteca. Desmárcala si quieres conservarla.
- Una playlist admite hasta **1.000 canciones**. Si al juntarlas no caben, la app te lo dice y no cambia nada: quita algunas canciones de una de ellas e inténtalo otra vez.

Si cambias de almacenamiento, las carpetas y las fotos viajan con la copia: mira [[storage-copy|copiar tu música a otro sitio]]. Más sobre playlists en [[playlists|Playlists]].`,
      en: `**Create a folder**: in **Playlists**, tap **New folder**. Folders have a single level.

**Move a playlist into a folder**:
- Open the playlist, tap **…** → “Move to a folder” and pick one (or create a new one).
- Or in the list, drag the playlist's **⠿** handle and drop it on the folder. To take it out, drop it on the “take out of the folder” area.

**Sort the folders**: drag a folder's **⠿** handle up or down. If you reach the edge of the screen, the list scrolls by itself. The order is saved wherever your music is. When you copy to another storage, folders that were not there are added at the end, without moving the ones already there.

**Deleting a folder does not delete the playlists**: they go back to the main list and every song stays where it was.

**Your own photo**: **…** → “Choose cover” and pick an image from your phone. To go back to the automatic mosaic, **…** → “Remove cover”.

**Merge two playlists**: **…** → “Merge with another playlist” and pick the other one.
- The playlist you start from is the one that stays. **Swap the order** lets you choose which one stays.
- Songs from the other one are added at the end, **without repeats**.
- The **Delete the other one** box is ticked: the other playlist disappears, but **its songs are not deleted** from your library. Untick it to keep it.
- A playlist holds up to **1,000 songs**. If they do not fit when merged, the app tells you and changes nothing: remove some songs from one of them and try again.

If you change storage, folders and photos travel with the copy: see [[storage-copy|copying your music to another place]]. More about playlists in [[playlists|Playlists]].`,
      eu: `**Karpeta bat sortu**: **Zerrendak** atalean, sakatu **Karpeta berria**. Karpetek maila bakarra dute.

**Zerrenda bat karpeta batera eraman**:
- Ireki zerrenda, sakatu **…** → «Eraman karpeta batera» eta aukeratu bat (edo sortu berri bat).
- Edo zerrendan, arrastatu zerrendaren **⠿** heldulekua eta jaregin karpetaren gainean. Ateratzeko, jaregin «atera karpetatik» eremuan.

**Karpetak ordenatu**: arrastatu karpeta baten **⠿** heldulekua gora edo behera. Pantailaren ertzera iristen bazara, zerrenda bere kabuz mugitzen da. Ordena zure musika dagoen lekuan gordetzen da. Beste biltegiratze batera kopiatzean, han ez zeuden karpetak amaieran gehitzen dira, lehendik zeudenak mugitu gabe.

**Karpeta bat ezabatzeak ez ditu zerrendak ezabatzen**: zerrenda nagusira itzultzen dira eta abesti guztiak dauden tokian jarraitzen dute.

**Zure argazkia**: **…** → «Aukeratu azala» eta hautatu irudi bat zure mugikorretik. Mosaiko automatikora itzultzeko, **…** → «Kendu azala».

**Bi zerrenda batu**: **…** → «Batu beste zerrenda batekin» eta aukeratu bestea.
- Hasten zaren zerrenda geratzen da. **Aldatu ordena** botoiarekin zein geratzen den aukeratzen duzu.
- Besteko abestiak amaieran gehitzen dira, **errepikatu gabe**.
- **Ezabatu bestea** laukia markatuta dator: beste zerrenda desagertzen da, baina **bere abestiak ez dira ezabatzen** zure liburutegitik. Desmarkatu gordetzeko.
- Zerrenda batek **1.000 abesti** onartzen ditu. Batzean ez badira sartzen, aplikazioak esango dizu eta ez du ezer aldatuko: kendu abesti batzuk haietako batetik eta saiatu berriro.

Biltegiratzea aldatzen baduzu, karpetak eta argazkiak kopiarekin doaz: ikusi [[storage-copy|zure musika beste leku batera kopiatu]]. Zerrendei buruz gehiago: [[playlists|Zerrendak]].`,
    },
  },
  {
    id: 'sleep-timer',
    section: 'listen',
    title: {
      es: 'Temporizador para dormir',
      en: 'Sleep timer',
      eu: 'Lo egiteko tenporizadorea',
    },
    body: {
      es: `Para quedarte dormido con música sin que suene toda la noche:

1. Abre el reproductor en grande.
2. Pulsa la **luna** de arriba.
3. Elige un tiempo (15 min, 1 h…), **Al acabar la canción** u **Otro tiempo**.

En los últimos 20 segundos la música baja poco a poco y se para. La luna se ve en ámbar mientras el temporizador está activo; púlsala otra vez y verás cuánto falta. **Quitar temporizador** lo apaga y **Cambiar el tiempo** pone otro.

«Al acabar la canción» no está disponible con la radio. Mira también [[queue|la cola]].`,
      en: `To fall asleep to music without it playing all night:

1. Open the player full screen.
2. Tap the **moon** at the top.
3. Pick a time (15 min, 1 h…), **When the song ends** or **Other time**.

In the last 20 seconds the music fades out and stops. The moon is amber while the timer is on; tap it again to see the time left. **Remove timer** turns it off and **Change the time** sets a different one.

“When the song ends” is not available with radio. See also [[queue|the queue]].`,
      eu: `Musikarekin lokartzeko, gau osoan jotzen egon gabe:

1. Ireki erreproduzitzailea handian.
2. Sakatu goiko **ilargia**.
3. Aukeratu denbora bat (15 min, 1 h…), **Abestia amaitzean** edo **Beste denbora bat**.

Azken 20 segundoetan musika apurka-apurka jaisten da eta gelditu egiten da. Ilargia anbar kolorekoa da tenporizadorea aktibo dagoen bitartean; sakatu berriro eta zenbat falta den ikusiko duzu. **Kendu tenporizadorea** botoiak itzali egiten du eta **Aldatu denbora** botoiak beste bat jartzen du.

«Abestia amaitzean» ez dago erabilgarri irratiarekin. Ikusi baita ere [[queue|ilara]].`,
    },
  },
  {
    id: 'podcasts',
    section: 'listen',
    title: { es: 'Podcasts', en: 'Podcasts', eu: 'Podcastak' },
    body: {
      es: `Las charlas, entrevistas o vídeos largos van aparte, en **Podcasts**, para que no se mezclen con tu música.

- Para mover algo allí: menú **⋮** → «Mover a Podcasts» (y al revés, «Mover a Música»). Para mover varios a la vez, mantén pulsado uno, toca los demás y pulsa **Mover a podcasts** abajo.
- Los episodios salen agrupados por **serie**, y las series de la A a la Z. Las descargas nuevas usan el nombre del canal de YouTube si el audio no trae álbum.
- Dentro de cada serie, los que llevan número en el título («Episodio 3») van del menor al mayor; después, los que no lo llevan, del descargado hace más tiempo al más reciente.
- **Cambiar de serie** un episodio: su menú **⋮** → «Cambiar de serie». Elige una serie que ya tengas o escribe un nombre nuevo.
- **Renombrar serie**: pulsa los **⋮** junto al nombre de la serie y escribe el nombre nuevo. Si ya tienes una serie con ese nombre, se juntan. Así puedes ordenar también los episodios antiguos.
- La app recuerda por dónde ibas en cada episodio.
- En el reproductor puedes cambiar la velocidad y saltar 15 segundos atrás o 30 adelante.`,
      en: `Talks, interviews or long videos go apart, in **Podcasts**, so they do not mix with your music.

- To move something there: **⋮** menu → “Move to Podcasts” (and back with “Move to Music”). To move several at once, press and hold one, tap the others and tap **Move to podcasts** at the bottom.
- Episodes are grouped by **show**, and shows go from A to Z. New downloads use the YouTube channel name if the audio has no album.
- Inside each show, episodes with a number in the title (“Episode 3”) go from lowest to highest; then the ones without a number, from the oldest download to the newest.
- **Change the show** of an episode: its **⋮** menu → “Change show”. Pick a show you already have or type a new name.
- **Rename show**: tap the **⋮** next to the show name and type the new name. If you already have a show with that name, they are joined. This is also how you tidy up older episodes.
- The app remembers where you were in each episode.
- In the player you can change the speed and jump 15 seconds back or 30 forward.`,
      eu: `Hitzaldiak, elkarrizketak edo bideo luzeak bereiz doaz, **Podcastak** atalean, zure musikarekin nahas ez daitezen.

- Zerbait hara eramateko: **⋮** menua → «Eraman Podcastetara» (eta alderantziz, «Eraman Musikara»). Hainbat batera eramateko, eutsi sakatuta bati, ukitu besteak eta sakatu behean **Eraman podcastetara**.
- Atalak **sailka** agertzen dira, eta sailak A-tik Z-ra. Deskarga berriek YouTubeko kanalaren izena erabiltzen dute audioak albumik ez badakar.
- Sail bakoitzaren barruan, izenburuan zenbakia dutenak («3. atala») txikienetik handienera doaz; gero zenbakirik gabekoak, aspaldien deskargatutakotik berrienera.
- Atal baten **saila aldatu**: bere **⋮** menua → «Aldatu saila». Aukeratu daukazun sail bat edo idatzi izen berri bat.
- **Sailaren izena aldatu**: sakatu sailaren izenaren ondoko **⋮** eta idatzi izen berria. Izen hori duen sail bat badaukazu, elkartu egiten dira. Horrela atal zaharrak ere txukun ditzakezu.
- Aplikazioak gogoratzen du atal bakoitzean non zinen.
- Erreproduzitzailean abiadura alda dezakezu eta 15 segundo atzera edo 30 aurrera salto egin.`,
    },
  },
  {
    id: 'radio',
    section: 'listen',
    title: {
      es: 'Radio: buscar, guardar y añadir emisoras',
      en: 'Radio: find, save and add stations',
      eu: 'Irratia: bilatu, gorde eta gehitu irratiak',
    },
    body: {
      es: `En **Radio** tienes decenas de miles de emisoras de todo el mundo.

**La portada**
- **Buscar**: toca **Busca entre miles de emisoras** para abrir el catálogo. Busca por nombre (por ejemplo «Gaztea» o «EITB») o filtra por país y género.
- **Tus favoritas**: las que tienen el **corazón**, arriba del todo. **Ver todas** abre todas las que tienes guardadas.
- **Recientes**: las que has oído hace poco. Solo se guardan en este aparato y puedes borrarlas.
- **Populares** y **Géneros**: para descubrir otras.
- Si una emisora no aparece, pulsa **+** y pega el enlace de su sonido.

**Editar una emisora que añadiste tú**: en **Ver todas**, pulsa el **lápiz** para cambiar el nombre o la foto. Para poner foto con tu propio Cloudflare, el servidor tiene que estar actualizado: mira [[cloudflare-old|las novedades del servidor]].

**Qué canción suena**: en la app de Android, muchas emisoras muestran la canción en el reproductor, la notificación, la pantalla de bloqueo y el coche. Puede tardar unos segundos en cambiar. A veces no sale porque la emisora no la manda o usa un formato que no se puede leer, porque tienes **Ahorro de datos** activado o porque usas la web. Para saberlo, la app pregunta a la emisora cada poco, y eso gasta unos pocos MB por hora.

**Si se corta**, la app lo vuelve a intentar sola. Si no lo consigue, te dice por qué. Mira [[radio-no-sound|si una emisora no suena]].

**En el coche**: con Android Auto, en **Radio** tienes tus favoritas. Mira [[android-auto|usar Aske Stream en el coche]].

La radio necesita internet.`,
      en: `**Radio** has tens of thousands of stations from all over the world.

**The first screen**
- **Search**: tap **Search thousands of stations** to open the catalogue. Search by name (for example “Gaztea” or “EITB”) or filter by country and genre.
- **Your favourites**: the ones with the **heart**, at the top. **See all** opens every station you have saved.
- **Recent**: the ones you heard lately. They are kept only on this device and you can clear them.
- **Popular** and **Genres**: to discover others.
- If a station is missing, tap **+** and paste the link to its audio.

**Editing a station you added**: in **See all**, tap the **pencil** to change the name or the photo. To add a photo with your own Cloudflare, the server has to be up to date: see [[cloudflare-old|what is new on the server]].

**What is playing**: in the Android app, many stations show the song in the player, the notification, the lock screen and the car. It may take a few seconds to change. Sometimes it does not show because the station does not send it or uses a format that cannot be read, because **Data saver** is on, or because you are on the web. To find out, the app asks the station every so often, which uses a few MB per hour.

**If it stops**, the app tries again by itself. If it cannot, it tells you why. See [[radio-no-sound|if a station does not play]].

**In the car**: with Android Auto, **Radio** has your favourites. See [[android-auto|using Aske Stream in the car]].

Radio needs internet.`,
      eu: `**Irratia** atalean mundu osoko hamarnaka mila irrati dituzu.

**Lehen pantaila**
- **Bilatu**: ukitu **Bilatu milaka irratiren artean** katalogoa irekitzeko. Bilatu izenez (adibidez «Gaztea» edo «EITB») edo iragazi herrialdearen eta generoaren arabera.
- **Zure gogokoak**: **bihotza** dutenak, goian. **Ikusi denak** botoiak gordeta dituzun guztiak irekitzen ditu.
- **Azkenak**: duela gutxi entzundakoak. Gailu honetan bakarrik gordetzen dira eta garbi ditzakezu.
- **Ezagunenak** eta **Generoak**: beste batzuk aurkitzeko.
- Irrati bat agertzen ez bada, sakatu **+** eta itsatsi bere soinuaren esteka.

**Zuk gehitutako irrati bat editatzea**: **Ikusi denak** atalean, sakatu **arkatza** izena edo argazkia aldatzeko. Zure Cloudflarerekin argazkia jartzeko, zerbitzariak eguneratuta egon behar du: ikusi [[cloudflare-old|zerbitzariaren berrikuntzak]].

**Zer abesti entzuten den**: Android aplikazioan, irrati askok abestia erakusten dute erreproduzigailuan, jakinarazpenean, blokeo-pantailan eta autoan. Segundo batzuk behar ditzake aldatzeko. Batzuetan ez da agertzen irratiak ez duelako bidaltzen edo irakurri ezin den formatua erabiltzen duelako, **Datu-aurrezpena** aktibatuta duzulako, edo weba erabiltzen ari zarelako. Jakiteko, aplikazioak irratiari galdetzen dio noizean behin, eta horrek MB gutxi batzuk gastatzen ditu orduko.

**Eteten bada**, aplikazioa berez saiatzen da berriro. Lortzen ez badu, zergatia esaten dizu. Ikusi [[radio-no-sound|irrati bat entzuten ez bada]].

**Autoan**: Android Autorekin, **Irratia** atalean zure gogokoak dituzu. Ikusi [[android-auto|Aske Stream autoan erabili]].

Irratiak Internet behar du.`,
    },
  },
  {
    id: 'data-saver',
    section: 'listen',
    title: { es: 'Ahorro de datos', en: 'Data saver', eu: 'Datu-aurrezpena' },
    body: {
      es: `Con **Ajustes → Música → Ahorro de datos** activado, cuando pulsas **Reproducir** en una lista suenan primero las canciones que ya están guardadas en el móvil y después las que necesitan internet. Así gastas menos datos móviles.

Si tocas una canción concreta, suena esa, esté donde esté.`,
      en: `With **Settings → Music → Data saver** on, when you tap **Play** on a list, songs already stored on the phone play first and the ones needing internet come after. You use less mobile data.

If you tap a specific song, that one plays wherever it is.`,
      eu: `**Ezarpenak → Musika → Datu-aurrezpena** aktibatuta, zerrenda batean **Erreproduzitu** sakatzean, mugikorrean gordeta dauden abestiak entzuten dira lehenik eta Internet behar dutenak gero. Horrela datu mugikor gutxiago gastatzen dituzu.

Abesti zehatz bat ukitzen baduzu, hori entzuten da, dagoen tokian dagoela.`,
    },
  },
  {
    id: 'lyrics',
    section: 'listen',
    title: {
      es: 'Letras de las canciones',
      en: 'Song lyrics',
      eu: 'Abestien letrak',
    },
    body: {
      es: `En el reproductor grande, debajo de los botones, sale la letra de la canción. La línea que suena va marcada y se mueve sola.

- Toca una línea para saltar a ese momento de la canción.
- Las letras vienen de LRCLIB, un servicio gratuito. Solo se envía el título, el artista, el álbum y la duración de la canción.
- Se guardan en el móvil para no pedirlas otra vez.
- No hay letras para podcasts ni para la radio.
- Para apagarlas: **Ajustes → Música → Mostrar letras**.

Si una canción no muestra la caja de letra, puede que LRCLIB no la tenga. Sin internet tampoco se puede buscar.`,
      en: `In the big player, below the buttons, you see the lyrics of the song. The line that is playing is highlighted and moves by itself.

- Tap a line to jump to that moment of the song.
- Lyrics come from LRCLIB, a free service. Only the song title, artist, album and length are sent.
- They are saved on the phone so they are not asked for again.
- There are no lyrics for podcasts or radio.
- To turn them off: **Settings → Music → Show lyrics**.

If a song shows no lyrics box, LRCLIB may not have them. Without internet they cannot be looked up either.`,
      eu: `Erreproduzigailu handian, botoien azpian, abestiaren letra ikusten da. Entzuten ari den lerroa nabarmenduta dago eta bere kabuz mugitzen da.

- Sakatu lerro bat abestiaren une horretara jauzi egiteko.
- Letrak LRCLIBetik datoz, doako zerbitzu batetik. Abestiaren izenburua, artista, albuma eta iraupena bakarrik bidaltzen dira.
- Mugikorrean gordetzen dira, berriro ez eskatzeko.
- Podcastentzat eta irratiarentzat ez dago letrarik.
- Itzaltzeko: **Ezarpenak → Musika → Erakutsi letrak**.

Letra agertzen ez bada, litekeena da LRCLIBek ez izatea. Internetik gabe ere ezin da bilatu.`,
    },
  },
  {
    id: 'volume-crossfade',
    section: 'listen',
    title: {
      es: 'Transición entre canciones',
      en: 'Transition between songs',
      eu: 'Abestien arteko trantsizioa',
    },
    body: {
      es: `En **Ajustes → Música**, **Transición entre canciones** hace que la siguiente empiece mientras se apaga la actual. Con 0 s, una canción detrás de otra como siempre.

Cosas que conviene saber:

- La app prepara la mezcla unos segundos antes. Si no le da tiempo a prepararla, la canción acaba normal y empieza la siguiente, sin mezcla.
- No se aplica a podcasts ni a la radio, ni con **Repetir canción** puesto.`,
      en: `In **Settings → Music**, **Transition between songs** makes the next song start while the current one fades out. At 0 s, one song after another as usual.

Good to know:

- The app gets the mix ready a few seconds before. If there is not enough time, the song ends as usual and the next one starts, with no mix.
- It does not apply to podcasts or radio, or while **Repeat song** is on.`,
      eu: `**Ezarpenak → Musika** atalean, **Abestien arteko trantsizioa** ezarpenarekin hurrengo abestia hasten da oraingoa itzaltzen ari den bitartean. 0 s-rekin, ohi bezala, bata bestearen atzetik.

Jakitea komeni da:

- Aplikazioak segundo batzuk lehenago prestatzen du nahasketa. Garaiz prestatzerik ez badu, abestia ohi bezala amaitzen da eta hurrengoa hasten da, nahasketarik gabe.
- Ez da podcastetan ez irratian aplikatzen, ezta **Errepikatu abestia** jarrita dagoenean ere.`,
    },
  },
  {
    id: 'similar-songs',
    section: 'listen',
    title: {
      es: `Canciones parecidas`,
      en: `Similar songs`,
      eu: `Antzeko abestiak`,
    },
    body: {
      es: `Toca la **chispa**, junto al corazón en el reproductor grande, y la app mezcla entre tus canciones otras que van bien con lo que escuchas. Un toque la enciende; otro la apaga y quita las sugeridas que aún no han sonado. Solo está en la app de Android; en la web no aparece.

- Por defecto trae **solo canciones nuevas** de YouTube, que aún no tienes. Si quieres que también mezcle canciones tuyas, actívalo en **Ajustes → Música** («Parecidas: incluir también tus canciones»).
- Se parte de la canción que suena y las 3 siguientes tuyas. Se intercala una sugerida cada 2 o 3 de tus canciones, hasta 10 pendientes a la vez.
- **No se acaban**: mientras la chispa está encendida y quedan pocas por sonar, la app añade otras nuevas sola, sin avisos.
- Con **Cambiar parecidas**, en la cola, cambia las sugeridas por otras.
- Con el **aleatorio** puesto, las sugeridas siguen en la cola y se recolocan al mezclar. Se quitan si apagas la chispa o pones otra lista.
- En la cola, las sugeridas llevan una chispa.
- Las sugeridas que van a sonar se descargan **antes que las demás descargas**. Si tocas una que aún no está, pasa la primera: la app deja para después lo que se esté bajando si va por menos del 70 %; si no puede, espera a que termine.
- Las de YouTube se descargan solas cuando se acerca su turno y se borran **15 minutos después de sonar** (las que están en un [[mixes|mix]] duran lo que el mix). Si te gusta una, guárdala con el **marcapáginas** (mira abajo).
- Si te toca una que aún se está preparando, verás **«Preparando esta canción…»** y la app espera unos segundos. Si no se puede preparar, te avisa y pasa a la siguiente.

**Guardar una sugerida.** Mientras suena una sugerida, en lugar del corazón ves un **marcapáginas** (**Guardar en mi música**). Al tocarlo se rellena, la canción empieza a guardarse y se abre una hoja para elegir playlist:

- Si estás escuchando una playlist, la primera opción es añadirla a esa. También puedes elegir otra o crear una nueva.
- **Solo en la biblioteca** (o cerrar la hoja) la guarda sin ponerla en ninguna playlist.
- Puedes elegir la playlist antes de que acabe la descarga: entra al final cuando termine. La app lo recuerda aunque la cierres, durante 30 días.
- **Sin internet**, la hoja te avisa de que se guardará cuando vuelva. No hace falta esperar.
- **Si no se puede guardar**, sale un aviso y el marcapáginas vuelve a estar sin rellenar. Tócalo otra vez y elige de nuevo la playlist.
- En el menú **⋮** de una sugerida también puedes guardarla, ponerla a continuación o en la cola, añadirla a una playlist y [[share-playlist|compartirla]].

**Aprender de lo que escuchas.** La primera vez que enciendes la chispa, la app te pregunta si puede aprender. Si dices que sí, apunta qué parte de cada canción escuchas, también si la dejas a medias, y cuáles guardas con el marcapáginas. Escucharla casi entera cuenta a favor y saltarla casi al empezar, en contra. Lo de esta semana pesa más que lo de antes, y un salto suelto casi no cuenta. Todo se queda en este móvil. Si dices que no, las parecidas funcionan igual, pero sin aprender.

En **Ajustes → Música** puedes encender o apagar **Aprender de lo que escucho** (al apagarlo se borra lo aprendido), o pulsar **Empezar de cero** para borrarlo y seguir aprendiendo. Con o sin permiso, el móvil recuerda las sugeridas que ya han sonado (hasta 500) para no repetirlas; esa lista no se usa para aprender.

¿Sale un aviso? Si dice que no hay internet, conéctate y prueba otra vez. Si dice que YouTube no responde, no se ha añadido nada: espera un rato y vuelve a pulsar.`,
      en: `Tap the **spark**, next to the heart in the big player, and the app mixes in songs that go well with what you are listening to. One tap turns it on; another turns it off and removes the suggested songs that have not played yet. It is only in the Android app; it does not show on the web.

- By default it brings **only new songs** from YouTube that you do not have yet. If you also want it to mix in your own songs, turn it on in **Settings → Music** (“Similar songs: also include your songs”).
- It starts from the song playing and your next 3. One suggested song is mixed in every 2 or 3 of your songs, up to 10 waiting at a time.
- **They do not run out**: while the spark is on and only a few are left to play, the app adds new ones by itself, with no warnings.
- **Change similar songs**, in the queue, swaps the suggested songs for others.
- With **shuffle** on, suggested songs stay in the queue and are moved around when it mixes. They are removed if you turn the spark off or play another list.
- In the queue, suggested songs have a spark.
- Suggested songs about to play download **before your other downloads**. If you tap one that is not ready yet, it goes first: the app leaves the current download for later if it is below 70%; if it cannot, it waits for it to finish.
- The ones from YouTube download by themselves when their turn gets close and are deleted **15 minutes after they play** (those in a [[mixes|mix]] last as long as the mix). If you like one, keep it with the **bookmark** (see below).
- If one is still getting ready when its turn comes, you will see **“Getting this song ready…”** and the app waits a few seconds. If it cannot be made ready, it tells you and moves on to the next one.

**Keeping a suggested song.** While a suggested song plays, you see a **bookmark** (**Save to my music**) instead of the heart. Tap it: it fills in, the song starts saving and a sheet opens to choose a playlist:

- If you are listening to a playlist, the first option is to add it to that one. You can also pick another or create a new one.
- **Only in the library** (or closing the sheet) saves it without putting it in any playlist.
- You can choose the playlist before the download ends: the song goes in at the end once it finishes. The app remembers it even if you close it, for 30 days.
- **Without internet**, the sheet tells you it will be saved when internet is back. No need to wait.
- **If it cannot be saved**, you get a message and the bookmark is empty again. Tap it again and choose the playlist again.
- The **⋮** menu of a suggested song also lets you save it, play it next, add it to the queue, add it to a playlist and [[share-playlist|share it]].

**Learning from what you listen to.** The first time you turn the spark on, the app asks whether it may learn. If you say yes, it notes how much of each song you listen to, also when you leave it halfway, and which ones you keep with the bookmark. Listening to almost all of it counts in favour and skipping it near the start counts against. This week counts more than earlier ones, and a single skip hardly counts. It all stays on this phone. If you say no, similar songs work just the same, but without learning.

In **Settings → Music** you can turn **Learn from what I listen to** on or off (turning it off deletes what was learnt), or tap **Start from scratch** to delete it and keep learning. With or without permission, the phone remembers the suggested songs that have already played (up to 500) so they are not repeated; that list is not used to learn.

Got a warning? If it says there is no internet, connect and try again. If it says YouTube is not responding, nothing was added: wait a while and tap again.`,
      eu: `Sakatu **txinparta**, erreproduzigailu handian bihotzaren ondoan, eta aplikazioak zure abestien artean entzuten ari zarenarekin ondo doazen beste batzuk sartzen ditu. Sakaldi batek piztu egiten du; beste batek itzali eta oraindik entzun ez diren iradokitakoak kentzen ditu. Androideko aplikazioan bakarrik dago; webean ez da agertzen.

- Berez, YouTubeko **abesti berriak bakarrik** ekartzen ditu, oraindik ez dituzunak. Zure abestiak ere sartzea nahi baduzu, aktibatu **Ezarpenak → Musika** atalean («Antzekoak: sartu zure abestiak ere»).
- Entzuten ari zaren abestitik eta zure hurrengo 3etatik abiatzen da. Zure 2 edo 3 abestiro iradokitako bat sartzen da, aldi berean 10 zain arte.
- **Ez dira amaitzen**: txinparta piztuta dagoela entzuteko gutxi geratzen direnean, aplikazioak beste berri batzuk gehitzen ditu berez, oharrik gabe.
- Ilarako **Aldatu antzekoak** botoiak iradokitakoak beste batzuekin ordezkatzen ditu.
- **Ausazkoa** aktibatuta dagoenean, iradokitakoak ilaran jarraitzen dute eta nahastean lekuz aldatzen dira. Txinparta itzaltzen baduzu edo beste zerrenda bat jartzen baduzu kentzen dira.
- Ilaran, iradokitakoek txinparta bat dute.
- Entzutera doazen iradokitakoak **beste deskargak baino lehen** deskargatzen dira. Oraindik prest ez dagoen bat ukitzen baduzu, lehena izatera pasatzen da: deskargatzen ari dena geroko uzten du aplikazioak, % 70 baino gutxiago badarama; ezin badu, hura amaitu arte itxaroten du.
- YouTubekoak beren txanda hurbiltzean bere kabuz deskargatzen dira eta **entzun eta 15 minutura** ezabatzen dira ([[mixes|nahasketa]] batean daudenek nahasketak adina irauten dute). Bat gustatzen bazaizu, gorde **orri-markarekin** (ikus behean).
- Txanda iristean oraindik prestatzen ari bada, **«Abesti hau prestatzen…»** ikusiko duzu eta aplikazioak segundo batzuk itxaroten ditu. Prestatu ezin bada, ohartarazi eta hurrengora pasatzen da.

**Iradokitako abesti bat gordetzea.** Iradokitako bat entzuten ari den bitartean, bihotzaren ordez **orri-marka** ikusiko duzu (**Gorde nire musikan**). Sakatzean bete egiten da, abestia gordetzen hasten da eta orri bat irekitzen da zerrenda aukeratzeko:

- Zerrenda bat entzuten ari bazara, lehen aukera hartara gehitzea da. Beste bat aukeratu edo berri bat sortu ere egin dezakezu.
- **Liburutegian bakarrik** aukerak (edo orria ixteak) abestia gordetzen du, inongo zerrendatan sartu gabe.
- Zerrenda deskarga amaitu aurretik aukera dezakezu: amaitzen denean sartzen da, bukaeran. Aplikazioak gogoratu egiten du itxi arren, 30 egunez.
- **Internetik gabe**, orriak abisatzen dizu Internet itzultzean gordeko dela. Ez duzu itxaron beharrik.
- **Ezin bada gorde**, abisu bat agertzen da eta orri-marka berriro hutsik geratzen da. Sakatu berriro eta aukeratu zerrenda berriro.
- Iradokitako abesti baten **⋮** menuan ere gorde dezakezu, hurrengo edo ilaran jarri, zerrenda batera gehitu eta [[share-playlist|partekatu]].

**Entzuten duzunetik ikastea.** Txinparta pizten duzun lehen aldian, aplikazioak ikas dezakeen galdetzen dizu. Baietz esaten baduzu, apuntatzen du abesti bakoitzaren zer zati entzuten duzun, erdizka uzten duzunean ere bai, eta zein gordetzen dituzun orri-markarekin. Ia osorik entzutea aldekoa da eta hasi berritan saltatzea kontrakoa. Aste honetakoak lehengoak baino gehiago balio du, eta salto bakar batek ia ez du kontatzen. Dena mugikor honetan geratzen da. Ezetz esaten baduzu, antzekoak berdin dabiltza, baina ikasi gabe.

**Ezarpenak → Musika** atalean **Entzuten dudanetik ikasi** piztu edo itzal dezakezu (itzaltzean ikasitakoa ezabatzen da), edo **Hutsetik hasi** sakatu, ikasitakoa ezabatu eta ikasten jarraitzeko. Baimenarekin edo gabe, mugikorrak entzun diren iradokitako abestiak gogoratzen ditu (500 arte), ez errepikatzeko; zerrenda hori ez da ikasteko erabiltzen.

Oharrik agertu da? Internet ez dagoela esaten badu, konektatu eta saiatu berriro. YouTube ez dela erantzuten esaten badu, ez da ezer gehitu: itxaron pixka bat eta sakatu berriro.`,
    },
  },
  {
    id: 'mixes',
    section: 'listen',
    title: {
      es: `Mix de hoy y Novedades de la semana`,
      en: `Today’s mix and New this week`,
      eu: `Gaurko nahasketa eta Asteko berriak`,
    },
    body: {
      es: `En **Playlists** tienes dos listas que la app prepara sola. Solo están en la app de Android; en la web no aparecen.

- **Mix de hoy**: mitad canciones tuyas y mitad nuevas, hasta 15 y 15. Si tienes pocas canciones, salen menos. Cambia cada día.
- **Novedades de la semana**: hasta 15 canciones que aún no tienes. Cambia cada lunes.

Hacen falta **al menos 5 canciones** en tu música. Si has dejado que la app [[similar-songs|aprenda de lo que escuchas]], los tiene en cuenta. Para buscar canciones nuevas, la app pregunta a YouTube por algunas de las tuyas.

**Primero se descargan, después aparecen**
- Un mix sale cuando ya está entero en el móvil. La app prepara el de mañana hoy, y las próximas Novedades desde el viernes.
- Mientras el nuevo no está listo, **se queda el anterior**.
- La primera vez no hay anterior: verás **«Descargando tu mix: 12 de 30»** o por qué espera (internet, wifi o sitio), y todavía no se puede abrir.
- Se preparan con la app abierta o mientras suena. Si no la abres en varios días, sale el que quedó listo.
- Si la música la guardas en tu Cloudflare o en Drive, también se guardan en el móvil las canciones tuyas del mix.
- Si una canción no se puede descargar, se quita del mix, que puede salir con menos.

**Wifi, datos y sitio**
- Se descargan **con wifi**. Para usar también los datos, ve a **Ajustes → Música → Descargar los mixes con datos móviles**.
- Si te quedas sin wifi con la app cerrada, la canción que se estaba descargando puede terminar con tus datos móviles.
- Las nuevas gastan unos 400 MB a la semana y ocupan unos 200 MB; si tu música está en la nube, algo más.
- Con menos de 500 MB libres en el móvil no se descarga nada y sigue el anterior.

**Guardar lo que te gusta**
- Las nuevas llevan una chispa y **se borran cuando cambia el mix**. Si lo estás escuchando en ese momento, se borran después de dejar la lista.
- Para quedarte una canción, ponla y toca el **marcapáginas** del reproductor: puedes elegir playlist, y funciona como en las [[similar-songs|canciones parecidas]] (también sin internet, si falla o si cierras la app).
- Para quedarte la lista entera, pulsa **Guardar como playlist**. Las canciones nuevas se descargan en ese momento, también si no hay wifi.

Para apagarlos, ve a **Ajustes → Música → Mixes diario y semanal**. Se quitan las dos listas y sus canciones descargadas; las que has guardado se quedan.`,
      en: `In **Playlists** there are two lists the app gets ready by itself. They are only in the Android app; they do not show on the web.

- **Today’s mix**: half your songs and half new ones, up to 15 and 15. With few songs, you get fewer. It changes every day.
- **New this week**: up to 15 songs you do not have yet. It changes every Monday.

You need **at least 5 songs** in your music. If you have let the app [[similar-songs|learn from what you listen to]], they take it into account. To find new songs, the app asks YouTube about some of yours.

**First they download, then they show**
- A mix appears once it is complete on the phone. The app gets tomorrow’s ready today, and the next New this week from Friday.
- While the new one is not ready, **the last one stays**.
- The first time there is no last one: you see **“Downloading your mix: 12 of 30”** or why it is waiting (internet, Wi-Fi or space), and you cannot open it yet.
- They are prepared while the app is open or playing. If you do not open it for several days, the one that was ready comes out.
- If you keep your music on your Cloudflare or in Drive, your own songs in the mix are saved on the phone too.
- If a song cannot be downloaded, it is removed from the mix, which may have fewer songs.

**Wi-Fi, data and space**
- They download **on Wi-Fi**. To use mobile data too, go to **Settings → Music → Download mixes on mobile data**.
- If you lose Wi-Fi with the app closed, the song that was downloading may finish on your mobile data.
- The new songs use about 400 MB a week and take about 200 MB; if your music is in the cloud, a bit more.
- With less than 500 MB free on the phone nothing downloads and the last one stays.

**Keeping what you like**
- New songs have a spark and are **deleted when the mix changes**. If you are listening to it at that moment, they are deleted after you leave the list.
- To keep a song, play it and tap the **bookmark** in the player: you can choose a playlist, and it works as in [[similar-songs|similar songs]] (also without internet, if it fails or if you close the app).
- To keep the whole list, tap **Save as playlist**. The new songs download right then, even without Wi-Fi.

To turn them off, go to **Settings → Music → Daily and weekly mixes**. Both lists and their downloaded songs are removed; the ones you have saved stay.`,
      eu: `**Zerrendak** atalean aplikazioak bere kabuz prestatzen dituen bi zerrenda dituzu. Androideko aplikazioan bakarrik daude; webean ez dira agertzen.

- **Gaurko nahasketa**: erdiak zure abestiak eta erdiak berriak, 15 eta 15 arte. Abesti gutxi badituzu, gutxiago ateratzen dira. Egunero aldatzen da.
- **Asteko berriak**: oraindik ez dituzun 15 abesti arte. Astelehenero aldatzen da.

Zure musikan **gutxienez 5 abesti** behar dira. Aplikazioari [[similar-songs|entzuten duzunetik ikasten]] utzi badiozu, kontuan hartzen du. Abesti berriak bilatzeko, aplikazioak zure abesti batzuei buruz galdetzen dio YouTuberi.

**Lehenik deskargatu, gero agertu**
- Nahasketa bat mugikorrean osorik dagoenean agertzen da. Aplikazioak biharkoa gaur prestatzen du, eta hurrengo Asteko berriak ostiraletik aurrera.
- Berria prest ez dagoen bitartean, **aurrekoa geratzen da**.
- Lehen aldian ez dago aurrekorik: **«Zure nahasketa deskargatzen: 12/30»** ikusiko duzu, edo zergatik ari den zain (Internet, wifia edo lekua), eta oraindik ezin da ireki.
- Aplikazioa irekita dagoela edo musika jotzen ari dela prestatzen dira. Egun batzuetan irekitzen ez baduzu, prest geratu zena ateratzen da.
- Zure musika Cloudflaren edo Driven gordetzen baduzu, nahasketako zure abestiak ere mugikorrean gordetzen dira.
- Abesti bat ezin bada deskargatu, nahasketatik kentzen da, eta gutxiagorekin atera daiteke.

**Wifia, datuak eta lekua**
- **Wifiarekin** deskargatzen dira. Datuak ere erabiltzeko, joan **Ezarpenak → Musika → Deskargatu nahasketak datu mugikorrekin** atalera.
- Aplikazioa itxita dagoela wifia galtzen baduzu, deskargatzen ari zen abestia zure datu mugikorrekin amai daiteke.
- Berriek 400 MB inguru gastatzen dituzte astean eta 200 MB inguru hartzen dute; zure musika hodeian badago, zerbait gehiago.
- Mugikorrean 500 MB baino gutxiago libre badaude, ez da ezer deskargatzen eta aurrekoak jarraitzen du.

**Gustuko duzuna gordetzea**
- Berriek txinparta bat dute eta **nahasketa aldatzean ezabatzen dira**. Une horretan entzuten ari bazara, zerrenda uzten duzunean ezabatzen dira.
- Abesti bat gordetzeko, jarri eta sakatu erreproduzigailuko **orri-marka**: zerrenda aukera dezakezu, eta [[similar-songs|antzeko abestietan]] bezala dabil (Internetik gabe, huts egiten badu edo aplikazioa ixten baduzu ere bai).
- Zerrenda osoa gordetzeko, sakatu **Gorde playlist gisa**. Abesti berriak une horretan deskargatzen dira, wifirik gabe ere.

Itzaltzeko, joan **Ezarpenak → Musika → Eguneko eta asteko nahasketak** atalera. Bi zerrendak eta deskargatutako abestiak kentzen dira; gorde dituzunak geratzen dira.`,
    },
  },
];
