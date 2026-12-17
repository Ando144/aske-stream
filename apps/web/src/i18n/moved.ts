/** Notice shown on the web app's previous address. English is the source. */
export const movedEn = {
  'moved.title': 'Aske Stream has a new address',
  'moved.text':
    'Use aske-stream.pages.dev from now on. If you saved music in this browser, it will not show up there: copy it to Cloudflare first, from Settings.',
  'moved.open': 'Go to the new address',
  'moved.dismiss': 'Close this notice',
} as const;

export const movedEs: Record<keyof typeof movedEn, string> = {
  'moved.title': 'Aske Stream tiene dirección nueva',
  'moved.text':
    'A partir de ahora entra en aske-stream.pages.dev. Si has guardado música en este navegador, allí no te saldrá: cópiala antes a Cloudflare, desde Ajustes.',
  'moved.open': 'Ir a la dirección nueva',
  'moved.dismiss': 'Cerrar este aviso',
};

export const movedEu: Record<keyof typeof movedEn, string> = {
  'moved.title': 'Aske Stream-ek helbide berria du',
  'moved.text':
    'Hemendik aurrera sartu aske-stream.pages.dev helbidean. Nabigatzaile honetan musika gorde baduzu, han ez zaizu agertuko: kopiatu lehenago Cloudflare-ra, Ezarpenetatik.',
  'moved.open': 'Joan helbide berrira',
  'moved.dismiss': 'Itxi ohar hau',
};
