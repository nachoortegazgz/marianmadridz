# TPV — contrato operativo único

**Estado y evidencia:** [STATE-NOW](STATE-NOW.md) · **Gates:** [RELEASE-READINESS](RELEASE-READINESS.md) · **QA:** [QA-TESTING-POLICY](QA-TESTING-POLICY.md) · **Runner Runtime:** [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md).

Este documento fija invariantes funcionales. El código y los tests del SHA inspeccionado determinan la implementación; STATE-NOW determina qué se ha ejecutado. CI offline no acredita Wix Runtime.

## 1. Acceso e identidad

- La página TPV se limita mediante Wix Members a los roles `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`.
- Los WebMethods TPV usan `Permissions.Anyone` y exigen token Wix activo `USER` o `MEMBER` mediante `getTpvIdentityContext()`. Esto autentica y atribuye; no replica roles de página.
- No añadir guards TPV por rol, staff, `siteId` o `MapaStaff`. MapaStaff solo aporta metadatos de presentación opcionales.
- Wix no propaga los roles de página a WebMethods: una identidad activa que conozca el contrato puede intentar invocarlos directamente. La limitación está aceptada; no afirmar que la visibilidad de página protege endpoints.

## 2. SSOT y persistencia

| Dominio | Fuente de verdad |
|---|---|
| Catálogo y pedidos | Wix Stores / eCommerce |
| Pagos nativos | Wix eCommerce / Payments |
| Intención comercial TPV | `TransaccionesTPV` |
| Movimiento físico de caja | `MovimientosCaja` |
| Sesión y saldo operativo | `CajaActual` |
| Locks, idempotencia y auditoría técnica | `ControlOperativo` |
| Ticket Z y consulta histórica | Writer de cierre vigente y `HistoricoCierresZ` como historial |

No duplicar pedidos, pagos o catálogo en CMS propio. Las escrituras pasan por DAL, hooks y writers canónicos; no hacer REST/CMS directo para eludirlos.

## 3. Venta y cobros

- Una operación comercial genera una venta y un pedido Wix. Los importes se calculan en céntimos enteros y se vuelven a validar en backend.
- Los cobros parciales son secuenciales: un parcial por medio y operación; los parciales sucesivos se acumulan en la misma venta/pedido. No enviar varios medios en un único array.
- Efectivo: confirmar recepción física; el cambio no se suma al importe aplicado.
- Tarjeta y Bizum: pago externo al TPV; exigir referencia y confirmación del operador antes de registrar el parcial offline en Wix.
- `orderTransactions.addPayments` registra el pago en el pedido; no ejecuta el cargo bancario ni acredita por sí mismo la autorización del datáfono/Bizum. No almacenar PAN, caducidad ni CVV.
- Las devoluciones TPV admitidas en el alcance actual son en efectivo, con confirmación de devolución física. Refunds externos de tarjeta/Bizum requieren flujo específico.

## 4. Caja y Cierre Z

- Los cobros no monetarios no reducen el efectivo físico existente.
- Cierre Z manual; desglosar por medio de pago. Si el primer recuento difiere, exigir segundo recuento completo. Si persiste la diferencia, registrar motivo y conservar el segundo recuento declarado como definitivo.
- El cierre Z es independiente de exportaciones SharePoint. No ejecutar ni crear cierres automáticos.
- Movimientos físicos, ledgers contabilizados y cierres son append-only. Rectificar con nuevos registros/eventos trazables; no borrar ni modificar históricos para limpiar QA.

## 5. Concurrencia y errores

- Writers idempotentes, locks con propietario/fencing/TTL y liberación en éxito o error. Un resultado incierto no se reintenta como una operación nueva: primero read-back y reconciliación.
- Los errores públicos incluyen código estable, mensaje seguro, remediation y `traceId`; nunca exponer tokens, secretos, mensajes brutos de proveedor o stack traces.
- No ocultar persistencia parcial ni convertir timeout en éxito. No asumir atomicidad multi-documento de Wix Data.

## 6. Comunicación HTML TPV ↔ Velo

El HTML no es frontera de autorización. El bridge valida origen HTTPS allowlisted, `event.source`, nonce criptográfico de 256 bits, `bridgeId`, versión y correlación `messageId/requestId`. No usar `targetOrigin="*"` ni `Math.random` como fallback de nonce. Los writes siguen lectura previa → writer backend → read-back; un timeout se considera resultado incierto.

## 7. Pruebas y aceptación

- Una sola lógica de dominio para pruebas y producción. Fixtures/adaptadores sustituyen efectos externos, no reglas de negocio.
- CI offline valida código y contratos; las consultas Wix read-only validan configuración/datos nativos; solo un ciclo ejecutado en sitio publicado, con SHA identificado, identidad QA y read-back puede aprobar Runtime/E2E.
- No ejecutar cargos reales, notificaciones a terceros, remisiones AEAT, crons ni escrituras operativas sin guardas verificadas y autorización explícita.
- Los cierres Z y los ledgers no se borran para limpiar pruebas; usar marcadores QA explícitos y compensaciones trazables.

