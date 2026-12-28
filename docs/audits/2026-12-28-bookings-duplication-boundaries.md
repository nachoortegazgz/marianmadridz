# Auditoría arquitectónica DUP-01–DUP-12 — límites de autoridad Wix Bookings

**Fecha:** 2026-12-28  
**Baseline Git:** `main@285468f257bbe51a44a6c3afdeee0f2156cbe17e`.  
**Alcance:** análisis estático de los módulos de reservas y contraste con el contrato funcional del proyecto y documentación oficial Wix Bookings V2.  
**Resultado:** simplificación selectiva aprobada como dirección; no se autoriza una eliminación masiva de código ni un cambio de modelo F1/F2.

## 1. Decisión ejecutiva

Wix Bookings es la autoridad para las reservas nativas: identidad `bookingId`, estado nativo, slot, recurso asignado, revisión, cancelación y reprogramación. Time Slots V2 es la fuente de disponibilidad y el writer nativo vuelve a validar la disponibilidad al crear o modificar una reserva.

`CitasF2` debe tratarse como proyección/read model y registro de referencias y decisiones propias, no como segunda autoridad del ciclo de vida nativo. Esto no implica borrar de inmediato sus campos actuales: hay consumidores de reservas, eventos, TPV, checkout y conciliación que deben inventariarse antes de migrar o retirar columnas.

**Invariante no negociable:** la reserva dual sigue siendo F1 + F2 como dos reservas Wix independientes. F1 es visible, comercializable y pagada; F2 es auxiliar y no reservable por clientes. F2 se crea desde backend con el mismo recurso y comienza exactamente en `F1.end + exposiciónDuracion`. No convertirlas en un multi-service booking ni en una reserva única de duración total: la documentación de Wix para multi-service describe servicios secuenciales back-to-back, sin huecos ni solapamientos, incompatible con el intervalo de exposición exigido por el negocio.

No se modifican pagos reales, automatizaciones, jobs, permisos, datos productivos, publicación Wix, SharePoint ni AEAT. Esta auditoría tampoco declara aceptación Runtime: el estado de release vigente sigue siendo NO-GO según STATE-NOW.

## 2. Matriz de decisión

| ID | Decisión | Justificación y condición |
|---|---|---|
| DUP-01 | **REFORMULAR; no borrar ahora** | Mantener CitasF2 como proyección mínima y referencias propias. Los estados/fechas/recurso/revisión/contacto/pago copiados no deben gobernar decisiones nativas. Antes de retirar campos, inventariar lectores y escritores en eventos, TPV, checkout, crons, informes y conciliación; migrar por etapas con read-back. |
| DUP-02 | **REDUCIR alcance de locks** | El lock CMS no demuestra disponibilidad y nunca debe sustituir Time Slots V2 ni la validación del writer. No eliminar aún el mecanismo de exclusión: hoy coordina operaciones duales y reprogramaciones concurrentes. Evaluar sustitución por claim idempotente por intención/operación y conservar solo fencing necesario para evitar dos sagas incompatibles. Un lock ocupado debe ser un conflicto transitorio de operación, nunca una respuesta autoritativa de “Wix slot no disponible”. |
| DUP-03 | **RECHAZAR la alternativa de reserva única** | El gap de exposición impide usar el multi-service estándar back-to-back. Mantener dos bookings nativos mientras el requisito F1/F2 esté vigente. La saga debe ser una coordinación idempotente entre dos writers nativos, no fingir una transacción atómica. |
| DUP-04 | **SIMPLIFICAR sin retirar la coordinación dual** | Wix decide disponibilidad, recurso, revisión y resultado nativo de cada reprogramación. Mantener validaciones de entrada y políticas de negocio solo cuando estén expresamente contratadas y no contradigan la política nativa. F1/F2 requieren journal, secuencia y recuperación; no proyectar CMS antes de confirmar/leer el resultado nativo. Resolver documentalmente cualquier divergencia 12 h/24 h antes de cambiar reglas. |
| DUP-05 | **MANTENER compensación idempotente con lectura nativa** | Una saga de dos bookings puede quedar parcialmente ejecutada. La compensación no duplica el ciclo de vida si es un comando de recuperación: leer booking y pago actuales, comprobar cancelabilidad, cancelar como máximo una vez, volver a leer y después proyectar. Nunca cancelar por una excepción local ambigua sin relectura. |
| DUP-06 | **SEPARAR estado nativo y estado derivado** | Persistir los valores nativos observados como proyección; derivar el estado de negocio. Para pagos online, contrastar el pedido/estado de pago Wix eCommerce y el booking. Para pagos presenciales TPV, usar el ledger/movimiento TPV autorizado. CitasF2 no puede ser autoridad económica ni aceptar cambios de estado económico desde frontend. |
| DUP-07 | **MANTENER Cart V2 como excepción justificada, pendiente de prueba** | El proyecto tiene una regla comercial de fianza online del 30 % para importes superiores a 100 EUR y pago presencial por defecto hasta 100 EUR inclusive. La arquitectura nativa de Wix integra Bookings con eCommerce, pero no se ha demostrado que el checkout nativo de Bookings implemente esa fianza parcial con correlación y conciliación requeridas. No retirar Cart V2 hasta demostrar paridad funcional y de datos en Test Site; verificar carrito, bookingId como referencia de catálogo, total, pedido, pago tardío, URL expirada y read-back. |
| DUP-08 | **MINIMIZAR identidad/PII** | Members/Contacts y el booking nativo gobiernan identidad y contacto. Mantener solo IDs nativos necesarios para correlación/auditoría y los datos mínimos exigidos por TPV/operación. No borrar `contactDetails` ni IDs hasta localizar todos los consumidores y confirmar retención/privacidad. No usar copias CMS para resolver identidad actual. |
| DUP-09 | **MANTENER token visitante hasta alternativa nativa verificada** | `bookingId` no es credencial. La ruta de invitado necesita una capacidad de acceso acotada para mostrar información privada. Sustituir token propio solo tras demostrar una alternativa oficial Wix para visitante, expiración, revocación, anti-enumeración y autorización de lectura. Para miembros autenticados, preferir sesión/identidad Wix. |
| DUP-10 | **CONSERVAR journal de decisiones duales** | Wix conserva el historial nativo de cada booking. El journal propio debe registrar únicamente operación, pairToken, fase, IDs nativos, intención/resultado, motivo, estado de recuperación y timestamps necesarios. No reconstruir ni duplicar el historial completo de cada booking. |
| DUP-11 | **RESTRINGIR crons a recuperación/reconciliación acotada** | Eventos nativos son el camino normal; cron debe detectar huérfanos, reconciliar y reintentar operaciones explícitamente encoladas. La compensación existente ya re-lee estado nativo y verifica cancelación: no es correcto eliminarla sin alternativa. Revisar por separado el cron de checkout abandonado: su cancelación automática solo puede mantenerse con prueba de pedido no pagado, booking todavía CREATED/cancelable, relectura final e idempotencia; si cualquiera es desconocido, solo revisión manual. No activar jobs sin gate. |
| DUP-12 | **MANTENER validación estricta, evitar reconstrucción del slot** | Time Slots V2 devuelve el slot autorizado y recursos disponibles. Pasar al writer los valores nativos seleccionados, preservando start/end, resource y location. La validación local debe comprobar integridad y relación de IDs, no inventar un slot ni reconstruir disponibilidad a partir de staff/resource CMS. |

