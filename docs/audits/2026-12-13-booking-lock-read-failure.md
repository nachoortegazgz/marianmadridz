# Auditoría de concurrencia de reservas — 2026-12-13

## Alcance

- `src/backend/booking/bookingCore.js`: lectura, adquisición, renovación y liberación de locks `SLOT_LOCK`.
- `src/backend/booking/bookingSaga.js`: compensación, heartbeat y liberación centralizada.
- `src/backend/audit.js`: contrato de persistencia de auditoría y alertas.
- Tests offline asociados.

## Hallazgo confirmado — LOCK-READ-01 (P0)

**Antes:** `_getLock()` capturaba cualquier excepción de `elevatedGet` y devolvía `null`. La capa `backend/dataAccess.getItem` ya convierte el error de item inexistente reconocido en `null` y propaga fallos reales de almacenamiento.

**Impacto:** una caída de lectura de ControlOperativo se confundía con una fila inexistente. En `_unlockSlotKey()`, el resultado era `{ok:true, missing:true}`, aparentando una liberación exitosa sin leer ni modificar el lock. En el camino de colisión de adquisición, la caída se reportaba como `LOCK_HELD_BY_ANOTHER_OWNER`, ocultando la indisponibilidad de almacenamiento.

**Corrección:**
- `_getLock()` propaga errores reales; la ausencia confirmada sigue devolviendo `null` a través de dataAccess.
- `_unlockSlotKey()` captura el fallo de lectura y devuelve `{ok:false, reason:LOCK_RELEASE_FAILED, errorCode}`.
- `_lockSlotKeyOrFail()` devuelve `DATABASE_ERROR` con `errorCode` si la lectura tras colisión falla.
- `_renewLock()` conserva su manejo de fallo explícito `LOCK_RENEWAL_FAILED`.

## Regresión añadida

`BCORE-LOCK-07`:
1. Adquiere un lock sintético.
2. Simula indisponibilidad CMS en `wixDataMock.get`.
3. Comprueba que liberar devuelve fallo explícito, no `missing:true`.
4. Comprueba que un segundo intento de adquisición no se clasifica como conflicto de propietario.
5. Comprueba que el registro permanece `ACTIVE` y que su versión no cambia.
6. Contrato de saga comprueba que un error de almacenamiento se propaga como `DATABASE_ERROR`, no como slot ocupado.

## Revisión complementaria

- `bookingSaga.js`: `LockSlots` compensation detiene el heartbeat y deja la liberación a `executeBookingSaga.finally`. La prueba `BOOKING-LOCK-UNLOCK-01` protege contra la doble lectura/liberación.
- La compensación de reservas nativas verifica estado en Wix antes de marcar `CitasF2` como cancelada y encola `COMPENSATION/PENDING` cuando la cancelación no puede confirmarse.
- `audit.js`: persistencia general es best-effort; captura errores y los registra con logger. No se convierte en fail-closed sin un contrato de negocio aprobado, porque ello podría bloquear operaciones por indisponibilidad de la bitácora.
- No se elimina código de compatibilidad o exports de API sin grafo de referencias y pruebas. No se ha encontrado deuda generada por este cambio que justifique una limpieza destructiva.

## Validación

- CI de PR #1299 completada con PASS: Layer 1, Layer 2, suite offline completa, validadores SDK, ESLint, Gitleaks y calidad documental.
- No ejecutados Wix Runtime, Preview E2E, Graph, SharePoint ni operaciones con reservas reales.
- No se modifican reservas, CMS real, permisos ni datos históricos.


## Hallazgo adicional de compensación — SAGA-COMP-01 (P1)

La rama de error de `_compensateCreatedBookings` intentaba actualizar `writerIntent` antes de insertar la fila durable `COMPENSATION/PENDING`. Si la lectura de la transacción fallaba lanzando una excepción, la función podía salir antes de intentar encolar la compensación.

Corrección: la actualización de `writerIntent` queda aislada en try/catch best-effort; se registra su fallo, pero no impide intentar la cola durable. Si devuelve `ok:false`, también se registra la causa y se continúa.

Regresión estructural `COMPENSATION-QUEUE-02`: exige que el intento de cola esté después del try/catch del intent y no pueda quedar omitido por esa excepción.
