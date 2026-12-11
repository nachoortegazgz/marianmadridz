# Estado actual — Marian Madrid

**Corte de evidencia:** 2026-12-11.  
**Repositorio:** `nachoortegazgz/marianmadridz`.  
**HEAD observado de `main` (corte de esta actualización):** `d0346492032dd7600807933df87d50ebc584efbf`.  
**Sitio Wix:** `www.marianmadrid.es` · **MetaSite:** `188bed94-177c-4bc9-a9f0-35080d874f3e`.  
**Release:** **NO-GO comercial**.

Este archivo separa el estado vigente del historial. La sección 0 es la actualización más reciente y prevalece sobre snapshots anteriores de las secciones históricas. No deducir despliegue, Runtime, persistencia ni aceptación operativa a partir de CI offline.

## 0.2 Corrección Bookings dual y revalidación de slots — 2026-12-11

**Esta actualización prevalece sobre el preflight inicial de 0.1 en todo lo relativo a duración F1/F2.**

- **[Verificado en Wix]** F1 `Coloración Raíces Perfectas` pasó de duración nativa Bookings `100` a `30` minutos mediante `Update Service` V2. Respuesta HTTP 200; revisión `24 → 25`; `sessionDurations=[30]`.
- **Precondición comprobada:** consulta de reservas nativas por serviceId: F1 12 registros, todos `CANCELED`; F2 4 registros, todos `CANCELED`; cero reservas activas o futuras.
- **Configuración preservada F1:** `hidden=false`, `onlineBooking.enabled=true`, precio fijo 42 EUR, pagos online/presencial habilitados y tres recursos asociados.
- **[Verificado en Wix]** `ServiciosCatalogo` F1: `phase1Duration=30`, `exposureDuration=30`, `phase2Duration=40`, `totalDuration=100`, `price=42`, `clientHidden=false`, `onlinePayment=true`.
- **[Verificado en Wix]** F2 CMS: `clientHidden=true`, `price=0`, `onlinePayment=false`; Bookings F2 `hidden=true`, `onlineBooking.enabled=false`, duración 40 min, `payment.rateType=NO_FEE`, `payment.options.online=false`. F2 no se expone para reserva directa al cliente.
- **[Verificado en Wix, consulta de disponibilidad]** 2026-12-12: F1 08:30–09:00 (`bookable=true`) y F2 09:30–10:10 (`bookable=false`, `bookOnlineDisabled=true`, resto de violaciones temporales `false`); gap exacto 30 min (`exposureDuration`); ambos devuelven MARIAN MADRID, ALBA STAFF y ANDREA STAFF. El backend acepta el slot F2 solo como fase interna.
- **[Verificado en código]** `bookingSaga.js` crea F1 con `phase1Duration`; deriva F2 de `F1.end + exposureDuration`; valida el gap exacto; crea F2 con `selectedPaymentOption=OFFLINE`. Cart V2 checkout se genera solo para F1. La suite offline dual verifica F2 con importe cero. No es prueba Runtime.
- **[Verificado en Wix]** F2 tenía `onlineBooking.enabled=true` pese a estar oculta y sin pago online. Se corrigió con `Update Service`: revisión `17 → 18`, `onlineBooking.enabled=false`; se preservaron `hidden=true`, 40 min y `NO_FEE`. El read-back de disponibilidad confirma que el cliente no puede reservar F2 online y el backend sigue recibiendo el slot interno.
- **No ejecutado:** no se creó F1/F2, no se abrió checkout, no se escribió CMS/CRM/Orders/Payments, no se modificaron notificaciones ni se ejecutaron automatizaciones/jobs/crons.
- **Estado de campaña:** el bloqueo de duración dual queda resuelto para la franja consultada. Sigue **NO-GO para escrituras Runtime** por falta de acreditación del SHA desplegado en Wix, aislamiento completo de notificaciones nativas y verificación privada de la sesión QA.
- **PR #1093:** sigue abierta en Draft; se actualizó su auditoría con el cambio y el read-back. CI del nuevo HEAD documental aún no está acreditado; no reutilizar los SUCCESS de un SHA anterior.

## 0.1 Actualización — preflight Runtime QA y CI PR #1093 (2026-12-11)

- **Main observado:** `d0346492032dd7600807933df87d50ebc584efbf` [Verificado en GitHub por compare].
- **PR #1093:** [preflight Runtime QA](https://github.com/nachoortegazgz/marianmadridz/pull/1093), rama `docs/runtime-qa-preflight-20261211`, HEAD inicial auditado `f563a9218e344335353ce702e83374643bf68d8c`; en la verificación intermedia previa a los commits finales de actualización documental, la rama estaba 5 commits ahead, 0 behind del main observado y el HEAD era `6270cc3adfe3690c251be04c1af4f2ff28b997d7`. Después se añadieron commits exclusivamente documentales para registrar el resultado final de los workflows; el compare vigente y el último HEAD se consignan en la entrega de esta intervención. Solo documentación: `docs/INDEX.md`, `docs/STATE-NOW.md` y auditoría Runtime QA.
- **CI #1093:** Backend offline quality gates run [48775413387](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48775413387) SUCCESS; Secret scanning run [48775413372](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48775413372) SUCCESS. En backend gates, los pasos Audit dependencies y Upload npm audit report fueron SKIPPED. No se declaran métricas de tests que no constan en la salida de jobs consultada. Los runs SUCCESS citados corresponden al HEAD inicial `f563a...`. En la consulta posterior, para el HEAD `6270cc3...`, Backend offline quality gates run [48775863634](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48775863634) terminó CANCELLED y Secret scanning run [48775863641](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48775863641) terminó SUCCESS. Para el commit documental posterior `d2121fbcf6321578563458bd64e3864b355b50ab`, la consulta no devolvió runs asociados; no se declara CI PASS para ese commit ni para esta actualización documental.
- **Wix:** GetSiteContext sigue devolviendo Draft, Editor Clásico, Velo habilitado, zona Europe/Madrid y EUR; última actualización indicada por Wix: 2026-12-09. No hay evidencia de que el SHA de GitHub esté desplegado/sincronizado. No se publicó ni modificó Wix.
- **Runtime QA:** no se creó ni modificó agenda, CMS, CRM, Orders, Payments ni caja. No se ejecutaron automatizaciones, jobs ni crons. No se invocó PSP.
- **Reserva simple:** disponibilidad consultada previamente para Corte Clásico 2026-12-12 08:30–09:00 devolvió `bookable=true`; fue solo precheck, no reserva. No repetir como disponibilidad actual sin reconsulta.
- **Reserva dual:** bloqueada por el contrato de duración. Bookings nativo F1 100 min vs `phase1Duration` 30 min; `exposureDuration` 30 min; F2 40 min. El código calcula F2 desde el final F1 + gap y valida gap exacto. No cambiar unilateralmente el servicio público ni el writer: debe decidirse cómo separar duración pública total y slots internos F1/F2 sin solapamiento de recurso.
- **Siguiente gate:** sincronización/acreditación de SHA ejecutado en Wix; control de notificaciones nativas de Bookings y triggers externos; decisión explícita de contrato de duración dual; después sesión QA privada y nueva consulta de disponibilidad antes de cualquier escritura.
- **Documento de evidencia:** [auditoría Runtime QA 2026-12-11](audits/2026-12-11-runtime-qa-preflight.md).

## 0. Actualización vigente — 2026-12-11 (posterior a PR #1088)

