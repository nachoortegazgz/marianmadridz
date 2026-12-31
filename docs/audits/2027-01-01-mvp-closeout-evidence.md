# Cierre técnico del MVP — evidencia y bloqueos pendientes

**Corte:** 2027-01-01  
**Rama base verificada:** `main` @ `eb59516f1a4d03954ae772b4a265bfadfe68e52b`  
**Decisión:** **NO-GO para lanzamiento comercial en Wix Runtime**. El código y CI offline están consolidados; la aceptación de tenant/runtime, integridad operativa y privacidad no está acreditada. Este documento evita convertir pruebas offline en una afirmación de E2E real.

## 1. Estado de repositorio y CI

- PR abiertas en el repositorio: 0 en la consulta del corte.
- Workflow `Backend offline quality gates — push — main`: run [53028903878](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53028903878), `completed/success`.
- Workflow `Documentation quality`: run [53028903834](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53028903834), `completed/success`.
- La revalidación AEAT efímera anterior está integrada en main: HMAC, nonce/replay, idempotencia, PostgreSQL y worker fail-closed sin certificado mTLS. No prueba Wix Runtime, mTLS válido ni comunicación con AEAT.
- `main.protected=false` en la última comprobación documentada. El conector carece de permiso de administración para cambiar/leer la protección; required checks siguen sin garantizarse.

## 2. Contrato de pagos TPV — aclaración necesaria

La lectura de `src/backend/tpv/tpvValidation.js`, `src/backend/tpv/tpvSalePreparationCore.js`, `src/public/tpvPageController.js` y `docs/TPV-UNIFIED-FLOW.md` confirma:

- V1 admite `EFECTIVO`, `TARJETA` y `BIZUM`.
- La creación de una venta admite un solo medio por petición. Un array con varios medios se rechaza intencionadamente con `TPV_PAYMENT_BATCH_UNSUPPORTED`; no se debe eliminar este guard ni añadir un test de batch multimedio sin rediseñar contrato, ledger, caja, idempotencia y conciliación.
- El flujo previsto de pago fraccionado es **secuencial**: una venta/pedido Wix, primer parcial y sucesivos cobros de un medio cada uno mediante `registrarCobroVentaPendiente` / `orderTransactions.addPayments`. Cada parcial tiene intent, referencia, movimiento ledger y auditoría propios; el pedido permanece parcialmente pagado hasta completar el total.
- Para TARJETA/BIZUM se exige referencia y confirmación declarada por el operador. No equivale a autorización o liquidación técnica del PSP. No se almacenan datos de tarjeta.
- El contrato está implementado en código/documentación y tiene cobertura offline histórica; **no existe evidencia de aceptación Wix Runtime** para el flujo completo de 30 EUR efectivo + 50 EUR tarjeta + 20 EUR Bizum, reintentos, fallos intermedios, read-back y saldo cero. No declarar el flujo E2E aceptado hasta probarlo en entorno aislado.

## 3. Bloqueos P0 que impiden declarar SUCCESS de producto

### P0 — #1640: release MVP Comercial Hito 1

Permanece abierto. Requiere, entre otros:

- Caja: bootstrap y concurrencia de `CAJA_PRINCIPAL`, apertura de referencia 300 EUR, movimientos y read-back TPV/caja; el estado observado tenía `posIntegrationStatus=PENDING_RECONCILIATION`.
- Identidad/RBAC: pruebas Runtime de STAFF, propietario, admin, miembro sin rol y anónimo; guards backend no sustituyen evidencia de ACL efectiva.
- Reservas: aceptación aislada F1/F2, Cart V2, pagos/cancelaciones y contención de notificaciones. El Test Site comparte CMS LIVE y no es un entorno de escritura aislado.
- SharePoint/Graph: identidad/ACL efectiva, upload/read-back hash, cursores y conciliación; los efectos externos requieren aprobación y writer gates.
- Sincronización de los cinco HTML del Editor Wix con el SHA de GitHub y `PASS_SITE_SMOKE` en el SHA publicado.
- Branch protection y required checks.

### P0 — #523: 19 reservas nativas canceladas/pagadas sin proyección

La auditoría documentada encontró 19 registros nativos CANCELED/PAID sin fila `CitasF2`; cinco tenían pedido eCommerce PAID con pago APPROVED y cero refunds. No crear movimientos, proyecciones, devoluciones ni asientos por inferencia. Resolver mediante evidencia de proveedor/fondos y conciliación append-only.

### P0 — #2254: privacidad de Wix Members

La auditoría documentó `Members/FullData` y `Members/PublicData` con lectura ANYONE; `custom_alergias-med` aparece como PRIVATE en Custom Fields API, pero falta comprobar la respuesta efectiva en Runtime y la exposición real. No se han leído valores personales ni cambiado ACL. Requiere verificación autenticada/anónima y corrección aprobada en Dashboard si procede.

## 4. AEAT: estado separado del MVP comercial

- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.
- `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`.
- Entorno permitido: `TEST_EXTERNAL`; producción no aprobada.
- Runtime interno efímero PASS, pero Render está bloqueado por `need_payment_info`; no se han creado DB/API/worker persistentes.
- No hay certificado mTLS oficial de pruebas provisionado, ni secretos de gateway configurados en Wix.
- No hay prueba Wix→gateway, SOAP TEST, consulta/reconciliación AEAT ni aceptación fiscal externa.
- No se ha remitido información a AEAT. No cambiar estos gates como parte de un cierre documental.

## 5. Acciones de cierre y evidencia requerida

| Bloque | Acción requerida | Evidencia para PASS |
|---|---|---|
| TPV / caja | E2E autenticado en Wix aislado; abrir 300 EUR; venta y cobros parciales secuenciales; reintentos y recuperación | Read-back coherente de pedido, intents, ledger, movimientos, sesión y saldo; cero duplicados |
| RBAC / privacidad | Pruebas por identidad y lectura de campos sensibles | Matriz 401/403/200 con identidad real y datos no sensibles; configuración ACL aprobada |
| Reservas | Runtime Bookings aislado y efectos externos contenidos | F1/F2 correlacionadas, pago/cancelación y compensación conciliados; cero huérfanos/notificaciones |
| Wix Editor | Cotejo byte a byte de HTML/JS y publicación autorizada | SHA sincronizado, smoke PASS y versión publicada comprobada |
| SharePoint | Runtime app-only con permisos y destino QA aprobado | Upload/read-back SHA-256, cursores/idempotencia y conciliación |
| AEAT | Infraestructura TEST persistente y certificado mTLS de pruebas oficial | HMAC/replay, SOAP TEST y consulta/reconciliación; sin producción |

## 6. Invariantes de seguridad

No ejecutar cobros, refunds, reservas de prueba, escrituras comerciales LIVE, cambios de ACL, publicación Wix, uploads SharePoint, activación de jobs/writers ni remisiones AEAT para fabricar evidencia. El sitio Test Site comparte CMS LIVE; no se considera sandbox de persistencia. Los datos QA heredados se conservan.

## Veredicto

**SUCCESS de repositorio/CI offline: sí. SUCCESS de MVP Runtime/E2E: no demostrado. RELEASE: NO-GO.**

El siguiente avance no requiere inventar otro parche de pagos: requiere un tenant Wix QA realmente aislado, identidad de prueba y evidencia Runtime/read-back para los P0 indicados. Si esas precondiciones no están disponibles, el estado debe permanecer bloqueado y no se debe etiquetar como lanzamiento terminado.
