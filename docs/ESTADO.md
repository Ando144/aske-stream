# Estado del proyecto

Actualizado: 2026-12-28

## Hecho

- **Hasta v0.22.0:** biblioteca en dispositivo, Cloudflare o Drive; Android; YouTube; SoundCloud/Bandcamp solo móvil; Hub y `/admin`; Recap; estudio; podcasts; sin internet; Spotify; copia; letras; Android Auto; QR; volumen parejo; parecidas; Cloudflare viejo; widgets; auditoría de seguridad; dispositivos conectados (fase 17, migración `0011` aplicada); Capacitor 9, Node 24 y mínimo Android 8 (fase 18; Android 7 se queda en la 0.21). La 0.22 está probada en el móvil y bien, salvo Android Auto; también widgets, fundido, SoundCloud y Bandcamp. No renombrar el subdominio workers.dev.
- **v0.23.0 y v0.23.1 (2026-12-23, publicadas y desplegadas):** fase 19 (aprender en el móvil con permiso aparte, ADR 0014; chispa de Parecidas; «Mix de hoy» y «Novedades de la semana», solo Android) y optimización de listas largas y arranque.
- **v0.24.0, fase 20 (2026-12-24, publicada y desplegada, versión `2e55503f`; Hub sin cambios):** mixes que salen ya descargados, prioridad en la cola, play que responde y música que sigue sola tras otra app.
- **v0.25.0, fase 21 (modo estudio; 2026-12-28, publicada con 2 APK y desplegada, versión `eec15c36`; sin migraciones, Hub sin cambios):** aro, música que sigue al acabar, apps permitidas con un vigilante (opcional, ADR 0015) y pantalla sin giro, zoom ni saltos. Incluye lo que ya estaba en `main`: ayuda cargada aparte, reordenar listas largas dibujando solo las filas cercanas y `/api/library` mirando la versión antes de leer. **El vigilante y las pantallas nuevas no se han probado en ningún móvil.** El Java compila y JUnit pasa en local; las pantallas pasan `v26_study.py` en tres tamaños, tres idiomas y con letra grande.

## En curso / siguiente

- **Probar la fase 21 en un móvil** (tabla en `docs/android.md`):
  - Final de sesión con música, con la pantalla apagada y en pausa; sin apps elegidas (no pide permisos nuevos).
  - Permisos desde cero, también con «Ajuste restringido»; apps permitidas, Instagram y Ajustes; llamadas normales y de WhatsApp, despertador y selector de fotos.
  - Acabar el tiempo dentro de otra app, salir con 30 s, quitar de recientes y reiniciar: nada debe quedar bloqueado.
  - El amigo: pellizcar, girar y empezar varias veces; modelo, Android, tamaño de letra y vídeo si falla (la causa de lo que vio es una suposición). Android 8 o 9 y una tableta en horizontal.
- **De antes, sin probar:**
  - Fase 20: seguir sola, play tras 1 h, tocar una recomendada con descargas en marcha, mix sin internet y quitar auriculares (sonando y durante un vídeo). Riesgo: que un corte en el que la otra app no llega a sonar reanude hacia los 12 s; la causa del fallo del play es una suposición. Caso rarísimo en `DownloadService.onResult`: si el límite de 6 h coincide con una interrupción, una canción podría bajarse dos veces.
  - Fase 19 y 0.23.1: chispa y permiso, mixes solos con wifi, cambio de día y de lunes, actualizar desde la 0.22, listas largas y reordenarlas con el dedo, texto grande y mala cobertura.
  - Widgets con la batería restringida (debe salir «Toca para seguir escuchando»), Cloudflare viejo, Android Auto, QR, Drive en dos dispositivos, restaurar copia, nombre automático del dispositivo y cierre de sesión.
- Pendiente sin urgencia: las capturas de `docs/media/` son antiguas (`npm run docs:media`); decidir si `CLAUDE.md` describe `StudyGuard`; con Cloudflare desvinculado una descarga a medias puede frenar la previa; partir `useSimilar`. Descartado avisar menos de la posición a la notificación (saldría un minuto equivocado).
- El Linux de Andoni sí tiene SDK de Android (`/home/andoni/Android/Sdk`, plataforma 37 y build-tools 36), aunque `CLAUDE.md` diga que no. Basta para compilar el Java y pasar JUnit: `ANDROID_HOME=~/Android/Sdk ./gradlew :app:testReleaseUnitTest` en `apps/mobile/android` (con Java 25). El APK firmado sigue saliendo solo del CI (no hay keystore).
- Dependabot: sin PR abiertos el 2026-12-24. La v0.25.0 es el primer APK publicado con Gradle 9.9.4.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; Cloudflare 10 GB, playlists de 1000: plan gratuito y calidad. Estadísticas con un solo Sí/No (RGPD, desactivadas por defecto).
- Widgets: con la app cerrada del todo se abre la app (nunca un botón muerto); `WidgetDisplay` y `LinkRules` sin `android.*` para probarlos con JUnit.
- Sesiones por dispositivo en D1: caducan a los 400 días sin usarlas, cualquiera conectado puede cerrar las demás y no hay aviso de uno nuevo (una sola persona, sin cuentas).
- Capacitor 9: mínimo Android 8 (lo exige), `targetSdk` 36 (37 limita el audio en segundo plano) y R8 apagado (podría romper yt-dlp y los plugins propios).
- Gusto: porcentaje escuchado, no minutos; 60 % reciente (vida media 7 días) y 40 % de fondo (60 días), sin reinicio semanal. Las sugeridas ya sonadas se guardan aunque se diga «No», solo para no repetirlas.
- Sin miniaturas de portadas (medido con 1.000 canciones: 6 % al deslizar y unos 35 ms; obligaría a actualizar cada servidor).
- Listas largas con código propio (`useWindowedRows`); a cambio Ctrl+F solo encuentra lo dibujado. Si Cloudflare responde tarde que la sesión no vale, se pide emparejar entonces.
- Vigilante: acceso a uso y superposición, no accesibilidad (deja leer toda la pantalla). Nunca atrapa: quitar Aske de recientes, reiniciar o tres regresos sin respuesta lo apagan. La pantalla de inicio se permite (para pasar entre apps), durante una llamada no se vigila y Ajustes nunca. Sin apps elegidas se fija la pantalla como antes. Límites conocidos: vídeo flotante o marcas que bloquean abrirse desde segundo plano.

## Problemas conocidos

- `workers.dev` a veces no responde según la IP (visto el 2026-12-20); lo más probable es el bloqueo de IPs de Cloudflare por LaLiga, sin demostrar. Si falla la comprobación de versión, la app se fía de la última guardada y puede pedir actualizar el servidor sin necesidad. Decidido no añadir aviso de operador ni ignorar el de actualizar.
- `npm audit` (último repaso antes de Dependabot #14): 10 avisos, 5 altos por `plist` (vía `@capacitor/cli`, solo desarrollo y iOS), 4 moderados (`glob`, `workbox-build`, `minimatch`, `vite-plugin-pwa`; el arreglo baja `vite-plugin-pwa` a una versión incompatible) y 1 bajo de `hono` (solo AWS Lambda).
