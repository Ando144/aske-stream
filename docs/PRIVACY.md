# Aske Stream: Privacy Policy / Política de privacidad

Last updated / Última actualización: 2026-12-30

Aske Stream is a free, open-source (MIT) music app. Source code:
<https://github.com/Ando144/aske-stream>

## English

**In short: your music stays with you. Aske Stream has no ads and sells nothing. Its small server
(the Hub) only receives information for the optional features you use and, if you accept, anonymous
usage statistics.**

### Where your music is stored

You choose, and you can change it later:

- **This device**: the music never leaves your phone or browser.
- **Your Google Drive**: the music is saved in your own Google account, in a private folder that
  is not shared with anyone.
- **Your own Cloudflare account**: the music is saved in private storage in your own account.
  Only devices you have connected with your key or a one-time code can access it. So that you can
  sign any of them out, your own Cloudflare keeps a list of them: whether it is the app or a
  browser, the system and model or browser name, the name you give it, and when it was connected and
  last used. Closed or unused entries are deleted after about 400 days. Nobody else receives it.

### Google user data

If you choose Google Drive, the app asks for a single permission:
`https://www.googleapis.com/auth/drive.file`.

- It lets the app see and manage **only the files and folders the app itself created**. It cannot
  see the rest of your Drive.
- The app uses it only to save, read, rename and delete your own music and library data in that
  folder, so you can listen to it.
- Your Google data is sent only between your device and Google. It is **not** sent to us or to
  any other server, **not** shared, sold or used for advertising, and **not** used to train AI
  models. No human reads it.
- The use of information received from Google APIs adheres to the
  [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy),
  including the Limited Use requirements.
- You can remove the app's access at any time at <https://myaccount.google.com/permissions>.

### Other services the app talks to

To do what you ask: YouTube (to search and download), the public radio catalogue, the radio
stations you play, GitHub (to check for updates), and your own Google Drive or Cloudflare account.

### New versions (Android app only)

The app asks GitHub (`api.github.com`) whether there is a newer version. It does so when you open
it and, to be able to notify you, once a day with the app closed. GitHub sees your IP address, as
with any web request; nothing else about you is sent.

The daily check happens only while the app is allowed to send notifications and **Tell me about new
versions** is on. You can turn it off in Settings → App (before Android 13 the permission is given
when you install the app, so the check is on unless you turn it off). With it off, the app only
checks while you use it.

### Radio

- **What is playing (Android app only):** while a station plays, the app opens a second short
  connection to that station about every 30 seconds (every 60 with the screen off), reads the song
  title and closes it. The station sees your IP address, as when you listen, and that the request
  comes from Aske Stream. It does not happen with **Data saver** on.
- **Recent stations:** the last ones you heard are kept only on your device. **Clear** on the Radio
  screen deletes them.
- **Popular stations:** to show them, the app asks the catalogue for the country set in your
  browser or phone language, or the one you last chose.
- **Your own stations:** a photo you give them is shrunk on your device and saved with your library,
  wherever you keep it (and in the copies of your lists). It is not sent to us.

### Recap: notices and pictures

- The Recap notification (Android) is prepared on your phone. For it, the app keeps on the phone
  which months have music and the texts of the notification. Nothing is sent. You can turn it off
  in Settings → Recap and privacy.
- The monthly poster and the yearly stories are drawn on your device. A picture leaves it only if
  you share it, through the app you choose.

### Lyrics (LRCLIB)

If "Show lyrics" is on (Settings → Music), when you open a song in the big player the app asks
LRCLIB (lrclib.net), a free lyrics service, for its lyrics. It receives the title, artist, album and
length of the song, and your IP address, as with any web request. Nothing from your account or
library is sent. Lyrics are kept in a local cache on your device. You can turn this off at any time
in Settings.

### Learning what you like (Android app only)

Off until you say yes. It is its own permission, separate from **Usage statistics**: you can accept
either one without the other. The app asks the first time you turn on similar songs, and you can
change your answer in Settings → Music.

- **What is saved, only on your phone:** for each listen or saved suggestion, the song's title,
  artist and internal id, the share of it you listened to, whether it was a suggestion, the date and
  whether you saved it. Radio and podcasts are left out.
