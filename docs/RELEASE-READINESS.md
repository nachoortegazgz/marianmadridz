# Release readiness — Marian Madrid

**Corte:** 2026-12-06 · **HEAD main:** `aa2025a8b03397b11913433e9bd2191042cf6b11`
**Veredicto:** **NO-GO comercial**.

## Matriz de aceptación

| Dominio | Estado | Gate pendiente |
|---|---|---|
| Capa 0 | CI offline PASS en HEAD | Wix Runtime autenticado de permisos, persistencia, locks e idempotencia |
| Bookings V2 | Implementación versionada | E2E simple/dual, gap, cancelación/reprogramación, calendario y read-back |
| TPV/caja | Pagos parciales secuenciales y reconciliación legacy integrados en código | Preview/Runtime, Add Payments, read-back, tickets, ledger, X/Z y conciliación |
| Acceso TPV | Página con visibilidad nativa Wix; WebMethods `Permissions.Anyone` sin guard de identidad/rol/siteId | Configuración nativa y operación Runtime no comprobadas. La invocación directa está aceptada por el propietario |
| Capa 3 | Outbox/entrega implementados; PR #963 abierta, CI offline y secret scanning SUCCESS | Merge de #963 y transporte Graph/SharePoint real con read-back |
| Fiscal/SIF/Veri*Factu | No habilitado | Contrato y configuración fiscal, vectores BOE/AEAT, aceptación profesional y pruebas |
| Git↔Wix | No comprobado | SHA/fingerprint instalado y sincronización |
| Wix CLI / Runtime | PR #965 Draft; contrato estático PR SUCCESS, pasos CLI y E2E SKIPPED en check `47598994617` | Ejecutar `workflow_dispatch` autorizado para validar CLI y después E2E Preview/Runtime; no publicar ni sincronizar código del Editor clásico por inferencia |
| Hardware | No comprobado | Impresora, cajón y terminal físico |

## CI del HEAD

- Backend offline quality gates: [run 47595445047](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47595445047) — SUCCESS.
- Secret scanning: [run 47595445028](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47595445028) — SUCCESS.
- PR #963: backend offline quality gates [run 47595600257](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47595600257) SUCCESS; secret scanning run `47595600287` SUCCESS. La suite reportada en la PR: 118 suites / 1.064 PASS / 0 FAIL.
- PR #965: backend offline quality gates run `47598994634` SUCCESS; secret scanning run `47598994644` SUCCESS; workflow TPV run `47598994617` SUCCESS únicamente en el job de contrato estático. En ese run, los pasos Install Wix CLI, Authenticate Wix CLI, Validate Runtime URL y Execute authenticated TPV E2E constan como SKIPPED.

Estos runs acreditan únicamente los workflows ejecutados sobre el commit indicado. No son evidencia de Wix Runtime, persistencia CMS live, hardware, transporte SharePoint ni aceptación fiscal.

## Bloqueadores

- [#416 P0](https://github.com/nachoortegazgz/marianmadridz/issues/416): compensaciones pendientes y reconciliación de caja/proyecciones.
- [#209 P0](https://github.com/nachoortegazgz/marianmadridz/issues/209): SIF/Veri*Factu y aceptación fiscal.
- [#211 P1](https://github.com/nachoortegazgz/marianmadridz/issues/211): E2E Bookings/Payments/agentes.
- [#164 P1](https://github.com/nachoortegazgz/marianmadridz/issues/164): handshake calendario en navegador/Preview.
- [#963](https://github.com/nachoortegazgz/marianmadridz/pull/963): PR Capa 3 abierta, no integrada.

## Gates de salida

1. Acreditar SHA/fingerprint instalado en Wix y sincronización Git↔Wix.
2. Ejecutar E2E autenticado de reservas simples/duales y calendario.
3. Resolver #416 mediante lectura actual, correlación de origen, writers/locks canónicos y read-back; preservar ledgers.
4. Completar ciclo TPV: apertura, ventas, pagos parciales secuenciales, saldo pendiente, justificantes, devoluciones admitidas y Cierre Z manual con arqueo por medio, segundo conteo completo cuando proceda, fondo retenido, efectivo retirado, diferencias auditadas y read-back.
5. Acreditar Wix Orders/Payments, CMS, automatizaciones y ausencia de estados huérfanos.
6. Verificar Capa 3, entrega SharePoint y hardware aplicable.
7. Completar SIF/Veri*Factu con BOE/AEAT, vectores oficiales y aprobación del titular/asesoría.
8. Registrar SHA, entorno, caso, traceId/testRunId, resultados y read-back sin PII ni secretos.
9. Obtener aprobación expresa del propietario.

## Reglas

- Tests, mocks, lint y CI offline no prueban Runtime.
- Runtime no acredita por sí solo conformidad fiscal ni operación comercial completa.
- Pedido creado no equivale a pago recibido; pago Wix no equivale a conciliación física de caja.
- No borrar ledgers, movimientos contabilizados ni cierres; rectificar mediante eventos trazables.
- No ejecutar writers, crons ni reconciliadores sobre snapshots históricos.
- No declarar GO por completar una checklist documental.

PR [#964](https://github.com/nachoortegazgz/marianmadridz/pull/964) contiene esta actualización documental y permanece Draft, no integrada. PR [#965](https://github.com/nachoortegazgz/marianmadridz/pull/965) también permanece Draft; el check PR no ejecutó autenticación CLI ni Runtime.

**Decisión vigente: NO-GO comercial.**
