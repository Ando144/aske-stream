/** Texts for keeping a playlist's songs out of the main library. English is the source. */
export const libraryScopeEn = {
  'scope.hide': 'Take out of the main library',
  'scope.show': 'Put back in the main library',
  'scope.hideHint': 'Its songs will only show up in this playlist and in search.',
  'scope.badge': 'Out of the library',
  'scope.hiddenToast':
    'The songs in "{name}" no longer show up in Songs or in shuffle. They are still here and in search.',
  'scope.shownToast': 'The songs in "{name}" are back in the library.',
};

export const libraryScopeEs: Record<keyof typeof libraryScopeEn, string> = {
  'scope.hide': 'Sacar de la biblioteca principal',
  'scope.show': 'Volver a la biblioteca principal',
  'scope.hideHint': 'Sus canciones solo saldrán en esta playlist y en el buscador.',
  'scope.badge': 'Fuera de la biblioteca',
  'scope.hiddenToast':
    'Las canciones de "{name}" ya no salen en Canciones ni en el aleatorio. Siguen aquí y en el buscador.',
  'scope.shownToast': 'Las canciones de "{name}" vuelven a la biblioteca.',
};

export const libraryScopeEu: Record<keyof typeof libraryScopeEn, string> = {
  'scope.hide': 'Atera liburutegi nagusitik',
  'scope.show': 'Itzuli liburutegi nagusira',
  'scope.hideHint': 'Bere abestiak zerrenda honetan eta bilatzailean bakarrik agertuko dira.',
  'scope.badge': 'Liburutegitik kanpo',
  'scope.hiddenToast':
    '"{name}" zerrendako abestiak ez dira jada Abestiak atalean ezta ausazkoan agertzen. Hemen eta bilatzailean jarraitzen dute.',
  'scope.shownToast': '"{name}" zerrendako abestiak liburutegira itzuli dira.',
};
