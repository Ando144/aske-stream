import type { HelpArticle } from './types';

export const statsArticles: HelpArticle[] = [
  {
    id: 'listening-stats',
    section: 'listen',
    title: {
      es: 'Estadísticas: tu Recap, el póster y el resumen del año',
      en: 'Statistics: your Recap, the poster and your year',
      eu: 'Estatistikak: zure Recap-a, posterra eta urtea',
    },
    body: {
      es: `Con **Estadísticas** se activan dos cosas a la vez:
- **Tu Recap**: un resumen de lo que escuchas (minutos, canciones, artistas y días seguidos con música), por mes o por año. Se calcula en tu móvil u ordenador.
- **Un envío anónimo** al servidor de Aske Stream, para saber cómo se usa la app y qué falla.

**Cómo activarlas**: responde «Sí» a la pregunta, o ve a **Ajustes → Recap y privacidad**. Hasta que aceptes no se envía nada.

**Qué se envía**:
- **Lo básico**: la versión de la app, si es Android o web, tus minutos, lo que más escuchas (títulos y artistas) y cuántas veces ha fallado algo (sin nombres de canciones).
- **Lo ampliado**: qué funciones usas, a qué horas y qué días escuchas, cuántas canciones y listas tienes (sin nombres), dónde guardas la música, tu idioma, en cuántos grupos estás, tu tipo de móvil u ordenador y por qué ha fallado algo.
- **Lo nuevo de la política actualizada**: cuánto escuchas cada día (minutos y número de canciones, nunca cuáles), cuántas descargas salen bien, cuántas canciones guardas en cada sitio y si usas la transición, los mixes o las parecidas.

**Nunca** tu nombre, tu correo ni dónde estás.

**¿Ya habías dicho que sí antes?** Te avisamos de que la política de privacidad ha cambiado. Si aceptas, lo nuevo cuenta desde ese momento: nada de antes. Si apagas el Recap, se borra lo que enviaste y tu historial se queda en tu dispositivo. Si cierras el aviso, todo sigue como hasta ahora y te lo volvemos a enseñar a los 3 días.

**Qué ves en tu Recap** (elige un mes o un año):
- **Evolución**: gráficos de tus minutos por día o por mes, tu media y la comparación con el periodo anterior.
- **Cuándo escuchas**: a qué horas y qué días de la semana. Toca una barra para ver su valor.
- **Qué escuchas**: tus canciones, artistas y álbumes, y lo que has descubierto (hacen falta al menos 30 días de historial anterior).

**Póster del mes**: en un mes con música, pulsa **Hacer mi póster** y después **Compartir**. En el ordenador puede que la imagen se guarde en tus descargas.

**Tu año en historias**: en la vista de año, pulsa el botón **Ver mi…** seguido del año. El de un año está disponible a partir del 1 de enero siguiente.
- Pulsa **Empezar**. Toca a la derecha para avanzar, a la izquierda para volver y mantén pulsado para parar.
- Puedes cerrar, quitar el sonido y compartir la pantalla que ves como imagen.
- Suenan canciones tuyas de fondo, que no cuentan como escuchas. Lo que estaba sonando se para y sigue al salir. En una [[jam|Jam]] no suena música de fondo.

**Aviso de Recap listo**: una tarjeta en la pantalla de inicio (los primeros 10 días del mes, o durante enero para el año) y, en Android, una notificación. Se apaga en **Ajustes → Recap y privacidad**.

Las imágenes solo salen de tu aparato si las compartes.

**Cuándo cuenta una escucha**: cuando una canción suena 30 segundos (o la mitad, si es muy corta). Las que saltas antes de tiempo solo salen en «Saltadas». La radio y los podcasts no cuentan.

**Cómo apagarlas**: en **Ajustes → Recap y privacidad**, apaga el interruptor. Se borra lo que se envió (si no tienes internet, en cuanto vuelva) y también tu historial, salvo que compartas tus escuchas con tus grupos.

**¿Ya tenías el Recap encendido?** Sigue igual hasta que respondas a la pregunta nueva, y mientras tanto no se envía nada. Si dices que no, se apaga, pero tu historial se queda en tu móvil: si más adelante lo enciendes, lo recuperas.

**Borrar el historial**: en **Ajustes → Recap y privacidad**, pulsa «Borrar mi historial», estén encendidas o apagadas.

**Compartir con grupos es aparte**: «Compartir mis escuchas con mis grupos» tiene su propio permiso y no activa ni el Recap ni el envío anónimo. Mira [[friend-groups|Grupos de amigos]].

Más sobre tus datos en [[privacy|Privacidad]].`,
      en: `**Statistics** turns on two things at once:
- **Your Recap**: a summary of what you listen to (minutes, songs, artists and days in a row with music), by month or by year. It is worked out on your phone or computer.
- **An anonymous report** sent to the Aske Stream server, so we know how the app is used and what fails.

**How to turn them on**: answer “Yes” to the question, or go to **Settings → Recap and privacy**. Nothing is sent until you accept.

**What is sent**:
- **The basics**: the app version, whether it is Android or web, your minutes, your top songs and artists (titles and names) and how many times something failed (without song names).
- **The extra**: which features you use, what times and days you listen, how many songs and playlists you have (without names), where you keep your music, your language, how many groups you are in, your type of phone or computer and why something failed.
- **New in the updated policy**: how much you listen each day (minutes and number of songs, never which ones), how many downloads go well, how many songs you keep in each place and whether you use the crossfade, the mixes or similar songs.

**Never** your name, your email or where you are.

**Had you already said yes before?** We tell you that the privacy policy has changed. If you accept, the new data counts from that moment: nothing from before. If you turn off the Recap, what you sent is deleted and your history stays on your device. If you close the notice, everything stays as it is and we show it again after 3 days.

**What you see in your Recap** (pick a month or a year):
- **Over time**: charts of your minutes per day or per month, your average and how it compares with the period before.
- **When you listen**: at what times and on which days of the week. Tap a bar to see its value.
- **What you listen to**: your songs, artists and albums, and what you have discovered (at least 30 days of earlier history are needed).

**Monthly poster**: on a month with music, tap **Make my poster** and then **Share**. On a computer the picture may be saved to your downloads.

**Your year in stories**: in the year view, tap the button with the year on it. A year is available from 1 January of the next one.
- Tap **Start**. Tap on the right to go forward, on the left to go back, and press and hold to pause.
- You can close it, mute it and share the screen you see as a picture.
- Your own songs play in the background and do not count as listens. What was playing stops and carries on when you leave. In a [[jam|Jam]] there is no background music.

**Recap ready notice**: a card on the home screen (the first 10 days of the month, or during January for the year) and, on Android, a notification. Turn it off in **Settings → Recap and privacy**.

Pictures only leave your device if you share them.

**When a listen counts**: when a song plays for 30 seconds (or halfway, if it is very short). Songs you skip early only show in “Skipped”. Radio and podcasts do not count.

**How to turn them off**: in **Settings → Recap and privacy**, turn the switch off. What was sent is deleted (if you have no internet, as soon as it is back) and so is your history, unless you share your listening with your groups.

**Did you already have the Recap on?** It stays as it is until you answer the new question, and nothing is sent meanwhile. If you say no, it turns off, but your history stays on your phone: if you turn it on later, you get it back.

**Delete the history**: in **Settings → Recap and privacy**, tap “Delete my history”, whether they are on or off.

**Sharing with groups is separate**: “Share my listening with my groups” has its own permission and turns on neither the Recap nor the anonymous sending. See [[friend-groups|Friend groups]].

More about your data in [[privacy|Privacy]].`,
      eu: `**Estatistikak** aktibatzean bi gauza aktibatzen dira batera:
- **Zure Recap-a**: entzuten duzunaren laburpena (minutuak, abestiak, artistak eta musikaz jarraian emandako egunak), hilabeteka edo urteka. Zure mugikorrean edo ordenagailuan kalkulatzen da.
- **Bidalketa anonimo bat** Aske Stream-en zerbitzarira, aplikazioa nola erabiltzen den eta zerk huts egiten duen jakiteko.

**Nola aktibatu**: erantzun «Bai» galderari, edo joan **Ezarpenak → Recap eta pribatutasuna** atalera. Onartu arte ez da ezer bidaltzen.

**Zer bidaltzen den**:
- **Oinarrizkoa**: aplikazioaren bertsioa, Android edo weba den, zure minutuak, gehien entzuten duzuna (izenburuak eta artistak) eta zenbat aldiz egin duen zerbaitek huts (abestien izenik gabe).
- **Gehigarria**: zein funtzio erabiltzen dituzun, zer ordutan eta zer egunetan entzuten duzun, zenbat abesti eta zerrenda dituzun (izenik gabe), non gordetzen duzun musika, zure hizkuntza, zenbat taldetan zauden, zer mugikor edo ordenagailu mota duzun eta zergatik egin duen zerbaitek huts.
- **Politika eguneratuaren berria**: egunero zenbat entzuten duzun (minutuak eta abesti kopurua, inoiz ez zeintzuk), zenbat deskarga ateratzen diren ondo, zenbat abesti gordetzen dituzun leku bakoitzean eta trantsizioa, mixak edo antzekoak erabiltzen dituzun.

**Inoiz ez** zure izena, zure posta elektronikoa edo non zauden.

**Lehendik baietz esana zenuen?** Pribatutasun-politika aldatu dela jakinaraziko dizugu. Onartzen baduzu, berria une horretatik aurrera zenbatzen da: aurreko ezer ez. Recap-a itzaltzen baduzu, bidalitakoa ezabatzen da eta zure historiala zure gailuan geratzen da. Oharra ixten baduzu, dena orain arte bezala geratzen da eta 3 egunera berriro erakutsiko dizugu.

**Zer ikusten duzun Recap-ean** (aukeratu hilabete bat edo urte bat):
- **Bilakaera**: zure minutuen grafikoak egunez egun edo hilez hil, batez bestekoa eta aurreko aldiarekin alderaketa.
- **Noiz entzuten duzun**: zer ordutan eta asteko zer egunetan. Ukitu barra bat bere balioa ikusteko.
- **Zer entzuten duzun**: zure abestiak, artistak eta albumak, eta aurkitu duzuna (aurretik gutxienez 30 eguneko historiala behar da).

**Hileko posterra**: musika duen hilabete batean, sakatu **Egin nire posterra** eta gero **Partekatu**. Ordenagailuan baliteke irudia zure deskargetan gordetzea.

**Zure urtea istorioetan**: urteko ikuspegian, sakatu urtea duen botoia. Urte bat hurrengo urtarrilaren 1etik aurrera dago erabilgarri.
- Sakatu **Hasi**. Ukitu eskuinean aurrera egiteko, ezkerrean atzera egiteko, eta eduki sakatuta gelditzeko.
- Itxi, soinua kendu eta ikusten duzun pantaila irudi gisa parteka dezakezu.
- Atzean zure abestiak entzuten dira, eta ez dira entzunalditzat zenbatzen. Entzuten ari zinena gelditu egiten da eta irtetean jarraitzen du. [[jam|Jam]] batean ez dago atzeko musikarik.

**Recap-a prest dagoelako abisua**: txartel bat hasierako pantailan (hilaren lehen 10 egunetan, edo urtarrilean urtekoa) eta, Androiden, jakinarazpen bat. **Ezarpenak → Recap eta pribatutasuna** atalean itzaltzen da.

Irudiak zuk partekatzen dituzunean bakarrik ateratzen dira zure gailutik.

**Noiz zenbatzen den entzunaldi bat**: abesti batek 30 segundo jotzen duenean (edo erdia, oso laburra bada). Garaiz baino lehen saltatzen dituzunak «Saltatuak» atalean bakarrik agertzen dira. Irratia eta podcastak ez dira zenbatzen.

**Nola itzali**: **Ezarpenak → Recap eta pribatutasuna** atalean, itzali etengailua. Bidalitakoa ezabatzen da (Internetik ez baduzu, itzuli bezain laster) eta zure historiala ere bai, zure entzunaldiak zure taldeekin partekatzen ez badituzu.

**Recap-a piztuta zenuen?** Berdin jarraitzen du galdera berriari erantzun arte, eta bitartean ez da ezer bidaltzen. Ezetz esaten baduzu, itzali egingo da, baina zure historiala zure mugikorrean geratuko da: aurrerago pizten baduzu, berreskuratuko duzu.

**Historiala ezabatu**: **Ezarpenak → Recap eta pribatutasuna** atalean, sakatu «Ezabatu nire historiala», piztuta nahiz itzalita egon.

**Taldeekin partekatzea aparte doa**: «Partekatu nire entzunaldiak nire taldeekin» aukerak bere baimena du eta ez du ez Recap-a ez bidalketa anonimoa aktibatzen. Ikusi [[friend-groups|Lagunen taldeak]].

Zure datuei buruz gehiago: [[privacy|Pribatutasuna]].`,
    },
  },
];