- **How long:** 180 days. Older records are deleted when you open the app.
- **Never sent:** not to us, not to the Hub, not to anyone.
- **What it is for:** ordering similar songs and building the daily and weekly mixes.
- **How to turn it off or delete it:** switch off "Learn from what I listen to" (this deletes what
  was learnt), or tap "Start from scratch" to delete it and keep learning.
- **Legal basis:** your consent (GDPR art. 6.1.a).

**With or without that permission**, your phone remembers up to 500 suggested songs that have
already played (title, artist, YouTube id and date), only so they are not suggested again. The list
never leaves the phone and is not used to learn.

**What YouTube sees:** to find similar songs and to prepare the mixes, the app asks YouTube for
songs related to some of yours. For the mixes it does so every day, and it downloads their songs
ahead of time, before you play them. This also happens if you do not accept learning. YouTube sees
those songs and your IP address. You can turn the mixes off in Settings → Music.

### Carrying on after another app (Android app only)

When another app cuts your music, the app checks whether the phone is still playing something else,
to carry on when it stops. It does not find out which app it is or what it plays, needs no extra
permission, and saves and sends nothing about it.

### Study mode with allowed apps (Android app only)

Optional. Study mode works without it: if you choose no apps, it pins the screen, needs none of
these permissions and does not look at your apps. If you choose apps you may keep using, the app
watches which one is in front **only while a study session is running**, and brings you back to
Aske if you open another one.

- **Permissions, which you give in your phone's Settings:**
  - _Usage data access_ (`PACKAGE_USAGE_STATS`): to know which app is in front. Android grants
    wider access to app usage with it, but Aske only reads which app came to the front in the last
    few seconds (the last minute when a session starts).
  - _Display over other apps_ (`SYSTEM_ALERT_WINDOW`): to be able to open Aske again from the
    background, from Android 10 on. Aske draws nothing on top of other apps.
  - A permission Android gives on install (`FOREGROUND_SERVICE_SPECIAL_USE`) keeps that watch
    running during the session, with a notification you can see.
- **To show you the list:** the app reads the name and icon of the apps that have an icon on your
  phone. The full list is not saved.
- **What is saved, only on your phone:** the apps you chose (their internal id and name).
- **What is not:** the app in front is kept in memory only. It is not saved, written to logs or
  sent: not to us, not to the Hub, not in the usage statistics, not to anyone.
- **How to remove it:** untick the apps (or remove them all) and, in your phone's Settings, turn
  off Aske Stream under **Usage data access** and **Display over other apps** (usually in Apps →
  Special app access; it depends on the phone). Removing the app removes everything.

### Android Auto

Android Auto sends nothing to third parties: everything stays between your phone and your car.

### YouTube thumbnails and titles

- Pictures of songs that are **not in your library** (Jam, shared lists, "Send", search results and
  the "Share → Aske Stream" card) are requested **directly from YouTube's image servers** (such as
  `i.ytimg.com`) by your device, without a referrer. YouTube/Google sees your IP address and which
  video is shown, as when you see a thumbnail on its website.
- When you share a YouTube link with the app, the title is requested from YouTube's public oEmbed
  service, which therefore sees your IP address and the video.
- The covers of your library and the amber drawings shown when there is no picture **never leave
  your device**. Friend group statistics do not send YouTube ids.

### Links to YouTube and Spotify

"Share outside Aske" and the page of a shared playlist offer links to YouTube and Spotify. Nothing
is sent to them until you, or the person you send the link to, open or share it. A Spotify link, and
a YouTube link for a song that does not come from YouTube, is a search that carries the song's title
and artist. Once opened, YouTube (Google) and Spotify apply their own privacy policies.

### Aske Hub (shared playlists and Jams)

Only if you use these optional features, the app talks to the Aske Hub, a small server that
**never stores music**:

- **Shared playlists:** the playlist name and the song references (YouTube ids, titles, artists)
  are kept for 90 days and then deleted. Anyone with the link can read them.
- **Jams:** the nicknames you type and the queue are kept only while the Jam lasts (at most 12
  hours). No accounts are needed.
- **Send to phone:** the list of songs (YouTube ids, titles, artists) is kept until the other
  phone receives it, and at most 24 hours. If you send a whole playlist, its name is kept too, for
  the same time. Then it is deleted. It holds no personal name, IP or device data.
