/** Text for a new version that this phone's Android cannot install. English is the source. */
export const updateAndroidEn = {
  'update.needsAndroid':
    'There is a new version ({version}), but it needs Android {min} or later and this phone has Android {current}. You can keep using this one: your music stays as it is.',
} as const;

export const updateAndroidEs: Record<keyof typeof updateAndroidEn, string> = {
  'update.needsAndroid':
    'Hay una versión nueva ({version}), pero necesita Android {min} o posterior y este móvil tiene Android {current}. Puedes seguir usando esta: tu música se queda como está.',
};

export const updateAndroidEu: Record<keyof typeof updateAndroidEn, string> = {
  'update.needsAndroid':
    'Bertsio berri bat dago ({version}), baina Android {min} edo berriagoa behar du eta mugikor honek Android {current} du. Hau erabiltzen jarrai dezakezu: zure musika dagoen bezala geratzen da.',
};
