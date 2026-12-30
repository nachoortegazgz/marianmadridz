# Revalidación de ejecución — 2026-12-30

> Snapshot del baseline de aplicación `602e89e1ee5fd1d6770a95005022a00401c40dba`, previo al PR documental #2270 (integrado después como `d5a6929ee08a9d2047a735d4dfcddae99873a233`). Es una evidencia fechada, no un puntero al HEAD vivo. Resolver siempre `main` y sus checks directamente en GitHub.

## Alcance

Continuación del trabajo P0/P1 del proyecto Marian Madrid sobre GitHub, Wix Editor clásico/Velo, Wix Automations V2, Wix CMS y Wix Bookings V2. Consultas de tenant fueron read-only; cambios de código se hicieron exclusivamente mediante PR. No se publicaron cambios Wix ni se escribieron datos CMS.

## GitHub y CI

HEAD final al corte: `602e89e1ee5fd1d6770a95005022a00401c40dba`, rama main, 0 PR abiertas.

- [PR #2265](https://github.com/nachoortegazgz/marianmadridz/pull/2265): Cart V2 abandonado deja de cancelar reservas por estado NOT_PAID puntual. CI PR Backend/Wix guards PASS; 854 Layer 1, 431 Layer 2, 114 unit tests.
- [PR #2267](https://github.com/nachoortegazgz/marianmadridz/pull/2267): retirada de ConfirmOrDeclineBooking del flujo eCommerce y alerta de lifecycle F2. CI PR Backend/Wix guards PASS; tests de eventos y recuperación actualizados.
- [PR #2269](https://github.com/nachoortegazgz/marianmadridz/pull/2269): js-yaml 4.3.2→4.3.3 y npm audit habilitado en PR.
- CI post-merge main [52858315877](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52858315877): SUCCESS sobre SHA 602e89e. Layer 1 62 suites/854 pass; Layer 2 42 suites/431 pass; npm test 114 pass; npm ci, Wix SDK contract checks y ESLint PASS.
- NPM audit artefacto del run: 0 high, 0 critical, 7 moderate. El HIGH GHSA-2xrw-5p2q-h55j en js-yaml 4.3.2 se elimina con 4.3.3. Persisten moderados i18next 25.10.10; 26.3.4 no está dentro de los rangos ^25.x de los paquetes Wix. Issue #1931.
- Branch protection: rulesets `[]`; endpoint branch protection HTTP 403. No se pudo crear ni verificar protección; issue #210.

## Wix Editor

GetSiteContext: Draft, Wix Editor clásico, Velo enabled, plan Premium, Europe. El propietario confirma conexión a `nachoortegazgz/marianmadridz`, `origin/main`, con sincronización automática. La API no expone repo/commit del panel Git Integration ni estado de HTML Components. No se pulsó Connect/Disconnect, no se publicó y no se desplegó. Falta read-back visual de cinco HTML Components y cuatro Custom Embeds.

## Wix Automations V2

Query + Get individual: 166 automatizaciones; 12 ACTIVE, 154 INACTIVE. Las 12 activas son 10 PREINSTALLED y 2 APPLICATION de notificación de formularios a colaboradores. Siete PREINSTALLED tienen `disableStatusChange=true`. Las dos tareas programadas Agent Maker revisadas previamente siguen INACTIVE. No se disparó ninguna automatización, formulario, email ni trigger. Run history/instrucciones completas no están disponibles en la lectura; issue #520.

## Members y CMS

Solo se leyeron esquemas y datos allowlisted; no valores personales ni contacto.

- `Members/FullData` y `Members/PublicData`: read=ANYONE; incluyen campos sensibles/personalizados como dirección, loginEmail, teléfono, fecha de nacimiento, alergias/medicación, check-in ID y preferencias.
- `Members/PrivateMembersData`: read=SITE_MEMBER_AUTHOR.
- Las ACL de colecciones Wix App son fijas. Corregir privacidad de campos en Dashboard → Site Members → Manage Member Info; no borrar registros ni campos maestros. Issue #2254.
- `CajaActual`: 0 filas.
- `MovimientosCaja`: 1 fila sintética QA de 25 EUR, `recordNature=qa-evidence`, `environment=synthetic`, `recordSource=qa`, `projectionStatus=not-projected`, AEAT aislado.
- `ControlOperativo`: 169 filas. 5 compensaciones CANCEL_BOOKING/COMPLETED; 0 PENDING_RECOVERY; no se encuentran filas FISCAL_LEDGER en la lectura actual. Tres filas fiscales descritas en evidencia histórica ya no aparecen; causa no determinada. Issue #416.
- WEBHOOK_CLAIM: 29 filas; 27 COMPLETED y 2 FAILED_RETRYABLE (BOOKING_CANCELED y BOOKING_CREATED, HANDLER_FAILED, un intento, 2026-12-24). No se hizo replay. Issue #290.

## Bookings V2 y CitasF2

- CitasF2: 18 filas; 13 CONFIRMED, 5 CANCELED.
- Las 18 se compararon con Bookings Reader V2: 0 discrepancias de estado.
- Las cinco proyecciones CANCELED tienen marker BOOKING_CANCELED correspondiente.
- Inventario nativo paginado: 394 reservas; 379 CANCELED, 13 CONFIRMED, 2 CREATED con `demo=true`. Las 13 CONFIRMED están proyectadas; las dos CREATED demo no se proyectaron ni modificaron. No se observan reservas activas no-demo sin proyección.
- Tres parejas DUAL_F1/DUAL_F2 observadas son PRESENCIAL y nativamente CONFIRMED; F2 aparece noFee. No demuestran checkout online y no están marcadas PRUEBA.
- Issue #523 cerrada por read-back actual completo. No se ejecutó cron ni writers.

## Correcciones de código

### Cart V2 abandonado (#1204)
La lectura puntual NOT_PAID no demuestra que un intento de pago en curso no pueda liquidarse después. El cron ya no cancela F1/F2 ante esa ambigüedad; deja alerta deduplicada `PAYMENT_SETTLEMENT_FINALITY_UNVERIFIED`. Runtime/pago tardío sigue pendiente.

### F2 online (#1210)
Wix prohíbe Confirm Booking / Confirm Or Decline Booking en Wix eCommerce checkout. El handler ya no llama a `confirmOrDeclineBookingElevated`; lee el estado nativo y alerta si F2 no está CONFIRMED. No se inventa otra vía; F2 puede seguir CREATED y no bloquear disponibilidad. Online dual sigue NO-GO.

## Invariantes revalidados en main

- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.
- `PRODUCTION_APPROVED=false`; allowed environment `TEST_EXTERNAL`.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`.
- `EXECUTION_TRACES_SYNC_ENABLED=false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- No se tocaron AEAT, pagos reales, CMS writes, Members, ACL, secretos, jobs, automatizaciones restantes, SharePoint writers, permisos ni publicación.

## Bloqueos y siguiente acción

P0: #1212 checkout Bookings no productivo; #1210 F2 online; #1204 pago tardío Runtime; #525 CajaActual/concurrencia; #416 compensaciones/caja; #290 claims; #520 automations.
P1: #2254 privacidad Members; #2255 visual read-back GitHub/Wix; #210 branch protection; #1616 RBAC TPV Runtime; #2236 My Bookings F1-only.
P2: #1931 i18next/Wix SDK moderate; #1918 persistencia/retry Runtime.

RELEASE permanece NO-GO. Para continuar se necesita una vía no productiva oficial para Bookings checkout, privacidad de Members ajustada por el propietario en Dashboard, permisos admin para rulesets y Runtime autenticado aislado. No crear registros ni reservas de prueba en el tenant actual sin marcador PRUEBA y autorización específica.
