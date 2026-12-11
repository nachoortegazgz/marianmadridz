# Revalidación Hito 1 — 30-11-2026

**Resultado: HITO 1 NO CERRADO.** Se completó el trabajo autónomo posible en GitHub y Wix API sin alterar datos operativos ni publicar. El cierre Runtime sigue pendiente por falta de una sesión Preview autenticada y porque el sitio figura actualmente como Draft.

## Diagnóstico vigente

- [Verificado en Wix GetSiteContext, 30-11-2026] Sitio 188bed94-177c-4bc9-a9f0-35080d874f3e, Editor clásico, Velo habilitado, estado Draft, EUR / Europe-Madrid. Esta lectura es posterior y prevalece sobre la anotación anterior que indicaba Published.
- [Verificado en Wix GetSiteContext] Apps instaladas: Bookings, Forms & Payments, Gift Cards, Invoices V1, Members Area, Payments, Stores Catalog V3, Blog y Promote SEO.
- [Verificado en código] #htmlTPV.txt sigue en la raíz del repositorio. La página Velo src/pages/TPV.yl5th.js referencia #htmlTPV, pero GitHub no demuestra que el contenido guardado dentro del HTML Component coincida con el fichero.
- [Verificado en código] El widget tiene allowlist cerrada de tres orígenes, nonce de handshake y fallback exacto al renderer Editor https://nachoortegazgz-marianmadrid.editor.wix.com. No se añadieron comodines ni postMessage("*").
- [No comprobado en Runtime] No hay evidencia actual de MM_CONTEXT, respuesta CASHIER_STATE, estado Conectado ni ausencia de Origen no autorizado en Preview.
- [No comprobado] La existencia actual del secreto GitHub Actions WIX_STORAGE_STATE_B64 no puede leerse por esta integración. El run histórico #13 falló porque estaba ausente en ese momento; no se extrapola a su estado actual.
- [Verificado en configuración] El workflow de Preview exige WIX_STORAGE_STATE_B64 y CLI_API_KEY; el segundo autenticó wix whoami en el run #13. La integración GitHub disponible en esta sesión no expone una acción workflow_dispatch, por lo que no se ha podido iniciar un run manual desde aquí.
- [No comprobado] No se obtuvo artefacto PASS_READ_ONLY ni se correlacionó el SHA del HTML efectivo instalado en Wix.

## Trabajo autónomo completado

1. Simulador de pasarela y bridge: PR #746 integrada en main, merge SHA 29d1bc6ede9303eee819938912161f0f1c136dec. El simulador determinista trabaja en céntimos/EUR y no llama PSP/Wix Payments, no persiste ni crea efectos externos. CI del HEAD de PR #746: run #46424298292, SUCCESS; Layer 1 32 suites / 428 PASS, Layer 2 15 suites / 260 PASS, suite completa 98 suites / 892 PASS / 0 fallos; Wix SDK checks y ESLint PASS. Secret scanning #46424298451, SUCCESS. No existe en esta evidencia un run post-merge para el merge SHA.
2. Generador de sesión autenticada Playwright: PR #748 fusionada mediante squash, merge SHA 4d49922a84585d15aabbc5bf852e2fbbd4f65337. El generador ahora valida host HTTPS y metaSiteId, navega a /tpv, exige que el frame TPV muestre Conectado, rechaza storageState vacío y captura cookies/localStorage/IndexedDB sin imprimir valores. CI sobre HEAD b89529a09c1502f6638f33c60591ecf5c0cc514c: run #46486923104, SUCCESS; secret scanning #46486923108, SUCCESS. Son pruebas offline/CI, no ejecución del generador en navegador real.
3. Prueba de permisos TOTAL_TOKEN: PR #749 añade un script local read-only y documentación para comprobar SITE_LIST.READ y SITE_SETTINGS.VIEW. CI sobre su HEAD: run #46488575653, SUCCESS; secret scanning #46488575714, SUCCESS. No se ha leído ni usado el valor del secreto. Esta tarea es auxiliar y no bloquea Hito 1.
4. No mutación: no se publicaron cambios Wix, no se escribieron colecciones CMS, no se abrieron/cerraron cajas, no se crearon Orders ni se ejecutaron cobros/reembolsos.

## Checklist de cierre

- [x] Simulador determinista y bridge PAYMENT_SIMULATE integrados en GitHub.
- [x] CI offline y secret scanning de PR #746 completados.
- [x] Generador Playwright endurecido y fusionado en main; CI y secret scanning de PR #748 completados.
- [ ] H1-WIX-HTML-01: leer/verificar fuente efectiva de #htmlTPV en Wix Editor y correlacionarla con el fichero GitHub.
- [ ] H1-WIX-BRIDGE-02: ejecutar Preview autenticado y verificar MM_CONTEXT, CASHIER_STATE, origen real y estado conectado.
- [ ] H1-CI-AUTH-03: confirmar/crear WIX_STORAGE_STATE_B64 mediante el flujo local documentado. Nunca exponer su valor.
- [ ] H1-CI-READONLY-04: ejecutar .github/workflows/wix-tpv-preview.yml con URL Preview auténtica, mode=read-only, confirm_writes=NO, data_isolation_confirmed=NO; revisar artefacto PASS_READ_ONLY.
- [ ] H1-SHA-05: registrar SHA efectivo del widget y evidencia Runtime correlacionada.

