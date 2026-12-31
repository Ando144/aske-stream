import type { Messages } from './en';
import { cloudflareSetupEu } from './cloudflareSetup';
import { pairingEu } from './pairing';
import { movedEu } from './moved';
import { backupEu } from './backup';
import { repairEu } from './repair';
import { oldWorkerEu } from './oldWorker';
import { updateAndroidEu } from './updateAndroid';
import { widgetEu } from './widget';
import { deviceLinkEu } from './deviceLink';
import { lyricsEu } from './lyrics';
import { autoEu } from './auto';
import { ytEngineEu } from './ytEngine';
import { otherDeviceEu } from './otherDevice';
import { shareEu } from './share';
import { parcelEu } from './parcel';
import { pickEu } from './pick';
import { jamEu } from './jam';
import { statsEu } from './stats';
import { studyEu } from './study';
import { groupsEu } from './groups';
import { podcastsEu } from './podcasts';
import { playbackEu } from './playback';
import { libraryScopeEu } from './libraryScope';
import { downloadsEu } from './downloads';
import { jamRemoteEu } from './jamRemote';
import { groupListEu } from './groupList';
import { groupLookEu } from './groupLook';
import { youtubeMoreEu } from './youtubeMore';
import { spotifyGuideEu } from './spotifyGuide';
import { spotifyStartEu } from './spotifyStart';
import { spotifyRunEu } from './spotifyRun';
import { spotifySendEu } from './spotifySend';
import { importHubEu } from './importHub';
import { exportOutEu } from './exportOut';
import { spotifyAccessEu } from './spotifyAccess';
import { spotifyViewEu } from './spotifyView';
import { sessionsEu } from './sessions';
import { recommendEu } from './recommend';
import { settingsMenuEu } from './settingsMenu';
import { radioLiveEu } from './radioLive';
import { posterEu } from './poster';
import { noticesEu } from './notices';
import { insightsEu } from './insights';
import { radioEditEu } from './radioEdit';
import { radioHomeEu } from './radioHome';
import { storiesEu } from './stories';

