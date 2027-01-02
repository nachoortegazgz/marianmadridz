# Addendum de sesión — Ejecución micro-PR y auditoría TPV/AEAT · 2027-01-02

- `main` HEAD verificado tras cuatro squash-merge: `25e081b0e7d8becb1d3e7fbf87090f9c23bfdf29`; PR abiertas: 0.
- PR #2446 integrada en `31dcf372f461d8f3cc270ef7aa016df6cf83cc6d`: B1-01/B1-02. El fallback Preview reintenta TPV cuando el snapshot de diagnóstico conserva el candidato visible antes de acudir a «Más...», mantiene `WIX_PREVIEW_AUTH_REQUIRED`; WidgetBridge valida valores serializables antes de `postMessage` y rechaza funciones/ciclos. CI exacta SUCCESS: Backend [53297181433](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53297181433), Wix guards [53297181384](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53297181384), Documentation [53297181388](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53297181388).
- PR #2447 integrada en `3e7a14200193041ac35cec3c46e795afa56e88bd`: B1-03. El builder canónico ya producía estado cero; se añadió test ejecutable de campos monetarios/contadores cero, metadatos runtime e igualdad del timestamp dinámico y se documentó que el enum operativo es `CERRADA`, no `CLOSED`. `initializeTpvCaja()` solo inserta si falta el singleton; no resetea uno existente. CI exacta SUCCESS: Backend [53297454867](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53297454867), Wix guards [53297454692](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53297454692), Documentation [53297454652](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53297454652).
- PR #2448 integrada en `08d1fd48418ab807e8bce8b9228652bd6e1a6da4`: B1-04. Se amplió TPV-09 persistente: tres llamadas separadas `30 EFECTIVO → 50 TARJETA → 20 BIZUM`, read-back parcial y total, rechazo de batch con `TPV_PAYMENT_BATCH_UNSUPPORTED`, cierre Z y ausencia de marcador `PENDING_RECONCILIATION`. Corrección SSOT: TPV v3 persiste `TPV_TICKET_Z` en `MovimientosCaja`; `HistoricoCierresZ` es legado y su writer está denegado, por tanto no se reactivó. CI exacta SUCCESS: Backend [53297954906](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53297954906), Wix guards [53297954822](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53297954822), Documentation [53297954805](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53297954805).
- PR #2449 integrada en `25e081b0e7d8becb1d3e7fbf87090f9c23bfdf29`: B1-05. Los claims conservan `bookingId`, `orderId`, `entityId` y `receivedAt` en payload allowlisted junto al ID SHA-256; los retries preservan `receivedAt`. El MEMBER subject ID sigue siendo autoridad de atribución, no `displayName`; no se relajó autorización. CI exacta SUCCESS: Backend [53298800760](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53298800760), Documentation [53298800779](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53298800779), Wix guards [53298800827](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53298800827).
- B1-06 auditado parcialmente, NO implementado: `cajas.web.js` conserva consumidores backend activos en `events.js`, `crons.js` y `eventLog.js`; no es seguro retirarlo por ausencia de consumidores de página. `mmSecrets.js` es el catálogo de nombres de secretos importado por `secretAccess.js`, no una segunda caché equivalente demostrada. `ZONA MARIAN.gn7mx.js` mantiene `#htmlAdministracion` primario y `#htmlAdmin` fallback; no unificar sin verificar el ID real en Wix Editor. La migración de guards de `exportService.web.js`, `sharePointPreflight.web.js` y `horario.web.js` queda pendiente de auditoría individual de roles/contratos.
- B2-01/B2-02 NO implementados: el writer `aeatTpvEmission.js` mantiene el gate `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false` y `PRODUCTION_APPROVED=false`. El workflow `aeat-validator-tests.yml` ejecuta validador XSD oficial offline, pero sus paths actuales no cubren `aeatTpvEmission.js` ni `aeatTpvEmission.contract.test.mjs`; no existe todavía una prueba cruzada del XML producido por el flujo real de emisión TPV contra `validator.py`. No se ha fabricado esa evidencia ni se ha abierto comunicación externa.
- Búsqueda de `PlatformApiProvider: SDK for stores.v3 was not found`: no se ha establecido una procedencia desde un archivo de `src/` con la evidencia de búsqueda disponible; mantener como warning Runtime no atribuido, no como bug confirmado.
- Seguridad: sin escrituras Wix CMS, sin modificar CajaActual LIVE (incluido fondo 300 €), sin reservas, cobros/capturas, notificaciones, automatizaciones, writers externos, SharePoint ni remisiones AEAT. Sin publicación Wix. Runtime Preview no se repitió después de PR #2446.
- Estado de entrega: CI offline de las cuatro micro-PR PASS; B1-06 y B2-01/B2-02 incompletos; Runtime/E2E tenant no acreditado. `RELEASE: NO-GO` se mantiene.

---
# Addendum de sesión — Business Coach educativo · 2027-01-02

