/** Texts for learning your taste and for the daily and weekly mixes. English is the source. */
export const recommendEn = {
  'similar.turnedOff': 'Similar songs are off. We have removed the ones that had not played.',
  'taste.ask.title': 'Shall I learn from what you listen to?',
  'taste.ask.body':
    'If you say yes, the app notes how much of each song you listen to and which ones you save, to do better with similar songs and mixes. It never leaves this phone. If you say no, they work the same, without learning. You can change it in Settings. Either way, the phone remembers which suggested songs have played, only so they are not repeated.',
  'taste.ask.yes': 'Yes, learn',
  'taste.ask.no': 'No, thanks',
  'recommend.section': 'Recommendations',
  'taste.setting': 'Learn from what I listen to',
  'taste.settingHint':
    'Notes how much of each song you listen to and which ones you save, to do better. It stays on this phone and is not sent anywhere. Turning it off deletes what was learnt.',
  'taste.offConfirm':
    'Shall I stop learning and delete what was learnt? Your music is not touched.',
  'taste.offButton': 'Turn off and delete',
  'taste.clear': 'Start from scratch',
  'taste.clearHint': 'Deletes what has been learnt until today and keeps learning from now on.',
  'taste.clearConfirm':
    'Shall I delete what has been learnt until today? Your music is not touched.',
  'taste.clearButton': 'Delete',
  'taste.cleared': 'We have deleted what was learnt',
  'taste.err.clear': 'We could not delete what was learnt. Try again.',
  'mixes.daily': 'Today’s mix',
  'mixes.weekly': 'New this week',
  'mixes.dailyHint': 'Your songs and a few new ones. Changes every day.',
  'mixes.weeklyHint': 'Songs you do not have yet. Changes every Monday.',
  'mixes.preparing': 'Getting your mix ready…',
  'mixes.needsNetwork': 'It will be ready when you have internet.',
  'mixes.failed': 'We could not get it ready. We will try again later.',
  'mixes.note':
    'The new ones have a spark and are deleted when the mix changes. If you like one, save it to your music.',
  'mixes.save': 'Save as playlist',
  'mixes.saveName': '{name} ({date})',
  'mixes.saved': 'Saved to your playlists. The new songs are downloading now.',
  'mixes.setting': 'Daily and weekly mixes',
  'mixes.settingHint':
    'Gets two lists ready in Playlists. New songs download ahead only on Wi-Fi (about 200 MB a week, 100 MB of space). If you play one that is not there yet, or save the list, it also uses mobile data.',
  'mixes.offConfirm':
    'Shall we remove the mixes and delete their downloaded songs? The ones you have saved stay.',
  'mixes.offButton': 'Remove the mixes',
} as const;

export const recommendEs: Record<keyof typeof recommendEn, string> = {
  'similar.turnedOff': 'Parecidas apagadas. Hemos quitado las que no habían sonado.',
  'taste.ask.title': '¿Aprendo de lo que escuchas?',
  'taste.ask.body':
    'Si dices que sí, la app apunta qué parte de cada canción escuchas y cuáles guardas, para acertar más con las parecidas y los mixes. No sale de este móvil. Si dices que no, funcionan igual, sin aprender. Se cambia en Ajustes. En ambos casos, el móvil recuerda las sugeridas que ya han sonado, solo para no repetirlas.',
  'taste.ask.yes': 'Sí, aprende',
  'taste.ask.no': 'No, gracias',
  'recommend.section': 'Recomendaciones',
  'taste.setting': 'Aprender de lo que escucho',
  'taste.settingHint':
    'Apunta qué parte de cada canción escuchas y cuáles guardas, para acertar más. Se queda en este móvil y no se envía. Al apagarlo se borra lo aprendido.',
  'taste.offConfirm': '¿Dejo de aprender y borro lo aprendido? Tu música no se toca.',
  'taste.offButton': 'Apagar y borrar',
  'taste.clear': 'Empezar de cero',
  'taste.clearHint': 'Borra lo aprendido hasta hoy y sigue aprendiendo desde ahora.',
  'taste.clearConfirm': '¿Borro lo aprendido hasta hoy? Tu música no se toca.',
  'taste.clearButton': 'Borrar',
  'taste.cleared': 'Hemos borrado lo aprendido',
  'taste.err.clear': 'No hemos podido borrar lo aprendido. Prueba otra vez.',
  'mixes.daily': 'Mix de hoy',
  'mixes.weekly': 'Novedades de la semana',
  'mixes.dailyHint': 'Tus canciones y alguna nueva. Cambia cada día.',
  'mixes.weeklyHint': 'Canciones que aún no tienes. Cambia cada lunes.',
  'mixes.preparing': 'Preparando tu mix…',
  'mixes.needsNetwork': 'Se prepara cuando tengas internet.',
  'mixes.failed': 'No hemos podido prepararlo. Lo intentamos más tarde.',
  'mixes.note':
    'Las nuevas llevan una chispa y se borran cuando cambia el mix. Si te gusta una, guárdala en tu música.',
  'mixes.save': 'Guardar como playlist',
  'mixes.saveName': '{name} ({date})',
  'mixes.saved': 'Guardado en tus playlists. Las canciones nuevas se descargan ahora.',
  'mixes.setting': 'Mixes diario y semanal',
  'mixes.settingHint':
    'Prepara dos listas en Playlists. Las nuevas se descargan por adelantado solo con wifi (unos 200 MB a la semana, 100 MB ocupados). Si pones una que aún no está o guardas la lista, también se usan datos.',
  'mixes.offConfirm':
    '¿Quitamos los mixes y borramos sus canciones descargadas? Las que has guardado se quedan.',
  'mixes.offButton': 'Quitar los mixes',
};