## 3. Evidencia estática revisada

Archivos leídos en `main`:

- `src/backend/booking/bookingCore.js` — proyecciones CitasF2, helpers de locks SLOT_LOCK y flujo de Cart V2.
- `src/backend/booking/bookingSaga.js` — creación secuencial F1/F2, idempotencia, compensación y correlación.
- `src/backend/citasManager.web.js` — reprogramación dual, uso de rescheduleBooking y journal.
- `src/backend/reservas.web.js` — disponibilidad y token opaco de visualización.
- `src/backend/crons.js` — limpieza de locks, recuperación de compensaciones y reconciliación de checkout abandonado.
- `src/backend/booking/dualRescheduleJournal.js` — identidad determinista y estados de journal.
- `docs/STATE-NOW.md`, `docs/AGENT-EXECUTION-ALGORITHM.md`, `docs/AI-CONTEXT.md`, `docs/INDEX.md`, `AGENTE.md`, `README.md`.

Hallazgos confirmados por lectura:
- El código contiene locks CMS con inserción create-only, renovación/fencing y liberación condicionada. Eso es exclusión distribuida propia, no una confirmación de disponibilidad Wix.
- La saga crea F1/F2 por separado y contiene tratamiento de resultados inciertos y compensación; el flujo dual no es atómico.
- El reprogramador opera ambas fases y registra journal propio.
- El flujo de checkout crea Cart V2 usando la reserva como referencia de catálogo; el motivo comercial de fianza parcial exige demostrar paridad antes de retirarlo.
- El token de visualización es una credencial opaca diferenciada del bookingId; eliminarlo sin sustitución abriría datos de reserva.
- El cron de compensación vuelve a leer booking nativo, obtiene revisión vigente, cancela y verifica el estado antes de actualizar la proyección. No debe confundirse con cancelación ciega por excepción.
- El cron de checkout abandonado consulta pedido, estado de pago y bookings nativos antes de cancelar; su autorización de negocio y comportamiento en carreras/pago tardío siguen requiriendo prueba Runtime.

**Límite:** la inspección fue estática. No se ejecutó npm, CI, Preview, Runtime Wix, Test Site ni E2E en este lote. No se verificaron los consumidores externos al repositorio (páginas, automatizaciones o integraciones configuradas en el tenant).

