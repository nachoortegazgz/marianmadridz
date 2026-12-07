# Release readiness — Marian Madrid

**Corte:** 2026-12-07 08:05 Europe/Madrid  
**HEAD de main observado:** `699182358488e32badb62b3b9c8fb34a706a44ad`  
**Veredicto:** **NO-GO comercial**.

## 1. Matriz de aceptación

| Dominio | Estado probado | Gate para cerrar |
|---|---|---|
| CI offline | FAILURE en HEAD actual: 118 suites / 1.097 PASS / 1 FAIL | Corregir `wix.preview.workflow.contract.test.mjs` y conseguir suite completa verde |
| Secret scanning | SUCCESS en run 47762878994 | Mantener verde en el SHA de release |
| Wix CLI | Login SUCCESS en run histórico 47689709687; HEAD actual no llega al login | Recuperar preflight PTY y repetir autenticación sobre SHA integrado |
| Wix Preview | FAILURE histórico `PUBLISH_PIPELINE_TASK_NOT_FOUND`; HEAD actual bloqueado antes de CLI | Crear Preview real desde SHA exacto y obtener URL Wix Preview |
| Playwright | No ejecutado en HEAD actual | Storage state autenticado, browser launch, bridge y smoke read-only |
| GitHub ↔ Wix | Checkout exacto de GitHub verificado en workflow histórico | Fingerprint del código instalado/guardado en Wix Editor y reconciliación con SHA |
| Bookings V2 | Correcciones integradas en main | E2E simple/dual, gap, cancelación, reprogramación, calendario y read-back |
| TPV / caja | Contratos de pagos parciales, Cierre Z y recuperación integrados | Apertura, venta, pagos, movimientos, X/Z, devoluciones, conciliación y read-back Runtime |
| #416 | Pendiente | Relectura CMS, resolución de compensaciones/proyecciones y reconciliación canónica |
| #972 | Pendiente | Clasificar pedidos históricos y resolver discrepancia Wix Payments/Order #10001 sin contaminar ledger |
| Capa 3 | Sitio/biblioteca identificados; permiso Graph write y Runtime no acreditados | Grant Sites.Selected específico, secretos correctos, upload, metadatos, read-back y checksum |
| Fiscal / SIF / Veri*Factu | No aceptado ni habilitado | Contrato fiscal, configuración, vectores BOE/AEAT y validación profesional |
| Hardware | No comprobado | Impresora, cajón y terminal compatibles probados físicamente |

## 2. Runs del HEAD actual

- [Backend offline quality gates — FAILURE](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47762879040): 118 suites, 1.097 PASS, 1 FAIL; suite `wix.preview.workflow.contract.test.mjs` (25 tests, 24 PASS, 1 FAIL).
- [Wix Runtime E2E — FAILURE](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47762878890): falla en `Validate runtime runner and PTY controller`; no alcanza login CLI, Preview ni Playwright.
- [Secret scanning — SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47762878994).

En PR #980, run [47768130567](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47768130567), el self-test falla en `highlighted_source(clean_ansi_publish_selector) == "remote"`. Esta PR no está lista para fusionar.

## 3. Secuencia obligatoria de gates

1. **G0 — CI/PTY:** test unitario del parser, self-test PTY y workflow contract pasan; Backend quality gates y secret scan SUCCESS en el mismo SHA.
2. **G1 — Preview:** autenticación Wix CLI, selección explícita de fuente, confirmación visible del inicio de despliegue y URL Preview verificada. Sin fallback al dominio publicado.
3. **G2 — Playwright read-only:** sesión privada válida, browser instalado, autenticación, smoke site-wide, bridge y lecturas CMS sin escrituras.
4. **G3 — Estado y reconciliación:** snapshot CMS actual; resolver #416 por writers canónicos; read-back y evidencia por operación.
5. **G4 — Bookings/TPV:** pruebas por sublotes, identidad QA, marcador, `testRunId`, `traceId`, SHA, control de automatizaciones y efectos externos, conciliación completa.
6. **G5 — Capa 3:** grant Graph efectivo, clasificación de exportación, mapeo Choice, carga y read-back/checksum reales.
7. **G6 — Fiscalidad:** aceptación SIF/Veri*Factu y facturación según fuentes oficiales y validación profesional.
8. **G7 — Operación física y aceptación:** hardware, regresión integral, evidencia y decisión técnica/operativa/fiscal separadas.

## 4. Addendum de evidencia — 2026-12-07

