import type { HelpArticle } from './types';

export const privacyArticles: HelpArticle[] = [
  {
    id: 'privacy',
    section: 'privacy',
    title: {
      es: '¿Quién puede ver mi música?',
      en: 'Who can see my music?',
      eu: 'Nork ikus dezake nire musika?',
    },
    body: {
      es: `Solo tú.
- **En este dispositivo**: la música no sale del móvil.
- **En tu Google Drive**: está en tu propia cuenta de Google, en una carpeta privada que no se comparte con nadie. La app solo puede ver los archivos que ella misma ha creado. Mira [[drive-privacy|qué puede ver la app]].
- **En tu Cloudflare**: está en tu propia cuenta, en un almacén privado. Solo entran los móviles u ordenadores que tienen tu clave. Nada es público.

Aske Stream no tiene anuncios, no vende datos y no envía tu música a nadie. La app solo habla con tu Google Drive o tu Cloudflare, con YouTube (para buscar y descargar), con el catálogo de radios, con la emisora que escuchas y con GitHub (para buscar actualizaciones). GitHub ve tu dirección de internet (IP); no se le envía nada de ti.

**Radio:** para saber qué canción suena, la app de Android abre cada poco una segunda conexión corta con la emisora, que ve tu IP como al escucharla. Con **Ahorro de datos** no lo hace. Las emisoras recientes solo se guardan en tu aparato.

**Imágenes del Recap:** el póster y las historias solo salen de tu aparato si las compartes.

**Miniaturas de YouTube:** las imágenes de canciones que no están en tu biblioteca (en una Jam, una lista compartida, «Enviar», la búsqueda o al compartir desde YouTube) las pide tu aparato directamente a YouTube/Google, así que ellos ven tu dirección de internet (IP) y qué vídeo se muestra, como al ver una miniatura en su web. Al compartir una canción con la app, el título también se pide a YouTube. Las portadas de tu biblioteca y los dibujos ámbar no salen de tu aparato.

**Letras:** si las tienes activadas, al abrir una canción en el reproductor grande la app pide la letra a LRCLIB (lrclib.net) y le envía el título, el artista, el álbum y la duración, además de tu dirección de internet (IP). No envía nada de tu cuenta ni de tu biblioteca. Puedes apagarlo en Ajustes → Música → Mostrar letras. Mira [[lyrics|Letras de las canciones]].

**Recomendaciones (Android):** solo si dices que sí, la app apunta en este móvil qué parte de cada canción escuchas y cuáles guardas, para acertar más. Es un permiso aparte del de las estadísticas y lo aprendido no se envía a nadie. Sí se pregunta a YouTube por algunas de tus canciones para buscar parecidas y preparar los mixes. Con o sin permiso, el móvil recuerda hasta 500 sugeridas que ya han sonado, solo para no repetirlas. Mira [[similar-songs|Canciones parecidas]].

**Grupos de amigos:** si entras en un grupo, el Hub guarda tu apodo y, si alguien la pone, la foto del grupo (la ven el grupo y quien tenga un código de invitación que siga valiendo). Si además activas «Compartir mis escuchas con mis grupos», guarda tus minutos y tus tops de cada mes durante 12 meses, y solo los ve la gente de tus grupos. Nunca guarda música, email, canciones saltadas, radio ni podcasts. Puedes apagarlo o usar **Borrar todos mis datos de grupos** cuando quieras. Mira [[friend-groups|Grupos de amigos]].

**Estadísticas:** solo si dices que sí, la app envía al servidor de Aske Stream datos de uso anónimos. Lo básico: versión, Android o web, minutos, lo que más escuchas y cuántas veces ha fallado algo. Lo ampliado: funciones que usas, horas de escucha, tamaño de tu biblioteca, dónde guardas, idioma, grupos, tipo de móvil u ordenador y por qué ha fallado algo. A quien ya había aceptado se le pregunta una vez, y si dice que no se envía solo lo básico. Nunca tu nombre, tu correo ni dónde estás. Puedes apagarlo y borrar lo enviado en Ajustes → Recap y privacidad. Mira [[listening-stats|Estadísticas]].

Si crees que alguien tiene tu clave, quien montó el servidor puede cambiarla: todos los dispositivos tendrán que conectarse otra vez.`,
      en: `Only you.
- **On this device**: the music never leaves the phone.
- **In your Google Drive**: it is in your own Google account, in a private folder shared with nobody. The app can only see the files it created itself. See [[drive-privacy|what the app can see]].
- **In your Cloudflare**: it is in your own account, in private storage. Only phones or computers with your key get in. Nothing is public.

Aske Stream has no ads, sells no data and sends your music to nobody. The app only talks to your Google Drive or your Cloudflare, to YouTube (to search and download), to the radio catalogue, to the station you listen to and to GitHub (to check for updates). GitHub sees your internet address (IP); nothing about you is sent to it.

**Radio:** to know what is playing, the Android app opens a second short connection to the station every so often, which sees your IP as when you listen. With **Data saver** on it does not. Recent stations are kept only on your device.

**Recap pictures:** the poster and the stories only leave your device if you share them.

**YouTube thumbnails:** pictures of songs that are not in your library (in a Jam, a shared list, “Send”, search or when sharing from YouTube) are requested by your device straight from YouTube/Google, so they see your internet address (IP) and which video is shown, as when you see a thumbnail on their website. When you share a song with the app, its title is also requested from YouTube. Your library covers and the amber drawings never leave your device.

**Lyrics:** if they are on, when you open a song in the big player the app asks LRCLIB (lrclib.net) for the lyrics and sends the title, artist, album and length, plus your internet address (IP). Nothing from your account or library is sent. You can turn it off in Settings → Music → Show lyrics. See [[lyrics|Song lyrics]].

**Recommendations (Android):** only if you say yes, the app notes on this phone how much of each song you listen to and which ones you keep, to do better. It is a separate permission from statistics and what is learnt is sent to nobody. The app does ask YouTube about some of your songs to find similar ones and to prepare the mixes. With or without permission, the phone remembers up to 500 suggested songs that have already played, only so they are not repeated. See [[similar-songs|Similar songs]].

**Friend groups:** if you join a group, the Hub keeps your nickname and, if someone adds one, the group photo (seen by the group and anyone with an invitation code that still works). If you also turn on “Share my listening with my groups”, it keeps your minutes and monthly tops for 12 months, and only the people in your groups see them. It never stores music, email, skipped songs, radio or podcasts. You can turn it off or use **Delete all my group data** whenever you want. See [[friend-groups|Friend groups]].

**Statistics:** only if you say yes, the app sends anonymous usage figures to the Aske Stream server. The basics: version, Android or web, minutes, your top songs and artists and how many times something failed. The extra: features you use, listening times, the size of your library, where you keep it, language, groups, type of phone or computer and why something failed. People who had already accepted are asked once, and if they say no only the basics are sent. Never your name, your email or where you are. You can turn it off and delete what was sent in Settings → Recap and privacy. See [[listening-stats|Statistics]].

If you think someone has your key, whoever set up the server can change it: every device will have to connect again.`,
      eu: `Zuk bakarrik.
- **Gailu honetan**: musika ez da mugikorretik ateratzen.
- **Zure Google Drive-n**: zure Google kontu propioan dago, inorekin partekatzen ez den karpeta pribatu batean. Aplikazioak berak sortutako fitxategiak bakarrik ikus ditzake. Ikusi [[drive-privacy|zer ikus dezakeen aplikazioak]].
- **Zure Cloudflaren**: zure kontu propioan dago, biltegi pribatu batean. Zure gakoa duten mugikor edo ordenagailuak bakarrik sartzen dira. Ezer ez da publikoa.

Aske Streamek ez du iragarkirik, ez du daturik saltzen eta ez dio inori zure musika bidaltzen. Aplikazioak zure Google Drive edo Cloudflarerekin, YouTuberekin (bilatu eta deskargatzeko), irrati-katalogoarekin, entzuten duzun irratiarekin eta GitHubekin (eguneraketak bilatzeko) bakarrik hitz egiten du. GitHubek zure Interneteko helbidea (IP) ikusten du; ez zaio zuri buruzko ezer bidaltzen.

**Irratia:** zer abesti entzuten den jakiteko, Android aplikazioak bigarren konexio labur bat irekitzen du noizean behin irratiarekin, eta irratiak zure IPa ikusten du entzutean bezala. **Datu-aurrezpena** aktibatuta, ez du egiten. Azken irratiak zure gailuan bakarrik gordetzen dira.

**Recap-eko irudiak:** posterra eta istorioak zuk partekatzen dituzunean bakarrik ateratzen dira zure gailutik.

**YouTubeko miniaturak:** zure liburutegian ez dauden abestien irudiak (Jam batean, partekatutako zerrenda batean, «Bidali» atalean, bilaketan edo YouTubetik partekatzean) zure gailuak zuzenean eskatzen dizkio YouTube/Googleri; beraz, haiek zure Interneteko helbidea (IP) eta zein bideo erakusten den ikusten dute, haien webgunean miniatura bat ikustean bezala. Abesti bat aplikazioarekin partekatzean, izenburua ere YouTuberi eskatzen zaio. Zure liburutegiko azalak eta anbar koloreko marrazkiak ez dira zure gailutik ateratzen.

**Letrak:** aktibatuta badaude, erreproduzigailu handian abesti bat irekitzean aplikazioak LRCLIBi (lrclib.net) letra eskatzen dio eta izenburua, artista, albuma eta iraupena bidaltzen ditu, baita zure Interneteko helbidea (IP) ere. Ez da ezer bidaltzen zure kontutik edo liburutegitik. Ezarpenak → Musika → Erakutsi letrak atalean itzali dezakezu. Ikusi [[lyrics|Abestien letrak]].

**Gomendioak (Android):** baietz esaten baduzu bakarrik, aplikazioak mugikor honetan apuntatzen du abesti bakoitzaren zer zati entzuten duzun eta zein gordetzen dituzun, hobeto asmatzeko. Estatistiken baimenetik bereizitako baimena da, eta ikasitakoa ez zaio inori bidaltzen. Hala ere, antzekoak bilatzeko eta nahasketak prestatzeko, aplikazioak zure abesti batzuei buruz galdetzen dio YouTuberi. Baimenarekin edo gabe, mugikorrak entzun diren 500 iradokitako abesti arte gogoratzen ditu, ez errepikatzeko bakarrik. Ikusi [[similar-songs|Antzeko abestiak]].

**Lagunen taldeak:** talde batean sartzen bazara, Hub-ak zure ezizena gordetzen du eta, norbaitek jartzen badu, taldearen argazkia (taldeak eta oraindik balio duen gonbidapen-kode bat duenak ikusten dute). Gainera «Partekatu nire entzunaldiak nire taldeekin» aktibatzen baduzu, hilabete bakoitzeko minutuak eta goiko zerrendak gordetzen ditu 12 hilabetez, eta zure taldeetako lagunek bakarrik ikusten dituzte. Ez ditu inoiz gordetzen musika, posta elektronikoa, saltatutako abestiak, irratia edo podcastak. Itzali dezakezu edo **Ezabatu nire taldeen datu guztiak** erabil dezakezu nahi duzunean. Ikusi [[friend-groups|Lagunen taldeak]].

**Estatistikak:** baietz esaten baduzu bakarrik, aplikazioak erabilera-datu anonimoak bidaltzen ditu Aske Stream-en zerbitzarira. Oinarrizkoa: bertsioa, Android edo weba, minutuak, gehien entzuten duzuna eta zenbat aldiz egin duen zerbaitek huts. Gehigarria: erabiltzen dituzun funtzioak, entzuteko orduak, liburutegiaren tamaina, non gordetzen duzun, hizkuntza, taldeak, mugikor edo ordenagailu mota eta zergatik egin duen zerbaitek huts. Lehendik onartua zuenari behin galdetzen zaio, eta ezetz esaten badu oinarrizkoa bakarrik bidaltzen da. Inoiz ez zure izena, zure posta elektronikoa edo non zauden. Itzali eta bidalitakoa ezaba dezakezu Ezarpenak → Recap eta pribatutasuna atalean. Ikusi [[listening-stats|Estatistikak]].

Norbaitek zure gakoa duela uste baduzu, zerbitzaria prestatu zuenak alda dezake: gailu guztiek berriro konektatu beharko dute.`,
    },
  },
  {
    id: 'legal',
    section: 'privacy',
    title: {
      es: '¿Puedo descargar cualquier cosa de YouTube?',
      en: 'Can I download anything from YouTube?',
      eu: 'YouTubeko edozer deskarga dezaket?',
    },
    body: {
      es: `Aske Stream está pensada para **uso personal**. Las condiciones de YouTube no permiten descargar vídeos salvo donde YouTube ofrece un botón para ello, y las leyes sobre copias privadas cambian de un país a otro.

Recomendaciones:
- Descarga música para escucharla tú, no para compartirla ni venderla.
- Si te gusta un artista, apóyale: conciertos, discos, Bandcamp…
- No subas a internet canciones descargadas.

Esto no es asesoramiento legal: si tienes dudas, consulta las leyes de tu país.`,
      en: `Aske Stream is meant for **personal use**. YouTube’s terms do not allow downloading videos except where YouTube offers a button for it, and laws on private copies differ from country to country.

Recommendations:
- Download music for yourself to listen to, not to share or sell.
- If you like an artist, support them: concerts, records, Bandcamp…
- Do not upload downloaded songs to the internet.

This is not legal advice: if in doubt, check the laws of your country.`,
      eu: `Aske Stream **erabilera pertsonalerako** pentsatuta dago. YouTuberen baldintzek ez dute bideoak deskargatzen uzten, YouTubek horretarako botoia eskaintzen duen kasuetan izan ezik, eta kopia pribatuei buruzko legeak herrialde batetik bestera aldatzen dira.

Gomendioak:
- Deskargatu musika zuk entzuteko, ez partekatzeko edo saltzeko.
- Artista bat gustuko baduzu, lagundu: kontzertuak, diskoak, Bandcamp…
- Ez igo Internetera deskargatutako abestirik.

Hau ez da aholkularitza juridikoa: zalantzarik baduzu, kontsultatu zure herrialdeko legeak.`,
    },
  },
];
