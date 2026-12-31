# Estado del proyecto

Actualizado: 2026-12-31

## Hecho

- **Hasta v0.24.0 (publicadas y desplegadas):** biblioteca en dispositivo, Cloudflare o Drive; Android, YouTube, Hub, estudio, podcasts, widgets, parecidas y mixes. La 0.22 está probada en el móvil, salvo Android Auto. No renombrar el subdominio workers.dev.
- **v0.25.0 (2026-12-28, publicada y desplegada, versión `eec15c36`):** modo estudio con aro y apps permitidas (ADR 0015).
- **v0.26.0, fase 22 (2026-12-30, publicada y desplegada, versión `70bcc4a0`):** guardar una recomendada eligiendo playlist, mezcla rehecha, sin «Igualar el volumen», estudio que no corta la canción y compartir con YouTube o Spotify; estadísticas por día y más datos con política nueva (migración 0010 del Hub).

## En curso / siguiente

- **v0.27.0, fase 23:** Ajustes por categorías, avisos de versión y de Recap, gráficos, póster, historias anuales y radio nueva (ADR 0016). Plan completado, tests y capturas revisados y revisión final corregida. **Falta publicar y desplegar.** Pendiente de decidir (de la revisión): explicar qué hacer si Android ya no pregunta por los avisos desde la tarjeta; radio que se queda parada si al acabar una llamada aún no hay datos; funciones de más de 50 líneas (`createRadioRecovery`, 116), `i18n/{es,en,eu}.ts` por encima de 800, `yearAvailable` sin uso; `CLAUDE.md` sin `AskeNotices` ni `AskeIcy`.
- **Probar en un móvil y un coche la 0.27.0** (lista en `docs/android.md`): nada de avisos, compartir imagen, historias, reconexión, título ni Android Auto está probado. Quien tenga la 0.26 no recibirá notificación de la 0.27.
- **Estadísticas nuevas:** mirar en `/admin` que llegan datos por día de quien acepte el aviso (los gráficos empiezan vacíos).
- **Mezcla:** medida en Chromium (sin silencios, reproductores a menos de 20 ms); falta escucharla en un móvil. El segundo reproductor se prepara a volumen 0,001: con 0 se desplazaba unos 80 ms. Si hay eco, ajustar tolerancia y duración del relevo (`audio/handover.ts`).
- **Probar en un móvil** (listas en `docs/android.md`): guardar, estudio y compartir de la fase 22; modo estudio y vigilante de la fase 21 (nunca probados; el fallo que vio el amigo tiene causa supuesta).
- **De antes, sin probar:** fase 20 (seguir sola, play tras 1 h, mix sin internet, auriculares; la causa del fallo del play es una suposición), fase 19 (chispa, mixes, listas largas), widgets con batería restringida, Cloudflare viejo, Android Auto, QR, Drive en dos dispositivos y restaurar copia.
- **Sin urgencia:** la pantalla de Jam abierta antes de configurar la app parece tener el mismo fallo de margen que se arregló en la lista compartida (sin comprobar); capturas de `docs/media/` antiguas; `StudyGuard` en `CLAUDE.md`; partir `useSimilar`; una descarga a medias con Cloudflare desvinculado puede frenar la previa; `DownloadService.onResult` podría bajar dos veces una canción en un caso rarísimo.
- El Linux de Andoni tiene SDK de Android (`~/Android/Sdk`), aunque `CLAUDE.md` diga que no: `ANDROID_HOME=~/Android/Sdk ./gradlew :app:testReleaseUnitTest` en `apps/mobile/android`. El APK firmado solo sale del CI.

## Decisiones tomadas (y por qué)

- Drive `drive.file`, yt-dlp en el móvil, Opus sin recodificar; 10 GB y 1000 por playlist: plan gratuito y calidad. Estadísticas con Sí explícito (RGPD).
- Capacitor 9: mínimo Android 8, `targetSdk` 36 y R8 apagado. Sin miniaturas de portadas (medido: no compensa). Listas largas con código propio (Ctrl+F solo ve lo dibujado).
- Gusto: porcentaje escuchado, 60 % reciente (7 días) y 40 % de fondo (60 días). Vigilante sin accesibilidad y que nunca atrapa. Sesiones por dispositivo de 400 días.
- Estadísticas: tres permisos (básico, ampliado y `detail`); lo nuevo solo tras aceptar la hoja, y cerrarla no cambia nada. «Apagar el Recap» desde esa hoja conserva el historial. Los primeros pasos salen de datos ya enviados: a quien abandona antes de aceptar no se le mide.
- Fase 22: los ids `sg-` se unen al buscar; la música en pausa se reanuda y encadena al estudiar; con «repetir canción» la fuente elegida no llega a sonar; Spotify es una búsqueda.

## Problemas conocidos

- `workers.dev` a veces no responde según la IP (quizá bloqueos por LaLiga, sin demostrar); puede pedir actualizar el servidor sin necesidad.
- `npm audit` (antes de Dependabot #14): 10 avisos (5 altos, `plist` vía `@capacitor/cli`, solo desarrollo e iOS; 4 moderados; 1 bajo).
