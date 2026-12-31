/** Texts of the "music on another device" assistant. English is the source. */
export const otherDeviceEn = {
  'otherDevice.pairHint':
    'Scan the QR code shown on your other device, or paste the link you sent yourself.',
  'otherDevice.section': 'Another device',
  'otherDevice.open': 'Music on another device',
  'otherDevice.setupLink': 'Already use Aske on another device?',
  'otherDevice.title': 'Music on another device',
  'otherDevice.back': 'Back',
  'otherDevice.choose.intro': 'How do you want to use your music on this and your other device?',
  'otherDevice.choose.sync.title': 'Everything in sync',
  'otherDevice.choose.sync.desc':
    'The same music on both devices, always up to date. It uses your Cloudflare.',
  'otherDevice.choose.lists.title': 'Only move my lists',
  'otherDevice.choose.lists.desc':
    'A file with your playlists, without the audio. The other device downloads the songs.',
  'otherDevice.role.title': 'Which one is this device?',
  'otherDevice.role.old': 'This device already has my music',
  'otherDevice.role.new': 'This is the new one',
  'otherDevice.syncOld.cloudflare':
    'Your music is already in Cloudflare. On your other device, tap "Already use Aske on another device?" (or Settings, "My music and devices", "Music on another device"), then "Everything in sync", "This is the new one" and "Connect with my other device". There, scan this code or paste the link. If the other device is a browser, use the button below to scan the QR it shows.',
  'otherDevice.syncOld.drive':
    'Your music is already in sync. On the other device, choose Google Drive and sign in with the same Google account. Nothing else is needed.',
  'otherDevice.syncOld.device':
    'Your music is only on this device. To share it, move it to your Cloudflare first. Then you will see a code for the other device.',
  'otherDevice.syncOld.toCloudflare': 'Move my music to Cloudflare',
  'otherDevice.syncOld.needsApp': 'Set up Cloudflare from the Android app.',
  'otherDevice.syncOld.afterSwitch':
    'Your songs stay on this device as a copy: you can find it in Settings, My music and devices, Storage.',
  'otherDevice.syncNew.intro':
    'On your other device, open this assistant and choose "This device already has my music". It will show a code, or a QR if you are in a browser.',
  'otherDevice.syncNew.connect': 'Connect with my other device',
  'otherDevice.syncNew.driveNote':
    'Is your music in Google Drive? Choose Google Drive and sign in with the same account.',
  'otherDevice.syncNew.driveAction': 'Choose where to store my music',
  'otherDevice.listsOld.intro':
    'Save a file with your lists. It has no audio, so it is small. Send it to yourself (email, chat, cloud) and open it on the other device.',
  'otherDevice.listsNew.settings': 'Open the file with your lists that you sent yourself.',
  'otherDevice.listsNew.setup':
    'Choose now where to store your music; afterwards we will ask for the file.',
  'otherDevice.listsNew.setupAction': 'Choose where to store my music',
} as const;

export const otherDeviceEs: Record<keyof typeof otherDeviceEn, string> = {
  'otherDevice.pairHint':
    'Escanea el código QR que sale en tu otro dispositivo, o pega el enlace que te mandaste.',
  'otherDevice.section': 'Otro dispositivo',
  'otherDevice.open': 'Música en otro dispositivo',
  'otherDevice.setupLink': '¿Ya usas Aske en otro dispositivo?',
  'otherDevice.title': 'Música en otro dispositivo',
  'otherDevice.back': 'Atrás',
  'otherDevice.choose.intro': '¿Cómo quieres tener tu música en este y en tu otro dispositivo?',
  'otherDevice.choose.sync.title': 'Todo sincronizado',
  'otherDevice.choose.sync.desc': 'La misma música en los dos, siempre al día. Usa tu Cloudflare.',
  'otherDevice.choose.lists.title': 'Solo pasar mis listas',
  'otherDevice.choose.lists.desc':
    'Un archivo con tus playlists, sin el audio. El otro dispositivo baja las canciones.',
  'otherDevice.role.title': '¿Cuál es este dispositivo?',
  'otherDevice.role.old': 'Este dispositivo ya tiene mi música',
  'otherDevice.role.new': 'Este es el nuevo',
  'otherDevice.syncOld.cloudflare':
    'Tu música ya está en Cloudflare. En tu otro dispositivo pulsa «¿Ya usas Aske en otro dispositivo?» (o Ajustes, «Mi música y dispositivos», «Música en otro dispositivo»), luego «Todo sincronizado», «Este es el nuevo» y «Conectar con mi otro dispositivo». Ahí escanea este código o pega el enlace. Si el otro dispositivo es un navegador, usa el botón de abajo para escanear el QR que te enseña.',
  'otherDevice.syncOld.drive':
    'Tu música ya está sincronizada. En el otro dispositivo elige Google Drive e inicia sesión con la misma cuenta de Google. No hace falta nada más.',
  'otherDevice.syncOld.device':
    'Tu música está solo en este dispositivo. Para compartirla, primero pásala a tu Cloudflare. Después verás un código para el otro dispositivo.',
  'otherDevice.syncOld.toCloudflare': 'Pasar mi música a Cloudflare',
  'otherDevice.syncOld.needsApp': 'Prepara Cloudflare desde la app de Android.',
  'otherDevice.syncOld.afterSwitch':
    'Tus canciones se quedan en este dispositivo como copia: la encuentras en Ajustes, Mi música y dispositivos, Almacenamiento.',
  'otherDevice.syncNew.intro':
    'En tu otro dispositivo abre este asistente y elige «Este dispositivo ya tiene mi música». Te enseñará un código, o un QR si estás en un navegador.',
  'otherDevice.syncNew.connect': 'Conectar con mi otro dispositivo',
  'otherDevice.syncNew.driveNote':
    '¿Tu música está en Google Drive? Elige Google Drive e inicia sesión con la misma cuenta.',
  'otherDevice.syncNew.driveAction': 'Elegir dónde guardar mi música',
  'otherDevice.listsOld.intro':
    'Guarda un archivo con tus listas. No lleva audio, así que pesa poco. Mándatelo (correo, chat, nube) y ábrelo en el otro dispositivo.',
  'otherDevice.listsNew.settings': 'Abre el archivo con tus listas que te mandaste.',
  'otherDevice.listsNew.setup':
    'Elige ahora dónde guardar tu música; después te pediremos el archivo.',
  'otherDevice.listsNew.setupAction': 'Elegir dónde guardar mi música',
};