## Decisiones técnicas y siguiente ejecución

- No usar https://www.marianmadrid.es/tpv como destino de QA mientras GetSiteContext devuelva Draft; el informe histórico de noviembre documentó que ese dominio devolvía "This domain isn't connected to a site". No cambiar la clasificación del sitio a Published por una URL asumida.
- No usar wix preview como atajo: la documentación oficial indica que requiere que el sitio haya sido publicado previamente. La vía sin publicación es Local Editor / Preview desde wix dev, con sesión autenticada.
- La única dependencia humana residual es autenticar el navegador una vez en el Preview del Editor y guardar el estado local como secreto GitHub. Después, el workflow read-only es automatizable. No solicitar ni compartir contraseñas, cookies o tokens en el chat.
- No ejecutar modo e2e con escrituras ni marcar Hito 1 cerrado sin el read-only Runtime y la evidencia del componente efectivo.

**Conclusión:** trabajo de código y CI completado hasta el límite verificable. Hito 1 continúa ABIERTO por dos evidencias Runtime ausentes: fuente efectiva del HTML Component y ejecución autenticada read-only.

# Revalidación Hito 1 — 01-12-2026 (actualización posterior)

**Resultado: HITO 1 SIGUE ABIERTO.** Se ha integrado la corrección del bridge y se ha recuperado CI. El primer smoke Runtime anónimo no llegó a la ruta TPV por timeout de navegación del documento raíz; por ello no acredita todavía el handshake.

## Evidencia nueva