- [Backend offline quality gates — SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47812807958), SHA `a0041d892af1f7b6e2b15b76d43998d8d0f1447b`: Layer 1 40/538/0; Layer 2 18/295/0; suite completa 120/1.084/0.
- SDK Cart V2, Order Transactions y TPV: SUCCESS; ESLint: SUCCESS.
- [Secret scanning — SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47812807905).
- Wix CLI Preview Runtime: SKIPPED por diseño. No se ejecutó Runtime publicado ni operaciones externas.

## 5. Reglas de decisión

- No fusionar PR #980 ni #979 con checks fallidos.
- No ejecutar E2E contra el dominio publicado como sustituto de un Preview fallido.
- No ejecutar writers antes del read-only y del snapshot actual.
- No usar escrituras directas CMS para reconciliar caja, reservas o ledger.
- No confundir pagos Wix offline/manuales con captura PSP real.
- No declarar SharePoint conectado por consentimiento Entra o por existencia de adaptador.
- No declarar SIF/Veri*Factu conforme por tener una bandera o un módulo aislado.
- No declarar GO comercial hasta cerrar los gates técnicos, operativos y fiscales aplicables.

**Runbook:** [WIX-RUNTIME-E2E-RUNBOOK](WIX-RUNTIME-E2E-RUNBOOK.md).  
**Checklist operativa:** [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md).  
**Plan de hitos:** [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md).

**Decisión vigente: NO-GO comercial.**


---

## Addendum vigente — 2026-12-07

**Decisión actual:** NO-GO comercial. Wix Preview queda fuera del plan por instrucción del propietario. La verificación online de PR y el smoke publicado no forman parte del gate de aceptación de cambios.

| Gate | Estado actual |
|---|---|
| CI offline candidata #994 | SUCCESS en run 47812807958: Layer 1 538/0; Layer 2 295/0; suite completa 120 suites / 1.084 PASS / 0 FAIL; SDK checks y ESLint SUCCESS |
| Candidata consolidada #994 | Draft; 9 archivos modificados/añadidos; tests de ese HEAD no ejecutados |
| Contratos Preview heredados | Sustituidos en candidata por contratos de job deshabilitado y smoke publicado |
| SharePoint | Corrección de rutas y conflicto Graph en candidata; tests no ejecutados; permiso/write/read-back pendientes |
| Runtime publicado | Workflow sin trigger PR; smoke read-only no ejecutado y no requerido para aceptar PR |
| #416 | Snapshot actual completado; titular confirmó #10032/#10033 QA sintético; quedan disposición de compensaciones y reconciliación CitasF2 |
| Bookings/TPV | Tests offline por ejecutar en candidata; Runtime y read-back no comprobados |
| Fiscal/SIF/Veri*Factu | No aceptado |
| Hardware | No comprobado |

### Secuencia de aceptación

1. [x] Ejecutado en #994: `npm ci`, Layer 1, Layer 2, `npm test`, verificadores SDK y ESLint; salida verde en run 47812807958.
2. Corregir cada fallo y repetir hasta obtener salida literal sin errores.
3. Mantener fuera de PR el Runtime publicado, Wix Preview y toda escritura externa.
4. Releer CMS para #416 antes de cualquier reconciliación.
5. Completar Bookings/TPV, SharePoint Runtime, fiscalidad y hardware en gates separados.

No trasladar PASS de `a409d2f...` a #994. No fusionar por `mergeable=true`. No declarar GO comercial por CI offline.


### G1 — evidencia read-only #416 (2026-12-07)

- Snapshot actual CMS y cross-check Wix Orders/Transactions/Bookings completados sin escrituras.
- #10032: `demo=false`, `PAID` 92,45 EUR, sin refund, pedido mixto.
- #10033: `demo=false`, `FULLY_REFUNDED` 18,15 EUR, refund `SUCCEEDED`.
- Ambos bookings: `CANCELED` / `PAID`; espejo `CitasF2` aún `CONFIRMED` / `PENDING_LEDGER`.
- CajaActual: `PRUEBA` / `OPEN`, 0 importes; MovimientosCaja y TransaccionesTPV vacías.
- Tres compensaciones PENDING_RECOVERY, attempts 0; ledger productivo ausente.

**G1 snapshot: completado. G1 reconciliation: bloqueado por tres filas PENDING_RECOVERY sin disposición terminal y divergencia Booking V2/CitasF2.** El titular ya confirmó #10032/#10033 como QA sintético; Wix devuelve channel POS, métodos Cash/Other Payment Method y `providerTransactionId=null`. El cron incorpora revalidación del canal POS antes de replay; test offline pendiente. No ejecutar writers ni efectos económicos. Issue [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416).