- `main` HEAD verificado: `77133db7fb441777e14aa6a64f5a146a7dd45635` (PR #2444, squash merge).
- PR #2444: `feat(coach): add beginner-friendly business insight cards`, integrada. PR #2443 cerrada como supersedida tras actualizar la base a `main` actual.
- Cambios: tarjetas TOPS, finanzas, marketing, gráfica de comparación de ventas TPV, seis lecciones CEO para nivel principiante y test de contrato HTML.
- CI de PR #2444 sobre head `eb1ffc361d6311b3bf67d8e64fefeb229fbe2352`: Backend offline quality gates SUCCESS (Layer 1, Layer 2, suite completa, tests cambiados, SDK Wix y ESLint); Wix platform guards SUCCESS; Documentation quality SUCCESS.
- CI post-merge en `main@77133db7...`: Backend offline, Wix platform guards y Documentation quality iniciados; resultados post-merge aún pendientes en este corte.
- Alcance tenant: Wix sigue Draft. No se sincronizó ni publicó `#htmlAdmin.txt` en Editor Wix; Runtime/Preview NOT RUN. No hubo escrituras CMS, reservas, caja, pagos, campañas, notificaciones, automatizaciones, SharePoint ni AEAT.
- Los rankings de servicios, clientela, productos, horarios y campañas siguen pendientes de lectores fiables. Margen, beneficio, punto muerto, CAC y ROI siguen no calculables hasta validar costes, gastos y atribución.
- Próximo paso: cerrar verificación CI post-merge y planificar lectores de reporting Bookings V2, clientela agregada, líneas de venta/producto, costes y atribución; no habilitar cifras que carezcan de fuente y cobertura.

---
# CORTE VIGENTE — 2027-01-02 · main 5405216

**HEAD verificado:** `main@54052160a78ddb64f024eb9a4a11af15e9fcf110` (PR #2440 integrada). Este encabezado prevalece sobre todos los cortes históricos que siguen debajo.

## Reentrada y trabajo integrado
- PR #2436 integrada: plan oficial de integración/pruebas VeriFactu; merge commit `ddbd835294bc29427eff9221aac675be4fe1e33e`. CI post-merge exacta: Documentation quality run [53243160101](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53243160101) SUCCESS; Backend offline quality gates run [53243160064](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53243160064) SUCCESS.
- PR #2438 integrada: evidencia de anotaciones QA y gate seguro de reschedule dual; merge commit actual `2f5e7b14923b5214f7e1799382093beaccdb6af0`. Documentation quality run [53243622381](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53243622381) SUCCESS. Backend offline quality gates run [53243622300](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53243622300) SUCCESS, completado 2027-01-02 03:44:13Z sobre el SHA exacto `2f5e7b14923b5214f7e1799382093beaccdb6af0`.
- PR #2440 integrada por squash en `54052160a78ddb64f024eb9a4a11af15e9fcf110`. Su head `fefe62d90b6e843fc7ff35e8dc0c9e6b5fae283a` pasó Backend offline quality gates run [53243942635], Wix platform guards run [53243942630] y Documentation quality run [53243942629]: **SUCCESS**. La correlación usa el payload real del writer, target de fase, recurso/servicio y normalización Europe/Madrid; tests activos exactos/discrepantes y journals completados.
- La PR documental #2441 (base anterior) se cerró sin merge por quedar divergida; PR #2442 se prepara desde el nuevo main.

## Evidencia QA anotada en Wix
- En `CitasF2`, 22 de 25 filas se vincularon al cliente de prueba por coincidencia exacta con el email de la reserva nativa; 22/22 quedaron marcadas `recordNature=PRUEBA`.
- Read-back registrado: 25 filas antes/después; solo cambió `recordNature` en las 22 filas elegibles; 3 filas no se tocaron. Esta operación de anotación ya ocurrió y está documentada en PR #2438.
- Alisado: la familia nueva `Alisado Espejo Premium` está alineada (Bookings F1 45 min, F2 oculta 85 min; catálogo 45+20+85=150). La familia legacy `Terapia de Alisado Espejo Premium` también está alineada internamente (F1 45, F2 oculta 55; catálogo 45+20+55=120). Las dos parejas futuras PRUEBA usan la familia nueva, pero sus reservas existentes conservan F1 50/55 min y F2 55 min; el gap F1.end→F2.start es 20 min exactos. No se modificaron slots. Coexisten dos familias con duraciones comerciales distintas; decisión del propietario pendiente sobre conservar ambas o retirar/migrar la legacy. Los PATCH del nuevo catálogo pueden ser visibles en LIVE porque Draft no aísla CMS; no revertir ni repetir sin autorización.
- La auditoría documental vigente mantiene 19 reservas históricas CANCELED/PAID sin proyección CitasF2 y 19 alertas OPEN; seis pedidos correlacionados son POS (5 PAID, 1 FULLY_REFUNDED), cuatro pedidos y 13 reservas sin pedido continúan sin clasificación financiera demostrada. No fabricar ledger ni inferir canal/naturaleza.
- Siete automatizaciones Wix preinstaladas permanecen ACTIVE y protegidas contra cambios; dos alertas de privacidad SharePoint y dos alertas de revisión nocturna Z siguen OPEN.

## Wix / entorno / límites
- Dos PATCH condicionales sobre `ServiciosCatalogo` actualizaron la familia nueva Alisado F1/F2 para alinearla con los servicios nativos Bookings (F1 45 + 20 exposición + F2 85 = 150; F2 simple 85). La familia legacy permanece F1 45/F2 55 = 120 y también coincide con sus servicios nativos. Los PATCH pueden ser visibles en LIVE porque Draft no aísla CMS/Wix Apps. El propietario debe decidir si ambas familias comerciales deben coexistir; no revertir, ocultar ni repetir escrituras sin autorización.
- Wix GetSiteContext confirma sitio `188bed94-177c-4bc9-a9f0-35080d874f3e` en **Draft**, Editor clásico, Velo activo, Wix Bookings, Payments, Stores Catalog V3, Members Area e Invoices V1.
- Draft no demuestra aislamiento. El CMS/Test Site se ha descrito como compartido con LIVE en evidencia previa; no ejecutar escrituras de QA, reschedules, caja ni pagos hasta volver a verificar aislamiento de tenant.
- No se ejecutó Runtime E2E, Preview autenticado, checkout, reschedule, TPV write, pagos/capturas, notificaciones, automatizaciones, jobs, SharePoint writer ni remisión AEAT en esta sesión.
- AEAT continúa en frontera fail-closed según código/documentación: TEST_EXTERNAL; comunicaciones externas y escrituras fiscales TPV deshabilitadas; producción no aprobada. No se tocó código oficial SIF/VeriFactu/QR.

## Decisión de entrega
**RELEASE / MVP: NO-GO.** CI offline PASS no sustituye Runtime/E2E, aislamiento, ACL, conciliación financiera/fiscal ni aceptación operativa. No publicar Wix ni habilitar efectos reales.

## Próxima sesión — orden de ejecución
1. Revisión del propietario sobre los dos PATCH de catálogo F1/F2 documentados en `audits/2027-01-02-live-wix-mvp-readback.md`; decidir conservarlos o corregirlos tras evaluar impacto LIVE. No escribir/revertir sin autorización.
2. Verificar de forma read-only el estado real de automatizaciones y su contención; no cambiar su estado.
3. Resolver P0 de integridad/conciliación financiera (#523, #416, #525, #290, #520) con evidencia de proveedores/banco/caja y pruebas Runtime aisladas; no crear compensaciones ni ledger artificial.
4. Resolver lifecycle dual F1/F2 y pago Cart V2 (#1210, #1204, #1212) en entorno no productivo verdaderamente aislado; nunca mutar solo F1 o F2.
5. Validar Runtime Preview autenticado y ACL/privacidad (#2254, #1616, #2236, #2255) antes de E2E de escritura.
6. Reconciliar inventario de colecciones Wix y contratos AEAT, sin crear duplicados; la discrepancia histórica 42/45 y schemas/permisos actuales debe cerrarse con read-back del tenant.
7. Mantener el plan VeriFactu como NO-GO hasta asesoría fiscal/mapeo, infraestructura mTLS, certificado y autorización independiente para remisiones de prueba oficiales.

**Evidencia de esta sesión:** [PR #2436](https://github.com/nachoortegazgz/marianmadridz/pull/2436) · [PR #2438](https://github.com/nachoortegazgz/marianmadridz/pull/2438) · [PR #2440](https://github.com/nachoortegazgz/marianmadridz/pull/2440).

---

# CORTE VIGENTE — 2027-01-02 · main bfd4207

**HEAD verificado:** `main@bfd420713f48c0c34d0d3c3ee235e58d41081d97`. PR #2428–#2431 integradas. La actualización documental #2432 quedó desfasada por el avance concurrente de main y se sustituye por esta revisión sincronizada.

## Integración y CI exacta
- PR #2430 [fix(preview): match Wix Preview menu ellipsis labels](https://github.com/nachoortegazgz/marianmadridz/pull/2430) integrada por squash en `9d3c394af7b8d04a70015ed0f160d7b312713cba`. Corrige los patrones regex sobreescapados de «Más...» / «More...», mantiene «Más» sin puntos y la elipsis Unicode, y añade pruebas de regresión.
- Checks de PR #2430 sobre su head exacto `2fc4fcc9079394acd698a6d127c64f0075549984`: Backend quality gates, Wix platform guards y Markdown local links: **SUCCESS**.
- CI post-merge exacta de `main@9d3c394af7b8d04a70015ed0f160d7b312713cba`: Backend offline quality gates run [53242106370](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53242106370): **SUCCESS**. Layer 1, Layer 2, suite offline completa, tests P0, verificaciones Wix Cart/Transactions/TPV SDK y ESLint completados. El paso de publicar commit status fue **SKIPPED**, no PASS.
- PR #2431 [docs(audit): consolidate MVP blockers and latest Wix evidence](https://github.com/nachoortegazgz/marianmadridz/pull/2431) integrada en el SHA actual `bfd420713f48c0c34d0d3c3ee235e58d41081d97`. Consolida la continuidad del estado vivo y los bloqueos; no cambia el límite de aceptación Runtime.
- La integración GitHub no demuestra sincronización de código al Editor Wix. El sitio continúa en Draft.

## Runtime Preview / TPV — resultado y límites
- El informe recibido de la batería TPV read-only (runner commit `ab0e129567eaaaef227d5110be512df31f805aee`) terminó **FAIL** en `tpv-page-navigation`: `WIX_PREVIEW_MENU_ITEM_NOT_FOUND` para «Más...». La página TPV no quedó identificada (`tpvPageIdentity=NOT_VERIFIED`).
- Ese informe declara `authenticatedBrowser=false`, cinco cookies expiradas, `qa001=NOT_CONFIGURED`, cero métodos de negocio invocados y ningún pago, devolución, ticket Z ni hardware invocado. No demuestra un fallo funcional de TPV ni una prueba E2E completada.
- La causa de código del selector se corrigió y superó CI. **No se ha repetido Runtime Preview después del arreglo**; autenticación Preview, navegación real, identidad de página y E2E TPV siguen sin verificarse.
- El informe clasifica el CMS nativo de Editor Preview como no aislado/verificado y Wix Apps como compartidas con LIVE. Draft no demuestra aislamiento. No realizar escrituras QA, reservas ni operaciones TPV hasta verificar técnicamente aislamiento y gates de efectos externos.

## Aceptación y release
- CI offline de código: **PASS** en el SHA actual indicado.
- Runtime Preview autenticado, TPV E2E, persistencia/read-back, Bookings E2E y conciliación Wix Payments: **NOT VERIFIED / NOT RUN**.
- AEAT continúa aislada según la configuración canónica previa; no se modificó código AEAT oficial ni se invocaron remisiones.
- No se publicó Wix ni se desplegó el commit al tenant. **RELEASE: NO-GO** hasta completar Runtime autenticado, verificar aislamiento, ejecutar E2E autorizado y conciliar operaciones.

---

# CORTE VIGENTE — 2027-01-02 · main 990fabf

**HEAD verificado:** `main@990fabfe175cba52460801d7b9def75fb26026c5` (squash merge PR #2426). PR abiertas: **0** en la última lectura.

## Integración y CI exacta
- PR #2426 [fix(ci): prevent cancelling active booking QA runs](https://github.com/nachoortegazgz/marianmadridz/pull/2426): mergeada con `expected_head_sha=b2d9e7410d34431d977628a9a6c51f0aeb0a5b91`; merge commit `990fabfe175cba52460801d7b9def75fb26026c5`. El cambio evita cancelar una ejecución de QA Bookings activa. Checks sobre su head: Backend quality gates run [53239897047](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53239897047), Wix platform guards [53239897079](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53239897079) y Documentation quality [53239897101](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53239897101): **SUCCESS**.
- CI post-merge exacta de `main@990fabfe175cba52460801d7b9def75fb26026c5`: Backend offline quality gates run [53240124241](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53240124241): **SUCCESS**. Completó Layer 1, Layer 2, suite offline completa, tests P0 modificados, verificaciones Wix Cart/Transactions/TPV SDK y ESLint. El paso de publicar commit status fue **SKIPPED**, no PASS; el job y workflow concluyeron SUCCESS.
- El cambio de autorización TPV de PR #2361 ya está integrado en `f180100b310f8b4175271b2bfede1f3b16ab8090`: identidad Bookings conserva IDs con estado DISCONNECTED/PENDING; MEMBER autoriza mediante roles Wix y OWNER/STAFF por UUID; USER exige coincidencia exacta de wixUserId y rol website permitido, sin gate CONNECTED. Tests/checks de su head `da886633e3558ce1c4877d4fca2c304b910d634b`: Backend [53068882589](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53068882589), Wix platform guards [53068882595](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53068882595) y Documentation quality [53068882624](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53068882624): **SUCCESS**.
- La evidencia anterior de #2424 y su CI permanece en el corte histórico inmediatamente inferior; no se atribuye al nuevo SHA.

## Límite de aceptación Runtime y despliegue
- CI offline de código: **PASS** en el SHA indicado. Esto no acredita Runtime Wix, sincronización Git→Editor, autenticación Preview, Bookings E2E, TPV E2E, pagos ni conciliación Wix Payments.
- La última evidencia canónica disponible mantiene el sitio en Draft y advierte que el Test Site comparte CMS LIVE. No ejecutar escrituras de QA, reservas ni operaciones de TPV en ese plano compartido. No tocar CajaActual ni registros económicos.
- AEAT continúa aislada según el corte anterior: TEST_EXTERNAL, comunicaciones externas deshabilitadas, escrituras fiscales TPV deshabilitadas y PRODUCTION_APPROVED=false. No se modificó código AEAT oficial.
- No se ha publicado Wix ni se ha desplegado este commit al tenant. **RELEASE: NO-GO** hasta verificar Preview/Runtime, entorno de datos aislado, identidad/ACL, flujos E2E con read-back y conciliación, y aceptación operativa.

**Siguiente paso seguro:** ejecutar manualmente la batería Wix Preview **read-only** con sesión autenticada y revisar el artefacto. Para E2E con escritura, primero acreditar aislamiento CMS/Payments y contención de automatizaciones/notificaciones; no habilitar el workflow de escritura mientras falte esa evidencia.

---

# CORTE VIGENTE — 2027-01-02 · main 367d4ec

**HEAD verificado:** `main@367d4ec9efb336d0a7714bef2f522538a81e9667` (squash merge PR #2424). PR abiertas: **0**.

## CI post-merge exacta
- Backend offline quality gates run [53238311261](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53238311261): **SUCCESS** sobre `367d4ec9efb336d0a7714bef2f522538a81e9667`. Pasaron sincronización package/lockfile, sintaxis runners, Layer 1, Layer 2, suite offline completa, tests P0 modificados, verificaciones Wix eCommerce Cart/Transactions/TPV SDK y ESLint.
- Wix platform guards run [53238311083](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53238311083): **SUCCESS** sobre el mismo SHA; guardas de plataforma y enlaces Markdown correctos.
- La corrección #2424 limita la correlación persistida de claims de webhook a `bookingId` y `orderId`; el test rechaza persistir email/nombre. No se detectó otro defecto demostrable en el diff de esa PR. Esto no equivale a auditoría integral de todo el repositorio.

## TPV, pago simulado y Runtime
- El test unitario/offline de pagos parciales cubre selección de intent, confirmación externa, idempotencia/replay, parciales secuenciales y saldo pendiente. La suite offline pasó en Actions. Es simulación local con dobles; no es una operación en Wix Runtime ni prueba de conciliación real con Wix Payments.
- El workflow `.github/workflows/wix-preview-readonly-battery.yml` es explícitamente **read-only**: no crea ventas/pagos, no escribe anotaciones CMS ni agenda. El workflow `wix-published-site-runtime.yml` también es anónimo y read-only.
- Wix confirmó el sitio `188bed94-177c-4bc9-a9f0-35080d874f3e` en **Draft**, Editor clásico, Velo activo. El Test Site `?rc=test-site` comparte CMS LIVE; no es aislamiento de datos. No ejecutar anotaciones, reservas, pagos ni escrituras TPV contra ese tenant hasta disponer de aislamiento verificable y gates autorizados.
- La conexión GitHub disponible no expone `workflow_dispatch`; no se ha podido iniciar la batería Preview desde esta sesión. No existe artefacto de runtime Playwright ni read-back de anotaciones. **Runtime E2E = NOT RUN**, no PASS.

## AEAT y efectos
- `src/backend/internalConfig.js` fija `ENVIRONMENT_MODE=TEST_EXTERNAL`, `PRODUCTION_APPROVED=false`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false` y `AEAT_TPV_FISCAL_WRITES_ENABLED=false`. Se mantiene el aislamiento; no se modificó código oficial AEAT/VeriFactu/SIF/QR ni se invocó remisión.
- No se hicieron escrituras CMS, reservas, agenda, CajaActual, ventas, pagos, movimientos, devoluciones, arqueos/cierres, notificaciones, automatizaciones, jobs ni writers SharePoint.
- **Resultado:** CI offline post-merge PASS; pago simulado solo offline PASS; Runtime E2E con anotaciones y pago simulado en tenant **BLOCKED / NOT RUN** por Draft + CMS compartido + ausencia de workflow dispatch/sesión Preview. Release sigue **NO-GO** para aceptación Runtime.

**Desbloqueo mínimo:** proporcionar ejecución manual de `wix-preview-readonly-battery.yml` con sesión Preview válida para lectura. Para pruebas de escritura y pago simulado con anotaciones, primero habilitar un entorno CMS/Payments aislado y un workflow específico que use un proveedor de pago simulado sin llamadas a Wix Payments ni writers AEAT; revisar el diff y aprobar explícitamente esos efectos antes de ejecutarlo.

---

# CORTE VIGENTE — 2027-01-02 · main 43ecf65

**HEAD verificado:** `main@43ecf6595104282b13c6cb9883f1c854094afd64` (squash merge PR #2416). Este addendum reconcilia el estado vivo anterior; los cortes históricos que siguen debajo conservan valor cronológico, no prevalecen sobre este encabezado.

## GitHub y CI verificados en este corte
- PR abiertas: **0** (búsqueda `is:pr is:open`).
- PR #2416 integrada por squash en `43ecf6595104282b13c6cb9883f1c854094afd64`; PR #2417 cerrada sin merge porque el compare `main...head` devolvía `files=[]`, `changed_files=0`, `additions=0`, `deletions=0` y la rama estaba divergida. La decisión y evidencia quedaron comentadas en la PR.
- CI post-merge exacta de `main@43ecf659...`: Backend offline quality gates run [53228551494](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53228551494) **SUCCESS**; Documentation quality run [53228551491](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53228551491) **SUCCESS**. El job Backend completó Layer 1, Layer 2, suite offline, P0, SDK Wix y ESLint. El paso de publicar commit status fue SKIPPED; no convertirlo en PASS ni inferir un status requerido.
- Wix platform guards: no se observó run post-merge para este SHA (los cambios integrados fueron documentales). No atribuirle PASS en el SHA de main; los checks PR de #2416/#2417 no sustituyen ese dato.
- La rama `main` se leyó como protegida por endpoint de branches, pero `protection.enabled=false` y required status checks vacíos. No afirmar que existan branch protection rules efectivas.

## Wix Runtime y aceptación E2E
- Lectura Wix actual: sitio `188bed94-177c-4bc9-a9f0-35080d874f3e` sigue **Draft**, Editor clásico, Velo activo; Bookings, Payments, Stores Catalog V3, Members Area e Invoices V1 instalados.
- El workflow `.github/workflows/wix-preview-readonly-battery.yml` requiere `workflow_dispatch`, una URL exacta de Editor Preview y el secret `WIX_TPV_STORAGE_STATE_JSON` para TPV autenticada. El job Bookings público está configurado para `expected_site_state=draft` como SKIPPED. El workflow TPV sandbox/Test Site también es read-only, pero `?rc=test-site` comparte CMS LIVE.
- La conexión GitHub disponible en esta sesión no expone una acción `workflow_dispatch`; no se ha despachado la batería. No hay artefacto de Playwright ni evidencia de sesión Preview autenticada. Por tanto **Runtime E2E = NOT RUN**, no PASS.
- No se ejecutaron mutaciones CMS, reservas, ventas, pagos, movimientos, devoluciones, arqueos/cierres, notificaciones, automatizaciones, jobs, SharePoint writers ni remisiones AEAT. No se publicó Wix.
- La frontera de seguridad sigue vigente: no ejecutar workflow de escritura TPV, resetear `CajaActual` ni tratar `rc=test-site` como sandbox. La anotación humana del workflow de escritura tampoco está acreditada como persistida/read-back en CMS.

## Estado de entrega
- **GitHub integración documental:** PASS para checks post-merge disponibles; cero PR abiertas.
- **Wix Runtime autenticado / navegación TPV / Bookings:** NOT RUN.
- **E2E con persistencia, read-back y conciliación:** BLOCKED por falta de dispatch/sesión autenticada y entorno CMS aislado; ningún efecto económico ejecutado.
- **RELEASE: NO-GO.** Siguiente desbloqueo concreto: ejecutar manualmente `wix-preview-readonly-battery.yml` desde GitHub Actions con `expected_site_state=draft`, URL canónica Preview y secret de sesión almacenado en GitHub Environment; revisar artefactos anonimizados. Después realizar capturas visuales/ACL según el handoff. No habilitar writes.

---

# CORTE VIGENTE — 2027-01-02 · main 2ce94c3

**HEAD verificado:** main@2ce94c30db118e473c544adf7d3c82037ea12246 (merge squash PR #2412). El estado funcional/tenant se mantiene como se verificó en la auditoría live de 3c36fbb y se reconciliaron los grafos/matriz E2E en 54e09f4. Este encabezado corrige el puntero de STATE-NOW tras integrar PR #2412.

- PR #2412 integrada; CI en su SHA de head 54902cdc8f1c5eedbd5751b2a51e64e7404d8a78: Backend offline quality gates, Wix platform guards y Documentation quality SUCCESS.
- Post-merge main: Documentation quality run 53218199495 estaba QUEUED al redactar. Al ser un cambio solo documental, no se observó trigger push de Wix platform guards ni backend en el corte. No atribuir esos checks al SHA 2ce94c3 sin evidencia.
- Wix Draft, CMS compartido; miembro QA APPROVED, roles TPV personalizados y ACL de página no verificados. No publicar ni ejecutar E2E de escritura.
- TPV #2400 retry de navegación integrado (Runtime NOT RUN); #2405 CSS responsive integrado (visual Preview NOT RUN); TPV-09 offline con dobles locales, no Runtime.
- CajaActual bootstrap canónico implementado en código, pero no ejecutar sobre singleton compartido. Reset Estado Cero PR #2402 es evidencia fechada; hacer read-back antes de cualquier operación futura.
- SharePoint lectura marian@: 2027/01 vacía, 2026/12 con 3 elementos, listas MM_Integration con SIMULACRO/QA; writer Runtime no ejecutado.
- AEAT fail-closed: TEST_EXTERNAL, escrituras fiscales TPV false, comunicaciones externas false, aprobación producción false; módulos oficiales sin cambios.
- RELEASE NO-GO. Mantener Bookings writes, cobros reales, notificaciones, automatizaciones, jobs, Graph writers y remisiones AEAT bloqueados.

**Siguiente acción:** operador en Wix Editor autenticado ejecuta batería read-only con expected_site_state=draft; revisa artefacto y navegación TPV; después captura visual 1366×768 y 1100×640 y verifica ACL/roles. No ejecutar workflow TPV write ni publicar.

---

# CORTE VIGENTE — 2027-01-02 · main 54e09f4

**HEAD verificado:** main@54e09f413344663821cd6dfaaf788c48e19644b0. La matriz E2E y los grafos ya incluyen la revalidación Draft mediante el commit 54e09f4; este addendum actualiza el puntero de estado que seguía en 6f9a0bc. Fuente live principal: [Revalidación live y handoff operativo — 2027-01-02](audits/2027-01-02-live-revalidation-and-handoff.md).

- **RELEASE NO-GO.** Wix Draft, Editor clásico, Velo activo; CMS compartido con LIVE. No reservas/cancelaciones E2E, reset CajaActual, cobros reales, notificaciones, automatizaciones, jobs, SharePoint writers ni AEAT.
- Miembro QA figura APPROVED; roles personalizados TPV y ACL de página no verificados.
- TPV #2400 retry navegación integrado (Runtime autenticado NOT RUN); #2405 CSS responsive integrado (visual Preview NOT RUN); TPV-09 es offline con dobles locales, no Runtime.
- CajaActual bootstrap canónico está implementado con lock, singleton fijo y read-back; no se ha ejecutado en tenant ni sustituye un singleton existente. Evidencia histórica de reset PR #2402 no sustituye un read-back inmediato.
- SharePoint lectura marian@: 2027/01 vacía, 2026/12 con 3 elementos, listas MM_Integration con SIMULACRO/QA; ACL de carpetas examinadas sin cambios; writer Runtime no ejecutado.
- AEAT en main: TEST_EXTERNAL, escrituras fiscales TPV false, comunicaciones externas false, aprobación producción false; módulos oficiales intactos.
- El commit 54e09f4 actualiza grafos y matriz E2E con Draft. Backend push run 53217832970 SUCCESS; Documentation run 53217832943 SUCCESS y status Markdown local links SUCCESS. Consultar resultado del backend antes de atribuir CI completo al HEAD. Wix platform guards no se observó en push documental.

**Siguiente acción:** operador desde Wix Editor autenticado ejecuta batería read-only con expected_site_state=draft y revisa artefacto; después captura visual TPV en 1366×768 y 1100×640 y verifica ACL/roles. No ejecutar el workflow TPV write ni publicar.

**Esta sesión:** actualización documental únicamente; sin escrituras Wix/CMS/M365 ni efectos económicos/externos.

---

# Addendum de revalidación — 2027-01-02 · main 6f9a0bc

**Baseline verificado en GitHub:** `main@6f9a0bc973da68f214271c4159624fa914ba399f`. La búsqueda de PR abiertas devuelve **0**. PR #2405 (layout responsive TPV) y #2406 (cierre documental) están fusionadas. El HEAD actual es un commit documental posterior que refresca evidencia de identidad TPV; su propio addendum menciona el padre `0edc1c8...`, no el HEAD posterior, por lo que este addendum prevalece para la referencia de rama.

**CI exacta:** PR #2405 pasó Backend, Wix platform guards y Documentation sobre `279288d30dc0839a772b437b61e3b85e6e05a522` (runs 53215733262, 53215733240 y 53215733252). PR #2406 pasó los tres checks sobre `65e8eaed0482fa7e857b378964b61d39d38886f8` (53215981346, 53215981347 y 53215981377). Post-merge `main@0edc1c8...`: Backend 53216140662 y Documentation 53216140700 SUCCESS. En el HEAD actual `6f9a0bc973da68f214271c4159624fa914ba399f`: Backend 53216914545 y Documentation 53216914441 SUCCESS. Wix platform guards no se disparó en push porque los commits posteriores fueron solo documentación y el workflow limita paths de push a código/tests/scripts/workflow; sus runs PR sí fueron SUCCESS. El endpoint de commit statuses del HEAD actual expone únicamente `Markdown local links=success`; no declarar los tres contextos de status publicados en main.

**Código TPV inspeccionado en main:** A1 (#2400) está integrado y tiene tests de navegación; Runtime Preview autenticado no se ha repetido. A2: `initializeTpvCaja()` usa lock, singleton fijo, `new Date()`, bootstrap canónico a cero/CERRADA, no sustituye un singleton existente y exige read-back; `docs/ESQUEMA_CMS.md` declara CajaActual revisión 24/87 campos y documenta el constructor canónico. A3: `tpv-09-persistent-sequential.integration.test.mjs` ejecuta `abrirSesionCaja`, tres cobros secuenciales por WebMethod con read-back de venta/pago/movimiento y cierre Z; prueba offline con dobles locales, no Runtime Wix. Issues #1918 y #522 siguen abiertas. La implementación de identidad/roles y sus tests contractuales siguen presentes en main; el commit documental actual no cambia ese código.

**Wix — lectura actual:** MetaSite `188bed94-177c-4bc9-a9f0-35080d874f3e` sigue en **Draft**, Editor clásico, Velo activo, EUR/Europe-Madrid; Bookings, Members Area, Payments, Stores V3 e Invoices V1 están instalados. El miembro QA por email existe y figura APPROVED. La consulta de miembros no devuelve roles; la búsqueda de documentación Wix no identificó un endpoint de lectura para los dos roles TPV personalizados. Roles efectivos, ACL de páginas y sincronización Editor↔GitHub quedan sin certificar. No se accedió a Wix Editor/Preview ni se publicó.

**SharePoint — lectura actual con la conexión marian@:** Biblioteca `MarianMadrid_RegistroFiscal` identificada. `08_Documentos/2026/12` tiene 3 hijos; `2027/01` existe y está vacía (ChildCount 0); bajo `2027` existen las 12 particiones mensuales 01–12. En `2026/12`, `2027/01`, `02`, `03`, `04` y `06`, las ACL de carpeta muestran Integrantes=read, Propietarios=owner, Marian/admin=write y Contable=read; además aparece un permiso de enlace existingAccess/read sin identidad resoluble. Esto no demuestra herencia rota ni la configuración de append-only. Las cuatro listas MM_Integration existen: Events=1, Reconciliation=2, DeadLetter=1, Health=2; los elementos leídos están marcados SIMULACRO/QA y no acreditan integración real. El conector de permisos solo inspecciona archivos/carpetas: ACL de listas, índices únicos, herencia de listas, `Wix_AppendOnly_SinBorrado` y límite de 500 versiones no están expuestos.

**Efectos y límites:** no se crearon carpetas, no se cambiaron ACL/listas/índices/versionado, no se tocaron datos CMS/caja, pagos, reservas, notificaciones, automatizaciones, jobs, writers Graph ni AEAT. El estado cero de código no autoriza a sustituir el singleton compartido. AEAT en código main permanece `TEST_EXTERNAL`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`, `PRODUCTION_APPROVED=false`; los módulos oficiales AEAT no se modificaron.

**Issues pendientes reconsultadas:** #2236, #2254 (P0), #520 (P0), #1210 (P0), #1204 (P0), #1918, #525 (P0), #290 (P0), #416 (P0), #523 (P0), #522 (P1), #1616 y #2255 siguen OPEN.

**Decisión:** RELEASE **NO-GO**. No ejecutar el workflow TPV controlado ni resetear CajaActual; Wix Preview/Test Site usa CMS compartido. Siguiente paso seguro: el operador, desde Wix Editor con sesión autenticada, ejecutar la batería read-only en Draft y comprobar navegación, ACL/roles y layout responsive; después documentar resultados y sincronización manual de los cinco HTML. Las acciones no expuestas por los conectores y las tareas Entra ID/admin@ quedan asignadas en el acta enlazada: [revalidación live y handoff 2027-01-02](audits/2027-01-02-live-revalidation-and-handoff.md).

---

# Revalidación de estado — 2027-01-01 · SharePoint owner-authorized sync

**Decisión vigente:** el propietario autoriza la sincronización incremental general Wix → Microsoft Graph → biblioteca canónica MarianMadrid_RegistroFiscal. La implementación sin latch se integró mediante PR #2374 (squash) en `main` @ `0b8a928ed736d42ed721ea5951b9af10b72b6346`. El código ya no contiene `SHAREPOINT_SYNC_CONFIG.ENABLED` ni `SHAREPOINT_SYNC_DISABLED`. Los checks pre-merge pasaron sobre el head `1262473e710a8a0bade541d60fc338f458b5d48e`. Los checks post-merge pasaron sobre `main@0b8a928ed736d42ed721ea5951b9af10b72b6346`: Backend quality gates SUCCESS (211 suites, 1.792 pass, 0 fail; run 53160821507), Wix platform guards SUCCESS (run 53160821618) y Markdown local links SUCCESS (run 53160821562).

**Controles que permanecen en la rama:** proyección allowlist y minimización, bloqueo de campos personales no aprobados, validación de destino canónico, credenciales y permisos Graph, lock, idempotencia create-only, SHA-256/read-back, cursores CAS, paginación y presupuesto. `EXECUTION_TRACES_SYNC_ENABLED=false` sigue aislando el dominio de trazas, que no forma parte del sync de negocio por defecto.

**Estado de aceptación:** el job `syncSharePointRegistryJob` está declarado en `jobs.config` cada hora y llama al runner normal en `main`. No se ha verificado que el SHA de la rama esté desplegado en Wix Draft/Runtime, que el cron tenant esté instalado/activo ni que el writer general haya completado upload/read-back desde Wix. No declarar E2E PASS hasta evidencia real. La autorización del propietario permite la sincronización general, pero no autoriza publicación comercial ni remisión AEAT.

**Revalidación de contención y privacidad — Wix 2027-01-01:** Automations V2: 12 activas iniciales; se desactivaron de forma reversible 2 APPLICATION de formulario y 3 PREINSTALLED modificables; read-back final = 7 ACTIVE, todas PREINSTALLED con `disableStatusChange=true`. No se dispararon triggers ni notificaciones. Members Custom Fields: 13 metadatos; email custom y alergias/medicación PRIVATE; campos de dirección, nacimiento, teléfono y check-in PRIVATE; default privacy PRIVATE; perfil visible solo a miembros autenticados; candidatos a perfil público ANYONE. No se leyeron valores personales ni se ejecutó prueba anónima Runtime. Issue #2254 sigue abierta por verificación Runtime; #520 sigue abierta por 7 automatizaciones protegidas e historial no disponible.

**Integridad:** no se han modificado datos CMS, cursores, locks, ACL, secretos, permisos Graph ni archivos SharePoint. Sí se modificaron estados de cinco automatizaciones mediante Update Automation V2, con read-back y configuración preservada.

---

# Addendum de revalidación live — 2026-12-31

**Base funcional `main`:** `91c199e07ec04331a8c47c0fa699a2551ee4b661`. PR #2351 añadió solo documentación y quedó fusionada en `3bb1e4c602715e966c6f12269ef83ed304b2b8ef`; el código Runtime no cambió. Las evidencias de snapshots anteriores en este documento son históricas; este addendum prevalece para el estado actual.

## Cambios integrados
PR #2337 (bloqueo temporal SharePoint, posteriormente supersedido por la decisión del propietario de 2027-01-01), #2338 (checklist), #2339 (slug canónico), #2341 (purga legacy ALERT), #2342 (bridge), #2343 (invalidación por webhooks), #2344 (auditoría Render TEST_EXTERNAL), #2348 (gates CSV Z), #2349 (retención expiresAt), #2350 (fallo parcial de caché) y #2351 (auditoría documental) integradas. PR #2339/#2343/#2348/#2349/#2350 tienen Backend/Wix guards SUCCESS en PR y post-merge; PR #2344 tiene Backend/Documentation PR y post-merge SUCCESS.

## Wix CMS / Bookings — lectura live read-only
- ControlOperativo=199; 5 COMPENSATION COMPLETED; 0 PENDING_RECOVERY; 2 WEBHOOK_CLAIM FAILED_RETRYABLE (attempts=1, HANDLER_FAILED); 21 ALERT sin expiresAt (20 OPEN, 1 RESOLVED).
- CitasF2=25; una fila QA identificada CONFIRMED/NOT_PAID. 19 bookings nativos CANCELED/PAID no tienen proyección CitasF2.
- CajaActual=1 singleton OPEN, apertura/cash/expected/counted=300 EUR, difference=0; `posIntegrationStatus=PENDING_RECONCILIATION`, salesCount=0 y ticketSequence=0. MovimientosCaja=1 QA sintético (25 EUR, sin session/order/transaction); TransaccionesTPV=14 QA simulated/simulated-failed/simulated-refund. AeatFiscalLedger=0, AeatFiscalOutbox=0 y LibroAsientosContablesDetalle=0.
- Privacidad P0 en verificación: Members/FullData=13 y Members/PublicData=9, ambas read ANYONE; `custom_alergias-med` defaultPrivacy PRIVATE, email custom PUBLIC; perfiles visibles a miembros autenticados (9 PUBLIC/4 PRIVATE). Sin lectura anónima Runtime ni valores. Issue #2254 elevada a P0.
- 5 de los 19 bookings se correlacionan con pedidos eCommerce PAID, pago APPROVED y cero refunds; 14 no tienen pedido eCommerce PAID coincidente. No hay movimientos TPV/caja coincidentes.
- Issue #523 reabierta y elevada a P0 con IDs y correlación; no se borraron alertas ni se reintentaron claims.

## Catálogos e impuestos
- Stores V3: 24 productos; 23 heredan grupo Productos y uno lo asigna explícitamente. Grupo Productos ES=21%.
- Bookings V2: 94 servicios (70 visibles, 24 ocultos); grupo predeterminado Servicios ES=21%. Terapia de Alisado Espejo Premium=45 minutos.
- Grupo POS sin impuestos ES=0% existe pero no está asignado a productos; el builder fiscal rechaza tasas <=0.

## Gates e invariantes
- AEAT: `TEST_EXTERNAL`; `AEAT_TPV_FISCAL_WRITES_ENABLED=true`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`, `PRODUCTION_APPROVED=false`.
- Render Blueprint `exs-dcr6ng3l550s73ead2rg` creado en Nacho's workspace, `autoSync=false`, `existingResources=create_new`; plan falló `need_payment_info` para DB/API/worker, `resources=[]`. No recursos ni certificados.
- SharePoint: writer incremental general sin interruptor global; cron horario programado y runner directo. Runtime Wix, cron tenant, permisos Graph app-only y upload/read-back del writer general pendientes. `EXECUTION_TRACES_SYNC_ENABLED=false` conserva el carril de trazas cerrado. La partición 2027/01 está provisionada; Runtime Wix, permisos Graph app-only y read-back del writer general pendientes.
- Bridge `PROTOCOL_VERSION=1`; pagos TPV V1 EFECTIVO/TARJETA/BIZUM. Invoices V1, Gift Cards y Pricing Plans no activos en TPV V1. `tpvValidation.normalizePayments()` aún rechaza más de un pago por venta (`TPV_PAYMENT_BATCH_UNSUPPORTED`); multi-tender solicitado no está implementado.
- Release **NO-GO**: faltan Runtime Wix, sincronización/publicación Editor, ACL efectivas, conciliación económica de los 19 bookings y gates operativos.

---

# ESTADO CONSOLIDADO — 2026-12-31 (post PR #2315)

**Baseline funcional post PR #2315:** `b39a8c1c8a300c59bb8446bc03c74b10165fe3dd`; actualizaciones documentales posteriores registran la misma evidencia sin alterar lógica TPV.
**HEAD funcional/documental consolidado:** `c6147875809e7eb17496ed148e933ab124c3d555` (incluye PR #2315, PR #2319 y actualización de estado PR #2320).
**PR #2315 integrada** por squash en `b39a8c1c8a300c59bb8446bc03c74b10165fe3dd`; PR #2312, #2311, #2310 y #2308 también integradas. PR #2316 y #2317 cerradas sin merge por estar supersedidas (auditoría ya consolidada y rama duplicada anterior a #2315). PR #2319 integrada por squash en `26243dfbf2218604ac581673228e949525e9f419`, con plan maestro Wix→SharePoint, evidencias sintéticas y actualización del índice de integraciones. PR #2320 integrada por squash en `c6147875809e7eb17496ed148e933ab124c3d555` para reconciliar este estado consolidado. PR #2316, #2317 y #2318 cerradas sin merge por supersedidas; no quedan PR abiertas. **Issues abiertas:** 34. **RELEASE: NO-GO.**

## GitHub y CI

Matriz maestra TPV vigente: [TPV-DEVELOPMENT-MATRIX](TPV-DEVELOPMENT-MATRIX.md). Contiene 33 entregables trazables, 15 escenarios E2E, contratos de registro/conciliación, fases, DoD, métricas y gates de aislamiento. PR #2315 fusionada: contratos de accesibilidad/bridge/runner y matriz maestra. CI PR [52915566269](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52915566269) backend, [52915566223](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52915566223) platform guards y [52915566218](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52915566218) documentación: SUCCESS. Post-merge main: [52915764279](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52915764279) platform guards, [52915764239](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52915764239) documentación y [52915764252](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52915764252) backend: todos completed/SUCCESS. Suite offline: 206 suites, 1.759 PASS, 0 FAIL; Layer 1/2, P0, SDK Wix y ESLint PASS. La matriz [TPV-DEVELOPMENT-MATRIX](TPV-DEVELOPMENT-MATRIX.md) tiene 33 entregables y 15 escenarios E2E.

PR integradas:
- #2292 `b82e90f14de7989912c5fb930a6990121fe1dd4f`, #2293 `75a065040a33759c3993ecd241a49e50e8a68b45`.
- #2294 `629cb96bb0ffa4799b304bd5293b9e55e35ecd4e`, #2295 `59e2ae255076f025fb8c0940555434ab01b1e868`, #2297 `3375b4aaf5ecd2023f79608843df71c7775c5593`, #2299 `347e0b5aba4a8471955b6f4f48cdc8c253e83f56`.
- #2300 fix de timestamp TPV `265cd1e4ce4f9c35f7296a79b23c0dd064b98fb1`.
- #2304 test contractual `1c65574bd2e6131d7a01cae35c542c25f638147f`.
- #2306 test contractual acotado `bdccc78335c834b34be36af6ce34c3b37b2526e5`.
- #2309 interfaz TPV táctil, teclado numérico, test contractual y conciliación Wix/CMS `86623f506ea51396929de44bc23b3015a53d36e3`.
- #2310 elimina el filtro UI por roles/capacidades; Wix Members ACL nativa es la única frontera de acceso/visibilidad de la página. Merge `b1c96bafeafc5cde1f2ab941936f159f307fd3d9`.
- #2308 retiró inicialmente el gate; PR #2337 lo restauró temporalmente. Esa reversión quedó supersedida por la decisión explícita del propietario del 2027-01-01: retirar el interruptor global y ejecutar el runner normal. La aceptación Runtime/Graph sigue pendiente.
- #2311 audita TPV, Wix Apps y colecciones; añade contratos de botones/bridge y corrige `CitasF2.dateYmd` DATETIME y lookup por slot. Merge `88657755b1bb4f209a207f6c9fc43da851838b8d`.

CI de PR #2309, head `c4066f44030a82035c684e132010914f0f899d38`:
- Backend offline quality gates: [52903907508](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52903907508) — SUCCESS (Layer 1, Layer 2, suite offline completa, P0, verificadores SDK Wix y ESLint).
- Wix platform guards: [52903907580](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52903907580) — SUCCESS.
- Documentation quality: [52903907493](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52903907493) — SUCCESS.

CI post-merge `main@88657755b1bb4f209a207f6c9fc43da851838b8d`: Backend offline quality gates [52911475063](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52911475063), Documentation quality [52911475006](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52911475006) y Wix platform guards [52911474958](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52911474958): los tres completed/success. Backend: Layer 1, Layer 2, suite offline completa, P0, SDK Wix y ESLint correctos.

La protección de `main` sigue sin verificar: la consulta previa devolvió HTTP 403 al consultar branch protection. CI SUCCESS no demuestra que los checks sean obligatorios. La búsqueda GitHub `repo:nachoortegazgz/marianmadridz is:open` devolvió cero PR abiertas en esta revalidación.

## Código y deuda

- Plan completo y criterios de aceptación TPV: [Matriz maestra de desarrollo TPV](TPV-DEVELOPMENT-MATRIX.md). PR #2315 añade `tpv.simulation-e2e-accessibility.contract.test.mjs` y `docs/audits/2026-12-31-tpv-e2e-simulation-accessibility.md`; los contratos verifican el focus trap real y separan rutas internas del controlador de acciones UI.

- PR #2285 retiró la generación/eliminación de trazas sintéticas y los marcadores QA automáticos; se conserva lectura histórica.
- PR #2288 incorporó capacidades derivadas en backend; PR #2310 retiró su consumo desde `#htmlTPV`. Los guards server-side permanecen independientes de la visibilidad de página.
- PR #2291 añadió nombres accesibles a seis controles dinámicos TPV y contratos de accesibilidad/Wix Apps.
- PR #2309 auditó 56 botones estáticos (33 IDs únicos); el único ID sin listener es `tabPersonalizada`, deshabilitado deliberadamente. Añadió teclado numérico accesible para `#paymentAmount` y rediseño táctil modular.
- PR #2310 consolidó UI sin filtros de roles/capacidades; Wix Members ACL nativa es el único filtro de acceso/visibilidad de la página. Se conservan precondiciones operativas y guards backend de WebMethods.
- PR #2308 eliminó `SHAREPOINT_SYNC_CONFIG.ENABLED`; `syncSharePointRegistryJob` ejecuta el runner normal y `EXECUTION_TRACES_SYNC_ENABLED=false` continúa como gate independiente.
- PR #2300 declara un único `operationTimestamp` en `registrarVentaCore`; metadatos de venta y payment intents reutilizan esa instancia.
- PR #2304/#2306 añadieron contrato para el timestamp compartido. La prueba duplicó una aserción equivalente en dos rangos; el trabajo posterior conserva la más estricta, dentro de `paymentSelection`.
- PR #1959/#1962: tender offline/mixto/no conciliado deriva a `MANUAL_REVIEW_REQUIRED`; #1918 sigue pendiente de Runtime/read-after-write, retry incierto, idempotencia y conciliación end-to-end.
- La deuda de SDK Wix/lockfile y catálogo legado permanece delimitada; no eliminar paquetes sin reconciliación con módulos instalados y read-back CMS.
- Auditoría revalidada: [2026-12-31 TPV access, operability and CMS/Wix reconciliation](audits/2026-12-31-tpv-access-roles-buttons-cms.md). Inventario: 56 botones, 33 IDs; único control ID no cableado es `tabPersonalizada`, deliberadamente disabled. Los controles dinámicos se enlazan por atributos `data-*`. Los 26 tipos de request del controlador tienen dispatch.
- Relectura Wix CMS: 10 colecciones responden HTTP 200; nueve esquemas TPV consultados exponen permisos `ADMIN` para read/insert/update/remove. Esto sustituye la fotografía anterior `PRIVILEGED/CMS_EDITOR`. `dataAccess.js` usa `@wix/data` con `auth.elevate` centralizado y políticas backend.
- Recuentos live: `CajaActual=0`, `ControlOperativo=194`, `MovimientosCaja=1`, `TransaccionesTPV=8`, `HistoricoCierresZ=0`, `CitasF2=24`, `ServiciosCatalogo=95`, `ComplementosCatalogo=71`, `RegistroIntegracion=1`, `MapaStaff=7`.
- Lectura acotada: las ocho `TransaccionesTPV` son `qa-evidence` simuladas con claves `TPV-*`, no Orders reales. `MovimientosCaja` contiene una anotación QA aislada sin `transactionId/sessionId`. `CitasF2` tiene 24 no pagadas: una `SYNTHETIC_TEST`, 23 sin `recordNature`; requieren conciliación nativa antes de cualquier migración/limpieza/liquidación. `CitasF2.dateYmd` es físicamente DATETIME pero los 24 registros son mixtos (10 strings, 14 DateTime); el filtro por string y DateTime devuelve 6 y 5 filas respectivamente para el mismo día. Corregidos los nuevos writes para normalizar a Date y la detección de slot para usar `serviceId + slotStart + slotEnd`; históricos no migrados.
- Catálogos nativos revalidados: Bookings Services V2 70 visibles; Stores Catalog V3 24 productos, con `V3_CATALOG`. `CitasF2` es proyección/candidato; `tpvReservas.web.js` verifica Extended Bookings, Orders y transacciones antes de presentar/liquidar saldos.
- Wix GetSiteContext confirma Bookings, Stores V3, Members Area, Payments, Gift Cards, Invoices V1 y Forms & Payments instalados. TPV integra Bookings/Stores/CRM/eCommerce; Gift Cards no tiene adapter de saldo, Wix Payments no se usa para captura TPV y no hay writer de Invoices V1. Los botones no soportados permanecen disabled.
- No se ejecutó venta, cobro, devolución, movimiento, reserva, Ticket X/Z, exportación ni escritura CMS. No se ha demostrado una conciliación transaccional real.

## Estado Wix y aceptación

GetSiteContext revalidado el 2026-12-31: sitio Marian Madrid Peluquería y Estética en estado Draft, Wix Editor clásico, Velo activo, EUR y Europe/Madrid. Apps instaladas: Bookings, Stores V3, Members Area, Payments, Gift Cards, Invoices V1, Forms & Payments, Blog y Promote SEO. La integración no expone la ACL efectiva de la página TPV ni demuestra que el código del repositorio esté sincronizado/publicado en Wix Editor. No se ha ejecutado Preview/Runtime ni E2E autenticado. La verificación de accesibilidad es estática/contractual, no con lector de pantalla real.

## Gates e invariantes

- AEAT/Veri*Factu: `AEAT_TPV_FISCAL_WRITES_ENABLED=true` en `TEST_EXTERNAL`; comunicaciones externas deshabilitadas y `PRODUCTION_APPROVED=false`.
- SharePoint: writer incremental general sin interruptor global; cron horario programado y runner directo. Runtime Wix, cron tenant, permisos Graph app-only y upload/read-back del writer general pendientes. `EXECUTION_TRACES_SYNC_ENABLED=false` sigue siendo independiente y cerrado. La biblioteca y partición `2027/01` han sido verificadas por el operador; Runtime Wix, permisos efectivos app-only, upload/read-back del writer general y conciliación E2E siguen pendientes.
- Fichajes: `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- Hardware TPV no homologado; no inferir captura/settlement real de tarjeta o Bizum.
- No usar Wix Test Site como sandbox aislado sin demostrar aislamiento de CMS y efectos externos.
- No ejecutar cobros, notificaciones, automatizaciones, writers externos, remisiones AEAT ni publicación sin autorización y gates.

## Bloqueadores prioritarios

**P0:** #520 automatizaciones activas; #1212 checkout Bookings no productivo; #1210 lifecycle F2; #1204 pago tardío Cart V2; #525 CAS/serialización CajaActual; #290 claims webhooks; #416 compensaciones/caja; #441 webhook fiscal POS.

**P1:** #1918 aceptación Runtime de pagos offline; #1616 roles TPV Runtime; #210 branch protection; #2255 Wix Editor/GitHub; #2254 privacidad Members; #2236 My Bookings F1-only; #522 flags de pago; #291 política CMS; #261 ledgers; #173 SharePoint/Graph (issue conserva diseño QA antiguo que debe reconciliarse); #188/#211 E2E; #164/#159/#162 seguridad y recuperación Bookings; #237/#224/#972 integraciones de inventario, staff y POS.

**P2 / fuera MVP:** #1931 SDK Wix; #1902 Members Area; #415 MapaStaff/DatosFiscales; #209 Veri*Factu; #1792 AEAT/calendario; #1640 backlog general.

## Siguiente trabajo

1. Resolver integridad #525/#290/#416 con pruebas controladas, correlación y read-back en entorno realmente aislado.
2. Obtener entorno Bookings no productivo realmente aislado y resolver #1212/#1204/#1210.
3. Completar aceptación Wix Runtime de ACL de página/roles backend, TPV, F1/F2, pagos offline y accesibilidad asistiva.
4. Verificar por lectura autenticada el estado actual de Wix Editor/Published, Apps, ACL y conciliación CMS; documentar SHA sincronizado. No publicar ni ejecutar escrituras comerciales como parte de esta fase.
5. Reconciliar SharePoint/Graph: identidad app-only efectiva, grant/ACL, upload/read-back hash, cursores/idempotencia y conciliación E2E; `EXECUTION_TRACES_SYNC_ENABLED=false` sigue excluyendo trazas.
6. Obtener permisos de administración GitHub para verificar/proteger `main` y required checks.

**Regla:** ningún PASS offline equivale a Runtime/E2E. No declarar release GO sin read-back y aceptación operativa.


## Referencia funcional histórica exigida por contrato

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Es una referencia histórica contractual; no es HEAD actual ni evidencia de publicación o Runtime.

TPV y lectores operan sobre la **misma colección física `MovimientosCaja`**. **No hay dos colecciones físicas ni una caja unificada**; distinguir ledger físico, proyecciones y fuentes nativas por contrato.

Release comercial permanece **NO-GO** hasta completar aceptación Runtime/E2E, conciliación y criterios del propietario.


## Addendum de consolidación GitHub y arquitectura TPV — 2026-12-31

**Baseline verificado antes de este cambio:** `main@4af45975e51517e54b6f85bc253ebdeffe3d86bc`, commit de PR #2325. La auditoría API confirmó cero PR abiertas y tres checks del HEAD con conclusión `success` (Backend quality gates, Markdown local links y platform-guards). Estos checks prueban CI offline del SHA, no aceptación Runtime ni despliegue.

**Consolidación documental propuesta en esta rama:** `docs/tpv-wix-pos-orchestration-20261231`. Se amplía [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md) con §20, que define la TPV personalizada como orquestador y Wix como fuente de verdad por dominio (Stores, Bookings, Gift Cards, Pricing Plans, Orders/Payments e Invoices), además del ledger TPV. Incluye registro maestro de correlación, idempotencia, read-back, recibos post-confirmación, conciliación por método, caja append-only, límites de España/proveedor presencial y matriz de gates.

**Límites de implementación conservados:** la sección nueva es arquitectura objetivo, no prueba de integración activa. Se preserva el estado actual documentado: Gift Cards sin adapter de saldo; Wix Payments no usado como captura TPV; tarjeta/Bizum manuales/externos sin confirmación técnica PSP; Invoices V1 sin writer fiscal TPV; Pricing Plans pendiente de validar API/tenant; AEAT/Veri*Factu aislada. No se habilitan tender nuevos, writers, pagos, automatizaciones, notificaciones ni escrituras fiscales.

**Gobierno GitHub:** el endpoint de ramas confirmó `main.protected=false`. La lectura de Branch Protection devolvió HTTP 403 `Resource not accessible by integration`; por tanto no fue posible activar ni verificar reglas/required checks desde esta conexión. No afirmar que main está protegido. La búsqueda de PR abiertas devolvió cero. Se inventariaron ramas con búsqueda paginada (más de cien ramas en el primer conjunto); no se borran ramas históricas sin comparar su tip/diff con main y confirmar ausencia de trabajo exclusivo. La limpieza destructiva queda pendiente de permisos/inventario completo.

**PRs cerradas sin merge:** se conservan como cerradas/supersedidas cuando el trabajo está cubierto por commits posteriores; no reabrir ni fusionar automáticamente. Revisar cualquier rama con cambios exclusivos antes de archivarla. Los checks SUCCESS del HEAD no sustituyen review ni Branch Protection.

**Estado de liberación:** `RELEASE: NO-GO`. Esta consolidación documental no cambia publicación Wix, configuración de tenant, permisos externos, pagos, ledger productivo ni gates AEAT. El siguiente gate tras merge es revisar el CI de esta PR, reconciliar STATE-NOW con el SHA de merge y gestionar Branch Protection con un principal que disponga de permiso de administración del repositorio.


## Reconciliación tras PR #2327 y ejecución Capa 0 — 2026-12-31 11:03 Europe/Madrid

- **HEAD funcional inmediatamente anterior a la consolidación documental:** `26f784881219d0582e3014842b18a2369bf7bf0d` (squash de PR #2327). La corrección protege la búsqueda de `#htmlTPV`, espera `initializeTpvPage()`, limita los diagnósticos a código/traceId y bloquea Cierre Z ante pagos `PENDING` o `RECONCILIATION_REQUIRED`, incluso si los totales agregados coinciden.
- **CI PR #2327:** Backend offline quality gates SUCCESS (run [52944359242](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52944359242)); Wix platform guards SUCCESS (run [52944359153](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52944359153)). CI post-merge de main completado: Backend run [52944920081](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52944920081) SUCCESS y platform guards [52944920055](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52944920055) SUCCESS.
- Contratos invariantes conservados: `PROTOCOL_VERSION = 1`; pagos V1 exclusivamente `EFECTIVO`, `TARJETA`, `BIZUM`; sin Gift Cards/Pricing Plans/Invoices runtime ni `#developerPanel`; AEAT continúa aislada.
- **PR #2326** (especificación TPV Wix POS/orquestación) quedó fusionada mediante squash en `e7423066d2714a61f7a0e85f34d03d6df6574e2b`. La matriz explicita Gift Cards, Pricing Plans e Invoices como `NO ACTIVO en V1`, y AEAT/SharePoint como `STANDBY — false`. CI: Backend quality gates SUCCESS (run [52940938224](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52940938224)); Documentation quality SUCCESS (run [52940938152](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52940938152)); Markdown local links SUCCESS tras la corrección explícita de matriz (run [52945575576](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52945575576)).
- **Capa 0 / paso 2:** los endurecimientos de código y contratos ya integrados (secretos, staff, DAL, dinero, configuración, logging, identidad económica y paridad de métodos) constan en la auditoría [Capa 0](audits/2026-11-27-capa0-hardening.md). No se declara Capa 0 completa: siguen pendientes pruebas Wix Runtime/read-back en un entorno realmente aislado y evidencia de concurrencia/recuperación para #525, además de aceptación externa aplicable. El Test Site comparte CMS LIVE; no se ejecutan writers económicos para simular esa aceptación.
- **Gobierno:** `main.protected=false`; la integración conectada no dispone de permiso para leer/activar Branch Protection (HTTP 403). La protección y required checks requieren un principal con administración del repositorio. No se borran ramas históricas sin inventario y comparación de trabajo exclusivo.
- **Release:** NO-GO. Los tests offline y el merge no acreditan publicación, Runtime, ACL efectiva, conciliación comercial ni aceptación fiscal.


## Reconciliación final posterior a PR #2326 — 2026-12-31 10:11 Europe/Madrid

- **main:** `e7423066d2714a61f7a0e85f34d03d6df6574e2b`, squash merge de PR #2326; `GET /pulls?state=open` devolvió `[]`.
- **Checklist TPV/Reservas/SharePoint/crons:** verificado en main. `initializeTpvPage` destruye el bridge anterior guardado en WeakMap antes de crear/guardar el nuevo; `CASH_MOVEMENT` usa clave cliente validada + `insertTpvEvent` bajo lock; `SESSION_OPEN` usa `SESSION_OPEN:<dayKey>` y claves separadas de movimiento/auditoría con read-back. Reservas conserva ventana 15 días, online NO_FEE condicionado a `nativePaymentOptions.online === true`, y máximo 3 add-ons. SharePoint closures usa `MovimientosCaja` y filtra `TPV_TICKET_Z` + `TPV_LOGICAL_TICKET_Z`. `systemHealthCheck` incluye `CajaActual` y `TrazabilidadEjecuciones`, no `HistoricoCierresZ`.
- **Stubs Wix:** `Calendario de reservas.zfv13.js` y `Página de servicio.af54v.js` son superficies nativas gestionadas por Wix Bookings; `MUY PRONTO.ly4ej.js` figura en inventarios Wix. Se conservan; los guards de pruning comprueban su presencia.
- **E2E y trazabilidad:** los workflows TPV Preview/Test Site y Published son read-only. `scripts/wix-published-site-tpv-e2e.mjs` no escribe `TrazabilidadEjecuciones`; el workflow Bookings Editor Preview acepta `human_annotation` para el campo de anotación de la prueba, pero tampoco persiste una ejecución en esa colección. No presentar esa anotación de UI como trazabilidad CMS.
- **CI de referencia de código:** Backend offline quality gates SUCCESS (run [52944359242](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52944359242)); Wix platform guards SUCCESS (run [52944359153](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52944359153)); post-merge main Backend SUCCESS (run [52944920081](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52944920081)) y platform guards SUCCESS (run [52944920055](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52944920055)).


## Actualización PR #2329 — interfaz modular de operaciones TPV (2026-12-31)

- PR [#2329](https://github.com/nachoortegazgz/marianmadridz/pull/2329) integrada por squash en `main`: `6ab6fecf82cf5234f54672ff184f987f908f9d72`. Base revisada: `main@84ccba3bfdc0d79bd17db5f0a350db5ea4ab8d31`; rama `feat/tpv-behance-touch-operations`.
- Alcance UI: cuadrícula táctil con iconos SVG para 12 acciones existentes; conserva IDs, handlers y bridge. Se añaden `aria-label`, texto `.sr-only`, tooltips, foco visible y breakpoints responsive. Sin cambios en WebMethods, esquemas CMS, colecciones, contratos de pago ni módulos Wix.
- Acciones: entrada/salida de efectivo por otros conceptos, devolución, resumen, auditoría, exportaciones de movimientos/auditoría/cierres Z, impresión del último comprobante, Control X y Cierre Z. Entrada/salida son movimientos de caja; no son nuevos medios de pago.
- Impacto en módulos: cambio de presentación limitado a `#htmlTPV.txt`; el controlador `src/public/tpvPageController.js`, bridge V1, WebMethods TPV, Stores/Bookings/CRM, CMS y capa AEAT no reciben cambios. Los tests de integración existentes contenían dos aserciones de clases HTML exactas; se flexibilizaron para validar la semántica y conservar las clases requeridas, sin rebajar la comprobación funcional.
- Límite funcional: no existe acción/backend de histórico de tickets de venta en esta UI. `audit` sigue ejecutando `AUDIT_LIST` (auditoría de operaciones), no historial de ventas. No se añade control ficticio ni se cambia el contrato.
- Invariantes preservados: `PROTOCOL_VERSION = 1`; métodos V1 estrictos `EFECTIVO`, `TARJETA`, `BIZUM`; sin `OTROS`, Gift Cards, Pricing Plans, Invoices ni `#developerPanel`.
- CI final de PR #2329 en head `fdd17e98758354b55b6d9d373a668beb95356dad`: backend [52952025380](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52952025380), platform guards [52952025130](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52952025130) y documentación [52952025135](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52952025135): SUCCESS. Backend: Layer 1 62 suites/859 PASS; Layer 2 42 suites/430 PASS; suite offline 206 suites/1.762 PASS/0 FAIL; P0, SDK Wix y ESLint SUCCESS. Las tres aserciones antiguas de markup/texto se alinearon con las clases y el nombre accesible de los icon tiles.
- Estado de integración: PR #2329 fusionada en `main`. La fusión no publica ni sincroniza automáticamente el código con Wix Runtime. No se ejecutó Preview/E2E ni escritura CMS.

- Segunda pasada de Layer 1: una aserción heredada exigía el texto visual “Reimprimir último comprobante”; se actualizó para verificar el `aria-label` “Imprimir último ticket”. La suite final posterior pasó completa.


# CIERRE DE SESIÓN — 2027-01-01 (post PR #2372)

- HEAD de integración verificado: `c873d2e7bf7a0d0d29ada0c2aa3599659abb5d69` (PR #2372, fusionada).
- PR #2371 (#WIX_PREVIEW_AUTH_REQUIRED) y PR #2372 (contrato negativo + cierre documental) integradas. PR duplicada #2370 cerrada como supersedida; #2371/#2372 cerradas por merge.
- Revisión de PRs propias abiertas: 0. No quedan fusiones pendientes en el repositorio al corte.
- CI post-merge del SHA anterior: Backend offline quality gates SUCCESS (run 53087974538), Wix platform guards SUCCESS (53087974550), Documentation quality SUCCESS (53087974555).
- Diagnóstico Wix Preview: la redirección a `users.wix.com/signin` se clasifica como `WIX_PREVIEW_AUTH_REQUIRED`; el diagnóstico persistido `WIX_SIGNIN_REDIRECT` sanitiza URL y no conserva query, cookies ni tokens.
- Limpieza estática registrada: sin FIXME en `src/` ni `tests/`; los TODO restantes requieren decisión funcional; logs DEBUG y salidas de runner son intencionales. No se hicieron eliminaciones cosméticas ni cambios de configuración.
- **Release permanece NO-GO.** CI verde no acredita Wix Runtime E2E, autenticación/Preview operativa, sincronización GitHub↔Wix Editor, reconciliación de bookings/pagos históricos ni aceptación de ACL/SharePoint app-only. Permanecen abiertos los bloqueos P0/P1 documentados, incluyendo privacidad Members (#2254), bookings cancelados sin reconciliar (#523), compensaciones/caja (#416), lifecycle Bookings F1/F2 (#1210/#2236), TPV Runtime y checkout.
- No se ejecutaron writers fiscales/AEAT, pagos reales, publicación Wix, modificaciones de CMS/ACL, ni operaciones destructivas. Las integraciones y flags conservan el estado documentado en las secciones de evidencia live anteriores.

Este addendum prevalece únicamente para el estado GitHub/CI de este corte; no reemplaza evidencias Runtime ni cierra issues cuyo criterio de aceptación exige validación en Wix.


---

# REVALIDACIÓN OPERATIVA — 2027-01-01 · PR #2397/#2399/#2400

**GitHub verificado:** `nachoortegazgz/marianmadridz`, `main@cd3fbb62685803ac921e4a917ab297dd9f63888d`. PR #2397 (grafos de trazabilidad), #2399 (gate fiscal AEAT) y #2400 (reintento navegación Preview TPV) integradas. CI de #2399: Backend offline quality gates SUCCESS (run 53202894553), Wix platform guards SUCCESS (53202894609), Documentation quality SUCCESS (53202894661). CI de #2400 sobre head `3015a100ae78aae0bd0124ee41161f75fe5f6201`: Backend offline quality gates SUCCESS (53203132052), platform guards SUCCESS (53203132116), Documentation quality SUCCESS (53203131990). La navegación se corrigió en código y test unitario; el Runtime Preview aún debe repetirse.

**Wix Site:** Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado `Draft` verificado mediante contexto Wix. Esto no aísla el CMS: las colecciones leídas son el plano de datos compartido de Wix.

**Lectura consistente CMS (Wix Data API V2, 2027-01-01, solo lectura):**
- `CajaActual`: 1 singleton `SINGLE_ITEM_ID`, estado `OPEN`, apertura/efectivo/esperado/contado 300 EUR, diferencia 0, `posIntegrationStatus=PENDING_RECONCILIATION`, `snapshotSource=INITIAL_OPENING`, `recordNature=CAJA_ACTUAL`, `environment=OPERATIVO`, `fixtureId=CAJA-PRINCIPAL`, `testRunId` vacío, `cashMovementId` vacío. **No es un fixture PRUEBA verificable. No resetear ni migrar a cero sin autorización y reconciliación física/operativa.**
- `MovimientosCaja`: 1 fila, 25 EUR, `recordNature=qa-evidence`, `environment=synthetic`, fixture y testRun presentes, sin marcador estándar `PRUEBA-AAAAMMDD-XXXXXXX`, ni session/order/transaction correlacionados. El clasificador de legado actual no reconoce esta combinación como marcador PRUEBA.
- `TransaccionesTPV`: 14 filas con estados `simulated`, `simulated-failed`, `simulated-refund`; 0 marcadores PRUEBA reconocibles y 0 combinaciones completas `environment=synthetic + fixtureId + testRunId` en la proyección consultada.
- `CitasF2`: 25 filas; 0 marcadores PRUEBA reconocibles en la proyección consultada.
- `ControlOperativo`: 200 filas.
- `AeatFiscalLedger=0`, `AeatFiscalOutbox=0`.

- **Anotación E2E:** el workflow valida `human_annotation` y la incluye en el run-name, pero `scripts/wix-published-site-tpv-e2e.mjs` no la lee ni la persiste en `ControlOperativo`; no existe read-back CMS de esa anotación. No ejecutar el workflow hasta cerrar este gap.

**Consecuencia E2E:** NO ejecutar `wix-preview-controlled-tpv-write-e2e.yml` todavía. El workflow escribe en CMS compartido/LIVE aunque use Editor Preview. El singleton está declarado OPERATIVO y los registros TPV/Citas no cumplen el marcador PRUEBA. No usar fechas, nombres de estado `simulated` ni etiquetas `qa-evidence` para inferir autorización. Requiere reconciliación y anotación explícita aprobada, ventana de caja reservada, confirmación de cliente QA, automations/notificaciones guardadas y gate de efectos externos.

**AEAT:** en `main`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`, `PRODUCTION_APPROVED=false`, entorno `TEST_EXTERNAL`. PR #2399 solo modificó el gate en `internalConfig.js` y los contratos; no se modificó `aeat*.js`, SIF, hash, QR ni validador. El estado de código del Editor Wix no está sincronizado/verificado contra este SHA.

**Superficie pública:** la web publicada sigue accesible aunque el sitio en Editor figure Draft. La lectura web mostró el bloque Members `Bobby Fitness Studio` y la página legal contiene marcadores `[Rellenar con otras]`, NIF/email de plantilla y enlace ODR retirado. No se editó ni publicó la web; los datos legales reales requieren validación del titular.

**Release:** **NO-GO**. No se hicieron escrituras Wix CMS, cobros/capturas, reservas, notificaciones, automatizaciones, jobs, SharePoint Graph, remisiones AEAT ni cambios ACL. CI PASS no equivale a Runtime/E2E PASS.


# REVALIDACIÓN TPV PROFUNDA — 2027-01-02 · auditoría E2E

**Baseline GitHub:** `main@ce25dd2f1fb214c7b29b6ba0a7c30394100e17f3`. Backend offline quality gates run [53227751595](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53227751595) y Wix platform guards run [53227751616](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53227751616): ambos `completed/success`. Backend job completó Layer 1, Layer 2, suite offline, P0 tests, SDK Wix y ESLint. **No equivale a Runtime.**

**Wix API:** Site `188bed94-177c-4bc9-a9f0-35080d874f3e` sigue Draft; Editor clásico, Velo activo, Bookings, Payments, Stores V3, Members Area e Invoices V1 instalados. El Draft no aísla CMS ni Wix Apps.

**Resultado:** `RELEASE NO-GO`; E2E de escritura BLOCKED. La política QA establece CMS LIVE compartido con Published; Test Site y Wix Apps no son sandbox aislado. Los workflows TPV disponibles son read-only salvo `wix-preview-controlled-tpv-write-e2e.yml`, que requiere confirmaciones separadas de ventana de caja, CMS/Wix Apps LIVE, cliente QA, automatizaciones, notificaciones y efectos externos. La conexión GitHub no expone `workflow_dispatch`; no se ejecutó. No se hicieron escrituras, ventas, movimientos, devoluciones, reservas, pagos, cierres ni remisiones.

**Contrato auditado:** `TransaccionesTPV` intención comercial; `MovimientosCaja` ledger físico; `CajaActual` proyección/singleton; `ControlOperativo` locks/idempotencia/auditoría; `HistoricoCierresZ` legacy. Pagos V1 EFECTIVO/TARJETA/BIZUM; tarjeta/Bizum manuales/externos no equivalen a liquidación PSP; no batch de varios medios en una llamada. AEAT permanece TEST_EXTERNAL, escrituras fiscales false, comunicaciones false y PRODUCTION_APPROVED false según estado versionado previo; módulos oficiales no tocados.

**Gap:** la anotación `human_annotation` del workflow se incorpora al run-name, no se persiste en CMS ni se lee de vuelta. No crear colección QA ni writer paralelo. La anotación persistente deberá usar writer canónico y correlación/read-back, con contrato y tests.

**PR #2417:** permanece abierta; API de PR/patch devuelve 0 archivos mientras la rama tiene seis commits divergentes. No fusionar hasta reconciliar el diff. Informe completo: [auditoría profunda TPV y decisión E2E](audits/2027-01-02-tpv-deep-e2e-audit.md).

**Corte anterior a la revalidación LIVE:** solo lectura externa y documentación versionada en rama aislada, sin mutaciones Wix/CMS/M365 ni efectos económicos. La sesión de 2027-01-02 añade después dos PATCH condicionales y verificados a ServiciosCatalogo, documentados en `audits/2027-01-02-live-wix-mvp-readback.md`; no publica el sitio ni altera reservas/pagos.


# LIVE WIX READBACK — 2027-01-02 · MVP correction and acceptance gates

See [live Wix MVP readback](audits/2027-01-02-live-wix-mvp-readback.md) for exact evidence, conditional CMS corrections, the 24-pair validation, the two future bookings requiring owner decision, TPV zero-state and remaining release gates.

**Current decision: RELEASE NO-GO.** The F1/F2 CMS/native duration drift for Alisado was corrected and all 24 dual catalogue contracts now pass. Two future Alisado bookings retain 55-minute F2 intervals while the service is now 85 minutes; the availability engine offers same-resource slots immediately after those old ends. Do not modify those bookings or send notifications without explicit owner approval. TPV Runtime E2E and the isolated test boundary remain unproven.

**Ampliación de conciliación nativa:** el rango 2026-12-01 a 2027-01-31 contiene 40 reservas nativas: 20 CONFIRMED, 18 CANCELED y 2 CREATED. Quince no tienen proyección CitasF2 (13 canceladas y 2 CREATED); los dos CREATED son un candidato F1/F2 Balayage sin pairToken ni pedido eCommerce, pasado y no clasificable como prueba. No se cancelaron ni se backfillearon. `ComplementosCatalogo` tiene 71 IDs; 34 están referenciados por Bookings y 37 no, sin campo `active`; no se borraron. Wix Orders APPROVED del periodo consultado: 0, transacciones: 0.

**Bloqueo financiero P0 revalidado:** las 19 reservas del issue #523 siguen `CANCELED/PAID`, sin proyección CitasF2 y con 19 alertas abiertas. Se identifican 6 pedidos eCommerce relacionados: 5 PAID y 1 FULLY_REFUNDED; #10032/#10033 son QA sintéticos confirmados, los otros 4 pedidos y 13 reservas sin pedido siguen sin clasificación financiera. No se generaron movimientos ni asientos. Los controles PENDING_RECOVERY ya no aparecen (0); 5 compensaciones figuran COMPLETED. Mantener el bloqueo hasta contrastar fondos con proveedor/banco/caja.

**Automatizaciones:** 166 inventariadas; 7 activas verificadas individualmente, todas preinstaladas con `disableStatusChange=true` y acciones de email/notificación. No se desactivaron ni dispararon. Impiden pruebas E2E que puedan emitir comunicaciones.


# CURRENT SESSION CONTINUITY — 2027-01-02 · repository and tenant status

**Current GitHub main:** `9d3c394af7b8d04a70015ed0f160d7b312713cba`. PRs #2428, #2429 and #2430 are merged. No open PRs existed at the start of this documentation addendum. The earlier historical note that PR #2417 remained open is superseded by this current PR inventory.

- #2428 merged live Wix readback, canonical F2 visibility and release gates (`a26d1e01...`).
- #2429 merged the defensive manual-tender-label guard (`dd50c148...`). PR backend offline suite, Wix guards and docs checks passed; main push backend and Wix guards passed.
- #2430 merged the Wix Preview ellipsis matching fix (`9d3c394...`). PR backend offline suite, Wix guards and docs checks passed. Main push backend run 53242106370 was still in progress at the time of this note.
- The GitHub changes are not proven synchronized to Wix Editor. Site remains Draft.

**Wix live state:** two conditional CMS service-catalogue patches align Alisado F1/F2 to 45 + 20 + 85 = 150 minutes and simple F2 = 85 minutes. All 24 dual catalogue contracts pass; 97 same-resource availability pairs passed on the representative date. Two future Alisado bookings still have the prior 55-minute F2 interval; do not extend/reschedule or notify without owner approval.

**Financial and safety blockers:** 19 historical CANCELED/PAID bookings remain without CitasF2 projections and all 19 alerts remain OPEN. Exact native contact-email matching identified 15/19 as the approved test-client identity; their alert payloads now carry `payload.data.recordNature=PRUEBA`. Four non-test alerts remain unmarked. This identity marker does not prove that no funds moved and does not resolve reconciliation. Six correlated orders are all POS (5 PAID, 1 FULLY_REFUNDED); #10032/#10033 are synthetic QA per owner confirmation, four orders and 13 bookings without orders remain financially unclassified. No ledger entries were manufactured. Seven preinstalled Wix automations remain ACTIVE and protected from status changes. Two SharePoint privacy-review alerts and two nightly Z manual-review alerts remain OPEN. No SharePoint writer, payment, notification, job activation or AEAT remission was initiated.

**Release decision: NO-GO.** CI/offline PASS is not Wix Runtime/E2E acceptance. Remaining gates and exact evidence are in [the live Wix MVP readback](audits/2027-01-02-live-wix-mvp-readback.md).


**QA annotations and dual-reschedule gate:** 22/25 CitasF2 rows were matched to the approved test-client identity by exact native booking email and marked `recordNature=PRUEBA`; read-back confirms 22/22 marked and 25 total rows unchanged. No native booking, slot, payment or ledger field changed. The two future Alisado pairs are now explicitly PRUEBA but remain at their prior F2 duration of 55 min. Direct one-phase REST reschedule was not executed. PR #2440 now correlates Booking Rescheduled events to the controlled journal's exact phase target, resource and service; completed events also require the committed result to match, while uncorrelated/mismatched events still raise the repair alert. The controlled Velo method still requires authenticated Wix Runtime and availability validation before either phase is changed.


**Additional QA classification:** 15/19 financial-review alerts matched the approved test-client email exactly and were annotated `payload.data.recordNature=PRUEBA`; read-back 15/15. The other 4 remain unmarked; all 19 alerts remain OPEN. No booking, order, payment, cash or ledger fields changed.


**CajaActual live read-back (2027-01-02):** Wix Data V2 confirms one `SINGLE_ITEM_ID` singleton (`singletonKey=CAJA_PRINCIPAL`) with `cashRegisterStatus=CERRADA`, all opening/payment/total/count/expected/difference amounts zero, `lastOperationType=INITIAL_STATE`, `lastOperationStatus=NONE`, and no `cashMovementId`. `MovimientosCaja=0`, `TransaccionesTPV=0`, `HistoricoCierresZ=0`. This supersedes older snapshots (0 rows / 300 EUR pending) as the current tenant state. Read-only; no writer executed. Runtime concurrency acceptance remains open.


## Servicio Alisado — comparación de familias y reservas existentes (2027-01-02)

- Nueva `Alisado Espejo Premium`: Bookings F1 45 min (`fc05f4c9-f118-4a07-bde3-a972c7b08a49`), F2 oculta 85 min (`4b68d8c8-ca2f-42b8-a6a9-a40b514b950f`); CMS 45+20+85=150 y F2=85.
- Legacy `Terapia de Alisado Espejo Premium`: Bookings F1 45 min (`bf38879e-c4bc-4620-9979-e03c5df9f0cd`), F2 oculta 55 min (`eed43902-8818-4e89-b050-a2c585df23d0`); CMS 45+20+55=120 y F2=55.
- Ambas familias están alineadas con sus servicios nativos. Las dos reservas futuras PRUEBA usan la familia nueva, pero preservan duraciones de reserva anteriores (F1 observado 50/55 min y F2 55 min); F1.end→F2.start es exactamente 20 min en ambas. No se tocaron slots.
- Pendiente decisión del propietario sobre mantener ambas ofertas (150 vs 120 min) o retirar/migrar la legacy. Los PATCH CMS pueden afectar LIVE; no revertir ni ocultar sin autorización.