- **Connect from my phone:** when a browser shows a QR to connect with your phone, the Hub holds
  an encrypted envelope for at most 5 minutes, until the browser picks it up. Only that browser can
  open it: the Hub cannot read it and keeps no name or device data (as everywhere in the Hub, requests are limited with a daily-salted hash of the IP, never the IP itself).
- **Reading a YouTube playlist:** when you paste the link of a public playlist, the Hub asks YouTube
  for it to show you its songs. It stores nothing about this.
- **Searching YouTube:** if you have no Cloudflare, or your own Cloudflare Worker is old (before
  0.9.5) and you use the web app on a computer, the text you search for goes to the Hub, which asks
  YouTube and sends back the results. It stores nothing about this: no search text, no results.
  (The Android app searches on the phone itself and never uses the Hub for this.)
- **Reading a Spotify playlist:** when you paste the link of a public playlist in the web app, the
  Hub asks Spotify for it on the web app's behalf and stores nothing about this.
- **Abuse limits:** your IP address is used only as a hash with a daily salt, to limit abuse, and
  is never stored in the clear.
- **Friend groups:** see the next section.
- No usage statistics are collected unless you accept them (see **Usage statistics**), apart from
  the listening you choose to share with your groups.

### Friend groups (optional)

If you create or join a group, the Hub stores the group name, your nickname and a hash of a random
key generated on your device. It does not store your email, your name, your IP in the clear or any
music. Other members of the group can see your nickname.

**Group photo and name.** Any member can change them, and the Hub does not record or show who did.
The photo is optional: you pick an image, the app crops it to the centre and shrinks it on your
device, and only that small copy (JPEG, 256 px, at most 100 KB) is uploaded and stored on the Hub.
Do not upload photos of other people without their permission.

- **Who can see it:** the members of the group and anyone who has an invitation code that still
  works. Before joining, that code shows the group name, how many people are in it and the photo.
  Without a code or membership nobody can see it. After the code is renewed, the old one stops
  working.
- **How long it is kept:** until a member removes or replaces it, the group is deleted (also when
  its last member leaves) or the group has no activity for about 180 days. Leaving a group, or
  **Delete all my group data**, does not delete the photo of a group that still has other members.

If you also turn on **Share my listening with my groups** (off by default), the app sends, for each
month, your minutes, plays and your top songs and artists. Only the people in your groups can see
them. Skipped songs, radio and podcasts are never sent. This is a separate permission: it does not turn on
your Recap or the anonymous statistics. While it is on, your listening history is saved on your
device so it can be shared (including any history you kept from an older Recap).

The list of groups shows, for each group, its minutes this month and its top listener. Both are
worked out only from the people who share their listening; people who do not share add nothing and
are never named as top listener. (The initials of some members are shown whether they share or not.)

- **Legal basis:** your explicit consent (GDPR art. 6.1.a). You can withdraw it at any time.
- **Retention:** listening data for the last 12 months; older months are deleted automatically. A
  group with no activity for about 180 days is deleted with its members and shared items. Shared
  playlists and Jams disappear when their link or Jam expires.
- **How to delete it:** turn the switch off (deletes your listening from the Hub and keeps you in
  your groups), leave a group from its screen, or use **Delete all my group data** (leaves every
  group and deletes your listening). A person removed by the group's creator is kept on a ban list
  by key hash until the group is deleted.

### Usage statistics

Off until you accept. A single permission, **Statistics**, turns on two things: the listening Recap
on your device and an anonymous report sent to the Aske Stream Hub.

- **On your device:** which songs you listen to, for how long and which ones you skip (not radio or
  podcasts), and the study sessions you finish. Study sessions are never sent.
- **Basic data sent and stored on the Hub:** the app version, whether it is Android or web, your
  minutes and plays per month, your top songs and artists (titles and names), and how many times
  playing, downloading or saving failed (without song names).
- **Extended data sent and stored on the Hub:**
  - _Features:_ how many times per month you use the radio, podcasts, create a Jam, join a Jam,
    finish a study session (only the count) and download from YouTube.
  - _Listening habits, per month:_ minutes by hour of the day and by day of the week (your local
    time), number of listening sessions, their total and longest duration, and minutes listened
    offline.
  - _Library and settings:_ how many songs and playlists you have (no names), where you keep your
    music (this device, Google Drive and/or Cloudflare), the app language and how many friend
    groups you are in.
  - _Device:_ operating system and its version, phone model (Android only, when available),
    browser and its major version. They are read from what the browser or the app's web view
    reports about itself, and may be empty.
  - _Failures:_ what failed (playing, downloading or saving) and a general cause (offline,
    network, permission, not found, storage full, format or other), with a count per day. Never
    the error message or the song.
