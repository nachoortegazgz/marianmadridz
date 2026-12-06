# Estado actual — Marian Madrid

**Corte:** 2026-12-06 · **Rama:** `main` · **HEAD:** `aa2025a8b03397b11913433e9bd2191042cf6b11`
**Release:** **NO-GO comercial**.

## 1. Fuente y autoridad

Este es el único resumen del estado vivo. Los snapshots fechados, informes y handoffs son históricos. Revalidar GitHub, Wix y los sistemas externos antes de cada intervención.

- Propietario: alcance, prioridades, decisiones funcionales y autorizaciones.
- GitHub `main`: código versionado; no acredita el código instalado en Wix.
- Wix Apps: dominios nativos. Wix CMS: entidades propias y proyecciones.
- Documentación oficial Wix/proveedor: contratos técnicos. BOE/AEAT: normativa fiscal.
- [Directrices](PROJECT-DIRECTIVES.md) · [QA](QA-TESTING-POLICY.md) · [Canon](PROJECT-CANON.md) · [Readiness](RELEASE-READINESS.md).

## 2. HEAD y cambios recientes verificados

- [Verificado en GitHub] HEAD `aa2025a8b03397b11913433e9bd2191042cf6b11`, merge de PR [#962](https://github.com/nachoortegazgz/marianmadridz/pull/962).
- [CI ejecutado] Backend offline quality gates: [run 47595445047](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47595445047), SUCCESS.
- [CI ejecutado] Secret scanning: [run 47595445028](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47595445028), SUCCESS.
- [Verificado en diff #962] La reconciliación legacy de `CajaActual` deja de depender de `recordNature`. La elegibilidad se determina por singleton/clave, estado heredado, ausencia de sesión, estado inicial, actividad económica cero y contadores válidos. El writer revalida bajo lock y comprueba todos los ledgers TPV sin marcador QA antes de normalizar y hacer read-back.
- [Verificado en GitHub] PR [#963](https://github.com/nachoortegazgz/marianmadridz/pull/963) abierta: validación de metadatos de writers Capa 3/outbox. No modifica TPV ni reservas. CI offline run `47595600257` SUCCESS y secret scanning `47595600287` SUCCESS; sigue fuera de `main`.
- [Verificado en GitHub] PR [#965](https://github.com/nachoortegazgz/marianmadridz/pull/965) abierta y Draft: autenticación del Wix CLI con `CLI_API_KEY` en `workflow_dispatch`. En el check PR `47598994617`, el contrato estático terminó SUCCESS, pero los pasos de instalación/autenticación CLI, validación de URL y E2E Runtime quedaron SKIPPED; ese run no acredita credencial ni Runtime.
- [Verificado en GitHub] PR [#964](https://github.com/nachoortegazgz/marianmadridz/pull/964) es esta consolidación documental, abierta en Draft y todavía no integrada.

## 3. Estado funcional por dominio

| Dominio | Estado | Límite de evidencia |
|---|---|---|
| Capa 0 | CI offline PASS en HEAD | Wix Runtime no comprobado |
| Reservas Bookings V2 | Implementación versionada | E2E autenticado, cancelación/reprogramación y read-back Runtime pendientes |
| TPV y caja | Pagos parciales secuenciales implementados en PR #957/#958; reconciliación `CajaActual` actualizada en #962 | Wix Preview/Runtime, pedidos/pagos/read-back, tickets físicos y conciliación pendientes |
| Acceso TPV | Página mediante visibilidad nativa Wix; WebMethods `Permissions.Anyone`, sin guard paralelo de identidad/rol/siteId | Configuración nativa y operación Runtime no comprobadas; exposición de invocación directa aceptada por el propietario |
| Capa 3 | Outbox y entrega SharePoint integrados en código; PR #963 tiene CI offline SUCCESS pero sigue abierta | Transporte Graph/SharePoint real y read-back Runtime no comprobados |
| Fiscal/SIF/Veri*Factu | Separado y no habilitado | Contrato fiscal, configuración, vectores oficiales, aprobación y Runtime pendientes |
| Git↔Wix | No comprobado | SHA/fingerprint instalado y sincronización no acreditados |
| Hardware | No comprobado | Impresora, cajón y terminal físico pendientes |

## 4. Pagos parciales TPV

[Verificado en PR #957/#958 y CI offline] Una venta utiliza un pedido Wix único y admite cobros secuenciales parciales con medios distintos. Cada parcial conserva su intención, referencia, registro de pago, movimiento/auditoría y justificante. La venta permanece abierta con saldo pendiente hasta alcanzar el total. Un lote simultáneo de varios medios se rechaza; no equivale a bloquear los parciales secuenciales.

[No comprobado] Ejecución autenticada en Wix Preview/Runtime: dos o más parciales de medios distintos, read-back del mismo pedido, ledger, auditoría, saldo restante y emisión/impresión de cada justificante.

## 5. Bloqueadores y backlog

- [P0 #416](https://github.com/nachoortegazgz/marianmadridz/issues/416): compensaciones `PENDING_RECOVERY` y reconciliación de caja/proyecciones. No reintentar ni alterar ledgers sin reconstruir el origen y usar el flujo canónico.
- [P0 #209](https://github.com/nachoortegazgz/marianmadridz/issues/209): modelo fiscal, SIF/Veri*Factu y aceptación normativa.
- [P1 #211](https://github.com/nachoortegazgz/marianmadridz/issues/211): campaña E2E Bookings/Payments/agentes.
- [P1 #164](https://github.com/nachoortegazgz/marianmadridz/issues/164): handshake del calendario en navegador/Wix Preview.
- [PR #963](https://github.com/nachoortegazgz/marianmadridz/pull/963): validación de metadatos Capa 3; CI offline y secret scanning SUCCESS, abierta y fuera de `main`.
- [PR #965](https://github.com/nachoortegazgz/marianmadridz/pull/965): autenticación Wix CLI; Draft. Check PR estático SUCCESS, pasos CLI/Runtime SKIPPED.
- [PR #964](https://github.com/nachoortegazgz/marianmadridz/pull/964): consolidación documental; Draft, no integrada.

Las cifras de CMS de revisiones anteriores son snapshots fechados, no estado actual. No se ha realizado una lectura CMS nueva en este corte documental.

## 6. Condiciones de aceptación

- [No comprobado] Fingerprint de código instalado en Wix y sincronización Git↔Wix.
- [No comprobado] E2E autenticado de reservas simples/duales, TPV, pagos parciales, devoluciones, X/Z y read-back CMS/Wix Apps.
- [No comprobado] Reconciliación #416, transporte SharePoint, automatizaciones y hardware.
- [No comprobado] Aceptación fiscal SIF/Veri*Factu y aprobación del titular/asesoría.

CI offline no equivale a Runtime. Runtime no equivale a conformidad fiscal ni a GO comercial. Mantener **NO-GO comercial** hasta cerrar los gates y obtener aprobación expresa del propietario.

## 7. Siguiente secuencia

Seguir [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md). No reutilizar snapshots CMS ni instrucciones de los planes históricos como base de escrituras.