## 4. Contraste con documentación oficial Wix

- [Wix Bookings Architecture](https://dev.wix.com/docs/api-reference/business-solutions/bookings/architecture?apiView=SDK): Time Slots V2 calcula disponibilidad según duración, staff, recursos, buffers y políticas; Bookings Writer V2 valida en varios puntos. Bookings integra eCommerce para pedidos, precios y checkout.
- [Wix Bookings Writer V2 — Create Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking?apiView=SDK): especificar el slot nativo; al indicar resource se valida disponibilidad y la creación falla si no está libre. El estado de pago se sincroniza desde el pedido eCommerce en checkout nativo; con checkout custom se debe usar el flujo de confirmación/declinación correspondiente.
- [Wix Bookings Writer V2 — Sample Flows](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/introduction?apiView=SDK): el flujo multi-service integra servicios secuenciales sin huecos ni solapamientos; no cubre el gap de exposición definido por el proyecto.
- [Wix Time Slots V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/time-slots/time-slots-v2/list-multi-service-availability-time-slots?apiView=SDK): la disponibilidad puede consultarse para servicios simples o multi-service y expone recursos disponibles y restricciones.

## 5. Plan de aplicación seguro

### Lote A — P0/P1: autoridad e integridad
1. Definir un DTO/contrato único para la proyección CitasF2: referencias nativas, tipo F1/F2, pairToken, traceId, datos TPV propios y estado de conciliación; separar explícitamente campos nativos observados de campos de negocio derivados.
2. Inventariar cada lector/escritor de `CitasF2` por campo y dominio (reservas, events, TPV, ledger, crons, informes, checkout). No eliminar columnas antes de resolver todos los consumidores.
3. Probar creación dual con timeout en F1/F2, respuesta incierta, reintento con mismo intent, F2 fallida, cancelación externa, pago tardío y lectura posterior nativa + CMS.
4. Reducir SLOT_LOCK: distinguir conflicto de intención/operación de disponibilidad; comprobar si puede sustituirse por claim idempotente sin perder fencing entre operaciones duales concurrentes.

### Lote B — P1/P2: cambios y pagos
5. Aislar el wrapper de reprogramación para que no replique reglas nativas; mantener política comercial solo si su fuente y precedencia están documentadas. Probar F1/F2 parcial, revisión obsoleta, resultado incierto y recuperación.
6. Modelar estado de pago con fuentes por canal: pedido/booking Wix para checkout online; MovimientosCaja/ledger TPV para cobro presencial. CitasF2 solo proyecta y concilia.
7. Validar Cart V2 contra el requisito de depósito 30 % y checkout Bookings nativo en Test Site antes de proponer retirada.
8. Sustituir token visitante solo después de una prueba de seguridad funcional equivalente.

### Lote C — P2/P3: poda y operación
9. Reducir journal a decisiones propias y enlaces nativos.
10. Clasificar cada cron: limpieza técnica, reconciliación read-only, reintento de compensación o comando cancelatorio. Requerir guard de pedido no pagado + booking cancelable + read-back para cualquier cancelación.
11. Preservar el slot Time Slots V2 como objeto fuente; retirar reconstrucciones redundantes solo con tests contractuales del writer.

## 6. Criterios de aceptación para cambios posteriores

- Wix Reader V2 confirma bookingId, status, slot, resource, revision y paymentStatus tras cada writer relevante.
- CitasF2 no puede sobrescribir ni decidir el estado nativo; las proyecciones son idempotentes, reconciliables y toleran eventos fuera de orden.
- F1/F2 conservan el mismo resourceId y el inicio exacto de F2; F2 no se expone como reservable a clientes.
- Ninguna cancelación automática se ejecuta ante estado de pedido/booking desconocido, pago confirmado o resultado nativo no verificado.
- El checkout parcial mantiene importe, correlación booking/order, late payment y conciliación; no hay cobro real en QA.
- Las operaciones concurrentes no producen pares duplicados, slots fabricados, pérdida de reserva ni compensación cruzada.
- Tests offline/CI, Runtime Test Site y E2E se informan por separado. Sin Runtime autenticado y persistencia/read-back, RELEASE continúa NO-GO.

## 7. Estado de este lote

- **Código funcional:** sin cambios.
- **Datos CMS / tenant Wix / pagos / permisos / jobs / notificaciones / AEAT / SharePoint:** sin cambios.
- **Pruebas:** inspección estática focalizada; CI y Runtime no ejecutados.
- **Siguiente paso:** abrir lotes atómicos de instrumentación/tests y luego simplificación, empezando por autoridad de CitasF2 y límites de SLOT_LOCK. Cada cambio de comportamiento debe ir en rama/PR con tests RED→GREEN y gate del SHA final.