- **Data added by the policy update of 2026-12-30, sent and stored on the Hub only if you accept it:**
  - _Day by day:_ for each day (your local date), minutes, number of plays and of skipped songs, and
    minutes listened offline. Never which songs or at what time.
  - _What goes well:_ how many downloads and saves end well, per day and app version.
  - _More features:_ how many times per month you turn on similar songs, save a suggestion, play a
    mix, share outside Aske, use a widget and connect Android Auto.
  - _Set-up:_ how many songs you keep in each place (this device, Google Drive, Cloudflare) and
    offline, the length of the crossfade, and whether the mixes and "learn what I like" are on.
- Never your name, your email or your location.
- **Only after you say yes:** only what you listen to and do after accepting is sent. Any history
  saved before that (from an older Recap or for your friend groups) is not included, and the
  extended data and the data of the update only count from the moment you accept them.
- **If you had already accepted the statistics before this update:** the app tells you that this
  policy has changed. Until you accept, only what you had already accepted is sent. If you choose
  "Turn off the Recap", statistics are turned off, what you sent is deleted from the Hub and your
  history stays only on your device. If you close the notice without answering, nothing changes and
  it comes back after 3 days.
- **Pseudonymous:** the app creates a random key on your device and the Hub stores only a hash of
  it, together with the date of the first and last report.
- **What it is for:** only to see how the app is used, find what fails and decide what to improve.
- **Retention:** monthly figures, listening habits and feature counts for 13 months; day by day
  figures, successful downloads and saves, failure counts and failure causes for 90 days; library, settings and device data until you withdraw your
  permission or for 13 months without use.
- **Legal basis:** your consent (GDPR art. 6.1.a).
- **How to withdraw it and delete what was sent:** turn off the statistics in Settings → Recap and privacy. The app asks the
  Hub to delete what that device sent (if you are offline, as soon as you are back online). The
  history on your device is deleted too, unless you share your listening with your groups or turn
  it off from the notice about this update. You can
  also delete the history from Settings at any time.
- **Sharing with friend groups is a separate permission** (above) and does not turn on this sending.
- **If you had the older Recap on:** it keeps working on your device and nothing is sent until you
  answer the new question. If you answer no, your history stays only on your device (it is not sent
  as statistics) until you delete it or turn Statistics on again.

### Your control

Everything is stored on your device or in your own accounts, so you can delete it whenever you
want. Removing the app, or its access in your Google account, ends all access.

### Contact

Open an issue at <https://github.com/Ando144/aske-stream/issues>.

## Español

**En resumen: tu música se queda contigo. Aske Stream no tiene anuncios y no vende nada. Su
servidor pequeño (el Hub) solo recibe información de las funciones opcionales que uses y, si lo
aceptas, estadísticas de uso anónimas.**

- **Dónde se guarda tu música:** tú eliges. En este dispositivo, en tu propio Google Drive (en una
  carpeta privada que no se comparte) o en tu propia cuenta de Cloudflare.
- **Dispositivos conectados a tu Cloudflare:** para que puedas cerrar la sesión de cualquiera, tu
  propio Cloudflare guarda una lista: si es la app o un navegador, el sistema y el modelo o nombre
  del navegador, el nombre que le pongas y cuándo se conectó y se usó por última vez. Las entradas
  cerradas o sin usar se borran pasados unos 400 días. Nadie más la recibe.
- **Datos de Google:** si eliges Drive, la app pide un único permiso (`drive.file`): ver y
  gestionar **solo los archivos que ella misma ha creado**. No puede ver el resto de tu Drive.
  Los datos van solo entre tu dispositivo y Google: no se envían a nosotros ni a nadie, no se
  comparten, no se venden, no se usan para publicidad ni para entrenar modelos de IA. Puedes
  quitar el acceso cuando quieras en <https://myaccount.google.com/permissions>.
