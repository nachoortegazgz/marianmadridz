# Estado vigente — corte de auditoría 2026-12-16

## Fase 1 — seguridad TPV, caja y consolidación CMS (T1.1–T1.4)

**Baseline:** `3defd5382e55e116d5ab13cc2ab02808bcd12b97` (PR #1406; CI push Backend `49901254265`, Documentation `49901254312`, Secret scanning `49901254301`: SUCCESS).

- T1.1: catálogo TPV clasifica `AUTH_REQUIRED`, `UNAUTHORIZED`, `FORBIDDEN` y `ACCESS_DENIED` sin exigir conciliación; los mensajes identifican sesión Staff/Bookings y autorización Dirección.
- T1.2: `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false`. Los endpoints legacy `registerManualTransaction` y `registerBookingPayment` siguen siendo tombstones; no existen `_registerManualTransactionInternal` ni `registerBookingPaymentInternal`. Ambos gates legacy/AEAT se comprueban en ese orden; no se reintroduce escritura fiscal.
- T1.3: `adminDraftRemoveItem` y `CajaActual_beforeRemove` rechazan explícitamente borrar `CAJA_PRINCIPAL` (`SINGLE_ITEM_ID`/`singletonKey`). La actualización controlada sigue disponible mediante `adminDraftUpdateItem`/`beforeUpdate`; otras filas solo se eliminan bajo autorización Draft y política de colección.
- T1.4: estado, release readiness y checklist reorganizados en Fases 2–6.
- PR #1407 fusionada mediante squash en `main`: `055a87e3ae66decaebf5147aa5ef5d3090511974`. CI post-merge en ese HEAD: Backend `49904747666`, Documentation quality `49904747768` y Secret scanning `49904747826` — los tres `SUCCESS`.

**Invariantes:** `CMS_DRAFT_MAINTENANCE_ENABLED=true`; `RAW_SOURCE_CAPTURE_MODE="disabled"`; `EXTERNAL_INTEGRATION_READ_ONLY=true`; `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` ausente; `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false`; **RELEASE: NO-GO**. No se modifican `src/backend/aeat*.js` ni `services/aeat_validator/`.


## Cierre documental T1.4 — Fase 1

- PR #1404: merge `528582d7e3b3a98a5ddd28353316e2b8088fd615`.
- PR #1406: merge `3defd5382e55e116d5ab13cc2ab02808bcd12b97`.
- PR #1407: squash-merge `055a87e3ae66decaebf5147aa5ef5d3090511974`; CI post-merge Backend `49904747666`, Documentation quality `49904747768` y Secret scanning `49904747826`: los tres `SUCCESS`.
- T1.1–T1.3 implementados y validados; T1.4 consolida este estado. Fase 1 cerrada en `main`.

## Actualización rectora CMS Draft — 2026-12-16

PR #1404 y #1406 integradas en `main`. Merge #1404 `528582d7e3b3a98a5ddd28353316e2b8088fd615`; merge #1406 `3defd5382e55e116d5ab13cc2ab02808bcd12b97`. CI post-merge Backend run `49895146303` y Secret scanning run `49895146480`: SUCCESS; Gitleaks full-history y Backend quality: SUCCESS. 16 colecciones propias allowlisted; 29 Wix Apps excluidas. Permisos observados: 3 propias `CMS_EDITOR`, 13 `PRIVILEGED`, ninguna propia `ANYONE`. Código integrado; Wix Runtime y matriz real de permisos por usuario/complemento no comprobados. En Draft no se exigen backups persistentes ni campos retroactivos para editar/borrar registros existentes. `PRODUCTION_LOCKED` rechaza toda excepción. Ver [auditoría CMS Draft](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md).


## P0 — mantenimiento CMS Draft (issue #1403) — estado vigente 2026-12-16

**IMPLEMENTACIÓN INTEGRADA; ACEPTACIÓN WIX RUNTIME PENDIENTE.** Ver [auditoría técnica CMS Draft](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md).

- [x] PR #1404: `528582d7e3b3a98a5ddd28353316e2b8088fd615`.
- [x] PR #1406: `3defd5382e55e116d5ab13cc2ab02808bcd12b97`.
- [x] Hooks CMS, allowlist 16 colecciones propias, guard `siteOwner`.
- [x] DAL administrativo y cuatro WebMethods con guards backend.
- [x] Scope one-shot, strong reads, control `_updatedDate`, read-back y trazas sin PII.
- [x] Backend offline run `49895146303` SUCCESS; Secret scanning run `49895146480` SUCCESS.
- [ ] Runtime Wix Preview, matriz de usuarios y rechazo `PRODUCTION_LOCKED`.

**Directriz corregida del propietario:** en Draft no se exigen backups persistentes, snapshots CMS recuperables ni campos retroactivos `recordNature/testRunId` para editar/borrar registros existentes. Se permite mantenimiento controlado de colecciones propias. No se extiende a producción ni Wix Apps. No usar `RegistroIntegracion` ni `ControlOperativo` como almacén de snapshots.

\n## Revisión de tareas reabiertas — corte main 2026-12-16

**SHA de código usado para esta revalidación:** `8e4398450e74d820f503d2abec15d5b6ac99a95c`. La documentación P0 de CMS Draft se actualizó después en `5c76685361896c3eecd85e5a777f9597291cccb8`; no se atribuyen los hallazgos de código a ese commit documental.

- **#237 inventario:** módulo `src/backend/inventario.web.js` ausente; el webhook `wixEcom_onOrderCreated` declara `WIX_NATIVE` / `NO_CUSTOM_STOCK_WRITE`. Código propio retirado [Verificado en código]. Reserva/descuento/cancelación/refund/restock nativos y read-back Wix [No comprobado]. Issue abierta para aceptación Runtime.
- **#522 flags Bookings:** `reservas.web.js` deriva online/in-person payment options y `onlineBooking.enabled` del servicio nativo; `bookingSaga.js` falla cerrado si onlineBooking no está habilitado [Verificado en código]. Ocho servicios ocultos con discrepancia IN_PERSON documentada en lectura 2026-11-30; decisión de negocio y E2E Runtime pendientes. Issue abierta.
- **#525 CajaActual:** proyección fiscal/webhook/TPV usa lock fiscal compartido; contratos FISCAL-CHAIN-09/10 cubren lock común y CAS version/expiry [Verificado en código/tests]. No se ejecutó la suite durante esta revisión. Concurrencia Runtime, fencing y read-back CMS [No comprobado]. Issue abierta solo como gate Runtime.
- **#416 compensaciones:** sigue abierta. Última lectura Wix documentada 2026-12-15: tres controles `PENDING_RECOVERY`, sin `QA_SYNTHETIC_DISPOSITION`; no reintentar, no fabricar ledger y no publicar hasta disponerlos append-only o establecer cuarentena probada.
- Los hallazgos y límites se añadieron como comentarios de auditoría a #237, #522 y #525. Ninguna issue se cerró por inferencia.

### CI post-merge y documental
- SHA `8e4398450e74d820f503d2abec15d5b6ac99a95c`: Backend offline quality gates SUCCESS (run 49877004218): Layer 1 55 suites/712 tests/0 fallos; Layer 2 47 suites/505 tests/0 fallos; suite completa 176 suites/1.553 tests/0 fallos; ESLint SUCCESS.
- Documentation quality SUCCESS (run 49877004157); Gitleaks full-history scan SUCCESS (run 49877004304).
- Estos checks son offline/estáticos; no acreditan Wix Runtime, CMS read-back ni aceptación comercial/fiscal.


## Confirmación de pagos de reservas — auditoría persistente restaurada (2026-12-16)

- **PR #1402** fusionada por squash en `main`: `b8a80faa9cf1f52f071c0f935b382db5a713ae18`.
- `citasManager.confirmPayment` persiste `PAYMENT_CONFIRMED` mediante `logAuditEvent` solo después de verificar Wix Orders y confirmar la proyección CitasF2 como pagada. El evento incluye orderId, bookingIds, importe verificado, estado fiscal explícito, updatedCount y traceId.
- La persistencia usa el camino existente `ControlOperativo`/audit; el cambio no crea movimiento fiscal ni reactiva los tombstones legacy.
- CI de PR #1402: Backend offline quality gates SUCCESS (run 49875644818), suite completa 176 suites / 1.553 tests / 0 fallos, P0 tests 101/101, SDK verifiers y ESLint SUCCESS; Gitleaks SUCCESS (run 49875644786). `npm audit` quedó SKIPPED por configuración de PR.
- CI post-merge del SHA anterior: Backend run 49876888005 y Gitleaks run 49876887996 estaban **in progress** en la última consulta; no registrar aún como SUCCESS.
- [No comprobado] persistencia real/read-back CMS, Wix Preview/Runtime, webhook y pago real. Release permanece **NO-GO**.


**Merge de PR #1400:** `840689399cf0232a80b8b706612303f269539610`. La auditoría y los runbooks se actualizaron en commits posteriores; consulta el HEAD actual de GitHub para el SHA vigente.
**PR #1399:** fusionada; escritor fiscal legacy de cajas retirado y wrappers fail-closed. **PR #1400:** fusionada; `citasManager.confirmPayment` delega la reparación de `CitasF2` en `events.js::reconcilePendingCitasPaymentProjectionInternal`. **PR #1401:** fusionada; el reconciliador cubre `PENDING_PAYMENT` y `PENDING_LEDGER` para cerrar la carrera checkout/webhook tras verificar Wix Orders. Evidencia y límites en `docs/audits/2026-12-16-CONFIRM-PAYMENT-CANONICAL-RECONCILIATION.md`.
**Estado de release:** **NO-GO comercial y fiscal**. Sitio Wix despublicado/Draft; no publicar ni activar integraciones externas sin instrucción expresa.

## Estado de GitHub y CI

- Permanece abierta en Draft la PR #1397 de autorización TPV USER/MEMBER. No se debe fusionar sin validar el contrato de identidad y autorización en Wix Runtime.
- PR #1399, PR #1400 y PR #1401 están integradas en `main`. PR #1400 y #1401: CI SUCCESS; Layer 1 (55 suites/712 tests), Layer 2 (47 suites/505 tests), suite completa (176 suites/1.553 tests/0 fallos), contratos de pago, validadores SDK, ESLint y Secret scanning. En PR #1400 `npm audit` se omitió por configuración de PR.
- Backend offline quality gates y Secret scanning del HEAD base terminaron SUCCESS. No acreditan Wix Runtime, checkout Bookings, CMS read-back ni aceptación fiscal.
- La rama `main` devuelve `protected=false` en la API de GitHub. La configuración de protección no está habilitada; el endpoint de detalle de protección no pudo leerse con los permisos disponibles. Esto es un bloqueo de gobierno del repositorio, no un fallo de código.
- No se ha ejecutado Wix Preview, Graph/SharePoint, pagos, escritura CMS productiva, publicación Wix ni remisión AEAT en esta auditoría.

## Wix live — lectura de solo lectura 2026-12-15

- Sitio `Marian Madrid Peluquería y Estética`: **DRAFT** en Wix Site Context. No se publicó ni se ejecutaron pruebas que pudieran disparar efectos externos.
- Automatizaciones: 161 registros consultados mediante Query y Get Automation; 10 `ACTIVE`, 151 `INACTIVE`.
- Las 10 activas son de origen `PREINSTALLED`; 7 tienen `disableStatusChange` o `readonly` activo y 3 no presentan esos bloqueos en Get.
- Las automatizaciones propias `USER` (6), `APPLICATION` (34) y `RECIPE` (1) están inactivas. Existe un registro con origen desconocido.
- Las activas incluyen correos de confirmación/notificación, recuperación de carrito abandonado, aviso de actualización de suscripción, notificación de Aria y SMS por cambio de curso. No se ejecutó ninguna automatización ni se alteró su estado.
- La cifra actual (161) sustituye los snapshots históricos de 50/158; no debe inferirse que las activas sean inocuas por estar el sitio en Draft.

## Wix CMS live — conciliación y permisos 2026-12-15 (solo lectura)

- Colecciones consultadas con `consistentRead`: `CajaActual=1`, `ControlOperativo=128`, `MovimientosCaja=1`, `CitasF2=20`, `HistoricoCierresZ=1`, `LibroAsientosContablesDetalle=3`, `MapaStaff=7`; `TPV_QA_Ventas` no existe.
- `CajaActual` está etiquetada `recordNature=PRUEBA`, `snapshotSource=ONLINE`, `cashRegisterStatus=OPEN`, `lastOperationType=INITIAL_STATE`, `expectedCash=300`; sus referencias de pago/orden/transacción son placeholders.
- La única fila de `MovimientosCaja` es `ENTRADA_SIMULADA` (99 €), `previousRecordHash=SIMULACRO`, `recordSource` ausente. El cierre Z es `TPV_FUNCTIONAL_TEST / Z_SIMULATED / SIMULATED / NOT_SIGNED`; los tres asientos son `TPV_QA / *_SIMULATED / SIMULATED_ONLY`. Son artefactos QA, no evidencia de ventas reales.
- `CitasF2`: 20 proyecciones; dos `CONFIRMED/PENDING_LEDGER` enlazan con los pedidos POS #10032/#10033 y tres registros siguen `PENDING/NOT_PAID`.
- Compensaciones: tres `FISCAL_LEDGER/PENDING_RECOVERY`, attempts=0. #10033 está `FULLY_REFUNDED` por 18,15 €; su refundId coincide con `ORIGINAL_ORDER_LEDGER_MISSING`. #10032 está `PAID` por 92,45 € con 2 productos físicos + 1 servicio y se clasifica `UNSUPPORTED_ORDER_COMPOSITION`. El propietario confirmó #10032/#10033 como QA sintéticos en #972.
- No hay registros `QA_SYNTHETIC_DISPOSITION` (0). `runPendingCompensationsJob` solo excluye controles con ese marcador; está declarado cada hora. Wix documenta que los scheduled jobs de Wix Editor solo corren en el sitio publicado. El sitio actual es DRAFT y no se ejecutó el cron. **Antes de publicar, disponer append-only los tres controles o implantar y probar una cuarentena equivalente.**
- `AeatFiscalLedger` y `AeatFiscalOutbox` existen pero están vacíos. `MapaStaff` tiene 7 registros; el placeholder fiscal devuelve `verifactuEnabled=false`, `MANUAL_PLACEHOLDER`, `PLACEHOLDER_NO_REAL`; no hay singleton/colección `CONFIG_SISTEMA_FISCAL`.
- Data Permissions API: `PRIVILEGED` para itemRead/Insert/Update/Remove en MovimientosCaja, LibroAsientosContablesDetalle, HistoricoCierresZ, RegistrosHorariosStaff, CajaActual, ControlOperativo, CitasF2, MapaStaff, AeatFiscalLedger y AeatFiscalOutbox; specialPermissions=0. `PaquetesGestoria` no existe. `ConfigRegistroJornada` es CMS_EDITOR, pero no es el ledger de fichajes. #261 queda abierto solo para demostrar en Runtime que los escritores backend elevados siguen insertando con esos permisos.
- `ControlOperativo` incluye 9 `TPV_TEST_RUN/QA_FINDING` OPEN sin expiración, 1 READY, 3 COMPLETED y 5 `TPV_FUNCTIONAL_TEST` COMPLETED. Los artefactos QA permanecen en colecciones compartidas; no existe evidencia de data plane Sandbox aislado.

## Verificación de tareas cerradas

- **Inventario personalizado (#237):** retirada confirmada. No existe `src/backend/inventario.web.js`, el flujo de eventos no importa el escritor propio y Wix Stores V3 queda como autoridad del stock.
- **Reservas nativas (#522):** `reservas.web.js` mapea las opciones de pago y reserva de Wix Bookings; `bookingSaga.js` consume las señales diferenciadas. E2E Runtime pendiente.
- **Proyección de caja (#525):** la proyección `CajaActual` usa el lock fiscal compartido y mantiene el guard de origen TPV. Código integrado; Runtime y reconciliación de datos pendientes.
- **Escritor fiscal legacy (#1382):** PR #1399 eliminó signer/QR, asignación de secuencia y escritura fiscal legacy; los wrappers quedaron fail-closed. PR #1400 eliminó la última dependencia desde `citasManager.confirmPayment`, que ahora delega solo la reparación de `CitasF2` en el reconciliador de `events.js`.
- **Recuperación de reservas (#523) y área privada (#188):** no se consideran aceptadas sin sus pruebas E2E Runtime.
- **Configuración fiscal (#415):** no se considera resuelta mientras falten la configuración fiscal operativa y la aceptación SIF correspondiente.
- **Protección de rama (#210):** no está completada; GitHub devuelve `protected=false`.

## Bloqueos funcionales y de aceptación

1. Reservas duales: siguen pendientes Cart V2, pagos tardíos y ciclo de vida nativo F2 (#1204, #1210, #1212).
2. Pagos de reservas: dependencia legacy retirada por PR #1400. Pendiente Runtime y read-back real del reconciliador; la confirmación no emite por sí sola el movimiento fiscal.
3. Integridad económica: las compensaciones y la caja deben conciliarse con evidencia actual de CMS antes de habilitar escritores.
4. Fiscalidad: Veri*Factu/SIF no está certificado; `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.
5. Seguridad de repositorio: activar y verificar branch protection, required checks y revisión obligatoria.
6. Runtime Wix, CMS, eCommerce, Bookings y M365: pendientes de pruebas aisladas y read-back.

## Incidencias reabiertas por auditoría de aceptación

Se reabrieron 21 incidencias cerradas prematuramente porque sus criterios Runtime, CMS o de gobierno no estaban acreditados: #434, #435, #237, #522, #159, #261, #471, #224, #260, #173, #223, #520, #290, #291, #525, #523, #188, #441, #162, #415 y #210. #261 tiene permisos CMS endurecidos verificados; queda pendiente la prueba de escritores backend elevados. El resto mantiene los gates indicados en las incidencias y en el informe de auditoría.

## Invariantes de seguridad

Mantener deshabilitados los writers fiscales productivos, RAW, notificaciones externas y publicación Wix mientras no existan evidencias y autorización expresa. Las pruebas offline no marcan como aceptados los gates Runtime.

---

## Snapshot histórico — corte anterior a PR #1392–#1395

Este bloque conserva el estado documentado antes de la consolidación del 15-12-2026. No describe el HEAD actual.

## Reconciliación vigente de despliegue

Esta sección prevalece sobre previsiones anteriores del histórico de este documento. No elimina las evidencias históricas ni convierte pruebas offline en pruebas Runtime.

### Integración y deuda cerrada
- **PR #1390** (`591bfeb0eee61d6c9b948c467d53abbf8c630b13`): correcciones de fases 1–4 integradas en la secuencia de main.
- **PR #1391**: fusionada el 2026-12-15; merge exacto `d17cad4308987ab8d951000cf2c90c4201f964c8`. Endurece el chequeo de unicidad del grant `Sites.Selected`, rechaza reutilizar la identidad Wix como identidad administrativa, exige read-back de carpeta con padre y Drive exactos y consolida contratos de prueba duplicados.
- La limpieza de identidad Staff/Bookings y la reconciliación de permisos TPV están integradas en el cierre de mantenimiento documentado en esta secuencia. Se conserva el mapa funcional local mientras existan consumidores; no se elimina `MapaStaff`, datos CMS ni contratos fiscales por inferencia.

### Trabajo M365 diferido
- **PR #1392**: abierta como draft; workflow manual protegido `m365-readonly-preflight`, script `VerifyOnly` y artefacto JSON sanitizado. Se aplaza explícitamente su configuración/ejecución porque requiere Environment, secretos y certificado administrativo que no están disponibles mediante esta sesión.
- No se ha ejecutado Microsoft Graph desde ese workflow, no se ha generado un informe real, no se han creado carpetas ni modificado ACL. El código y CI offline no certifican permisos ni existencia física de rutas.
- No bloquear el resto de las tareas de preparación por esta dependencia. La PR #1392 permanece aislada como trabajo diferido; no se integra ni se ejecuta en esta pasada.

### Evidencia CI y límites de despliegue
- En PR #1391, el cierre documental y de código fue integrado en el SHA exacto anterior. El CI de backend offline, Gitleaks y enlaces Markdown reportado para el HEAD integrado terminó SUCCESS.
- En PR #1392 se reportaron Backend quality gates, Gitleaks full-history scan, Markdown local links y parse SUCCESS en el SHA `8b556c3f5e16e67f7a5f2e8ff0d4e769fdacb1ac`. Estos checks validan el contenido estático/offline de la PR, no una sesión Graph real.
- No hay evidencia en esta pasada de publicación/sincronización Wix, correspondencia SHA Runtime, ejecución Playwright dual, inserción/read-back CMS, round-trip Graph/SharePoint, aceptación fiscal ni hardware.
- Widgets HTML actualizados manualmente por el operador no se modifican desde GitHub en esta pasada; la sincronización de módulos Velo y el estado de publicación deben verificarse por separado.

### Invariantes de seguridad — sin cambios
`RAW_SOURCE_CAPTURE_MODE="disabled"`; `EXTERNAL_INTEGRATION_READ_ONLY=true`; `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`; `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false`; `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`; `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false`. No activar cron, captura RAW, entrega Graph, escritores fiscales, notificaciones ni publicación Wix Live. **RELEASE: NO-GO.**

### Siguiente trabajo ejecutable sin credenciales externas
1. Mantener gates y endurecer contratos offline que protegen autorización, idempotencia, sanitización y fallos best-effort.
2. Revisar consistencia entre documentación de arquitectura, configuración de jobs y consumidores reales antes de retirar compatibilidades.
3. Preparar pruebas de regresión para rutas de despliegue Wix Draft/Preview y verificación de SHA, sin publicar ni mutar datos.
4. Dejar las validaciones físicas M365, Runtime, Playwright, fiscalidad y hardware como gates externos explícitos, no como tareas supuestamente completadas.

---
# Estado vigente — corte 2026-12-14 22:24 Europe/Madrid

**HEAD de main al iniciar esta pasada:** b018e112cfbc00c0241ccd3f035c3edd2e1d4ac7 (PR #1385, cierre documental E3.3).

## Secuencia de hitos integrada

- **PR #1379 / E2.2:** SharePoint parity GET-only, recibos limitados, WebMethod protegido y cierre documental. Merge: 439892c93239a931773205a5883a79ec5d6ee0c8.
- **PR #1380 / E3.0:** contratos de preflight Wix Editor/Preview, IDs de widgets y rutas de confirmación. Merge: 31d02b14209dfdbaaeaa19c053e25dbd311f97b3.
- **PR #1382 / E3.1:** errores de autorización TPV diferenciados y kill switch independiente para writer fiscal legacy de cajas. Merge: 363f75101387308b9607144573cef9edd1684f1b.
- **PR #1383 / E3.2:** validación de secreto TPV dentro del step, regresiones de workflow/XSS, navegación ConfirmacionReserva y contrato C3 2.0.0 condicionado. Merge: afcda2cc092b82d08cac11dc6a28c17c7969ad91. Backend offline quality gates y Gitleaks SUCCESS en el SHA exacto de PR.
- **PR #1385:** alineación documental posterior a E3.3. Merge: b018e112cfbc00c0241ccd3f035c3edd2e1d4ac7. Backend quality gates, Gitleaks y Markdown local links SUCCESS.

## E3.3 — estado integrado en main

- Se amplía Provision-MarianaMadridRawQaTree.ps1 para cubrir 05_Paquetes_Gestoria_Trimestral/_QA_SINTETICO/AAAA/MM, meses configurables y default mes actual + siguiente. VerifyOnly inspecciona las carpetas sin crear; no se ha ejecutado Graph ni se han creado carpetas.
- Se añade contrato offline para asegurar rutas mensuales y modo VerifyOnly GET-only. El workflow sharepoint-powershell-syntax.yml valida sintaxis PowerShell.
- La recuperación documental integra E2.2, E3.0, E3.1 y E3.2, separa credenciales GitHub Actions de Wix Secrets Manager y fija el ID real Velo #htmlAdmin.
- Wix preflight READ-ONLY sobre el sitio 188bed94-177c-4bc9-a9f0-35080d874f3e: Draft/no publicado; 9 páginas estáticas, 2 dinámicas, 45 colecciones CMS y 20 nombres de secretos. No se consultaron valores de secretos ni registros CMS. No se editó ni publicó Wix.
- La API pública consultada no expone un inventario de Lightboxes. El código de Calendario de reservas 2 referencia ConfirmacionReserva, pero la existencia activa del Lightbox requiere comprobación visual del operador en Editor.
- PR #1384 / E3.3 integrada mediante squash; merge SHA 817ec37c8d4bf2cb886e02fb8366d71aed33ac52. CI post-merge Backend, Documentation y Secret scanning SUCCESS; PowerShell syntax SUCCESS en la PR.
- PR #1385 consolida el cierre documental en main; su CI post-merge Backend quality gates, Gitleaks full-history scan y Markdown local links terminó SUCCESS.

## Seguridad y límites vigentes

RAW_SOURCE_CAPTURE_MODE="disabled"; EXTERNAL_INTEGRATION_READ_ONLY=true; AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false; AEAT_TPV_FISCAL_WRITES_ENABLED=false; LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false; STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false; BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false. No se modifican src/backend/aeat*.js ni services/aeat_validator/. No ejecutar escrituras Graph, habilitar secretos de entrega, abrir ventana RAW, activar cron, publicar Wix ni realizar operaciones comerciales/fiscales. RELEASE: NO-GO.

**Auditoría Wix:** [Preflight READ-ONLY E3.3](audits/2026-12-14-WIX-READONLY-PREFLIGHT-E3-3.md).  
**Guion de operador:** [Fase 1 Wix Draft + M365](OPERATOR-RUNBOOK-PHASE1-WIX-M365.md).  
**Auditoría de limpieza posterior a E3:** [2026-12-14](audits/2026-12-14-POST-E3-CLEANUP-AUDIT.md).

---

## Histórico — snapshot anterior a E2.2



- **PR #1378 / E2.1 — eCommerce RAW:** merge `02939ceb06f3ce7055fb730c486c400a35cae7f4`. Conecta eventos Wix eCommerce `orders`, `payments` y `refunds` por separado, dentro del callback con claim adquirido y después de completar el handler CMS. Los refunds capturados son solo los recién persistidos. Añade envelope `1.0.0`, `eventKey` determinista generado por el writer, correlación, whitelist sin PII y dispatch best-effort.
- **PR #1379 / E2.2 — paridad SharePoint:** merge `439892c93239a931773205a5883a79ec5d6ee0c8`. Añade `verifySharePointDriveItemParity` de recursos GET-only, lector de recibos entregados limitado a 25, WebMethod `verifyRawSourceParity` con SiteMember + Staff + Marian Manager + rate limit y alertas deduplicadas en `ControlOperativo`. El schema canónico exige `sourceSystem="WIX_ECOMMERCE"`; el writer deriva `eventKey` de sistema/dominio/eventId. CI PR Backend [8371 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49384924159), Gitleaks [7624 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49384924135), Documentation [1117 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49384924016); post-merge main Backend [8372 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49385262044), Secret scanning [7625 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49385262031), Documentation [1118 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49385261775).
- **PR #1380 / E3.0 — preflight Frontend ↔ Wix Editor:** merge `31d02b14209dfdbaaeaa19c053e25dbd311f97b3`. Añade contrato estático de IDs Wix, navegación ONLINE/PRESENCIAL, compra `PRICING_PLAN`, preservación de query Preview y handshake de cinco widgets (v1, bridgeId, nonce CSPRNG 256-bit y origen HTTPS permitido). Amplía `RUNTIME-TEST-PLAN.md` con E3-PV-01..05 y QA-EXECUTION-MATRIX con QA-013/QA-040. CI PR Backend [8373 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49386542938), Documentation [1122 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49386542941), Secret scanning [7626 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49386543001). Layer 1, Layer 2, suite completa offline, tests P0, verificadores SDK y ESLint terminaron SUCCESS. No se detectaron aún workflows post-merge asociados al SHA al cerrar este corte; no atribuirles un resultado.



## Cambios integrados después del corte anterior

- **PR #1361 / Lote A:** merge `1bdd6edfaa9de869cf472aca2b33c3d47f2eb91b`; contratos de compensación fiscal, revisión manual y autorización de exportación. CI del HEAD de PR: suite 1511/1511; Backend y Secret scanning SUCCESS.
- **PR #1362 / Lote B:** merge `dd49d9c6de66f8bebac6c28750466f0e3a0cd88f`; hardening del bridge de confirmación, sanitización de modales TPV y modal de cierre Z. CI del HEAD de PR: suite 1515/1515; Backend y Secret scanning SUCCESS.
- **PR #1363 / Lote D:** merge `87e8cac2cd6a2076cc113a98a71abdec1053c307`; 26 WebMethods de los diez módulos TPV restringidos a `Permissions.SiteMember` y guard de colaborador Staff, directamente o mediante `resolveTpvContext`. Cierre Z y los dos métodos de migración/QA requieren además `requireMarianManager`. También se endurecieron `getEventoPorId`, `registrarAjusteHorario` y los dos WebMethods de configuración fiscal. CI del HEAD exacto `54d9d431fcc21e19705ec794d2e42663ddeee181`: Layer 1 709/709, Layer 2 472/472, suite 169/169 con 1516/1516 tests, Documentation quality y Secret scanning SUCCESS.
- **PR #1364 / corrección post-merge:** merge `9a2ca731f752902eea23449453d1ac8bf9b18b19`; ordena el guard de `generarCierreZ` (primero colaborador Staff, después dirección), corrige el comentario obsoleto de `#htmlTPV.txt` y fija el orden mediante contrato. Backend offline quality gates, Documentation quality y Secret scanning SUCCESS sobre HEAD `35c59362b49e870bb5bc0b4a8217732572ac4502`.
- **PR #1370 / TPV Wix Classic responsive:** merge `ed6d4edefe2c51c1359b1082ff7fbd18a84404c2`; conserva el diseño premium de `#htmlTPV.txt`, añade container queries y breakpoints adaptables al viewport del iframe, mejoras de modales/controles táctiles y mensajes explícitos para `FORBIDDEN`, `UNAUTHORIZED` y `ACCESS_DENIED`. Evita reintentos de lecturas protegidas tras rechazo de autorización; no relaja SiteMember ni el guard Bookings Staff. Añade `docs/TPV-WIX-CLASSIC-EMBED.md`. CI exacto PR HEAD `118d3614db7a1e7b9c1414c148c7d1165bc91b3b`: Layer 1 710/710, Layer 2 472/472, suite 169/169 con 1517/1517 tests; Backend quality gates, Gitleaks y Markdown local links SUCCESS.

## Seguridad y límites vigentes

- La autorización backend TPV está cerrada en código offline: SiteMember + colaborador Staff; dirección adicional para cierre Z y migraciones. La visibilidad de página Wix no sustituye estos guards.
- `isCajero` / `LEGACY_CASHIER_ROLES` se conservan: existe un consumidor legacy activo en `security.web.js`; no se retiraron a ciegas.
- El wrapper `aeatGatewayBridge.web.js` y los módulos AEAT no se modificaron; el aislamiento del núcleo fiscal sigue intacto.
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`, `EXTERNAL_INTEGRATION_READ_ONLY=true`, `RAW_SOURCE_CAPTURE_MODE="disabled"` y `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false` permanecen sin cambios.
- **Lote E — código E2.1/E2.2 integrado, validación externa pendiente:** productores eCommerce separados para `orders`, `payments` y `refunds`; `sourceSystem="WIX_ECOMMERCE"` y `eventKey` generado por el writer. Paridad SharePoint GET-only y WebMethod Staff+Marian Manager implementados. No extrapolar a `bookings`, `tpv`, `cash` o `labor` sin contratos/whitelists específicos. `RAW_SOURCE_CAPTURE_MODE="disabled"` mantiene la captura real no autorizada; `EXTERNAL_INTEGRATION_READ_ONLY=true` bloquea entrega externa. No etiquetar eventos reales como `synthetic-qa`. La implementación offline no demuestra round-trip físico SharePoint. No se ha acreditado una señal backend confiable para diferenciar Preview de Live: `siteWindow.viewMode()` es frontend y `siteWindow.env()` describe backend/browser en SSR; ninguna autoriza un WebMethod. `registrarFichaje` sigue bloqueado por `WRITES_ENABLED=false`; `_persistBooking` guarda una proyección `CitasF2`, no un payload fuente nativo bruto. No forzar estos límites.
- **Jobs:** `src/backend/jobs.config` contiene **17 entradas** en el HEAD revisado, incluida `recoverRawSourceOutboxJob`. La cifra de 16 es obsoleta. No habilitar cron por esta actualización documental.
- Wix sigue sin sincronización/publicación Runtime acreditada; consulta directa read-only del sitio Marian Madrid Peluquería y Estética confirma estado Draft, Editor clásico, Velo habilitado, Bookings y Stores V3 instalados. No se ha sincronizado ni publicado el SHA de GitHub. No se ha probado el SHA desplegado.
- SharePoint: las lecturas del 2026-12-14 detectaron ausentes las raíces 05 y 07 y las rutas QA comprobadas; grant app-only efectivo en el sitio canónico, ACL efectiva y token Runtime no acreditados. Corrección del runbook: Get-MgSitePermission requiere identidad app-only con Sites.FullControl.All; una sesión delegated no sirve para ese GET. La creación delegated sí exige usuario SharePoint Admin y miembro del sitio. No ejecutar el preflight sin una app administrativa certificada y aprobada.
- `RawSourceOutbox` existe en Wix CMS (revisión 19), pero la última consulta documentada devolvió cero registros. No hay insert Runtime ni round-trip Graph/SharePoint acreditados.
- Power Automate no está certificado como desplegado/configurado/ejecutándose.
- El anexo recién añadido `docs/architecture/CAPA-EXTERNA-ANEXO-DETALLES-IMPLEMENTACION.md` es un diseño teórico no validado contra el contrato de código. No usarlo como instrucción de implementación mientras no se reconcilien sus dominios en mayúsculas, rutas propuestas, recuento de cron y recomendaciones de limpieza/activación de flags con los esquemas y gates vigentes. La captura RAW sigue bloqueada.

## Decisión

**RELEASE: NO-GO comercial y fiscal.** CI offline verde acredita únicamente los SHA ensayados. No autoriza publicación, escrituras M365/SharePoint, captura RAW, cron, cargos, firma fiscal productiva ni remisiones AEAT.

## Próxima secuencia

1. Revisar y fusionar E2.2 solo con Backend offline quality gates, Gitleaks y Documentation quality SUCCESS en el SHA exacto.
2. Ejecutar el guion humano de [Fase 1 Wix Draft + M365](OPERATOR-RUNBOOK-PHASE1-WIX-M365.md): primero GET-only; después sincronización Draft/Preview y validación de identidad, permisos y read-back.
3. Cerrar la señal backend Preview/Live y el checklist administrativo M365 (MFA, Break Glass, ACL, versionado, Purview, MM_EventKey y PA-01..PA-05).
4. Ejecutar la ventana sintética de 15 minutos y round-trip solo tras autorización independiente; el símbolo real es `openRawSyntheticCaptureWindow` y el gate actual `RAW_SOURCE_CAPTURE_MODE="disabled"` impide abrirla.
5. Completar automatización Playwright dual, devoluciones Runtime, round-trip físico Capa 3, hardware y aceptación fiscal. Mantener RELEASE NO-GO hasta evidencia y aprobación formal.

---
## Ejecución P0 raw-source — 2026-12-13

- **P0-01 PASS documental:** inventario de 45 colecciones Wix, productores y fuentes SSOT; no es prueba Runtime. Ver [informe P0-01](audits/2026-12-13-P0-01-WIX-SSOT-PRODUCER-INVENTORY.md).
- **P0-02 PASS contractual:** eCommerce Orders queda como autoridad del canal eCommerce; pagos, transacciones y refunds se separan de estados de pedido; Wix recomienda Cashier Payment Event para eventos de pago transversales a PSP. Suscripciones y delivery del sitio siguen pendientes. Ver [informe P0-02](audits/2026-12-13-P0-02-ORDER-PAYMENT-AUTHORITY.md).
- **P0-03 pendiente:** conectar la captura en el borde de los productores antes de normalización; no hay consumidores RAW actuales.
- **P0-05 pendiente de cierre E2E:** la última lectura física documentada de RawSourceOutbox es revisión 19, 35 campos y cero registros. El contrato de código vigente conserva el envelope completo en `serialized` cifrado/inmutable y limita `payload` a puntero técnico + checksum; la validación insert/read-back en Wix Runtime y el cierre E2E siguen pendientes. Mantener el writer bloqueado.

## Rectificación documental y estado de accesos comunicado por el propietario — 2026-12-13

> **Esta rectificación prevalece sobre snapshots anteriores de permisos, conexiones, sitios QA y procedimientos SharePoint.** El registro histórico se conserva para auditoría; no debe ejecutarse como instrucción vigente.

### P1-01 — lectura física de separación RAW / derivados (2026-12-13)
- El perfil administrador enumera las ocho raíces 01–08; el perfil operativo enumera 01/02/03/04/06/08 y no ve 05/07 por ACL, aunque ambas existen.
- 08/01_Fuentes_Atomicas_Raw tiene ocho carpetas de dominio; 06/03_Fuentes_Atomicas_Raw/Movimientos_Fuente existe; 07/01_Fuentes_Atomicas_Raw existe; 05/2026-T4 contiene tres subcarpetas de derivados.
- Las carpetas de origen/derivados inspeccionadas estaban vacías. No se movió ni transformó histórico.
- Faltan `_QA_SINTETICO` y los segmentos año/mes bajo 05/06/07/08 que exige el transporte. No crear hasta cerrar ACL.
- ACL leída: 05/07 Owners; RAW 08 Owners + Members lectura; RAW 06 Owners + Visitors lectura + Members escritura. P1-02 debe resolver privilegios e identidad del gestor.
- Auditoría: `docs/audits/2026-12-13-P1-01-SHAREPOINT-PHYSICAL-SEPARATION-READBACK.md`.

### P1-02 — permisos SharePoint (lectura, 2026-12-13)
- 05/07: Owners y buzón del sitio con owner; gestoría no acreditada. El perfil operativo no enumera 05/07.
- RAW 08: Owners owner, Members read. RAW 06: Owners owner, Visitors read, Members write. Permisos demasiado amplios para RAW.
- `admin@` enumera las ocho raíces; `marian@` solo seis. No se ha probado asignación directa ni membresía de grupos. El buzón del sitio no equivale a `marian@`.
- Grant app-only `Sites.Selected` en sitio canónico no verificado. Catálogo de etiquetas de sensibilidad vacío; retención, auditoría y protección contra borrado no verificables con el conector actual.
- Sin correo exacto del gestor no se pueden aplicar ACL nominales. No se modificaron permisos.
- Informe: `docs/audits/2026-12-13-P1-02-SHAREPOINT-PERMISSIONS-AUDIT.md`.

### Destino único y regla documental
- Único sitio del proyecto: `MarianMadridCumplimiento`.
- Única biblioteca: `MarianMadrid_RegistroFiscal`. La biblioteca `Documentos`/ `Documents` no se usa en este proyecto.
- El sitio `marianmadrid-QA-Sintetico-Integraciones` y su biblioteca `Documents` quedan revocados como destino, QA o workaround. Sus carpetas, IDs, permisos y grant no se trasladan ni se presumen válidos para el sitio canónico.
- El QA sintético debe resolverse dentro del sitio y biblioteca canónicos, mediante subárbol/rutas y ACL separadas; no crear otro sitio ni biblioteca.
- No ejecutar scripts o runbooks históricos que apunten a los destinos revocados.

### Accesos y conexiones — separar confirmación del propietario de prueba técnica
- **Confirmación del propietario, chats del proyecto 2026-12-13:** los perfiles SharePoint `admin@marianmadrid.es` y `marian@marianmadrid.onmicrosoft.com` fueron reconectados y sus permisos aumentados. Esta actualización debe evitar que errores 403 anteriores se presenten como bloqueo actual universal.
- **Confirmación previa del propietario:** consentimiento de aplicación, permisos app-only y configuración/grant `Sites.Selected: write` fueron verificados en conversaciones anteriores. La evidencia histórica identifica el grant de un sitio QA distinto; no extender ese grant al sitio canónico.
- **Conexiones autenticadas confirmadas por el propietario:** Power Automate Management, Power Platform Admin V2 y SharePoint aparecen conectados/autenticados. Esto no demuestra que PA-01…PA-05 estén creados, configurados o ejecutándose.
- **Pendiente de evidencia técnica específica:** lectura actual de permisos efectivos de ambas identidades sobre el sitio canónico; confirmación del principal/grant `Sites.Selected` en ese sitio; token app-only desde Wix Runtime; operación autorizada y read-back. Registrar resultados nuevos con identidad, recurso, operación, fecha y respuesta.
- Los 403 de auditorías antiguas se mantienen como observaciones históricas, con su identidad/recurso originales; no usarlos como diagnóstico vigente sin reproducirlos en el destino canónico y con perfiles reconectados.

### Rectificación del destino Graph RAW — 2026-12-13
- Relectura del código actual: `sharePointGraph.js` no contiene constantes `RAW_QA_SITE_ID` ni `RAW_QA_DRIVE_ID`, y no usa `RAW_QA_LIBRARY_NAME="Documents"`. Lee `SECRETS.GRAPH_SITE_ID` y `SECRETS.GRAPH_DRIVE_ID`; `RAW_QA_LIBRARY_NAME` es alias de `TARGET_LIBRARY_NAME="MarianMadrid_RegistroFiscal"`.
- Los valores de esos secretos no se han leído. Por tanto, el destino efectivo de Wix Runtime continúa sin acreditarse; no afirmar que apunta al sitio canónico ni al sitio revocado.
- PR #1333 está mergeada en main (`d30262dcd4af9e9b2e0c832f9374ca304dcf6cba`) y CI pre/post-merge pasó. El código compara fail-closed ambos secretos contra los IDs canónicos verificados por lectura SharePoint. `getSharePointConfigurationStatus()` devuelve solo el booleano `targetMatchesCanonical`, sin revelar valores. Falta desplegar y leer ese estado desde Wix Runtime.
- El transporte antepone `_QA_SINTETICO` a las rutas permitidas y exige que las carpetas existan. La lectura física actual no encuentra ese subárbol en 05/06/07/08; no se crearán carpetas ni se habilitarán writers hasta cerrar ACL y aprovisionamiento seguro.

### Datos ya verificados que evitan repetir trabajo
- Sitio canónico y Drive ID de `MarianMadrid_RegistroFiscal` identificados y contrastados mediante lecturas Graph previas.
- Ocho raíces funcionales aprobadas y árbol histórico inventariado en lectura; no mover ni recrear históricos.
- Wix Preview usa el sandbox de las colecciones para registros de prueba según confirmación del propietario; la pasarela permanece desconectada y no existe actividad real hasta despliegue. Mantener los registros sintéticos marcados.
- La primera lectura de RawSourceOutbox (revisión 1) es histórica y queda supersedida: el último GET devuelve revisión 19, 35 campos, cero items; serialized cifrado/inmutable, payload no cifrado usado solo como puntero técnico; permisos itemRead/itemInsert/itemUpdate/itemRemove = PRIVILEGED. Ver auditoría de consolidación vigente.
- La bandera `EXTERNAL_INTEGRATION_READ_ONLY=true` continúa activa. No realizar escritura E2E hasta cerrar gates y contar con autorización expresa.
- Los flujos Power Automate siguen sin acreditación de despliegue; no confundir conexiones autenticadas con flujos implementados.

### Próxima secuencia M365
1. No repetir consentimiento ni reconexión si no cambia principal, aplicación o tenant.
2. Consultar permisos efectivos actuales de ambos perfiles en `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal`.
3. Verificar el grant app-only específicamente en ese sitio; no reutilizar la evidencia del sitio QA revocado.
4. Confirmar ubicación QA sintética, separación de históricos y ACL dentro de la biblioteca canónica.
5. Validar token Runtime y solo después ejecutar E2E sintético autorizado con read-back SHA-256.
6. Inventariar los flujos Power Automate usando las conexiones administrativas ya autenticadas; no recrearlas ni activar flujos por inferencia.


---

## Consolidación para pausa técnica profesional — 2026-12-13 (estado al cierre)

> Esta sección prevalece sobre cualquier nota histórica anterior que identifique como destino RAW/QA la biblioteca `Documents` o el sitio `marianmadrid-QA-Sintetico-Integraciones`. Esas referencias quedan revocadas para este proyecto; se conservan solo como historial de auditoría.

### Destinos canónicos e invariantes

- **SharePoint canónico único:** sitio `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`; biblioteca `MarianMadrid_RegistroFiscal`; drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- **No usar:** biblioteca general `Documents` ni el sitio `marianmadrid-QA-Sintetico-Integraciones`. No crear ni reutilizar destinos externos al sitio canónico.
- **Ocho raíces aprobadas:** `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019`, `08_Auditoria_y_Trazabilidad`. La raíz `09_Eventos_Operativos_Raw` está prohibida.
- RAW conserva cada dato atómico y documento original sin cálculos, clasificación, normalización semántica ni proyección de la capa de integración. El gestor/contable transforma RAW y genera derivados en zona separada.
- QA debe estar aislado del histórico. En producción real, los históricos no se mueven, modifican ni eliminan. Antes del despliegue real se permiten altas, cambios y borrados solo en pruebas sintéticas controladas y aisladas.
- Un solo escritor RAW: Wix → Graph → SharePoint. Power Automate no será segundo escritor RAW.
- `EXTERNAL_INTEGRATION_READ_ONLY=true` permanece activo. Sin E2E, escrituras externas ni publicación/activación de producción hasta gates y autorización explícita.

### Wix CMS — RawSourceOutbox

- Sitio Wix actual: `Marian Madrid Peluquería y Estética`, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`; estado conocido: Draft, Velo habilitado, región ES, zona horaria Europe/Madrid. No crear un segundo sitio.
- El usuario autorizó provisionar `RawSourceOutbox` en el CMS del sitio actual. La comprobación de existencia encontró que **ya estaba creada**; por tanto, no se creó ni alteró el esquema.
- Verificación GET del esquema: colección `RawSourceOutbox`, displayName `RAW Source Outbox — eventos originales`, revisión `1`; permisos `insert/update/remove/read=ADMIN`.
- Campos de negocio confirmados: `eventId` TEXT requerido; `eventType` TEXT requerido; `sourceModule` TEXT; `sourceCollection` TEXT; `sourceItemId` TEXT; `occurredAt` DATETIME; `traceId` TEXT; `correlationId` TEXT; `idempotencyKey` TEXT requerido; `schemaVersion` TEXT requerido; `payload` OBJECT requerido; `payloadHash` TEXT; `contentChecksum` TEXT; `deliveryStatus` TEXT; `deliveryAttempts` NUMBER; `nextAttemptAt` DATETIME; `deliveredAt` DATETIME; `lastDeliveryError` TEXT; `environment` TEXT; `testRunId` TEXT; `createdAt` DATETIME.
- Conteo de elementos consultado en CMS: **0**. No se insertaron fixtures ni registros durante esta intervención.
- Importante: el esquema real usa `payload` OBJECT (no campos separados `rawEnvelope`/`rawPayload`) y `contentChecksum` adicional. Antes de conectar el writer, reconciliar el mapeo de `rawEnvelope.js`/outbox con este esquema; no renombrar ni ampliar campos sin revisar callers, contratos y alcance de Preview/Live.
- El usuario confirma que las escrituras de registros desde Wix Preview quedan en sandbox; la inspección de la API de colecciones no demuestra por sí sola el aislamiento de datos. El esquema de colección puede compartirse con Live: no modificar esquema sin revisar impacto Live. La pasarela sigue desconectada y no hay actividad real hasta despliegue.

### SharePoint / M365 — estado verificado y límites

- Consentimiento de aplicación, permisos app-only y `Sites.Selected` con grant específico `write` para el sitio QA fueron confirmados por el usuario como verificados previamente. Esto **no** demuestra token adquirido desde Wix Runtime ni escritura/read-back contra el sitio canónico.
- La evidencia ACL antigua del sitio QA externo no es evidencia aplicable al sitio canónico y no debe reutilizarse como autorización.
- Las ocho raíces están documentadas en la biblioteca canónica. La existencia de rutas sintéticas bajo una ubicación QA dentro de esta biblioteca, aislamiento QA, permisos de aplicación sobre el sitio canónico y read-back SHA-256 siguen sin certificación.
- No se hicieron escrituras, cambios de ACL, movimientos ni eliminaciones en SharePoint. No se tocaron históricos.

### Integración RAW — código y gates

- `rawEnvelope.js` preserva `rawPayload` por referencia y el envelope v1 usa `schemaVersion=1.0.0`. `contentChecksum` no es propiedad del envelope; es metadato de outbox/recibo.
- El contrato C3 derivado (`exportContract.js`) es independiente y no sustituye al payload RAW. `recordHash` C3 es SHA-256 hexadecimal de 64 caracteres; `issuerTaxId` no admite null; `correctionReference` sí puede ser null.
- El resolvedor RAW tiene diez destinos terminales en ocho raíces; Laboral mantiene su jerarquía especial. Inventario y Laboral se alojan bajo sus raíces segregadas.
- La colección `RawSourceOutbox` existe, pero no se ha demostrado el productor Runtime conectado ni el transporte Graph al sitio canónico. El wiring del writer a productores Wix Runtime, el mapeo CMS real, la idempotencia end-to-end, el SHA-256 preenvío/read-back y las pruebas sintéticas siguen pendientes.
- El cierre Z dispone de lógica de cálculo pura y WebMethod `generarCierreZ`, pero no emitter RAW conectado. PA-02B es resumen/lectura de Cierre Z, no copia literal del payload RAW ni de los 66 campos físicos CMS.
- No hay evidencia suficiente para declarar E2E Wix → SharePoint completado. Mantener el gate read-only.

### Power Automate

- No se desplegó ni activó PA-01…PA-05. Las definiciones continúan como diseños/documentación.
- No hay acciones invocables de Power Automate Management/Power Platform/Outlook en esta sesión; por tanto, no se pudieron crear, modificar ni verificar flujos o connection references.
- PA-01 (facturas recibidas) y PA-04 (rutas mensuales QA) son candidatos iniciales, pero PA-04 debe apuntar exclusivamente a `MarianMadrid_RegistroFiscal` y nunca a `Documents`.
- PA-02/03/05 permanecen bloqueados por productores, contratos, outbox, evidencia y gates de seguridad. PA no escribe RAW.

### Estado de la ejecución y CI

- No se modificaron registros Wix, colecciones, reservas, pedidos, pagos, TPV, caja, facturas, inventario, jornada, SharePoint, ACL, secretos ni históricos.
- La comprobación de `RawSourceOutbox` fue GET + count; resultado: existe, revisión 1, cero elementos.
- El último estado de PRs y CI previamente consolidado está en las secciones históricas de este archivo y en las auditorías enlazadas. Esta pausa no debe inferir nuevos checks, merges ni Runtime PASS.
- Producción: **NO-GO**. E2E externo: **NO-GO**. Captura RAW Runtime: **NO-GO hasta completar gates**.

### Próxima sesión — orden de reanudación

1. Releer este documento y `docs/audits/2026-12-13-RAW-PAUSE-STATE.md`; tomar `MarianMadrid_RegistroFiscal` como única biblioteca de proyecto.
2. Inspeccionar en código todos los callers de `RawSourceOutbox`, el writer y los adaptadores; comparar el contrato de datos con los campos reales de la colección. Resolver explícitamente `payload` vs envelope/payload, `payloadHash` vs `contentChecksum`, y política de idempotencia sin alterar datos.
3. Inspeccionar el estado Preview/sandbox y comprobar la no contaminación de Live sin insertar datos ni cambiar el esquema.
4. Cerrar el mapa físico de QA sintético bajo el sitio y biblioteca canónicos, las ACL y el grant app-only del sitio canónico; no usar el sitio QA externo.
5. Conectar los productores originales por dominio sin transformar payloads. Capturar fixtures sintéticos representativos en Preview y comprobar preservación, idempotencia, reintentos y SHA-256.
6. Verificar token app-only desde Wix Runtime y solo después, con autorización explícita E2E, ejecutar read-back contra SharePoint canónico.
7. Reanudar Power Automate cuando estén disponibles las acciones administrativas; desplegar primero PA-01/PA-04 solo tras confirmar rutas, conexiones y ausencia de escrituras RAW duplicadas.
8. Registrar cada cambio en auditoría fechada, abrir PR contra `main`, revisar CI y fusionar únicamente con checks requeridos satisfactorios.

**Punto exacto de pausa:** colección Wix existente y vacía; ningún escritor Runtime conectado ni prueba E2E externa acreditada; biblioteca SharePoint canónica identificada, pero QA físico/grant/read-back aún no cerrados; Power Automate no desplegado. No repetir auditorías ya verificadas sin cambios de principal, aplicación, sitio o permisos.


---

## Cierre MVP-16 / avance MVP-17 — 2026-12-13

- **[PR #1271 integrada]** La página de confirmación recupera `bookingId` o `displayToken` desde `location.query()` cuando no hay contexto lightbox. El WebMethod conserva validación de propietario MEMBER o consumo de token de un solo uso. CI post-merge: Backend, Documentation y Gitleaks SUCCESS (runs `49106854299`, `49106854271`, `49106854302`).
- **[PR #1282 integrada]** `bookingCore` rechaza `dateYmd` discrepante con `slotStart` en `Europe/Madrid` antes de persistir; BCORE-PER-07 cubre el cruce de medianoche UTC/Madrid. `QA-ONLINE-BOOKING-01` cubre Cart V2 create/calculate/checkout URL y confirma que el flujo ONLINE no llama manualmente a ConfirmOrDeclineBooking.
- **[Notificaciones]** `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false` sigue activo. La confirmación presencial fuerza `participantNotification.notifyParticipants=false` y `sendSmsReminder=false`; el flujo Wix eCommerce ONLINE no llama ConfirmOrDeclineBooking. La documentación enlaza el contrato oficial Wix.
- **[E2E read-only]** El runner aborta POST nativo de creación Bookings y bloquea `MM_BOOK` en captura antes del handler Velo; el contador `bookingWebModuleSubmitMessagesBlocked` debe ser cero. Los contextos Playwright se cierran y el workflow elimina el storage state privado.
- **[Limpieza pendiente]** Las reservas sintéticas del workflow sandbox-write se retienen en Preview para inspección manual. No se cancelan automáticamente hasta verificar que cancelación y automatizaciones nativas no emiten notificaciones externas.
- **[CI PR #1282]** Backend offline quality gates SUCCESS (run `49108124924`: Layer 1, Layer 2, suite completa, Wix SDK verifiers, ESLint); Documentation quality SUCCESS (`49108124791`); Gitleaks SUCCESS (`49108124841`). `npm audit` y subida de informe fueron omitidos por configuración de PR; no se contabilizan como PASS.
- **[Runtime pendiente]** No se ejecutó Wix Preview/Runtime, no se creó ni canceló ninguna reserva real, no se hizo checkout ni pago, y no se verificó routing email/SMS nativo. MVP-16 queda implementado en código pero el retorno Cart V2 sigue sin aceptación Runtime; MVP-17 queda PARCIAL hasta validar el runner read-only y el flujo sandbox-write de forma controlada.

## Cierre de cobertura de compensación dual F1/F2 — 2026-12-13

- **[PR abierta]** [#1280](https://github.com/nachoortegazgz/marianmadridz/pull/1280) amplía `qa.dual-booking.writer.offline.test.mjs`, ya incluido en `run-layer1.mjs`.
- **[QA-DUAL-BOOKING-02]** Ahora exige que el fallo de Writer F2 tras crear F1 deje ambos locks con `payload.lockStatus=RELEASED` y `expiresAt=epoch`, la transacción con `payload.status=FAILED_RETRYABLE`, F1 `COMPENSATED` y F2 `INTENT` (la llamada fallida queda explícita).
- **[QA-DUAL-BOOKING-04]** Simula que también falla la lectura nativa necesaria para cancelar F1. Exige una fila `COMPENSATION/PENDING` con `payload.lastError`, conserva el error original de F2, deja F1 `COMPENSATION_PENDING` y confirma liberación de locks.
- **[Alcance]** Solo mocks/offline. No modifica la saga productiva ni toca Wix CMS, Bookings, Payments o reservas reales. CI pendiente; no se declara PASS.
- **[Runtime pendiente]** Sigue siendo necesaria una ejecución controlada en Wix QA para validar writer V2, persistencia, compensación y crons reales; la suite offline no la sustituye.

## Endurecimiento adicional de HTML en widgets — 2026-12-13

- `#html2.txt` ya no usa `innerHTML` para los horarios duales (PR #1261).
- Esta rama elimina las dos asignaciones `innerHTML` de `#html1.txt` para complementos vacíos y mensajes de disponibilidad; usa `createElement`, `textContent` y `replaceChildren`.
- El contrato fuente ahora prohíbe asignaciones `.innerHTML =` en el widget calendario y verifica el guard de ownership real (`citaMemberId !== guardMemberId`) en la consulta de confirmación.
- `#htmlTPV.txt` conserva plantillas HTML en varios recibos/modales y listas. No se ha hecho una sustitución global: requiere revisión individual de cada interpolación y helper de escape; no se declara auditado ni libre de riesgo. No cambiarlo sin pruebas visuales/funcionales.

## Auditoría de permisos M365 — 2026-12-13

- Añadida batería de permisos de solo lectura para el sitio QA SharePoint, biblioteca Documents y tres carpetas muestreadas.
- Evidencia: Marian (Primary) tiene write visible en la biblioteca y carpetas muestreadas; Admin Marian (conexión administrativa) devuelve owner. Owners/Members/Visitors se observaron como owner/write/read.
- Tres entradas `existingAccess` con `type=unknown` requieren investigación; no se atribuyen a una identidad sin evidencia.
- El usuario confirma que el consentimiento de la aplicación, los permisos app-only y `Sites.Selected` con concesión específica `write` limitada al sitio QA ya se verificaron en conversaciones previas; se consideran **VERIFICADOS PREVIAMENTE** y no se repite esa auditoría. La evidencia ACL delegada de esta sesión se mantiene separada. Pendiente distinto: comprobar token y escritura/read-back desde Wix Runtime en un QA Wix aislado.
- No se modificaron ACLs, usuarios, grupos, consents, archivos ni históricos. Sigue pendiente el inventario tenant-wide (usuarios, grupos, roles, asignaciones y credenciales) mediante Graph/Entra administrativo, además de la prueba de token y recorrido desde Wix Runtime; esto no reabre la verificación previa del consentimiento ni del grant QA.

## Revalidación de contratos RAW y barrera de escritura — 2026-12-13

- `buildRawSourceEnvelope` conserva `rawPayload` por referencia: tipos, nulls y propiedades ausentes se mantienen; no hay proyección, cálculo, clonación ni normalización del payload.
- `rawSourceWriter.js` comprueba `EXTERNAL_INTEGRATION_READ_ONLY` antes de llamar al core. Con el latch activo no hay procesamiento, reserva CMS ni transporte; tests verifican cero llamadas y que adapters no pueden anular el gate. La advertencia anterior en la matriz de enlace era obsoleta y se corrige.
- El core serializa el envelope, calcula SHA-256 fuera del envelope y reserva evento antes del transporte para mantener outbox atómico. La frontera pública es la única entrada de producción prevista.
- `exportContract.js` es un contrato C3 derivado/minimizado distinto; no se usa como sustituto del RAW ni se mezcla con la captura atómica.
- **Pendiente:** provisionar RawSourceOutbox en Wix QA aprobado, conectar productores por dominio, verificar app-only desde Wix Runtime, read-back y SHA-256. Sin productor ni E2E acreditados. `EXTERNAL_INTEGRATION_READ_ONLY=true`; históricos de producción sin cambios.

## Confirmación de reservas fuera de lightbox — 2026-12-13

- La página `ConfirmacionReserva.q5vps.js` ahora intenta primero el contexto de lightbox y, si no existe, lee `location.query` para obtener `bookingId` o `displayToken`.
- El retorno directo reutiliza `getConfirmedBookingForDisplay`: el backend verifica que el miembro autenticado sea propietario del bookingId o consume un displayToken de un solo uso para la ruta anónima. No se confía en un bookingId anónimo aislado.
- El payload de la UI sigue limitado al contrato público existente; no se exponen pairing, staff, recursos ni metadatos internos.
- Se añade contrato fuente para proteger el fallback de query y la autorización server-side.
- **Pendiente:** comprobar que el checkout real devuelve a esta página con `bookingId/displayToken`, y ejecutar el retorno en Wix Preview con un miembro de QA. No se ejecutó checkout ni se creó reserva en esta intervención.

## Auditorías técnicas consolidadas — 2026-12-13

### Dependencias npm
- El workflow post-merge de `main` ejecutó `npm audit`: 13 avisos Moderate, 0 High, 0 Critical.
- Tres paquetes directos afectados: `@wix/eslint-plugin-cli`, `@wix/essentials`, `eslint`; el resto son transitivos.
- Las rutas de corrección de npm implican cambios major/downgrade en paquetes Wix/ESLint. No se aplicó `npm audit fix` automático. Evidencia: [auditoría npm](audits/2026-12-13-NPM-DEPENDENCY-AUDIT.md).

### Power Automate / RAW
- Portado el contraste de contratos Wix/RAW: envelope `schemaVersion=1.0.0`, checksum en outbox/recibo, nulabilidad real del contrato C3, diez destinos terminales en ocho raíces funcionales y brecha del emitter de Cierre Z.
- PA-01/PA-04 son diseños independientes próximos; PA-02/03/05 siguen bloqueados por outbox/productores/contratos. No se activó ningún flujo ni escritor.
- QA SharePoint conserva su sitio dedicado; diez rutas terminales tienen read-back. App-only Wix Runtime y acceso administrativo Power Automate/Outlook siguen sin demostración. `EXTERNAL_INTEGRATION_READ_ONLY=true`; históricos de producción sin cambios.
- Evidencia: [reconciliación del dossier PA](audits/2026-12-13-POWER-AUTOMATE-DOSSIER-RECONCILIATION.md).

## Guardia de notificaciones de reservas — 2026-12-13

- **Código:** añadido `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false` en `internalConfig.js`. El writer de Bookings V2 solo puede habilitar notificaciones con gate explícito verdadero, fase F1 y fecha de producción alcanzada; F2 sigue sin notificar.
- **Regresión:** `booking.elevated-writer.contract.test.mjs` y `external-effects-policy.test.mjs` exigen el gate en falso y que el writer lo consulte antes de enviar notificaciones/SMS.
- **Alcance:** se cierra parcialmente el gate de código; no prueba el routing de automatizaciones nativas Wix ni sustituye la attestation de QA. No se ejecutó Wix Runtime, no se enviaron notificaciones y no se crearon reservas.
- **Pendiente MVP-17:** interceptación de web-module en E2E readonly, limpieza post-test, escenario ONLINE y rechazo de `dateYmd` discrepante.

## Intervención de código MVP-15/16 — 2026-12-13

- **PR #1259 integrada:** merge commit `105c7fa0e158e906d774f2677cd4dd2600beca15`. Backend offline quality gates, Documentation quality y secret scanning finalizaron SUCCESS en el HEAD de PR `64b66d6a09d5ba99bd031c7578d9c6b3da67b1b2`. La auditoría de dependencias y su informe no se ejecutaron en el workflow PR; no se contabilizan como aprobados.
- **MVP-16 — corrección parcial integrada:** PR #1261 sustituyó el `innerHTML` de horarios duales por nodos DOM/`textContent` y añadió contrato de regresión. PR #1271 incorporó el fallback de retorno por query y autorización server-side; falta verificar el retorno Cart V2 real en Wix Runtime.
- **Pendiente MVP-16:** retorno de checkout sin contexto lightbox mediante query y WebMethod autenticado, más prueba de checkout real. No se afirma que la ruta esté implementada ni validada.
- **MVP-17:** permanece pendiente. No se ha habilitado ni ejecutado notificación, limpieza E2E, ni escrituras de prueba. Debe mantenerse sink/mock y bloqueo de destinatarios reales.
- **PR #1256:** sigue abierta y divergente respecto de `main`; el último compare observado informa 10 commits ahead y 10 behind. Reconciliar los tres archivos de documentación sobre HEAD actual antes de integrar.
- **Seguridad:** no se cambió CMS, reservas, pagos, ledger, permisos, secretos, Wix Runtime, SharePoint ni Power Automate. `EXTERNAL_INTEGRATION_READ_ONLY=true`; históricos de producción sin cambios.

# Estado operativo vigente — Marian Madrid

## Reservas — concurrencia e identidad de pago — 2026-12-13

- **[CAS integrado]** PR [#1258](https://github.com/nachoortegazgz/marianmadridz/pull/1258), commit `761b688d4572fec61c088bf9d9b2d1c075dccce2`: estados de transacción de reserva, writer intent F1/F2 y claims usan CAS versionado con fallback legacy heartbeat.
- **[Rate limit integrado]** PR [#1259](https://github.com/nachoortegazgz/marianmadridz/pull/1259), commit `105c7fa0e158e906d774f2677cd4dd2600beca15`: `confirmPayment` resuelve `sessionMemberId` antes del rate limit y reutiliza el contexto en la comprobación de propiedad. El bucket ya no depende del `orderId` controlado por el cliente.
- **[CI PR #1259]** Backend offline quality gates SUCCESS (run `49105426634`: Layer 1, Layer 2, suite completa, SDK verifiers y ESLint); Documentation quality SUCCESS (run `49105426703`); Gitleaks SUCCESS (run `49105426650`). `npm audit` y su informe se omitieron por configuración del workflow PR.
- **[Locks duales]** `rescheduleDualBookings` mantiene locks de intervalos originales y destino F1/F2, orden canónico, heartbeat y release con owner/token/version. El contrato se protege con `CM-DRJ-04`; no es todavía una prueba de concurrencia Runtime.
- **[Límite de identidad]** `Permissions.SiteMember` se mantiene en la confirmación de pago. No se habilita identidad USER colaborador porque el repositorio no acredita una correlación oficial `USER subjectId → MapaStaff/contactId`.
- **[Runtime pendiente]** No se ha ejecutado Wix Runtime ni se han creado, reprogramado o cobrado reservas reales.

## Concurrencia de reservas — MVP-15 — 2026-12-13

- **[Código integrado]** PR [#1258](https://github.com/nachoortegazgz/marianmadridz/pull/1258) fusionada por squash, commit `761b688d4572fec61c088bf9d9b2d1c075dccce2`. `bookingCore._writeTransaction()`, `updateBookingWriterIntent()` y `claimTransaction()` usan CAS condicionado mediante `bulkPatchItems()`; nuevas transacciones llevan `version: 0`, las transiciones incrementan la versión y los registros históricos sin versión usan heartbeat CAS con fallo cerrado si falta la evidencia.
- **[CI PR #1258]** Backend offline quality gates SUCCESS (run `49105005129`: Layer 1, Layer 2, suite completa, SDK verifiers y ESLint); Documentation quality SUCCESS (run `49105005193`, enlaces modificados); Gitleaks SUCCESS (run `49105005114`). `npm audit`, subida del informe y escaneo global de enlaces se omitieron por configuración del workflow PR.
- **[Pruebas añadidas]** BCORE-TX-10..15: versión/CAS, concurrencia F1/F2, claims rivales, fila legacy, metadatos inválidos y reparación de heartbeat.
- **[Código verificado, test pendiente]** `rescheduleDualBookings` ya bloquea intervalos originales y destino, adquiere claves en orden canónico, mantiene heartbeat y libera con token/versión. Falta test dedicado de concurrencia y validación Runtime.
- **[Pendiente]** `confirmPayment` todavía aplica rate limit por `orderId` antes de resolver `sessionMemberId`/ownership. No se cambia identidad ni permisos en esta intervención.
- **[Runtime]** No se ha ejecutado Wix Runtime, no se han creado reservas nativas y no se ha modificado CMS/Bookings/Payments. La suite offline no acredita comportamiento real de Wix.

## Revalidación M365 y capa externa — 2026-12-13

Auditoría inicial: [M365-CURRENT-SESSION-EXECUTION](audits/2026-12-13-M365-CURRENT-SESSION-EXECUTION.md). Esa lectura de 44 colecciones/seis raíces es histórica y queda supersedida: RawSourceOutbox existe en revisión 19, cero items; ambos perfiles enumeran las ocho raíces SharePoint. El perfil principal puede leer 01/02/03/04/06/08, pero no 05_Paquetes_Gestoria_Trimestral ni 07_Laboral_RD8_2019; el perfil admin lee las ocho. No se ha probado el destino Graph Runtime ni el app-only grant. No hay productor RAW conectado ni E2E. Power Automate sigue sin inspección administrativa. Se mantiene EXTERNAL_INTEGRATION_READ_ONLY=true y release NO-GO.

## Corrección P0 del writer RAW — 2026-12-13

- **[Código integrado en main]** PR [#1252](https://github.com/nachoortegazgz/marianmadridz/pull/1252) fusionada por squash, commit `e42902307628d2727a93c3cf4bb41fcd93ecbbe4`. `writeRawSourceEvent()` aplica `EXTERNAL_INTEGRATION_READ_ONLY` antes de delegar al core. Con el latch activo devuelve `NOT_QUEUED / RAW_WRITER_EXTERNAL_READ_ONLY` sin procesar la reserva, llamar a `reserveEvent()` ni invocar transporte.
- **[Separación]** La lógica de reserva/transporte se aisló en `rawSourceWriterCore.js` para conservar las pruebas del flujo permitido sin debilitar el gate de la frontera pública. El wrapper es la única entrada de producción prevista; no se ha conectado ningún productor de dominio en Runtime.
- **[CI PR verificado]** Backend offline quality gates SUCCESS (run `49103470566`: Layer 1, Layer 2, suite completa, verificadores SDK, ESLint); Documentation quality SUCCESS (run `49103470595`); Gitleaks SUCCESS (run `49103470600`). `npm audit` y subida de informe fueron omitidos por configuración del workflow PR.
- **[Pruebas añadidas]** Casos negativos verifican cero reserva, cero transporte y que opciones/adapters del caller no pueden anular el latch. Los tests previos de idempotencia, reserva, checksum, timeout y recibo ejercitan el core aislado.
- **[Pendiente]** No se ha ejecutado Wix Runtime ni se ha provisionado `RawSourceOutbox`. La colección sigue ausente según la última lectura CMS documentada. No se afirma integración E2E.
- **[Seguridad]** `EXTERNAL_INTEGRATION_READ_ONLY=true` se conserva. No se han cambiado secretos, permisos, CMS, SharePoint ni automatizaciones. Los workflows post-merge para el squash commit no fueron devueltos por la consulta realizada; la evidencia CI citada corresponde a la PR.

## Matriz Wix–SharePoint — 2026-12-13

- **[Integrada]** PR [#1250](https://github.com/nachoortegazgz/marianmadridz/pull/1250) fusionada por squash en `main`, commit `6110f9d49d4f6126fae6d8cbdf2276f537d38105`. Incluye la matriz, el índice y el estado operativo. Backend, Documentation y Gitleaks de la PR finalizaron SUCCESS.
- **[Alcance]** Documentación y evidencia de contratos/topología. No habilita escritores ni acredita Wix Runtime, CMS o E2E.

## Actualización de gobernanza Wix — 2026-12-13

- HEAD de `main` comprobado: `27270d17f3156054e008565c4bdb4499dd88e8bc`. Este SHA acredita GitHub, no sincronización con Velo.
- Wix `GetSiteContext` vuelve a confirmar Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado `Draft`, Editor clásico, Velo habilitado y dominio personalizado. La consulta no devuelve prueba de asignación DNS/host ni de SHA sincronizado.
- El último smoke público anónimo/read-only documentado, run `48867793483` (2026-12-11), devolvió HTTP 404 en `/`; causa exacta no determinada. No se ha publicado el sitio ni modificado DNS.
- Wix Help Center confirma que crear un Test Site requiere que el sitio haya sido publicado al menos una vez. No consta si esa precondición se cumplió históricamente. La ruta `?rc=test-site` no debe darse por operativa sin verificarla.
- Wix `Test Site Considerations` confirma que la versión publicada y Test Site comparten una única base CMS; una escritura desde cualquiera afecta a ambas. Solo corren los Scheduled Jobs de la revisión publicada. Antes de la primera publicación deben aislarse mutaciones y notificaciones de crons/eventos. La documentación oficial consultada no acredita un requisito de plan Elite para `*/15`/`*/30`.
- La política operativa vigente mantiene Wix CLI Preview prohibido y permite únicamente Editor Preview manual read-only. No confundir ambos flujos con Test Site.
- No se ha verificado el SHA sincronizado en GitHub Integration ni la `uiVersion` activa del Editor frente a `wix.config.json` (`15941`). Tampoco se han inspeccionado permisos efectivos de páginas ni DNS.
- Data Permissions API read-back (2026-12-13): `ControlOperativo` y `HistoricoCierresZ` quedan con itemRead/itemInsert/itemUpdate/itemRemove = `PRIVILEGED`. `MovimientosCaja` y `LibroAsientosContablesDetalle` ya estaban `PRIVILEGED`; `LogsAuditoria` no existe como colección en el sitio.
- Índices de `ControlOperativo`: se eliminó `idxcontrolretry` sobre `nextRetryAt` (campo ausente y sin consumidores); read-back confirma `idxcontrolexpires` y `idxcontrolstatus` como los dos únicos índices de usuario ACTIVE. Wix devuelve límite `regular=3`, `unique=1`, `total=4`; queda un índice regular disponible. La colección mantiene 34 campos físicos (inventario comparado campo a campo con el CMS) y revisión 97. Count Data Items devuelve 128; Query Data Items (solo `controlType`/`status`, sin payloads ni IDs) devuelve RATE_LIMIT ACTIVE=7, SLOT_LOCK sin status=21, IDEMPOTENCY sin status=12, DAYS_CACHE sin status=8/INVALIDATED=3, TPV_TEST_RUN OPEN=9/READY=1/COMPLETED=3, WEBHOOK_EVENT COMPLETED=19, WEBHOOK_CLAIM COMPLETED=37, TPV_FUNCTIONAL_TEST COMPLETED=5 y COMPENSATION PENDING_RECOVERY=3.
- `AeatFiscalLedger` ya dispone de hooks `beforeUpdate` y `beforeRemove` en `data.js`; `AeatFiscalLedger` y `AeatFiscalOutbox` tienen itemRead/itemInsert/itemUpdate/itemRemove = `PRIVILEGED`. `RawSourceOutbox` sí está provisionada (último read-back revisión 19); los hooks y el insert/read-back no pueden validarse en Runtime porque el latch read-only permanece activo. La auditoría general se persiste en `ControlOperativo`, no en `LogsAuditoria`.
- T-02: el escritor legacy `cajas.web.js::registerManualTransaction` conserva escrituras fiscales fuera del gate TPV v3 `AEAT_TPV_FISCAL_WRITES_ENABLED`. `registerBookingPayment` se invoca desde `citasManager.confirmPayment` y como fallback de compensación cron. El mismo escritor exige `requireCajero`, que resuelve `auth` a un miembro con `contactId` y rol de caja en `MapaStaff`; Wix documenta que el Scheduled Job se ejecuta con la plataforma como caller y sin miembro actual (`https://dev.wix.com/docs/overview/backend-services/recurring-tasks`). Por tanto, el fallback `FISCAL_LEDGER` de `runPendingCompensationsJob` falla estructuralmente al entrar en `requireCajero`. Lectura sanitizada actual de las 3 compensaciones PENDING_RECOVERY: 1 `WIX_ECOM_PAYMENT_WEBHOOK` con `EVENT_LOG_ORDER` (ruta automática condicionada a validar payload y pedido), 1 `WIX_ECOM_PAYMENT_WEBHOOK` con `MANUAL` (manual), y 1 `WIX_ECOM_REFUND_WEBHOOK` sin processor (manual). Ninguna de las tres está clasificada como `FISCAL_LEDGER`; el fallback defectuoso es latente, no la ruta de estas tres entradas. `citasManager.confirmPayment` también exige propiedad de la reserva y termina en ese guard. No modificar en este PR: alcance fiscal pausado; requiere migración específica.
- T-04: `bookingCore._completeTransaction` ahora rechaza completar una transacción sin claim previo (`TRANSACTION_NOT_INITIALIZED`) y verifica read-back fuerte cuando un duplicate es tratado como idempotencia. Corrección y prueba incluidas en PR #1247; Backend offline quality gates, Documentation quality y Secret scanning terminaron SUCCESS en el head `5c127c0ff43dacda561ba6eb4dde6c1de94d28ea`. No acredita Wix Runtime.
- T-13: Node ESLint se ejecuta en `24.22.1`. Al activar `@wix/cli/no-invalid-backend-import`, `@wix/eslint-plugin-cli@1.0.2` aborta al inicializar la regla con `ERR_INVALID_ARG_TYPE` en `build/index.cjs:129`, antes de evaluar imports. Se revierte la regla a `off`; el contrato de frontera propio continúa como gate.
- T-20: Wix devuelve plan `Premium`. La documentación oficial consultada no establece un requisito de plan Elite para las expresiones `*/15`/`*/30`; sí confirma que los crons solo corren en la revisión publicada y que Test Site comparte la misma base CMS.
- T-16: el código vigente no tiene `logAudit()` ni colección `LogsAuditoria`; usa `logAuditEvent`/`notifyOperationalAlert` y persiste alertas en `ControlOperativo`. Los niveles ERROR/CRITICAL devuelven el resultado estructurado de `notifyOperationalAlert`; no procede renombrar un campo `usuario` inexistente.
- T-18: los campos `claimStatus`, `leaseToken` y `eventScope` no aparecen en el código activo; `payloadFingerprint` aparece en `tpvRepository.js`, no como campo raíz de `ControlOperativo`. El inventario físico de sus 34 campos coincide con `docs/ESQUEMA_CMS.md`.
- T-19: el GCRA ejecuta lectura fuerte por petición; las peticiones bloqueadas retornan antes de `bulkPatchItems`, por lo que no todas generan una escritura. No se añadió caché local.
- T-21: `staff.js::findMarianStaff` utiliza caché en memoria con TTL; no consulta caché CMS en `ControlOperativo`. No procede añadir `consistentRead` a una consulta que no existe.
- T-22: `secretAccess.js` no implementa caché de 60 s; la caché fiscal de 60 s está en `cajas.web.js`. La lectura real de Secrets Manager desde el módulo del sitio sigue pendiente de Runtime.
- PR #1247: CI offline y calidad documental/secret scanning verificados SUCCESS en el head `5c127c0ff43dacda561ba6eb4dde6c1de94d28ea`; los gates no ejecutan Preview/Runtime ni escriben CMS.



**Corte:** 2026-12-13 · **Rama:** `main` (consultar su HEAD directamente en GitHub; esta cabecera documental no acredita sincronización ni despliegue) · **Release:** **NO-GO**.

## Resumen vigente

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Esta referencia es histórica; no representa el HEAD actual ni acredita sincronización con Wix Runtime.

- **Código consolidado:** PR #1236 (fixture determinista `occurredAt`); #1237 (auditoría grant SharePoint QA y escritor único); #1238 (RAW Graph writer fijado al sitio QA, allowlist de rutas y guardas); #1239 (evidencia de aprovisionamiento QA y auditoría CMS); #1240 (corrección del rango histórico de Gitleaks y validación de historial lineal). Todas figuran fusionadas en `main`.
- **CI post-merge del HEAD actual:** Backend offline quality gates SUCCESS [run 49092695714], Gitleaks SUCCESS [run 49092695723] y Documentation quality SUCCESS [run 49092695713]. La PR #1240 también completó backend, Gitleaks y documentación en SUCCESS [runs 49092556138, 49092556105 y 49092556150]. La corrección Gitleaks resuelve el error previo `Invalid revision range`; no se interpreta el escaneo fallido anterior como limpio.
- **SharePoint QA:** sitio dedicado `marianmadrid-QA-Sintetico-Integraciones`, biblioteca `Documents`, Site ID/Drive ID exactos registrados en `docs/operations/SHAREPOINT-RAW-QA-PROVISIONING.md`. Grant app-only `Sites.Selected: write` para `wix-marianmadrid-capa3-sync` confirmado mediante read-back PowerShell.
- **Árbol RAW QA:** `_QA_SINTETICO` y diez rutas terminales `2026/12` creadas mediante la conexión delegada Primary/Admin Marian Madrid. SharePoint devolvió `created` para 37 carpetas; las lecturas independientes confirmaron las diez carpetas terminales y sus ramas. Permisos del root: Owners/Admin owner, Members write, Visitors read; sin enlace anónimo ni de organización. No se cargaron archivos ni datos de negocio.
- **Wix CMS:** inventario read-only del sitio Marian Madrid: 44 colecciones. `RawSourceOutbox` / `RAW Source Outbox` no existe. `RegistroIntegracion` no cumple el contrato de reservas deterministas y recibos append-only; `AeatFiscalOutbox` es fiscal y no se reutiliza. No se creó ni modificó ninguna colección. La cuenta Wix conectada solo lista el sitio Marian Madrid y el sitio CV; no hay un Wix QA independiente identificado.
- **RAW writer:** `sharePointGraph.js` dirige el transporte RAW al Site ID/Drive ID QA y biblioteca `Documents`, sin consumir el perfil de destino C3. Rutas restringidas a los subárboles RAW de auditoría, inventario y laboral. Create-only, read-back y SHA-256 se conservan.
- **Bloqueos de integración:** no existe la colección CMS requerida; no se ha adquirido token app-only desde Wix ni ejecutado el writer, outbox, recuperación, concurrencia o read-back SHA-256 desde Wix Runtime. El grant del sitio no demuestra autenticación ni escritura desde Wix.
- **Arquitectura de escritor único:** decisión aprobada: Wix → Graph es el único escritor directo de datos/artefactos; Power Automate se limita a alertas y conciliación. `FLUJO CIERRE Z DIARIO` y `FLUJO REGISTRO CONTA` permanecen desactivados hasta auditar acciones y demostrar ausencia de escrituras duplicadas. El inventario Power Automate en tenant sigue sin verificación.
- **Seguridad:** `EXTERNAL_INTEGRATION_READ_ONLY=true`; no se habilitó entrega sintética, no se modificaron secretos Wix, no se activaron flujos ni se escribieron datos en el sitio histórico de cumplimiento. C3 trimestral no se redirigió.
- **Reservas / TPV / fiscalidad:** la auditoría y los merges descritos no prueban Wix Runtime ni publicación/sincronización Velo. La línea fiscal Veri*Factu permanece separada y pausada; producción comercial/fiscal no está autorizada.

**Dictamen:** repositorio y contratos offline consolidados; SharePoint QA físico provisionado y leído; CMS outbox Wix ausente; integración app-only Wix→Graph y E2E Runtime pendientes. **NO-GO** para activar escritores, automatización o producción.

**Siguiente decisión bloqueante:** autorizar dónde provisionar `RawSourceOutbox`: en el sitio Marian Madrid actual (Draft) o en un sitio Wix QA independiente que habría que crear primero. No se creará en ninguno hasta fijar el destino.

## Reconciliación de bugs Perplexity — 2026-12-13

Se contrastó la lista externa fechada 2026-12-04 con el HEAD auditado `5e553bd1f1a7f50b98d5a05d96682137d1399a4c`. La matriz vigente, con evidencia por archivo, estados separados entre código y Runtime y cola P0/P1, está en [PERPLEXITY-BUG-RECONCILIATION](audits/2026-12-13-PERPLEXITY-BUG-RECONCILIATION.md). No se modificó lógica ni se ejecutaron pruebas Runtime. El estado de liberación permanece **NO-GO**.

## Preflight de sesión M365 y repositorio — 2026-12-12

Se registró el preflight de esta sesión en [SESSION-PREFLIGHT-M365-REPO](audits/2026-12-12-SESSION-PREFLIGHT-M365-REPO.md). El repositorio `nachoortegazgz/marianmadridz` se clonó en profundidad 1, la rama `main` estaba limpia al inicio y se revisó la documentación activa solicitada.

### Reintento administrativo Entra / Power Platform — 2026-12-12

- **[Confirmado por el propietario; lectura posterior parcial]** El propietario confirmó que se añadió la asignación `Administrador de Power Platform` a `marian@marianmadrid.onmicrosoft.com` y `admin@marianmadrid.es`. Al abrir los roles de marian@, Entra mostró `2` roles asignados, pero la tabla devolvió temporalmente `Error al recuperar los roles de directorio`; queda pendiente una relectura que muestre el nombre del rol.
- **[Verificado online en My Browser; corte anterior]** `admin@marianmadrid.es` mostraba la asignación directa `Administrador global` en Entra; la acción `Agregar asignaciones` permaneció deshabilitada en ese corte. La nueva asignación de `Administrador de Power Platform` queda respaldada por la confirmación del propietario, con read-back nominal pendiente.
- **[Verificado online en My Browser]** Power Platform admin center es accesible y muestra el entorno `marianmadrid (default)` preparado, administrado y con Dataverse. El usuario `marian@marianmadrid.onmicrosoft.com` está habilitado y conserva `Environment Maker` y `Basic User` como roles directos del entorno.
- **[Bloqueo]** La administración de usuario en Dynamics 365 abrió el registro de marian@ en modo solo lectura para la sesión `admin@`; el portal mostró `Read-only: You don't have access to edit this record`.
- **[Pendiente]** `Environment Admin` o el rol de seguridad Dataverse equivalente no tiene todavía evidencia de asignación. No se ha cambiado ninguna licencia, flujo o permiso existente; `Global Administrator` de marian@ se conserva sin modificaciones.

- **Verificado:** GitHub está disponible para lectura/escritura del repositorio, pero esa autenticación no acredita ninguna capacidad M365.
- **No disponible en esta sesión:** administración de Entra ID, licencias, MFA, roles efectivos, Power Platform/Power Automate, DLP, Graph app-only, `Sites.Selected`, ACL efectiva, retención, conexiones o ejecuciones de flujos.
- **Sin efectos externos:** cero escrituras en Wix, SharePoint, Graph, Entra, Power Automate o producción; no se cambiaron secretos, permisos, licencias, entornos ni flujos.
- **Banderas de sandbox:** no están presentes las variables Graph ni `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY`; no se activó entrega sintética ni se relajaron barreras.
- **Clasificación:** documentación actualizada; implementación tenant y E2E siguen **bloqueados/no evidenciados**. Release M365: **NO-GO**.

## Estudio y diseño Power Automate Wix → SharePoint — 2026-12-12

Se estudió documentación oficial de Microsoft Learn y Wix Developers y se versionó [POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN](architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md).

- **Diseño documentado:** solución `MM_RawSource_Integration`, cinco flujos PA-01..PA-05 para ingestión, conciliación, documentos, dead-letter y salud; trigger HTTP autenticado; gateway recomendado si Wix no puede obtener token válido para la audiencia Flow; idempotencia por clave única; creación sin overwrite; read-back SHA-256; scopes TRY/CATCH/FINALLY; Secure Inputs/Outputs; QA/Dev/Prod separados.
- **Patrones oficiales revisados:** HTTP request trigger con autenticación Entra, SharePoint connector, solution-aware flows, connection references, environment variables, scopes/retry, secure inputs/outputs y límites/concurrencia. Wix documenta eventos/webhooks y HTTP functions/endpoints.
- **No configurado:** no se creó solución ni flujo en Power Automate, no se establecieron conexiones, no se desplegó gateway/capturador, no se configuraron columnas/listas, triggers o recurrencias, ni se ejecutó E2E. No hay herramienta administrativa Power Automate disponible en esta sesión; no afirmar configuración real.
- **Bloqueos intactos:** app-only Graph/grant site-specific, ACL efectiva, columnas/retención, entorno QA aislado, licencia/conectores y autenticación de Wix al trigger no están verificados. `EXTERNAL_INTEGRATION_READ_ONLY=true`; no se habilitó entrega sintética.
- **Estado:** diseño preparado; implementación tenant y E2E pendientes. **NO-GO** para automatización productiva.

**Corte documental:** 2026-12-12. **Último SHA con cambios de código integrado:** `c84153c9f926bc6ac3bae7f979c26e90bbae5707` (PR #1188; Backend SUCCESS [run 48922203993](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48922203993), Gitleaks SUCCESS [run 48922205159](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48922205159)). CI de ese SHA: 146 suites / 1.286 PASS / 0 FAIL; Layer 1: 51/654/0; Layer 2: 27/318/0. La auditoría npm se omite en eventos pull_request; no inferir ausencia de advisories. La cabeza documental de `main` puede ser posterior y no implica cambios de código. TPV Preview read-only no alcanzó navegador por falta de `WIX_TPV_STORAGE_STATE_JSON`; Booking Sandbox E2E no se ejecutó. **Release comercial/fiscal y M365:** **NO-GO**.

Esta actualización prevalece sobre todos los bloques históricos posteriores de este documento.

## Consolidación documental M365 / capa externa — 2026-12-12

La evidencia online de esta sesión está en [auditoría M365 read-only](audits/2026-12-12-M365-READONLY-REVALIDATION.md). Esta consolidación no representa una nueva configuración ni una prueba de entrega.

- **PASS limitado:** acceso delegado ADMIN/Primary a SharePoint; sitio y biblioteca fiscal canónica resueltos; Drive ID y ocho carpetas raíz leídos; seis nombres de secretos Graph/ruta presentes por metadatos. Los valores secretos no se leyeron.
- **BLOQUEADO:** MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY no existe; no se ha verificado token client-credentials, identidad app-only ni grant Sites.Selected al sitio. La respuesta ACL con roles vacíos no permite inferir permisos efectivos.
- **NO CONFIGURADO/NO EVIDENCIADO:** flujos Power Automate, columnas y versionado efectivos, retención/Records Management/DLP, ACL por identidad, capturador raw y E2E con read-back/hash.
- **Arquitectura:** el exportador trimestral heredado no es el canal raw-source. No se debe usar para custodiar hechos originales ni activar sus jobs. La autoridad permanece en Wix; SharePoint solo custodia copias y no escribe de vuelta.
- **Barreras:** sin cambios de secretos/ACL, sin carpetas QA, cargas, flujos, cron, outbox, webhooks ni escrituras. No se ejecutó ninguna prueba de entrega.
- **Acción inmediata:** resolver app registration/grant y ACL con administración M365; después cerrar contratos raw por dominio y desarrollar capturador independiente antes de cualquier PoC sintética.
- **Estado de liberación:** READ-ONLY de inspección; **NO-GO** para ingesta automatizada, escrituras o despliegue.


## Revalidación M365 / SharePoint y secretos Wix — 2026-12-12

- **[Verificado online GET-only]** SharePoint ADMIN `admin@marianmadrid.es` y Primary resuelven el mismo sitio `MarianMadridCumplimiento`, dos bibliotecas visibles y la biblioteca canónica `MarianMadrid_RegistroFiscal` con Drive ID contrastado. Se enumeran las ocho carpetas raíz y tres áreas de auditoría.
- **[Verificado online GET-only]** Wix Secrets Manager List Secret Info: HTTP 200, 20 nombres; 5/5 secretos Graph presentes por nombre y `MM_GRAPH_FOLDER_PATH` presente. `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` ausente. No se leyeron valores.
- **[No evidenciado]** La respuesta de permisos de biblioteca contiene el grupo Integrantes con `roles: []`; no permite concluir ACL efectiva. No se confirmó grant `Sites.Selected` app-only `write` para el sitio. El consentimiento de tenant descrito en el informe histórico del 09-12 no prueba ese grant.
- **[No disponible en conectores actuales]** Administración de Entra app registrations/grants, columnas de listas, Purview/retención/DLP y Power Automate. No se crearon ni activaron flujos.
- **[Decisión raw-source vigente]** El exportador `sharePointGraph.js` es un paquete trimestral agregado/normalizado heredado; no cumple el ADR de eventos fuente atómicos y no se reutilizará como capturador raw.
- **[Barreras intactas]** `EXTERNAL_INTEGRATION_READ_ONLY=true`; bandera QA sintética ausente; no se crearon carpetas, no se cargaron archivos, no se modificaron ACL/secretos, no se ejecutaron outbox/webhooks/cron ni envíos.
- Evidencia detallada: [M365-READONLY-REVALIDATION-2026-12-12](audits/2026-12-12-M365-READONLY-REVALIDATION.md).
- **Release M365 / capa externa:** **NO-GO para escrituras y automatización**. La lectura delegada está operativa; app-only, flujos y canal raw-source no están configurados/verificados.

## Intervención 2026-12-12 — provisión CMS AEAT y gates Playwright

- **[Verificado en GitHub]** Base `main` al inicio de esta intervención: `43da1ff40a73b70cd0400630b3c4479d43ab3464`. PR [#1185](https://github.com/nachoortegazgz/marianmadridz/pull/1185) documental fusionada por squash en `541b08d6c19d1dfb006594d726ac30a24edc1602`.
- **[Verificado en Wix]** Se crearon `AeatFiscalLedger` (20 campos) y `AeatFiscalOutbox` (29 campos) en el siteId `188bed94-177c-4bc9-a9f0-35080d874f3e`. Definición de colección: ADMIN para CRUD. Data Permissions: PRIVILEGED para lectura, alta, actualización y borrado en ambas, confirmado por GET posterior.
- **[Verificado en Wix]** Índices: Ledger único `transactionId` y regulares `sequenceNumber`, `ledgerRecordId`; Outbox único `ledgerRecordId` y regulares `transactionId+numSerie`, `deliveryStatus+consultationStatus`. Wix devuelve límites 3 regulares + 1 único por colección. La relectura posterior confirmó los seis índices personalizados en ACTIVE. La secuencia mantiene lock backend; no se pudo crear segundo índice único por cuota.
- **[Sin datos ni efectos fiscales]** No se insertaron items, no se creó `CONFIG_SISTEMA_FISCAL`, no se habilitó `AEAT_TPV_FISCAL_WRITES_ENABLED` (sigue `false`), no se ejecutaron writers, signer, gateway, worker, cron ni remisión AEAT.
- **[En preparación, sin ejecución Runtime]** PR [#1188](https://github.com/nachoortegazgz/marianmadridz/pull/1188) fusionada en `c84153c9f926bc6ac3bae7f979c26e90bbae5707`; Playwright autenticado read-only, bloqueo de POST de creación y limpieza del storage state temporal. CI Backend y Gitleaks SUCCESS; dispatch manual y evidencia Runtime pendientes.
- **[Playwright inspeccionado, no ejecutado]** Workflow read-only exacto: `.github/workflows/wix-booking-preview-readonly-runtime.yml`. El runner descubre rutas hasta 30 páginas y clasifica slots por `.slot-phase2`, sin submit. No hay artefacto ni rutas reales: la integración GitHub disponible no expone `workflow_dispatch`. El workflow autenticado `.github/workflows/wix-booking-preview-runtime.yml` exige escritura sintética y confirmación de guardia de notificaciones; no se despachó ni se creó ninguna reserva.
- **[Pendiente]** Rutas simple/dual reales y artefacto read-only; autenticación Playwright read-only; E2E de reserva con writes solo si se autoriza aparte; confirmar índices ACTIVE; verificar alcance Sandbox/Live y ACL efectiva; sincronización Git SHA↔Velo Draft; certificación global de cron, webhooks, Graph/SharePoint, writers legacy y AEAT.
- **Release:** **NO-GO**. La provisión CMS no equivale a Runtime E2E ni a conformidad fiscal.



## Reintento de conexión Wix y revalidación read-only — 2026-12-12 03:34 CET

- **[Verificado en conector Wix]** Se recuperó el acceso usando la cuenta vinculada `nach`; `Primary` no contiene el sitio. Sitio: `Marian Madrid Peluquería y Estética`, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado **Draft**, Velo habilitado, zona `Europe/Madrid`, moneda EUR. No se publicó ni sincronizó código Velo.
- **[Verificado online GET-only]** Inventario CMS HTTP 200: 42 colecciones (13 nativas y 29 Wix App). No se leyeron registros personales, reservas, fichajes ni movimientos económicos.
- **[Verificado online GET-only]** Permisos de 11 colecciones críticas en el corte inicial: la definición de colección devuelve ADMIN para CRUD; la lectura posterior confirma PRIVILEGED en RawSourceOutbox, ControlOperativo, AeatFiscalLedger, AeatFiscalOutbox, MovimientosCaja, LibroAsientosContablesDetalle, RegistrosHorariosStaff, HistoricoCierresZ, MapaStaff y CitasF2. ServiciosCatalogo permanece CMS_EDITOR. RawSourceOutbox se cambió de CMS_EDITOR a PRIVILEGED y se verificó por read-back; no se cambiaron los permisos de las otras colecciones.
- **[Verificado online GET-only]** `ServiciosCatalogo`: 95 items (94 con `serviceId`, 1 entrada de plan sin servicio). Bookings V2 devuelve 94 servicios APPOINTMENT. Los 94 IDs enlazan y las 94 duraciones nativas `sessionDurations` coinciden con `phase1Duration` del catálogo; 0 discrepancias y 0 duraciones inválidas. No se consultaron reservas ni se crearon slots/reservas.
- **[Verificado online GET-only]** El inventario sigue sin `AeatFiscalLedger`, `AeatFiscalOutbox` ni `CONFIG_SISTEMA_FISCAL`. No crearlas hasta aprobar contratos y diseño AEAT.
- **[Sin efectos laterales]** 0 escrituras Wix/Graph/SharePoint/AEAT; no se ejecutaron cron jobs, automatizaciones, cobros, notificaciones ni publicación.
- **[CI verificado]** En el último SHA con cambios de código `3023583976c2a93291340e03f8066c5a51b65838`: Backend SUCCESS, 146 suites / 1.285 PASS / 0 FAIL, Layer 1 (51/654), Layer 2 (27/318), npm audit gate, validadores SDK y ESLint; Gitleaks SUCCESS. En `main` actual `43da1ff40a73b70cd0400630b3c4479d43ab3464`, el post-merge Backend SUCCESS [run 48920530852](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48920530852) completó sincronización package/lock, sintaxis de runners, instalación, dependencias críticas, npm audit, compatibilidad Node CommonJS VeriFactu, Layer 1, Layer 2, suite completa, verificadores SDK y ESLint; Gitleaks SUCCESS [run 48920530870](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48920530870). No se afirma cifra de tests para ese run porque el resumen consultado no la expone. En PR #1182, backend y Gitleaks SUCCESS. La matriz E2E de reservas quedó documentada y fusionada, pero no se ha ejecutado Runtime.
- **Release:** **NO-GO**. Pendientes: sincronización SHA Velo, Preview/TPV autenticado con sesión QA privada, aislamiento real de notificaciones/cron, matriz de permisos por identidad, Graph/SharePoint y conformidad AEAT.

## Recuperación de revisiones y paquete predespliegue — 2026-12-12

El inventario actualizado de correcciones integradas, incidencias abiertas (#416, #211, #164, #972 y #209 fiscal), deuda del writer legacy y secuencia de pruebas está en [PREDEPLOY-RECOVERED-WORK-2026-12-12](PREDEPLOY-RECOVERED-WORK-2026-12-12.md). En el HEAD `e01a0050...`, Backend quality gates: SUCCESS, 146 suites / 1.284 PASS / 0 FAIL; Gitleaks: SUCCESS. El workflow TPV Preview falló antes de Playwright por falta de sesión privada; el workflow Booking Sandbox se omitió por falta de autorización explícita. No son pruebas Runtime funcionales. GitHub `main` es SSOT del código versionado; un merge no publica ni sincroniza automáticamente código Velo de Wix.

## Consolidación vigente — PR #1158, #1161, #1162 y #1163 integradas

- **[Verificado en GitHub]** PR [#1158](https://github.com/nachoortegazgz/marianmadridz/pull/1158) fusionada en `b302d6f5c13172d0dfe4bab2e0be065e5fa7ec25`; PR [#1161](https://github.com/nachoortegazgz/marianmadridz/pull/1161) fusionada en `45c141d8c0aa77c3d7a4d15c5e74d74c390161d3`. La consolidación documental se integró mediante PR [#1162](https://github.com/nachoortegazgz/marianmadridz/pull/1162), fusionada en `4ddbaa062d9e75e22ba6a0e13480c7fde4d798d5`; el gate fiscal TPV se integró mediante PR [#1163](https://github.com/nachoortegazgz/marianmadridz/pull/1163), fusionada en `66395ee40634b4da46251b6bace17518aace726e`. La consulta posterior devuelve cero PR abiertas.
- **[Verificado en CI para PR #1161]** Backend offline quality gates SUCCESS [run 48902029243](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48902029243); Gitleaks SUCCESS [run 48902029259](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48902029259). Layer 1, Layer 2, suite offline completa, tres verificadores Wix SDK y ESLint SUCCESS. `npm audit` omitido en pull_request.
- **[Verificado en CI para PR #1162]** Backend offline quality gates SUCCESS [run 48902540161](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48902540161); Gitleaks SUCCESS [run 48902540322](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48902540322). Suite completa, capas 1/2, validadores SDK y ESLint SUCCESS. La PR era documental; no se localizó run post-merge.
- **[Verificado en CI sobre el HEAD de PR]** Backend offline quality gates SUCCESS: [run 48900587989](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48900587989). Secret scanning/Gitleaks SUCCESS: [run 48900588112](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48900588112). El HEAD de PR coincide con el árbol incorporado; no se ha localizado run post-merge asociado al merge SHA. `npm audit` fue omitido por configuración del workflow para `pull_request`.
- **[Verificado en CI para PR #1163]** Backend offline quality gates SUCCESS [run 48903443433](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48903443433); Gitleaks SUCCESS [run 48903443533](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48903443533). Layer 1, Layer 2, suite completa, verificadores SDK Wix y ESLint SUCCESS. `npm audit` omitido en pull_request; push final SUCCESS [run 48904127727](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48904127727), incluyendo npm audit, Layer 1/2, suite completa, SDK verifiers y ESLint. Gitleaks push SUCCESS [run 48904127749](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48904127749).
- **[Verificado en código y pruebas]** `AEAT_TPV_FISCAL_WRITES_ENABLED = false` bloquea el writer AEAT TPV v3 antes de leer `MapaStaff`, asignar secuencia o escribir `AeatFiscalLedger`/`AeatFiscalOutbox`. El registro comercial y la caja TPV no se desactivan.
- **[Deuda legacy pendiente]** `cajas.web.registerBookingPayment` sigue siendo el writer de compatibilidad para pagos de reservas/compensaciones; puede persistir `MovimientosCaja`, llamar al signer y generar QR TEST_EXTERNAL. No está cubierto por el gate TPV v3 y no debe desactivarse hasta migrar sus callers y probar recuperaciones.
- **[Verificado en código]** `EXTERNAL_INTEGRATION_READ_ONLY = true` bloquea las dos operaciones Capa 3 de preparación del paquete y entrega Graph/SharePoint antes de cualquier efecto lateral. No es un interruptor global de solo lectura para Wix.
- **[Verificado en pruebas offline]** Cuatro pruebas C3 verifican el latch, el rechazo de ambas operaciones y las guardas de los entrypoints web.
- **[Ejecutado online GET-only]** Wix: 1 sitio, 9 apps nativas, 42 colecciones; esquemas y permisos de 11 colecciones críticas inspeccionados; cero registros personales leídos. SharePoint: dos bibliotecas, estructura fiscal y permisos de grupo consultados. Cero escrituras Wix/Graph/SharePoint/AEAT durante la auditoría.
- **[Pendiente]** Reconciliación de permisos CMS y permisos efectivos de identidad Graph; aislamiento/matriz completa de automatizaciones y webhooks; mapeo exhaustivo Wix→SharePoint; cobertura AEAT oficial; pruebas Wix Preview/Runtime y publicación/dominio.
- **[No comprobado]** Wix sigue reportando estado `Draft`; no se ha acreditado SHA Velo sincronizado ni un E2E autenticado. El smoke público previo devolvió HTTP 404; causa no determinada.
- **[Riesgo operativo]** `jobs.config` declara 15 tareas. Varios cron jobs pueden escribir datos de negocio o mantenimiento. No se desactivaron ni ejecutaron manualmente; no se certifica solo lectura global mientras estén activos.
- **[Limpieza documental/código]** Se corrigieron comentarios de retención en `crons.js` para reflejar que `cleanAuditLogs` y `cleanExpiredBookingControl` consultan y contabilizan evidencia retenida, sin borrarla. No se cambia comportamiento ni política de retención.


## Reinicio y consolidación de PR — 2026-12-12

- **[Verificado en GitHub]** PR [#1165](https://github.com/nachoortegazgz/marianmadridz/pull/1165) fusionada por squash en `f6f9a9eb8425d60676f5a043ba5dac9ce4bf2589`. CI de PR: Backend offline quality gates SUCCESS [run 48906666168](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48906666168); secret scanning SUCCESS [run 48906666170](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48906666170).
- **[Verificado en GitHub]** PR [#1166](https://github.com/nachoortegazgz/marianmadridz/pull/1166) fusionada por squash en `cb6081df79a070ee3b0133dc1ccbd76a9c955112`: ejecutor compartido para `run-all`, Layer 1 y Layer 2; listas de suites y criterios preservados. Backend CI post-merge SUCCESS [run 48907734996](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48907734996): npm audit, Layer 1 (52 suites/658 PASS), Layer 2 (27/317), suite completa (146/1.283), tres verificadores SDK y ESLint SUCCESS. Gitleaks SUCCESS [run 48907735005](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48907735005). CI de PR #1166: backend [run 48907580355](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48907580355), AEAT validator/gateway [run 48907580294](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48907580294), Gitleaks [run 48907580297](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48907580297), todos SUCCESS.
- **[Verificado en GitHub]** PR [#1168](https://github.com/nachoortegazgz/marianmadridz/pull/1168) y [#1169](https://github.com/nachoortegazgz/marianmadridz/pull/1169) archivan informes Gemini/TPV históricos con punteros de compatibilidad; PR [#1171](https://github.com/nachoortegazgz/marianmadridz/pull/1171) archiva el registro temporal de desbloqueo. PR [#1170](https://github.com/nachoortegazgz/marianmadridz/pull/1170) elimina la pertenencia duplicada de `aeatFiscalLedger.test.mjs` y añade contrato anti-solapamiento. PR [#1172](https://github.com/nachoortegazgz/marianmadridz/pull/1172) contrasta Wix Ricos/SEO, corrige el stub `MUY PRONTO.ly4ej.js` y retira `Fullscreen Page.p92dv.js` sin tocar Wix Editor. Post-merge main Backend SUCCESS [run 48909559298](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48909559298): npm audit, Layer 1 (51 suites/653 PASS), Layer 2 (27/318), suite completa (146/1.284), tres verificadores SDK y ESLint SUCCESS; Gitleaks SUCCESS [run 48909559288](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48909559288). PR #1172 Backend [run 48909403673](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48909403673), AEAT validator/gateway [run 48909403733](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48909403733) y Gitleaks [run 48909403732](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48909403732): SUCCESS.
- **[Verificado en GitHub]** PR [#1177](https://github.com/nachoortegazgz/marianmadridz/pull/1177) retira el workflow one-shot de pinning AEAT (definición preservada en archive) y limpia triggers de ramas inexistentes en el validador; PR [#1178](https://github.com/nachoortegazgz/marianmadridz/pull/1178) elimina otro trigger de rama borrada del workflow offline. El commit `1313d832` alinea los paths de push/PR del validador AEAT con el ledger fiscal y su test. Post-merge main: Backend SUCCESS [run 48910982906](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48910982906), Gitleaks SUCCESS [run 48910982970](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48910982970), AEAT validator/gateway SUCCESS [run 48910793411](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48910793411). En HEAD `1313d832`: Backend SUCCESS [run 48911184945](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48911184945), AEAT SUCCESS [run 48911184853](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48911184853), Gitleaks SUCCESS [run 48911184859](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48911184859); Layer 1 (51/653), Layer 2 (27/318), suite completa (146/1.284), npm audit, SDK verifiers y ESLint SUCCESS.
- **[Verificado en GitHub]** El push a `main` dispara backend offline quality gates [run 48906850330](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48906850330) y secret scanning SUCCESS [run 48906850406](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48906850406). Backend offline quality gates SUCCESS [run 48906964825](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48906964825): npm audit, Layer 1, Layer 2, suite offline completa, validadores SDK cart/transactions/TPV y ESLint SUCCESS. Gitleaks SUCCESS [run 48906964789](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48906964789).
- **[Verificado en GitHub]** PR [#1164](https://github.com/nachoortegazgz/marianmadridz/pull/1164) cerrada sin merge por supersesión. La rama divergía 81 commits respecto de `main` y eliminaba contratos de workflow offline; la validación fail-closed de duración Bookings y sus pruebas ya están presentes en `main`.
- **[Verificado en código]** `registrarEventoEconomico` ejecuta la lectura/validación SIF antes del upsert auxiliar de `MapaStaff`; test de orden incluido. El resumen del smoke Runtime usa arrays defensivos ante informes parciales.
- **[Bloqueo de integración]** El conector Wix no permitió iniciar contexto ni listar sitios en esta sesión (`link_id must identify an eligible linked account`). No se han ejecutado cambios ni pruebas Wix online en esta iteración.
- **[No-GO mantenido]** Los cron escritores siguen programados; no se ha demostrado aislamiento de CMS/apps/notificaciones. No se han realizado escrituras Wix, Graph, SharePoint, TPV o AEAT ni publicación.

## Auditoría ampliada de cron y preflight fiscal — 2026-12-12

- **[Verificado por inspección estática]** Los 15 jobs de `jobs.config` no son read-only. `cleanupExpiredDualCache` incluye cancelación de reservas, cambios en `CitasF2` y rutas de registro económico; `runPendingCompensationsJob`, `retryCompletionRequired` y las reconciliaciones pueden cambiar estados/proyecciones; `systemHealthCheck` puede resolver alertas fiscales y `verifyNightlyZClosing` crea alertas operativas cuando falta el cierre.
- **[Verificado por inspección estática]** `cleanExpiredLocks`, `cleanExpiredRateLimits`, `cleanExpiredDisplayTokens` y `cleanExpiredDaysCache` hacen retiradas lógicas de filas caducadas: son escrituras de mantenimiento, aunque no borren físicamente los registros.
- **[Verificado por inspección estática]** Solo `cleanAuditLogs` y `cleanExpiredBookingControl` son scans observacionales de retención sin modificación/borrado.
- **[Corrección integrada y validada]** `eventLog.registrarEventoEconomico` validará `CONFIG_SISTEMA_FISCAL` antes de crear un tercero auxiliar en `MapaStaff`, evitando registros huérfanos si el preflight SIF falla. Test añadido: `eventLog.preflight-order.contract.test.mjs`.
- **[Pendiente]** No se desactivan jobs ni automatizaciones del sitio conectado; antes se debe demostrar el aislamiento del entorno Preview/QA y un mecanismo de pausa específico por entorno con plan de reanudación. La certificación global read-only permanece bloqueada.
- **[Verificado en documentación oficial Wix]** Los jobs programados requieren publicación y no corren en Preview; el sandbox de colecciones Preview es opcional y viene desactivado por defecto; las colecciones de apps Wix siguen usando Live incluso con sandbox. Los Test Sites/branches comparten las mismas colecciones de base de datos con la versión publicada. Un Release Candidate publicado comparte datos Live con la versión principal. La URL `?rc=test-site` no se considera sandbox de datos sin prueba explícita. Evidencia y enlaces: [auditoría cron/Preview](audits/2026-12-12-CRON-EFFECTS-AND-FISCAL-PREFLIGHT.md).
- Informe: [auditoría de efectos cron y preflight fiscal](audits/2026-12-12-CRON-EFFECTS-AND-FISCAL-PREFLIGHT.md).

## Evidencia online Bookings — 2026-12-12


- **[Ejecutado en Wix Runtime]** Site `188bed94-177c-4bc9-a9f0-35080d874f3e`: estado `Draft`, Wix Bookings activo, zona `Europe/Madrid`, moneda EUR.
- **[Ejecutado en Wix Runtime]** `ServiciosCatalogo`: 95 registros, 94 servicios con `serviceId`; Bookings V2: 94 servicios. Los 24 duales tienen F1/F2 nativos resolubles y los 24 `phase2Duration` coinciden con la `phase1Duration` del F2 enlazado.
- **[Ejecutado en Wix Runtime]** Se detectaron 23 duraciones F1 nativas incorrectas: Bookings reservaba el tiempo total del tratamiento en vez de `phase1Duration`. Se consultaron reservas futuras; el único F1 con una reserva futura `CONFIRMED` ya estaba correcto y no se tocó.
- **[Ejecutado en Wix Runtime]** Se corrigieron los otros 23 servicios mediante Services V2 `Update Service`, con revisión optimista y cambio exclusivo de `schedule.availabilityConstraints.sessionDurations`. 23/23 respuestas HTTP 200; no se modificaron precios, personal, ubicación, políticas ni reservas.
- **[Ejecutado en Wix Runtime]** Read-back completo posterior: 94/94 servicios CMS coinciden con las duraciones calculadas por Bookings; 0 discrepancias y 0 servicios sin correspondencia nativa.
- **[Ejecutado en Wix Runtime]** Disponibilidad futura: 23/23 servicios F1 actualizados devolvieron slots cuya duración efectiva coincide con `phase1Duration`. Para Babylights, F1 09:00–09:50, exposición 40 min y F2 10:30–11:30; mismo recurso humano. Se encontraron 82 pares exactos con mismo profesional entre las primeras 100 franjas de F1 y F2.
- **[No comprobado]** No se crearon reservas, no se verificó persistencia E2E ni el comportamiento de notificaciones automáticas. No se publicó ni sincronizó código Velo.
- **[Verificado en código de main]** PR #1157 integrada en `b4c6b495c49b4bcf462686b06608d0c91e8d7220`: validación fail-closed de duración nativa F1/F2 y correspondencia entre `phase2Duration` y la duración del F2 enlazado. Backend offline quality gates y Secret Scanning finalizaron correctamente.
- **Release:** permanece **NO-GO** hasta ejecución de navegador autenticada, persistencia de reservas simples/duales, conciliación y aceptación operativa.

## Consolidación final de auditoría — 2026-12-12

- **[Verificado en GitHub]** PR #1139 integró los workflows de Runtime; PR #1140 integró el contrato TPV; PR #1143 integró aislamiento de runners; PR #1146 y PR #1150 consolidaron documentación y contratos; PR #1157 integró la validación funcional de duraciones duales en `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Este es el baseline funcional vigente.
- **[Verificado en código de main]** El workflow de reservas exige autorización explícita de escrituras Sandbox y confirmación separada de aislamiento de notificaciones/automatizaciones. Ambas confirmaciones están desactivadas por defecto; el runner comprueba `WIX_BOOKING_NOTIFICATIONS_GUARDED=YES`. No desactiva las notificaciones de Wix.
- **[Verificado en código]** Los pagos de reservas online mediante `cajas.web.js::registerBookingPayment()` y TPV v3 escriben en la misma colección física `MovimientosCaja`, pero usan contratos distintos. El writer legacy conserva su transacción fiscal/proyección `CajaActual`; TPV v3 emplea su propia secuencia, hash y lock append-only. No hay dos colecciones físicas ni una caja unificada.
- **[Pendiente de diseño]** La migración del writer de reservas exige definir pagos sin sesión física abierta, idempotencia `bookingId/orderId`, equivalencia fiscal, lock adecuado, recuperación y read-back. No se altera lógica económica ni se migra en este lote.
- **[Verificado en código]** La limpieza del encabezado de `bookingUtils.js` retira un historial de versiones/parches ya obsoleto y una nota residual sobre `resolveNativeAddOnIds`; no cambia imports, exports ni lógica ejecutable.
- **[No comprobado]** No se ha ejecutado Wix Editor Preview/Runtime, no se ha verificado read-back CMS, no se ha publicado/sincronizado Velo y el HTTP 404 del smoke público no tiene causa confirmada. Release comercial permanece **NO-GO**.
- **[Verificado en GitHub]** PR #1150 integrada en `7736e633fdc637fd879d304dcec17ce81521c525`; sincronizó el índice documental y el runbook de smoke, e integró la limpieza de `bookingUtils.js` y la precisión del writer legacy TPV.
- **CI offline** solo acredita el SHA y los checks de GitHub Actions correspondientes; no acredita Runtime ni publicación.

## 0.3 Actualización de PR, limpieza y controles Runtime — 2026-12-11

Esta sección prevalece sobre los estados de PR y workflows descritos en los cortes históricos siguientes.

**Último checkpoint de código:** `575edc8f9846cdebe60f7d19723961b94465fd2a`. El HEAD posterior `d16b2e9` corresponde únicamente a documentación de estado/índice. Release **NO-GO**. No se ha publicado ni sincronizado el checkpoint de código en Wix.

### Integraciones recientes

- **PR #1123 — routing raw mensual:** fusionada en `f80347182eb7b8c82340ed53ae4d6bad90074d32`. Resolvedor puro de rutas por `occurredAt`, zona IANA declarada y allowlist de dominios; valida timestamp/offset y está incluido en Layer 2. No crea carpetas, no escribe Graph/SharePoint, no modifica ACL y no conecta todavía los writers F00/F12. Las rutas, especialmente laboral, siguen propuestas sujetas a ACL e inventario físico.
- **PR #1125 — Preview workflow:** fusionada en `9cd505e95e963332732ce533e734366a3c2929ff`. El workflow TPV Preview queda `workflow_dispatch` solamente, read-only y con storage state privado; ya no declara trigger `push`.
- **PR #1126 — recuperación segura TPV:** fusionada en `924a6784f7667928729b74054ca3b68d69704d02`. Tras fallo E2E el runner solo consulta `CASHIER_STATE`; nunca ejecuta Cierre Z automático. Informa que Ticket Z requiere intervención manual y recuento real. Los modos de escritura exigen además `WIX_TPV_NO_CUSTOMER_NOTIFICATIONS=YES`; es una confirmación humana, no desactiva notificaciones.

### CI verificado

| Commit / control | Resultado | Evidencia |
|---|---|---|
| PR #1123 — Backend offline | SUCCESS | [run 48861781514](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48861781514) |
| PR #1123 — Gitleaks | SUCCESS | [run 48861781532](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48861781532) |
| Main `f803471` — Backend | SUCCESS | [run 48862105482](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48862105482) |
| Main `f803471` — Gitleaks | SUCCESS | [run 48862105556](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48862105556) |
| PR #1125 — Backend offline | SUCCESS | [run 48862515267](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48862515267) |
| PR #1125 — Gitleaks | SUCCESS | [run 48862515022](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48862515022) |
| Main `9cd505e` — Backend | SUCCESS | [run 48862810519](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48862810519) |
| Main `9cd505e` — Gitleaks | SUCCESS | [run 48862810458](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48862810458) |
| PR #1126 — Backend offline | SUCCESS | [run 48863070837](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48863070837) |
| PR #1126 — Gitleaks | SUCCESS | [run 48863069874](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48863069874) |
| Main `924a678` — Backend | SUCCESS | [run 48863347660](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48863347660) |
| Main `924a678` — Gitleaks | SUCCESS | [run 48863347665](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48863347665) |

Layer 1, Layer 2, suite offline completa, verificadores SDK y ESLint constan en SUCCESS para las ejecuciones anteriores. CI offline no acredita Wix Runtime.

### PR obsoletas cerradas y pendientes conservadas

- **Cerradas como sustituidas/obsoletas:** #1104 (sustituida por #1123), #1101 (workflow autenticado contra LIVE descartado; cambios vigentes ya integrados por PR posteriores), #1093 (preflight documental supersedido), #1053 (harness/snapshot antiguo; correcciones seguras extraídas a #1126) y #1124 (versión anterior de #1126, desfasada respecto a main).
- **Abiertas en Draft:** #1052 y #1072, ambas de AEAT/Veri*Factu. Se conservan sin cambios: el alcance fiscal continúa separado y pausado; no se han fusionado.
- No quedan PR abiertas de la línea operativa/runtime revisada en esta intervención.

### Wix Runtime y publicación

- No se ejecutó el workflow manual Preview después de #1125; su existencia y CI contractual no equivalen a ejecución.
- El último smoke público disponible sigue siendo el run [48859478292](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48859478292), con fallo de navegación. No demuestra el código nuevo de GitHub ejecutándose en Wix.
- Wix GetSiteContext había devuelto `Draft`; no se ha acreditado SHA Velo sincronizado. No se modificaron Wix Editor, CMS, SharePoint, secretos, automatizaciones ni pasarela.

### Pendiente y límites

1. Ejecutar el workflow manual Preview read-only cuando esté disponible la sesión QA privada vigente; conservar run e informe sanitizado. No habilitar escrituras.
2. Resolver el estado Draft/HTTP 404 y acreditar qué SHA ejecuta Wix antes de considerar cualquier E2E funcional.
3. Mantener como deuda separada el puerto de pago de reservas hacia TPV v3 y la doble caja legacy/v3.
4. Reabrir expresamente el alcance fiscal antes de revisar/fusionar #1052 o #1072.


## Refactor dual F1/gap/F2 integrado

**PR #1116 — helper y saga**
- Añade `exposureGapMatches` sobre el normalizador existente `normalizeExposureDurationMinutes`.
- Cero minutos sigue siendo válido; valor ausente, vacío, no numérico o negativo no coincide.
- `bookingSaga._validateDualGap` mide el gap una sola vez, normaliza el valor del catálogo y conserva el error tipado y `traceId`.
- Sustituye el test estático del fuente por casos de comportamiento.

**PR #1117 — disponibilidad, staff y reprogramación**
- Disponibilidad dual rechaza la exposición inválida antes de consultar slots y devuelve `ERROR / INVALID_EXPOSURE_DURATION`.
- El catálogo preserva ese código tipado; disponibilidad y recheck de staff no lo degradan a `SERVICE_NOT_FOUND`.
- Staff y reprogramación utilizan el mismo normalizador/comparador.
- Se eliminan tests de fuente duplicados. Se añade regresión de disponibilidad y staff.
- Se conserva `RES-GAP-01`: otro servicio simple puede ocupar el hueco de exposición.

Contratos que permanecen: Bookings V2 es autoridad de reservas; una reserva simple usa un slot; una dual usa F1 + exposición + F2 con el mismo `resourceId`; F2 empieza exactamente en `F1.end + exposureDuration`. La exposición libera al profesional. La venta TPV no crea `bookingId`.

## CI verificado

| Control | Resultado | Evidencia |
|---|---|---|
| PR #1116 — Backend offline | SUCCESS | [run 48854267022](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854267022) |
| PR #1116 — Gitleaks | SUCCESS | [run 48854267137](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854267137) |
| #1116 post-merge — Backend | SUCCESS | [run 48854618182](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854618182) |
| #1116 post-merge — Gitleaks | SUCCESS | [run 48854618262](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854618262) |
| PR #1117 — Backend offline | SUCCESS | [run 48855274558](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855274558) |
| PR #1117 — Gitleaks | SUCCESS | [run 48855274606](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855274606) |
| #1117 post-merge — Backend | SUCCESS | [run 48855574017](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855574017) |
| #1117 post-merge — Gitleaks | SUCCESS | [run 48855574052](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855574052) |

La suite offline completa, capas 1 y 2, verificadores SDK y ESLint terminaron en SUCCESS en la PR #1117. Esto no acredita Wix Runtime.

**PR #1115 — workflows read-only y cierre de auditoría**
- Fusionada en `main`: merge commit `f3296d4e57770b6e2eb891ca94647a9a497d6c8b`; 13 archivos modificados.
- Automatiza smoke público LIVE anónimo/read-only y runner autenticado Preview/Sandbox read-only, mantiene `WIX_TPV_STORAGE_STATE_JSON` fuera del repo, añade guardas de job, redacción de evidencia y estado independiente del widget Bookings.
- Añade regresión contractual: Cierre Z no calcula ni persiste el cierre cuando existen refunds pendientes.
- Integra auditorías QA sanitizadas de reservas, TPV/Caja y revisión del workflow. No incorpora el workflow autenticado contra LIVE de #1101.
- CI post-merge: Backend offline SUCCESS [run 48854908337](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854908337); Gitleaks SUCCESS [run 48854908681](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854908681).

**Endurecimiento del catálogo y DTO — commits `e4245d2` y `333d4f4`**
- Lector común de minutos no negativos y parser estricto de `allowCombine`; las duraciones ausentes no se convierten silenciosamente en cero.
- Servicios simples: `phase1Duration` obligatorio; `totalDuration` se normaliza a F1 y se eliminan campos F2/exposición de la proyección.
- Servicios duales: las cuatro duraciones deben estar presentes y `totalDuration` debe ser exactamente F1 + exposición + F2.
- Mapper DTO y endpoints conservan errores tipados para `INVALID_ALLOW_COMBINE`, `INVALID_SERVICE_DURATION` e `INVALID_LINKED_PHASES`; pruebas ajustadas para `linkedPhases` y fixtures duales coherentes.
- CI de `e4245d2`: Backend SUCCESS [run 48857799060](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48857799060); Gitleaks SUCCESS [run 48857798908](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48857798908). El CI específico de `333d4f4` no se ha consultado en este cierre.

## Wix Runtime y publicación

**Smoke público LIVE read-only:** [run 48855574291](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855574291), SHA `607d8b7`.

- Resultado: `FAIL_SITE_SMOKE`.
- Única ruta recorrida: `/`, HTTP 404; no se detectaron `#SITE_CONTAINER` ni `#PAGES_CONTAINER`.
- `pageCount=1`; `bookingWidgetStatus=NOT_DETECTED`; un fallo de navegación y un error de consola; cero errores de página, fallos de recursos y fallos del widget.
- El informe confirma modo `READ_ONLY` y cero escrituras de negocio.
- Es un crawl anónimo del sitio publicado LIVE, no una prueba del calendario autenticado ni del código nuevo de GitHub. No se ha desplegado el commit.
- Smoke post-merge #1115 [run 48854908641](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854908641) y repetición en el HEAD `e4245d2` [run 48857798842](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48857798842): ambos fallaron en navegación. El último informe registró `FAIL_SITE_SMOKE`, una página, widget `NOT_DETECTED`, un fallo de navegación y un error de consola; cero errores de página/recursos. Ambos fueron read-only, sin escrituras de negocio.

**Preview Sandbox TPV:** `.github/workflows/wix-preview-sandbox-tpv.yml` queda en `workflow_dispatch` solamente; requiere URL Preview explícita y storage state privado, modo `read-only`. No se ejecuta automáticamente al hacer push.
- Post-merge #1115 [run 48854905623](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854905623) y push posterior [run 48857796384](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48857796384): failure con cero jobs.
- No se validó el secreto, no se abrió navegador y no hubo llamada a Wix. Causa del job vacío no determinada.

No se ha publicado Wix ni modificado CMS, SharePoint, pasarela, automatizaciones o secretos. No se han ejecutado reservas, ventas, cobros, reembolsos, apertura de caja ni Cierre Z.

## Pendiente y límites

1. El lector común de duraciones, el parser de `allowCombine`, la suma exacta dual y la duración obligatoria simple ya están integrados en los commits `e4245d2` y `333d4f4`; no reabrir ese lote sin nueva evidencia.
2. Resolver el HTTP 404 del sitio publicado antes de considerar válido el smoke LIVE. No cambiar Wix ni publicar para ocultar el fallo.
3. Ejecutar una prueba específica del calendario en Wix Editor Preview/Sandbox cuando el procedimiento y la sesión QA estén disponibles. CI offline no sustituye esa evidencia.
4. Mantener separado el puerto de pago de reservas hacia TPV v3 y la deuda de las dos cajas.
5. Fiscalidad/Veri*Factu permanece fuera del lote operativo.

**Integradas:** #1115, #1116, #1117, #1120, #1122, #1123, #1125 y #1126. **Cerradas sin merge por obsolescencia/sustitución:** #1101, #1093, #1104, #1053 y #1124. **Abiertas en Draft:** #1052 y #1072 (fiscal/Veri*Factu, fuera de alcance).

## Convención de certeza

- `[Verificado en código]`: archivos inspeccionados en SHA identificado.
- `[Ejecutado en CI/offline]`: run y SHA concretos.
- `[Ejecutado en web pública]`: navegación HTTPS read-only con informe.
- `[Ejecutado en Wix Runtime]`: ejecución real en Wix con request/response y read-back.
- `[No comprobado]`: evidencia insuficiente.

Consultar [QA-TESTING-POLICY](QA-TESTING-POLICY.md) y [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md). Las auditorías históricas son evidencia fechada, no lecturas live actuales.


---

## Actualización AEAT QR tras merge #1129 — 2026-12-11

**Main:** `575edc8f9846cdebe60f7d19723961b94465fd2a`. **Release:** **NO-GO fiscal y comercial**.

- PR #1129 fusionada por squash en main. Port selectivo de la antigua #1072: generador SVG QR para URL AEAT ya construida, TEST_EXTERNAL-only, allowlist de host/rutas de pruebas, corrección M, zona silenciosa de cuatro módulos, tamaño predeterminado 35 mm (rango 30–40 mm), dependencia `qrcode==7.4.2`, tests y workflow de validador/gateway.
- CI PR #1129: Backend offline quality gates SUCCESS [run 48865094126]; total 143 suites / 1.261 PASS / 0 FAIL; Layer 1, Layer 2, verificadores SDK y ESLint SUCCESS. `npm audit` SKIPPED.
- AEAT validator + gateway SUCCESS [run 48865094002]: validador 16 tests OK; gateway 20 tests OK; seis XSD compilados; bundle SHA-256 `56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512`. Gitleaks PR SUCCESS [run 48865094016].
- PR #1072 cerrada como supersedida por #1129; no se fusionó su rama antigua (98 commits detrás de main).
- PR #1052 revisada y cerrada sin merge el 2026-12-11. Comparación contra main al cierre: 246 commits ahead / 122 behind, 76 archivos. Los módulos de XML/snapshot/outbox duplicaban contratos ya integrados; el serializador de eventos y el cliente XAdES no cumplían el gate TEST_EXTERNAL/Runtime. Ningún código de esa rama se importó. Evidencia: `docs/audits/2026-12-11-aeat-pr1052-selective-extraction-and-runtime-gates.md`.
- Límites: el SVG no está integrado en factura/PDF Wix; no hay decodificación óptica, prueba de impresión, ejecución Wix Runtime, llamadas AEAT ni aceptación fiscal. PRODUCTION sigue bloqueado.
- No se han modificado CMS, secretos, Render, SharePoint, pasarela ni publicación Wix. El merge GitHub no sincroniza ni publica código Velo en Wix.
- Tras el merge, el workflow Gitleaks push está en ejecución. El workflow Preview Sandbox asociado al push terminó con cero jobs; no constituye prueba Runtime ni fallo del QR. El CI de PR anterior sí quedó SUCCESS.


## Actualización PR #1052 y Wix Runtime — 2026-12-11

- PR #1052 cerrada sin merge tras revisión selectiva; no se fusionó código divergente ni se introdujo una segunda outbox fiscal. Ver auditoría de extracción selectiva y Runtime.
- Wix GetSiteContext confirma sitio Draft; no hay evidencia del SHA Velo cargado.
- CI del HEAD documental `a8969cfa`: Backend offline y Secret scanning SUCCESS. El run `48865620003` de `wix-preview-sandbox-tpv.yml` aparece como push/failure con cero jobs; no constituye prueba Runtime.
- No se pudo despachar `workflow_dispatch` desde la integración GitHub disponible en esta sesión. Preview E2E queda pendiente de ejecución manual con storage state privado.
- Gate de escrituras Wix sigue BLOCKED por falta de evidencia de aislamiento de automatizaciones/notificaciones y de SHA sincronizado. No se hicieron escrituras, reservas, pagos, cierres ni cambios CMS.
- Release fiscal/comercial permanece **NO-GO**; `TEST_EXTERNAL` es el único entorno fiscal permitido y `PRODUCTION` continúa bloqueado.


- PR #1132 añade guardas verificables al smoke LIVE: destino `published`, modo `read-only`, storage state vacío y rechazo de `WIX_TPV_E2E_ALLOW_WRITES`. El script también rechaza un target distinto de `published`.
- Al fusionarse #1132, su cambio del workflow/script activará el smoke anónimo LIVE por el filtro de paths. Esto no es Preview Sandbox ni acredita el SHA Velo Draft. CI de #1132 aún pendiente en el momento de esta actualización.


## Resultado de Runtime publicado — 2026-12-11

- PR #1132 fusionada en `d393df8b68f9faff8893121050e1141c8cc09e2e`; backend offline y secret scan SUCCESS.
- El smoke LIVE anónimo/read-only sí se ejecutó: [run 48867793483](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48867793483). Playwright/Edge y barrera de solo lectura SUCCESS; `https://www.marianmadrid.es/` respondió **HTTP 404**. Una página, cero contenedores Wix, cero errores JS, un fallo de navegación, un error de consola, cero recursos same-origin fallidos y cero widgets Bookings detectados.
- El runner no invocó acciones de negocio ni escrituras. No se pudo evaluar reservas/TPV porque no cargó una página Wix válida.
- Wix GetSiteContext mantiene estado Draft. No se publica ni se cambia DNS desde esta ejecución; la causa concreta del 404 queda **no comprobada**.
- Artefacto anonimizado: [run 48867793483 / artifact 16567060256](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48867793483/artifacts/16567060256).
- Preview Sandbox E2E autenticado sigue pendiente de ejecución manual `workflow_dispatch`; la integración GitHub disponible no expone esa acción.
- Próximo bloqueo: verificar en Wix Dashboard publicación y conexión de dominio antes de repetir smoke LIVE. No convertir HTTP 404 en PASS.

- La API oficial List Connected Domains requiere una API key de nivel cuenta; la conexión Wix disponible no expone esa credencial. No se consultó ni se modificó DNS/dominio. La causa del 404 sigue sin determinarse.


---

## Auditoría profunda y estado real de Runtime — 2026-12-11 (actualización)

**Main auditado:** `3ea2341ac57657e17bd404ed6438be2ff0df0635`. **Release: NO-GO.**

- Comparación con baseline histórico `c30fd8503f7c00d5344b58ca0f8c449653859b74`: 741 commits ahead, 0 behind. GitHub devuelve hasta 300 archivos en la comparación.
- PR abiertas: 0. #1132 y #1134 integradas; #1052 cerrada sin merge.
- CI del HEAD: Backend SUCCESS (143 suites, 1.261 PASS, 0 FAIL; Layer 1: 52/655/0; Layer 2: 27/308/0), verificadores SDK y ESLint SUCCESS. Gitleaks SUCCESS. Evidencia: runs [48868605290](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48868605290) y [48868605269](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48868605269).
- Wix GetSiteContext confirma sitio Draft. El smoke LIVE [48867793483](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48867793483) falla con HTTP 404; cero escrituras. La causa específica del 404 no está comprobada.
- Preview Sandbox E2E no se ejecutó: run [48868602498](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48868602498) con evento push y cero jobs. La integración GitHub disponible no permite dispatch manual.
- Inspección dirigida de saga Bookings, TPV, identidad, Caja, WebMethods, widget y bridge. No se eliminó código operativo: no se demostró código muerto con el muestreo y borrar stubs/roles legacy sin búsqueda de consumidores sería inseguro.
- Deuda Runtime: SHA Velo sincronizado no acreditado; publicación/dominio sin verificar; Bookings dual, Caja/TPV, cobros y Cierre Z sin prueba Wix Runtime. Puerto de pagos de reservas a TPV v3 y coexistencia caja legacy/v3 siguen pendientes.
- Fiscal: `TEST_EXTERNAL` exclusivamente; `PRODUCTION` bloqueado. Sin escrituras CMS, publicación, DNS, secretos ni efectos externos.

Auditoría completa: [docs/audits/2026-12-11-deep-state-and-runtime-gates.md](audits/2026-12-11-deep-state-and-runtime-gates.md).


---

## Incidencia Bookings Writer V2 — internalBusinessNote (2026-12-11)

- Runtime reportó `UNAUTHORIZED_OPERATION` por `BOOKINGS.BOOKING_EDIT_INTERNAL_BUSINESS_NOTE` en `CreateBookings`.
- Causa localizada en `bookingSaga.js`: se enviaba `appointmentNote` como `internalBusinessNote` tanto en F1 como F2.
- Corrección en rama `fix/bookings-remove-unauthorized-internal-note-20261211`: retirar ese campo del Writer nativo y conservar la nota en `CitasF2.meta.appointmentNote`.
- Tests añadidos para simple y dual: ausencia de la propiedad nativa y persistencia de nota en CMS propio.
- No se amplían permisos ni scopes. La nota deja de aparecer como nota interna en el panel nativo Bookings; sigue disponible en CitasF2.
- Auditoría: [booking internalBusinessNote permission](audits/2026-12-11-booking-internal-business-note-permission.md).
- Pendiente: CI PR y Wix Preview Runtime read-only. No se ha ejecutado reserva real ni escritura CMS en Wix.


## Cierre adicional de limpieza de código y documentación — 2026-12-12 03:46 CET

- **[Verificado en GitHub]** PR #1183 fusionada; HEAD actual `main`: `43da1ff40a73b70cd0400630b3c4479d43ab3464`. No quedan PR abiertas.
- **[CI post-merge verificado]** Backend Offline Quality Gates SUCCESS [run 48920530852]; completó package/lock, sintaxis de runners, npm ci, dependencias críticas, npm audit, compatibilidad Node CommonJS VeriFactu, Layer 1, Layer 2, suite completa, verificadores Wix SDK y ESLint. Secret scanning SUCCESS [run 48920530870].
- **[Auditoría estática del árbol Git]** 734 entradas; no se encontraron grupos de blobs idénticos en módulos backend, scripts ni tests. Los únicos grupos exactos restantes están en `src/pages/`: 13, 5 y 7 stubs generados (25 archivos). Se conservan: son superficies de páginas Wix y no se ha probado que estén retiradas en Editor/SEO/Apps. El grupo de tres stubs anterior dejó de ser idéntico tras las correcciones de comentarios de páginas nativas Bookings.
- **[Clasificación de componentes HTML]** `#htmlWidgetCustomService.txt` no es un archivo muerto: lo consume `src/pages/Pagina de servicio 2.xnfr4.js` y lo leen `htmlComponents.source-contract.test.mjs` y `booking.flow.retry.contract.test.mjs`. Se mantiene como fuente activa del iframe; no se limpia por su extensión ni por estar en la raíz.
- **[Dependencias]** Las dependencias directas Wix inspeccionadas tienen usos en backend/páginas; no se elimina ninguna dependencia por ausencia de resultados de búsqueda parcial. `react` no tiene import directo localizado, pero queda pendiente comprobar el contrato de Wix CLI/peer tooling antes de retirarlo.
- **[Ramas]** No se borran ramas manualmente: el inventario histórico incluye referencias sin PR fusionada equivalente o sin igualdad de HEAD; borrar sin comparación de ancestros podría descartar commits únicos. Los triggers de ramas inexistentes sí se han retirado de los workflows activos.
- **[Límite de cierre]** No se ha certificado ausencia global de deuda técnica ni se eliminan stubs Wix app-managed por inferencia. Las pruebas offline no sustituyen Preview/Runtime. Release comercial/fiscal sigue **NO-GO**.


## Reconciliación final del cierre de limpieza — 2026-12-12

- **[Verificado en GitHub]** PR #1184 fusionada en `3490fd2bf42e0bf319dbca5d46ddd68077eb1531`; CI post-merge Backend SUCCESS [run 48921472869] y Secret scanning SUCCESS [run 48921472834].
- **[Verificado en GitHub]** PR #1185 y #1187 posteriores actualizaron el mismo documento de estado con evidencia AEAT; se reconciliaron los cambios sobre la base vigente. HEAD actual de `main`: `01a0e7103a0148a963eb32d5f7ac57d90de8fdd2`.
- **[CI post-merge]** En el HEAD actual, Backend SUCCESS [run 48921657677] completó npm audit, Layer 1, Layer 2, suite completa, verificadores Wix SDK y ESLint; Gitleaks SUCCESS [run 48921657575].
- **[PR obsoleta]** PR #1186 se cerró sin merge porque PR #1185 actualizó el mismo archivo y creó conflicto. Su contenido se reconciliará en este checkpoint; no se forzó la fusión.


## Confirmación de conexiones Power Automate — 2026-12-13

**Fuente de evidencia:** confirmación expresa del propietario en el chat del proyecto compartido, indicando que la interfaz de Power Automate muestra como conectadas y autenticadas estas conexiones:
- **Power Automate Management** — cuenta mostrada: `marian@marianmadrid.es`.
- **Power Platform para administradores V2** — conexión administrativa independiente.
- **SharePoint** — conectado.

Esta evidencia corrige el diagnóstico anterior que confundía la ausencia de acciones invocables desde ChatGPT con la inexistencia de conexiones en Power Automate. **Las conexiones existen y están autenticadas en el entorno Microsoft según la confirmación del propietario.**

**Límite de verificación desde esta ejecución:** el catálogo de herramientas de esta conversación no expone acciones invocables de Power Automate Management ni Power Platform Admin V2. Por ello no se ha podido ejecutar `List Flows as Admin (V2)`, `Get Flow as Admin`, ni leer propietarios, connection references, permisos de ejecución, historial o definiciones. No se afirma que no existan flujos ni conexiones en el tenant.

**Estado correcto:**
- Conexiones de Power Automate autenticadas en la interfaz Microsoft: **confirmado por el propietario**.
- Invocación administrativa de esas conexiones desde ChatGPT: **no disponible/no demostrada en esta conversación**.
- Inventario y revisión de flujos: **pendiente de ejecución administrativa**.
- Solución `MM_RawSource_Integration` y flujos PA-01..PA-05: su existencia/configuración/estado de ejecución no queda acreditada por la mera conexión de los conectores; verificar mediante inventario.
- No se ha modificado ni activado ningún flujo, conexión, permiso, secreto o entorno.

**Secuencia de auditoría cuando las acciones administrativas sean invocables:** (1) identificar el entorno y su ID; (2) ejecutar `List Flows as Admin (V2)`; (3) ejecutar `Get Flow as Admin` para cada flujo; (4) revisar propietarios, connection references, conexiones, permisos de ejecución, triggers, acciones, dependencias, estado y errores; (5) preparar cambios en borrador. Mantener Dev/QA separado de Prod y no activar ni modificar producción. La captura de conexiones no sustituye la lectura de inventario.

**Seguridad:** mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`; no habilitar escritores, triggers públicos, recurrencias ni entregas reales. Producción continúa **NO-GO**.


## Integración raw-source y revalidación de conectores — 2026-12-13

- **Código integrado:** PR #1194 (`fix(raw-source): complete invoice routing and ISO timestamps`) fusionado en `main`, commit `aae339dee53a117095663fffd9472bbff98e1b3b`. El resolvedor incorpora el dominio `invoices` y acepta timestamps ISO con segundos fraccionarios de hasta nueve dígitos. La ruta de facturas es lógica/propuesta; no se ha creado físicamente en SharePoint.
- **CI del PR #1194:** Backend SUCCESS, Gitleaks SUCCESS; 146 suites / 1.287 PASS / 0 FAIL; Layer 1: 51 suites / 654 PASS; Layer 2: 27 suites / 319 PASS. Son pruebas offline; no acreditan Wix Runtime, escritura SharePoint ni E2E.
- **Documentación integrada:** PR #1192 restaura el marcador de baseline sin cambiar NO-GO; PR #1193 corrige el estado de las conexiones administrativas. La auditoría SharePoint actualizada se integró mediante PR #1196 (commit `90b19c9faf17167d15f0e2d52423f966fbc5a30a`).
- **PR antiguo #1189:** cerrado como supersedido por #1194 después de reaplicar sus cambios sobre la cabeza actual de `main` y pasar CI. El PR #1191 y su duplicado #1195 quedan supersedidos por la auditoría corregida que se tramita en #1196.
- **Wix — contexto de sitio consultado:** `Marian Madrid Peluquería y Estética`, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`; estado reportado `Draft`, Velo habilitado; apps instaladas incluyen Bookings, Forms & Payments, Invoices V1 y Stores Catalog V3. Este contexto no acredita que el código raw esté desplegado ni que webhooks/productores estén activos.
- **Power Automate:** conexiones Power Automate Management, Power Platform para administradores V2 y SharePoint confirmadas como conectadas/autenticadas por el propietario. La invocación administrativa desde ChatGPT sigue no disponible en esta conversación; el inventario de flujos y sus definiciones continúa pendiente.
- **Estado de seguridad:** sin escrituras SharePoint, sin cambios ACL, sin cambios de secretos, sin activación de flujos ni entregas. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`; Dev/QA y producción separados; producción **NO-GO**.


## Alineación física SharePoint y canal raw — 2026-12-13

- **[Verificado GET-only]** Se inspeccionaron las rutas principales de la biblioteca fiscal y carpetas terminales de facturación, cierres, libros AEAT, inventario y auditoría. La evidencia distingue carpetas existentes de archivos realmente enumerados.
- **[Hallazgo]** Las rutas lógicas del resolvedor raw (09_Eventos_Operativos_Raw, 07_Laboral_RD8_2019 y 06_Inventario_y_Stock/Movimientos_Fuente) no están presentes en la estructura física observada. No crear carpetas ni habilitar writers hasta aprobar mapa, ACL laboral y separación raw/derivados.
- **[Hallazgo]** Los permisos del root muestran grupos Propietarios=owner, Integrantes=write y Visitantes=read; no devuelven membresía individual. Una subcarpeta devolvió existingAccess desconocido. La ACL efectiva de gestoría, cuentas nominadas y app sigue sin verificar.
- **[Código]** rawSharePointRouting.js solo resuelve rutas; integrationOutbox.js es outbox C3, y sharePointGraph.js sigue siendo exportador trimestral agregado. No hay writer raw independiente acreditado.
- **[Wix]** GetSiteContext confirma el sitio Draft, Velo habilitado y las apps Bookings, Forms & Payments, Payments, Invoices V1 y Stores Catalog V3; no acredita sincronización de código ni Runtime.
- **[Power Automate]** Se conserva la confirmación del propietario sobre conexiones autenticadas; no hay acciones administrativas PA invocables en esta sesión ni plugin PA disponible en la búsqueda realizada. Inventario de flujos pendiente; no se afirma que el entorno esté vacío.
- **[Seguridad]** Sin escrituras M365/Wix, cambios ACL/secretos, creación de carpetas, activación de flujos ni pruebas E2E. Mantener EXTERNAL_INTEGRATION_READ_ONLY=true; producción **NO-GO**.
- **Evidencia detallada:** [auditoría de alineación física SharePoint y raw](audits/2026-12-13-M365-RAW-PHYSICAL-ALIGNMENT.md).


## Corrección de desalineación del plan raw y rutas físicas — 2026-12-13

Se reconcilia el diseño de rutas mensuales con el ADR y el plan de acción aprobado:

- El resolvedor `rawSharePointRouting.js` calcula rutas candidatas; no acredita carpetas, ACL ni permiso para escribir.
- La auditoría live encontró seis carpetas raíz en `MarianMadrid_RegistroFiscal`; no encontró `09_Eventos_Operativos_Raw`, `07_Laboral_RD8_2019` ni `06_Inventario_y_Stock/Movimientos_Fuente` en las ubicaciones inspeccionadas.
- Se elimina la instrucción ambigua de crear automáticamente carpetas con la llegada del primer evento. La provisión física queda bloqueada hasta inventario recursivo, mapa raw/derivados aprobado, revisión de colisiones y ACL efectiva, con segregación laboral y QA.
- No se reutiliza el exportador trimestral C3 ni se reubica/mueve histórico. No se crea ni modifica nada en SharePoint.
- Los permisos visibles son de grupos y no verifican membresía individual ni permisos efectivos del principal de aplicación.

**Estado:** corrección documental y comentario de seguridad del resolvedor; no se modifica la lógica funcional del router. Fase 3 P1 abierta; Fase 4 P1 bloqueada por su gate. Sin writers, flujos, cambios ACL o secretos. `EXTERNAL_INTEGRATION_READ_ONLY=true`; producción **NO-GO**.


## Inventario recursivo SharePoint y merge de alineación raw — 2026-12-13

- **[Verificado GET-only]** Se completó la enumeración recursiva de todos los elementos expuestos por la raíz de `MarianMadrid_RegistroFiscal`: seis carpetas raíz, dieciocho carpetas descendientes y un archivo Markdown de ADR. Doce carpetas descendientes estaban vacías; las carpetas de facturación, cierres, libros AEAT, inventario y auditoría se enumeraron hasta el último nivel.
- **[Hallazgo confirmado]** No existen en el árbol enumerado `09_Eventos_Operativos_Raw`, `07_Laboral_RD8_2019`, `06_Inventario_y_Stock/Movimientos_Fuente` ni `_QA_SINTETICO`. No se crearon carpetas ni se modificó ningún elemento.
- **[Limitación]** La enumeración prueba estructura y metadatos, no contenido interno de los documentos ni ACL efectiva por persona/app. Siguen pendientes permisos de gestoría, `admin@marianmadrid.es`, `marian@marianmadrid.onmicrosoft.com`, principal de aplicación, retención y auditoría.
- **[GitHub]** PR #1208 fusionada en `main`, merge commit `7f6a3c49da2c304a5a98fcf1e5374631fc59aefd`; Gitleaks y Backend offline quality gates SUCCESS. La rama de PR #1208 ya no está pendiente.
- **[Siguiente gate]** Acordar con gestoría el mapa físico de originales/raw y derivados, validar segregación laboral y revisar ACL nominal. No implementar ni habilitar writer raw/outbox hasta cerrar ese gate.
- **[Seguridad]** Sin escrituras SharePoint/Wix/Graph/Power Automate, cambios ACL/secretos, creación de carpetas ni activación de flujos. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`; producción **NO-GO**.
- **Evidencia detallada:** [auditoría física y árbol recursivo](audits/2026-12-13-M365-RAW-PHYSICAL-ALIGNMENT.md).


## Observaciones ACL SharePoint — 2026-12-13

- **[GET-only]** Se consultaron permisos en las seis carpetas raíz. En cinco carpetas (facturación emitida/recibida, cierres Z, libros AEAT e inventario) Graph devolvió grupos Propietarios (`owner`), Integrantes (`write`) y Visitantes (`read`). En las seis respuestas apareció una entrada `existingAccess` con rol `read` sin principal identificable; para Auditoría y Trazabilidad la respuesta no expuso las tres entradas de grupos.
- **[Identidad]** `get_profile` confirmó que el conector SharePoint actúa como `marian@marianmadrid.onmicrosoft.com`. Esto no demuestra permisos de la app de producción ni de otros usuarios.
- **[Pendiente bloqueante]** No se ha verificado la pertenencia individual de la gestoría ni de `admin@marianmadrid.es`, tampoco los permisos app-only. No se deben inferir a partir de nombres de grupos. Resolver en centro de administración/API administrativa autorizada.
- **[Sin cambios]** No se modificaron ACL, grupos ni enlaces compartidos.
- **Evidencia detallada:** [auditoría física y observaciones ACL](audits/2026-12-13-M365-RAW-PHYSICAL-ALIGNMENT.md).


## Inventario de handlers y brechas de captura raw — 2026-12-13

- **[Código estático]** `events.js` en main contiene ocho exports Wix: cuatro Bookings (created/confirmed/rescheduled/canceled) y cuatro eCommerce (order created/payment status updated/order updated/order canceled). No se ha acreditado registro ni ejecución de esos webhooks en Runtime, ni se ha localizado archivado raw por evento a SharePoint.
- **[TPV/caja]** Identificados cinco WebMethods TPV y los writers `registerManualTransaction` / `registerBookingPayment`. Son flujos operativos actuales, no un raw outbox; existen contratos legacy y TPV v3 sobre `MovimientosCaja`.
- **[Laboral]** `registrarFichaje` existe, pero `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `ADJUSTMENTS_ENABLED=false`. No se activó.
- **[Brechas P0, alcance corregido]** No acreditado productor de Wix Invoices ni recepción de facturas proveedor en el código revisado; `events.js` no contiene handler de inventario, pero Catalog V3 sí documenta webhooks REST nativos (suscripción/endpoint/entrega aún no verificados); faltan contratos/fixtures raw de pagos, refunds y documentos originales.
- **[Decisión]** No fabricar schemas ni fixtures definitivos sin payloads reales. Primero inspeccionar configuración de eventos/automations y obtener payloads sintéticos representativos por fuente. Raw writer/outbox debe ser independiente de C3.
- **[Evidencia]** `docs/audits/RAW-SOURCE-P0-INVENTORY-2026-12-11.md` y [auditoría detallada de productores y eventos raw](audits/2026-12-13-WIX-PRODUCER-SOURCE-EVENT-AUDIT.md).

## Limpieza de interfaz de reserva dual — 2026-12-13

- **[Código]** Los botones de `#html1` muestran solo la hora de inicio F1; se retiran el markup secundario F2 y el CSS sin uso.
- **[Contrato preservado]** La selección sigue conservando `slotF1`, `slotF2` y `pairToken`; el payload mantiene ambas fases. `slotGapMinutes()` permanece porque se usa en el resumen de la reserva.
- **[Tests]** Se actualizan los contratos HTML/handshake para afirmar la etiqueta F1-only y la conservación del payload dual.
- **[Evidencia]** [Auditoría de limpieza de interfaz dual](audits/2026-12-13-DUAL-BOOKING-UI-CLEANUP.md).
- **[Validación]** CI offline y secret scanning superados en PR #1215; merge squash en `main` (`b03f57e835ecbc2e2d23097714d17edfa370020c`). `npm audit` y report upload se omitieron por configuración.
- **[Límite]** No se ha sincronizado/publicado el HTML en Wix ni ejecutado Runtime, reservas o pagos.

## Consolidación verificada de PRs — 2026-12-13

- **PR #1213 — auditoría M365/SharePoint y productores Wix:** integrada en `main` mediante squash, commit `d227b72a271179a236bb45a0d1bde9bece4f5eff`. Gitleaks y backend offline quality gates: **SUCCESS**. Solo documentación y evidencia GET-only; no se modificaron ACL, secretos, flujos, carpetas ni datos.
- **PR #1215 — limpieza de interfaz dual:** integrada en `main` mediante squash, commit `b03f57e835ecbc2e2d23097714d17edfa370020c`. Suite offline, Layer 1/2, verificadores SDK Cart V2/eCommerce transactions/TPV, ESLint y secret scanning: **SUCCESS**. `npm audit` y subida de informe fueron omitidos por configuración.
- **PR #1199:** cerrada sin merge por quedar sustituida por la corrección actualizada de PR #1215.
- **Límite operativo:** estos merges no prueban Wix Runtime, checkout dual, liquidación de pago, estados nativos F2 ni sincronización/publicación del HTML al sitio. Se mantienen los gates P0 y `EXTERNAL_INTEGRATION_READ_ONLY=true`.

## Wix Automations — inventario GET-only — 2026-12-13

- **[Verificado]** 161 automatizaciones (2 páginas completas): 10 ACTIVE y 151 INACTIVE; 120 PREINSTALLED, 34 APPLICATION, 6 USER y 1 RECIPE. Las 10 activas son PREINSTALLED; no se encontró writer de integración a SharePoint activo.
- **[Verificado]** Las seis automatizaciones de usuario están INACTIVE. Las 24 automatizaciones APPLICATION con trigger programado también están INACTIVE (incluyen tareas nombradas para reservas, CMS, SSOT, predespliegue, control laboral, TPV e informes).
- **[Verificado]** Trigger Catalog: 91 triggers únicos de 91. Bookings 18; eCommerce 14; Invoices V1 5; Wix Payments 2; Stores Catalog V3 4.
- **[Brecha]** Los triggers de factura V1 exponen campos de automatización y hasta diez resúmenes de línea; no son el PDF/XML/documento íntegro. El trigger de producto creado no representa movimientos de stock.
- **[Decisión]** Wix Automations no será el transporte primario raw a SharePoint. No activar automatizaciones existentes ni ejecutar Test Automation: puede producir efectos reales. Mantener raw receiver/outbox independiente.
- **[Pendiente]** Leer schema refund completo y API nativa de transacciones/inventario/documentos; verificar Power Automate flows y conexiones con herramientas administrativas autorizadas.
- **[Evidencia]** `docs/audits/RAW-SOURCE-P0-INVENTORY-2026-12-11.md`, sección “Inventario real de Wix Automations y catálogo de triggers — 2026-12-13”.


## Aclaración Wix REST webhooks — 2026-12-13

- **[Corrección]** “No hay trigger de stock” se refería solo a Wix Automations Trigger Catalog. Wix Catalog V3 sí documenta webhooks REST de inventory item created/updated/updated-with-reason/stock-status-updated/deleted. El evento updated-with-reason aporta currentEntity, reason, modifiedFields y eventTime; no asumir que por sí solo sea libro completo before/after.
- **[Pagos]** Wix recomienda Payment Event de Cashier para transacciones de todos los PSP; refunds requieren Refund Created/Updated. Orders y Transactions son fuentes distintas y complementarias.
- **[Facturas]** Se localizó Invoice Created v4 y generación/descarga PDF v4, pero el sitio tiene Wix Invoices V1. La API v4 puede devolver 428 en sitios no migrados. Compatibilidad real pendiente; no llamar ni usar v4 hasta verificar migración.
- **[Pendiente crítico]** No está verificado que las suscripciones REST de webhooks estén registradas, qué app es propietaria, URL receptora, validación JWT, reintentos ni entrega. La documentación de un evento no demuestra una suscripción activa.
- **[Siguiente P0]** Identificar app y consultar suscripciones/configuración de webhooks en modo GET-only; luego revisar receptor raw sin transformar el sobre original. No registrar ni activar webhooks hasta cerrar los gates de seguridad e idempotencia.
- **[Evidencia oficial]** Secciones “Corrección/ampliación: Wix REST webhooks fuera del catálogo de Automations” y “Inventario real de Wix Automations…” en `docs/audits/RAW-SOURCE-P0-INVENTORY-2026-12-11.md`.


- **[Payloads revisados]** Inventory V3 created/updated/updated-with-reason aportan envelopes de evento y estado de entidad; no asumir que `modifiedFields` siempre sea un before-image completo. Refund Created/Updated aportan refund ID, chargeId, importe, moneda, estado, revision y campos modificados; preservar ID/revision/event envelope.
- **[Pagos]** El webhook Payment Event de Wix Cashier es la recomendación transversal para eventos de transacción de todos los PSP; Refund Created/Updated se capturan por separado.


- **[Identidad app]** El `triggerAppId` `139ef4fa-c108-8f9a-c7be-d5f492a2c939` de las 24 automatizaciones APPLICATION programadas corresponde, según GET Get App, a la app de plataforma **Wix Automations** (ACTIVE; namespace `@triggers-group/automations`). No es evidencia de una app custom de Marian Madrid ni de un webhook receiver propio.


## Límite de captura en Velo events.js — 2026-12-13

- **[Código]** `_readWixBackendEvent` devuelve el objeto de evento sin transformarlo; Velo recibe el objeto decodificado por Wix, no el JWT REST original.
- **[Código]** Los ocho exports llaman primero a `_runClaimedWixEvent`, que adquiere un claim durable antes del handler de dominio. Claim COMPLETED produce duplicate; BUSY falla; si el handler falla, el claim se libera para reintento; se completa al terminar handler.
- **[Brecha]** No hay persistencia append-only del `eventPayload` íntegro. `WEBHOOK_EVENT` y los claims son marcadores de idempotencia, no raw source records.
- **[Diseño siguiente]** Primera operación dentro del claim: escribir envelope íntegro en raw store idempotente por event ID, antes de normalización/side effects. Si falla raw, liberar/reintentar; si falla después el handler, replay debe reconocer que raw ya existe. No se modificó código.
- **[Evidencia]** `events.js` SHA `2a532599e05fc88494c57d88a0ab88804bc38efe`; `webhookEventClaims.js` SHA `9ad986825a47ec319bc8a13362c91330fa8d2a2e`.


## Reconciliación final de auditorías M365 y productores Wix — 2026-12-13

- **PR #1203:** ya estaba fusionada en `main` (squash `5e553bd1f1a7f50b98d5a05d96682137d1399a4c`); no se repitió ni se duplicó.
- **PR #1217:** auditoría más reciente de Wix Automations, Trigger Catalog y REST webhooks integrada en `main` (squash `8e977591761926d9bbb4a2bbf8aee6b784c1944e`); corrige el alcance de la auditoría anterior de inventario.
- **PR #1198:** su auditoría de productores se conserva como documento detallado, revalidado contra el HEAD actual y reconciliado con la evidencia más reciente de Catalog V3, pagos, refunds e Invoices V1/V4. No se fusiona su rama obsoleta; su contenido útil se integra en esta rama actualizada.
- **PR #1206:** su segunda comprobación GET-only de SharePoint se conserva como auditoría fechada; se integra junto con el estado operativo vigente. No se fusiona su rama obsoleta.
- **Código funcional:** no se eliminó código de producto en esta reconciliación porque las dos PR antiguas aportan documentación, no demuestran funciones muertas. No se borra lógica de reservas, pagos, TPV, caja, jornada ni exportadores sin análisis de callers y pruebas. La deuda raw está identificada y bloqueada para diseño/implementación posterior.
- **Límites:** sin cambios Wix/SharePoint/Power Automate, ACL, secretos, automatizaciones, webhooks ni datos. `EXTERNAL_INTEGRATION_READ_ONLY=true`; producción **NO-GO**.

## Integración del contrato raw-source envelope v1 — 2026-12-13

- **[Código integrado]** PR [#1223](https://github.com/nachoortegazgz/marianmadridz/pull/1223) fusionada por squash en `main`, commit `6b070b8a58b1c72272fcf3acf8f7b0646286f95d`.
- **[Implementado]** `src/backend/rawSource/rawEnvelope.js`: helper puro que preserva `rawPayload` por referencia, valida objeto JSON plano, dominios y entornos permitidos, tipos opcionales y timestamps RFC 3339; clave técnica determinista length-prefixed con revisión.
- **[Contrato]** `src/backend/schemas/raw-source-envelope-1.0.0.schema.json`: JSON Schema Draft 2020-12 con URN estable. La prueba `src/backend/tests/rawSourceEnvelope.contract.test.mjs` se ejecuta desde Layer 2 y desde la suite completa automática.
- **[Documentación]** Alcance, límites y gates siguientes en [RAW-SOURCE-ENVELOPE-IMPLEMENTATION](architecture/RAW-SOURCE-ENVELOPE-IMPLEMENTATION.md).
- **[CI PR verificado]** Backend offline quality gates SUCCESS [run 49060389024]: Layer 1, Layer 2, suite offline completa, validadores SDK Cart V2/eCommerce Transactions/TPV y ESLint SUCCESS. Gitleaks SUCCESS [run 49060389051]. Document quality SUCCESS [run 49060389104]. `npm audit` y subida de informe se omitieron por configuración del workflow `pull_request`.
- **[Corrección del trabajo previo]** PR #1190 no se fusiona: su helper permitía arrays en `rawPayload`, no alineaba todos los campos con el schema, usaba un `$id` de ejemplo y no registraba la prueba en Layer 2. Su contenido útil se reaplicó y corrigió sobre la cabeza actual en #1223.
- **[No implementado]** No hay captura raw conectada a productores, handlers, CMS, Graph, Power Automate o SharePoint; no hay SHA-256/read-back ni fixtures reales/sintéticos completos por dominio. No se modificaron Wix, SharePoint, ACL, secretos, webhooks ni flujos.
- **[Siguiente P0]** Obtener fixtures de eventos originales por dominio, cerrar idempotencia/reintentos y definición de bytes para SHA-256/read-back; después implementar writer append-only independiente de C3 bajo gates de ubicación física, ACL, retención y QA.
- **[Seguridad]** `EXTERNAL_INTEGRATION_READ_ONLY=true`; no habilitar writers ni side effects. Wix Runtime, SharePoint E2E y producción permanecen **NO-GO**.


## Contratos de productores raw — fase de diseño P0 — 2026-12-13

- **[Diseño completado para reservas, pedidos y pagos]** Se versionó [RAW-SOURCE-PRODUCER-CONTRACTS-READINESS](architecture/RAW-SOURCE-PRODUCER-CONTRACTS-READINESS.md): identidad de evento vs registro, captura antes de proyecciones, separación Velo/REST, GET snapshots independientes, matriz de fixtures y reglas de replay/out-of-order.
- **[Fuentes oficiales Wix contrastadas]** About Webhooks, flujo Single-Service Booking, Payments/Transactions/Orders, Bookings API y Capture Authorized Payments. Los webhooks pueden llegar duplicados/fuera de orden o incompletos; un GET de entidad es un snapshot distinto, no el evento original.
- **[Pagos]** Se incorpora Wix Cashier Payment Event como productor transversal a capturar por separado; la suscripción, endpoint y entrega efectivos siguen sin verificarse.
- **[No inventado]** No se han creado fixtures representativos ni schemas internos de payload sin capturas auténticas del entorno sintético. No se conectaron handlers ni writers.
- **[Validación de baseline]** En el HEAD anterior c968bd1fc3be53bc578c77c9018dd57434cf7d07, los workflows post-merge fueron SUCCESS: Backend offline quality gates [run 49060543316], Gitleaks [run 49060543371] y Documentation quality [run 49060543355]. La suite completa, Layer 1, Layer 2, validadores SDK y ESLint finalizaron correctamente.
- **[Cierre de fase]** Descubrimiento y diseño contractual P0 inicial: **COMPLETADO**. Captura raw, fixtures auténticos, schemas internos, writer append-only, SHA-256/read-back y E2E Wix→SharePoint: **PENDIENTES / NO-GO**.
- **[Seguridad]** `EXTERNAL_INTEGRATION_READ_ONLY=true`; sin cambios en Wix, SharePoint, Power Automate, ACL, secretos, automatizaciones, webhooks ni datos. Producción sigue **NO-GO**.


## Mapa raw de ocho raíces — 2026-12-13

- [Decisión del propietario] Se aplica el esquema de exactamente ocho carpetas de primer nivel; se elimina la novena raíz 09_Eventos_Operativos_Raw del diseño.
- [Código integrado en main por PR #1226, squash `c08dc8befe1082a9e96f878c36a53d2ec8fea0b7`] El resolvedor raw se adapta a las ocho raíces: eventos operativos bajo 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw, inventario bajo 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw y laboral bajo 07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw para ACL segregada. 05_Paquetes_Gestoria_Trimestral queda solo para derivados.
- [SharePoint GET-only] Sitio y biblioteca canónicos confirmados; siteId, driveId y listId registrados en RAW-SOURCE-EIGHT-ROOT-MAP.md. La raíz física leída sigue mostrando seis carpetas (01, 02, 03, 04, 06, 08); 05 y 07 pendientes de provisionar.
- [Sin escritura] No se crearon carpetas porque la acción disponible no permite fijar driveId exacto y podría usar la biblioteca predeterminada Documentos. No se usó. No se tocaron datos, histórico, ACL, secretos ni automatizaciones.
- [Integridad] Payload original sin transformación semántica; documentos byte a byte; SHA-256 preenvío/read-back; IDs Graph y estado de transporte en ledger/manifiesto separado. Correcciones como nuevos eventos enlazados, nunca overwrite.
- [Gates] ACL por identidad, aislamiento laboral, retención/auditoría, writer raw independiente, fixtures y E2E sintético siguen pendientes. EXTERNAL_INTEGRATION_READ_ONLY=true; producción NO-GO.

- [CI PR #1226] Backend offline quality gates SUCCESS (Layer 1, Layer 2, suite completa, SDK Cart V2/eCommerce Transactions/TPV, ESLint); Gitleaks SUCCESS; Documentation quality SUCCESS. `npm audit` y su informe fueron omitidos por configuración de workflow en `pull_request`.
- [CI post-merge #1226] Backend offline quality gates SUCCESS (run 49062018276: npm audit, Layer 1, Layer 2, suite completa, SDK Cart V2/eCommerce Transactions/TPV y ESLint); Gitleaks SUCCESS (49062018279); Documentation quality SUCCESS (49062018258). El primer backend run de push fue cancelado por pushes sucesivos; se reejecutó y finalizó SUCCESS.


## Guardas de Preview E2E — 2026-12-13

- **[Código integrado]** PR #1227 fusionada por squash en `3b0ceb7c37e63cbb037081bae71bb987ebc3358a`. Workflow `.github/workflows/wix-booking-preview-runtime.yml` manual-only; ambas confirmaciones (`confirm_sandbox_writes`, `confirm_notifications_guarded`) false por defecto y requeridas simultáneamente.
- **[Identidad QA]** Runner usa secretos dedicados para nombre/email/teléfono, valida formato, sobrescribe valores precargados y verifica igualdad; el informe solo conserva booleano de verificación, no PII.
- **[Pago y notificaciones]** Runner permanece PRESENCIAL y exige `requiresPayment=false`; reporta `PAYMENT_FLOW_NOT_TESTED; NO_REAL_CHARGE`. No implementa simulador de pago Wix. La segunda confirmación es atestación manual; notificaciones nativas de Bookings no están verificadas.
- **[No ejecutado]** No se despachó workflow, no se crearon reservas ni se enviaron notificaciones o pagos. No es Runtime E2E ni valida checkout online F1/F2.
- **[CI PR #1227]** Layer 1, Layer 2, suite offline completa, SDK Cart V2/eCommerce Transactions/TPV y ESLint SUCCESS (run 49062179200); Gitleaks SUCCESS (49062179208); Documentation quality SUCCESS (49062179222). `npm audit` fue omitido por configuración de workflow PR.
- **[CI post-merge final #1227]** Backend offline quality gates SUCCESS (run 49062637085: npm audit/upload, Layer 1, Layer 2, suite completa, SDK Cart V2/eCommerce Transactions/TPV y ESLint); Gitleaks SUCCESS (49062637080); Documentation quality SUCCESS (49062637084). Un push previo (49062545281) falló Layer 2 porque el resumen operativo sustituyó una etiqueta histórica que un test de contrato exige; se restauró la etiqueta exacta y la repetición final pasó. No se ocultó ni se ignoró el fallo.

- **[CI post-merge #1229]** Backend offline quality gates SUCCESS (run 49063088754: Layer 1, Layer 2, suite completa, SDKs y ESLint); Gitleaks SUCCESS (49063088752); Documentation quality SUCCESS (49063088748). En PR el workflow omitió npm audit por configuración; la ejecución post-merge lo ejecutó y terminó correctamente.


## Corrección crítica del destino SharePoint RAW — 2026-12-13

**Rectificación de evidencia de esta sesión:** la biblioteca que pertenece a este proyecto es exclusivamente `MarianMadrid_RegistroFiscal`, dentro del sitio canónico `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`. La biblioteca general `Documentos` no se utiliza en este proyecto y no debe presentarse como destino RAW, QA ni fiscal.

- Se resolvió el sitio canónico con Graph y se enumeraron sus dos bibliotecas. El drive fiscal correcto es `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- La raíz de `MarianMadrid_RegistroFiscal` devuelve las ocho raíces aprobadas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019` y `08_Auditoria_y_Trazabilidad`.
- Se confirmó `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente`, `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw` y los ocho directorios de dominio bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`. Los ocho directorios de dominio y la raíz laboral estaban vacíos en la lectura inmediata; no se inspeccionó contenido documental.
- `_QA_SINTETICO` no existe en la raíz de la biblioteca canónica. No se creó durante esta revisión.
- El sitio `marianmadrid-QA-Sintetico-Integraciones` y su biblioteca `Documents` son un destino ajeno al proyecto. La afirmación previa de que su árbol era el QA RAW válido queda **revocada**; no usar ni extender ese árbol para este proyecto.
- El código `src/backend/exports/sharePointGraph.js` todavía fija el transporte RAW a ese sitio QA/`Documents`. Es un desalineamiento bloqueante: no activar ni ejecutar el writer. Corregirlo requiere aprobar el subárbol sintético dentro de `MarianMadrid_RegistroFiscal` y verificar el grant app-only `Sites.Selected: write` para el sitio canónico; el grant sobre el sitio ajeno no sirve.
- `EXTERNAL_INTEGRATION_READ_ONLY=true` permanece activo. No se hicieron escrituras, cambios de ACL, movimientos ni modificaciones/eliminaciones de históricos.

**Dictamen:** la biblioteca canónica está identificada y sus ocho raíces están presentes; la ruta física QA dentro de ella, el permiso de aplicación sobre el sitio canónico y el read-back SHA-256 siguen pendientes. Producción NO-GO.


## Punto de pausa técnica profesional — 2026-12-13

### Resumen ejecutivo
- **Estado global: NO-GO para producción y escrituras E2E.** No se ha demostrado Wix Runtime → SharePoint canónico → lectura posterior → SHA-256.
- **Destino único:** sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`. `Documentos` no se utiliza.
- **Protección activa:** `EXTERNAL_INTEGRATION_READ_ONLY=true`. La autorización para consolidar documentación no desactiva esta protección ni autoriza producción.
- **RAW:** conservar payload original íntegro, sin cálculos, clasificación, normalización, filtrado ni pérdida de campos. Wix backend → Microsoft Graph es el escritor único de artefactos RAW. Gestoría trabaja directamente con datos atómicos y genera derivados fuera de la captura.
- **Históricos:** antes de producción se permiten pruebas sintéticas controladas y reversibles. En producción real no mover, editar ni eliminar históricos.

### Evidencia confirmada
1. Lectura de la raíz de `MarianMadrid_RegistroFiscal`: ocho raíces presentes: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019`, `08_Auditoria_y_Trazabilidad`.
2. Ramas RAW de dominios consultadas estaban vacías en la lectura; no se inspeccionó contenido documental. `_QA_SINTETICO` no existe en la biblioteca canónica.
3. `src/backend/exports/sharePointGraph.js` conserva constantes RAW hacia el sitio externo `marianmadrid-QA-Sintetico-Integraciones` / `Documents`; los tests contractuales reflejan el destino incorrecto. Writer bloqueado hasta corregir código, tests, allowlist y permisos.
4. Limpieza del sitio externo: primera ruta 404; ruta corregida 429 con Retry-After 62 s. No hay confirmación de borrado; no afirmar eliminado.
5. **Actualización posterior:** `RawSourceOutbox` fue creada y confirmada por Wix en el sitio Marian Madrid existente el 2026-12-13T12:29:59.603Z; PR #1287 integrada (merge `9f9d9be7b32027cbb39bb97fb3984c097c76310d`). La creación cubre el esquema, no demuestra aislamiento Preview/Live, conexión de productores, escritura de registros ni E2E. La lectura inicial que no la encontró corresponde al estado anterior a su creación.
6. No hay acciones administrativas Power Platform invocables en esta sesión para inventariar, exportar, crear, editar o activar flows. Esto no demuestra que el tenant carezca de flows ni que las conexiones estén desconectadas.
7. PR #1284 fusionada. PR #1285 (rectificación Power Automate / destino canónico) superó documentación, secret scanning y backend offline quality gates; fusionada en commit `f59ac63764f361a70a8210a5569c921dacaad7fd`.

### Power Automate — estado exacto
PA-01..PA-05 siguen siendo diseños, no implementaciones certificadas. No se crearon ni activaron flujos. Mantener `FLUJO CIERRE Z DIARIO` y `FLUJO REGISTRO CONTA` Off hasta inventario y revisión. Power Automate no será escritor RAW, no duplicará Graph, no mutará payload ni actualizará Wix. Prohibido HTTP trigger público `Anyone`.

| ID | Responsabilidad auxiliar | Estado |
|---|---|---|
| PA-01 | Recepción/validación auxiliar de eventos | Diseño; no desplegado |
| PA-02 | Conciliación de estado y entregas | Diseño; no desplegado |
| PA-03 | Orquestación auxiliar de documentos/avisos internos | Diseño; no desplegado |
| PA-04 | Dead-letter, diagnóstico y recuperación controlada | Diseño; no desplegado |
| PA-05 | Salud, supervisión y alertas internas | Diseño; no desplegado |

### Bloqueos priorizados al reanudar
**P0**
1. Obtener inventario administrativo exportable del entorno Power Platform: environment ID, solutions, flows, estados, owners, triggers, acciones, connection references, conexiones, DLP y ejecuciones. No recrear conexiones ya autenticadas.
2. Verificar identidad de aplicación, permisos Graph y grant app-only mínimo `Sites.Selected: write` solo en el sitio canónico; revisar ACL efectiva y entradas desconocidas.
3. Corregir `RAW_QA_SITE_ID`, `RAW_QA_DRIVE_ID`, `RAW_QA_LIBRARY_NAME` y tests para destino canónico, después de aprobar ruta QA aislada y allowlist dentro de `MarianMadrid_RegistroFiscal`. No usar sitio externo ni crear árbol en raíz sin control.
4. Leer de vuelta la definición real de `RawSourceOutbox` y contrastar campos/tipos/permisos con `BUSINESS_COLLECTIONS`, `rawSourceOutbox.js` y `rawEnvelope.js`; resolver discrepancias sin ampliar silenciosamente el contrato. Después conectar productores solo bajo autorización E2E específica.

**P1**
5. Ejecutar round-trip sintético Wix → RAW envelope → outbox → Graph → read-back; comparar SHA-256 exacto y probar duplicados, fallos, reintentos y dead-letter. Sin pagos, reservas reales ni notificaciones.
6. Inventariar y reparar PA-01..PA-05 existentes o crear solo los ausentes; mínimo privilegio, trigger autenticado, concurrencia/idempotencia y alertas internas. Sin escritor paralelo.
7. Probar Wix Runtime para confirmación Cart V2 y carreras de reservas dobles; tests offline no sustituyen runtime.
8. Completar auditoría de interpolaciones/HTML sinks restantes en `#htmlTPV.txt` y revisar vulnerabilidades moderadas sin upgrades ciegos.

**P2**
9. Acordar con gestoría formatos de trabajo y documentos derivados; separar físicamente datos originales y derivados.
10. Reintentar limpieza del sitio externo solo tras inventario completo, respuesta no limitada por rate limit y verificación del impacto; nunca tocar el sitio canónico.

### Condiciones de salida de la pausa
- PR #1287 integrada (`9f9d9be7b32027cbb39bb97fb3984c097c76310d`). La PR de checkpoint se está revalidando sobre esta base; no se considera fusionada hasta comprobar el estado final de GitHub. La integración documental no habilita producción.
- Repositorio y constantes/tests coherentes con el único destino canónico.
- Grant app-only y ACL canónica demostrados.
- Contrato RAW y outbox aprobados; read-back SHA-256 sintético satisfactorio.
- Inventario Power Platform y PA-01..PA-05 con evidencia de configuración y pruebas.
- Sin notificaciones externas ni escritores duplicados.
- Aprobación de producción separada: esta pausa no equivale a go-live.

**Acción de esta pausa:** consolidación documental. Sin escrituras Wix/SharePoint, cambios ACL, activación de flujos ni operaciones sobre históricos.


## Addendum de limpieza y corrección de destino SharePoint — 2026-12-13

- El sitio canónico continúa siendo `MarianMadridCumplimiento`; la única biblioteca de datos del proyecto es `MarianMadrid_RegistroFiscal`.
- Se vació el contenido visible de la biblioteca secundaria `Documentos` del sitio canónico: se eliminaron sus cinco elementos de raíz (`06_Inventario_y_Stock`, `09_Eventos_Operativos_Raw`, `2026`, `Documentacion_Empresa` y `PLAN_CONTINUACION_SHAREPOINT_MARIAN.md`). La lectura posterior devolvió raíz vacía. La biblioteca contenedora `Documentos` sigue existiendo vacía: el conector disponible no expone una operación de eliminación de la biblioteca/lista, por lo que no se afirma que haya sido eliminada.
- El writer RAW ya no usa IDs hardcodeados del sitio QA externo ni `Documents`; obtiene `GRAPH_SITE_ID` y `GRAPH_DRIVE_ID` de Wix Secrets y valida que el drive se llame `MarianMadrid_RegistroFiscal`.
- `_QA_SINTETICO` queda anidado bajo la raíz funcional pertinente para mantener exactamente ocho raíces. El script de provisión ya no crea una novena raíz.
- La escritura continúa bloqueada por `EXTERNAL_INTEGRATION_READ_ONLY=true`. No se ha ejecutado E2E ni se han creado carpetas QA o archivos de negocio.


## Corrección de contratos de Capa 0 — mmUtils — 2026-12-13

PR #1298 fusionada en `main` mediante squash (`d31f9e300878a3d42ab260318fdf17e8e2c688ba`). Parser numérico estricto compartido con adaptadores legacy explícitos; validación calendárica de `_readDate`; conversión Europe/Madrid que rechaza horas DST inexistentes/ambiguas y usa `formatToParts`; validación estricta de `_roundMoney` preservando EUR decimal. Tests, suite offline completa, Layer 1/2, validadores SDK, ESLint, secret scanning y calidad documental: PASS en CI del HEAD de PR.


## Auditoría de concurrencia de reservas — 2026-12-13

- **[PR #1299 fusionada]** `bookingCore.js::_getLock` ya no convierte fallos de lectura de ControlOperativo en ausencia de fila.
- La capa `dataAccess.getItem` ya devuelve `null` únicamente para un registro inexistente reconocido; los errores de almacenamiento se propagan.
- `_unlockSlotKey` devuelve fallo explícito `LOCK_RELEASE_FAILED` con `errorCode` cuando no puede leer el lock; nunca declara `missing:true` por una caída de lectura.
- `_lockSlotKeyOrFail` distingue el fallo de lectura tras colisión de inserción y devuelve `DATABASE_ERROR`, no `LOCK_HELD_BY_ANOTHER_OWNER`; `bookingSaga.js` conserva el código y `errorCode` original, no lo degrada a `TOKEN_BUSY`.
- Test de regresión simula outage CMS y verifica que el lock permanece ACTIVE, sin mutación ni falsa liberación.
- Revisión de `bookingSaga.js`: liberación centralizada en `finally`; la compensación del paso `LockSlots` solo detiene heartbeat, evitando doble liberación. La prueba `BOOKING-LOCK-UNLOCK-01` ya protege esa invariante.
- `audit.js`: persistencia general es best-effort y registra el fallo en logger; no se cambia a fail-closed sin un contrato de negocio/retención que autorice bloquear reservas por indisponibilidad de auditoría.
- CI del cambio de lock en PR #1299: PASS (suite offline completa, Layer 1/2, validadores SDK, ESLint, Gitleaks y calidad documental). No se ejecutan operaciones Wix Runtime ni datos externos.

- **[SAGA-COMP-01 / P1, corregido en PR #1299]** Un fallo al persistir `writerIntent=COMPENSATION_PENDING` ya no impide intentar insertar la cola durable `COMPENSATION/PENDING`; se aísla como best-effort y se añade `COMPENSATION-QUEUE-02`.


## Unificación del parser de importes contables — 2026-12-13

- **[PR #1302 fusionada]** `accountingLedger.js::_roundMoney` deja de duplicar coerción numérica y `Number.EPSILON`; reutiliza `parseFiniteNumber()` y conserva `NaN` como señal inválida del writer.
- `ACC-LEDGER-13` rechaza también strings hexadecimales y exponenciales antes de crear claims o filas.
- No se cambia la unidad monetaria almacenada ni la hash-chain: EUR decimal a dos posiciones sigue siendo el contrato. La migración a céntimos enteros necesita una tarea coordinada aparte.

- **[PR #1302 fusionada]** El parser numérico canónico se extiende a los límites de importe de reservas, agregación fiscal, caja y ledger contable. Los adaptadores conservan solo defaults de dominio explícitos; los valores presentes en notación hexadecimal/exponencial se rechazan. CI completa PASS (Layer 1/2, suite offline, validadores SDK, ESLint, Gitleaks y documentación). Commit squash `e3f803e854b04cb7be43c8752b36c35b6aa123d8`.


## Cierre de limpieza y deuda — 2026-12-13

- Eliminados los idioms `Number.EPSILON` y el parsing duplicado con `Number()` de los writers corregidos (`mmUtils`, `accountingLedger`, `bookingCore`, `cajas`, `fiscalAggregator`).
- Eliminada la captura silenciosa de errores de lectura en `_getLock`; ahora se separa ausencia confirmada de indisponibilidad.
- Retiradas variables y ramas de validación previas que quedaron obsoletas al conectar `parseFiniteNumber` (por ejemplo `validTotalAmountType`, `validBaseType`, `validTaxType`).
- No se borran exports/helpers legacy con consumidores vivos ni código histórico archivado: su eliminación sería un cambio de contrato sin beneficio probado.
- Deuda preexistente no cerrada: migración EUR decimal → céntimos enteros; armonización de defaults de dominio en adaptadores; validación Wix Runtime/Preview E2E; aprobación de formatos y mapeos PGC por gestoría.
- No se generaron nuevas dependencias, colecciones, migraciones de datos ni escrituras externas.


## Capa 2 — endurecimiento RAW y rectificación de estado — 2026-12-13

- Auditoría y cambios en rama `fix/layer2-raw-evidence-hardening-final`; detalle técnico: [LAYER2-RAW-WRITER-HARDENING](audits/2026-12-13-LAYER2-RAW-WRITER-HARDENING.md).
- P-A: nombres RAW siempre incorporan SHA-256 de `eventKey`; regresión para IDs que colisionan tras saneo.
- P-B: no hay consumidores de dominio que llamen actualmente a `writeRawSourceEvent`; existe código de recuperación `rawSourceRecovery.js` + `rawSourceOutbox.listPending`, pero no se activa ningún cron en esta fase.
- P-C: el transporte RAW compara el SHA-256 del read-back Graph con `contentChecksum`; test offline de divergencia añadido.
- P-D: serialización canónica definida y probada entre productores. La secuencia global y el hash previo de cadena siguen abiertos: el outbox no dispone de un asignador/transacción atómica para reservarlos de forma segura.
- P-E: se separa `DELIVERED_RECEIPT_UNCONFIRMED` de `QUEUED_OFFLINE`; recuperación conserva `deliveryVerified` y la causa del fallo del recibo.
- **Rectificación de evidencia de código:** el texto histórico de este documento que afirma que `sharePointGraph.js` usa constantes `RAW_QA_SITE_ID` / `RAW_QA_DRIVE_ID` ya no describe el código en la base actual revisada. El código usa `SECRETS.GRAPH_SITE_ID`, `SECRETS.GRAPH_DRIVE_ID` y `RAW_QA_LIBRARY_NAME = TARGET_LIBRARY_NAME`. No se ha leído el valor de los secretos Runtime; el destino efectivo sigue sin acreditarse.
- `EXTERNAL_INTEGRATION_READ_ONLY=true`; no se conectan productores ni se activan cron, webhook, flags, writers o efectos externos. Sin escrituras reales ni modificación de históricos.
- CI pre-merge PASS sobre el SHA `24c40d52f2018be3a0d4f0b61d5d171e62d9001b`: Layer 1 53 suites/683 PASS; Layer 2 33 suites/424 PASS; suite offline completa 153 suites/1424 PASS; Wix Cart/Transactions/TPV SDK, ESLint, Gitleaks y Documentation quality SUCCESS. npm audit SKIPPED por configuración pull_request.
- PR #1308 fusionada por squash. Merge SHA: `61f545893738b18588b057e5fb789ff455537398`. CI post-merge en `main` iniciado; su resultado debe consultarse antes de declarar el HEAD post-merge completamente verificado.

## Cierre de deuda Capa 0 y limpieza monetaria — 2026-12-13

**Estado de código:** PR #1310 fusionada mediante squash en `main`; commit `1f3eb630d59547305b0033bc2da4f992c10bedf6`. CI post-merge SUCCESS: Layer 1 53 suites/687 PASS; Layer 2 33 suites/427 PASS; suite completa 153 suites/1.433 PASS; Wix Cart/Transactions/TPV SDK, ESLint, npm audit, Gitleaks y Documentation quality SUCCESS. No hubo escrituras externas ni migraciones de datos.

- Secretos, Staff y DAL: contratos fail-closed ya implementados y cubiertos por pruebas; los errores técnicos no se convierten en ausencia legítima.
- TPV currency/timezone: `SDK_CONFIG.CURRENCY_CODE` y `SDK_CONFIG.TZ` son la fuente canónica; alias duplicados retirados.
- Dinero: `parseFiniteNumber` es el lector estricto; `toMinorUnitsExact` convierte a unidades menores mediante aritmética decimal entera y rechaza precisión no representable, notación no decimal y overflow. `roundMoney` se reutiliza en ledger, fiscalidad y reservas.
- Migrados los lectores de reservas, pedidos, IVA, devoluciones, ledger, movimientos de caja, hash fiscal, cierres TPV, conciliación y controlador TPV. Se eliminaron los últimos usos live de `Number.EPSILON` en los módulos financieros revisados.
- Eliminado `_readPositiveAmount` tras migrar los dos consumidores a validación positiva explícita; eliminado `_isFiniteNonNegative` por no tener consumidores.
- La persistencia sigue en EUR decimal. Los cálculos/comparaciones usan minor units exactas; no se cambia el esquema físico, los históricos, las hash-chains ni los contratos de Wix.
- `fiscalHashPayload.js` calcula offsets Madrid con `formatToParts` y UTC; elimina el parseo de strings localizadas.
- No se han eliminado módulos, WebMethods, eventos, jobs, dependencias npm ni páginas Wix por inferencia: el grafo Velo/Editor completo no está acreditado.

### Pendiente externo (no resoluble mediante limpieza de repositorio)

- Wix Local Editor/Preview Runtime E2E autenticado, read-back y confirmación de sincronización Git/Wix.
- Aprobación de gestoría/contabilidad de formatos derivados y mapeos PGC.
- Autorización independiente de producción; el sitio permanece NO-GO.

Esta sección supersede las listas históricas de deuda Capa 0 que describían como pendientes secretos, Staff, DAL, duplicidad de configuración TPV y parsing positivo con fallback a cero. La auditoría específica conserva la trazabilidad de su estado anterior.


## Limpieza de deuda residual TPV y utilidades fiscales — 2026-12-13

- Los seis sinks residuales de `#htmlTPV.txt` se sustituyeron por un renderer DOM allowlisted; el contenido modal se construye con elementos y nodos de texto. No quedan asignaciones `.innerHTML =` ni uso de APIs de parsing HTML en ese widget.
- `_getSessionDayKey` se eliminó de `cajas.web.js`: helper privado sin consumidores en el repositorio.
- La copia sin consumidores de `_formatAEATDate` se eliminó de `eventLog.js`; las dos implementaciones consumidas de `cajas.web.js` y `fiscalHashPayload.js` se centralizaron en `backend/fiscalDateUtils.js`, conservando el contrato de formato y fallback.
- Se añadieron pruebas contractuales para el renderer modal y el helper fiscal compartido, integrado en Layer 2.
- No se eliminaron WebMethods, exports públicos ni otros helpers con posibles consumidores Velo/Editor. No se realizaron operaciones Runtime/Preview ni escrituras externas.
- Gitleaks se ejecutó sobre la historia lineal de la PR y terminó PASS. CI final: Layer 1 53 suites/693 tests; Layer 2 34 suites/432 tests; suite offline 160 suites/1.460 tests, todos sin fallos; Wix Cart/Transactions/TPV SDK, ESLint y Documentation quality PASS. Auditoría npm omitida por configuración.

Evidencia: `docs/audits/2026-12-13-modal-debt-duplication-cleanup.md`.


## Consolidación vigente de gates — 2026-12-13 (última lectura)

La referencia operativa más reciente es [CURRENT-GATE-CONSOLIDATION](audits/2026-12-13-CURRENT-GATE-CONSOLIDATION.md).

- RawSourceOutbox revisión 19, 35 campos, cero registros. serialized cifrado/inmutable contiene el envelope RAW completo; payload no cifrado contiene solo puntero técnico/checksum. Permisos efectivos PRIVILEGED en las cuatro acciones. No se ha hecho insert/read-back Runtime.
- El commit main 98644f0 corrigió la duplicación del rawPayload en el campo no cifrado. Esta implementación supersede el mapping anterior de PR #1323.
- SharePoint: las ocho raíces existen; el perfil principal no puede enumerar 05 ni 07; el perfil admin sí. No se han cambiado ACL. Identidad de gestoría y permisos efectivos siguen pendientes.
- El inventario Q2 de ocho handlers está documentado. Captura RAW de eventos aún no conectada.
- El secuenciador global sequence/previousHash no está implementado ni probado en Wix Runtime.
- N1–N5 y plazos BOE 2026 están documentados; falta aceptación de gestoría y confirmación del obligado/sistema SIF.
- PA-01…PA-05, app-only Graph, retención/auditoría/borrado, E2E y aprobación de producción siguen abiertos.
- EXTERNAL_INTEGRATION_READ_ONLY=true; RELEASE NO-GO.

---

## Limpieza de código y actualización de estado — 2026-12-13

- Rama de trabajo: `chore/cleanup-obsolete-debt-20261213`, basada en `main` `57c9b487f94bc8c9720e514a419f9240e1a609af`.
- `src/backend/securityEngine.js`: eliminado `_bytesToHex`, helper privado con una sola aparición en el repositorio (su declaración) y sin consumidores.
- No se han retirado exports, WebMethods, handlers Wix ni contratos públicos.
- No se han modificado datos históricos, CMS, Wix Runtime, SharePoint/Graph, permisos ni secretos.
- RawSourceOutbox conserva el contrato de privacidad vigente: envelope en `serialized` cifrado/inmutable y `payload` como puntero técnico no sensible.
- Verificación de esta limpieza: [Verificado en código] eliminación exacta del helper; [No comprobado] CI/tests/ESLint de la rama y Wix Runtime.
- Informe: [CODE-CLEANUP-AND-STATE-UPDATE](audits/2026-12-13-CODE-CLEANUP-AND-STATE-UPDATE.md).
- Release: NO-GO; no se habilitan writers ni efectos externos.


## Revisión de correcciones de recuperación y sincronización documental — 2026-12-14

- Revisión del código actual: `eventLog.js::getEventoPorId` propaga fallos DAL y reserva `NOT_FOUND` para ausencia confirmada; el error exterior devuelve `LOOKUP_FAILED` con `traceId`. Test contractual: `eventLog.catalog-provider-failure.contract.test.mjs` (caso `C0-EVENT-READ-01`).
- Revisión del código actual: `cajas.web.js` no colapsa fallos de lectura de compensación, claim o movimiento a ausencia; comprueba el fingerprint de replay, distingue resultados ambiguos y requiere reparación/retiene el lock ante incertidumbre. Test contractual: `cajas.manual-ledger-read-failures.contract.test.mjs` (caso `C0-CASH-RECOVERY-01`).
- Impacto: cambios fail-closed; una lectura incierta puede dejar ledger/compensación bloqueado para reconciliación manual. No se modifican esquemas CMS, firmas públicas, cadena/hash fiscal, QR, signer ni gates de escritura.
- CI en el SHA actual de main `a92616733b4348ffb6ec705419873f92e2df8762`: Backend offline quality gates SUCCESS (run [49177450178](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49177450178)); incluye npm audit, Layer 1, Layer 2, suite offline completa, pruebas P0 modificadas, verificadores SDK y ESLint. Documentation quality SUCCESS (run [49177450276](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49177450276)); Secret scanning SUCCESS (run [49177450177](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49177450177)).
- Transparencia de historial: el backend run del merge SHA de #1339 falló en Layer 2 (run 49168809861) y el del merge SHA de #1338 fue cancelado antes de las capas (run 49168983186). El run completo posterior sobre el main consolidado sí terminó SUCCESS; no se atribuye PASS retroactivo a aquellos SHA.
- Límites: pruebas offline y contratos estáticos no acreditan Wix Preview/Runtime, persistencia CMS real, concurrencia real del ledger, Graph/SharePoint, AEAT ni producción. `EXTERNAL_INTEGRATION_READ_ONLY=true`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y RELEASE NO-GO permanecen.
- Resultado: correcciones comprobadas en main y cobertura offline posterior satisfactoria; no se habilitan writers ni se declara cierre Runtime.


## Capa externa — checklist atómico y estado de ejecución (2026-12-14)

Checklist y plan de hitos: [EXTERNAL-LAYER-ATOMIC-CHECKLIST](audits/2026-12-14-EXTERNAL-LAYER-ATOMIC-CHECKLIST.md).

- La PR #1352 incorpora transporte RAW Graph con reintentos, refresh 401, Retry-After 429, backoff 5xx, create-only y read-back SHA-256; C3 conserva el flujo previo.
- Hitos 1, 2 y 3 validados en offline CI del SHA `1ff54baaa5b39a027e42bb41b9a771a498596b61`: Backend run 8227 SUCCESS, Documentation run 1001 SUCCESS y Secret scanning run 7480 SUCCESS.
- Hito 2 implementa eventos append-only deterministas de intento/resultado y cuarentena idempotente; Hito 3 implementa lock CAS/fencing/lease/heartbeat. No se ha probado Wix Runtime ni CAS físico.
- Hito 4 (cron) y Hito 5 (Graph app ACL, PA-01…PA-05 y round-trip) siguen bloqueados; no activar cron.
- No se ejecutan escrituras Wix CMS/SharePoint/Power Automate. `EXTERNAL_INTEGRATION_READ_ONLY=true` y `RAW_SOURCE_CAPTURE_MODE="disabled"` permanecen.


## Recuperación RAW concurrente — Hito 3 (2026-12-14)

- `rawSourceRecoveryLock.js`: lock global sobre ControlOperativo mediante el claim CAS/fencing ya desplegado en `webhookEventClaims.js`. Usa identidad determinista, `traceId` como owner token, `version` como fencing generation y `expiresAt` como lease. Renueva el lease por CAS antes de cada entrega; si pierde el fencing token, detiene nuevas entregas. No amplía el esquema CMS ni utiliza campos retirados.
- `rawSourceRecoveryAdmin.web.js`: punto de entrada manual exclusivo de Admin, lote máximo 25; el gate `EXTERNAL_INTEGRATION_READ_ONLY=true` devuelve BLOCKED antes de leer/escribir outbox o lock.
- `rawSourceRecoveryLock.test.mjs` cubre exclusión mutua, BUSY, takeover por expiración, fencing del propietario anterior y fallo de almacenamiento. Incluida en Layer 2.
- Hito 1 validado offline en SHA `57fba88663f4ec8546688c932a353b209cc79b4c`: Backend quality gates run 8191 SUCCESS (Layer 1, Layer 2, suite offline, P0 y ESLint).
- Hito 3: código y pruebas añadidos; CI final SHA `1ff54baaa5b39a027e42bb41b9a771a498596b61` SUCCESS (Backend run 8227, Documentation run 1001, Secret scanning run 7480). Lock y fencing validados offline; Wix Runtime y CAS físico siguen sin probar.
- No se activa cron, no se realizan escrituras CMS/SharePoint/Power Automate y no se cambia `RAW_SOURCE_CAPTURE_MODE="disabled"` ni el gate externo.

- Evidencia adicional del Hito 3: Layer 1 SUCCESS, Layer 2 SUCCESS, suite offline completa SUCCESS, P0 SUCCESS, Wix Cart/Transactions/TPV SDK SUCCESS y ESLint SUCCESS. npm audit figura como SKIPPED por configuración de workflow; no se atribuye PASS.

- Endurecimiento Hito 3: `renewRawSourceRecoveryLock` + callback `beforeAttempt` renuevan el lease owner/version antes de cada evento. Tests cubren heartbeat junto a contención y takeover. Validación CI del SHA `1ff54baaa5b39a027e42bb41b9a771a498596b61`: Backend run 8227 SUCCESS.

## Capa externa RAW — Hitos 1, 2 y 3 consolidados (2026-12-14)

- PR #1352 incorpora transporte Graph con reintentos acotados, refresh 401, Retry-After 429, backoff 5xx, outcome incierto, PUT create-only y read-back SHA-256; C3 conserva su transporte previo.
- Hito 2: eventos append-only deterministas por intento/resultado; eventos ATTEMPT_STARTED, DELIVERY_VERIFIED, DELIVERY_FAILED, DELIVERY_UNCERTAIN y RECEIPT_UNCONFIRMED; QUARANTINED estable entre ejecuciones y exclusión de la reserva original sin mutarla. Si no se persiste el evento de intento, Graph no se invoca.
- Hito 3: lock global ControlOperativo con claim CAS, fencing, lease, heartbeat y liberación condicionada. WebMethod Admin manual limitado a 25 y bloqueado antes de CMS cuando EXTERNAL_INTEGRATION_READ_ONLY=true.
- CI HEAD `1ff54baaa5b39a027e42bb41b9a771a498596b61`: Backend quality gates run 8227 SUCCESS (Layer 1, Layer 2, suite offline completa, P0, Wix Cart/Transactions/TPV SDK y ESLint); Documentation quality run 1001 SUCCESS; Secret scanning run 7480 SUCCESS. npm audit SKIPPED por configuración del workflow.
- Wix CMS lectura real: RawSourceOutbox revision 19; 35 campos en la respuesta; serialized encrypted e immutable; permisos read/insert/update/remove PRIVILEGED; 0 elementos. Sin escrituras.
- SharePoint lectura real: site/drive IDs coinciden con el destino canónico. ADMIN enumera ocho raíces; Primary solo seis por ACL (05/07 restringidas). Las ocho carpetas de dominio RAW 08 existen y están vacías. El subárbol `_QA_SINTETICO` esperado por el código (`08_Auditoria_y_Trazabilidad/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/...`) no existe; tampoco los year/month QA. ACL ADMIN: 05/07 owner-only; 08 RAW owners=owner, members=read, service identity=owner. App roles Graph/Sites.Selected no comprobados.
- Hito 4 no implementado/activado: no se registra cron ni programación hasta cerrar provisionamiento QA, idempotencia remota, concurrencia física, cuarentena Runtime y alertas.
- Hito 5 parcial/bloqueado: sin escritura CMS/SharePoint, sin CAS Runtime, sin Graph app permission comprobado, sin PA-01…PA-05 ni round-trip sintético.
- Gates: EXTERNAL_INTEGRATION_READ_ONLY=true; RAW_SOURCE_CAPTURE_MODE="disabled"; cron inactivo; AEAT intacto; RELEASE NO-GO. No afirmar producción validada.
- Evidencias: [Checklist de capa externa](audits/2026-12-14-EXTERNAL-LAYER-ATOMIC-CHECKLIST.md), [verificación Wix CMS](audits/2026-12-14-WIX-RAWSOURCEOUTBOX-READONLY-VERIFICATION.md), [verificación SharePoint](audits/2026-12-14-SHAREPOINT-RAW-TARGET-READONLY-VERIFICATION.md).

### Reconciliación de lectura SharePoint — 2026-12-14

- Una consulta inicial con identidad Primary enumeró seis raíces. La lectura posterior con ADMIN enumeró ocho y las consultas directas confirmaron 05 y 07 existentes; la diferencia es de visibilidad ACL, no de ausencia física.
- Las ACL de 05/07 solo devolvieron Propietarios=owner y la service identity=owner; la identidad Primary no puede listarlas. 08 RAW devuelve Owners=owner, Members=read y service identity=owner.
- El writer inserta `_QA_SINTETICO` tras el primer segmento 08; se consultó la ruta exacta bajo 08 y no existe. También faltan QA roots bajo 05/06/07/08. No se crearon carpetas por el gate read-only.
- Una anotación histórica del 2026-12-13 reportó rutas QA creadas; esa anotación no coincide con la lectura actual de los paths esperados por el writer RAW. La lectura del 2026-12-14 y el mapa físico `RAW-SOURCE-EIGHT-ROOT-MAP.md` confirman que el subárbol QA RAW sigue sin provisionar; no se usa el registro histórico como prueba de disponibilidad actual.

## Cierre de transporte RAW — refresh 401 completo y PRs integradas (2026-12-14)

- PR #1352 integrada en main: `a028f98eab650cae2d2cffa66b90b2a42cffa330`. Backend push run 8235 SUCCESS, Documentation run 1009 SUCCESS, Secret scanning run 7488 SUCCESS.
- PR #1353 integrada en main: `a894cacb157caaa4772e87a8d9f78f7a13115fd5`. Amplía el requester RAW con refresh 401 y retry policy a descubrimiento de drives, resolución de carpetas, reconciliación 409/412, PUT y read-back. C3 mantiene su requester previo.
- CI de PR #1353: Backend run 8236 SUCCESS (Layer 1, Layer 2, suite offline completa, P0, SDK checks y ESLint); Secret scanning run 7489 SUCCESS. npm audit sigue SKIPPED por configuración.
- Checklist EXT-04/05 actualizada a DONE en código/offline CI. No implica Graph Runtime probado.
- Gates siguen cerrados: `EXTERNAL_INTEGRATION_READ_ONLY=true`, `RAW_SOURCE_CAPTURE_MODE="disabled"`, cron inactivo, sin escrituras Wix/SharePoint/Power Automate.
- Bloqueos externos concretos: falta provisionar `_QA_SINTETICO` y year/month bajo RAW canónico; no se ha verificado app role Graph/Sites.Selected; Wix CMS solo leído (cero filas); CAS físico y round-trip sin probar; PA-01…PA-05 sin inventario accesible. RELEASE NO-GO.
- La integración de código está completada para los hitos 1–3. Los hitos 4–5 no se simulan ni se dan por cerrados sin permisos/evidencia real.

## npm audit — deuda moderada observada en main (2026-12-14)

- Backend push run 8239 ejecutó `npm audit` y subió el artefacto `npm-dependency-audit` (ID 16708587308). Resultado: 13 moderate, 0 low, 0 high y 0 critical. El paso audit y el upload finalizaron SUCCESS.
- Afecta tooling (`eslint@8.25.0`, `@wix/eslint-plugin-cli@1.0.2`, glob/rimraf y cachés) y transitivos Wix/runtime, incluyendo `i18next@25.10.10` vía `@wix/essentials@1.0.15`.
- No se aplicó `npm audit fix` ni overrides masivos: la corrección sugerida de ESLint es major (10.x) y hay dependencias Wix que requieren comprobar compatibilidad. Deuda moderate abierta, no audit limpio.
- Informe: [NPM dependency audit](audits/2026-12-14-NPM-DEPENDENCY-AUDIT.md).


## Revalidación de Capa 3 — PR #1357 (2026-12-14)

- Rama vigente: `feat/capa3-hitos-4-5-clean-20261214`; PR [#1357](https://github.com/nachoortegazgz/marianmadridz/pull/1357), abierta y Draft; HEAD validado `4658572102f7a089272c016f029db568dfde52cf`.
- CI de ese HEAD: Backend offline quality gates run 49193591985 SUCCESS (Layer 1, Layer 2, suite offline completa, P0, SDK Wix y ESLint); Secret scanning run 49193591944 SUCCESS; PowerShell syntax run 49193591927 SUCCESS; Documentation quality run 49193591939 SUCCESS para enlaces cambiados (chequeo global SKIPPED). `npm audit` SKIPPED; no se declara audit PASS.
- Hitos 4–5 permanecen parciales: cron fail-closed y consola RAW implementados offline; E2E offline productor sintético→outbox→lock→Graph mock→read-back SHA-256→recibo/cuarentena integrado en Layer 2. No es prueba Runtime.
- Pendiente: productores reales sin wiring RAW; reproceso de cuarentena como evento nuevo enlazado; VerifyOnly real con ClientId y evidencia Sites.Selected/subárboles QA; Wix Secrets Manager y Graph/CMS Runtime sin validar.
- Estado: NO-GO para cierre de Capa 3 y producción. No fusionar por el mero CI verde. Se preservan `EXTERNAL_INTEGRATION_READ_ONLY=true`, `RAW_SOURCE_CAPTURE_MODE="disabled"`, outbox append-only y núcleo AEAT intacto.
- Informe de detalle: [Capa 3 — readiness Hitos 4 y 5](audits/2026-12-14-CAPA3-HITOS-4-5-READINESS.md).


## Evidencia SharePoint en vivo — 2026-12-14

- Conexión delegada a `marian@marianmadrid.onmicrosoft.com`: sitio `MarianMadridCumplimiento` y biblioteca canónica `MarianMadrid_RegistroFiscal` resueltos; DriveId coincide con el canónico del proyecto.
- Lectura del raíz: solo aparecen las raíces 01, 02, 03, 04, 06 y 08. Faltan 05 y 07 (404).
- RAW root bajo 08 contiene ocho carpetas de dominio vacías; RAW inventario bajo 06 contiene `Movimientos_Fuente` vacía. Las rutas `_QA_SINTETICO` previstas comprobadas devuelven 404.
- El permiso Graph delegado no demuestra el grant de aplicación `Sites.Selected: write`; falta VerifyOnly con ClientId real.
- No se hicieron escrituras. Estado: NO-GO para round-trip físico, cron, captura productiva y cierre Capa 3. Detalle: [verificación SharePoint en vivo y readiness](audits/2026-12-14-CAPA3-HITOS-4-5-READINESS.md).


## Wix CMS — comprobación real en solo lectura (2026-12-14)

- Sitio `Marian Madrid Peluquería y Estética`, siteId `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado Draft, Velo habilitado, última actualización visible 2026-12-09 16:28. No se demuestra que el HEAD Git de PR #1357 esté desplegado.
- API CMS devolvió 45 colecciones. `RawSourceOutbox` existe (revisión 19); `serialized` está cifrado; `payload` y metadatos no. ACL de colección insert/update/remove/read = ADMIN.
- También existen CitasF2, ControlOperativo, MovimientosCaja, RegistrosHorariosStaff y TransaccionesTPV.
- Corrige la afirmación histórica de que RawSourceOutbox faltaba: su existencia/esquema están confirmados, pero no su escritura efectiva en Runtime ni los registros/wiring/round-trip.
- No se modificó Wix CMS ni SharePoint. Readiness sigue NO-GO por deploy/secretos, productores, ACL Graph, estructura QA y replay. Detalle: [readiness Capa 3](audits/2026-12-14-CAPA3-HITOS-4-5-READINESS.md).


- Consulta CMS de `RawSourceOutbox` con `returnTotalCount=true`: total 0 registros; muestra vacía. La colección y su esquema existen, pero no hay eventos RAW almacenados. Consulta solo lectura, sin payloads ni escrituras.


## Integración Capa 3 — PR #1357 (2026-12-14)

- PR #1357 se marcó Ready for review y se integró por squash en `main` con commit `350cc5268fceaa59d7fdf084d97d701bf8da28a5`.
- El HEAD fusionado `f0d1421df64a3ca581207c067cd8224f338c970c` tenía los cuatro controles CI en `completed/success`: Backend run 8261, PowerShell syntax run 67, Documentation quality run 1037 y Secret scanning run 7514.
- La integración incorpora el worker RAW fail-closed, consola operativa, lock CAS/fencing, E2E offline y script `-VerifyOnly`. La fusión permite sincronizar la base de código con Wix para su validación, pero no acredita despliegue/sincronización Runtime.
- Invariantes preservados: `EXTERNAL_INTEGRATION_READ_ONLY=true`, `RAW_SOURCE_CAPTURE_MODE="disabled"`, núcleo AEAT intacto, sin escrituras Wix/SharePoint/Power Automate.
- NO-GO operativo sigue vigente para captura, cron con acceso, Graph delivery y round-trip físico. Persisten los pendientes de productores, replay seguro de cuarentena, permisos/árbol QA, secretos y Runtime.

## Frontera RAW best-effort — PR #1358

- PR #1358 se ha reconstruido sobre el nuevo `main`; comparación limpia: 2 commits ahead, 0 behind, 5 archivos.
- Incluye `dispatchRawSourceBestEffort`, tests de fallo síncrono/asíncrono/logger, integración del test en Layer 2 y checklist de secretos/permisos M365.
- La conexión de productores permanece pendiente: el contrato RAW usa dominios lógicos `bookings`, `tpv`, `labor` (no nombres de carpetas), `occurredAt` ISO-8601 string y payload JSON minimizado. El webmethod laboral sigue protegido por `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- No etiquetar eventos reales como `synthetic-qa` sin una separación Preview/producción verificable. No se cambia ningún gate.
- CI del HEAD inicial `745777f9bf899caf7d572f27d0bd22d0837f17bb`: Backend run 8264 fue cancelado al actualizarse la rama después de Layer 1 y Layer 2 SUCCESS; Documentation quality run 1040 SUCCESS y Secret scanning run 7517 SUCCESS. En el HEAD actualizado `c240f3042b983d361f92b1e1d8baeb8aedc9c919`, Backend run 8265 está en ejecución; Documentation quality run 1041 SUCCESS y Secret scanning run 7518 SUCCESS. Registrar el resultado final tras completar el workflow.


---

## Cierre de sesión — Capa 3 / PR #1358 (2026-12-14)

### Integración confirmada
- PR [#1358](https://github.com/nachoortegazgz/marianmadridz/pull/1358) integrada por squash en `main` tras completar el test offline del HEAD exacto `802d159f95a658457e0eb255d2e7752bda210ccd`.
- Commit de merge: `3239e85ddeac20a6ca50bff45d4c36c157ffc713`.
- Antes del merge: Backend offline quality gates run **8266 SUCCESS** (Layer 1, Layer 2, suite offline completa, pruebas P0, verificadores SDK y ESLint); Documentation quality run **1042 SUCCESS**; Secret scanning run **7519 SUCCESS**. PowerShell syntax no aplicaba a esta PR.
- npm audit y publicación del informe constaron como SKIPPED en el workflow; no se consideran verificados.
- La integración añade `dispatchRawSourceBestEffort`, que contiene fallos sync/async del writer y fallos del logger sin propagar errores al flujo comercial; diagnósticos limitados a código sanitizado y traceId. Añade pruebas de éxito, rechazo async, throw sync y logger fallido, integradas en Layer 2.
- Añade checklist de secretos Graph Wix y concesión Sites.Selected con rol mínimo write y preflight anti-duplicados.

### Estado técnico consolidado
- PR #1357 sigue integrada en `main` en `350cc5268fceaa59d7fdf084d97d701bf8da28a5`; PR #1358 añade la frontera best-effort.
- No se conectaron productores Bookings, TPV, cierre Z ni fichajes. Los contratos requieren dominios lógicos `bookings`, `tpv`, `labor`, `occurredAt` ISO-8601 con zona, payload minimizado y whitelist PII. No usar nombres de carpetas como sourceDomain.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` sigue bloqueando la persistencia de fichajes; no eludirlo.
- No hay aislamiento Preview/producción verificable que permita etiquetar eventos reales como `synthetic-qa` con seguridad.
- SharePoint: sitio/biblioteca canónicos identificados; lectura física de esta sesión encontró ausentes las raíces 05 y 07 y rutas QA comprobadas con 404. Grant app-only efectivo en el sitio canónico y token Runtime no acreditados.
- Wix: `RawSourceOutbox` existe, revisión 19, esquema consultado y cero elementos. La existencia de la colección no acredita productor conectado ni Runtime desplegado.
- No hay evidencia de read-back físico Graph SHA-256 ni prueba E2E externa.

### Invariantes y decisión operativa
- `EXTERNAL_INTEGRATION_READ_ONLY=true` y `RAW_SOURCE_CAPTURE_MODE="disabled"` permanecen sin cambios.
- No habilitar cron, productores, captura, Graph delivery ni escrituras externas.
- Núcleo AEAT intacto. No realizar mutaciones Wix, SharePoint o Power Automate.
- Capa 3 **no está completa**; estado operativo **NO-GO** para captura/entrega y producción.

### Siguiente sesión — secuencia ejecutable
1. Consultar CI post-merge del SHA `3239e85ddeac20a6ca50bff45d4c36c157ffc713`; distinguir backend, documentación, secret scanning y cualquier workflow no aplicable.
2. Revisar y reconciliar contratos auténticos en los bordes de Bookings V2, eCommerce Orders/Transactions, Cashier/TPV, cierre Z y fichajes. No inferir payloads ni emitir después de normalización cuando se exige captura RAW original.
3. Definir separación de entorno verificable Preview/Live y procedencia de fixture; añadir pruebas negativas que impidan captura productiva accidental.
4. Diseñar whitelist de campos por dominio, minimización PII, eventKey/idempotencyKey estable y timestamp ISO-8601 zonificado; probar sin activar writer.
5. Resolver la discrepancia del árbol SharePoint físico (raíces 05/07 ausentes) contra el mapa aprobado. No crear raíces ni carpetas QA sin autorización y revisión de ACL.
6. Verificar secretos en Wix Secrets Manager sin leer/imprimir valores y acreditar token app-only + Sites.Selected: write específicamente en el sitio canónico.
7. Ejecutar `Provision-MarianaMadridRawQaTree.ps1 -VerifyOnly` solo tras confirmar/corregir IDs y permisos; sigue siendo GET-only.
8. Validar Runtime/deploy Wix y correspondencia del código desplegado con SHA aprobado; después, solicitar autorización explícita para una prueba sintética aislada.
9. Solo tras gates, realizar insert/read-back sintético con idempotencia, checksum SHA-256, recibo inmutable y recuperación; documentar evidencias sanitizadas.
10. Implementar replay de cuarentena y cableado de productores por PR separadas, cada una con tests offline y revisión de seguridad. No activar cron ni transporte real como parte de esas PR.

**Nota de vigencia:** el punto de cierre anterior quedó supersedido por la reconciliación posterior de esta misma fecha, que incorpora el CI del HEAD actual y las PR abiertas. Consultar esa sección como corte vigente.


## Reconciliación documental posterior a PR #1358 — 2026-12-14

**Corte verificado:** `main` en `014df3556be64d4155601f5800be6eb8d32e492d`. Esta sección sustituye las previsiones anteriores que describían PR #1358 como pendiente o su CI post-merge como no consultado.

### Integración y CI de main
- PR [#1358](https://github.com/nachoortegazgz/marianmadridz/pull/1358) está fusionada. La frontera `dispatchRawSourceBestEffort` y sus pruebas están integradas; contiene fallos sync/async del writer y del logger sin propagar el error al flujo comercial.
- PR [#1357](https://github.com/nachoortegazgz/marianmadridz/pull/1357) está fusionada: worker/cron RAW fail-closed, consola operativa y verificación offline. La implementación no autoriza activar el cron ni la captura.
- CI observado en el HEAD actual de main: Backend offline quality gates SUCCESS ([run 49196846448](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49196846448)); Documentation quality SUCCESS ([run 49196846426](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49196846426)); Secret scanning SUCCESS ([run 49196846479](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49196846479)). Los workflows de pushes intermedios cancelados no sustituyen estos resultados del HEAD actual.
- Estos resultados acreditan exclusivamente CI offline/documental/secret scanning del SHA indicado. No existe aquí evidencia de Wix Runtime PASS, despliegue Velo, inserción CMS, escritura Graph, read-back SharePoint ni E2E externo.

### Cambios posteriores y PR abiertas
- PR [#1359](https://github.com/nachoortegazgz/marianmadridz/pull/1359) está abierta y modifica el hardening de diagnósticos del dispatcher. No forma parte de main ni se debe describir como integrada. Su CI offline y secret scanning se ejecutaron sobre su propia rama.
- PR [#1349](https://github.com/nachoortegazgz/marianmadridz/pull/1349) permanece abierta; sus cambios de autorización de colaboradores y contención del writer fiscal legacy no se consideran integrados. No trasladar sus contratos propuestos al estado de main hasta su merge.

### Estado real de Capa 3
- La abstracción best-effort, el worker fail-closed, el retry/refresh Graph y los tests offline relacionados están en main.
- El cableado de productores de dominio Bookings/TPV/Cierre Z/fichajes a captura RAW sigue pendiente. Tener dispatcher, worker o cron implementados no demuestra productores conectados.
- La lectura física SharePoint del 2026-12-14 sigue encontrando ausentes las raíces 05 y 07 y las rutas QA comprobadas; no se ha acreditado el grant app-only efectivo en el sitio canónico.
- Wix CMS confirmó la colección `RawSourceOutbox` existente, revisión 19 y cero registros. Esto no demuestra inserción desde Runtime ni correspondencia del código desplegado con main.
- Se mantienen `EXTERNAL_INTEGRATION_READ_ONLY=true`, `RAW_SOURCE_CAPTURE_MODE="disabled"` y `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`. No habilitar cron, productores, captura, Graph delivery ni escrituras externas.

### Próximos gates
1. Revisar PR #1359 y PR #1349 por separado, sin asumir su integración.
2. Completar el cableado de productores mediante PRs acotadas y pruebas offline negativas contra captura accidental.
3. Resolver ACL, grant Graph, árbol QA canónico y secretos sin exponer valores.
4. Acreditar despliegue/correspondencia Wix y Runtime con pruebas autorizadas; solo después, insert/read-back sintético y checksum.
5. Mantener RELEASE NO-GO hasta completar gates físicos, Runtime, fiscalidad y aceptación del propietario.


## Limpieza de deuda de identidad Staff/TPV — 2026-12-15

- Rama de mantenimiento: `chore/staff-bookings-debt-cleanup-20261215`, basada en `d33b9b6f436eaeb08b54aa00c7b870562fa1a6d3`.
- `src/backend/staff.js`: corregido el encabezado obsoleto que atribuía a `MapaStaff` el cruce `staffMemberId/resourceId/scheduleId`. El módulo consulta Wix Bookings Staff Members API y Contacts API; los roles funcionales se proyectan desde `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID` en configuración local. No se ha cambiado la lógica de identidad ni autorización.
- `docs/TPV-UNIFIED-FLOW.md`: reconciliada la descripción contradictoria de permisos `Permissions.Anyone` frente a `Permissions.SiteMember`. El contrato documenta el guard de colaborador Bookings y la limitación real: el rol funcional sigue siendo un mapa estático local, no un rol nativo Wix. Se aclara que `getTpvIdentityContext()` autentica USER/MEMBER, mientras que `resolveTpvContext()` aplica además el guard de colaborador.
- No se ha eliminado el mapa local de roles: los consumidores legacy de staff/jornada/caja todavía dependen de él y no se ha acreditado una API nativa Wix equivalente para esos roles. Tampoco se han borrado campos, registros ni la colección CMS `MapaStaff`; sus contratos fiscales/terceros y relaciones existentes quedan fuera de esta limpieza.
- Sin cambios en permisos Wix, CMS, datos, widgets, dimensiones iframe, integraciones externas ni runtime. Se preservan todos los gates: `RAW_SOURCE_CAPTURE_MODE="disabled"`, `EXTERNAL_INTEGRATION_READ_ONLY=true`, `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `RELEASE: NO-GO`.
- Validación pendiente: CI de la PR sobre el HEAD final. No se afirma prueba Wix Runtime/Preview ni despliegue.


## Addendum de cierre — 2026-12-15

El dossier vigente posterior a este corte está en [SESSION-CLOSEOUT.md](audits/2026-12-15-SESSION-CLOSEOUT.md). Prevalece sobre las previsiones anteriores de PR #1392 aún abierta/diferida: PR #1392 se integró en `6db1e5376d0d2b2d5cac05d6feba6f2cb7b745ee` después de que Gitleaks, Backend quality gates, Markdown local links y parse terminaran SUCCESS. La integración no ejecutó Graph VerifyOnly ni certificó permisos físicos.

También se integraron PR #1393 (merge `24d7dc8e9d203b3dd1f5513f6ec9491359de10cc`) y #1394 (merge `55c90e5c2852393c3995c8fae5b30addb6a1ddc3`). El workflow Wix Preview no se ha ejecutado. El sitio Wix permanece despublicado por solicitud expresa; la respuesta HTTP 200 de despublicación no acredita runtime ni sincronización de SHA. Los widgets HTML siguen bajo actualización manual del propietario.

**Estado final: RELEASE NO-GO.** No activar escrituras RAW/AEAT, cron ni publicar Wix. Pendientes: preflight Graph VerifyOnly, lectura física/ACL del sitio canónico, pruebas Wix Preview/Runtime y certificación del aislamiento AEAT.


## Confirmación de pagos de reservas — PR #1400

- `[Verificado en código]` `citasManager.confirmPayment` ya no importa ni invoca `cajas.web.js::registerBookingPayment`; conserva autenticación de miembro, rate limit por miembro, ownership, expansión F1/F2 y validación del pedido/importe Wix.
- `[Verificado en código]` La reparación de la proyección `CitasF2` delega en `events.js::reconcilePendingCitasPaymentProjectionInternal`. No se crea un segundo movimiento ni se escribe directamente el estado desde el WebMethod.
- `[CI ejecutada]` PR #1400: Layer 1 712 tests; Layer 2 505 tests; suite completa 1.553 tests, 0 fallos; `payment.status.guard` 6/6; SDK verifiers, ESLint y Secret scanning SUCCESS.
- `[No comprobado]` Wix Runtime/Preview, CMS read-back real, pagos/Bookings reales, cron de compensaciones y SIF/Veri*Factu. Release permanece **NO-GO**.

- `[Verificado en código]` `confirmPayment` ya no invoca `registerBookingPayment`; el reconciliador admite `PENDING_PAYMENT`/`PENDING_LEDGER` solo después de comprobar el pedido nativo y sus booking lines. No crea el movimiento fiscal.
- `[CI ejecutada]` PR #1401: Layer 1 712 tests; Layer 2 505 tests; suite completa 1.553 tests, 0 fallos; contratos de pago y fiscalidad, SDK verifiers, ESLint y Secret scanning SUCCESS.
- `[No comprobado]` Wix Runtime/Preview, CMS read-back real, webhook real, scheduled jobs, SIF/Veri*Factu. Release permanece **NO-GO**.


## Cierre T3 / T5 y auditoría de paridad desde Zona Marian — 2026-12-17

- PR [#1416](https://github.com/nachoortegazgz/marianmadridz/pull/1416) integrada por squash: `7ab328129ac9b388957aaaf38a86f0a98ce2b1e4`. Incluye preflight `-VerifyOnly` GET-only para las ocho raíces funcionales y prueba T5 sintética offline del transporte Graph create-only, read-back, SHA-256, verificador de paridad y recibo inmutable.
- La prueba T5 fallaba por un defecto en el fixture offline al extraer el nombre de archivo desde la URL Graph `root:/...:/content`; se corrigió el parser. En el HEAD final de PR #1416: Backend offline quality gates run `49940257443`, Secret scanning `49940257432` y SharePoint PowerShell syntax `49940257453`: los tres `SUCCESS`.
- La integración no constituye una carga física ni valida el tenant: no se ejecutó el workflow M365 app-only `-VerifyOnly`, no se realizó round-trip real y no se acreditó el grant Graph efectivo ni las rutas QA físicas.
- La WebMethod `verifyRawSourceParity` existente sigue limitada a `Permissions.SiteMember`, colaborador Staff y Marian Manager, con rate limit y verificación Graph GET-only. PR [#1418](https://github.com/nachoortegazgz/marianmadridz/pull/1418) integrada por squash: `d4b89eef1b971c4344bcdf1c867a10a572466eb9`. Conecta `RAW_PARITY` al controlador y añade el botón de auditoría en `#htmlAdmin.txt`; el bridge conserva protocolo v1, nonce y bridgeId. Contrato offline de controlador/widget incluido en Layer 2. CI exacto de PR: Backend `49940897530`, Documentation `49940897482`, Secret scanning `49940897522` — los tres `SUCCESS`.
- Estado de gates: `RAW_SOURCE_CAPTURE_MODE="disabled"`; `EXTERNAL_INTEGRATION_READ_ONLY=true`; `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`; `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false`; `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`. No se alteró el núcleo AEAT. **RELEASE: NO-GO**.
- Siguientes acciones externas necesarias: sincronizar el código Velo y el HTML en Wix Editor; ejecutar Preview autenticado sin escrituras comerciales; configurar y ejecutar el workflow M365 Readonly Preflight con sus secretos/certificado protegidos y conservar el artefacto de informe. Permanecen además pendientes el cableado RAW de productores restantes, pruebas Playwright autenticadas, colecciones/mapeo AEAT y aceptación Runtime/fiscal completa.

- **HEAD main tras cierre de Zona Marian:** `d4b89eef1b971c4344bcdf1c867a10a572466eb9` (squash PR #1418). Los checks de PR #1418 terminaron SUCCESS en su HEAD exacto; no se atribuyen resultados post-merge que no estén disponibles.


## Lectura física delegada SharePoint — 2026-12-17 (solo lectura)

- Conector delegado Primary pudo resolver el sitio `MarianMadridCumplimiento` y enumerar tres bibliotecas. La biblioteca canónica `MarianMadrid_RegistroFiscal` coincide con el Drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B` y el List ID registrado.
- Lectura del root confirmó las ocho raíces funcionales: 01 Facturación emitida, 02 Facturación recibida, 03 Cierres Z, 04 Libros AEAT, 05 Paquetes Gestoría, 06 Inventario, 07 Laboral y 08 Auditoría. Esta evidencia confirma solo las raíces, no todos sus subárboles.
- El árbol QA está incompleto/inconsistente: `08_Auditoria_y_Trazabilidad/_QA_SINTETICO/01_Fuentes_Atomicas_Raw` existe con diez dominios, pero usa nombres históricos `03_TPV_Ventas`, `04_Pagos` y `07_Facturas_AEAT`, que no coinciden con el router actual `03_Pagos_Transacciones`, `04_TPV`, `07_Facturas`. Las consultas exactas `06_Inventario_y_Stock/_QA_SINTETICO` y `07_Laboral_RD8_2019/_QA_SINTETICO` devuelven 404. Existen las carpetas RAW no-QA `06/03_Fuentes_Atomicas_Raw` y `07/01_Fuentes_Atomicas_Raw`.
- Se leyeron permisos efectivos de raíces seleccionadas. La herencia y las concesiones difieren por raíz; algunas lecturas devuelven entradas `existingAccess` sin principal explícito. No se modificó ninguna ACL. No se considera probado el grant app-only `Sites.Selected` de la identidad de Wix: la lectura delegada no sustituye al workflow protegido con certificado.
- Conclusión: **las ocho raíces existen; el preflight RAW mensual NO está aprobado**. No ejecutar captura ni entrega. Antes de aprovisionar, reconciliar las rutas físicas con el router y utilizar el workflow/script con el Drive ID exacto; no crear carpetas por un conector de destino basado solo en site path.
- Mantener `RAW_SOURCE_CAPTURE_MODE="disabled"`, `EXTERNAL_INTEGRATION_READ_ONLY=true`, los writers AEAT/TPV/laboral deshabilitados y **RELEASE: NO-GO**.



## Reconciliación fiscal de repositorio — 2026-12-17

Auditoría estática de `main` tras PR #1420: existe el resolver `getFiscalIssuerConfig` en `src/backend/secretAccess.js`, pero la adopción no es global. `eventLog.js` y `fiscalAggregator.web.js` siguen leyendo `MapaStaff::CONFIG_SISTEMA_FISCAL`; `events.js` sigue leyendo `FISCAL_NIF_EMISOR` y usa un nombre de emisor fijo; `cajas.web.js` mantiene consumidores legacy. Las series F1/F2 están validadas por el resolver, pero su propagación a todos los numeradores no está probada. No eliminar secretos ni migrar writers sin call graph y pruebas de equivalencia.

La documentación del snapshot fiscal se ha corregido para distinguir contrato objetivo de adopción real. La checklist conserva estas migraciones como pendientes de repositorio. No se modificaron módulos criptográficos AEAT, datos CMS, secretos almacenados, permisos externos ni ejecución Wix/SharePoint/Power Automate.

**Gates sin cambio:** `RAW_SOURCE_CAPTURE_MODE="disabled"`; `EXTERNAL_INTEGRATION_READ_ONLY=true`; `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`; `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false`; **RELEASE: NO-GO**.


## Automatización protegida de aprovisionamiento QA M365 — PR #1423 fusionada

La PR #1423 está fusionada en `main` (`19f2b691eb5bbb94a037ac472d377284c00faec3`). El workflow manual `.github/workflows/m365-sharepoint-qa-provision.yml`. Separa expresamente la verificación GET-only del aprovisionamiento de carpetas vacías: requiere Environment `m365-qa-provision` con aprobación, confirmación literal `PROVISION_QA_TREE_ONLY`, certificado app-only administrativo distinto de Wix y comprobación del Drive ID canónico y del grant Wix `Sites.Selected: write`. El script solo crea carpetas bajo raíces existentes 06/07/08; no crea raíces, no sube documentos, no modifica ACL ni habilita captura.

El contrato offline de seguridad en Layer 2 pasó. El workflow aún no se ha ejecutado en GitHub Actions y el Environment/secretos protegidos deben configurarse en el repositorio. La creación física de carpetas no se declara realizada.


## TPV USER/MEMBER identity authorization — PR #1425 fusionada

PR #1425 quedó fusionada por squash en `main` con SHA `c63b4a0d49dc4844ea795af9ba3977ab9943b712`. Reaplica el cambio funcional de la antigua PR #1397 con historial lineal. `getTpvIdentityContext` distinguishes USER and MEMBER token subjects; MEMBER must match current memberId plus contactId of a CONNECTED Bookings Staff record, while USER must match the CONNECTED Bookings Staff wixUserId. Ambiguous duplicate mappings fail closed. TPV WebMethods use `Permissions.Anyone` only as the transport layer needed to receive both token types; each business operation remains protected by `requireTpvStaffCollaboratorAccess` and manager-only actions by `requireTpvMarianManager`. Legacy non-TPV staff guards remain unchanged.

Los checks de PR en el HEAD exacto `ad7fe5ae82758ed6adce3fe68c030aa275f65189` terminaron SUCCESS: Backend `49944255730`, Documentation `49944255692`, Secret scanning `49944255773` (Layer 1, Layer 2, suite completa y ESLint incluidos). El CI post-merge de `main` está en curso al redactar esta actualización. Wix Runtime USER/MEMBER authentication remains a separate acceptance gate. Do not treat this as a production release.


## SharePoint ACL delegated readback — 2026-12-17

Se consultaron permisos en las ocho raíces mediante Graph delegado, usando las dos conexiones:

- `Primary` (`marian@marianmadrid.onmicrosoft.com`): Graph devuelve una entrada `existingAccess` con `read` en cada una de las ocho raíces.
- `ADMIN` (`admin@marianmadrid.es`): Graph devuelve una entrada adicional `owner` con principal no expandido en cada raíz.
- Todas las raíces: `Propietarios Marian Madrid - Archivo de Cumplimiento` con `owner`.
- 01–04 y 06: `Integrantes de la Marian Madrid - Archivo de Cumplimiento` con `write`, y `Visitantes de la Marian Madrid - Archivo de Cumplimiento` con `read`.
- 08: `Integrantes de la Marian Madrid - Archivo de Cumplimiento` solo con `read`; no se observó entrada explícita de `write` ni grupo Visitantes.
- 05 y 07: no se observó entrada explícita para Integrantes ni Visitantes.

Esto evidencia que la conexión Primary tiene `read` visible a nivel de carpeta mientras ADMIN recibe `owner`; no se modifica ACL porque la identidad y el alcance esperado de escritura de `marian@` deben conciliarse con la política de mínima atribución. No ampliar permisos por inferencia: aprobar antes el mapa de roles previsto para 05/07/08 y la separación gestor/fuentes/derivados. La lectura delegada tampoco demuestra el grant app-only Wix `Sites.Selected`. Power Automate PA-01…PA-05 no se inspeccionó ni modificó; las integraciones conectadas no exponen administración/ejecución de Power Automate en esta sesión.


## Power Automate — inventario read-only preparado

Se añade `scripts/m365/Export-PowerAutomateInventory.ps1` para el entorno default de Power Platform. Usa inicio de sesión interactivo MFA y cmdlets oficiales `Get-AdminPowerAppEnvironment`, `Get-AdminFlow`, `Get-AdminFlowOwnerRole` y `Get-AdminPowerAppConnection`; exporta solo metadatos/roles/conexiones permitidos, nunca definiciones ni secretos, y no cambia estados, propietarios, conexiones o ACL. Contrato offline registrado en Layer 2. El script no se ha ejecutado en el tenant; PA-01…PA-05 siguen pendientes de inventario y revisión manual de triggers/acciones.
