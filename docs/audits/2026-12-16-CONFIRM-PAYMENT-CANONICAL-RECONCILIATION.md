# Migración de confirmPayment a reconciliación canónica

**Fecha:** 2026-12-16  
**PR:** [#1400](https://github.com/nachoortegazgz/marianmadridz/pull/1400)  
**Merge:** `840689399cf0232a80b8b706612303f269539610`  
**Estado:** integración en `main` y CI offline de PR verificada.

## Diagnóstico

Tras la retirada del escritor fiscal legacy en PR #1399, `cajas.web.js::registerBookingPayment` quedó como tombstone fail-closed (`LEGACY_FISCAL_WRITES_DISABLED`). `citasManager.confirmPayment` todavía lo invocaba después de validar la identidad, las reservas y el pedido Wix pagado. Por tanto, la confirmación manual no podía completar su flujo y mantenía una dependencia rota con una API retirada.

No era correcto reactivar el writer legacy ni llamar directamente a `registrarEventoEconomico` desde el WebMethod: el webhook Wix y el procesador de recuperación de `events.js` son la autoridad de escritura fiscal y ya aplican su contrato de pedido, canal, idempotencia, configuración SIF y recuperación.

## Corrección integrada

- `confirmPayment` conserva `Permissions.SiteMember`, identidad de miembro antes del rate limit, ownership de cada booking, expansión/validación del par F1/F2, estado de reserva, validación de importe y verificación autoritativa del pedido Wix.
- Tras validar el pedido, delega la reparación de la proyección en `reconcilePendingCitasPaymentProjectionInternal(orderId, traceId)` de `events.js`.
- El endpoint no crea movimientos fiscales, no llama a `registerBookingPayment` ni escribe directamente el estado de pago de CitasF2.
- La reconciliación devuelve por separado el estado operativo pagado y el estado fiscal: `RECORDED`, `PENDING_RECOVERY`, `MANUAL_REVIEW_REQUIRED` o `NOT_REQUIRED`.
- Si no existe proyección `PENDING_LEDGER`, el endpoint devuelve `PAYMENT_PROJECTION_NOT_PENDING`; no inventa ni reconstituye un asiento.
- Para un reintento ya pagado, devuelve el estado fiscal persistido en la metadata; si no es uniforme o no existe, usa `MANUAL_REVIEW_REQUIRED`.
- Se elimina el writer duplicado `_setCitasPaymentState` y la dependencia de `registerBookingPayment`/datos fiscales de la confirmación directa.

## Alcance no modificado

No se modificaron CMS, Wix Orders, Bookings, Payments, compensaciones, automatizaciones, SIF/Veri*Factu, firma, QR ni remisión AEAT. No se activaron escritores ni se ejecutaron operaciones contra el sitio Wix.

## Verificación GitHub Actions

Commit de la PR: `ab0369d2703cf69b72d6b761e21cb1140ca95595`.

- Backend offline quality gates: SUCCESS, run [49873753676](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49873753676).
- Layer 1: 55 suites, 712 tests, 0 fallos.
- Layer 2: 47 suites, 505 tests, 0 fallos.
- Suite completa: 176 suites, 1.553 tests, 0 fallos.
- `payment.status.guard.contract.test.mjs`: 6 tests, 6 pass, 0 fail.
- Wix eCommerce Cart V2, Order Transactions y TPV SDK verifiers: SUCCESS.
- ESLint y npx ESLint: SUCCESS.
- Secret scanning: SUCCESS, run [49873753547](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49873753547).

`npm audit` y su informe fueron omitidos por configuración del workflow de PR. No se afirma verificación local.

## Pendiente / NO-GO

- [No comprobado] Wix Runtime/Preview con un miembro real y un pedido Wix pagado.
- [No comprobado] Read-back CMS posterior a una reconciliación real.
- [No comprobado] Recuperación de compensaciones en Scheduled Jobs, que no debe depender de identidad humana.
- [No comprobado] Emisión fiscal/Veri*Factu, XSD, firma, QR, encadenamiento y remisión AEAT.
- Las compensaciones QA identificadas en #416/#972 requieren disposición append-only antes de publicar; esta PR no las modifica.

La integración elimina la dependencia rota de confirmación, pero no certifica el flujo comercial o fiscal en Wix Runtime. El estado de release permanece **NO-GO**.

## Corrección de carrera entre checkout y webhook — PR #1401

La revisión posterior a PR #1400 detectó que el reconciliador consultaba únicamente filas `PENDING_LEDGER`. Una reserva nativa puede seguir en `PENDING_PAYMENT` si la confirmación del cliente llega antes que el webhook de pago. La reconciliación ahora consulta ambos estados para el mismo `orderId`, pero solo los cambia después de verificar Wix Orders, estado de pago, canal, booking lines y pareja F1/F2.

- PR [#1401](https://github.com/nachoortegazgz/marianmadridz/pull/1401), merge commit `7bf185f42844a936c0a501c2af561dc37ce2baf6`.
- Commit de PR: `a0ea3458bc07489bbe75744a1fdaf28e0dc4514f`.
- Backend offline quality gates SUCCESS, run [49874811145](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49874811145).
- Layer 1: 55 suites / 712 tests / 0 fallos.
- Layer 2: 47 suites / 505 tests / 0 fallos.
- Suite completa: 176 suites / 1.553 tests / 0 fallos.
- `events.payment-fiscal-separation.contract.test.mjs`: 6/6; `payment.status.guard.contract.test.mjs`: 6/6.
- SDK verifiers, ESLint y secret scanning: SUCCESS.

La ampliación no escribe fiscalidad ni habilita efectos externos. Wix Runtime/Preview y read-back CMS siguen [No comprobado].