- **Otros servicios:** YouTube (para buscar y descargar), el catálogo público de radios, las
  emisoras que escuchas, GitHub (para buscar actualizaciones) y tu propio Drive o Cloudflare.
- **Versiones nuevas (solo en la app de Android):** la app pregunta a GitHub (`api.github.com`) si
  hay una versión más nueva. Lo hace al abrirla y, para poder avisarte, una vez al día con la app
  cerrada. GitHub ve tu IP, como en toda petición web; no se manda nada más sobre ti. La consulta
  diaria solo se hace si la app tiene permiso para enviar notificaciones y «Avisarme de versiones
  nuevas» está encendido. Puedes apagarlo en Ajustes → Aplicación (antes de Android 13 el permiso
  se concede al instalar, así que la consulta está activa mientras no la apagues). Apagado, la app
  solo mira mientras la usas.
- **Radio:**
  - **Qué canción suena (solo en la app de Android):** mientras suena una emisora, la app abre una
    segunda conexión corta con ella cada 30 segundos más o menos (cada 60 con la pantalla apagada),
    lee el título y la cierra. La emisora ve tu IP, como al escucharla, y que la petición viene de
    Aske Stream. Con **Ahorro de datos** no se hace.
  - **Emisoras recientes:** las últimas que has oído se guardan solo en tu aparato. «Borrar», en la
    pantalla de Radio, las elimina.
  - **Emisoras populares:** para enseñarlas, la app pide al catálogo las del país del idioma de tu
    navegador o móvil, o las del último que elegiste.
  - **Tus emisoras:** la foto que les pongas se reduce en tu aparato y se guarda con tu biblioteca,
    donde la tengas (y en las copias de tus listas). No se nos envía.
- **Recap: avisos e imágenes:** la notificación del Recap (Android) se prepara en tu móvil; para
  ello la app guarda en él qué meses tienen música y los textos del aviso, y no envía nada. Puedes
  apagarla en Ajustes → Recap y privacidad. El póster del mes y las historias del año se dibujan en
  tu aparato: una imagen solo sale de él si la compartes, con la app que elijas.
- **Letras (LRCLIB):** si «Mostrar letras» está activado (Ajustes → Música), al abrir una
  canción en el reproductor grande la app pide la letra a LRCLIB (lrclib.net), un servicio gratuito
  de letras. Recibe el título, el artista, el álbum y la duración, y tu IP, como en toda petición
  web. No se envía nada de tu cuenta ni de tu biblioteca. Las letras se guardan en una caché local
  de tu aparato. Puedes apagarlo cuando quieras en Ajustes.
- **Aprender lo que te gusta (solo en la app de Android):** apagado hasta que digas que sí. Es un
  permiso propio, aparte del de las estadísticas: puedes aceptar uno sin el otro. La app lo pregunta
  la primera vez que enciendes las parecidas y puedes cambiar la respuesta en Ajustes →
  Música.
  - **Qué se guarda, solo en tu móvil:** de cada escucha o sugerida guardada, el título, el artista
    y el identificador interno de la canción, qué porcentaje has escuchado, si era sugerida, la
    fecha y si la guardaste. La radio y los podcasts no cuentan.
  - **Cuánto tiempo:** 180 días. Lo más antiguo se borra al abrir la app.
  - **Nunca se envía:** ni a nosotros, ni al Hub, ni a nadie.
  - **Para qué:** ordenar las parecidas y preparar los mixes diario y semanal.
  - **Cómo apagarlo o borrarlo:** apaga «Aprender de lo que escucho» (borra lo aprendido) o pulsa
    «Empezar de cero» para borrarlo y seguir aprendiendo.
  - **Base legal:** tu consentimiento (RGPD art. 6.1.a).
- **Sugeridas que ya sonaron:** con o sin ese permiso, tu móvil recuerda hasta 500 canciones
  sugeridas que ya han sonado (título, artista, id de YouTube y fecha), solo para no volver a
  sugerirlas. La lista no sale del móvil y no se usa para aprender.
- **Lo que ve YouTube:** para buscar parecidas y preparar los mixes, la app pide a YouTube canciones
  relacionadas con algunas de las tuyas. Para los mixes lo hace cada día, y descarga sus canciones
  por adelantado, antes de que las pongas. Pasa también si no aceptas que aprenda. YouTube ve esas
  canciones y tu IP. Puedes apagar los mixes en Ajustes → Música.