export const otherDeviceEu: Record<keyof typeof otherDeviceEn, string> = {
  'otherDevice.pairHint':
    'Eskaneatu zure beste gailuan agertzen den QR kodea, edo itsatsi zeure buruari bidali diozun esteka.',
  'otherDevice.section': 'Beste gailu bat',
  'otherDevice.open': 'Musika beste gailu batean',
  'otherDevice.setupLink': 'Aske beste gailu batean erabiltzen duzu jada?',
  'otherDevice.title': 'Musika beste gailu batean',
  'otherDevice.back': 'Atzera',
  'otherDevice.choose.intro': 'Nola nahi duzu zure musika gailu honetan eta bestean?',
  'otherDevice.choose.sync.title': 'Dena sinkronizatuta',
  'otherDevice.choose.sync.desc':
    'Musika bera bi gailuetan, beti eguneratuta. Zure Cloudflare erabiltzen du.',
  'otherDevice.choose.lists.title': 'Nire zerrendak soilik pasatu',
  'otherDevice.choose.lists.desc':
    'Zure zerrendak dituen fitxategi bat, audiorik gabe. Beste gailuak abestiak jaitsiko ditu.',
  'otherDevice.role.title': 'Zein da gailu hau?',
  'otherDevice.role.old': 'Gailu honek badu nire musika',
  'otherDevice.role.new': 'Hau berria da',
  'otherDevice.syncOld.cloudflare':
    'Zure musika Cloudflaren dago jada. Beste gailuan sakatu "Aske beste gailu batean erabiltzen duzu jada?" (edo Ezarpenak, "Nire musika eta gailuak", "Musika beste gailu batean"), gero "Dena sinkronizatuta", "Hau berria da" eta "Nire beste gailuarekin konektatu". Han eskaneatu kode hau edo itsatsi esteka. Beste gailua nabigatzaile bat bada, erabili beheko botoia berak erakusten duen QRa eskaneatzeko.',
  'otherDevice.syncOld.drive':
    'Zure musika sinkronizatuta dago jada. Beste gailuan aukeratu Google Drive eta hasi saioa Google kontu berarekin. Ez da besterik behar.',
  'otherDevice.syncOld.device':
    'Zure musika gailu honetan bakarrik dago. Partekatzeko, pasa lehenik zure Cloudflarera. Gero kode bat ikusiko duzu beste gailurako.',
  'otherDevice.syncOld.toCloudflare': 'Nire musika Cloudflarera pasatu',
  'otherDevice.syncOld.needsApp': 'Prestatu Cloudflare Androideko aplikaziotik.',
  'otherDevice.syncOld.afterSwitch':
    'Zure abestiak gailu honetan geratzen dira kopia gisa: Ezarpenak, Nire musika eta gailuak, Biltegiratzea atalean aurkituko duzu.',
  'otherDevice.syncNew.intro':
    'Zure beste gailuan ireki laguntzaile hau eta aukeratu "Gailu honek badu nire musika". Kode bat erakutsiko dizu, edo QR bat nabigatzailean bazaude.',
  'otherDevice.syncNew.connect': 'Nire beste gailuarekin konektatu',
  'otherDevice.syncNew.driveNote':
    'Zure musika Google Drive-n dago? Aukeratu Google Drive eta hasi saioa kontu berarekin.',
  'otherDevice.syncNew.driveAction': 'Aukeratu non gorde nire musika',
  'otherDevice.listsOld.intro':
    'Gorde zure zerrendak dituen fitxategi bat. Ez du audiorik, beraz txikia da. Bidali zeure buruari (posta, txata, hodeia) eta ireki beste gailuan.',
  'otherDevice.listsNew.settings': 'Ireki zeure buruari bidali diozun zerrenden fitxategia.',
  'otherDevice.listsNew.setup':
    'Aukeratu orain non gorde zure musika; gero fitxategia eskatuko dizugu.',
  'otherDevice.listsNew.setupAction': 'Aukeratu non gorde nire musika',
};