- [Verificado en Wix GetSiteContext, 01-12-2026] El sitio `188bed94-177c-4bc9-a9f0-35080d874f3e` devuelve estado **Published**, dominio `marianmadrid.es`, Editor clásico, Velo habilitado, EUR / Europe-Madrid. Esta lectura sustituye la fotografía Draft de 30-11 para el estado actual, sin borrar el historial.
- [Verificado en GitHub] PR #799 integrada en main mediante merge commit `bef55c8e213355d9eadfd30ee4fe5a340265f3ba`.
- [Verificado en CI, head de PR #799] 99 suites / 897 PASS / 0 FAIL; Layer 1 32 suites / 432 PASS; Layer 2 15 suites / 261 PASS; SDK checks eCommerce Cart V2, Order Transactions y TPV PASS; ESLint PASS; Gitleaks PASS.
- [Verificado en CI] `cross-spawn` se actualizó de 7.0.6 a 7.1.0 mediante override y lockfile generado por npm. `npm audit` no reportó High/Critical; permanecen 7 Moderate. No se actualizó en bloque el SDK Wix.
- [Verificado en código integrado] `#htmlTPV.txt` usa validación de mensajes ligada a `window.parent`, allowlist para orígenes no opacos y fallback de envío para el caso de origen opaco; el nonce MM_READY se devuelve en MM_CONTEXT desde `tpvPageController.js`.
- [Verificado en código integrado] El workflow tiene modo `bridge-smoke` anónimo, sin storageState, sin invocación de WebMethods y sin operaciones de negocio. La captura de sesión autenticada queda separada para los modos `read-only` autenticado y `e2e`.
- [Ejecutado en Runtime — fallo antes del widget] Run #46579905993 contra `https://www.marianmadrid.es/`: Playwright agotó 90 s esperando `domcontentloaded` durante `preview-navigation`; el informe registró recurso HTTP 400. No alcanzó `/tpv`, no encontró ni probó el HTML Component y no invocó WebMethods (businessWebMethodsInvoked=0; payments/refunds/Ticket Z=false; sessionId=null). Esto no demuestra fallo del bridge.
- [Verificado en código, pendiente Runtime] PR #800 cambia las navegaciones Playwright a `waitUntil: "commit"` para no bloquearse en hidratación/recursos de Wix y clasifica `bridge-smoke` como read-only también en el informe. CI y nueva ejecución Runtime están pendientes.
- [No comprobado en Runtime] No se ha recibido todavía `PASS_BRIDGE_SMOKE`, ni `PASS_READ_ONLY` autenticado, ni lectura CASHIER_STATE, ni SHA del HTML Component efectivo instalado en Wix.

## Checklist vigente

- [x] Simulador determinista y bridge PAYMENT_SIMULATE integrados.
- [x] Generador Playwright de storageState independiente del handshake integrado.
- [x] Corrección de handshake: eco de nonce y validación de parent/origen integrada.
- [x] CI offline y Gitleaks: 99 suites / 897 PASS / 0 FAIL en PR #799.
- [x] Corrección de dependencia crítica cross-spawn 7.1.0; sin avisos High/Critical en npm audit.
- [ ] H1-WIX-HTML-01: leer/verificar fuente efectiva de #htmlTPV en Wix Editor y correlacionarla con el fichero GitHub.
- [ ] H1-WIX-BRIDGE-02: ejecutar bridge-smoke hasta /tpv y verificar MM_CONTEXT/nonce.
- [ ] H1-CI-AUTH-03: generar storageState autenticado local y cargarlo como STORAGE_STATE_B64, sin exponerlo.
- [ ] H1-CI-READONLY-04: ejecutar read-only autenticado y obtener PASS_READ_ONLY + CASHIER_STATE.
- [ ] H1-SHA-05: registrar SHA efectivo del widget y evidencia Runtime correlacionada.

**No se han realizado** escrituras CMS, reservas, Orders, pagos, reembolsos, movimientos de caja, cierres Z ni cambios en automatizaciones. El modo bridge-smoke no está autorizado para operaciones de negocio. El NO-GO de producción permanece.

## Runtime bridge-smoke — diagnóstico de página publicada (01-12-2026)

- [Verificado en Wix API, solo lectura] `List Static Pages` devuelve `published=true`, 9 páginas y una página TPV exacta: ID `yl5th`, título `TPV`, ruta `/tpv`, URL `https://www.marianmadrid.es/tpv`. La ruta del runner coincide con la estructura Wix.
- [Ejecutado en Runtime, solo lectura] Run #46580796066 sobre la versión publicada: HTTP 200 en `/tpv`, título de documento `TPV | Marian Madrid Peluquería y Estética`.
- [Ejecutado en Runtime] Diagnóstico de DOM: `iframeCount=0`, un único frame (documento principal), ningún frame contiene `#connLabel`, `body.textLength=0`, `containsTpv=false`, `looksLikeNotFound=false`.
- [Ejecutado en Runtime] Resultado `TPV_WIDGET_FRAME_NOT_FOUND` tras 30 s. No llegó a MM_READY/MM_CONTEXT. El informe corregido indica `readOnly=true`, `businessWebMethodsInvoked=0`, sin pagos, reembolsos, Ticket Z, hardware ni sesión.
- [Interpretación, no causa raíz confirmada] La ruta existe y responde, pero la página publicada no presenta ningún iframe en el DOM observado. Esto apunta a que el HTML Component no está presente/renderizado en la versión publicada o que el documento no terminó de hidratar el contenido; no demuestra cuál de las dos causas aplica. La API List Static Pages no expone el árbol de componentes.
- [Verificado en GitHub] PR #800 contiene navegación directa a `/tpv`, `waitUntil: "commit"` y diagnóstico seguro de iframes/frames sin query strings ni texto de usuario. Pendiente CI final e integración.

### Siguiente acción H1

1. Verificar en Wix Editor clásico que la página TPV ID `yl5th` contiene realmente el HTML Component con ID `htmlTPV`, está visible y que su contenido coincide con `#htmlTPV.txt` de main.
2. Si el componente falta en el sitio publicado, sincronizarlo desde Editor/flujo soportado y publicar el cambio mediante el procedimiento Wix autorizado; no intentar escribir el contenido de una página Classic mediante APIs de Headless/Apps.
3. Repetir bridge-smoke hasta observar al menos un iframe con `#connLabel`, luego validar MM_READY → MM_CONTEXT → nonce. Después ejecutar el modo read-only autenticado para CASHIER_STATE.

**No se ha cambiado la página ni el sitio Wix.** La comprobación de presencia/ID del HTML Component sigue requiriendo inspección del Editor clásico; el endpoint de páginas solo confirma título, ID y ruta.

## Aclaración de Runtime — página TPV admin-only (01-12-2026)

- [Verificado en código de main] `src/pages/TPV.yl5th.js` corresponde al ID de página `yl5th`, documenta el harness como **admin-only** y busca `$w("#htmlTPV")`. Si el elemento falta, emite `[TPV] Missing HTML Component #htmlTPV`; si existe, llama a `initializeTpvPage(widget)`.
- [Ejecutado en Runtime, anónimo] El bridge-smoke recibió HTTP 200 y título TPV, pero encontró cero iframes y no llegó a MM_READY/MM_CONTEXT. No invocó WebMethods ni operaciones de negocio.
- [Interpretación] Por ser admin-only, el smoke anónimo no permite concluir que el componente falte. El resultado es inconcluso sobre la presencia del iframe para un usuario autorizado; se necesita sesión de navegador autenticada.
- [Verificado] El secreto `STORAGE_STATE_B64` no decodifica como JSON/Base64 válido. `CLI_API_KEY` no es una sesión de navegador.
- [Verificado en código] El generador Playwright integrado en PR #799 ya captura `storageState({indexedDB:true})` de forma independiente del handshake y no exige que `#connLabel` esté Conectado. Esto permite capturar la sesión incluso si el bridge no responde.

**Siguiente paso técnico exacto:** ejecutar `scripts/generate-wix-preview-storage-state.mjs` en el equipo autenticado del propietario, guardar el JSON local en `.local/wix-preview-storage-state.json`, convertirlo a Base64 y actualizar el secreto GitHub `STORAGE_STATE_B64`. No compartir cookies, storageState ni credenciales en el chat. Después ejecutar el workflow en modo `read-only` autenticado. El bridge-smoke anónimo queda solo como diagnóstico de rutas públicas, no como aceptación de TPV.