- **Seguir sola tras otra app (solo en la app de Android):** cuando otra app corta tu música, la app
  mira si el móvil sigue reproduciendo otra cosa, para seguir cuando pare. No sabe qué app es ni qué
  suena, no pide ningún permiso nuevo y no guarda ni envía nada de ello.
- **Modo estudio con apps permitidas (solo en la app de Android):** es opcional. El modo estudio
  funciona sin él: si no eliges apps, fija la pantalla, no necesita estos permisos y no mira tus
  apps. Si eliges las apps que puedes seguir usando, la app mira cuál está delante **solo mientras
  dura una sesión de estudio** y te devuelve a Aske si abres otra.
  - **Permisos, que das tú en los Ajustes del móvil:** _Acceso a datos de uso_
    (`PACKAGE_USAGE_STATS`), para saber qué app está delante. Android da con él un acceso más amplio
    al uso de tus apps, pero Aske solo lee qué app ha pasado delante en los últimos segundos (en el
    último minuto al empezar la sesión). _Mostrar sobre otras apps_ (`SYSTEM_ALERT_WINDOW`), para
    poder volver a abrir Aske desde segundo plano a partir de Android 10; Aske no dibuja nada encima
    de otras apps. Otro permiso que Android concede al instalar
    (`FOREGROUND_SERVICE_SPECIAL_USE`) mantiene esa vigilancia durante la sesión, con una
    notificación a la vista.
  - **Para enseñarte la lista:** la app lee el nombre y el icono de las apps de tu móvil que tienen
    icono. La lista completa no se guarda.
  - **Qué se guarda, solo en tu móvil:** las apps que eliges (su identificador interno y su nombre).
  - **Qué no:** la app que está delante solo vive en memoria. No se guarda, no se escribe en el
    registro y no se envía: ni a nosotros, ni al Hub, ni en las estadísticas, ni a nadie.
  - **Cómo quitarlo:** desmarca las apps (o quítalas todas) y, en los Ajustes del móvil, desactiva
    Aske Stream en **Acceso a datos de uso** y en **Mostrar sobre otras apps** (suelen estar en
    Apps → Acceso especial; cambia según el móvil). Desinstalar la app lo borra todo.
- **Android Auto:** no envía nada a terceros: todo queda entre tu móvil y tu coche.
- **Miniaturas y títulos de YouTube:** las imágenes de canciones que **no están en tu biblioteca**
  (Jam, listas compartidas, «Enviar», resultados de búsqueda y la ficha de «Compartir → Aske
  Stream») las pide tu aparato **directamente a los servidores de imágenes de YouTube** (como
  `i.ytimg.com`), sin referer: YouTube/Google ve tu IP y qué vídeo se muestra, como al ver una
  miniatura en su web. Al compartir un enlace de YouTube con la app, el título se pide al oEmbed
  público de YouTube, que ve tu IP y el vídeo. Las portadas de tu biblioteca y los dibujos ámbar
  **no salen de tu aparato**. Las estadísticas de grupos no envían ids de YouTube.
- **Enlaces a YouTube y Spotify:** «Compartir fuera de Aske» y la página de una playlist compartida
  ofrecen enlaces a YouTube y a Spotify. No se les envía nada hasta que tú, o quien reciba el enlace,
  lo abre o lo comparte. El enlace de Spotify, y el de YouTube de una canción que no viene de
  YouTube, es una búsqueda que lleva el título y el artista. Al abrirlos, YouTube (Google) y Spotify
  aplican sus propias políticas de privacidad.
