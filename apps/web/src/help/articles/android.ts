import type { HelpArticle } from './types';

export const androidArticles: HelpArticle[] = [
  {
    id: 'install-android',
    section: 'android',
    title: {
      es: 'Instalar la app en Android',
      en: 'Installing the app on Android',
      eu: 'Aplikazioa Androiden instalatu',
    },
    body: {
      es: `La app no está en Play Store: se instala con un archivo (APK). Necesita Android 8 o posterior.

1. En el móvil, abre la [página de versiones](https://github.com/Ando144/aske-stream/releases) y descarga **aske-stream-X.apk** (el que no pone «armv7»; ese es solo para móviles muy antiguos).
2. Abre el archivo descargado.
3. Android te pedirá permitir instalar apps desde el navegador o la app de archivos. Acepta (solo esa vez).
4. Si **Play Protect** avisa de que la app es desconocida, pulsa **Más detalles → Instalar de todas formas**. Avisa porque no viene de Play Store.

Después las actualizaciones se hacen desde la propia app.`,
      en: `The app is not on the Play Store: you install it with a file (APK). It needs Android 8 or later.

1. On the phone, open the [releases page](https://github.com/Ando144/aske-stream/releases) and download **aske-stream-X.apk** (the one without “armv7”; that one is only for very old phones).
2. Open the downloaded file.
3. Android asks to allow installing apps from the browser or the files app. Accept (only that time).
4. If **Play Protect** warns that the app is unknown, tap **More details → Install anyway**. It warns because it does not come from the Play Store.

From then on, updates happen from inside the app.`,
      eu: `Aplikazioa ez dago Play Storen: fitxategi batekin (APK) instalatzen da. Android 8 edo berriagoa behar du.

1. Mugikorrean, ireki [bertsioen orria](https://github.com/Ando144/aske-stream/releases) eta deskargatu **aske-stream-X.apk** («armv7» jartzen ez duena; hori mugikor oso zaharrentzat bakarrik da).
2. Ireki deskargatutako fitxategia.
3. Androidek nabigatzailetik edo fitxategien aplikaziotik aplikazioak instalatzeko baimena eskatuko dizu. Onartu (behin bakarrik).
4. **Play Protect**ek aplikazioa ezezaguna dela abisatzen badu, sakatu **Xehetasun gehiago → Instalatu hala ere**. Play Storetik ez datorrelako abisatzen du.

Hortik aurrera eguneraketak aplikaziotik bertatik egiten dira.`,
    },
  },
  {
    id: 'update-app',
    section: 'android',
    title: { es: 'Actualizar la app', en: 'Updating the app', eu: 'Aplikazioa eguneratu' },
    body: {
      es: `La app mira si hay una versión nueva al abrirla. Cuando la hay, sale una tarjeta en la pantalla de inicio y en **Ajustes**. Con **Más tarde**, la de inicio se esconde 3 días.

Además, puede **avisarte con una notificación** aunque la app esté cerrada: lo mira una vez al día. Hace falta dar el permiso de notificaciones y tener encendido **Avisarme de versiones nuevas** en **Ajustes → Aplicación**. La hora la decide Android y por la noche llega sin sonido. Si tu móvil restringe mucho la batería, puede no llegar: mira [[background|cómo evitarlo]].

También puedes ir a **Ajustes → Aplicación → Buscar actualizaciones**.

1. Pulsa **Actualizar ahora**: se descarga la versión nueva.
2. La primera vez, Android pide un permiso: pulsa **Dar permiso**, activa **Permitir de esta fuente** y vuelve con el botón Atrás.
3. Android pregunta si quieres actualizar: pulsa **Actualizar**.

Tu música, tus playlists y tus ajustes se mantienen.

La versión 0.22 y las siguientes necesitan **Android 8 o posterior**. Si tu móvil tiene Android 7, la app te lo dirá y podrás seguir usando la que tienes.`,
      en: `The app looks for a new version when you open it. When there is one, a card shows on the home screen and in **Settings**. With **Later**, the home one hides for 3 days.

It can also **send you a notification** even with the app closed: it looks once a day. You need to allow notifications and keep **Tell me about new versions** on in **Settings → App**. Android chooses the time and at night it arrives without sound. If your phone restricts the battery a lot, it may not arrive: see [[background|how to avoid it]].

You can also go to **Settings → App → Check for updates**.

1. Tap **Update now**: the new version downloads.
2. The first time, Android asks for a permission: tap **Give permission**, turn on **Allow from this source** and come back with the Back button.
3. Android asks whether to update: tap **Update**.

Your music, playlists and settings are kept.

Version 0.22 and later need **Android 8 or later**. If your phone has Android 7, the app will tell you and you can keep using the one you have.`,
      eu: `Aplikazioa irekitzean begiratzen du bertsio berririk dagoen. Dagoenean, txartel bat agertzen da hasierako pantailan eta **Ezarpenetan**. **Geroago** sakatuta, hasierakoa 3 egunez ezkutatzen da.

Gainera, **jakinarazpen bat bidal diezazuke** aplikazioa itxita egonda ere: egunean behin begiratzen du. Jakinarazpenen baimena eman behar duzu eta **Abisatu bertsio berriez** piztuta izan **Ezarpenak → Aplikazioa** atalean. Ordua Androidek erabakitzen du eta gauez soinurik gabe iristen da. Zure mugikorrak bateria asko mugatzen badu, baliteke ez iristea: ikusi [[background|nola saihestu]]. **Ezarpenak → Aplikazioa → Bilatu eguneraketak** atalera ere joan zaitezke.

1. Sakatu **Eguneratu orain**: bertsio berria deskargatzen da.
2. Lehen aldian, Androidek baimen bat eskatzen du: sakatu **Eman baimena**, aktibatu **Baimendu iturburu honetatik** eta itzuli Atzera botoiarekin.
3. Androidek eguneratu nahi duzun galdetzen du: sakatu **Eguneratu**.

Zure musika, zerrendak eta ezarpenak mantentzen dira.

0.22 bertsioak eta hurrengoek **Android 8 edo berriagoa** behar dute. Zure mugikorrak Android 7 badu, aplikazioak esango dizu eta daukazuna erabiltzen jarraitu ahal izango duzu.`,
    },
  },
  {
    id: 'permissions',
    section: 'android',
    title: {
      es: 'Qué permisos pide la app y para qué',
      en: 'Which permissions the app asks for, and why',
      eu: 'Zein baimen eskatzen dituen aplikazioak eta zertarako',
    },
    body: {
      es: `- **Notificaciones**: para ver cómo van las descargas y para avisarte de una versión nueva o de que tu Recap está listo. Los controles de la música salen igualmente.
- **Instalar apps de esta fuente**: solo para instalar las actualizaciones de la propia app. Android pregunta siempre antes de instalar.
- **Funcionar en segundo plano sin restricciones de batería** (opcional): para que las descargas sigan con la pantalla apagada en móviles que ahorran batería de forma agresiva.

La app **no** pide acceso a tus contactos, ubicación, micrófono, cámara ni a tus fotos.`,
      en: `- **Notifications**: to see how downloads are going and to tell you about a new version or that your Recap is ready. Music controls appear anyway.
- **Install apps from this source**: only to install the app’s own updates. Android always asks before installing.
- **Run in the background without battery restrictions** (optional): so downloads go on with the screen off on phones that save battery aggressively.

The app does **not** ask for your contacts, location, microphone, camera or photos.`,
      eu: `- **Jakinarazpenak**: deskargak nola doazen ikusteko eta bertsio berri bat dagoela edo zure Recap-a prest dagoela abisatzeko. Musikaren kontrolak hala ere agertzen dira.
- **Iturburu honetako aplikazioak instalatu**: aplikazioaren beraren eguneraketak instalatzeko bakarrik. Androidek beti galdetzen du instalatu aurretik.
- **Atzeko planoan bateria-murrizketarik gabe funtzionatu** (aukerakoa): bateria modu oldarkorrean aurrezten duten mugikorretan pantaila itzalita deskargek jarrai dezaten.

Aplikazioak **ez** du eskatzen zure kontaktuak, kokapena, mikrofonoa, kamera edo argazkiak ikusteko baimenik.`,
    },
  },
  {
    id: 'background',
    section: 'android',
    title: {
      es: 'La música o las descargas se paran con la pantalla apagada',
      en: 'Music or downloads stop with the screen off',
      eu: 'Musika edo deskargak gelditzen dira pantaila itzalita',
    },
    body: {
      es: `Algunos móviles (sobre todo Xiaomi, Huawei, Samsung y OnePlus) cierran las apps en segundo plano para ahorrar batería.

1. En **Descargar**, si aparece el aviso de batería, pulsa **Permitir** y acepta.
2. Si sigue pasando, en los Ajustes del móvil busca **Batería → Aske Stream** y elige **Sin restricciones**.
3. En Xiaomi, además, activa **Inicio automático** para Aske Stream.

En la web [dontkillmyapp.com](https://dontkillmyapp.com) explican los pasos exactos para cada marca.`,
      en: `Some phones (especially Xiaomi, Huawei, Samsung and OnePlus) close apps in the background to save battery.

1. In **Download**, if the battery notice appears, tap **Allow** and accept.
2. If it keeps happening, in the phone’s Settings look for **Battery → Aske Stream** and choose **Unrestricted**.
3. On Xiaomi, also turn on **Autostart** for Aske Stream.

The website [dontkillmyapp.com](https://dontkillmyapp.com) explains the exact steps for each brand.`,
      eu: `Mugikor batzuek (batez ere Xiaomi, Huawei, Samsung eta OnePlus) atzeko planoko aplikazioak ixten dituzte bateria aurrezteko.

1. **Deskargatu** atalean, bateriaren abisua agertzen bada, sakatu **Baimendu** eta onartu.
2. Gertatzen jarraitzen badu, mugikorraren Ezarpenetan bilatu **Bateria → Aske Stream** eta aukeratu **Murrizketarik gabe**.
3. Xiaomin, gainera, aktibatu **Abiarazte automatikoa** Aske Streamentzat.

[dontkillmyapp.com](https://dontkillmyapp.com) webgunean marka bakoitzeko urrats zehatzak azaltzen dituzte.`,
    },
  },
  {
    id: 'iphone',
    section: 'android',
    title: { es: '¿Y en iPhone?', en: 'What about iPhone?', eu: 'Eta iPhonean?' },
    body: {
      es: `No hay app de iPhone: Apple solo deja instalar apps desde su tienda. En iPhone puedes usar la **versión web** con tu Cloudflare: ábrela en Safari y pulsa **Compartir → Añadir a pantalla de inicio**.

En iPhone no se puede descargar de YouTube, pero sí escuchar tu biblioteca, tus playlists y la radio. La música puede pararse al bloquear la pantalla: es una limitación de Safari.`,
      en: `There is no iPhone app: Apple only allows apps from its store. On iPhone you can use the **web version** with your Cloudflare: open it in Safari and tap **Share → Add to Home Screen**.

On iPhone you cannot download from YouTube, but you can listen to your library, playlists and radio. Music may stop when you lock the screen: that is a Safari limitation.`,
      eu: `Ez dago iPhone aplikaziorik: Applek bere dendako aplikazioak bakarrik uzten ditu instalatzen. iPhonean **web bertsioa** erabil dezakezu zure Cloudflarerekin: ireki Safarin eta sakatu **Partekatu → Gehitu hasierako pantailan**.

iPhonean ezin da YouTubetik deskargatu, baina zure liburutegia, zerrendak eta irratia entzun ditzakezu. Pantaila blokeatzean musika gelditu daiteke: Safariren muga bat da.`,
    },
  },
  {
    id: 'android-auto',
    section: 'android',
    title: {
      es: 'Usar Aske Stream en el coche',
      en: 'Using Aske Stream in the car',
      eu: 'Aske Stream autoan erabili',
    },
    body: {
      es: `Aske Stream funciona con Android Auto. Solo en la app de Android.

1. Abre Aske Stream en el móvil antes de conectarlo al coche.
2. Android Auto esconde las apps que no vienen de Google Play. Para verla: en el móvil abre los ajustes de Android Auto, toca muchas veces **Versión** hasta activar el modo desarrollador, pulsa el menú ⋮ → **Ajustes para desarrolladores** y activa **Fuentes desconocidas**.
3. En el coche, abre el menú de apps y elige **Aske Stream**.

**Qué puedes hacer:** ver **Ahora suena**, pausar, pasar a la siguiente, **Seguir escuchando**, **Me gusta**, **Radio** con tus emisoras favoritas (anterior y siguiente pasan de una a otra) y tus 5 primeras playlists fijadas (fíjalas con **Fijar arriba**).

**Qué no:** buscar, podcasts ni control por voz.

Si sale «Abre Aske Stream en el móvil», ábrela y vuelve a mirar. Si el móvil cierra la app sola, mira [[background|cómo evitarlo]].`,
      en: `Aske Stream works with Android Auto. Only in the Android app.

1. Open Aske Stream on the phone before connecting it to the car.
2. Android Auto hides apps that do not come from Google Play. To see it: on the phone open the Android Auto settings, tap **Version** many times until developer mode turns on, tap the ⋮ menu → **Developer settings** and turn on **Unknown sources**.
3. In the car, open the app menu and choose **Aske Stream**.

**What you can do:** see **Now playing**, pause, skip to the next song, **Keep listening**, **Liked**, **Radio** with your favourite stations (previous and next move between them) and your first 5 pinned playlists (pin them with **Pin to top**).

**What you cannot:** search, podcasts or voice control.

If it says “Open Aske Stream on your phone”, open it and look again. If the phone closes the app by itself, see [[background|how to avoid it]].`,
      eu: `Aske Streamek Android Autorekin funtzionatzen du. Android aplikazioan bakarrik.

1. Ireki Aske Stream mugikorrean autoarekin konektatu aurretik.
2. Android Autok Google Playtik ez datozen aplikazioak ezkutatzen ditu. Ikusteko: mugikorrean ireki Android Autoren ezarpenak, sakatu askotan **Bertsioa** garatzaile modua aktibatu arte, sakatu ⋮ menua → **Garatzaileen ezarpenak** eta aktibatu **Iturburu ezezagunak**.
3. Autoan, ireki aplikazioen menua eta aukeratu **Aske Stream**.

**Zer egin dezakezun:** **Orain entzuten** ikusi, pausatu, hurrengora pasatu, **Entzuten jarraitu**, **Gogokoak**, **Irratia** zure irrati gogokoekin (aurrekoa eta hurrengoa botoiek batetik bestera pasatzen dute) eta finkatutako lehen 5 zerrendak (finkatzeko erabili **Finkatu goian**).

**Zer ez:** bilatu, podcastak edo ahots bidezko kontrola.

«Ireki Aske Stream mugikorrean» ateratzen bada, ireki eta begiratu berriro. Mugikorrak aplikazioa bere kabuz ixten badu, ikusi [[background|nola saihestu]].`,
    },
  },
  {
    id: 'android-widget',
    section: 'android',
    title: {
      es: 'Poner Aske Stream en la pantalla de inicio (widget)',
      en: 'Putting Aske Stream on your home screen (widget)',
      eu: 'Aske Stream hasierako pantailan jarri (widgeta)',
    },
    body: {
      es: `Un widget es un cuadro de tu pantalla de inicio que muestra la canción que suena y te deja controlarla sin entrar en la app. Solo en la app de Android.

1. Mantén pulsado un hueco libre de la pantalla de inicio.
2. Toca **Widgets** y busca **Aske Stream**.
3. Elige uno y arrástralo a la pantalla.

**Hay tres:**
- **Aske Stream:** el reproductor y, al estirarlo, los accesos.
- **Reproductor:** la portada, el título y los botones de anterior, play o pausa y siguiente.
- **Accesos:** **Biblioteca**, **Buscar** y **Aleatorio** (empieza toda tu música al azar).

**Para agrandarlo:** mantenlo pulsado, suéltalo y arrastra los puntos de los bordes hacia abajo. Pasa de una fila (4x1) a dos (4x2).

**Si la app estaba cerrada:** al tocar play se abre un momento y sigue la última canción; luego vuelve sola al inicio. Si el ahorro de batería lo impide, el widget dice **Toca para seguir escuchando**: tócalo y se abrirá la app. Para evitarlo, mira [[background|cómo evitar que el móvil cierre la app]].`,
      en: `A widget is a box on your home screen that shows the song that is playing and lets you control it without opening the app. Only in the Android app.

1. Press and hold an empty spot on the home screen.
2. Tap **Widgets** and look for **Aske Stream**.
3. Pick one and drag it onto the screen.

**There are three:**
- **Aske Stream:** the player and, when stretched, the shortcuts.
- **Player:** the cover, the title and the previous, play or pause and next buttons.
- **Shortcuts:** **Library**, **Search** and **Shuffle** (plays all your music at random).

**To make it bigger:** press and hold it, let go and drag the dots on its edges downwards. It goes from one row (4x1) to two (4x2).

**If the app was closed:** when you tap play it opens for a moment and carries on with the last song; then it goes back to the home screen by itself. If battery saving prevents it, the widget says **Tap to keep listening**: tap it and the app will open. To avoid it, see [[background|how to stop the phone closing the app]].`,
      eu: `Widgeta hasierako pantailako koadro bat da: entzuten ari zaren abestia erakusten du eta aplikazioan sartu gabe kontrolatzen uzten dizu. Android aplikazioan bakarrik.

1. Eduki sakatuta hasierako pantailako toki huts bat.
2. Sakatu **Widgetak** eta bilatu **Aske Stream**.
3. Aukeratu bat eta arrastatu pantailara.

**Hiru daude:**
- **Aske Stream:** erreproduzitzailea eta, luzatzean, lasterbideak.
- **Erreproduzitzailea:** azala, izenburua eta aurrekoa, play edo pausa eta hurrengoa botoiak.
- **Lasterbideak:** **Liburutegia**, **Bilatu** eta **Ausazkoa** (zure musika guztia ausaz jartzen du).

**Handitzeko:** eduki sakatuta, askatu eta arrastatu ertzetako puntuak behera. Errenkada batetik (4x1) bietara (4x2) pasatzen da.

**Aplikazioa itxita bazegoen:** play sakatzean une batez irekitzen da eta azken abestiarekin jarraitzen du; gero bere kabuz hasierara itzultzen da. Bateria aurrezteak galarazten badu, widgetak **Ukitu entzuten jarraitzeko** dio: sakatu eta aplikazioa irekiko da. Saihesteko, ikusi [[background|nola saihestu mugikorrak aplikazioa ixtea]].`,
    },
  },
];
