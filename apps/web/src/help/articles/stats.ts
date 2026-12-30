import type { HelpArticle } from './types';

export const statsArticles: HelpArticle[] = [
  {
    id: 'listening-stats',
    section: 'listen',
    title: {
      es: 'Estadísticas: tu Recap y el envío anónimo',
      en: 'Statistics: your Recap and the anonymous sending',
      eu: 'Estatistikak: zure Recap-a eta bidalketa anonimoa',
    },
    body: {
      es: `Con **Estadísticas** se activan dos cosas a la vez:
- **Tu Recap**: un resumen de lo que escuchas (minutos, canciones, artistas y días seguidos con música), por mes o por año. Se calcula en tu móvil u ordenador.
- **Un envío anónimo** al servidor de Aske Stream, para saber cómo se usa la app y qué falla.

**Cómo activarlas**: responde «Sí» a la pregunta, o ve a **Ajustes → Estadísticas**. Hasta que aceptes no se envía nada.

**Qué se envía**:
- **Lo básico**: la versión de la app, si es Android o web, tus minutos, lo que más escuchas (títulos y artistas) y cuántas veces ha fallado algo (sin nombres de canciones).
- **Lo ampliado**: qué funciones usas, a qué horas y qué días escuchas, cuántas canciones y listas tienes (sin nombres), dónde guardas la música, tu idioma, en cuántos grupos estás, tu tipo de móvil u ordenador y por qué ha fallado algo.
- **Lo nuevo de la política actualizada**: cuánto escuchas cada día (minutos y número de canciones, nunca cuáles), cuántas descargas salen bien, cuántas canciones guardas en cada sitio y si usas la transición, los mixes o las parecidas.

**Nunca** tu nombre, tu correo ni dónde estás.

**¿Ya habías dicho que sí antes?** Te avisamos de que la política de privacidad ha cambiado. Si aceptas, lo nuevo cuenta desde ese momento: nada de antes. Si apagas el Recap, se borra lo que enviaste y tu historial se queda en tu dispositivo. Si cierras el aviso, todo sigue como hasta ahora y te lo volvemos a enseñar a los 3 días.

**Cuándo cuenta una escucha**: cuando una canción suena 30 segundos (o la mitad, si es muy corta). Las que saltas antes de tiempo solo salen en «Saltadas». La radio y los podcasts no cuentan.

**Cómo apagarlas**: en **Ajustes → Estadísticas**, apaga el interruptor. Se borra lo que se envió (si no tienes internet, en cuanto vuelva) y también tu historial, salvo que compartas tus escuchas con tus grupos.

**¿Ya tenías el Recap encendido?** Sigue igual hasta que respondas a la pregunta nueva, y mientras tanto no se envía nada. Si dices que no, se apaga, pero tu historial se queda en tu móvil: si más adelante lo enciendes, lo recuperas.

**Borrar el historial**: en **Ajustes → Estadísticas**, pulsa «Borrar mi historial», estén encendidas o apagadas.

**Compartir con grupos es aparte**: «Compartir mis escuchas con mis grupos» tiene su propio permiso y no activa ni el Recap ni el envío anónimo. Mira [[friend-groups|Grupos de amigos]].

Más sobre tus datos en [[privacy|Privacidad]].`,
      en: `**Statistics** turns on two things at once:
- **Your Recap**: a summary of what you listen to (minutes, songs, artists and days in a row with music), by month or by year. It is worked out on your phone or computer.
- **An anonymous report** sent to the Aske Stream server, so we know how the app is used and what fails.

**How to turn them on**: answer “Yes” to the question, or go to **Settings → Statistics**. Nothing is sent until you accept.

**What is sent**:
- **The basics**: the app version, whether it is Android or web, your minutes, your top songs and artists (titles and names) and how many times something failed (without song names).
- **The extra**: which features you use, what times and days you listen, how many songs and playlists you have (without names), where you keep your music, your language, how many groups you are in, your type of phone or computer and why something failed.
- **New in the updated policy**: how much you listen each day (minutes and number of songs, never which ones), how many downloads go well, how many songs you keep in each place and whether you use the crossfade, the mixes or similar songs.

**Never** your name, your email or where you are.

**Had you already said yes before?** We tell you that the privacy policy has changed. If you accept, the new data counts from that moment: nothing from before. If you turn off the Recap, what you sent is deleted and your history stays on your device. If you close the notice, everything stays as it is and we show it again after 3 days.

**When a listen counts**: when a song plays for 30 seconds (or halfway, if it is very short). Songs you skip early only show in “Skipped”. Radio and podcasts do not count.

**How to turn them off**: in **Settings → Statistics**, turn the switch off. What was sent is deleted (if you have no internet, as soon as it is back) and so is your history, unless you share your listening with your groups.

**Did you already have the Recap on?** It stays as it is until you answer the new question, and nothing is sent meanwhile. If you say no, it turns off, but your history stays on your phone: if you turn it on later, you get it back.

**Delete the history**: in **Settings → Statistics**, tap “Delete my history”, whether they are on or off.

**Sharing with groups is separate**: “Share my listening with my groups” has its own permission and turns on neither the Recap nor the anonymous sending. See [[friend-groups|Friend groups]].

More about your data in [[privacy|Privacy]].`,
      eu: `**Estatistikak** aktibatzean bi gauza aktibatzen dira batera:
- **Zure Recap-a**: entzuten duzunaren laburpena (minutuak, abestiak, artistak eta musikaz jarraian emandako egunak), hilabeteka edo urteka. Zure mugikorrean edo ordenagailuan kalkulatzen da.
- **Bidalketa anonimo bat** Aske Stream-en zerbitzarira, aplikazioa nola erabiltzen den eta zerk huts egiten duen jakiteko.

**Nola aktibatu**: erantzun «Bai» galderari, edo joan **Ezarpenak → Estatistikak** atalera. Onartu arte ez da ezer bidaltzen.

**Zer bidaltzen den**:
- **Oinarrizkoa**: aplikazioaren bertsioa, Android edo weba den, zure minutuak, gehien entzuten duzuna (izenburuak eta artistak) eta zenbat aldiz egin duen zerbaitek huts (abestien izenik gabe).
- **Gehigarria**: zein funtzio erabiltzen dituzun, zer ordutan eta zer egunetan entzuten duzun, zenbat abesti eta zerrenda dituzun (izenik gabe), non gordetzen duzun musika, zure hizkuntza, zenbat taldetan zauden, zer mugikor edo ordenagailu mota duzun eta zergatik egin duen zerbaitek huts.
- **Politika eguneratuaren berria**: egunero zenbat entzuten duzun (minutuak eta abesti kopurua, inoiz ez zeintzuk), zenbat deskarga ateratzen diren ondo, zenbat abesti gordetzen dituzun leku bakoitzean eta trantsizioa, mixak edo antzekoak erabiltzen dituzun.

**Inoiz ez** zure izena, zure posta elektronikoa edo non zauden.

**Lehendik baietz esana zenuen?** Pribatutasun-politika aldatu dela jakinaraziko dizugu. Onartzen baduzu, berria une horretatik aurrera zenbatzen da: aurreko ezer ez. Recap-a itzaltzen baduzu, bidalitakoa ezabatzen da eta zure historiala zure gailuan geratzen da. Oharra ixten baduzu, dena orain arte bezala geratzen da eta 3 egunera berriro erakutsiko dizugu.

**Noiz zenbatzen den entzunaldi bat**: abesti batek 30 segundo jotzen duenean (edo erdia, oso laburra bada). Garaiz baino lehen saltatzen dituzunak «Saltatuak» atalean bakarrik agertzen dira. Irratia eta podcastak ez dira zenbatzen.

**Nola itzali**: **Ezarpenak → Estatistikak** atalean, itzali etengailua. Bidalitakoa ezabatzen da (Internetik ez baduzu, itzuli bezain laster) eta zure historiala ere bai, zure entzunaldiak zure taldeekin partekatzen ez badituzu.

**Recap-a piztuta zenuen?** Berdin jarraitzen du galdera berriari erantzun arte, eta bitartean ez da ezer bidaltzen. Ezetz esaten baduzu, itzali egingo da, baina zure historiala zure mugikorrean geratuko da: aurrerago pizten baduzu, berreskuratuko duzu.

**Historiala ezabatu**: **Ezarpenak → Estatistikak** atalean, sakatu «Ezabatu nire historiala», piztuta nahiz itzalita egon.

**Taldeekin partekatzea aparte doa**: «Partekatu nire entzunaldiak nire taldeekin» aukerak bere baimena du eta ez du ez Recap-a ez bidalketa anonimoa aktibatzen. Ikusi [[friend-groups|Lagunen taldeak]].

Zure datuei buruz gehiago: [[privacy|Pribatutasuna]].`,
    },
  },
];