- **Aske Hub (playlists compartidas y Jams):** solo si usas estas funciones opcionales. Es un
  servidor pequeño que **nunca guarda música**. El nombre de la playlist y las referencias de las
  canciones se guardan 90 días y luego se borran; los apodos y la cola de una Jam, solo mientras
  dura (12 horas como mucho). Al enviar canciones a un móvil, la lista (ids de YouTube, títulos y
  artistas) se guarda hasta que el otro móvil la recibe, y 24 horas como mucho; si envías una
  playlist entera, su nombre se guarda el mismo tiempo; luego se borra, y no lleva nombre de
  persona, IP ni datos del dispositivo. Al pegar el enlace de una playlist pública, el Hub se la
  pide a YouTube para enseñarte sus canciones y no guarda nada de eso. Si buscas música en la web
  de un ordenador y no tienes Cloudflare, o tu Cloudflare es antiguo (anterior a la versión 0.9.5),
  el texto que buscas pasa por el Hub, que se lo pide a YouTube y te devuelve los resultados; no
  guarda ni lo que buscas ni lo que sale. La app de Android busca en el propio móvil y no usa el
  Hub para esto. Si pegas en la web el enlace
  de una playlist pública de Spotify, el Hub se la pide a Spotify en nombre de la web y no guarda
  nada de eso. Tu IP se usa únicamente como hash con sal diaria para limitar
  abusos, nunca en claro. No se recogen estadísticas de uso salvo que las aceptes (ver abajo), aparte
  de las escuchas que tú decidas compartir con tus grupos.
- **Grupos de amigos (opcional):** si creas un grupo o entras en uno, el Hub guarda el nombre del
  grupo, tu apodo y un hash de una clave aleatoria de tu dispositivo (no tu email, ni tu nombre, ni
  tu IP en claro, ni música); los demás miembros ven tu apodo. Si además activas «Compartir mis
  escuchas con mis grupos» (apagado por defecto), se envían, por cada mes, tus minutos, tus
  reproducciones y tus tops de canciones y artistas, y solo los ve la gente de tus grupos. Nunca se
  envían canciones saltadas, radio ni podcasts. Es un permiso aparte: no activa tu Recap ni las
  estadísticas anónimas. Mientras está activo, tu historial se guarda en tu dispositivo para poder
  compartirlo (incluido el que conserves de un Recap antiguo). **Base legal:** tu consentimiento explícito, que puedes retirar cuando quieras.
  **Plazos:** escuchas de los últimos 12 meses (lo anterior se borra solo); un grupo sin actividad
  durante unos 180 días se borra con sus miembros y lo compartido. **Cómo borrarlo:** apaga el
  interruptor (borra tus escuchas del Hub y sigues en tus grupos), sal del grupo, o pulsa «Borrar
  todos mis datos de grupos» (sales de todos y se borran tus escuchas). A quien expulsa el creador
  se le guarda un veto (hash de la clave) hasta que se borra el grupo.
- **Foto y nombre del grupo:** cualquier miembro puede cambiarlos y el Hub no guarda ni enseña
  quién lo ha hecho. La foto es opcional: la app la recorta por el centro y la reduce en tu
  dispositivo, y solo esa copia pequeña (JPEG de 256 px, 100 KB como mucho) se sube y se guarda en
  el Hub. No subas fotos de otras personas sin su permiso. **Quién la ve:** los miembros del grupo
  y quien tenga un código de invitación que siga valiendo (antes de entrar, ese código enseña el
  nombre del grupo, cuántas personas hay y la foto); sin código ni ser miembro no la ve nadie, y al
  renovar el código el anterior deja de servir. **Cuánto dura:** hasta que un miembro la quita o la
  cambia, se borra el grupo (también cuando sale su último miembro) o pasan unos 180 días sin
  actividad. Salir de un grupo, o «Borrar todos mis datos de grupos», no borra la foto de un grupo
  en el que sigue habiendo gente.
- **Resumen en la lista de grupos:** los minutos del mes y «quién más escucha» salen solo de quienes
  comparten sus escuchas; quien no comparte no suma nada ni aparece como quien más escucha. (Las
  iniciales de algunos miembros se ven compartan o no.)
