import type { HelpArticle } from './types';

export const problemsArticles: HelpArticle[] = [
  {
    id: 'cant-connect',
    section: 'problems',
    title: {
      es: 'No consigo conectar con mi Cloudflare',
      en: 'I cannot connect to my Cloudflare',
      eu: 'Ezin naiz nire Cloudflarera konektatu',
    },
    body: {
      es: `La app te dice qué ha pasado:
- **«No hay conexión a internet»**: revisa el Wi-Fi o los datos.
- **«No se encuentra tu servidor en esa dirección»**: la dirección está mal escrita. Ábrela en el navegador del móvil: si ves Aske Stream, es buena. Debe empezar por https://.
- **«Esa clave no es válida»**: cópiala y pégala de nuevo, sin espacios al principio ni al final.
- **«Tu servidor responde, pero no deja entrar a la app»**: el servidor tiene una versión antigua; quien lo montó tiene que actualizarlo.

Mira también [[cloudflare-connect|dónde encontrar la dirección y la clave]].`,
      en: `The app tells you what happened:
- **“There is no internet connection”**: check Wi-Fi or mobile data.
- **“Your server could not be found at that address”**: the address is mistyped. Open it in the phone browser: if you see Aske Stream, it is right. It must start with https://.
- **“That key is not valid”**: copy and paste it again, with no spaces at the start or end.
- **“Your server answers but does not let the app in”**: the server runs an old version; whoever set it up needs to update it.

See also [[cloudflare-connect|where to find the address and the key]].`,
      eu: `Aplikazioak zer gertatu den esaten dizu:
- **«Ez dago Interneteko konexiorik»**: begiratu Wi-Fia edo datuak.
- **«Ez da zure zerbitzaria aurkitu helbide horretan»**: helbidea gaizki idatzita dago. Ireki mugikorreko nabigatzailean: Aske Stream ikusten baduzu, ona da. https:// hasi behar da.
- **«Gako hori ez da baliozkoa»**: kopiatu eta itsatsi berriro, hasieran edo amaieran zuriunerik gabe.
- **«Zure zerbitzariak erantzuten du, baina ez dio aplikazioari sartzen uzten»**: zerbitzariak bertsio zaharra du; prestatu zuenak eguneratu behar du.

Ikusi baita ere [[cloudflare-connect|non aurkitu helbidea eta gakoa]].`,
    },
  },
  {
    id: 'repair-songs',
    section: 'problems',
    title: {
      es: 'Canciones que no se pueden abrir',
      en: 'Songs that cannot be opened',
      eu: 'Ireki ezin diren abestiak',
    },
    body: {
      es: `Una vez por semana, con wifi, la app comprueba que tus canciones se pueden abrir.
- Si alguna falla, sale un aviso en **Descargar** con **Bajar otra vez**.
- Las de YouTube se bajan de nuevo y se quedan en sus listas y con su me gusta.
- Las de archivos que importaste hay que importarlas otra vez desde Biblioteca.
- Si usas Cloudflare, puede pedirte que actualices el servidor desde **Ajustes → Mi música y dispositivos → Tu servidor**.`,
      en: `Once a week, on wifi, the app checks that your songs can be opened.
- If any fails, a notice appears in **Download** with **Download again**.
- YouTube songs are downloaded again and stay in their playlists and keep their like.
- Songs from files you imported must be imported again from Library.
- If you use Cloudflare, it may ask you to update the server from **Settings → My music and devices → Your server**.`,
      eu: `Astean behin, wifiarekin, aplikazioak zure abestiak ireki daitezkeela egiaztatzen du.
- Batek huts egiten badu, **Deskargatu** atalean abisu bat agertzen da, **Deskargatu berriro** botoiarekin.
- YouTubeko abestiak berriro deskargatzen dira, eta euren zerretan eta gogokoetan jarraitzen dute.
- Inportatutako fitxategietatik zetozenak berriro inportatu behar dira Liburutegitik.
- Cloudflare erabiltzen baduzu, zerbitzaria **Ezarpenak → Nire musika eta gailuak → Zure zerbitzaria** ataletik eguneratzeko eska diezazuke.`,
    },
  },
  {
    id: 'youtube-changed',
    section: 'problems',
    title: {
      es: 'Las descargas de YouTube fallan',
      en: 'YouTube downloads fail',
      eu: 'YouTubeko deskargek huts egiten dute',
    },
    body: {
      es: `YouTube cambia cosas de vez en cuando y las descargas pueden fallar.
- La app actualiza sola el descargador y vuelve a intentarlo.
- Si aún no hay arreglo, tus canciones esperan en la cola.
- Se reintenta sola cada 12 horas, o cuando tú pulses **Probar ahora**.
- Antes de rendirse, la app prueba otras formas de bajar la canción sin que tengas que hacer nada. Solo te avisa si no funciona ninguna.
- No tienes que hacer nada más.`,
      en: `YouTube changes things from time to time and downloads can fail.
- The app updates the downloader by itself and tries again.
- If there is no fix yet, your songs wait in the queue.
- It retries by itself every 12 hours, or when you tap **Try now**.
- Before giving up, the app tries other ways to download the song without you doing anything. It only warns you if none of them works.
- You do not have to do anything else.`,
      eu: `YouTubek noizean behin gauzak aldatzen ditu eta deskargek huts egin dezakete.
- Aplikazioak berez eguneratzen du deskargatzailea eta berriro saiatzen da.
- Oraindik konponbiderik ez badago, zure abestiak ilaran itxaroten dute.
- Berez saiatzen da 12 orduro, edo **Probatu orain** sakatzen duzunean.
- Amore eman aurretik, aplikazioak abestia deskargatzeko beste modu batzuk probatzen ditu, ezer egin gabe. Bat ere ez badabil bakarrik abisatzen dizu.
- Ez duzu besterik egin beharrik.`,
    },
  },
  {
    id: 'radio-no-sound',
    section: 'problems',
    title: {
      es: 'Una emisora no suena',
      en: 'A station does not play',
      eu: 'Irrati batek ez du jotzen',
    },
    body: {
      es: `- La radio necesita internet.
- Si se corta, la app la **vuelve a intentar sola** durante unos minutos y pone **«Reconectando…»**. Sin internet, espera hasta 10 minutos a que vuelva. Si pulsas pausa, deja de intentarlo.
- Si no lo consigue, sale un aviso con el motivo y el botón **Reintentar**.
- Algunas emisoras dejan de emitir o cambian de dirección: prueba otra con el mismo nombre en la lista.
- Las emisoras con conexión antigua (http://) **no suenan en el navegador**, pero sí en la app de Android.
- Si la añadiste tú con un enlace, comprueba que es el enlace del sonido y no el de la página web de la emisora.`,
      en: `- Radio needs internet.
- If it stops, the app **tries again by itself** for a few minutes and shows **“Reconnecting…”**. With no internet, it waits up to 10 minutes for it to come back. If you tap pause, it stops trying.
- If it cannot, a message says why, with a **Try again** button.
- Some stations stop broadcasting or change address: try another one with the same name in the list.
- Stations with an old kind of connection (http://) **do not play in the browser**, but they do in the Android app.
- If you added it yourself with a link, check it is the audio link and not the station’s web page.`,
      eu: `- Irratiak Internet behar du.
- Eteten bada, aplikazioa **berez saiatzen da berriro** minutu batzuez eta **«Berriro konektatzen…»** jartzen du. Internetik gabe, 10 minutu arte itxaroten du itzultzeko. Pausa sakatzen baduzu, saiatzeari uzten dio.
- Lortzen ez badu, abisu bat agertzen da zergatiarekin eta **Saiatu berriro** botoiarekin.
- Irrati batzuek emititzeari uzten diote edo helbidez aldatzen dira: probatu zerrendako izen bereko beste bat.
- Konexio zaharra duten irratiak (http://) **ez dira nabigatzailean entzuten**, baina Android aplikazioan bai.
- Zuk gehitu bazenuen esteka batekin, egiaztatu soinuaren esteka dela eta ez irratiaren webgunearena.`,
    },
  },
  {
    id: 'music-stops',
    section: 'problems',
    title: {
      es: 'La música se para al abrir otra app',
      en: 'Music stops when you open another app',
      eu: 'Musika gelditu egiten da beste aplikazio bat irekitzean',
    },
    body: {
      es: `Si otra app se pone a sonar (un vídeo, una llamada), Android para tu música. En la app de Android, **suele seguir sola** un par de segundos después de que la otra deje de sonar.

**No sigue sola** si:
- la pausaste tú;
- se quitaron los auriculares;
- el corte duró más de 30 minutos;
- la app no llegó a notar que otra estaba sonando.

No siempre acierta: entre un vídeo y otro puede volver un momento, y si la otra app mantiene el sonido abierto aunque no se oiga, tardará o no seguirá. En esos casos pulsa **play**.

**¿El play de la notificación no responde?** Abre Aske Stream y pulsa play dentro. Para que no vuelva a pasar, deja que la app use la batería sin restricciones: mira [[background|si la música se para con la pantalla apagada]].`,
      en: `If another app starts playing sound (a video, a call), Android stops your music. In the Android app, it **usually carries on by itself** a couple of seconds after the other one goes quiet.

It **does not carry on by itself** if:
- you paused it;
- your headphones were unplugged;
- the interruption lasted more than 30 minutes;
- the app did not notice that another one was playing.

It does not always get it right: between two videos it may come back for a moment, and if the other app keeps its sound open even in silence, it will take longer or not carry on. In those cases tap **play**.

**Does the play button in the notification not respond?** Open Aske Stream and tap play inside. To stop it happening again, let the app use the battery without restrictions: see [[background|if music stops with the screen off]].`,
      eu: `Beste aplikazio bat soinua ateratzen hasten bada (bideo bat, dei bat), Androidek zure musika gelditzen du. Android aplikazioan, **normalean berez jarraitzen du** bestea isildu eta segundo pare batera.

**Ez du berez jarraitzen**:
- zuk pausatu bazenuen;
- aurikularrak kendu baziren;
- etenaldiak 30 minutu baino gehiago iraun bazuen;
- aplikazioa ez bazen konturatu beste bat jotzen ari zela.

Ez du beti asmatzen: bi bideoren artean une batez itzul daiteke, eta beste aplikazioak soinua irekita mantentzen badu entzun ez arren, gehiago beharko du edo ez du jarraituko. Orduan sakatu **play**.

**Jakinarazpeneko play botoiak ez du erantzuten?** Ireki Aske Stream eta sakatu play barruan. Berriro gerta ez dadin, utzi aplikazioari bateria murrizketarik gabe erabiltzen: ikusi [[background|musika pantaila itzalita gelditzen bada]].`,
    },
  },
  {
    id: 'app-not-installed',
    section: 'problems',
    title: {
      es: '«Aplicación no instalada»',
      en: '“App not installed”',
      eu: '«Aplikazioa ez da instalatu»',
    },
    body: {
      es: `Android muestra este mensaje cuando no puede instalar el archivo. Lo más común:
- **Descargaste el archivo «armv7»**, que es para móviles antiguos de 32 bits. Descarga el que no lo lleva.
- **La app la instalaste desde otro sitio** (por ejemplo, una versión hecha por otra persona). Desinstálala e instala la oficial. Ojo: se borra la música guardada en el móvil.
- **No queda espacio** en el móvil.`,
      en: `Android shows this when it cannot install the file. Most often:
- **You downloaded the “armv7” file**, which is for old 32-bit phones. Download the one without it.
- **You installed the app from somewhere else** (for example, a version built by someone else). Uninstall it and install the official one. Careful: music stored on the phone is deleted.
- **There is no space left** on the phone.`,
      eu: `Androidek mezu hau erakusten du fitxategia ezin duenean instalatu. Ohikoenak:
- **«armv7» fitxategia deskargatu duzu**, 32 biteko mugikor zaharrentzat dena. Deskargatu hori ez daramana.
- **Aplikazioa beste nonbaitetik instalatu zenuen** (adibidez, beste norbaitek egindako bertsio bat). Desinstalatu eta instalatu ofiziala. Kontuz: mugikorrean gordetako musika ezabatzen da.
- **Ez dago lekurik** mugikorrean.`,
    },
  },
  {
    id: 'lost-device',
    section: 'problems',
    title: {
      es: 'Si pierdes el móvil o te lo roban',
      en: 'If you lose your phone or it is stolen',
      eu: 'Telefonoa galdu edo lapurtzen badizute',
    },
    body: {
      es: `Qué hacer depende de dónde guardas tu música.

**Cloudflare**
1. Desde otro dispositivo conectado, ve a **Ajustes → Mi música y dispositivos → Dispositivos conectados** y en el móvil perdido toca **Cerrar sesión**. No hace falta cambiar la clave y los demás siguen conectados. Mira [[cloudflare-sessions|Dispositivos conectados]].
2. Si ahí pone que hay que actualizar el servidor, [[cloudflare-update|actualízalo]] primero. El móvil perdido aparecerá en la lista cuando se use; si no quieres esperar, toca **Cerrar todas las demás**.
3. Cambia la clave solo si no tienes otro dispositivo conectado, si no puedes actualizar el servidor o si alguien puede tener la clave. Cambiarla desconecta **todos** los dispositivos, y después hay que volver a conectar los tuyos con la clave nueva ([[cloudflare-connect|cómo conectar Cloudflare]]).
   - Si montaste tú el Cloudflare, en el ordenador y dentro de la carpeta del proyecto: escribe \`npm run gen-key\` para crear una clave nueva. Luego, en la carpeta \`apps/api\`, escribe \`npx wrangler secret put ACCESS_KEY\` y pega la clave. Por último, cambia **ASKE_ACCESS_KEY** en el archivo **.env**. Tienes los pasos completos en la [guía](https://github.com/Ando144/aske-stream/blob/main/docs/deployment.md).
   - Si no lo montaste tú, pide a quien lo montó que lo haga.

**Google Drive**
- Entra en tu cuenta de Google desde otro dispositivo y cierra la sesión del móvil perdido en «Seguridad → Tus dispositivos» ([cuenta de Google](https://myaccount.google.com/device-activity)).
- Si te preocupa, cambia también la contraseña.

**Este dispositivo**
- Tu música estaba solo en ese móvil. Nadie más puede entrar en tu Aske Stream desde otro sitio.
- Para no perder tus listas la próxima vez, [[backup-file|haz una copia de seguridad]].`,
      en: `What to do depends on where you keep your music.

**Cloudflare**
1. On another connected device, go to **Settings → My music and devices → Connected devices** and tap **Sign out** on the lost phone. You do not need to change the key and the others stay connected. See [[cloudflare-sessions|Connected devices]].
2. If it says the server needs an update, [[cloudflare-update|update it]] first. The lost phone will appear in the list when it is used; if you do not want to wait, tap **Sign out all the others**.
3. Change the key only if you have no other connected device, if you cannot update the server or if someone may have the key. Changing it disconnects **all** devices, and then you connect yours again with the new key ([[cloudflare-connect|how to connect Cloudflare]]).
   - If you set up the Cloudflare yourself, on the computer and inside the project folder: type \`npm run gen-key\` to create a new key. Then, in the \`apps/api\` folder, type \`npx wrangler secret put ACCESS_KEY\` and paste the key. Finally, change **ASKE_ACCESS_KEY** in the **.env** file. The full steps are in the [guide](https://github.com/Ando144/aske-stream/blob/main/docs/deployment.md).
   - If you did not set it up, ask whoever did to do it.

**Google Drive**
- Sign in to your Google account from another device and sign out the lost phone in “Security → Your devices” ([Google account](https://myaccount.google.com/device-activity)).
- If you are worried, change your password too.

**This device**
- Your music was only on that phone. Nobody else can get into your Aske Stream from elsewhere.
- So you do not lose your playlists next time, [[backup-file|make a backup copy]].`,
      eu: `Zer egin, zure musika non gordetzen duzunaren araberakoa da.

**Cloudflare**
1. Konektatutako beste gailu batetik, joan **Ezarpenak → Nire musika eta gailuak → Konektatutako gailuak** atalera eta sakatu **Itxi saioa** galdutako mugikorrean. Ez da gakoa aldatu behar eta besteak konektatuta geratzen dira. Ikusi [[cloudflare-sessions|Konektatutako gailuak]].
2. Han zerbitzaria eguneratu behar dela jartzen badu, [[cloudflare-update|eguneratu]] lehenik. Galdutako mugikorra erabiltzen dutenean agertuko da zerrendan; itxaron nahi ez baduzu, sakatu **Itxi beste saio guztiak**.
3. Aldatu gakoa soilik beste gailu konektaturik ez baduzu, zerbitzaria eguneratu ezin baduzu edo norbaitek gakoa izan badezake. Gakoa aldatzean gailu **guztiak** deskonektatzen dira, eta gero zureak gako berriarekin konektatu behar dituzu berriro ([[cloudflare-connect|Cloudflare nola konektatu]]).
   - Cloudflare zuk prestatu bazenuen, ordenagailuan eta proiektuaren karpetaren barruan: idatzi \`npm run gen-key\` gako berri bat sortzeko. Gero, \`apps/api\` karpetan, idatzi \`npx wrangler secret put ACCESS_KEY\` eta itsatsi gakoa. Azkenik, aldatu **ASKE_ACCESS_KEY** **.env** fitxategian. Urrats guztiak [gidan](https://github.com/Ando144/aske-stream/blob/main/docs/deployment.md) daude.
   - Zuk prestatu ez bazenuen, eskatu prestatu zuenari hori egiteko.

**Google Drive**
- Sartu zure Google kontuan beste gailu batetik eta itxi galdutako mugikorraren saioa «Segurtasuna → Zure gailuak» atalean ([Google kontua](https://myaccount.google.com/device-activity)).
- Kezkatuta bazaude, aldatu pasahitza ere.

**Gailu hau**
- Zure musika mugikor horretan bakarrik zegoen. Beste inork ezin du zure Aske Streamen sartu beste nonbaitetik.
- Hurrengoan zure zerrendak ez galtzeko, [[backup-file|egin segurtasun-kopia bat]].`,
    },
  },
];
