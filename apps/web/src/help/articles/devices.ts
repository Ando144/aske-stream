import type { HelpArticle } from './types';

export const deviceArticles: HelpArticle[] = [
  {
    id: 'other-device',
    section: 'start',
    title: {
      es: 'Tu música en otro dispositivo',
      en: 'Your music on another device',
      eu: 'Zure musika beste gailu batean',
    },
    body: {
      es: `Para tener tu música en un móvil u ordenador nuevo, abre **Ajustes → Mi música y dispositivos** y pulsa **Música en otro dispositivo**. También sale en la primera pantalla. Hay dos caminos.

**Todo sincronizado**
Tu música y tus listas están en la nube y se ven en los dos dispositivos.
- Si tu música está en **Google Drive**, no hace falta nada más: en el otro dispositivo elige Google Drive e inicia sesión con **la misma cuenta de Google**. No necesitas Cloudflare. Mira [[drive-what|qué es Google Drive aquí]].
- Si tu música está en **Cloudflare**, en el otro dispositivo conéctalo con la dirección de tu Cloudflare (por QR o por enlace). Mira [[cloudflare-connect|cómo conectar Cloudflare]].
  - **En un navegador (ordenador):** pulsa **Conectar con mi móvil**. En el móvil abre esta misma pantalla, elige **Este dispositivo ya tiene mi música** y pulsa **Escanear un QR de un navegador**. La página se conecta sola.
- Si tu música está solo en **este dispositivo**, primero hay que pasarla a Cloudflare. La app te guía.

**Solo pasar mis listas**
Guardas un archivo con tus listas, tus me gusta y tus emisoras, y lo abres en el otro dispositivo. La música se vuelve a bajar de YouTube. Mira [[backup-file|cómo guardar la copia]] y [[backup-restore|cómo abrirla]].

**Cuál elegir**
Si ya usas Drive o Cloudflare, elige **Todo sincronizado**. Si solo quieres llevarte tus listas, elige **Solo pasar mis listas**.`,
      en: `To have your music on a new phone or computer, open **Settings → My music and devices** and tap **Music on another device**. It also shows on the first screen. There are two ways.

**Everything in sync**
Your music and lists are in the cloud and show up on both devices.
- If your music is in **Google Drive**, nothing else is needed: on the other device choose Google Drive and sign in with **the same Google account**. You don't need Cloudflare. See [[drive-what|what Google Drive means here]].
- If your music is in **Cloudflare**, connect it on the other device with your Cloudflare address (by QR or link). See [[cloudflare-connect|how to connect Cloudflare]].
  - **In a browser (computer):** tap **Connect with my phone**. On your phone open this same screen, choose **This device already has my music** and tap **Scan a QR from a browser**. The page connects by itself.
- If your music is only on **this device**, it first has to be moved to Cloudflare. The app guides you.

**Just move my lists**
You save a file with your lists, likes and stations, and open it on the other device. The music is downloaded again from YouTube. See [[backup-file|how to save the copy]] and [[backup-restore|how to open it]].

**Which one to pick**
If you already use Drive or Cloudflare, choose **Everything in sync**. If you only want to take your lists, choose **Just move my lists**.`,
      eu: `Zure musika telefono edo ordenagailu berri batean izateko, ireki **Ezarpenak → Nire musika eta gailuak** eta sakatu **Musika beste gailu batean**. Lehen pantailan ere agertzen da. Bi bide daude.

**Dena sinkronizatuta**
Zure musika eta zerrendak hodeian daude eta bi gailuetan ikusten dira.
- Zure musika **Google Drive**-n badago, ez da besterik behar: beste gailuan aukeratu Google Drive eta hasi saioa **Google kontu berarekin**. Ez duzu Cloudflare behar. Ikusi [[drive-what|zer den Google Drive hemen]].
- Zure musika **Cloudflare**-n badago, beste gailuan konektatu zure Cloudflare helbidearekin (QR bidez edo esteka bidez). Ikusi [[cloudflare-connect|Cloudflare nola konektatu]].
  - **Nabigatzaile batean (ordenagailua):** sakatu **Konektatu nire telefonoarekin**. Telefonoan ireki pantaila bera, aukeratu **Gailu honek badu nire musika** eta sakatu **Eskaneatu nabigatzaile bateko QR bat**. Orria bere kabuz konektatzen da.
- Zure musika **gailu honetan** soilik badago, lehenik Cloudflarera pasatu behar da. Aplikazioak gidatzen zaitu.

**Nire zerrendak bakarrik pasatu**
Zure zerrenden, gogokoen eta irratien fitxategi bat gordetzen duzu, eta beste gailuan irekitzen duzu. Musika YouTubetik berriro jaisten da. Ikusi [[backup-file|kopia nola gorde]] eta [[backup-restore|nola ireki]].

**Zein aukeratu**
Drive edo Cloudflare erabiltzen baduzu, aukeratu **Dena sinkronizatuta**. Zerrendak bakarrik eraman nahi badituzu, aukeratu **Nire zerrendak bakarrik pasatu**.`,
    },
  },
  {
    id: 'backup-file',
    section: 'start',
    title: {
      es: 'Guardar una copia de tus listas',
      en: 'Saving a copy of your lists',
      eu: 'Zure zerrenden kopia bat gorde',
    },
    body: {
      es: `La copia es un archivo pequeño con tus **listas, tus me gusta, tus emisoras y los enlaces** de tus canciones. **Nunca lleva el audio.**

**Cómo guardarla**
1. Abre **Ajustes → Mi música y dispositivos**.
2. Busca la copia de tus listas y pulsa **Guardar copia**.
3. En Android queda en la carpeta **Descargas**. En el ordenador, con el resto de descargas del navegador.

**Es privada**
El archivo no sale de tu dispositivo, salvo que tú lo mandes.

**Cómo mandártela al otro dispositivo**
- Por **WhatsApp**, enviándotela a ti mismo.
- Por **correo**, como archivo adjunto.
- Con un **cable** o con una memoria USB.

Cuando la tengas en el otro dispositivo, mira [[backup-restore|cómo abrir la copia]]. Para el panorama completo, mira [[other-device|tu música en otro dispositivo]].`,
      en: `The copy is a small file with your **lists, likes, stations and the links** of your songs. **It never contains the audio.**

**How to save it**
1. Open **Settings → My music and devices**.
2. Find the copy of your lists and tap **Save copy**.
3. On Android it ends up in the **Downloads** folder. On a computer, with your browser's other downloads.

**It is private**
The file does not leave your device unless you send it.

**How to get it to the other device**
- By **WhatsApp**, sending it to yourself.
- By **email**, as an attachment.
- With a **cable** or a USB stick.

Once you have it on the other device, see [[backup-restore|how to open the copy]]. For the big picture, see [[other-device|your music on another device]].`,
      eu: `Kopia fitxategi txiki bat da, zure **zerrendak, gogokoak, irratiak eta abesti-estekak** dituena. **Ez du inoiz audiorik.**

**Nola gorde**
1. Ireki **Ezarpenak → Nire musika eta gailuak**.
2. Bilatu zure zerrenden kopia eta sakatu **Kopia gorde**.
3. Android-en **Deskargak** karpetan geratzen da. Ordenagailuan, nabigatzailearen gainerako deskargekin.

**Pribatua da**
Fitxategia ez da zure gailutik ateratzen, zuk bidaltzen ez baduzu.

**Nola bidali beste gailura**
- **WhatsApp** bidez, zeure buruari bidalita.
- **Posta elektronikoz**, erantsita.
- **Kable** batekin edo USB memoria batekin.

Beste gailuan dagoenean, ikusi [[backup-restore|kopia nola ireki]]. Ikuspegi osoa nahi baduzu, ikusi [[other-device|zure musika beste gailu batean]].`,
    },
  },
  {
    id: 'backup-restore',
    section: 'start',
    title: {
      es: 'Abrir una copia de tus listas',
      en: 'Opening a copy of your lists',
      eu: 'Zure zerrenden kopia bat ireki',
    },
    body: {
      es: `En el dispositivo nuevo, abre **Ajustes → Mi música y dispositivos** y pulsa **Abrir copia**. Elige el archivo que guardaste (mira [[backup-file|cómo guardarlo]]). Antes de cambiar nada, la app te enseña un resumen.

**Restaurar junta y nunca borra**
Lo que ya tienes se queda tal cual. Las listas con el mismo nombre se juntan, y las que faltan se crean.

**Qué pasa con las canciones que faltan**
En el móvil, la app te pregunta cuándo bajarlas:
- **Bajar ahora**: empieza ya.
- **Más tarde**: se guardan para cuando tú quieras.
- **Solo con wifi**: empiezan solas cuando estés con wifi, para no gastar datos.

**Qué no se puede recuperar**
Las canciones que importaste desde archivos no se pueden bajar otra vez. Salen en una lista de **no se pueden recuperar**, con su nombre. Tendrás que volver a importarlas a mano.

**En el ordenador**
Se restaura lo que ya está en la biblioteca. Las canciones que faltan se bajan abriendo la copia en la app del móvil.

Si todo tu contenido está en Drive o Cloudflare, mira [[other-device|tu música en otro dispositivo]]: quizá no necesites la copia.`,
      en: `On the new device, open **Settings → My music and devices** and tap **Open copy**. Choose the file you saved (see [[backup-file|how to save it]]). Before anything changes, the app shows you a summary.

**Restoring merges and never deletes**
What you already have stays as it is. Lists with the same name are merged, and missing ones are created.

**What happens to missing songs**
On the phone, the app asks when to download them:
- **Download now**: starts right away.
- **Later**: they are kept for when you want.
- **Only on wifi**: they start by themselves when you are on wifi, so you don't use up data.

**What cannot be recovered**
Songs you imported from files cannot be downloaded again. They appear in a list of **cannot be recovered**, with their name. You will have to import them again by hand.

**On a computer**
What is already in the library is restored. Missing songs are downloaded by opening the copy in the phone app.

If all your content is in Drive or Cloudflare, see [[other-device|your music on another device]]: you may not need the copy.`,
      eu: `Gailu berrian, ireki **Ezarpenak → Nire musika eta gailuak** eta sakatu **Kopia ireki**. Aukeratu gorde zenuen fitxategia (ikusi [[backup-file|nola gorde]]). Ezer aldatu baino lehen, aplikazioak laburpen bat erakusten dizu.

**Berrezartzeak batzen du eta ez du inoiz ezabatzen**
Dagoeneko duzuna bere horretan geratzen da. Izen bera duten zerrendak batu egiten dira, eta falta direnak sortu.

**Zer gertatzen da falta diren abestiekin**
Telefonoan, aplikazioak galdetzen dizu noiz jaitsi:
- **Orain jaitsi**: berehala hasten da.
- **Geroago**: nahi duzunerako gordetzen dira.
- **Wifiarekin bakarrik**: wifia dagoenean hasten dira bakarrik, datuak ez gastatzeko.

**Zer ezin den berreskuratu**
Fitxategietatik inportatu dituzun abestiak ezin dira berriro jaitsi. **Ezin dira berreskuratu** zerrenda batean agertzen dira, izenarekin. Eskuz berriro inportatu beharko dituzu.

**Ordenagailuan**
Liburutegian dagoena berrezartzen da. Falta diren abestiak telefonoko aplikazioan kopia irekita jaisten dira.

Zure eduki guztia Drive edo Cloudflare-n badago, ikusi [[other-device|zure musika beste gailu batean]]: agian ez duzu kopiarik behar.`,
    },
  },
];