- **Estadísticas de uso (apagadas hasta que aceptes):** un solo permiso activa dos cosas, el Recap
  en tu dispositivo y un envío anónimo al Hub de Aske Stream.
  - **En tu dispositivo:** qué canciones escuchas, cuánto tiempo y cuáles saltas (no radio ni
    podcasts), y las sesiones de estudio que terminas. Las sesiones de estudio nunca se envían.
  - **Datos básicos que se envían y se guardan en el Hub:** la versión de la app, si es Android o
    web, tus minutos y reproducciones por mes, lo que más escuchas (títulos y artistas) y cuántas
    veces ha fallado reproducir, descargar o guardar (sin nombres de canciones).
  - **Datos ampliados que se envían y se guardan en el Hub:**
    - _Funciones:_ cuántas veces al mes usas la radio, los podcasts, creas una Jam, te unes a una,
      terminas una sesión de estudio (solo el número) y descargas de YouTube.
    - _Hábitos de escucha, por mes:_ minutos por hora del día y por día de la semana (tu hora
      local), número de sesiones de escucha, su duración total y la más larga, y minutos
      escuchados sin conexión.
    - _Biblioteca y ajustes:_ cuántas canciones y playlists tienes (sin nombres), dónde guardas la
      música (este dispositivo, Google Drive y/o Cloudflare), el idioma de la app y en cuántos
      grupos de amigos estás.
    - _Dispositivo:_ sistema operativo y su versión (por ejemplo, la de Android), modelo del móvil
      (solo Android, si está disponible), navegador y su versión mayor. Salen de lo que el
      navegador o la vista web de la app dice de sí mismo, y pueden ir vacíos.
    - _Fallos:_ qué ha fallado (reproducir, descargar o guardar) y una causa general (sin
      conexión, red, permiso, no encontrado, almacenamiento lleno, formato u otra), con un
      contador por día. Nunca el mensaje de error ni la canción.
  - **Datos que añade la actualización del 2026-12-30, que se envían y se guardan en el Hub solo si la
    aceptas:**
    - _Día a día:_ de cada día (tu fecha local), minutos, número de reproducciones y de canciones
      saltadas, y minutos escuchados sin conexión. Nunca qué canciones ni a qué hora.
    - _Lo que sale bien:_ cuántas descargas y guardados terminan bien, por día y versión de la app.
    - _Más funciones:_ cuántas veces al mes enciendes las parecidas, guardas una recomendada, pones
      un mix, compartes fuera de Aske, usas un widget y conectas Android Auto.
    - _Configuración:_ cuántas canciones guardas en cada sitio (este dispositivo, Google Drive,
      Cloudflare) y sin conexión, los segundos de transición, y si tienes encendidos los mixes y
      «aprender lo que te gusta».
  - Nunca tu nombre, tu correo ni tu ubicación.
  - **Solo lo posterior al sí:** solo se envía lo que escuches y hagas después de aceptar. El
    historial guardado antes (de un Recap antiguo o para tus grupos de amigos) no se incluye, y
    los datos ampliados y los de la actualización solo cuentan desde que los aceptas.
  - **Si ya habías aceptado las estadísticas antes de esta actualización:** la app te avisa de que
    esta política ha cambiado. Mientras no aceptes, solo se envía lo que ya habías aceptado. Si
    eliges «Apagar el Recap», se apagan las estadísticas, se borra del Hub lo que enviaste y tu
    historial se queda solo en tu dispositivo. Si cierras el aviso sin responder, nada cambia y
    vuelve a los 3 días.
  - **Con seudónimo:** la app crea una clave aleatoria en tu dispositivo y el Hub guarda solo un
    hash de esa clave, con la fecha del primer y del último envío.
  - **Para qué sirven:** solo para ver cómo se usa la app, encontrar lo que falla y decidir qué
    mejorar.
  - **Plazos:** las cifras mensuales, los hábitos de escucha y los contadores de funciones, 13
    meses; las cifras por día, las descargas y guardados que salen bien y los contadores y causas
    de fallos, 90 días; la biblioteca, los ajustes y el
    dispositivo, hasta que retires el permiso o pasen 13 meses sin uso.
  - **Base legal:** tu consentimiento (RGPD art. 6.1.a).
  - **Cómo retirarlo y borrar lo enviado:** apaga las estadísticas en Ajustes → Recap y privacidad. La app le pide al Hub que
    borre lo que envió ese dispositivo (sin conexión, en cuanto vuelva). También se borra el
    historial de tu dispositivo, salvo que compartas tus escuchas con tus grupos o lo apagues desde
    el aviso de esta actualización. Puedes borrar el
    historial desde Ajustes cuando quieras.
  - **Compartir con grupos es un permiso aparte** y no activa este envío.
  - **Si tenías el Recap antiguo encendido:** sigue funcionando en tu dispositivo y no se envía nada
    hasta que respondas a la pregunta nueva. Si dices que no, tu historial se queda solo en tu móvil
    (no se envía como estadísticas) hasta que lo borres o vuelvas a activar el permiso.
- **Contacto:** abre una incidencia en <https://github.com/Ando144/aske-stream/issues>.
