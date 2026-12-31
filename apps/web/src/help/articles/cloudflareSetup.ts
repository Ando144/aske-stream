import type { HelpArticle } from './types';

export const cloudflareSetupArticles: HelpArticle[] = [
  {
    id: 'cloudflare-setup',
    section: 'cloudflare',
    title: {
      es: 'Montar tu Cloudflare desde la app, paso a paso',
      en: 'Setting up your Cloudflare from the app, step by step',
      eu: 'Zure Cloudflare aplikaziotik prestatu, urratsez urrats',
    },
    body: {
      es: `La app puede montar tu Aske Stream en Cloudflare por ti, sin ordenador y sin escribir comandos. Dura unos 10 minutos y solo se hace una vez.

1. **Empieza el asistente.** En la pantalla de vincular tu dispositivo, pulsa el enlace **¿Aún no tienes tu Cloudflare? Móntalo ahora** y luego **Empezar**.
2. **Crea tu cuenta gratis.** Pulsa **Abrir Cloudflare**, crea la cuenta y confirma el correo que te mandan. Al volver a la app, pulsa **Ya tengo cuenta**.
3. **Activa el almacenamiento (R2).** Pulsa **Abrir almacenamiento de Cloudflare** y activa R2 en la página que se abre. Pide una tarjeta, pero no cobra nada dentro del plan gratuito. Al volver, pulsa **Hecho, continuar**.
4. **Crea la llave temporal (el token).** Primero pulsa **Entrar en Cloudflare**, inicia sesión y, cuando veas tu panel, vuelve a la app (si acabas de crear la cuenta, seguramente ya has entrado). Después pulsa **Abrir la página de la llave**: se abre Cloudflare con los permisos ya marcados. Pulsa **Continuar al resumen**, después **Crear token** y **Copiar**. Si la página no termina de cargar, mira [[cloudflare-stuck|Cloudflare se queda cargando]].
5. Vuelve a la app, **pega la llave** y pulsa **Comprobar y continuar**. Mira [[cloudflare-token|El token de Cloudflare: qué es y cómo borrarlo]]. Si tu llave sirve para varias cuentas, la app te pregunta cuál usar.
6. **Elige el nombre** de tu servidor. La app propone uno como **aske-xxxx**; puedes cambiarlo. Pulsa **Crear mi servidor**.
7. Espera mientras la app lo monta todo y no la cierres. Cuando salga **Todo listo**, ya estás dentro; pulsa **Terminar**.

Si el servidor tarda en responder tras crearlo, es normal (puede tardar unos minutos). Pulsa **Comprobar otra vez**: no se vuelve a subir nada.

**Si ya tenías un Aske Stream** en esa cuenta, la app te avisa antes de seguir: montarlo de nuevo crea una clave nueva y los demás dispositivos tendrán que vincularse otra vez (la música no se borra). Mira [[link-device|Vincular otro dispositivo con un QR o un código]].

**Errores frecuentes:** «R2 no está activado» (haz el paso 3 o pulsa **Activar el almacenamiento**), «falta un permiso» (crea el token con el botón de la app, sin quitar permisos), «esa dirección ya existe» (prueba otra).`,
      en: `The app can set up your Aske Stream on Cloudflare for you, with no computer and no commands. It takes about 10 minutes and is done only once.

1. **Start the assistant.** On the screen for linking your device, tap the link **Do not have your Cloudflare yet? Set it up now** and then **Start**.
2. **Create your free account.** Tap **Open Cloudflare**, create the account and confirm the email they send you. When you are back in the app, tap **I already have an account**.
3. **Turn on storage (R2).** Tap **Open Cloudflare storage** and turn on R2 on the page that opens. It asks for a card but charges nothing within the free plan. When you are back, tap **Done, continue**.
4. **Create the temporary key (the token).** First tap **Sign in to Cloudflare**, sign in and, when you see your dashboard, come back to the app (if you have just created the account, you are probably signed in already). Then tap **Open the key page**: Cloudflare opens with the permissions already ticked. Tap **Continue to summary**, then **Create token** and **Copy**. If the page never finishes loading, see [[cloudflare-stuck|Cloudflare keeps loading]].
5. Go back to the app, **paste the key** and tap **Check and continue**. See [[cloudflare-token|The Cloudflare token: what it is and how to delete it]]. If your key works for several accounts, the app asks which one to use.
6. **Choose the name** of your server. The app suggests one like **aske-xxxx**; you can change it. Tap **Create my server**.
7. Wait while the app sets everything up and do not close it. When **All ready** appears, you are in; tap **Finish**.

If the server is slow to answer after creation, that is normal (it can take a few minutes). Tap **Check again**: nothing is uploaded again.

**If you already had an Aske Stream** in that account, the app warns you before going on: setting it up again creates a new key and your other devices will have to link again (the music is not deleted). See [[link-device|Linking another device with a QR or a code]].

**Common errors:** “R2 is not enabled” (do step 3 or tap **Turn on storage**), “a permission is missing” (create the token with the app’s button, without removing permissions), “that address already exists” (try another).`,
      eu: `Aplikazioak zure Aske Stream Cloudflaren prestatu dezake zuretzat, ordenagailurik eta komandorik gabe. 10 minutu inguru behar ditu eta behin bakarrik egiten da.

1. **Hasi laguntzailea.** Zure gailua lotzeko pantailan, sakatu **Oraindik ez duzu zure Cloudflare? Ezarri orain** esteka eta gero **Hasi**.
2. **Sortu doako kontua.** Sakatu **Ireki Cloudflare**, sortu kontua eta berretsi bidaltzen dizuten posta. Aplikaziora itzultzean, sakatu **Badut kontua**.
3. **Aktibatu biltegiratzea (R2).** Sakatu **Ireki Cloudflare-ren biltegiratzea** eta aktibatu R2 irekitzen den orrian. Txartel bat eskatzen du, baina ez du ezer kobratzen doako planaren barruan. Itzultzean, sakatu **Eginda, jarraitu**.
4. **Sortu aldi baterako gakoa (tokena).** Lehenik sakatu **Sartu Cloudflaren**, hasi saioa eta, zure panela ikustean, itzuli aplikaziora (kontua sortu berri baduzu, ziurrenik barruan zaude jada). Gero sakatu **Ireki gakoaren orria**: Cloudflare irekitzen da baimenak dagoeneko markatuta dituela. Sakatu **Continue to summary**, gero **Create token** eta **Copy**. Orria kargatzen amaitzen ez bada, ikusi [[cloudflare-stuck|Cloudflare kargatzen geratzen da]].
5. Itzuli aplikaziora, **itsatsi gakoa** eta sakatu **Egiaztatu eta jarraitu**. Ikusi [[cloudflare-token|Cloudflareren tokena: zer den eta nola ezabatu]]. Zure gakoak kontu bat baino gehiagorekin balio badu, aplikazioak galdetuko dizu zein erabili.
6. **Aukeratu izena** zure zerbitzariarentzat. Aplikazioak **aske-xxxx** bezalako bat proposatzen du; alda dezakezu. Sakatu **Sortu nire zerbitzaria**.
7. Itxaron aplikazioak dena ezartzen duen bitartean eta ez itxi. **Dena prest** agertzen denean, barruan zaude; sakatu **Amaitu**.

Zerbitzariak sortu ondoren erantzuteko denbora hartzen badu, normala da (minutu batzuk behar ditzake). Sakatu **Egiaztatu berriro**: ez da ezer berriz igotzen.

**Kontu horretan dagoeneko Aske Stream bat bazenuen**, aplikazioak abisatzen dizu jarraitu aurretik: berriz prestatzeak gako berri bat sortzen du eta gainerako gailuak berriz lotu beharko dira (musika ez da ezabatzen). Ikusi [[link-device|Beste gailu bat QR edo kode batekin lotu]].

**Ohiko akatsak:** «R2 ez dago aktibatuta» (egin 3. urratsa edo sakatu **Aktibatu biltegiratzea**), «baimen bat falta da» (sortu tokena aplikazioaren botoiarekin, baimenak kendu gabe), «helbide hori badago» (probatu beste bat).`,
    },
  },
  {
    id: 'cloudflare-token',
    section: 'cloudflare',
    title: {
      es: 'El token de Cloudflare: qué es y cómo borrarlo',
      en: 'The Cloudflare token: what it is and how to delete it',
      eu: 'Cloudflareren tokena: zer den eta nola ezabatu',
    },
    body: {
      es: `El token es una contraseña especial que deja a la app preparar cosas en tu cuenta de Cloudflare sin darle tu contraseña de verdad.

**Qué permisos tiene** (los marca solo el enlace de la app):
- Editar **Workers** (para subir tu servidor).
- Editar **D1** (la base de datos de tu biblioteca).
- Editar **R2** (donde se guarda la música).
- Leer los datos de la cuenta (para saber cuál es tu cuenta).

**La app no lo guarda.** Solo lo usa mientras montas o actualizas tu servidor y se olvida al cerrar la pantalla. No sale de tu móvil salvo hacia Cloudflare. Cada vez que quieras actualizar, tendrás que crear o pegar uno.

**Cómo borrarlo cuando termines:**
1. Entra en dash.cloudflare.com y ve a **Mi perfil → Tokens de API**.
2. Busca el token (lleva el nombre que le diste al crearlo) y pulsa **Eliminar**.

Borrarlo es seguro: tu música y tu Aske Stream siguen funcionando. Solo hará falta uno nuevo para la próxima actualización. Mira [[cloudflare-update|Actualizar tu Cloudflare]].

Si crees que alguien lo ha visto, bórralo ya.

Si la página de Cloudflare no termina de cargar, mira [[cloudflare-stuck|Cloudflare se queda cargando]].`,
      en: `The token is a special password that lets the app prepare things in your Cloudflare account without giving it your real password.

**What permissions it has** (the app’s link ticks them for you):
- Edit **Workers** (to upload your server).
- Edit **D1** (your library’s database).
- Edit **R2** (where the music is stored).
- Read account details (to know which account is yours).

**The app does not save it.** It only uses it while you set up or update your server and forgets it when you close the screen. It never leaves your phone except to go to Cloudflare. Each time you want to update, you will need to create or paste one.

**How to delete it when you finish:**
1. Go to dash.cloudflare.com and open **My Profile → API Tokens**.
2. Find the token (it has the name you gave it) and tap **Delete**.

Deleting it is safe: your music and your Aske Stream keep working. You will just need a new one for the next update. See [[cloudflare-update|Updating your Cloudflare]].

If you think someone has seen it, delete it right away.

If the Cloudflare page never finishes loading, see [[cloudflare-stuck|Cloudflare keeps loading]].`,
      eu: `Tokena pasahitz berezi bat da: aplikazioari uzten dio zure Cloudflare kontuan gauzak prestatzen, zure benetako pasahitza eman gabe.

**Zer baimen dituen** (aplikazioaren estekak berak markatzen ditu):
- **Workers** editatu (zure zerbitzaria igotzeko).
- **D1** editatu (zure liburutegiaren datu-basea).
- **R2** editatu (musika gordetzen den lekua).
- Kontuaren datuak irakurri (zein den zure kontua jakiteko).

**Aplikazioak ez du gordetzen.** Zerbitzaria prestatzen edo eguneratzen duzun bitartean bakarrik erabiltzen du, eta pantaila ixten duzunean ahazten du. Ez da zure mugikorretik ateratzen, Cloudflarera joateko ez bada. Eguneratu nahi duzun bakoitzean, bat sortu edo itsatsi beharko duzu.

**Nola ezabatu amaitzean:**
1. Sartu dash.cloudflare.com webgunean eta ireki **My Profile → API Tokens**.
2. Bilatu tokena (sortzean eman diozun izena du) eta sakatu **Delete**.

Ezabatzea segurua da: zure musikak eta Aske Streamek funtzionatzen jarraitzen dute. Hurrengo eguneraketarako berri bat behar duzu bakarrik. Ikusi [[cloudflare-update|Zure Cloudflare eguneratu]].

Norbaitek ikusi duela uste baduzu, ezabatu berehala.

Cloudflareren orria kargatzen amaitzen ez bada, ikusi [[cloudflare-stuck|Cloudflare kargatzen geratzen da]].`,
    },
  },
  {
    id: 'cloudflare-update',
    section: 'cloudflare',
    title: {
      es: 'Actualizar tu Cloudflare',
      en: 'Updating your Cloudflare',
      eu: 'Zure Cloudflare eguneratu',
    },
    body: {
      es: `Cuando sale una versión nueva de la app, tu servidor de Cloudflare puede quedarse con la versión antigua. Algunas funciones nuevas (por ejemplo, fijar playlists) no funcionan hasta que lo actualices.

**Cuándo hace falta:** cuando la app te lo avisa con un cartel («Tu servidor necesita una actualización para algunas funciones nuevas.») o en **Ajustes → Mi música y dispositivos → Tu servidor**, donde siempre se ve si está al día. El cartel solo sale si a tu servidor le falta alguna función; se cierra con **Cerrar** y no vuelve hasta que falte algo nuevo. Mira [[cloudflare-old|Tu servidor no tiene las novedades]].

**Cómo se hace:**
1. Pulsa **Abrir Ajustes** en el cartel y, en **Tu servidor**, pulsa **Actualizar**.
2. Pulsa **Entrar en Cloudflare**, inicia sesión y, cuando veas tu panel, vuelve a la app. Después pulsa **Abrir la página de la llave**, crea la llave temporal, cópiala y pégala en la app (mira [[cloudflare-token|El token de Cloudflare: qué es y cómo borrarlo]]). Si la página no termina de cargar, mira [[cloudflare-stuck|Cloudflare se queda cargando]].
3. Espera a que termine. Tu música, playlists y claves no se tocan, y los demás dispositivos siguen conectados.

Si prefieres hacerlo desde un ordenador, sigue la [guía de instalación](https://github.com/Ando144/aske-stream/blob/main/docs/deployment.md): el apartado **Updating** sigue valiendo.

Si algo falla, no pierdes nada: pulsa **Intentarlo de nuevo** (o **Crear la llave otra vez** si el problema es la llave).`,
      en: `When a new version of the app comes out, your Cloudflare server may stay on the old version. Some new features (for example, pinning playlists) do not work until you update it.

**When it is needed:** when the app tells you with a banner (“Your server needs an update for some new features.”) or in **Settings → My music and devices → Your server**, where you can always see whether it is up to date. The banner only appears if your server is missing a feature; close it with **Close** and it does not come back until something new is missing. See [[cloudflare-old|Your server is missing the new features]].

**How to do it:**
1. Tap **Open Settings** on the banner and, under **Your server**, tap **Update**.
2. Tap **Sign in to Cloudflare**, sign in and, when you see your dashboard, come back to the app. Then tap **Open the key page**, create the temporary key, copy it and paste it in the app (see [[cloudflare-token|The Cloudflare token: what it is and how to delete it]]). If the page never finishes loading, see [[cloudflare-stuck|Cloudflare keeps loading]].
3. Wait until it finishes. Your music, playlists and keys are untouched, and your other devices stay connected.

If you prefer to do it from a computer, follow the [installation guide](https://github.com/Ando144/aske-stream/blob/main/docs/deployment.md): its **Updating** section still works.

If something fails you lose nothing: tap **Try again** (or **Create the key again** if the problem is the key).`,
      eu: `Aplikazioaren bertsio berri bat ateratzen denean, zure Cloudflare zerbitzariak bertsio zaharrean gera daiteke. Funtzio berri batzuek (adibidez, zerrendak finkatzeak) ez dute funtzionatzen eguneratu arte.

**Noiz behar den:** aplikazioak kartel batekin abisatzen dizunean («Zure zerbitzariak eguneraketa behar du funtzio berri batzuetarako.») edo **Ezarpenak → Nire musika eta gailuak → Zure zerbitzaria** atalean, non beti ikusten den eguneratuta dagoen. Kartela zure zerbitzariari funtzioren bat falta zaionean bakarrik agertzen da; **Itxi** botoiarekin ixten da eta ez da itzultzen zerbait berria falta den arte. Ikusi [[cloudflare-old|Zure zerbitzariak ez ditu berrikuntzak]].

**Nola egiten den:**
1. Sakatu **Ireki Ezarpenak** kartelean eta, **Zure zerbitzaria** atalean, sakatu **Eguneratu**.
2. Sakatu **Sartu Cloudflaren**, hasi saioa eta, zure panela ikustean, itzuli aplikaziora. Gero sakatu **Ireki gakoaren orria**, sortu aldi baterako gakoa, kopiatu eta itsatsi aplikazioan (ikusi [[cloudflare-token|Cloudflareren tokena: zer den eta nola ezabatu]]). Orria kargatzen amaitzen ez bada, ikusi [[cloudflare-stuck|Cloudflare kargatzen geratzen da]].
3. Itxaron amaitu arte. Zure musika, zerrendak eta gakoak ez dira ukitzen, eta gainerako gailuak konektatuta jarraitzen dute.

Ordenagailu batetik egitea nahiago baduzu, jarraitu [instalazio-gida](https://github.com/Ando144/aske-stream/blob/main/docs/deployment.md): **Updating** atalak balio du oraindik.

Zerbaitek huts egiten badu, ez duzu ezer galtzen: sakatu **Saiatu berriro** (edo **Sortu gakoa berriro**, arazoa gakoa bada).`,
    },
  },
  {
    id: 'cloudflare-old',
    section: 'cloudflare',
    title: {
      es: 'Tu servidor no tiene las novedades',
      en: 'Your server is missing the new features',
      eu: 'Zure zerbitzariak ez ditu berrikuntzak',
    },
    body: {
      es: `Si tu servidor de Cloudflare no se ha actualizado, la app esconde lo que no podría hacer, para que no veas botones que fallan. No has hecho nada mal y no se pierde nada.

**Hasta que lo actualices, no aparece:**
- Sacar una playlist de la biblioteca principal.
- Bajar otra vez las canciones que se han roto.
- Guardar canciones de SoundCloud y Bandcamp. Si pegas o compartes un enlace de esos sitios, la tarjeta no ofrece **Descargar** y te dice que hay que actualizar.
- Conectar otro móvil o un navegador con un QR.
- Ver tus dispositivos conectados y cerrar su sesión.
- Si cancelas una descarga mientras se guarda, la canción puede quedarse en tu música.

**Sigue funcionando:** tu música, tus playlists, la radio, enviar al móvil y todo lo demás.

**«Cargar más» en el ordenador:** mientras tu servidor sea antiguo, la búsqueda de canciones y vídeos pide los resultados a través de Aske Hub, que no guarda nada tuyo. Mira [[privacy|Privacidad]] para saber qué se envía.

**Cómo avisa la app:** un cartel arriba, una sola vez por cada novedad, y el detalle en **Ajustes → Mi música y dispositivos → Tu servidor**. Para actualizar, mira [[cloudflare-update|Actualizar tu Cloudflare]]. En el ordenador, la actualización se hace desde la app Android.`,
      en: `If your Cloudflare server has not been updated, the app hides what it could not do, so you do not see buttons that fail. You did nothing wrong and nothing is lost.

**Until you update it, these do not appear:**
- Taking a playlist out of the main library.
- Downloading again the songs that got broken.
- Saving songs from SoundCloud and Bandcamp. If you paste or share a link from those sites, the card does not offer **Download** and tells you the server needs an update.
- Connecting another phone or a browser with a QR code.
- Seeing your connected devices and signing them out.
- If you cancel a download while it is being saved, the song may stay in your music.

**Keeps working:** your music, your playlists, the radio, sending to your phone and everything else.

**“Load more” on the computer:** while your server is old, the search for songs and videos asks for results through Aske Hub, which stores nothing of yours. See [[privacy|Privacy]] to know what is sent.

**How the app tells you:** a banner at the top, once for each new thing, and the details in **Settings → My music and devices → Your server**. To update, see [[cloudflare-update|Updating your Cloudflare]]. On a computer, the update is done from the Android app.`,
      eu: `Zure Cloudflare zerbitzaria eguneratu gabe badago, aplikazioak egin ezin duena ezkutatzen du, huts egiten duten botoirik ez ikusteko. Ez duzu ezer gaizki egin eta ez da ezer galtzen.

**Eguneratu arte, ez dira agertzen:**
- Zerrenda bat liburutegi nagusitik ateratzea.
- Hautsi diren abestiak berriro deskargatzea.
- SoundCloud eta Bandcampeko abestiak gordetzea. Gune horietako esteka bat itsasten edo partekatzen baduzu, txartelak ez du **Deskargatu** eskaintzen eta zerbitzaria eguneratu behar dela esaten dizu.
- Beste mugikor bat edo nabigatzaile bat QR batekin konektatzea.
- Konektatutako gailuak ikustea eta haien saioa ixtea.
- Deskarga bat gordetzen ari den bitartean bertan behera uzten baduzu, abestia zure musikan gera daiteke.

**Funtzionatzen jarraitzen du:** zure musikak, zerrendek, irratiak, mugikorrera bidaltzeak eta gainerako guztiak.

**«Kargatu gehiago» ordenagailuan:** zure zerbitzaria zaharra den bitartean, abestien eta bideoen bilaketak emaitzak Aske Hub bidez eskatzen ditu; Hubek ez du zurea ezer gordetzen. Ikusi [[privacy|Pribatutasuna]] zer bidaltzen den jakiteko.

**Aplikazioak nola abisatzen duen:** goiko kartel bat, berrikuntza bakoitzeko behin, eta xehetasunak **Ezarpenak → Nire musika eta gailuak → Zure zerbitzaria** atalean. Eguneratzeko, ikusi [[cloudflare-update|Zure Cloudflare eguneratu]]. Ordenagailuan, eguneraketa Android aplikaziotik egiten da.`,
    },
  },
  {
    id: 'cloudflare-stuck',
    section: 'cloudflare',
    title: {
      es: 'Cloudflare se queda cargando o dice "Rate limit exceeded"',
      en: 'Cloudflare keeps loading or says "Rate limit exceeded"',
      eu: 'Cloudflare kargatzen geratzen da edo "Rate limit exceeded" dio',
    },
    body: {
      es: `A veces la página de Cloudflare se recarga sola una y otra vez, y puede acabar diciendo «Rate limit exceeded» (que ha recibido demasiados intentos seguidos). No has hecho nada mal, y tu cuenta y tu música están bien.

**Qué hacer:**
1. Cierra esa página para que deje de recargarse.
2. Si salió «Rate limit exceeded», inténtalo más tarde y no insistas mientras tanto.
3. Vuelve a la app, pulsa **Entrar en Cloudflare** e inicia sesión. Cuando veas tu panel de Cloudflare, vuelve a la app.
4. Pulsa **Abrir la página de la llave**.

**Si es Google el que se queda cargando:** entra con tu correo y una contraseña (si te registraste con Google, usa «¿Olvidaste la contraseña?» con ese mismo correo), prueba con los datos del móvil o desde otro dispositivo, y mira cloudflarestatus.com por si Cloudflare tiene problemas. La llave se puede crear en cualquier dispositivo.

**Si sigue pasando,** abre **¿Se queda cargando o sale «Rate limit exceeded»?**, pulsa **Copiar el enlace** y ábrelo en otro navegador o en un ordenador donde ya hayas entrado en Cloudflare.

**Crear la llave a mano** (la llave es lo que Cloudflare llama «token»):
1. En Cloudflare, abre tu perfil (el icono de persona, arriba a la derecha) y entra en «API Tokens».
2. Pulsa «Create Token» y, abajo del todo, en «Create Custom Token», pulsa «Get started».
3. Ponle de nombre «Aske Stream». En «Permissions», añade estas cuatro líneas (con «+ Add more»):
   - Account · Workers Scripts · Edit
   - Account · D1 · Edit
   - Account · Workers R2 Storage · Edit
   - Account · Account Settings · Read
4. En «Account Resources» elige «Include» y «All accounts». Pulsa «Continue to summary», luego «Create Token» y «Copy».
5. Vuelve a la app y pega la llave.

**Borrar la llave a mano:** en tu perfil de Cloudflare, entra en «API Tokens», busca «Aske Stream» y pulsa «Delete». Mira [[cloudflare-token|El token de Cloudflare: qué es y cómo borrarlo]].`,
      en: `Sometimes the Cloudflare page reloads by itself over and over, and it may end up saying “Rate limit exceeded” (it has received too many attempts in a row). You have done nothing wrong, and your account and your music are fine.

**What to do:**
1. Close that page so it stops reloading.
2. If it said “Rate limit exceeded”, try again later and don’t keep retrying in the meantime.
3. Go back to the app, tap **Sign in to Cloudflare** and sign in. When you see your Cloudflare dashboard, come back to the app.
4. Tap **Open the key page**.

**If it is Google that keeps loading:** sign in with your email and a password (if you signed up with Google, use “Forgot your password?” with that same email), try mobile data or another device, and check cloudflarestatus.com in case Cloudflare is having problems. The key can be created on any device.

**If it keeps happening,** open **Does it keep loading or say “Rate limit exceeded”?**, tap **Copy the link** and open it in another browser or on a computer where you are already signed in to Cloudflare.

**Create the key by hand** (the key is what Cloudflare calls a “token”):
1. In Cloudflare, open your profile (the person icon, top right) and go to “API Tokens”.
2. Tap “Create Token” and, at the very bottom, under “Create Custom Token”, tap “Get started”.
3. Name it “Aske Stream”. Under “Permissions”, add these four lines (with “+ Add more”):
   - Account · Workers Scripts · Edit
   - Account · D1 · Edit
   - Account · Workers R2 Storage · Edit
   - Account · Account Settings · Read
4. Under “Account Resources” choose “Include” and “All accounts”. Tap “Continue to summary”, then “Create Token” and “Copy”.
5. Come back to the app and paste the key.

**Delete the key by hand:** in your Cloudflare profile, go to “API Tokens”, find “Aske Stream” and tap “Delete”. See [[cloudflare-token|The Cloudflare token: what it is and how to delete it]].`,
      eu: `Batzuetan Cloudflareren orria bere kabuz kargatzen da behin eta berriz, eta «Rate limit exceeded» esanez amai dezake (saiakera gehiegi jaso ditu jarraian). Ez duzu ezer gaizki egin, eta zure kontua eta musika ondo daude.

**Zer egin:**
1. Itxi orri hori, berriz kargatzeari utz diezaion.
2. «Rate limit exceeded» atera bada, saiatu beranduago eta ez tematu bitartean.
3. Itzuli aplikaziora, sakatu **Sartu Cloudflaren** eta hasi saioa. Zure Cloudflare panela ikustean, itzuli aplikaziora.
4. Sakatu **Ireki gakoaren orria**.

**Googlek kargatzen jarraitzen badu:** hasi saioa posta elektronikoarekin eta pasahitz batekin (Googlerekin eman baduzu izena, erabili «Pasahitza ahaztu duzu?» posta berarekin), saiatu mugikorreko datuekin edo beste gailu batekin, eta begiratu cloudflarestatus.com Cloudflarek arazorik duen. Gakoa edozein gailutan sor daiteke.

**Gertatzen jarraitzen badu,** ireki **Kargatzen geratzen da edo «Rate limit exceeded» ateratzen da?**, sakatu **Kopiatu esteka** eta ireki beste nabigatzaile batean edo Cloudflaren dagoeneko sartuta zauden ordenagailu batean.

**Sortu gakoa eskuz** (gakoa da Cloudflarek «token» deitzen duena):
1. Cloudflaren, ireki zure profila (pertsonaren ikonoa, goian eskuinean) eta sartu «API Tokens» atalean.
2. Sakatu «Create Token» eta, behe-behean, «Create Custom Token» atalean, sakatu «Get started».
3. Jarri izena: «Aske Stream». «Permissions» atalean, gehitu lau lerro hauek («+ Add more» erabiliz):
   - Account · Workers Scripts · Edit
   - Account · D1 · Edit
   - Account · Workers R2 Storage · Edit
   - Account · Account Settings · Read
4. «Account Resources» atalean, aukeratu «Include» eta «All accounts». Sakatu «Continue to summary», gero «Create Token» eta «Copy».
5. Itzuli aplikaziora eta itsatsi gakoa.

**Ezabatu gakoa eskuz:** zure Cloudflare profilean, sartu «API Tokens» atalean, bilatu «Aske Stream» eta sakatu «Delete». Ikusi [[cloudflare-token|Cloudflareren tokena: zer den eta nola ezabatu]].`,
    },
  },
];
