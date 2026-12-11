# Revalidación autoritativa Wix Runtime — 01-12-2026

**Repositorio:** nachoortegazgz/marianmadridz  
**Commit evaluado:** `175a34dcb4133f047b6ab1e456d57e90f1b6822c`  
**Sitio:** Marian Madrid — `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Hora de GetSiteContext:** 05:50 Europe/Madrid  
**Entorno Wix:** Published · Editor clásico · Velo · EUR / Europe-Madrid  
**Método:** lectura Wix REST autenticada, solo GET/Query. Sin mutaciones.

## Resultado

### Código y CI
- Backend quality gates: SUCCESS.
- Gitleaks full-history scan: SUCCESS.
- Dossier de pruebas offline: 99 suites / 898 PASS / 0 FAIL; ESLint y tres contratos SDK PASS. Estos resultados no acreditan Runtime.
- `src/backend/crons.js::reconcileMissingConfirmedBookingProjections` ya contiene la reconciliación de proyecciones existentes frente a Bookings nativos CANCELED, limitada a cambiar el estado CMS y añadir metadatos de trazabilidad. Integrado por PR #784.
- `src/backend/events.js::_handleWixBookingsV2_onBookingCanceled` ya encola una compensación manual durable cuando una cancelación SIMPLE pagada no tiene un único movimiento fuente. No inventa importes ni impuestos. Integrado por PR #785.
- PR #753 y #754 fueron cerradas sin merge; sus soluciones están incorporadas por #785 y #784. No se deben reabrir como si fueran cambios pendientes.
- `tpvPermisos.web.js` mantiene `acceptPayment: true`; la UI mantiene deshabilitados los cobros. #816 aclara que Add Payments solo registra fondos ya cobrados externamente/efectivo recibido, no ejecuta el cargo. #791 sigue abierta y no se cambia el contrato hasta decisión.

### CitasF2 / Bookings
Consulta Wix CMS consistente y Bookings Reader V2:
- CitasF2: 14 filas.
- Seis proyecciones permanecen activas en CMS frente a Bookings nativo CANCELED:
  - b18337da-2326-46fc-89c0-1843b6be0730 — CONFIRMED / CANCELED / PAID.
  - f137c63a-f704-461e-91bc-3295e853c67d — CONFIRMED / CANCELED / PAID.
  - 130c2b6c-ff18-4ada-aea5-53e47abdb6a1 — PENDING / CANCELED.
  - 6793e96e-7e24-4128-831d-a70d82506d5b — CONFIRMED / CANCELED / DUAL_F2.
  - 13c74dc7-b6fd-4c04-b6cf-a516c9e019e8 — CONFIRMED / CANCELED / DUAL_F1.
  - d813afa4-6769-469a-8106-a7d19b1c954f — CONFIRMED / CANCELED.
- Una divergencia adicional: 38a3d494-1c04-4310-be70-f675cf0a3b47 — CMS PENDING / nativo CREATED.
- No se ha ejecutado el cron ni se ha actualizado ninguna proyección.

### Compensaciones / pedidos
Se leyeron tres filas `FISCAL_LEDGER/PENDING_RECOVERY`, todas attempts=0:
1. Refund 18,15 €: orderId d3a4ada9-6720-4816-bcef-51b7a0b64403; refundId c7a5266c-7a19-4550-aa43-ee6cb913fa06; Wix refund SUCCEEDED; falta ledger fuente.
2. Pago 18,15 € del mismo pedido: processor EVENT_LOG_ORDER / BOOKINGS_ONLY.
3. Pago 92,45 €: orderId 0749bb38-34b6-4255-988b-34e42138dab7; processor MANUAL / UNSUPPORTED_ORDER_COMPOSITION; Wix payment APPROVED / PAID, sin refund.
No se reintentaron compensaciones ni se crearon asientos.

### Caja
- CajaActual: 0.
- MovimientosCaja: 0.
- No se inicializó singleton ni se creó movimiento. El bootstrap de caja está en código, pero su ejecución Runtime no está acreditada.

### Página /tpv
La auditoría anterior documenta HTTP 200 anónimo, presencia en sitemap y falta de noindex observado. No se ha probado cada WebMethod de escritura desde visitante anónimo. No se aplicó noindex site-wide porque afectaría a todo el dominio; la solución por página requiere inspección de la configuración específica de Editor Classic.

## Estado de hitos
- H1: PARCIAL. Falta storage state autenticado, verificación del HTML Component efectivo y workflow Runtime read-only PASS.
- H2: PARCIAL. Código #784/#785 integrado; datos aún divergentes y Runtime del cron/event delivery pendiente.
- H3: PARCIAL. #814 integrada; permisos de colecciones verificados por GET; prueba CMS_EDITOR y run logs UI pendientes.
- H4: EN CURSO. #791 abierta; decisión custom POS vs Wix Mobile POS/SumUp y matriz final de capacidades pendiente.

## Conclusión
NO-GO comercial/operativo. La lectura actual confirma que el sitio está Published. No ejecutar escrituras E2E contra este sitio sin aislamiento Sandbox demostrado. Próximo paso: sesión QA autenticada y Runtime read-only; después pruebas sintéticas aisladas. No reintentar las compensaciones ni rectificar reservas históricas automáticamente.