export const eu: Messages = {
  'app.name': 'Aske Stream',

  'nav.library': 'Liburutegia',
  'nav.playlists': 'Zerrendak',
  'nav.radio': 'Irratia',
  'nav.offline': 'Lineaz kanpo',
  'nav.settings': 'Ezarpenak',

  'common.cancel': 'Utzi',
  'common.save': 'Gorde',
  'common.create': 'Sortu',
  'common.delete': 'Ezabatu',
  'common.close': 'Itxi',
  'common.retry': 'Saiatu berriro',
  'common.loading': 'Kargatzen…',
  'part.loadFailed':
    'Ezin izan da aplikazioaren zati hau ireki. Egiaztatu konexioa eta kargatu berriro; zure musika salbu dago.',
  'part.reload': 'Kargatu berriro',
  'common.play': 'Erreproduzitu',
  'common.pause': 'Pausatu',
  'common.more': 'Aukera gehiago',
  'common.back': 'Atzera',
  'common.song': 'Abesti 1',
  'common.songs': '{count} abesti',
  'common.offlineBanner': 'Konexio onik ez: deskargatutako musika erakusten',
  'common.offlineBannerHint': 'Berriro saiatuko gara geure kabuz; ez duzu ezer egin behar.',
  'boot.loading': 'Aske Stream irekitzen…',

  'pair.title': 'Konektatu zure Cloudflarera',
  'pair.subtitle':
    'Idatzi zure Aske Streamen helbidea eta gakoa. Behin bakarrik egin behar da mugikor edo ordenagailu bakoitzean; gero aplikazioa bere kabuz sartzen da.',
  'pair.keyLabel': 'Gakoa',
  'pair.submit': 'Konektatu',
  'pair.invalid': 'Gako hori ez da baliozkoa.',
  'pair.notConfigured':
    'Zure zerbitzaria erdi prestatuta dago: oraindik ez du gakorik. Instalatu zuenak gidako urrats hori amaitu behar du.',
  'pair.help':
    'Helbidea eta gakoa zure Cloudflare prestatu zuenak ditu. Zu izan bazinen, proiektuaren karpetako .env fitxategian daude, ASKE_URL eta ASKE_ACCESS_KEY lerroetan.',

  'library.title': 'Zure liburutegia',
  'library.search': 'Bilatu abestiak, artistak edo albumak',
  'library.filterAll': 'Denak',
  'library.filterLiked': 'Gogokoak',
  'library.filterDownloaded': 'Deskargatuak',
  'library.sortRecent': 'Azken gehituak',
  'library.sortTitle': 'Izenburua',
  'library.sortArtist': 'Artista',
  'library.sort': 'Ordenatu',
  'library.sortLabel': 'Ordenatu: {criterion}',
  'library.sortShortRecent': 'Berrienak',
  'library.sortShortTitle': 'Izenburua',
  'library.sortShortArtist': 'Artista',
  'library.empty': 'Zure liburutegia hutsik dago',
  'library.emptyHint':
    'Musika gehitzeko, joan «Deskargatu» atalera: Android aplikazioan abestiak bilatu eta deskargatzen dituzu, eta ordenagailutik mugikorrera bidaltzen dizkiozu.',
  'library.noResults': 'Ez dago bilaketarekin bat datorren abestirik',
  'library.unknownArtist': 'Artista ezezaguna',

  'liked.title': 'Gogoko abestiak',
  'liked.empty':
    'Gustatzen zaizkizun abestiak hemen agertuko dira. Sakatu edozein abestiren bihotza.',

  'playlists.title': 'Zerrendak',
  'playlists.new': 'Zerrenda berria',
  'playlists.namePlaceholder': 'Zerrendaren izena',
  'playlists.empty': 'Oraindik ez duzu zerrendarik. Sortu bat zure musika antolatzeko.',
  'playlists.emptyPlaylist':
    'Zerrenda hau hutsik dago. Gehitu abestiak edozein abestiren ⋮ menutik.',
  'playlists.rename': 'Aldatu izena',
  'playlists.delete': 'Ezabatu zerrenda',
  'playlists.deleteConfirm': '«{name}» ezabatu? Abestiak zure liburutegian geratuko dira.',
  'playlists.download': 'Deskargatu',
  'playlists.downloaded': 'Deskargatuta',
  'playlists.notFound': 'Zerrenda hau jada ez dago.',

  'track.playNext': 'Erreproduzitu hurrengoa',
  'track.addToQueue': 'Gehitu ilarara',
  'track.like': 'Gehitu gogokoetara',
  'track.unlike': 'Kendu gogokoetatik',
  'track.addToPlaylist': 'Gehitu zerrenda batera…',
  'track.removeFromPlaylist': 'Kendu zerrenda honetatik',
  'track.download': 'Deskargatu (gorde lineaz kanpo)',
  'track.removeDownload': 'Ezabatu deskarga',
  'track.delete': 'Ezabatu liburutegitik',
  'track.deleteConfirm':
    '«{title}» zure liburutegitik ezabatu? Betiko ezabatuko da, abestiaren fitxategia barne.',
  'track.notAvailable': 'Deskargatu gabe',

  'sheet.addToPlaylist': 'Gehitu zerrenda batera',
  'sheet.inPlaylist': 'Gehituta',

  'player.nowPlaying': 'Orain entzuten',
  'player.upNext': 'Hurrengoak',
  'player.queueEmpty': 'Ez dago ezer gehiago ilaran',
  'player.shuffle': 'Ausazkoa',
  'player.shuffleOn': 'Ausazkoa aktibatuta: abestiak nahastuta entzungo dira',
  'player.shuffleOff': 'Ausazkoa desaktibatuta: zerrendaren ordenan entzungo dira',
  'player.repeatOffHint': 'Errepikatu gabe: zerrenda bukatzean, musika gelditu egingo da',
  'player.repeatAllHint': 'Errepikatu zerrenda: bukatzean, berriro hasiko da',
  'player.repeatOneHint': 'Errepikatu abestia: hau behin eta berriz entzungo da',
  'player.repeatOff': 'Errepikapena desaktibatuta',
  'player.repeatAll': 'Errepikatu dena',
  'player.repeatOne': 'Errepikatu bat',
  'player.previous': 'Aurrekoa',
  'player.next': 'Hurrengoa',
  'player.volume': 'Bolumena',
  'player.live': 'Zuzenean',
  'player.radio': 'Irratia',
  'player.minimize': 'Txikitu erreproduzigailua',
  'player.open': 'Ireki erreproduzigailua',

  'radio.title': 'Irratia',
  'radio.myStations': 'Zure irratiak',
  'radio.catalog': 'Arakatu irratiak',
  'radio.search': 'Bilatu irratiak',
  'radio.allCountries': 'Herrialde guztiak',
  'radio.allGenres': 'Denak',
  'radio.orderVotes': 'Bozkatuenak',
  'radio.orderTrend': 'Joerak',
  'radio.orderClicks': 'Entzunenak',
  'radio.orderName': 'A–Z',
  'radio.loadMore': 'Kargatu gehiago',
  'radio.noResults': 'Ez da irratirik aurkitu',
  'radio.catalogError': 'Irratien katalogoa ez dago eskuragarri une honetan.',
  'radio.addCustom': 'Gehitu irrati bat bere estekarekin',
  'radio.customName': 'Izena',
  'radio.customUrl': 'Irratiaren esteka',
  'radio.customUrlHint':
    'Irratiaren webgunean aurkituko duzu (batzuetan «entzun beste erreproduzitzaile batean» jartzen du). https:// edo http:// hasten da. http:// hasten direnak Android aplikazioan bakarrik entzuten dira.',
  'radio.like': 'Gustatzen zait irrati hau',
  'radio.unlike': 'Kendu gogokoetatik',
  'radio.remove': 'Kendu irratia',
  'radio.removeConfirm': '«{name}» zure irratietatik kendu?',
  'radio.streamError': 'Irrati hau ezin da orain erreproduzitu.',
  'radio.offline': 'Irratiak Interneteko konexioa behar du.',

  'offline.title': 'Lineaz kanpo',
  'offline.subtitle':
    'Zure liburutegiko hautaketa aldakor bat gordetzen da mugikor honetan. Entzundako abestiak beste berri batzuekin ordezkatzen dira denbora baten ondoren.',
  'offline.quota': 'Lineaz kanpoko musika',
  'offline.rotateAfter': 'Aldatu entzundakoak hau igarotakoan:',
  'offline.autoFill': 'Bete automatikoki',
  'offline.autoFillHint': 'Aukeratu zure liburutegiko abestiak ausaz mugara iritsi arte.',
  'offline.allowCellular': 'Deskargatu datu mugikorrekin',
  'offline.allowCellularHint':
    'Desaktibatuta badago, deskarga automatikoek Wi-Fia itxaroten dute (Android soilik).',
  'offline.usage': '{used} erabilita, {quota} guztira',
  'offline.pinnedCount': 'Zuk deskargatuak: {count}',
  'offline.autoCount': 'Automatikoak: {count}',
  'offline.pinned': 'Zuk aukeratua',
  'offline.auto': 'Automatikoa',
  'offline.modeMix': 'Nahasketakoa',
  'offline.heard': 'Entzunda',
  'offline.rotatesIn': '{time} aldatuko da',
  'offline.rotatesSoon': 'hurrengo eguneraketan aldatuko da',
  'offline.refresh': 'Eguneratu orain',
  'offline.running': 'Eguneratzen…',
  'offline.lastRun': 'Azken eguneraketa: {time}',
  'offline.never': 'inoiz ez',
  'offline.clearAuto': 'Ezabatu deskarga automatikoak',
  'offline.clearAutoConfirm':
    'Gailu honetako deskarga automatiko guztiak ezabatu? Finkatutakoak mantenduko dira.',
  'offline.empty': 'Oraindik ez dago ezer deskargatuta.',
  'offline.storage': 'Erabilitako biltegiratzea: {size}',
  'offline.pinnedOverQuota':
    'Zure eskuzko deskargek muga gainditzen dute; beraz, ez da ezer automatikoki gehitzen.',
  'offline.hours': '{n} h',
  'offline.days': '{n} egun',
  'offline.minutes': '{n} min',

  'settings.title': 'Ezarpenak',
  'settings.language': 'Hizkuntza',
  'settings.device': 'Gailu hau',
  'settings.unpair': 'Deskonektatu Cloudflaretik',
  'settings.unpairConfirm':
    'Gailu hau zure Cloudflaretik deskonektatu? Zure musika han gordeta jarraituko du eta deskargak mantenduko dira, baina berriro konektatzeko sarbide-gakoa beharko duzu.',
  'settings.app': 'Aplikazioa',
  'android.title': 'Android aplikazioa',
  'android.text':
    'Android mugikor batean aplikazioa instala dezakezu: pantaila itzalita ere jotzen jarraitzen du, blokeo-pantailan kontrolak erakusten ditu eta hemendik bertatik eguneratzen da.',
  'android.download': 'Deskargatu aplikazioa (APK fitxategia)',
  'update.version': 'Instalatutako bertsioa: {version}',
  'update.check': 'Bilatu eguneraketak',
  'update.checking': 'Eguneraketak bilatzen…',
  'update.upToDate': 'Bertsio berriena duzu.',
  'update.howItWorks':
    'Aplikazioak egunero begiratzen du bertsio berririk dagoen eta abisatu egiten dizu.',
  'update.available': 'Bertsio berri bat dago: {version}',
  'update.whatsNew': 'Ikusi berritasunak',
  'update.explain':
    '{size}eko fitxategi bat deskargatzen da. Ondoren Androidek eguneraketa instalatu nahi duzun galdetuko dizu: sakatu «Eguneratu». Zure musika, zerrendak eta ezarpenak mantenduko dira.',
  'update.install': 'Eguneratu orain',
  'update.downloading': 'Eguneraketa deskargatzen… {percent}',
  'update.permissionText':
    'Baimen bat falta da. Androidek Play Storetik ez datozen eguneraketak zuk baimentzen badituzu bakarrik instalatzen ditu, eta behin bakarrik eskatzen da. Sakatu «Eman baimena», aktibatu «Baimendu iturburu honetatik» eta itzuli aplikaziora Atzera botoiarekin: eguneraketak bere kabuz jarraituko du.',
  'update.permissionButton': 'Eman baimena',
  'update.retry': 'Saiatu berriro',
  'update.error': 'Ezin izan da egiaztatu edo deskargatu: {error}',
  'update.noReleases': 'oraindik ez dago argitaratutako bertsiorik',
  'nav.download': 'Deskargatu',
  'settings.offline': 'Konexiorik gabeko musika',
  'settings.offlineHint': 'Zenbat musika gordetzen den mugikor honetan Internetik gabe entzuteko',
  'dl.title': 'Deskargatu',
  'dl.introTitle': 'Bilatu eta deskargatu musika YouTubetik',
  'dl.introText':
    'Idatzi abesti, talde edo zerrenda baten izena, edo itsatsi YouTube edo YouTube Musiceko esteka bat. Sakatu deskargatzeko botoia eta abestia zure liburutegian gordeko da. Deskargatzen ari den bitartean aplikaziotik irten zaitezke: aurrerapena jakinarazpenetan ikusiko duzu. Lehen aldian, Androidek jakinarazpenak erakusteko baimena eskatuko dizu: deskargak nola doazen ikusteko balio du.',
  'dl.legal':
    'Deskargatu musika zure erabilera pertsonalerako bakarrik eta errespetatu artisten eskubideak.',
  'dl.searchPlaceholder': 'Abestia, artista, zerrenda edo esteka',
  'dl.kind.songs': 'Abestiak',
  'dl.kind.videos': 'Bideoak',
  'dl.kind.playlists': 'Zerrendak',
  'dl.searching': 'Bilatzen…',
  'dl.searchFailed': 'Ezin izan da bilatu orain. Saiatu berriro edo itsatsi YouTubeko esteka bat.',
  'dl.noResults': 'Ez dago emaitzarik. Saiatu beste hitz batzuekin.',
  'dl.songsCount': '{count} abesti',
  'dl.inLibrary': 'Baduzu',
  'dl.inQueue': 'Ilaran',
  'dl.download': 'Deskargatu',
  'dl.openPlaylist': 'Ikusi zerrenda',
  'dl.linkSong': 'YouTubeko abestia',
  'dl.linkPlaylist': 'YouTubeko zerrenda',
  'dl.linkInvalid': 'Esteka hau ez da abesti edo zerrenda batena.',
  'dl.linkFailed': 'Ezin izan da esteka hori irakurri. Begiratu zerrenda publikoa dela.',
  'dl.nothingNew': 'Abesti horiek badituzu edo ilaran daude jada.',
  'dl.alreadyHad': '{count} bazenituen jada: zerrendan daude, ez dira berriro deskargatzen',
  'dl.alreadyHad.one': '1 bazenuen jada: zerrendan dago, ez da berriro deskargatzen',
  'dl.playlistExists': '«{name}» izeneko zerrenda bat baduzu jada. Zer egingo dugu?',
  'dl.playlistMerge': 'Batu: gehitu abestiak daukazun zerrendari',
  'dl.playlistNew': 'Sortu beste bat: «{name}»',
  'dl.playlistFailed': 'Ezin izan da zerrenda irakurri. Pribatua izan daiteke.',
  'dl.makePlaylist': 'Sortu «{name}» zerrenda ere zure liburutegian',
  'dl.downloadAll': 'Deskargatu {count} abesti',
  'dl.whereDevice': 'Abestiak mugikor honetan gordetzen dira. Bakoitzak 4 MB inguru hartzen ditu.',
  'dl.whereCloud': 'Abestiak zure Cloudflarera igotzen dira, horrela ordenagailuan ere badituzu.',
  'dl.keepOffline': 'Gorde kopia bat mugikor honetan ere Internetik gabe entzuteko',
  'dl.queueTitle': 'Deskargatzen · {count} falta dira',
  'dl.failedTitle': 'Ezin izan dira deskargatu',
  'dl.finishedTitle': 'Amaituak ({count})',
  'dl.retry': 'Saiatu berriro',
  'dl.retryAll': 'Saiatu denak berriro',
  'dl.cancelAll': 'Utzi dena',
  'dl.clearList': 'Hustu zerrenda',
  'dl.queued': '{count} gehituta deskarga-ilarara',
  'dl.allDone': 'Eginda: {count} abesti berri zure liburutegian',
  'dl.notifTitle': 'Deskargatzen {done}/{total}',
  'dl.notifText': '{title} · {count} gehiago ilaran',
  'dl.st.queued': 'Zain',
  'dl.st.downloading': 'Deskargatzen… % {percent}',
  'dl.st.saving': 'Zure liburutegian gordetzen…',
  'dl.st.done': 'Zure liburutegian',
  'dl.st.skipped': 'Bazenuen',
  'dl.st.canceled': 'Utzita',
  'dl.err.bot':
    'YouTubek robota ez zarela egiaztatzeko eskatu du. Itxaron pixka bat, eguneratu deskargatzailea (behean) eta saiatu berriro.',
  'dl.err.unavailable': 'Bideo hau ez dago eskuragarri edo pribatua da.',
  'dl.err.age':
    'YouTubek saioa hastea eskatzen du bideo honetarako (adin-murriztapena). Ezin da deskargatu.',
  'dl.err.blocked': 'Bideo hau blokeatuta dago zure herrialdean edo egile-eskubideengatik.',
  'dl.err.network':
    'Ezin izan da deskargatu konexio faltagatik, hainbat saiakeraren ondoren ere. Sakatu «Saiatu berriro» estaldura ona duzunean.',
  'dl.err.tooBig': 'Fitxategia handiegia da (95 MB baino gehiago).',
  'dl.err.generic':
    'Zerbait gaizki atera da deskargatzean. Eguneratu deskargatzailea (behean) eta saiatu berriro.',
  'dl.engine': 'Deskargatzailea (yt-dlp)',
  'dl.engineHint':
    'YouTube maiz aldatzen da. Aplikazioak astero eguneratzen du deskargatzailea bere kabuz; zerbaitek funtzionatzeari uzten badio, eguneratu hemen.',
  'dl.engineError': 'Deskargatzaileak ezin izan du abiatu. Saiatu eguneratzen Internetekin.',
  'dl.engineUpdate': 'Eguneratu',
  'dl.engineUpdating': 'Eguneratzen…',
  'dl.engineUpdated': 'Deskargatzailea {version} bertsiora eguneratuta',
  'dl.engineCurrent': 'Deskargatzailea eguneratuta dago jada',
  'dl.engineUpdateFailed': 'Ezin izan da deskargatzailea eguneratu. Begiratu konexioa.',
  'send.title': 'Bidali mugikorrera',
  'send.introTitle': 'Aukeratu musika hemen eta zure mugikorrak deskargatuko du',
  'send.introText':
    'Bilatu abesti edo zerrenda bat, edo itsatsi YouTubeko esteka bat, eta sakatu «Bidali mugikorrera». Mugikorrean aplikazioa irekitzen duzun hurrengoan, deskargatu eta zure liburutegira igoko du: gero hemen eta han entzun ahal izango duzu. (Ordenagailuek ezin dute YouTubetik deskargatu web-aplikazioan; mugikorrak bai.)',
  'send.needsApp':
    'YouTubetik musika deskargatzeko Android aplikazioa behar duzu. Zure Cloudflare ere konektatzen baduzu, hemendik abestiak aukeratu eta mugikorrera bidali ahal izango dituzu deskargatzeko.',
  'send.send': 'Bidali mugikorrera',
  'send.sendPlaylist': 'Bidali zerrenda mugikorrera',
  'send.playlistHint':
    'Mugikorrak zerrendako abesti guztiak deskargatuko ditu eta izen bereko zerrenda bat sortuko du.',
  'send.sent': 'Bidalita. Mugikorrean aplikazioa irekitzen duzun hurrengoan deskargatuko da.',
  'send.sentShort': 'Bidalita',
  'send.failed': 'Ezin izan da bidali. Begiratu konexioa.',
  'send.listTitle': 'Mugikorrera bidalita',
  'send.empty': 'Oraindik ez duzu ezer bidali.',
  'send.pill.pending': 'Mugikorraren zain',
  'send.pill.taken': 'Deskargatzen',
  'send.pill.done': 'Eginda',
  'send.pill.error': 'Errorea',
  'send.st.pending': 'Mugikorrean aplikazioa irekitzean deskargatuko da',
  'send.st.taken': 'Mugikorra deskargatzen ari da',
  'send.st.done': 'Zure liburutegian dago',
  'send.st.error': 'Ezin izan da deskargatu',
  'send.detailDone': 'Abestiak zure liburutegian: {count}',
  'send.detailPartial': '{ok} deskargatuta, {failed} errorearekin',
  'send.detailAlready': 'Dena bazenuen',
  'send.pickedUp': 'Ordenagailutik bidalitako {count} elementu deskargatzen',
  'dl.queued.one': 'Abesti 1 gehituta deskarga-ilarara',
  'dl.allDone.one': 'Eginda: abesti berri 1 zure liburutegian',
  'dl.songsCount.one': 'Abesti 1',
  'dl.downloadAll.one': 'Deskargatu abesti 1',
  'send.pickedUp.one': 'Ordenagailutik bidalitako elementu 1 deskargatzen',
  'dl.st.preparing': 'Deskargatzailea prestatzen… (lehen aldian luzeago)',
  'dl.notifText.one': '{title} · 1 gehiago ilaran',
  'dl.notifTextLast': '{title} · azkena',
  'dl.st.downloaded': 'Deskargatuta · laster gordeko da zure liburutegian',
  'dl.st.retrying': 'Konexioak huts egin du gordetzean. Berriro saiatuko da bere kabuz laster',
  'dl.st.waitingNetwork': 'Estaldura zain',
  'dl.waitingNetwork':
    'Ez dago konexiorik. Deskargak geldituta daude eta bere kabuz jarraituko dute estaldura itzultzean. Ez duzu ezer egin beharrik.',
  'dl.resumed': 'Konexioa itzuli da: deskargek aurrera jarraitzen dute',
  'dl.closeOk':
    'Aplikazioa itxi dezakezu: abestiek jaisten jarraituko dute. Berriro irekitzean gordeko dira zure liburutegian.',
  'dl.savedAfterClose':
    'Aplikazioa itxita zegoela deskargatutako {count} abesti zure liburutegian daude jada',
  'dl.savedAfterClose.one':
    'Aplikazioa itxita zegoela deskargatutako abesti 1 zure liburutegian dago jada',
  'dl.notifWaiting': 'Konexiorik gabe · bere kabuz jarraituko du estaldura itzultzean',
  'dl.notifOpenToSave': '{count} abesti deskargatuta. Ireki Aske Stream gordetzeko',
  'dl.notifPaused': 'Deskargak pausan. Ireki Aske Stream jarraitzeko',
  'dl.notifSavingTitle': 'Gordetzen {done}/{total}',
  'dl.notifDone': '{count} abesti gorde dira zure liburutegian',
  'dl.notifDone.one': 'Abesti 1 gorde da zure liburutegian',
  'dl.notifDoneSomeFailed':
    'Gordeta: {count}. Ezin izan dira deskargatu: {failed}. Ireki Aske Stream berriro saiatzeko',
  'dl.notifOpenToSave.one': 'Abesti 1 deskargatuta. Ireki Aske Stream gordetzeko',
  'dl.batteryText':
    'Pantaila itzalita deskargek jarraitzeko, Androidek aplikazioari atzeko planoan funtzionatzen utzi behar dio. Sakatu «Baimendu» eta onartu.',
  'dl.batteryButton': 'Baimendu',
  'dl.playlistSlow': 'YouTubek gehiegi behar du erantzuteko. Saiatu berriro geroago.',
  'dl.playlistPartial':
    'Abesti guztietatik {count} bakarrik irakurri ahal izan ditugu ({total} dira). Hauek orain deskarga ditzakezu eta gainerakoak geroago saiatu.',
  'storage.title': 'Biltegiratzea',
  'storage.cloud': 'Zure Cloudflare',
  'storage.ofLimit': '{used} / {limit}',
  'storage.cloudLeft': '{count} abesti gehiago inguru sartzen dira ezer ordaindu gabe',
  'storage.cloudFull':
    'Beteta: ez da abesti gehiago igotzen doan jarraitzeko. Ezabatu batzuk lekua egiteko.',
  'storage.cloudAlmostFull':
    'Ia beteta. Mugara iristean, aplikazioak abestiak igotzeari utziko dio ordaindu behar ez izateko.',
  'storage.cloudHint':
    'Cloudflarek 10 GB oparitzen ditu. Aplikazioak ez du horren gainetik igotzen, beraz ez dizute kobratuko.',
  'storage.cloudUnavailable': 'Ezin da orain kontsultatu (konexiorik gabe?).',
  'storage.onDevice': 'Mugikor honetako abestiak',
  'storage.offlineCopies': 'Konexiorik gabe entzuteko kopiak',
  'storage.songsSize': '{count} abesti · {size}',
  'storage.songsSize.one': 'Abesti 1 · {size}',
  'storage.phoneFree': 'Mugikorreko leku librea',
  'storage.browserFree': 'Nabigatzaileak aplikazioari uzten dion lekua',
  'storage.fitsSongs': '{count} abesti inguru sartzen dira',
  'dl.err.cloudFull':
    'Zure Cloudflare beteta dago (10 GB doan). Ezabatu abestiak lekua egiteko; begiratu Ezarpenak → Nire musika eta gailuak → Biltegiratzea.',
  'dl.err.phoneFull': 'Ez dago lekurik mugikorrean. Askatu lekua eta saiatu berriro.',
  'dl.cloudUsed': 'Zure Cloudflaren erabilita: {used} / {limit} doan',
  'storage.freeOf': '{free} libre / {total}',
  'help.title': 'Laguntza',
  'help.subtitle': 'Ohiko zalantzei erantzun laburrak. Bilatu edo aukeratu gai bat.',
  'help.search': 'Bilatu laguntzan (adibidez: zerrenda, irratia, lekua)',
  'help.noResults': 'Ez dago hitz horiek dituen artikulurik. Saiatu errazagoekin.',
  'help.related': 'Gai honi buruz gehiago',
  'help.learnMore': 'Informazio gehiago',
  'settings.helpCenter': 'Laguntza-gunea',
  'settings.helpCenterHint': 'Ohiko galderak eta urratsez urratseko gidak',
  'settings.replayIntro': 'Erakutsi sarrera berriro',
  'settings.resetTips': 'Erakutsi aholkuak berriro',
  'settings.tipsReset': 'Aholkuak berriro agertuko dira pantaila bakoitzean',
  'tips.gotIt': 'Ulertuta',
  'tips.library':
    'Ukitu abesti bat entzuteko. Eutsi bat sakatuta batzuk batera aukeratzeko, eta irristatu eskuinera ilarara gehitzeko.',
  'tips.playlists':
    'Sortu zerrendak zure musika antolatzeko eta multzokatu karpetetan. Sakatu «…» aukera gehiagorako. ⠿ heldulekuarekin zerrenda bat karpeta batera eramaten duzu edo karpeten ordena aldatzen duzu. «Gogoko abestiak» bere kabuz betetzen da bihotza sakatzean.',
  'tips.podcasts':
    'Hemen doaz hitzaldiak eta elkarrizketak, musikatik bereizita. Aplikazioak gogoratzen du atal bakoitzean non zinen.',
  'tips.radio':
    'Bilatu irratiak izenez, herrialdez edo generoz. Sakatu bihotza beti goian edukitzeko, «Zure gogokoak» atalean.',
  'tips.offline':
    'Hemen erabakitzen duzu zenbat musika gordetzen duen mugikorrak Internetik ez duzunerako. Aplikazioak bere kabuz berritzen du.',
  'firstSteps.title': 'Lehen urratsak',
  'firstSteps.progress': '{done}/{total}',
  'firstSteps.hide': 'Ezkutatu lehen urratsak',
  'firstSteps.song': 'Lortu zure lehen abestia',
  'firstSteps.playlist': 'Sortu zerrenda bat',
  'firstSteps.radio': 'Gorde zure irrati gogokoena',
  'firstSteps.help': 'Begiratu laguntzari',
  'welcome.1.title': 'Zure musika, benetan zurea',
  'welcome.1.text':
    'Aske Stream Spotify bezalakoa da, baina musika zurea da: behin lortzen duzu eta nahi duzunean entzuten duzu, iragarkirik eta harpidetzarik gabe.',
  'welcome.2.title': 'Lortu musika segundotan',
  'welcome.2.text':
    'Bilatu YouTubeko abestiak edo zerrendak eta deskargatu ukitu batekin Android aplikazioan. Zure fitxategiak inportatu edo ordenagailutik abestiak bidali ere egin dezakezu.',
  'welcome.3.title': 'Entzun edonon',
  'welcome.3.text':
    'Internetik gabe, pantaila itzalita eta blokeo-pantailatik. Zerrendekin, podcastekin eta mundu osoko milaka irratirekin.',
  'welcome.4.title': 'Zuk erabakitzen duzu non gorde',
  'welcome.4.text':
    'Orain aukeratzen duzu non gorde zure musika: mugikor honetan (errazena), zure Google Drive-n (inoiz ez galtzeko eta ordenagailuan ere izateko) edo zure Cloudflare propioan. Nahi duzunean alda dezakezu, eta beste inork ezin du ikusi.',
  'welcome.next': 'Hurrengoa',
  'welcome.skip': 'Saltatu',
  'welcome.start': 'Hasi',
  'welcome.step': '{n}/{total} urratsa',
  'setup.helpChoose': 'Ez dakizu zein aukeratu?',
  'pair.problemsLink': 'Ez da konektatzen? Ikusi irtenbideak',
  'pair.subtitleKeyOnly':
    'Idatzi zure Aske Streamen gakoa. Behin bakarrik egin behar da mugikor edo ordenagailu bakoitzean; gero aplikazioa bere kabuz sartzen da.',
  'pair.helpKeyOnly':
    'Gakoa zure Cloudflare prestatu zuenak du. Zu izan bazinen, proiektuaren karpetako .env fitxategian dago, ASKE_ACCESS_KEY lerroan.',
  'settings.madeBy': 'Egilea:',
  'settings.authorGithub': 'Egilearen beste proiektuak GitHuben',
  'settings.about': 'Honi buruz',
  'settings.aboutText':
    'Aske Stream kode irekiko musika aplikazio bat da: musika zurea da eta zuk erabakitzen duzu non gorde: gailuan, zure Google Drive-n edo zure Cloudflare zerbitzari doakoan.',
  'settings.source': 'Iturburu-kodea GitHub-en',
  'settings.persistent': 'Babestu deskargatutako abestiak',
  'settings.persistentOn': 'Aktibatuta: nabigatzaileak ez ditu ezabatuko',
  'settings.persistentOff':
    'Desaktibatuta: ordenagailuak lekurik gabe geratzen bada, nabigatzaileak ezaba ditzake',

  'toast.offline': 'Konexiorik gabe zaude',
  'folders.new': 'Karpeta berria',
  'folders.namePlaceholder': 'Karpetaren izena',
  'folders.rename': 'Aldatu izena',
  'folders.delete': 'Ezabatu karpeta',
  'folders.deleteConfirm':
    '«{name}» karpeta ezabatu nahi duzu? Bertako zerrendak ez dira ezabatzen: zerrenda nagusira itzultzen dira.',
  'folders.empty':
    'Karpeta hau hutsik dago. Mugitu hona zerrenda bat bere «…» menutik edo arrastatuz.',
  'folders.notFound': 'Karpeta hau ez da existitzen jada.',
  'folders.playlistCount': '{count} zerrenda',
  'folders.playlistCount.one': 'Zerrenda 1',
  'playlists.menu': 'Aukera gehiago',
  'playlists.moveToFolder': 'Mugitu karpeta batera',
  'playlists.moveOut': 'Atera karpetatik',
  'playlists.pickFolder': 'Aukeratu karpeta bat',
  'playlists.newFolderHere': 'Sortu karpeta berria',
  'playlists.merge': 'Batu beste zerrenda batekin',
  'playlists.mergePick': 'Aukeratu batu nahi duzun zerrenda',
  'playlists.coverPick': 'Aukeratu azala',
  'playlists.coverRemove': 'Kendu azala',
  'merge.title': 'Batu zerrendak',
  'merge.explain':
    '«{source}» zerrendako abestiak «{target}» zerrendaren amaieran gehituko dira. Dagoeneko daudenak ez dira errepikatzen.',
  'merge.deleteOther': 'Ezabatu «{source}» gero',
  'merge.deleteOtherHint': 'Abestiak ez dira ezabatzen: zure liburutegian jarraitzen dute.',
  'merge.swap': 'Aldatu ordena',
  'merge.confirm': 'Batu',
  'pin.pin': 'Finkatu goian',
  'pin.unpin': 'Kendu goitik',
  'pin.pinned': 'Goian finkatuta',
  'toast.pinFailed': 'Ezin izan da finkatu. Egiaztatu konexioa eta saiatu berriro.',
  'drag.handle': 'Arrastatu lekua aldatzeko edo karpeta batera eramateko',
  'drag.folderHandle': 'Arrastatu karpetaren lekua aldatzeko',
  'drag.dropRoot': 'Askatu hemen karpetatik ateratzeko',
  'toast.merged': 'Batuta: {count} abesti berri «{name}» zerrendan',
  'toast.merged.one': 'Batuta: abesti berri 1 «{name}» zerrendan',
  'toast.mergeTooBig':
    'Ez dira sartzen: batuta {total} abesti izango lituzkete eta zerrenda batek gehienez {max} onartzen ditu. Kendu batzuk bietako batetik eta saiatu berriro.',
  'toast.movedToFolder': '«{name}» karpetara mugituta',
  'toast.movedOut': 'Karpetatik atera da',
  'toast.folderCreated': 'Karpeta sortuta',
  'toast.coverSaved': 'Azala gordeta',
  'toast.coverBadImage': 'Irudi hori ezin izan da erabili. Saiatu beste argazki batekin.',
  'toast.coverStorageFull': 'Ez dago tokirik azala gordetzeko. Egin tokia eta saiatu berriro.',
  'toast.error': 'Zerbait gaizki atera da',
  'toast.playlistTooBig':
    'Zerrenda batek gehienez {max} abesti izan ditzake. Aukeratu abesti gutxiago.',
  'toast.playlistFull':
    'Zerrenda batek gehienez {max} abesti izan ditzake: «{name}» zerrendan {free} gehiago baino ez dira sartzen.',
  'toast.addedToPlaylist': '{name} zerrendara gehituta',
  'toast.removedFromPlaylist': '{name} zerrendatik kenduta',
  'toast.liked': 'Gogokoetara gehituta',
  'toast.unliked': 'Gogokoetatik kenduta',
  'toast.downloaded': 'Deskargatuta',
  'toast.downloading': '{count} abesti deskargatzen…',
  'toast.downloadFailed': 'Deskargak huts egin du',
  'toast.downloadRemoved': 'Deskarga ezabatuta',
  'toast.deleted': 'Ezabatuta',
  'toast.playlistCreated': 'Zerrenda sortuta',
  'toast.addedToQueue': 'Ilarara gehituta',
  'toast.playNext': 'Hurrengoa izango da',
  'toast.notOffline': 'Abesti hau ez dago deskargatuta',
  'toast.playbackError': 'Ezin izan da abesti hau erreproduzitu',
  'toast.stationSaved': 'Irratia gordeta',
  'track.onDevice': 'Gailu honetan gordeta',
  'setup.title': 'Non gordeko dugu zure musika?',
  'setup.subtitle': 'Aukeratu bat. Gero Ezarpenetan alda dezakezu, eta ez da ezer ezabatuko.',
  'setup.recommended': 'Gomendatua',
  'setup.pros': 'Abantailak',
  'setup.cons': 'Kontuan izan',
  'setup.choose': 'Erabili aukera hau',
  'setup.soon': 'Hurrengo bertsio batean helduko da',
  'setup.device.title': 'Gailu hau',
  'setup.device.desc':
    'Zure musika aplikazioaren barruan gordetzen da, mugikor edo ordenagailu honetan. Ez dago ezer konfiguratu beharrik.',
  'setup.device.pros': 'Konturik eta konfiguraziorik gabe|Internetik gabe entzuten da|Guztiz doan',
  'setup.device.cons':
    'Gailu honetako lekua hartzen du|Musika gailu honetan bakarrik dago|Gailua galtzen baduzu edo aplikazioa desinstalatzen baduzu, musika galtzen da',
  'setup.drive.title': 'Google Drive',
  'setup.drive.desc':
    'Zure musika zure Google Drive-n gordetzen da, aplikazio honek bakarrik erabiltzen duen karpeta pribatu batean.',
  'setup.drive.pros':
    'Salbu mugikorra galtzen baduzu|Ordenagailuan ere entzun dezakezu|Google-ekin saioa hastea besterik ez|Aplikazioak bere fitxategiak bakarrik ikusten ditu, ez zure Drive-ko gainerakoa',
  'setup.drive.cons':
    '15 GB doan, Gmail eta Google Argazkiak-ekin partekatuak|Internet behar du, konexiorik gabe entzuteko gordetako abestiak izan ezik|Nabigatzailean, Google-k noizean behin ukitu bat eskatzen du konektatuta jarraitzeko',
  'setup.cloudflare.title': 'Cloudflare (aurreratua)',
  'setup.cloudflare.desc':
    'Zure musika-zerbitzari pribatua, Cloudflare-ren doako planean. Ezin hobea lehen aldian norbaitek laguntzen badizu.',
  'setup.cloudflare.pros':
    'Erreprodukziorik azkarrena, gailu guztietan|10 GB doan (2.500 abesti inguru)|Mugikorrak konexiorik gabe entzuteko hautaketa bat gordetzen du, bere kabuz berritzen dena',
  'setup.cloudflare.cons':
    '10 minutu inguru konfiguratzeko, ordenagailu batekin|Cloudflare-k txartel bat eskatzen du doako plana aktibatzeko (ez du ezer kobratzen 10 GB-tik behera)',
  'setup.sizeTitle': 'Zenbat leku hartzen du musikak?',
  'setup.sizeIntro': 'Abesti arrunt batek (3–4 minutu) 4 MB inguru hartzen ditu.',
  'setup.sizeSongs': '{songs} abesti',
  'setup.sizeNote':
    'Aholkua: zure mugikorrak leku librea erakusten du Ezarpenak → Biltegiratzea atalean.',
  'pair.urlLabel': 'Zure Cloudflare aplikazioaren helbidea',
  'pair.urlHint': 'Itxura hau du: https://aske-stream.zure-izena.workers.dev',
  'setup.changeTitle': 'Aldatu musika non gordetzen den',
  'setup.changeSubtitle':
    'Aldatzean ez da ezer ezabatzen. Lehen erabilitako aukera batera itzultzen bazara, zure musika hor egongo da eta ez duzu berriro konfiguratu beharko.',
  'setup.cancel': 'Itzuli ezer aldatu gabe',
  'setup.current': 'Erabiltzen',
  'setup.keep': 'Jarraitu hau erabiltzen',
  'pair.problem.noInternet':
    'Ez dago Interneteko konexiorik. Begiratu Wi-Fia edo datu mugikorrak eta saiatu berriro.',
  'pair.problem.unreachable':
    'Ez da zure zerbitzaria aurkitu helbide horretan. Begiratu ondo idatzita dagoela (itxura hau du: https://aske-stream.zure-izena.workers.dev). Trikimailua: ireki mugikorreko nabigatzailean; aplikazioa ikusten baduzu, helbidea zuzena da.',
  'pair.problem.blocked':
    'Zure zerbitzariak erantzuten du, baina ez dio aplikazioari sartzen uzten. Normalean bertsio zaharra duelako da: eskatu prestatu zuenari eguneratzeko (bere ordenagailuan: npm run deploy).',
  'pair.notAske':
    'Helbide horretan zerbait dago, baina ez dirudi zure Aske Stream denik. Begiratu helbidea.',
  'pair.details': 'Xehetasun teknikoak (norbaitek laguntzen badizu)',
  'pair.back': 'Beste aukera bat hautatu',
  'pair.notSetUp': 'Non aurkitzen ditut helbidea eta gakoa?',
  'library.import': 'Inportatu fitxategiak',
  'library.importHint': 'Gehitu gailu honetan dituzun abestiak (MP3, M4A, FLAC, OGG…).',
  'library.emptyDevice':
    'Sakatu «Inportatu fitxategiak» dagoeneko dituzun abestiak gehitzeko, edo erabili «Deskargatu» Android aplikazioan YouTuben bilatzeko.',
  'toast.importing': '{count} abesti inportatzen…',
  'toast.imported': '{count} abesti gehituta',
  'toast.importSkipped': '{count} lehendik zeuden zure liburutegian',
  'toast.importFailed': 'Ezin izan da «{name}» inportatu',
  'offline.deviceHome':
    'Zure musika guztia gailu honetan gordeta dago, beraz Internetik gabe ere entzuten da. Pantaila honetako aldaketa automatikoak Google Drive-n edo Cloudflare-n gordetako musikarentzat dira.',
  'settings.storage': 'Non gordetzen den zure musika',
  'settings.storageChange': 'Aldatu',
  'nav.podcasts': 'Podcastak',
  'podcasts.title': 'Podcastak',
  'podcasts.empty':
    'Oraindik ez dago podcastik. Hitzaldiak, elkarrizketak eta bideo luzeak hemen daude, zure musikatik bereizita. Zerbait hona eramateko, ireki bere ⋮ menua eta aukeratu «Eraman Podcastetara».',
  'podcasts.episodes': '{count} atal',
  'podcasts.finished': 'Entzunda',
  'podcasts.left': '{time} falta dira',
  'podcasts.markPlayed': 'Markatu entzunda gisa',
  'podcasts.markUnplayed': 'Markatu entzun gabe gisa',
  'podcasts.speed': 'Erreprodukzio-abiadura',
  'podcasts.back': '15 segundo atzera',
  'podcasts.forward': '30 segundo aurrera',
  'track.toPodcasts': 'Eraman Podcastetara',
  'track.toMusic': 'Eraman Musikara',
  'toast.movedToPodcasts': 'Podcastetara eramanda',
  'toast.movedToMusic': 'Musikara eramanda',
  'queue.title': 'Ilara',
  'queue.clear': 'Hustu',
  'similar.button': 'Antzeko abestiak',
  'similar.buttonAgain': 'Aldatu antzekoak',
  'similar.working': 'Antzeko abestiak bilatzen…',
  'similar.added': '{count} antzeko abesti gehitu dira',
  'similar.added.one': 'Antzeko abesti 1 gehitu da',
  'similar.none': 'Ez dugu antzeko abestirik aurkitu. Saiatu beste abesti batekin.',
  'similar.offline': 'Antzekoak bilatzeko internet behar da. Konektatu eta saiatu berriro.',
  'similar.youtubeFailed':
    'YouTube ez da erantzuten orain. Ez dugu ezer gehitu; saiatu berriro geroago.',
  'similar.nothingPlaying': 'Jarri abesti bat eta gero sakatu txinparta.',
  'similar.sparkLabel': 'Iradokia',
  'similar.removed': 'Iradokitako abestiak kendu ditugu zerrenda aldatu duzulako',
  'similar.keep': 'Gorde nire musikan',
  'similar.tip':
    'Txinpartak iradokitako abestiak markatzen ditu. YouTubekoak bere kabuz deskargatzen dira eta entzun eta 15 minutura ezabatzen dira, «Gorde nire musikan» sakatzen ez baduzu.',
  'settings.similarIncludeOwn': 'Antzekoak: sartu zure abestiak ere',
  'settings.similarIncludeOwnHint':
    'Itzalita dagoenean, oraindik ez dituzun abesti berriak bakarrik gehitzen dira.',
  'similar.preparing': 'Abesti hau prestatzen… Segundo batzuk behar ditu.',
  'similar.couldNotPrepare': 'Ezin izan dugu «{title}» prestatu. Hurrengora pasatzen gara.',
  'similar.noneNew':
    'Ez dugu antzeko abesti berririk aurkitu. Saiatu beste abesti batekin edo, Ezarpenetan, sartu zureak ere.',
  'queue.nextFrom': 'Hurrengoak: {name}',
  'queue.next': 'Hurrengoak',
  'queue.empty':
    'Ez dago ezer gehiago erreproduzitzeko. Gehitu abestiak «Gehitu ilarara» erabiliz edo abesti bat eskuinera irristatuz.',
  'queue.hint': 'Arrastatu ⠿ ordena aldatzeko. Ilarako abestiak beti entzuten dira lehenik.',
  'queue.remove': 'Kendu',
  'queue.drag': 'Arrastatu ordena aldatzeko',
  'toast.addedManyToQueue': '{count} abesti ilarara gehituta',
  'select.start': 'Hautatu',
  'select.count': '{count} hautatuta',
  'select.all': 'Hautatu denak',
  'select.addToPlaylist': 'Zerrenda',
  'select.queue': 'Ilara',
  'select.like': 'Gustatzen zait',
  'select.download': 'Deskargatu',
  'select.cancel': 'Utzi hautaketa',
  'select.addTo': 'Gehitu «{name}»(e)ra',
  'select.hint': 'Aholkua: eutsi sakatuta abesti bat batera hainbat hautatzeko.',
  'select.pickHint': 'Ukitu «{name}»(e)ra gehitu nahi dituzun abestiak eta sakatu beheko botoia.',
  'playlists.addSongs': 'Gehitu abestiak',
  'toast.likedMany': '{count} abesti gogokoetara gehituta',
  'settings.appearance': 'Itxura',
  'settings.theme': 'Argia edo iluna',
  'settings.themeDark': 'Iluna',
  'settings.themeLight': 'Argia',
  'settings.themeAuto': 'Automatikoa',
  'settings.themeHint':
    'Automatikoak zure mugikorraren edo ordenagailuaren modu bera erabiltzen du.',
  'settings.playback': 'Erreprodukzioa',
  'settings.dataSaver': 'Datu-aurrezpena',
  'settings.dataSaverHint':
    'Zerrenda batean Erreproduzitu sakatzean, lehenik gailu honetan gordetako abestiak entzungo dira, eta gero Internet behar dutenak. Abesti zehatz bat ukitzen baduzu, hori entzungo da.',
  'settings.crossfade': 'Abestien arteko trantsizioa',
  'settings.crossfadeHint':
    'Hurrengo abestia hasten da oraingoa itzaltzen ari den bitartean. 0 s-rekin, ohi bezala, bata bestearen atzetik.',
  'settings.crossfadeOff': 'Trantsiziorik gabe',
  'settings.crossfadeSeconds': '{n} s',
  'settings.crossfadeSeconds.one': '{n} s',
  'radio.httpOnly':
    'Irrati honek nabigatzaileek blokeatzen duten konexio zahar bat (http://) erabiltzen du. Android aplikazioan bai, entzuten da.',
  'common.settings': 'Ezarpenak',
  'playlists.reorder': 'Ordena aldatu',
  'playlists.reorderDone': 'Eginda',
  'setup.drive.connect': 'Google-ekin konektatu',
  'setup.drive.whatHappens':
    'Google-ren leiho bat irekiko da zure kontua aukeratu eta baimena emateko. Aplikazioak berak sortzen dituen fitxategiak bakarrik ikus ditzake: zure Drive-ko gainerakoa pribatua da.',
  'setup.drive.unverified':
    'Google-k abisatu diezazuke aplikazioa ez dagoela egiaztatuta. Normala da horrelako doako aplikazioetan: sakatu «Aurreratuak», gero «Joan Aske Stream-era (ez da segurua)» eta «Jarraitu».',
  'setup.drive.unverifiedHelp': 'Ikusi urratsak xehetasunez',
  'setup.drive.err.canceled':
    'Google-ren leihoa itxi duzu amaitu gabe. Sakatu «Google-ekin konektatu» berriro saiatzeko.',
  'setup.drive.err.offline':
    'Ez dago Interneteko konexiorik. Begiratu Wi-Fia edo datu mugikorrak eta saiatu berriro.',
  'setup.drive.err.notRegistered':
    'Google-k ez dio aplikazioaren kopia honi sartzen uzten, oraindik ez dagoelako Google-n erregistratuta. Ez da zure errua: esan aplikazioa eman dizunari (Google Cloud-en erregistratu behar du; urratsak docs/google-drive.md fitxategian daude).',
  'setup.drive.err.blocked':
    'Nabigatzaileak Google-ren leihoa blokeatu du, edo ez da baimenik eman. Baimendu leiho gainerakorrak orri honetan, saiatu berriro eta, Google-ren leihoan, sakatu «Jarraitu» edo «Baimendu».',
  'setup.drive.err.other':
    'Google-k ez du konektatzen utzi. Saiatu berriro pixka bat barru; berriro gertatzen bada, ireki xehetasunak eta erakutsi laguntzen dizunari.',
  'toast.importingDrive': '{count} abesti zure Google Drive-ra igotzen…',
  'library.importHintDrive':
    'Igo zure Google Drive-ra gailu honetan dituzun abestiak (MP3, M4A, FLAC, OGG…).',
  'library.emptyDrive':
    'Sakatu «Inportatu fitxategiak» dituzun abestiak igotzeko, edo erabili Android aplikazioko «Deskargatu» YouTuben bilatzeko. Dena zure Google Drive-n gordetzen da.',
  'dl.whereDrive':
    'Abestiak zure Google Drive-n gordetzen dira («Aske Stream» karpetan), horrela ordenagailuan ere badituzu.',
  'dl.err.driveFull':
    'Zure Google Drive beteta dago. Egin lekua Drive-n (edo Gmail-en edo Google Argazkiak-en, 15 GB horiek partekatzen baitituzte) eta saiatu berriro.',
  'dl.err.driveAuth':
    'Google-k sarbidea berriro baieztatzeko eskatzen du. Sakatu goiko «Berriro konektatu» eta gero «Saiatu berriro».',
  'drive.reconnectText':
    'Zure Google Drive erabiltzen jarraitzeko, Google-k zu zarela baieztatzeko eskatzen du.',
  'drive.reconnect': 'Berriro konektatu',
  'drive.reconnectFailed': 'Ezin izan da Google-ekin konektatu. Saiatu berriro.',
  'storage.drive': 'Zure Google Drive',
  'storage.driveMusic': 'Zure musikak {size} hartzen ditu ({count} abesti)',
  'storage.driveMusic.one': 'Zure musikak {size} hartzen ditu (abesti 1)',
  'storage.driveFull': 'Zure Google Drive beteta dago: ez da abesti gehiago sartzen.',
  'storage.driveAlmostFull':
    'Zure Google Drive ia beteta dago. Ezabatu entzuten ez dituzun abestiak, edo egin lekua Gmail-en edo Google Argazkiak-en.',
  'storage.driveHint':
    'Google-ren doako 15 GBak Drive, Gmail eta Google Argazkiak artean partekatzen dira. Barrak zure kontuak erabiltzen duen guztia erakusten du, ez musika bakarrik.',
  'storage.driveUnavailable': 'Orain ezin da zure Google Drive begiratu (Internetik gabe?).',
  'settings.driveDisconnect': 'Google Drive-tik deskonektatu',
  'settings.driveDisconnectConfirm':
    'Zure Google kontua gailu honetan deskonektatu? Zure musikak zure Google Drive-n jarraitzen du eta ez da ezer ezabatzen. Itzultzeko, aukeratu Google Drive eta hasi saioa berriro.',
  'settings.driveDisconnected': 'Google Drive-tik deskonektatuta',
  'copy.title': 'Kopiatu zure musika',
  'copy.from': 'Nondik: {place}',
  'copy.to': 'Nora: {place}',
  'copy.place.device': 'Gailu hau',
  'copy.place.drive': 'Google Drive',
  'copy.place.cloudflare': 'Cloudflare',
  'copy.offer': '{count} abesti kopiatuko ditugu, zure «gustuko», zerrenda eta irrati gogokoekin?',
  'copy.offer.one': 'Abesti 1 kopiatuko dugu, zure «gustuko», zerrenda eta irrati gogokoekin?',
  'copy.explain':
    'Ez da ezer ezabatzen jatorrizko lekuan. Zure karpetak eta zerrenden azalak ere kopiatzen dira. Nahi duzunean gelditu dezakezu: berriro sakatzean, utzitako lekutik jarraitzen du eta ez du ezer bi aldiz kopiatzen. Hobe Wi-Fiarekin.',
  'copy.start': 'Kopiatu',
  'copy.later': 'Orain ez',
  'copy.resume': 'Kopiatzen jarraitu',
  'copy.cancel': 'Utzi',
  'copy.progress': '{total}tik {done}',
  'copy.keepOpen': 'Utzi aplikazioa irekita eta pantaila piztuta amaitu arte.',
  'copy.notEnoughSpace':
    'Ez dirudi leku nahikorik dagoenik: {size} inguru falta dira. Egin lekua helmugan edo kopiatu zati bat bakarrik.',
  'copy.stopped.cancelled': 'Kopia gelditu duzu. Sakatu «Kopiatzen jarraitu» nahi duzunean.',
  'copy.stopped.offline': 'Internet moztu da. Itzultzean, sakatu «Kopiatzen jarraitu».',
  'copy.stopped.auth':
    'Berriro sartu behar duzu jatorriko edo helmugako kontuan. Konektatu berriro eta sakatu «Kopiatzen jarraitu».',
  'copy.stopped.full': 'Helmuga beteta dago: egin lekua eta sakatu «Kopiatzen jarraitu».',
  'copy.reconnectGoogle': 'Berriro konektatu Google-rekin',
  'copy.done': 'Eginda: {copied} kopiatu dira, {already} lehendik bazeuden.',
  'copy.unsupported':
    '{count} abesti ez dira kopiatuko, Cloudflare-k Opus formatua soilik onartzen baitu (YouTube-koa). Dauden lekuan jarraitzen dute.',
  'copy.unsupported.one':
    'Abesti 1 ez da kopiatuko, Cloudflare-k Opus formatua soilik onartzen baitu (YouTube-koa). Dagoen lekuan jarraitzen du.',
  'copy.failed':
    '{count} abesti ezin izan dira kopiatu. Sakatu «Kopiatzen jarraitu» berriro saiatzeko.',
  'copy.failed.one':
    'Abesti 1 ezin izan da kopiatu. Sakatu «Kopiatzen jarraitu» berriro saiatzeko.',
  'copy.playlistFull':
    '«{name}» zerrendak {count} abesti ditu eta ez dira denak sartzen helmugan: sartzen diren lehenak kopiatu dira.',
  'copy.close': 'Itxi',
  'copy.fromOther': 'Kopiatu musika beste leku batetik',
  'copy.nothing': 'Ez dago musikarik beste leku batetik kopiatzeko.',

  'sleep.title': 'Lo egiteko tenporizadorea',
  'sleep.minutes': '{count} min',
  'sleep.seconds': '{count} s',
  'sleep.hours': '{count} h',
  'sleep.custom': 'Beste denbora bat',
  'sleep.customHint': '8 ordu arte',
  'sleep.endOfTrack': 'Abestia amaitzean',
  'sleep.remove': 'Kendu tenporizadorea',
  'sleep.change': 'Aldatu denbora',
  'sleep.remaining': '{time} barru amaituko da',
  'sleep.set': 'Musika {time} barru geldituko da',
  'sleep.setEndOfTrack': 'Musika abesti hau amaitzean geldituko da',
  'sleep.stopped': 'Tenporizadorea: musika geldituta',
  'sleep.start': 'Aktibatu',
  'sleep.hoursLabel': 'Orduak',
  'sleep.minutesLabel': 'Minutuak',
  ...pairingEu,
  ...sessionsEu,
  ...movedEu,
  ...backupEu,
  ...repairEu,
  ...oldWorkerEu,
  ...updateAndroidEu,
  ...widgetEu,
  ...deviceLinkEu,
  ...lyricsEu,
  ...autoEu,
  ...ytEngineEu,
  ...otherDeviceEu,
  ...shareEu,
  ...parcelEu,
  ...pickEu,
  ...jamEu,
  ...statsEu,
  ...studyEu,
  ...groupsEu,
  ...podcastsEu,
  ...playbackEu,
  ...libraryScopeEu,
  ...downloadsEu,
  ...jamRemoteEu,
  ...groupListEu,
  ...groupLookEu,
  ...cloudflareSetupEu,
  ...youtubeMoreEu,
  ...spotifyGuideEu,
  ...spotifyStartEu,
  ...spotifyRunEu,
  ...spotifySendEu,
  ...spotifyAccessEu,
  ...importHubEu,
  ...exportOutEu,
  ...spotifyViewEu,
  ...recommendEu,
  ...settingsMenuEu,
  ...radioLiveEu,
  ...posterEu,
  ...noticesEu,
  ...insightsEu,
  ...radioEditEu,
  ...radioHomeEu,
  ...storiesEu,
};