export const recommendEu: Record<keyof typeof recommendEn, string> = {
  'similar.turnedOff': 'Antzekoak itzalita. Entzun gabeko iradokizunak kendu ditugu.',
  'taste.ask.title': 'Entzuten duzunetik ikasiko dut?',
  'taste.ask.body':
    'Baietz esaten baduzu, aplikazioak apuntatzen du abesti bakoitzaren zer zati entzuten duzun eta zein gordetzen dituzun, antzekoekin eta nahasketekin hobeto asmatzeko. Ez da mugikor honetatik ateratzen. Ezetz esaten baduzu, berdin dabiltza, ikasi gabe. Ezarpenetan alda daiteke. Bi kasuetan, mugikorrak entzun diren iradokitako abestiak gogoratzen ditu, ez errepikatzeko bakarrik.',
  'taste.ask.yes': 'Bai, ikasi',
  'taste.ask.no': 'Ez, eskerrik asko',
  'recommend.section': 'Gomendioak',
  'taste.setting': 'Entzuten dudanetik ikasi',
  'taste.settingHint':
    'Abesti bakoitzaren zer zati entzuten duzun eta zein gordetzen dituzun apuntatzen du, hobeto asmatzeko. Mugikor honetan geratzen da eta ez da bidaltzen. Itzaltzean ikasitakoa ezabatzen da.',
  'taste.offConfirm': 'Ikasteari utzi eta ikasitakoa ezabatuko dut? Zure musika ez da ukitzen.',
  'taste.offButton': 'Itzali eta ezabatu',
  'taste.clear': 'Hutsetik hasi',
  'taste.clearHint':
    'Gaur arte ikasitakoa ezabatzen du eta hemendik aurrera ikasten jarraitzen du.',
  'taste.clearConfirm': 'Gaur arte ikasitakoa ezabatuko dut? Zure musika ez da ukitzen.',
  'taste.clearButton': 'Ezabatu',
  'taste.cleared': 'Ikasitakoa ezabatu dugu',
  'taste.err.clear': 'Ezin izan dugu ikasitakoa ezabatu. Saiatu berriro.',
  'mixes.daily': 'Gaurko nahasketa',
  'mixes.weekly': 'Asteko berriak',
  'mixes.dailyHint': 'Zure abestiak eta berriren bat. Egunero aldatzen da.',
  'mixes.weeklyHint': 'Oraindik ez dituzun abestiak. Astelehenero aldatzen da.',
  'mixes.preparing': 'Zure nahasketa prestatzen…',
  'mixes.needsNetwork': 'Internet duzunean prestatuko da.',
  'mixes.failed': 'Ezin izan dugu prestatu. Geroago saiatuko gara.',
  'mixes.note':
    'Berriek txinparta bat dute eta nahasketa aldatzean ezabatzen dira. Bat gustatzen bazaizu, gorde zure musikan.',
  'mixes.save': 'Gorde playlist gisa',
  'mixes.saveName': '{name} ({date})',
  'mixes.saved': 'Zure playlistetan gordeta. Abesti berriak orain deskargatzen dira.',
  'mixes.setting': 'Eguneko eta asteko nahasketak',
  'mixes.settingHint':
    'Bi zerrenda prestatzen ditu Zerrendak atalean. Abesti berriak aldez aurretik wifiarekin bakarrik deskargatzen dira (200 MB inguru astean, 100 MB beteta). Oraindik ez dagoen bat jartzen baduzu edo zerrenda gordetzen baduzu, datu mugikorrak ere erabiltzen dira.',
  'mixes.offConfirm':
    'Nahasketak kendu eta deskargatutako abestiak ezabatuko ditugu? Gorde dituzunak geratzen dira.',
  'mixes.offButton': 'Kendu nahasketak',
};