- **Main:** `b2b41af45d7949ae56537495df41927b1d651843` [Verificado en GitHub].
- **PRs consolidadas:** #1087 (auditoría M365), #1090 (cierre M365 raw-source), #1091 (canon/config TPV) y #1088 (diseño de flujos raw Wix→SharePoint) están MERGED. #1088 añade solo documentación; define contrato de eventos fuente, outbox, idempotencia, Graph app-only, read-back SHA-256, cuarentena y gates ACL. No crea carpetas, no cambia ACL/secretos, no activa transporte ni altera Wix/CMS.
- **PR #1089:** integrada por squash. Corrige notificaciones de Bookings: F1 puede notificar desde el corte productivo `2027-01-01` en `Europe/Madrid`; F2 y las operaciones compensatorias/reprogramaciones permanecen sin notificación. `CUSTOMER_NOTIFICATIONS_ENABLED` fue retirado por no tener consumidores. La política temporal se centraliza en `PRODUCTION_CUTOVER_DATE` / `isProductionDate()`.
- **CI de #1089:** la ejecución pre-merge reportó 1.225 pruebas offline, 140 suites y 0 fallos; ESLint, Gitleaks y verificación SDK SUCCESS. El workflow post-merge del SHA actual estaba `in_progress` en la última consulta disponible; no se declara cerrado. No se ha ejecutado Wix Runtime ni Preview.
- **TPV / acceso:** Wix Members es la única configuración funcional de acceso a la página. Los roles permitidos deben ser exactamente `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`. Los WebMethods TPV v3 conservan `Permissions.Anyone` y exigen token activo `USER`/`MEMBER` solo para autenticación y atribución; no replican roles, staff ni `MapaStaff`. La invocación directa con identidad Wix activa es una limitación conocida y aceptada; no describirla como protegida por la visibilidad de página.
- **Configuración de código:** `internalConfig.js` no contiene `FISCAL_RUNTIME_POLICY`, `LEDGER_WRITES_ENABLED`, `ACCOUNTING_LEDGER_WRITES_ENABLED`, `ALLOW_SIMULATION_RECORDS` ni `CUSTOMER_NOTIFICATIONS_ENABLED`. `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `ADJUSTMENTS_ENABLED=false` siguen vigentes por falta de serialización/idempotencia laboral completa; no son bloqueos del TPV.
- **Writers de movimientos:** `cajas.web.js::registerManualTransaction()` sigue siendo consumido por `registerBookingPayment()` y por una ruta de caja/booking legacy; `eventLog.js::registrarEventoEconomico()` sigue siendo usado por webhooks de pedidos y rectificaciones. No son duplicados eliminables sin migrar esos consumidores y reconciliar contratos, firma/QR y persistencia. No se unifican en esta limpieza.
- **PRs abiertas ahora:** #1053 (runner Runtime y cierre QA), #1052 (integración AEAT amplia) y #1072 (generador QR TEST_EXTERNAL). Las tres siguen Draft. #1053 y #1052 tienen bases antiguas y cambios divergentes; no se fusionan en bloque. #1072 carece de checks en su HEAD actual y requiere actualizar/rebasar contra main y CI antes de merge.
- **Wix/CMS/SharePoint:** no modificados en esta intervención. Sincronización del SHA con Wix, configuración efectiva de roles, CMS read-back, ejecución de jobs, SharePoint write/read-back y Runtime siguen [No comprobado].
- **Resultado de doble pasada:** se actualizarán los documentos rectores obsoletos y se retirará duplicidad documental comprobada. No se elimina código con consumidores vigentes ni se alteran writers fiscales, legacy, hooks, WebMethods o datos sin contrato de migración verificado.

**Auditoría M365 de conectores y SharePoint:** [`docs/audits/M365-CONNECTOR-ACCESS-REVIEW-2026-12-11.md`](audits/M365-CONNECTOR-ACCESS-REVIEW-2026-12-11.md).

Este archivo registra el último estado comprobado de GitHub y Wix. Los snapshots anteriores se conservan como evidencia histórica, no como estado actual.

## 1. GitHub y CI

- PR #1036: MERGED en `main`; merge commit `4f418209eccb9a5e4bcea549b1a16ad6bfba3705`.
- PR #1037: MERGED en `main`; merge commit `924c5d6ff2b01275e5f6bd2fb1e9b58a655448d0`.
- PR #1039 [doble pasada de limpieza TPV/documentación](https://github.com/nachoortegazgz/marianmadridz/pull/1039): MERGED por squash; commit `bddfbbea906bd914f7785668d64b97c91120b4e2`. El diff integrado: 23 archivos, 279 adiciones y 495 eliminaciones. Elimina el filtro duplicado de staff/rol para `MEMBER` en la identidad TPV v3, conserva token activo `USER`/`MEMBER`, elimina `requireTpvOperator` y los dos errores exclusivos de ese filtro, alinea tests y documentación. No modifica Wix/CMS.
- PR #1038 [Veri*Factu OSS / compatibilidad previa Velo](https://github.com/nachoortegazgz/marianmadridz/pull/1038): MERGED por squash; commit `f413ca91cc5db7e75a67571dabcadd30f6af820e`. Añade el verificador Node CommonJS y el dossier de compatibilidad; no integra librerías en Velo ni conecta writers fiscales.
- CI pre-merge de #1039, SHA `aabc1470d5eaf1359382683cd20aca182cfe35d7`: Backend offline quality gates [47963041383](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963041383) SUCCESS: 123 suites / 1.101 PASS / 0 FAIL; Layer 1 40/548/0, Layer 2 21/271/0; tres verificadores SDK y ESLint SUCCESS. Gitleaks [47963041600](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963041600) SUCCESS. En la ejecución, `npm audit` y carga del informe SKIPPED.
- CI pre-merge de #1038, SHA `6435e8016b1998ea8963db9035ea9f86bf8c3eac`: Backend offline quality gates [47957517612](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47957517612) SUCCESS; Gitleaks [47957517571](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47957517571) SUCCESS. Candidato `@verifactu-js/*` carga en Node CJS; candidato `@doscientos/verifactu` se rechaza por dependencia nativa `libxmljs2`. Esto no demuestra Wix Velo Runtime.
- CI post-merge combinado en el commit funcional final `f413ca91...` (incluye los cambios de #1039 y #1038): Backend offline quality gates [47963507991](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963507991) SUCCESS. Salida literal: Layer 1 40 suites / 548 PASS / 0 FAIL; Layer 2 21 suites / 271 PASS / 0 FAIL; total 123 suites / 1.101 PASS / 0 FAIL; verificadores Wix eCommerce Cart, Order Transactions y TPV SUCCESS; ESLint SUCCESS. El smoke Node CJS informó Candidate A `ok:true` con los cuatro paquetes cargados y Candidate B con dependencia nativa `libxmljs2`. Los pasos Audit dependencies y Upload npm audit report SUCCESS. Gitleaks post-merge #1038 [47963507847](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963507847) SUCCESS; Gitleaks post-merge #1039 [47963457192](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963457192) SUCCESS. El workflow backend individual del commit #1039 [47963457256](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963457256) quedó CANCELLED por el push posterior; el run SUCCESS de #1038 prueba el código combinado porque su commit incorpora #1039 como antecedente.
- El compare GitHub de `f413ca91...` contra `main` devolvió `identical`; el HEAD observado de main es el commit de squash de #1038.
## 2. Wix y CMS — lectura real

- [Verificado en Wix] Sitio en estado **Draft**, Editor Clásico y Velo habilitado. Wix Bookings, Wix Payments, Wix Stores Catalog V3 y Wix Invoices V1 instalados.
- [Verificado en Wix] Inventario: 42 colecciones, 13 NATIVE y 29 WIX_APP. La API de uso de datos informó 290 items LIVE en colecciones NATIVE y 7 items SANDBOX.
- [Verificado en Wix] `MapaStaff`: colección NATIVE, revisión 144, 52 campos; 7 items LIVE y 5 SANDBOX. Los cinco campos SIF añadidos existen con los tipos correctos: `sistemaInformaticoNombre:TEXT`, `idSistemaInformatico:TEXT`, `numeroInstalacion:TEXT`, `tipoUsoPosibleSoloVerifactu:BOOLEAN` e `indicadorMultiplesOT:BOOLEAN`.
- [Verificado en Wix] Las 13 colecciones NATIVE tienen permisos ADMIN para read/insert/update/remove. Incluyen `ConfigRegistroJornada`, ausente del snapshot antiguo del esquema.
- [Verificado en Wix] Consulta de `MapaStaff` para `CONFIG_SISTEMA_FISCAL`: cero items. El singleton fiscal no está creado.
- [Verificado en Wix] Sitio y CMS no se modificaron durante la auditoría de solo lectura ni durante la preparación de la rama Veri*Factu.

## 3. Secretos e integraciones

La consulta de Secrets Manager fue de metadatos; no se leyeron ni mostraron valores.

- Presentes: `SECRET_FISCALKEY`, `FISCAL_NIF_EMISOR`, `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID`, `MM_GRAPH_DRIVE_ID`.
- Ausentes: `FISCAL_SIGNER_ENDPOINT` y `FISCAL_SIGNER_BEARER`.
- Graph: los cinco nombres de secretos esperados están presentes; permiso site-specific efectivo y upload/read-back SharePoint no comprobados.

## 4. Hallazgos de código pendientes en main

1. **TPV v3 y autorización:** corregido en PR #1039, ya integrada en `main`. `security.js::getTpvIdentityContext()` exige token Wix activo `USER`/`MEMBER` para autenticación y atribución, sin consultar ficha staff ni exigir rol/MapaStaff. Los WebMethods siguen usando `Permissions.Anyone`; la visibilidad/rol de la página es nativa Wix. [Verificado en código] La ejecución Runtime para colaboradores USER y miembros MEMBER todavía no está acreditada.
2. **Ruta legacy de caja/fiscal:** `cajas.web.js::registerManualTransaction()` conserva `requireCajero()` y una consulta de staff para operaciones presenciales. No confundirla con los WebMethods TPV v3; debe revisarse su uso y su contrato antes de retirarla.
3. **Writers fiscales:** `eventLog.js::registrarEventoEconomico()` requiere `CONFIG_SISTEMA_FISCAL` y falla de forma cerrada si falta. `cajas.web.js::registerManualTransaction()` mantiene otra ruta fiscal que valida clave/NIF y depende de un firmador externo. Al faltar los dos secretos de firmador, la ruta no completa la firma y deriva a recuperación.
4. **Hash/QR:** la cadena SHA-256 interna se utiliza en writers; `aeatHash.js` (especificación AEAT 0.1.2) no está conectada a esos writers. `aeatQr.js` construye URL QR y lo llama la ruta legacy; la impresión física/lectura del QR no está verificada. XML AEAT, outbox completo y mTLS no están acreditados.
5. **Lint:** `.eslintrc.json` desactiva `@wix/cli/no-invalid-backend-import`; por tanto, ESLint SUCCESS no cubre esa regla.
6. **Documentación CMS:** el snapshot detallado de `ESQUEMA_CMS.md` conserva revisiones y recuentos históricos del 27-11; solo MapaStaff se refrescó el 08-12. No tratar sus agregados como inventario live completo.

## 5. Runtime y aceptación

- [No comprobado] Sincronización de `main` con Wix Draft/Preview y publicación.
- [No comprobado] Smoke público del sitio.
- [No comprobado] E2E autenticado de reservas simples/duales, TPV, devoluciones, caja, Ticket X y Cierre Z en Wix Runtime.
- [No comprobado] Persistencia/read-back de operaciones TPV en Runtime.
- [No comprobado] SharePoint real, hardware (impresora, cajón, datáfono) y aceptación operativa.
- [No comprobado] Alta de `CONFIG_SISTEMA_FISCAL`, firma real, conformidad fiscal y activación Veri*Factu.

## 6. Decisiones e invariantes

- GitHub `main` gobierna el código versionado; no acredita despliegue Wix.
- Wix Apps gobierna Bookings, Orders, Payments y catálogo nativo; CMS propio conserva ledgers y proyecciones propias.
- Wix controla la visibilidad/rol de la página TPV. No duplicar esa decisión con roles, staff o MapaStaff en el backend TPV.
- Mantener autenticación/atribución técnica separada de autorización de negocio; no aceptar visitantes anónimos como identidad de operador.
- Importes en céntimos enteros; idempotencia, locks liberables, trazabilidad y ledgers append-only.
- Cierre Z manual, arqueo desglosado por medio y segundo conteo cuando corresponda.
- No borrar ni sobrescribir movimientos, asientos o cierres finalizados.
- No activar firmador, cargos externos ni remisiones AEAT sin configuración y autorización reales.

## 8. Punto de partida para la próxima sesión

**Baseline de código:** `main` contiene los merges de PR #1039 y #1038; commit funcional final `f413ca91cc5db7e75a67571dabcadd30f6af820e`. La documentación rectora se consolidó en `main` después de los merges; consultar el historial de `main` para el HEAD documental vigente.

### Verificación CI post-merge cerrada
- Código combinado de #1039 + #1038: Backend offline quality gates [47963507991](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963507991) SUCCESS sobre el commit funcional final `f413ca91...`.
- Salida: Layer 1 40 suites / 548 PASS / 0 FAIL; Layer 2 21 suites / 271 PASS / 0 FAIL; total 123 suites / 1.101 PASS / 0 FAIL.
- Wix eCommerce Cart, Order Transactions y TPV SDK verifiers SUCCESS; ESLint SUCCESS; Audit dependencies y Upload npm audit report SUCCESS.
- Node CJS: candidato A `@verifactu-js/*` cargó los cuatro paquetes con `ok:true`; candidato B `@doscientos/verifactu` presenta dependencia nativa `libxmljs2` y queda descartado para Velo.
- Gitleaks post-merge #1038 [47963507847](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963507847) y #1039 [47963457192](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963457192): SUCCESS.
- El backend post-merge individual de #1039 [47963457256](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963457256) fue CANCELLED por el siguiente push; el run SUCCESS de #1038 se ejecutó sobre un commit descendiente que incluye también el merge de #1039, por lo que valida el código combinado.
- Limitación: `.eslintrc.json` mantiene desactivada `@wix/cli/no-invalid-backend-import`; ESLint SUCCESS no cubre esa regla.
- F0.1 Node CJS está probado. F0.2 Wix Preview/CLI real continúa pendiente.
 
### Incidencias abiertas conocidas
- [#416 P0 — compensaciones fiscales y singleton de caja](https://github.com/nachoortegazgz/marianmadridz/issues/416): tres compensaciones `PENDING_RECOVERY`; no reintentar, completar, borrar ni crear ledgers/cierres sin correlación de origen y autorización.
- [#209 P0 — SIF propio / Veri*Factu](https://github.com/nachoortegazgz/marianmadridz/issues/209): identidad del SIF, ámbito, declaración responsable, contratos XML/hash, remisión y pruebas AEAT pendientes. La fecha límite indicada en el issue debe revalidarse con BOE/AEAT antes de usarla como decisión legal.
- [#211 P1 — campaña E2E Bookings/Payments](https://github.com/nachoortegazgz/marianmadridz/issues/211): no ejecutar cobros/refunds reales ni escribir ledger QA en CMS LIVE; confirmar aislamiento y sandbox primero.
- [#164 P1 — bridge calendario](https://github.com/nachoortegazgz/marianmadridz/issues/164): validación de `MessageEvent.source` está en código; falta prueba navegador real/Wix Preview.
- [#972 P1 — conciliación de pedidos Wix POS/Payments](https://github.com/nachoortegazgz/marianmadridz/issues/972): clasificar operaciones históricas y resolver discrepancia del pedido #10001 sin modificar pagos ni crear ledger por inferencia.

### Secuencia recomendada de reanudación
1. **Wix Draft/Preview:** confirmar qué código está sincronizado con el sitio (GitHub no acredita sincronización). Validar el cambio TPV v3 con colaborador `USER` y miembro `MEMBER`, atribución y operaciones read-only. No publicar sin autorización expresa.
2. **Operación/caja:** abordar #416 con consultas read-only y correlación de las compensaciones y el singleton. No reintentar writers, crear movimientos, reconstruir ledgers ni cerrar caja sin evidencia y autorización.
3. **Veri*Factu:** abordar #209 y F0.2 con fuentes BOE/AEAT vigentes; probar carga CJS del candidato A en Wix Preview/CLI aislado, sin writers. No activar configuración fiscal, firmador ni remisión real sin identidad SIF, pruebas y autorización.

Después, ejecutar la campaña E2E de #211 únicamente con sandbox/aislamiento de efectos externos confirmado. Resolver #164 con navegador real y #972 con clasificación documentada del propietario.

**Estado de salida:** código de limpieza y compatibilidad preliminar integrados en GitHub; Wix Runtime, E2E, CMS write/read-back, hardware y aceptación comercial no acreditados. NO-GO comercial.

## 9. Documentación rectora

- [AI-CONTEXT](AI-CONTEXT.md): contexto compacto y autoridad.
- [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md): reglas de intervención.
- [PROJECT-CANON](PROJECT-CANON.md): arquitectura e invariantes.
- [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md): contrato TPV y Cierre Z.
- [TPV-AUDIT-IMPLEMENTATION-BACKLOG](TPV-AUDIT-IMPLEMENTATION-BACKLOG.md): backlog detallado de hallazgos TPV.
- [QA-TESTING-POLICY](QA-TESTING-POLICY.md): QA y efectos externos.
- [RELEASE-READINESS](RELEASE-READINESS.md): gates GO/NO-GO.
- [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md): ejecución de gates pendientes.
- [ESQUEMA_CMS](ESQUEMA_CMS.md): esquema histórico con alcance explícito.


## 10. Cierre de sesión — 2026-12-08 03:38 CET

**Comprobación adicional del cierre:**
- El HEAD de `main` se ha verificado al cerrar esta consolidación. Los workflows SUCCESS citados corresponden al commit `86a66011cd3004fa641c44777421904a0079881b`, anterior a los commits de esta actualización documental; no se ha observado CI asociada a los commits documentales finales.
- PRs abiertas: búsqueda GitHub `is:open` en este repositorio devolvió cero resultados. No quedan PRs abiertas detectadas que fusionar. Las PR #1038 y #1039 siguen integradas.
- CI del commit anterior `86a66011...`, mediante evento `push`: Backend offline quality gates run [47964050066](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47964050066) SUCCESS; Secret scanning/Gitleaks run [47964050083](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47964050083) SUCCESS. Los cambios posteriores son únicamente documentación de cierre y no tienen ejecución CI observada.
- Log del backend: suites completas `123`, tests `1101 pass`, `0 fail`; Layer 1, Layer 2 y suite completa completadas; verificadores SDK Cart V2, Order Transactions y TPV SUCCESS; ESLint SUCCESS; auditoría de dependencias, subida del informe y smoke de compatibilidad CommonJS ejecutados con éxito según los pasos del workflow.
- Alcance de esa evidencia: CI offline de GitHub Actions. No equivale a Wix Preview/Runtime, E2E real, escritura/read-back CMS, publicación ni validación de hardware. Sigue pendiente revisar la regla ESLint `@wix/cli/no-invalid-backend-import`, desactivada según el estado anterior.
- No se hicieron cambios de Wix, CMS, Secrets Manager, pagos, reservas ni publicación durante este cierre.

**Inicio recomendado de la próxima sesión:** leer este documento desde `main` y continuar por el orden P0/runtime ya definido en la sección 8. No repetir auditorías offline ya acreditadas salvo que cambie el código; priorizar la validación Wix Draft/Preview y el análisis read-only de #416. Mantener **NO-GO comercial** hasta cerrar los gates de Runtime, E2E, CMS, hardware y aceptación operativa.


## 11. Nuevo objetivo prioritario — completar integración AEAT / VERI*FACTU (2026-12-08)

**Objetivo definido por el propietario:** completar los elementos AEAT desde el estado existente, usando las especificaciones oficiales por elemento como SSOT técnico y el BOE como SSOT legal. La modalidad de producto documentada es SIF propio en Wix Velo + VERI*FACTU, pendiente de confirmación de aplicabilidad fiscal. Seguimiento detallado: [AEAT-INTEGRATION-SSOT](integraciones/AEAT-INTEGRATION-SSOT-2026-12-08.md).

### Lote inicial implementado en rama separada
Rama: `fix/mvp-hardening-aeat-20261208`, creada directamente desde HEAD `main` `552cac99dc7179c6c7bf15f471182c0e98a64315`. Commits de implementación:
- `b468ebb` — añade cálculo contractual de hash RegistroEvento a `aeatHash.js`, conservando los vectores oficiales de alta/anulación.
- `e3a5f49` — pruebas del hash RegistroEvento; test propio de cadena/cálculo, no golden vector oficial AEAT.
- `988afb4` — añade `aeatSif.js`, contrato de modalidad y hand-off XAdES fail-closed.
- `7c33db1` — pruebas del contrato SIF/XAdES.
- `adda7f7` — actualiza alcance documental del módulo de hash.
- `c6a0666` — compatibilidad de validación de propiedad para runtime.
- `78f9bc5` — QR por modalidad y entorno; TEST_EXTERNAL por defecto y producción deshabilitada.
- `38990a4` — pruebas de QR VERI*FACTU/NO VERI*FACTU y entorno de pruebas.

**Límites:** no se ha ejecutado CI sobre esta rama todavía. El lote no genera XML, no valida XSD, no firma criptográficamente, no custodia certificados, no conecta writers, no crea configuración fiscal CMS y no remite a AEAT. No hay despliegue Wix.

### Hallazgos normativos relevantes
- VERI*FACTU no requiere firma XAdES individual ni registros de evento adicionales. NO VERI*FACTU sí requiere XAdES Enveloped en cada registro generado (alta, anulación y evento).
- Hash AEAT v0.1.2 usa SHA-256 y define campos/orden específicos para alta, anulación y evento. El hash interno de proyecto no se reutiliza.
- QR AEAT v0.5.0: 30–40 mm, ISO/IEC 18004:2015, nivel M, URL con cuatro parámetros; el endpoint depende de modalidad y entorno.
- WSDL/XSD y documentos de remisión/validación se han localizado en AEAT. Aún no están vendorizados, fijados por digest ni validados localmente.

### Próximos gates
1. Abrir PR de la rama y esperar CI; corregir cualquier regresión.
2. Fijar en repo los XSD/WSDL oficiales y sus SHA-256, con imports locales cerrados.
3. Implementar XML/validación XSD y contrato SOAP/mTLS aislado.
4. Outbox/ledger fiscal y conexión de writers solo después de reconciliar campos fuente y contrato.
5. QR gráfico/impresión física; pruebas externas AEAT.
6. Revisión asesoría, configuración fiscal, declaración responsable y GO explícito antes de producción.

**Estado AEAT:** avance parcial en código puro; NO-GO fiscal. No afirmar cumplimiento 100 % ni certificación.


### Refinamientos del lote AEAT
- `1b7a9de` / `c0f5ffc`: el QR rechaza importes con más de dos decimales en lugar de redondearlos silenciosamente.
- `b88737e` / `509486b`: corrección de expresiones regulares para validar el formato decimal del importe.
- `22e6b0d` / `fb7bde8`: validación de forma alfanumérica y longitud del NIF; no se afirma validar el dígito de control.
- `f5da691` / `cb01151`: fija URIs de canonicalización, SignatureMethod, DigestMethod, transform Enveloped y namespace XAdES; exige evidencia de certificado cualificado, vigente, no revocado, clave RSA de al menos 1.024 bits y titularidad/representación admitida.


### Lote AEAT — contrato SOAP
- `f8d9d44`: añade `aeatSoap.js`, builder SOAP 1.1 document/literal para el endpoint VERI*FACTU de pruebas del WSDL AEAT 1.0.3.
- `16189b8`: pruebas de digest, atestación XSD, namespaces, DTD/XXE, límite de 1.000 registros y transporte mTLS separado.
- El builder no envía solicitudes ni parsea respuestas. Sigue pendiente incorporar y fijar XSD/WSDL, desplegar validador real y transporte SOAP/mTLS con certificado cualificado.


### Integración AEAT — primer lote fusionado en main (2026-12-08)
- PR [#1040](https://github.com/nachoortegazgz/marianmadridz/pull/1040) fusionada por squash.
- Commit integrado: `ecc36ba46c3df4493e2de3eab4a0f4b1f4ff27b7`.
- Verificación GitHub Actions sobre el HEAD final del PR: Backend offline quality gates SUCCESS (Layer 1, Layer 2, suite offline completa, ESLint y verificaciones SDK Wix); Gitleaks full-history scan SUCCESS.
- El lote integrado contiene hash RegistroEvento, contrato XAdES fail-closed, URL QR por modalidad/entorno, builder SOAP 1.1 para endpoint de pruebas, tests y registro SSOT de especificaciones AEAT.
- **No** contiene todavía XSD/WSDL vendorizados, validador XSD real, generación XML fiscal, transporte SOAP/mTLS, firma criptográfica, parsing de respuestas AEAT, integración con writers/ledgers ni pruebas externas AEAT. El estado continúa NO-GO fiscal.

**Siguiente micro-lote:** congelar artefactos XSD/WSDL oficiales con SHA-256, imports locales cerrados y validador XSD seguro aislado. No habilitar producción.


### AEAT — XSD/WSDL oficiales fijados y compilados (2026-12-08)
- Rama: `fix/aeat-xsd-validation-20261208`.
- El workflow de pinning descargó de AEAT los seis XSD TikeV1.0 y el WSDL; además fijó el XSD XMLDSig de W3C importado por AEAT.
- Manifiesto y SHA-256: `docs/integraciones/aeat-artifacts/2026-12-08/official/manifest.json` y `SHA256SUMS`.
- Digest determinista del bundle XSD: `56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512`.
- El validador CI compiló los seis XSD AEAT con lxml 5.4.0 en modo offline y resolvió el import XMLDSig localmente; verificó operaciones WSDL y endpoint de pruebas. Workflow SUCCESS.
- Se añadió `aeatSchemaRegistry.js` y pruebas; `aeatSif.js` y `aeatSoap.js` ahora rechazan cualquier versión/digest que no coincida con el bundle fijado.

**Límites:** la compilación XSD no equivale a validar registros fiscales reales. Sigue pendiente el servicio validador runtime, generación XML desde snapshots fiscales aprobados, mTLS SOAP, respuesta AEAT, firma XAdES real para NO VERI*FACTU, integración writers/ledgers y pruebas Portal AEAT.


### AEAT — validador XML/XSD aislado
- Añadida biblioteca `services/aeat_validator/validator.py` para cinco clases de payload: remisión, consulta, RegistroAlta, RegistroAnulacion y RegistroEvento.
- Verifica cada artefacto y el digest de bundle/WSDL, compila esquemas locales y bloquea DTD, entidades, imports externos y red. Errores sanitizados sin valores XML.
- La salida contiene SHA-256 exacto del payload, versión/digest de esquema, raíz/namespace, número de registros (remisión) y versión del validador; es compatible con el contrato SOAP de Wix.
- Tests Python y compilación XSD ejecutados por GitHub Actions; sin servicio HTTP ni despliegue. No se ha remitido ni firmado ningún registro.


### AEAT — XSD oficiales y validador aislado fusionados en main (2026-12-08)
- PR [#1041](https://github.com/nachoortegazgz/marianmadridz/pull/1041) fusionada por squash.
- Commit integrado: `b0bd055412e3173a10dbdbd5f1222251e85500b6`.
- Backend offline quality gates SUCCESS (Layer 1, Layer 2, suite completa, SDK Wix y ESLint); Gitleaks SUCCESS.
- Workflow `AEAT XML validator tests` SUCCESS: integridad de artefactos, compilación offline de XSD, pruebas de seguridad/errores/root/namespace e imports remotos.
- Se incorporaron los XSD/WSDL oficiales sin modificar, manifiesto SHA-256, registry JS/Python y `services/aeat_validator/validator.py`.
- Digest XSD: `56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512`.

**Siguiente objetivo técnico:** implementar XML de alta/anulación y remisión desde snapshots fiscales canónicos, validar con los XSD fijados y probar el flujo completo de respuesta/recuperación. Aún no se ha conectado a writers ni a AEAT. No GO productivo.

---

## 12. Estado consolidado — 2026-12-11 06:39 CET

**Este apartado sustituye cualquier estado anterior de PR, SHA o CI descrito en secciones históricas de este archivo.** Evidencia consultada directamente en GitHub. No implica sincronización ni ejecución Wix.

### GitHub — HEAD actual

- Repositorio: `nachoortegazgz/marianmadridz`.
- `main`: `61295ae8a0da3dc2132ea76e612e7fa9a2f85475`.
- Commit anterior a la integración: `2f49e541c83c4208e38be776be885fa6809cb058`.
- PR [#1059](https://github.com/nachoortegazgz/marianmadridz/pull/1059): **MERGED por squash** en `61295ae8...`.
- Título integrado: `feat(aeat): add atomic fiscal ledger builder contracts`.
- Diff de PR #1059: 5 archivos, 167 adiciones y 3 eliminaciones; la comparación previa confirmó 1 commit ahead / 0 behind respecto al main de origen.
- No se ha modificado directamente ningún archivo Wix, CMS, configuración live ni publicación.

### PR #1059 — Fase 2B-1a integrada

Archivos:
- `src/backend/aeatFiscalLedger.js`
- `src/backend/data.js`
- `src/backend/dataAccessPolicy.js`
- `src/backend/tests/aeatFiscalLedger.test.mjs`
- `src/backend/tests/tpv.transacciones.schema.contract.test.mjs`

Alcance integrado:
- `appendAeatFiscalRecordFromBuilder()` adquiere `AEAT_LEDGER_LOCK`, comprueba idempotencia por `transactionId`, asigna secuencia y serie técnica `TEST-YYYY-NNNNN`, incorpora el hash anterior, ejecuta el builder bajo el lock y persiste ledger/outbox.
- Mantiene la recuperación explícita `AEAT_OUTBOX_ENQUEUE_PENDING`; el replay idempotente reutiliza el registro existente.
- `TransaccionesTPV` admite `confirmedAt` y `fiscalRecipient` opcionales y retrocompatibles; valida fecha, NIF/VAT UE y nombre; recipient queda inmutable y confirmedAt solo puede fijarse una vez.
- La serie `TEST-YYYY-NNNNN` es técnica de pruebas; no se presenta como serie fiscal comercial.

**No incluido / no afirmar como terminado:**
- No está conectado el writer TPV de venta ni el flujo `persistSaleOfflinePayment()`.
- No se genera `confirmedAt` en la transición real de cobro.
- No se emiten documentos F1/F2, no se resuelve aún la incompatibilidad de snapshot del destinatario (tipo de persona/empresa y VAT UE), ni se conecta el builder AEAT al TPV.
- No hay transporte AEAT, firma real, envío, respuesta ni reconciliación externa.
- No se modifican hashes históricos de `MovimientosCaja`.

### CI — evidencia exacta

Sobre HEAD de PR #1059 `97ccf1a18aa773f47bd25b7c9663ba1cb94741de`:
- Backend offline quality gates, run [48722617964](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48722617964): **SUCCESS**. Layer 1: 49 suites / 616 PASS / 0 FAIL; Layer 2: 26 suites / 289 PASS / 0 FAIL; tests TPV/AEAT y suite completa completados; verificadores SDK Wix y ESLint SUCCESS.
- AEAT XML validator tests, run [48722617991](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48722617991): **SUCCESS**.
- Secret scanning, run [48722617985](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48722617985): **SUCCESS**.

Sobre el commit de squash `61295ae8...`:
- Secret scanning, run [48729971577](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48729971577): **SUCCESS**.
- Backend offline quality gates, run [48729971609](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48729971609): **IN_PROGRESS** en la última consulta; no etiquetar como PASS hasta su conclusión.
- No se observó ejecución push del workflow AEAT XML validator en esa consulta; el SUCCESS documentado corresponde al evento pull_request del HEAD #1059.

### PR abiertas pendientes — consulta 2026-12-11

Quedan **6 PR abiertas**; #1059 ya no está abierta:
- [#1060 Capa 3 / SharePoint auto sync](https://github.com/nachoortegazgz/marianmadridz/pull/1060): 23 commits; 17 archivos; 1.113 adiciones / 152 eliminaciones. No mergeable; rama muy divergente (451 commits detrás del main inspeccionado). Toca `crons.js`, `jobs.config` y exportación SharePoint. No integrar por fuerza.
- [#1052 AEAT mainline integration](https://github.com/nachoortegazgz/marianmadridz/pull/1052): Draft; 246 commits; 76 archivos; 7.579 adiciones / 294 eliminaciones; 12 commits detrás y divergente respecto al main inspeccionado. Requiere revisión selectiva y resolución de solapamientos; no fusionar como bloque.
- [#1055 Veri*Factu isolated implementation](https://github.com/nachoortegazgz/marianmadridz/pull/1055): Draft; 1 commit; 22 archivos; 1.061 adiciones / 10 eliminaciones; 18 commits detrás y divergente.
- [#1054 TPV partial-payment sale lock](https://github.com/nachoortegazgz/marianmadridz/pull/1054): Draft; 9 commits; 5 archivos; 208 adiciones / 4 eliminaciones; 12 commits detrás. Su propia aceptación mantiene pendientes concurrencia y recuperación de locks en Runtime.
- [#1053 Runtime QA closeout](https://github.com/nachoortegazgz/marianmadridz/pull/1053): Draft; 50 commits; 20 archivos; 950 adiciones / 603 eliminaciones; 12 commits detrás. Incluye cambios de booking y runner; sus propias condiciones mantienen bloqueadas reservas/escrituras Runtime.
- [#1050 fiscal canonical snapshot](https://github.com/nachoortegazgz/marianmadridz/pull/1050): Draft; 69 commits; 28 archivos; 1.633 adiciones / 16 eliminaciones; 18 commits detrás. Solapa contratos AEAT y necesita integración selectiva sobre el main actual.

No se han fusionado estas seis PR: sus bases divergentes, estado Draft, conflictos/solapamientos o gates Runtime impiden tratarlas como integraciones listas. La PR #1052 y los cambios de Capa 3 no se han modificado en esta intervención.

### Estado operativo y siguientes gates

- **[Verificado en código]** Fase 2B-1a integrada; builder de ledger/outbox y metadatos TPV opcionales disponibles.
- **[Ejecutado en CI/offline]** tres workflows SUCCESS sobre el HEAD de PR #1059; el backend post-merge del commit squash estaba IN_PROGRESS en la última consulta.
- **[No comprobado]** Wix Runtime/Preview, escrituras/read-back CMS, ejecución TPV real, concurrencia real de locks, transporte AEAT, certificado, Portal AEAT y SharePoint real.
- **TEST_EXTERNAL** sigue siendo el único entorno fiscal habilitado; **PRODUCTION permanece bloqueado**.
- **NO-GO comercial y fiscal** hasta superar los gates de Runtime, E2E, configuración SIF, pruebas externas y aceptación legal/operativa.
- Siguiente bloque técnico fiscal: completar Fase 2B-1b en rama aislada, resolviendo primero el contrato de destinatario/persona y VAT UE, el acceso a registro anterior bajo lock y el mapeo de configuración SIF. Mantener el cobro TPV independiente y no bloqueante frente a fallos fiscales.
- Fases 3 (transporte/outbox/reintentos/ConsultaLR) y 4 (QR SVG físico conforme a especificación) continúan pendientes de implementación y verificación; no declararlas completadas.


---

## 13. Cierre posterior de integración y documentación — 2026-12-11 06:44 CET

Esta actualización posterior sustituye el SHA de `main` y el estado temporal de CI indicados en el corte 06:39 de la sección 12.

### HEAD y PR fusionadas

- `main` actual: `5066dffa34d7b8bd1cc5ee36935f57c40bd9091e`.
- PR [#1059](https://github.com/nachoortegazgz/marianmadridz/pull/1059): integración AEAT Fase 2B-1a, squash `61295ae8a0da3dc2132ea76e612e7fa9a2f85475`.
- PR [#1061](https://github.com/nachoortegazgz/marianmadridz/pull/1061): consolidación documental, squash `5066dffa34d7b8bd1cc5ee36935f57c40bd9091e`.
- La PR #1061 modifica únicamente documentación: `docs/STATE-NOW.md`, `docs/INDEX.md` y añade `docs/integraciones/AEAT-PHASE2B-STATUS-2026-12-11.md`.

### CI final

Sobre HEAD de PR #1061 `6311a48bd5e883249fec9772e420c71cd12d30c2`:
- Backend offline quality gates [run 6638](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48730474478): **SUCCESS**.
- Secret scanning [run 6007](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48730474337): **SUCCESS**.
- El workflow AEAT XML validator no se activó para esta PR documental porque sus filtros de rutas se limitan a artefactos, validador y código AEAT; no se presenta como PASS ni como fallo.

Sobre el merge funcional #1059 en `61295ae8...`:
- Backend offline quality gates [run 6631](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48729971609): **SUCCESS**.
- Secret scanning [run 6000](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48729971577): **SUCCESS**.
- AEAT XML validator [run 70](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48722617991): **SUCCESS** en el evento pull_request de #1059; no se observó un run push asociado al merge.

### PR abiertas después de #1059 y #1061

La consulta GitHub posterior a ambos merges devuelve seis PR abiertas: #1060, #1052, #1055, #1054, #1053 y #1050. Sus bases divergentes, Draft, solapamientos o gates Runtime siguen impidiendo una fusión segura en bloque. No se modificaron ni se forzaron durante el cierre.

### Estado de ejecución

- **[Verificado en código]** Fase 2B-1a está en `main`.
- **[Ejecutado en CI/offline]** CI de PR #1059 y PR #1061 completada según los runs anteriores.
- **[No comprobado]** Wix Runtime/Preview, sincronización con el sitio, escrituras/read-back CMS, TPV E2E, concurrencia real, remisión AEAT, firma real, SharePoint real o hardware.
- No se publicó Wix, no se escribieron datos CMS, no se habilitó `PRODUCTION` ni se remitieron registros a AEAT.
- Release comercial y fiscal: **NO-GO** hasta completar los gates operativos, fiscales y de aceptación.



---

## 14. Estado consolidado — 2026-12-11

Este corte sustituye los estados anteriores de PR, SHA y fase AEAT. La consulta se realizó sobre GitHub; no implica sincronización Wix ni ejecución Runtime.

### GitHub — integración funcional y documental

- HEAD actual y funcional de `main`: `beef0c12995e49a37785d34081bed0091c792472`.
- PR [#1064](https://github.com/nachoortegazgz/marianmadridz/pull/1064): MERGED; commit `f6a3ec4c36521a1d3ea644a32c1f19ac6f49ead7`. Integra el lock de venta compartido en cobros parciales, con orden sesión → venta.
- PR [#1063](https://github.com/nachoortegazgz/marianmadridz/pull/1063): MERGED; commit `76e265bd657785ed238fa018985125907bef8215`. Integra Fase AEAT 2B-1b.
- PR [#1069](https://github.com/nachoortegazgz/marianmadridz/pull/1069): MERGED; commit `beef0c12995e49a37785d34081bed0091c792472`. Ordena el writer AEAT después de validar pago/ledger y exige auditoría persistida.
- PR [#1065](https://github.com/nachoortegazgz/marianmadridz/pull/1065): MERGED por squash; commit `a74f38718d5d281ef0ab7f91763e94210dfafd41`. Desactiva notificaciones de participantes y recordatorios SMS en los writers Bookings V2 de creación, cancelación compensatoria y reprogramación.
- PR [#1059](https://github.com/nachoortegazgz/marianmadridz/pull/1059): MERGED; Fase 2B-1a, commit `61295ae8a0da3dc2132ea76e612e7fa9a2f85475`.
- PR [#1061](https://github.com/nachoortegazgz/marianmadridz/pull/1061) y [#1062](https://github.com/nachoortegazgz/marianmadridz/pull/1062): consolidación documental y cierre, ya integrados antes de este corte.
- PR [#1067](https://github.com/nachoortegazgz/marianmadridz/pull/1067): MERGED; estado de Fases 2B-1b, 3 y 4, commit `c4e2a4747962cc25af0870d4cafbd9d0c76a2f3d`.
- PR [#1068](https://github.com/nachoortegazgz/marianmadridz/pull/1068): MERGED; reconciliación documental de #1064 y evidencia CI, commit `036f487110b74b54e10606efb4d90c63e9559983`.
- PR [#1070](https://github.com/nachoortegazgz/marianmadridz/pull/1070): MERGED; cierre documental del gate final AEAT, commit `a349e6e405789461a41bb4beb076e6d8508b1742`.

### PR abiertas — consulta actual

- [#1052 AEAT mainline integration](https://github.com/nachoortegazgz/marianmadridz/pull/1052): Draft; 76 rutas modificadas en su diff listado; mezcla XML/XAdES/outbox, snapshot y modificaciones Capa 3/TPV. No fusionar en bloque: el modelo usa decisiones/clasificaciones fiscales y `REGISTRO_INTEGRACION`, que no son equivalentes al writer/ledger TPV integrado en 2B-1b. Requiere transplantar y reconciliar cada módulo con contratos actuales, sin duplicar SSOT.
- [#1053 Runtime QA closeout](https://github.com/nachoortegazgz/marianmadridz/pull/1053): Draft; runner, documentación y writers de reservas. La parte de flags de notificación ya se integró selectivamente mediante #1065; el resto no acredita ejecución Runtime y no se fusiona como bloque.
- [#1060 Capa 3 SharePoint auto sync](https://github.com/nachoortegazgz/marianmadridz/pull/1060): abierta; incluye `crons.js`, `jobs.config` y transporte/exportación SharePoint. No fusionar sin reconciliar permisos Graph, destino, clasificación de datos, jobs programados y prueba de upload/read-back; no se ha ejecutado SharePoint real.

PR cerradas sin merge observadas: #1050 y #1055 (duplicadas/sustituidas); #1054 sustituida por #1064; #1066 redundante tras #1067. No reabrir ni duplicar cambios.

### Fase AEAT — estado funcional

- **[Verificado en código] Fase 2B-1a:** ledger/outbox fiscal separado, lock, secuencia, idempotencia y builder atómico integrados en #1059.
- **[Verificado en código] Fase 2B-1b:** #1063 conecta la venta TPV confirmada al ledger TEST_EXTERNAL, persiste `confirmedAt` en la transición real, congela destinatario fiscal en el fingerprint y emite F1/F2 de forma idempotente y no bloqueante. #1069 valida primero el total pagado y el ledger, exige auditoría persistida y solo entonces llama al writer; los errores inesperados se registran con `traceId` y código saneado. Sin destinatario para total superior a 3.000 EUR queda diferido; las limitaciones de NIF-IVA UE y configuración incompleta también se reportan como diferidas. No se altera MovimientosCaja ni sus hashes.
- **[Verificado en código] Fase 3 — solo cimientos:** existen XSD/WSDL fijados, validador aislado, builders XML/SOAP y política de estados del outbox. `aeatSoap.js` declara expresamente que no ejecuta HTTP, mTLS, parsing de respuestas ni retries. No existe un worker/transporte operativo integrado a `AeatFiscalOutbox`, ni conciliación real de respuestas AEAT.
- **[Verificado en código] Fase 4 — parcial:** `aeatQr.js` genera una URL de validación AEAT en TEST_EXTERNAL. No se localizó generador QR ISO/IEC 18004 SVG integrado, control de nivel M, tamaño físico ni prueba de lectura/impresión.
- **[No comprobado]** No hay transporte AEAT, firma real, respuesta del servicio, reintentos runtime, ConsultaLR operativa, QR impreso ni lectura de verificación.
- `TEST_EXTERNAL` es el único entorno fiscal permitido. `PRODUCTION` continúa bloqueado. No almacenar certificados .p12 en el repositorio.

### CI offline — #1063, #1064, #1065 y #1069

- #1063, HEAD `9385bba61db2d94eebd19b1a4cf052d6d3f1ea84`: Backend [run 48732309918](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48732309918) SUCCESS (Layer 1 51/625 PASS; Layer 2 26/289 PASS; total 139 suites/1.206 PASS/0 FAIL); AEAT XML validator [run 48732309936](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48732309936) SUCCESS; secret scan [run 48732309954](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48732309954) SUCCESS.
- #1064, HEAD `2194be39e3649c56b8d1b16a35084dd671945079`: Backend [run 48732614661](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48732614661) SUCCESS (Layer 1 51/633 PASS; Layer 2 26/289 PASS; total 139 suites/1.214 PASS/0 FAIL); secret scan [run 48732614180](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48732614180) SUCCESS.
- #1065, HEAD `2a521c267f2899858c1b67155bf013b5eea5643e`: Backend [run 48733183790](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48733183790) SUCCESS (Layer 1 52/638 PASS; Layer 2 26/289 PASS; total 139 suites/1.217 PASS/0 FAIL); secret scan [run 48733183868](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48733183868) SUCCESS.
- Post-merge #1065, commit `a74f38718d5d281ef0ab7f91763e94210dfafd41`: Secret scanning [run 48733392130](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48733392130) SUCCESS; Backend offline quality gates [run 48733392037](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48733392037) SUCCESS.

- #1069, HEAD `e813285240fe75ac28eb239f7d55104814ca2448`: Backend [run 48734542630](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48734542630) SUCCESS (Layer 1 52/640 PASS; Layer 2 26/289 PASS; total 139 suites/1.219 PASS/0 FAIL); secret scan [run 48734542652](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48734542652) SUCCESS.
- #1070 documental, HEAD `433a5e4d1cf84ade11cdc476478296618a8e8068`: Backend [run 48734859599](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48734859599) SUCCESS (Layer 1 52/640 PASS; Layer 2 26/289 PASS; total 139 suites/1.219 PASS/0 FAIL); secret scan [run 48734859611](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48734859611) SUCCESS.
- Post-merge #1069, main commit `beef0c12995e49a37785d34081bed0091c792472`: Backend [run 48734741092](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48734741092) SUCCESS; secret scan [run 48734741095](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48734741095) SUCCESS.
- No se ejecutó el workflow AEAT XML validator en #1065 ni #1069 porque los cambios no afectaron sus rutas filtradas.

### Wix, CMS y release

- #1065 solo cambia código, tests y documentación. No cambia configuración global de automatizaciones Wix.
- No se ha ejecutado Wix Runtime/Preview, Playwright real, read-back CMS, transporte AEAT, Portal AEAT ni SharePoint real en esta intervención.
- No se ha publicado Wix, escrito CMS Live, activado PRODUCTION ni remitido información a AEAT.
- **Release: NO-GO comercial y fiscal.** La supresión de notificaciones cubre únicamente los writers documentados; no prueba ausencia de notificaciones internas Wix ni cubre `ConfirmOrDeclineBooking`.


## 6. Registro fuente externo — decisión y documentación vigente (2026-12-11)

- PR [#1076](https://github.com/nachoortegazgz/marianmadridz/pull/1076) fusionada por squash. Commit de merge: `4053f017dc4024b1da12ea3f6b841b1d044d6ea5`.
- Contrato vinculante: [ADR-2026-12-11-RAW-SOURCE-REPOSITORY](architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md). Plan de ejecución: [RAW-SOURCE-REPOSITORY-ACTION-PLAN](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md).
- La biblioteca `MarianMadrid_RegistroFiscal` conserva eventos fuente atómicos y documentos originales, no registros contables/fiscales transformados por Wix. Wix Apps/CMS sigue siendo SSOT por dominio; SharePoint es custodia complementaria.
- Gestor/contable accede a las fuentes en lectura y genera libros, asientos, clasificaciones, conciliaciones, informes y declaraciones en zona derivada separada. No se modifican fuentes; correcciones mediante nuevos eventos/documentos relacionados.
- Se han corregido `PROJECT-CANON`, `INDEX`, `CAPA-EXTERNA-MASTER-DOSSIER`, `CAPA3-REGISTRO-EXTERNO-DOSSIER` y `SHAREPOINT-REAL-ARCHITECTURE`. `CAPA_EXTERNA_PLAN.md` queda como redirect histórico al modelo vigente. Informes de 27-11, 07-12 y 09-12 se conservan como evidencia histórica, con aviso explícito de supersesión.
- Los exportadores de paquetes contables anteriores se consideran flujo derivado legado; no acreditan captura completa de eventos fuente. Requiere inventario de writers por dominio y contratos raw antes de cualquier ingesta.
- **No comprobado:** E2E Wix Runtime → Graph app-only → SharePoint, hash read-back, permisos efectivos del gestor, retención/Records Management, auditoría y aceptación profesional. No se habilita producción por la fusión documental.
- CI de la cabeza de PR #1076 antes de merge: `Backend quality gates` SUCCESS y `Gitleaks full-history scan` SUCCESS. No hubo cambios de código de ejecución ni despliegue Wix.
- **SharePoint — ubicación ADR pendiente:** la comprobación histórica situó la copia `ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md` en la biblioteca genérica `Documentos`, dentro de una carpeta homónima; no es la biblioteca fiscal real. En una nueva lectura Graph del 2026-12-11, la carpeta errónea `Documentos/MarianMadrid_RegistroFiscal/08_Auditoria_y_Trazabilidad/ADRs_Decisiones_Arquitectura` aparece vacía y la búsqueda exacta no devuelve el archivo. En la biblioteca correcta `MarianMadrid_RegistroFiscal` existe `08_Auditoria_y_Trazabilidad/ADRs_Decisiones_Arquitectura`, pero solo contiene `ADR-2026-10-04-001-Metadatos-Condicionales.md`; el ADR raw-source aún no está allí. Los permisos leídos muestran grupo Propietarios como owner y grupo Integrantes con read. No se ha intentado una nueva escritura ni borrado; el intento previo de upload devolvió 403 y la retirada anterior 404. La publicación del ADR correcto sigue pendiente de un propietario con permiso de escritura.


## 13. Fase 3 AEAT — gateway TEST_EXTERNAL (actualización 2026-12-11)

**Integración:** PR [#1074](https://github.com/nachoortegazgz/marianmadridz/pull/1074) MERGED por squash en `c93d65c5983554918e48a14094cae5e187d6aec2`; código integrado desde HEAD `c777a389a11f2ec4ebda7a815c2724e26e152d5c`.

### Código candidato implementado
- Gateway FastAPI autenticado con HMAC-SHA256, timestamp y nonce anti-replay.
- Postgres como cola técnica durable, leases, reclamación concurrente y pacing global de al menos 60 segundos, respetando `TiempoEsperaEnvio`.
- XML, XML original de ConsultaLR e identidad legal del obligado cifrados con Fernet; huella HMAC para idempotencia. Resumen AEAT minimizado; CSV cifrado y conservado como evidencia inmutable tras su primera persistencia en la outbox Wix.
- Worker mTLS SOAP 1.1 en endpoint oficial TEST, TLS 1.2+, sin configuración PRODUCTION.
- Parser de remisión y ConsultaLR contra XSD fijados. Resultado de transporte separado del estado fiscal; resultados inciertos requieren ConsultaLR y nunca provocan reenvío ciego.
- Puente Wix con HMAC, WebMethods y transición de outbox condicionada a conciliación. El cron no se activa mientras falten las colecciones CMS.

### Verificaciones
- Python CI del gateway: SUCCESS en run [48744055279](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48744055279): 12 tests de validador + 20 tests de gateway; bundle XSD (6 XSD compilados), WSDL (2 operaciones) y compilación Python SUCCESS.
- Backend offline Wix: SUCCESS en run [48744055189](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48744055189): Layer 1 52 suites/640 PASS/0 FAIL; Layer 2 26 suites/289 PASS/0 FAIL; total 139 suites/1.219 PASS/0 FAIL.
- Gitleaks full-history scan: SUCCESS en run [48744061017](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48744061017), salida literal `No leaks detected`. Los runs PR [48744061020](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48744061020) y [48744061254](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48744061254) también SUCCESS.
- No hay ejecución Wix Runtime/Preview, mTLS real ni envío AEAT.

### Bloqueos externos que impiden declarar Fase 3 operativa
- La lectura Wix Data Collections devolvió 42 colecciones y no encontró `AeatFiscalLedger` ni `AeatFiscalOutbox`. El contrato pendiente está en `docs/integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md`.
- Blueprint Render `exs-dcdqnqmk1f9s739jn5h0` creado con `autoSync=false`; el plan falló con `need_payment_info`. No hay servicios ni Postgres nuevos. El servicio existente `nacho-prueba-repository` no se reutiliza.
- Falta certificado cliente AEAT de pruebas y sus Secret Files.

**Separación obligatoria respecto al ADR #1076:** este gateway solo transporta registros SIF/VERI*FACTU desde el ledger fiscal Wix a AEAT TEST_EXTERNAL. No es el canal Capa 3 → SharePoint; no envía eventos fuente, documentos originales ni derivados de gestoría. Render conserva solo la cola técnica cifrada; Wix sigue siendo SSOT del ledger/outbox fiscal.

**No se ha escrito CMS, sincronizado Wix, publicado el sitio ni llamado a AEAT. Fase 3 = código integrado en main; operación externa NO-GO hasta CMS, Render, certificado y Runtime. PRODUCTION permanece bloqueado.**

### CI post-merge de #1074
- Gitleaks post-merge [run 48745277250](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48745277250): SUCCESS.
- Backend offline quality gates [run 48745277344](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48745277344): SUCCESS. Salida literal: Layer 1 52 suites/640 PASS/0 FAIL; Layer 2 26 suites/289 PASS/0 FAIL; total 139 suites/1.219 PASS/0 FAIL.
- La suite AEAT Python y Backend del HEAD pre-merge `c777a389...` pasó en los runs indicados arriba. No se afirma un run Python post-merge si no existe evidencia.

## 9. Registro fuente raw y corrección de entrega C3 — 2026-12-11

- Decisión vigente: la biblioteca de fuentes conserva eventos y documentos originales atómicos; gestoría produce derivados separados. Ver ADR y plan raw-source.
- Inventario inicial de reservas, pedidos, pagos, TPV, caja, facturas, refunds, stock, jornada y documentos: `docs/audits/RAW-SOURCE-P0-INVENTORY-2026-12-11.md`.
- Contratos de evento: `docs/architecture/RAW-SOURCE-EVENT-CONTRACTS.md`; matriz de acceso: `docs/architecture/RAW-SOURCE-ACCESS-MATRIX.md`.
- Hallazgo: exportador C3 actual consume agregados fiscales y normaliza/convierte/ordena/agrega. No satisface el contrato raw y no debe reutilizarse como capturador de fuentes.
- Corrección de código preparada en PR Draft: transporte SharePoint C3 solo acepta `SYNTHETIC_TEST`, exige `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY=true`, elimina la ruta productiva y retira los crons automáticos C3. Tests contractuales y offline actualizados.
- Archivos de código: `src/backend/exports/sharePointGraph.js`, `src/backend/mmSecrets.js`, `src/backend/jobs.config`, `src/backend/tests/sharePointGraph.contract.test.mjs`, `src/backend/tests/sharePointGraph.offline.integration.test.mjs`.
- Los WebMethods manuales siguen disponibles con autorización de gestor; el guard del transporte limita la entrega a datos sintéticos. El agregador/normalizador heredado sigue existiendo y no queda convertido en raw.
- Pendiente revisión de writers/callers y contratos en `events.js`, `crons.js`, `refundTransactions.js`, TPV, `cajas.web.js`, `eventLog.js`, `fiscalAggregator.web.js`, `exportCore.js`, `exportContract.js`, outbox y writers de jornada/inventario. Detalle y criterio de aceptación en `RAW-SOURCE-REPOSITORY-ACTION-PLAN.md`.
- No se ha desplegado ni sincronizado Wix, creado/activado secretos, ejecutado Runtime, modificado SharePoint ni habilitado producción.


---

## 14. Consolidación de sesión — 2026-12-11 09:37 CET

**HEAD verificado antes del cierre documental:** `18d3af057cd856010179bc6c4045033e5976dff0` (commit #1081, 2026-12-11 08:37:14Z). **HEAD resultante tras merge documental #1082:** `5f4706a03d679c53fca071c2cabb59544971204e`. Este apartado prevalece sobre cualquier estado anterior de PR, Capa 3 o Fase 3 que no coincida con esta lectura.

### Integraciones posteriores al corte anterior

- **PR #1074 — Fase 3 AEAT:** MERGED por squash en `c93d65c5983554918e48a14094cae5e187d6aec2`. Integra gateway FastAPI TEST_EXTERNAL, autenticación HMAC con nonce anti-replay, cola técnica PostgreSQL, cifrado Fernet, worker SOAP mTLS, validación XSD de respuestas, ConsultaLR, reconciliación de resultados inciertos y puente Wix. Wix sigue siendo SSOT del ledger/outbox.
- **PR #1079 — documentación:** MERGED; registra la integración #1074 y su CI post-merge. El documento específico es `docs/integraciones/AEAT-PHASE3-GATEWAY-STATUS-2026-12-11.md`.
- **PR #1076 — ADR raw-source Capa 3:** MERGED; define captura de eventos y documentos originales atómicos Wix → SharePoint. No es el gateway fiscal AEAT.
- **PR #1081 — hardening Capa 3:** MERGED en este HEAD. `sharePointGraph.js` limita la entrega a `SYNTHETIC_TEST`, exige `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY=true`, bloquea `PRODUCTION_CANDIDATE` y `jobs.config` retira los crons automáticos de entrega C3. El exportador agregado heredado no se convierte en capturador raw.

### Fase 3 AEAT — estado real

**[Verificado en código]** Gateway, API, worker, storage, seguridad, validación, bridge Wix y contratos están integrados en `main`.

**[Ejecutado en CI/offline]** Para el HEAD pre-merge de #1074:
- AEAT validator + gateway run [48744055279](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48744055279): SUCCESS; 12 tests de validador y 20 de gateway; 6 XSD compilados, 2 operaciones WSDL y compilación Python.
- Backend run [48744055189](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48744055189): SUCCESS; 139 suites / 1.219 PASS / 0 FAIL.
- Gitleaks run [48744061017](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48744061017): SUCCESS, sin leaks.
- Post-merge #1074: Gitleaks [48745277250](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48745277250) SUCCESS; backend [48745277344](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48745277344) SUCCESS, 139 suites / 1.219 PASS / 0 FAIL.
- No se ha observado evidencia de CI sobre el HEAD actual #1081; no se atribuye el PASS anterior a ese commit.

**[No comprobado / bloqueado]**
- Wix CMS: la lectura de 2026-12-11 encontró 42 colecciones y no encontró `AeatFiscalLedger` ni `AeatFiscalOutbox`. El contrato de provisión sigue pendiente; sin ambas colecciones no hay writer/bridge operativo.
- Render: Blueprint `exs-dcdqnqmk1f9s739jn5h0` creado con `autoSync=false`; el plan falló con `need_payment_info`. No se crearon Postgres/API/worker ni se aceptaron costes.
- Certificado cliente AEAT TEST, Secret Files PEM, mTLS real, secretos Wix `MM_AEAT_GATEWAY_URL` y `MM_AEAT_GATEWAY_HMAC_SECRET`: pendientes.
- Wix Runtime/Preview, sincronización de WebMethods, cron, envío AEAT y ConsultaLR real: no ejecutados.
- No se escribió CMS, no se publicó Wix, no se llamó a AEAT y no se habilitó PRODUCTION.

**Resultado:** Fase 3 de software integrada; Fase 3 operativa/external NO-GO. No marcarla como terminada end-to-end.

### PR abiertas observadas en GitHub

- #1052 AEAT mainline integration: abierta, Draft; divergente y 42 commits detrás del main observado tras #1083. No fusionar como bloque; revisar residuos selectivamente. No fusionar como bloque; el gateway Fase 3 ya está integrado por #1074. Revisar cualquier residuo funcional antes de cerrar.
- #1053 Runtime QA closeout: abierta, Draft; divergente y 42 commits detrás del main observado tras #1083. CI SUCCESS sobre su SHA, pero no se ejecutó Wix Runtime. No fusionar sin rebase y revisión del diff actualizado.
- #1060 SharePoint auto sync: CERRADA sin merge como obsoleta respecto a #1076/#1081; su automatización de entrega productiva contradice el ADR raw-source y el hardening fail-closed. No recuperar su código/jobs.
- #1072 QR SVG TEST_EXTERNAL: abierta, Draft; trabajo de Fase 4, no bloquea la integración Fase 3. Su descripción se corrigió para reflejar que Fase 3 de software ya está integrada. No fusionar sin actualizar base, revisar CI y validar el diff.
- #1082 consolidación documental Fase 3/cierre: MERGED por squash en `5f4706a03d679c53fca071c2cabb59544971204e`; CI Gitleaks y Backend quality gates SUCCESS sobre su HEAD `05f6df82f3e677979e4b64b54593b0cfa4e37517`.
- #1083 corrección documental de HEAD/inventario: MERGED en `25fd924bbaa3698e393c8d5a4f8969f42fe7f62f`.
- #1084 limpieza en dos pasadas: MERGED en `56db9783bb26aaf0033210919804b12902442251`; Backend quality gates y Gitleaks SUCCESS sobre HEAD `61dcb181bbeeb2234b5a028aaade28d2f7301407`.

### Directrices de cierre

- No fusionar PR divergentes ni considerar CI de SHA antiguo como CI del HEAD actual.
- Mantener Capa 3 SharePoint en modo sintético QA; sin crons de entrega automática ni entrega productiva.
- Mantener AEAT exclusivamente TEST_EXTERNAL. No provisionar CMS Live, no desplegar Render, no crear costes, no añadir certificados ni configurar secretos sin el gate/autorización correspondiente.
- No declarar GO comercial/fiscal. Estado global: **NO-GO comercial y fiscal**.


---

## 15. Limpieza en dos pasadas de módulos AEAT/Capa 3 — 2026-12-11

**HEAD tras merge #1084:** `56db9783bb26aaf0033210919804b12902442251` · **HEAD actual tras merge documental #1085:** `dfdc96f891262da891291b19786afb7d43a350b8` · PR [#1084](https://github.com/nachoortegazgz/marianmadridz/pull/1084) integrada por squash.

### Primera pasada — inventario y trazabilidad

Se revisaron los cambios ejecutables de #1074 (gateway AEAT) y #1081 (hardening SharePoint), junto con sus callers, jobs, WebMethods y tests. Se confirmó que los WebMethods Capa 3 manuales tienen consumidor en `ZONA MARIAN.gn7mx.js`; no son código muerto. También se confirmó que las funciones automáticas C3 de `crons.js` ya no tenían entradas en `jobs.config`.

### Segunda pasada — limpieza aplicada

- `src/backend/crons.js`: eliminados `prepareC3QuarterlyPackage` y `deliverPendingC3Packages`, además del import huérfano de `runC3QuarterlyAutomationInternal`.
- `src/backend/exports/exportCore.js`: eliminada la orquestación automática sin callers, con su calendario trimestral, paginador global y backoff/reintentos. Se conservan `prepareExternalRegistryPackageInternal` y `deliverExternalRegistryPackageInternal`, utilizados por WebMethods manuales.
- `src/backend/exports/integrationOutbox.js`: eliminado el writer `appendC3DeliveryFailureEvent`, que solo consumía la orquestación automática retirada. Se conserva la aceptación de eventos históricos `C3_PACKAGE_DELIVERY_FAILED` en la política CMS para no invalidar registros anteriores.
- `src/backend/exports/sharePointGraph.js`: eliminado el argumento `allowCreate` y su rama muerta de `ensureChildFolder`. La única ruta sigue siendo la carpeta QA sintética.
- `src/backend/aeatGatewayBridge.js`: eliminada una coma final redundante.
- Tests contractuales actualizados para impedir la reintroducción de crons/orquestación huérfanos y mantener validación de los writers activos.

### Verificación

**[Ejecutado en CI/offline]** PR #1084, HEAD `61dcb181bbeeb2234b5a028aaade28d2f7301407`:
- Backend offline quality gates: SUCCESS [run 48749939124](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48749939124).
- Gitleaks full-history scan: SUCCESS [run 48749939140](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48749939140).
- Primera ejecución CI falló únicamente por una aserción de test obsoleta que esperaba el writer eliminado; se corrigió el test y la segunda ejecución completa terminó SUCCESS.
- CI post-merge del HEAD `56db9783bb26aaf0033210919804b12902442251`: ejecución Backend cancelada al entrar el siguiente commit documental; Gitleaks SUCCESS.
- CI post-merge del HEAD final `dfdc96f891262da891291b19786afb7d43a350b8`: Backend offline quality gates SUCCESS [run 48750291822](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48750291822); Gitleaks SUCCESS [run 48750291694](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48750291694).

**[No comprobado]** No se ejecutó Wix Runtime/Preview, CMS, SharePoint, AEAT ni Render. Esta limpieza no habilita operaciones externas ni cambia los gates de producción.
