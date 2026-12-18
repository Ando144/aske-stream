/** Texts of the "songs that can no longer be opened" repair. English is the source. */
export const repairEn = {
  'repair.banner': '{count} songs cannot be opened. Shall we download them again?',
  'repair.banner.one': '1 song cannot be opened. Shall we download it again?',
  'repair.redownload': 'Download again',
  'repair.dismiss': 'Not now',
  'repair.queued': 'Downloading {count} songs again',
  'repair.queued.one': 'Downloading 1 song again',
  'repair.reimport': '{count} came from files you imported: import them again from Library.',
  'repair.reimport.one': '1 came from a file you imported: import it again from Library.',
  'repair.found': '{count} songs cannot be opened. See it in Download.',
  'repair.found.one': '1 song cannot be opened. See it in Download.',
  'repair.err.serverOutdated':
    'Your Cloudflare server is old. Update it from Settings and try again.',
};

export const repairEs: Record<keyof typeof repairEn, string> = {
  'repair.banner': '{count} canciones no se pueden abrir. ¿Las bajamos otra vez?',
  'repair.banner.one': 'Una canción no se puede abrir. ¿La bajamos otra vez?',
  'repair.redownload': 'Bajar otra vez',
  'repair.dismiss': 'Ahora no',
  'repair.queued': 'Bajando otra vez {count} canciones',
  'repair.queued.one': 'Bajando otra vez 1 canción',
  'repair.reimport':
    '{count} venían de archivos que importaste: vuelve a importarlas desde Biblioteca.',
  'repair.reimport.one':
    '1 venía de un archivo que importaste: vuelve a importarla desde Biblioteca.',
  'repair.found': 'Hay {count} canciones que no se pueden abrir. Míralo en Descargar.',
  'repair.found.one': 'Hay 1 canción que no se puede abrir. Míralo en Descargar.',
  'repair.err.serverOutdated':
    'Tu servidor de Cloudflare es antiguo. Actualízalo desde Ajustes y vuelve a intentarlo.',
};

export const repairEu: Record<keyof typeof repairEn, string> = {
  'repair.banner': '{count} abesti ezin dira ireki. Berriro deskargatu ditzagun?',
  'repair.banner.one': 'Abesti bat ezin da ireki. Berriro deskargatu dezagun?',
  'repair.redownload': 'Deskargatu berriro',
  'repair.dismiss': 'Orain ez',
  'repair.queued': '{count} abesti berriro deskargatzen',
  'repair.queued.one': 'Abesti 1 berriro deskargatzen',
  'repair.reimport':
    '{count} inportatu zenituen fitxategietatik zetozen: inportatu berriro Liburutegitik.',
  'repair.reimport.one':
    '1 inportatu zenuen fitxategi batetik zetorren: inportatu berriro Liburutegitik.',
  'repair.found': '{count} abesti ezin dira ireki. Ikusi Deskargatu atalean.',
  'repair.found.one': 'Abesti 1 ezin da ireki. Ikusi Deskargatu atalean.',
  'repair.err.serverOutdated':
    'Zure Cloudflare zerbitzaria zaharra da. Eguneratu Ezarpenetatik eta saiatu berriro.',
};
