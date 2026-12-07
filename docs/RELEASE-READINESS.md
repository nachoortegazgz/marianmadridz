# Release readiness — Marian Madrid

**Corte:** 2026-12-07  
**HEAD main:** `8806d0e394e42757923159a8f7b64637a8734ed1`  
**Candidata:** PR #999, rama `fix/release-candidate-current-main-20261207`  
**Veredicto:** **NO-GO comercial**.

## 1. Estado de aceptación

| Dominio | Estado probado | Pendiente para cerrar |
|---|---|---|
| CI offline baseline | SUCCESS: 120 suites / 1.084 PASS / 0 FAIL en SHA `a0041d8...` | Repetir batería tras el guard POS añadido a `crons.js` y su nuevo test |
| SDK Cart V2 / Order Transactions / TPV | SUCCESS en run 47812807958 | Repetir en el SHA candidato actual |
| ESLint | SUCCESS en run 47812807958 | Repetir en el SHA candidato actual |
| Secret scanning | SUCCESS en run 47812807905 | Mantener verde en el SHA de release |
| Wix CLI Preview | RETIRADO; workflow eliminado de `main` en `8806d0e` | No reintroducir |
| Smoke sitio publicado | Workflow read-only sin trigger PR | No ejecutado; se reserva para post-merge/manual |
| Bookings V2 | Contratos offline existentes | E2E publicado, reservas simples/duales, gap, cancelación, reprogramación y read-back |
| TPV / caja | Contratos offline existentes | Apertura, venta, pagos, movimientos, X/Z, devoluciones, conciliación y read-back |
| #416 | Snapshot CMS + Orders + Transactions + Bookings completado read-only | Disposición auditable de tres compensaciones y reconciliación CitasF2 |
| SharePoint | Corrección de rutas y conflicto Graph en candidata | Permiso Graph write, clasificación/metadatos, upload y read-back/checksum |
| Fiscal / SIF / Veri*Factu | No aceptado ni habilitado | Contrato fiscal, configuración, vectores BOE/AEAT y validación profesional |
| Hardware | No comprobado | Impresora, cajón y terminal compatibles probados físicamente |

## 2. Evidencia CI

[Ejecutado en GitHub Actions] Run [47812807958](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47812807958), SHA `a0041d892af1f7b6e2b15b76d43998d8d0f1447b`:
- Layer 1: 40 suites / 538 PASS / 0 FAIL.
- Layer 2: 18 suites / 295 PASS / 0 FAIL.
- Suite completa: 120 suites / 1.084 PASS / 0 FAIL.
- SDK Cart V2, Order Transactions y TPV: SUCCESS.
- ESLint: SUCCESS.

[Ejecutado en GitHub Actions] Secret scanning [run 47812807905](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47812807905): SUCCESS.

**Laguna actual:** la candidata #999 añade una revalidación de `order.channelInfo.type` para bloquear la recuperación automática de pedidos POS y un test `CRON-FISCAL-RECOVERY-05`. Esa nueva regresión aún no dispone de una ejecución CI verde. La última ejecución #999 falló en una aserción de test Z que aún esperaba el workflow Preview ya eliminado; se corrigió para comprobar su ausencia. Nueva ejecución pendiente.

## 3. Política de Runtime vigente

- Wix CLI Preview y su controlador PTY están retirados. No ejecutar `wix preview` ni `wix publish`.
- Las PR ejecutan solo tests offline, verificadores SDK, ESLint y secret scanning. `npm audit` online se omite en eventos PR.
- `wix-published-site-runtime.yml` no tiene trigger `pull_request`; su smoke es read-only y se reserva para push a main o despacho manual autorizado.
- El smoke público no equivale a E2E autenticado, persistencia CMS ni aceptación funcional de TPV/Bookings.
- Runbook activo: [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).

## 4. G1 — estado real de #416

El titular confirmó #10032/#10033 como pedidos sintéticos de QA en la auditoría 2026-11-23. Wix devuelve `demo=false`, canal POS, métodos `Cash` / `Other Payment Method` y `providerTransactionId=null`; esto no acredita settlement bancario.

- #10032: PAID 92,45 EUR, sin refund, composición mixta (dos productos + un servicio Bookings); recuperación MANUAL / UNSUPPORTED_ORDER_COMPOSITION.
- #10033: FULLY_REFUNDED 18,15 EUR; refund Wix SUCCEEDED; compensación espera ledger original.
- Ambos bookings: CANCELED / PAID; espejo CitasF2: CONFIRMED / PENDING_LEDGER / 0 EUR.
- Tres filas ControlOperativo permanecen PENDING_RECOVERY, attempts 0.
- MovimientosCaja y TransaccionesTPV vacías; ledger productivo ausente; caja singleton PRUEBA/OPEN con 0 importes.

No ejecutar replays, writers fiscales, movimientos, devoluciones, cierres Z ni cambios de Booking/CitasF2. La disposición de esas filas debe ser trazable y conservar el carácter sintético QA.

## 5. Secuencia de cierre

1. **G0 offline:** ejecutar batería completa sobre el SHA actual de #999; corregir fallos y repetir.
2. **G1 integridad QA:** resolver las tres compensaciones sin ledger productivo y reconciliar Booking V2/CitasF2 mediante writer canónico/read-back autorizado.
3. **G2 Bookings/TPV:** completar tests offline y después E2E en el sitio publicado QA con efectos externos aislados.
4. **G3 SharePoint:** grant Graph efectivo, clasificación, metadatos, upload, read-back y checksum.
5. **G4 fiscalidad:** SIF/Veri*Factu y facturación según fuentes oficiales y validación profesional.
6. **G5 hardware:** impresora, cajón y terminal físicos.
7. Emitir GO técnico, operativo y fiscal por separado.

## 6. Reglas de decisión

- No fusionar por `mergeable=true`; exigir salida CI del SHA candidato exacto.
- No ejecutar smoke online ni operaciones Runtime en PR.
- No usar escrituras directas CMS para reconciliar caja, reservas o ledger.
- No confundir pagos Wix POS/manuales con captura PSP real.
- No declarar SharePoint conectado por consentimiento Entra o por existencia de adaptador.
- No declarar SIF/Veri*Factu conforme por tener una bandera o módulo aislado.
- No declarar GO comercial hasta cerrar los gates técnicos, operativos y fiscales aplicables.

**Checklist:** [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md).  
**Plan de hitos:** [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md).  
**Estado actual:** [STATE-NOW](STATE-NOW.md).
