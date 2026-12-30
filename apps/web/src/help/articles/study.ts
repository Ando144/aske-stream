import type { HelpArticle } from './types';

export const studyArticles: HelpArticle[] = [
  {
    id: 'study-mode',
    section: 'listen',
    title: {
      es: 'Modo estudio: música y concentración',
      en: 'Study mode: music and focus',
      eu: 'Ikasketa modua: musika eta kontzentrazioa',
    },
    body: {
      es: `El **modo estudio** es una sesión de unos minutos para concentrarte: la app se queda delante, o solo puedes abrir las apps que tú elijas. Solo funciona en la app de Android.

**Cómo empezar**: abre **Estudio**, arrastra el aro para elegir los minutos (o toca el número para escribirlos), elige la música y, si quieres, un sonido de fondo. Pulsa **Empezar**. Si no has elegido apps, Android te preguntará «¿Fijar esta app?»: pulsa «Fijar» o «Aceptar». Mientras esté fijada no podrás abrir otras apps ni ver las notificaciones, pero sí coger llamadas.

**La música**: si ya hay algo puesto, sale elegido **Seguir con lo que suena**, que no cambia ni la canción ni lo que viene después. Si eliges otra música (toda la tuya, tranquila o una playlist), la canción puesta no se corta: la nueva empieza cuando acaben esa canción y las de tu [[queue|cola]]. Lo mismo si la cambias durante la sesión.

- Si la canción estaba en pausa, al empezar sigue por donde iba.
- Si suena la radio y eliges otra música, la radio se cambia en el momento.
- Con **Repetir canción** puesto, la música que elijas no llega a sonar: quítalo si quieres oírla.
- Si no hay nada puesto, empieza directamente la música elegida.

**Apps permitidas**: si necesitas alguna app para estudiar, tócala en **Apps permitidas** antes de empezar. Con apps elegidas no se fija la pantalla: si abres una que no está en tu lista, vuelves a Aske. La lista no se puede cambiar durante la sesión. Si una app permitida abre otra (por ejemplo, la cámara o el navegador), añade también esa.

**Los dos permisos**: Android los pide solo si eliges apps. **Acceso a datos de uso** sirve para saber qué app está abierta. **Mostrar sobre otras apps** sirve para poder volver a Aske (en Android 8 y 9 no hace falta). Tu lista se queda en este móvil, y no guardamos ni enviamos qué apps abres.

**Si Android no te deja darlos** (puede pasar en Android 15 o posterior):
1. Intenta activar el permiso una vez. Si sale «Ajuste restringido», ciérralo.
2. Abre la ficha de Aske Stream con el botón **Abrir la ficha de Aske**.
3. Toca los tres puntos de arriba y **Permitir ajustes restringidos**.
4. Vuelve a Aske y dale el permiso otra vez.

**Qué se permite siempre**: Aske, la pantalla de inicio, el teclado, el teléfono, el reloj y el despertador, los avisos de permisos y el selector de archivos y fotos. Los **Ajustes** no. Durante una llamada, también de WhatsApp, no se vigila nada.

**Qué puedes hacer durante la sesión**: pausar y pasar de canción. En el botón **Sonido**, arriba a la derecha, están el volumen, el cambio de música y el sonido de fondo. Si eliges apps, las abres tocando su icono.

**Salir antes de tiempo**: mantén pulsado el botón de salir durante 30 segundos. Si lo sueltas antes, hay que empezar de nuevo.

**Qué pasa al acabar**: la música baja un momento, suena una campanilla tres veces y se suelta el bloqueo. **La música sigue** y el sonido de fondo se apaga. Si la tenías en pausa, se queda en pausa.

**Si cierras la app**: quitar Aske de las apps recientes, forzar su cierre o reiniciar el móvil apaga la vigilancia de apps, así que nunca te quedas atrapado. La sesión sigue contando: al volver a abrir Aske, continúa o se da por terminada si ya pasó el tiempo.

**Si aparece un aviso durante la sesión**: pulsa **Arreglar** para fijar la pantalla. Si Android no te lo pregunta, activa «Fijar aplicaciones» en **Ajustes → Seguridad**.

**Cómo quitar los permisos**: en los Ajustes del móvil, busca **Acceso a datos de uso** y **Mostrar sobre otras apps** y desactiva Aske Stream. Suelen estar en Apps → Acceso especial, aunque cambia según el móvil.

**Sé honesto contigo**: siempre hay una forma de salir. Es una ayuda para concentrarte, no un candado.

**Música tranquila**: se elige por el nombre y la duración de las canciones, así que puede fallar. Si hay pocas, se usa toda tu biblioteca.

**Sonidos de fondo**: ruido blanco, gris o marrón (y lluvia u olas, si están disponibles). Cada uno tiene su propio volumen y se pueden mezclar.

**Tu tiempo de estudio**: lo ves en la línea de debajo de **Empezar**. Solo se guarda si activas las Estadísticas, y solo en este móvil. Nunca se envía a nadie. Si borras el historial, también se borra. Y si apagas las Estadísticas se borra con él, salvo que compartas tus escuchas con tus grupos. Mira [[listening-stats|Recap: tus estadísticas de escucha]] y [[privacy|Privacidad]].`,
      en: `**Study mode** is a session of a few minutes to help you focus: the app stays in front, or you can only open the apps you choose. It only works in the Android app.

**How to start**: open **Study**, drag the ring to choose the minutes (or tap the number to type them), choose the music and, if you want, a background sound. Tap **Start**. If you have not chosen any apps, Android will ask “Pin this app?”: tap “Pin” or “OK”. While the app is pinned you cannot open other apps or see notifications, but you can still answer calls.

**The music**: if something is already on, **Keep what is playing** comes selected, and it changes neither the song nor what comes next. If you pick other music (all yours, calm or a playlist), the current song is not cut off: the new music starts after that song and the ones in your [[queue|queue]]. The same if you change it during the session.

- If the song was paused, it carries on from where it was when you start.
- If the radio is on and you pick other music, the radio is replaced right away.
- With **Repeat song** on, the music you pick never gets to play: turn it off if you want to hear it.
- If nothing is on, the music you chose starts right away.

**Allowed apps**: if you need an app to study, tick it in **Allowed apps** before you start. With apps chosen the screen is not pinned: if you open one that is not on your list, you are brought back to Aske. The list cannot be changed during the session. If an allowed app opens another one (for example, the camera or the browser), add that one too.

**The two permissions**: Android only asks for them if you choose apps. **Usage data access** is used to know which app is open. **Display over other apps** is used to go back to Aske (not needed on Android 8 and 9). Your list stays on this phone, and we do not save or send which apps you open.

**If Android will not let you give them** (it can happen on Android 15 or later):
1. Try to turn the permission on once. If “Restricted setting” appears, close it.
2. Open the Aske Stream app page with the **Open the Aske app page** button.
3. Tap the three dots at the top and **Allow restricted settings**.
4. Go back to Aske and give the permission again.

**What is always allowed**: Aske, the home screen, the keyboard, the phone, the clock and alarms, permission messages and the file and photo picker. **Settings** is not. During a call, WhatsApp calls included, nothing is watched.

**What you can do during the session**: pause and skip songs. The **Sound** button, at the top right, holds the volume, the music choice and the background sound. If you chose apps, tap their icon to open them.

**Leaving early**: hold the leave button for 30 seconds. If you let go sooner, you have to start holding again.

**What happens at the end**: the music fades down for a moment, a chime rings three times and the lock is released. **The music keeps playing** and the background sound turns off. If you had paused the music, it stays paused.

**If you close the app**: removing Aske from your recent apps, forcing it to stop or restarting the phone turns app watching off, so you are never trapped. The session keeps counting: when you open Aske again, it continues, or it ends if the time has already passed.

**If a warning appears during the session**: tap **Fix** to pin the screen. If Android does not ask, turn on “Pin apps” in **Settings → Security**.

**How to remove the permissions**: in your phone Settings, look for **Usage data access** and **Display over other apps** and turn off Aske Stream. They are usually under Apps → Special app access, but it depends on the phone.

**Be honest with yourself**: there is always a way out. It is a help to focus, not a lock.

**Calm music**: it is chosen by song names and length, so it can get it wrong. If there are few, your whole library is used.

**Background sounds**: white, gray or brown noise (and rain or waves, if available). Each has its own volume and you can mix them.

**Your study time**: you can see it in the line below **Start**. It is only saved if you turn on Statistics, and only on this phone. It is never sent to anyone. If you delete the history, it is deleted too. And if you turn Statistics off it is deleted with the history, unless you share your listening with your groups. See [[listening-stats|Recap: your listening stats]] and [[privacy|Privacy]].`,
      eu: `**Ikasketa modua** kontzentratzeko minutu batzuetako saio bat da: aplikazioa zure aurrean geratzen da, edo zuk aukeratutako aplikazioak bakarrik ireki ditzakezu. Android aplikazioan bakarrik dabil.

**Nola hasi**: ireki **Ikasketa**, arrastatu eraztuna minutuak aukeratzeko (edo sakatu zenbakia idazteko), aukeratu musika eta, nahi baduzu, hondoko soinu bat. Sakatu **Hasi**. Aplikaziorik aukeratu ez baduzu, Androidek «Aplikazio hau finkatu?» galdetuko dizu: sakatu «Finkatu» edo «Onartu». Finkatuta dagoen bitartean ezin izango duzu beste aplikaziorik ireki ez jakinarazpenik ikusi, baina deiak hartu ahal izango dituzu.

**Musika**: zerbait jarrita badago, **Jarraitu entzuten ari zarenarekin** dator aukeratuta, eta ez du aldatzen ez abestia ez ondoren datorrena. Beste musika bat aukeratzen baduzu (zure guztia, lasaia edo zerrenda bat), oraingo abestia ez da mozten: berria abesti hori eta zure [[queue|ilarakoak]] amaitzean hasten da. Berdin saioan zehar aldatzen baduzu.

- Abestia pausatuta bazegoen, hastean utzi zenuen lekutik jarraitzen du.
- Irratia jotzen ari bada eta beste musika bat aukeratzen baduzu, irratia berehala ordezkatzen da.
- **Errepikatu abestia** jarrita dagoela, aukeratutako musika ez da inoiz entzuten: kendu entzun nahi baduzu.
- Ezer jarrita ez badago, aukeratutako musika zuzenean hasten da.

**Baimendutako aplikazioak**: ikasteko aplikazioren bat behar baduzu, markatu **Baimendutako aplikazioak** atalean hasi aurretik. Aplikazioak aukeratuta, pantaila ez da finkatzen: zure zerrendan ez dagoen bat irekitzen baduzu, Askera itzultzen zara. Zerrenda ezin da saioan zehar aldatu. Baimendutako aplikazio batek beste bat irekitzen badu (adibidez, kamera edo nabigatzailea), gehitu hori ere.

**Bi baimenak**: aplikazioak aukeratzen badituzu bakarrik eskatzen ditu Androidek. **Erabilera-datuetarako sarbidea** zer aplikazio dagoen irekita jakiteko da. **Beste aplikazioen gainean bistaratzea** Askera itzuli ahal izateko da (Android 8 eta 9an ez da behar). Zure zerrenda mugikor honetan geratzen da, eta ez dugu gordetzen ez bidaltzen zer aplikazio irekitzen dituzun.

**Androidek ematen uzten ez badizu** (Android 15ean edo berriagoan gerta daiteke):
1. Saiatu behin baimena aktibatzen. «Ezarpen mugatua» agertzen bada, itxi.
2. Ireki Aske Streamen fitxa **Ireki Askeren fitxa** botoiarekin.
3. Sakatu goiko hiru puntuak eta **Baimendu ezarpen mugatuak**.
4. Itzuli Askera eta eman baimena berriro.

**Zer dagoen beti baimenduta**: Aske, hasierako pantaila, teklatua, telefonoa, erlojua eta iratzargailua, baimen-oharrak eta fitxategi eta argazkien hautatzailea. **Ezarpenak** ez. Dei batean, baita WhatsAppekoan ere, ez da ezer zaintzen.

**Saioan zer egin dezakezun**: pausatu eta abestiz aldatu. Goian eskuinean dagoen **Soinua** botoian daude bolumena, musika aldatzea eta hondoko soinua. Aplikazioak aukeratu badituzu, sakatu haien ikonoa irekitzeko.

**Lehenago atera**: eduki sakatuta irteteko botoia 30 segundoz. Lehenago askatzen baduzu, berriro hasi behar duzu.

**Amaitzean zer gertatzen den**: musika une batez jaisten da, txilina hiru aldiz jotzen da eta blokeoa askatzen da. **Musikak jarraitu egiten du** eta hondoko soinua itzali egiten da. Musika pausatuta bazenuen, pausatuta geratzen da.

**Aplikazioa ixten baduzu**: Aske azken aplikazioetatik kentzeak, behartuta gelditzeak edo mugikorra berrabiarazteak aplikazioen zaintza itzaltzen du, beraz ez zara inoiz harrapatuta geratzen. Saioak zenbatzen jarraitzen du: Aske berriro irekitzean, jarraitzen du, edo amaitutzat ematen da denbora igaro bada.

**Saioan oharren bat agertzen bada**: sakatu **Konpondu** pantaila finkatzeko. Androidek galdetzen ez badizu, aktibatu «Aplikazioak finkatu» **Ezarpenak → Segurtasuna** atalean.

**Baimenak nola kendu**: mugikorreko Ezarpenetan, bilatu **Erabilera-datuetarako sarbidea** eta **Beste aplikazioen gainean bistaratzea** eta desaktibatu Aske Stream. Normalean Aplikazioak → Sarbide berezia atalean daude, baina mugikorraren araberakoa da.

**Izan zintzoa zeure buruarekin**: beti dago ateratzeko modu bat. Kontzentratzeko laguntza bat da, ez giltzarrapoa.

**Musika lasaia**: abestien izenaren eta iraupenaren arabera aukeratzen da, beraz akatsen bat izan dezake. Gutxi badaude, zure liburutegi osoa erabiltzen da.

**Hondoko soinuak**: zarata zuria, grisa edo marroia (eta euria edo olatuak, eskuragarri badaude). Bakoitzak bere bolumena du eta nahastu ditzakezu.

**Zure ikasketa denbora**: **Hasi** botoiaren azpiko lerroan ikusten duzu. Estatistikak aktibatzen badituzu bakarrik gordetzen da, eta mugikor honetan bakarrik. Ez zaio inori bidaltzen. Historiala ezabatzen baduzu, hau ere ezabatzen da. Eta Estatistikak desaktibatzen badituzu historialarekin batera ezabatzen da, zure entzunaldiak zure taldeekin partekatzen dituzunean izan ezik. Ikusi [[listening-stats|Recap: zure entzuteen estatistikak]] eta [[privacy|Pribatutasuna]].`,
    },
  },
];
