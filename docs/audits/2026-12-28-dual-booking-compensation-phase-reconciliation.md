# Reservas duales — reconciliación de compensaciones completadas y fase F2

Fecha: 2026-12-28  
Repositorio: `nachoortegazgz/marianmadridz`  
Entorno: Wix Editor clásico, sitio Published; consultas exclusivamente read-only durante esta auditoría.

## Evidencia Wix — ControlOperativo

Consulta paginada completa de `ControlOperativo`: 130 registros. Se encontraron 5 controles `COMPENSATION/CANCEL_BOOKING`, todos con estado superior y payload `COMPLETED`, `compensationStatus=COMPLETED`, `lastError=null` y `bookingStatusAfterRepair=CANCELED`.

Identificadores F1:
- `029b64eb-a850-40d1-97fe-a5d1db92a7e5`
- `9fd6a4d4-1ea3-4aca-887c-5b4fd77df62a`
- `02235a5c-7405-4046-ab4e-4d97b66d9f39`
- `48bebc28-1834-4d15-baea-5e873fcac617`
- `875dd82d-3d79-4636-a436-3385a4f55036`

## Verificación nativa

Bookings Reader V2 devolvió los cinco IDs, todos con `status=CANCELED`, `revision=2`, `paymentStatus=UNDEFINED` y `selectedPaymentOption=OFFLINE`. No faltó ningún ID.

Las cinco filas de `CitasF2` también muestran `bookingStatus=CANCELED`. Sin embargo, su forma de proyección es `bookingType=SIMPLE`, `pairToken=""`, `nativePhasePairUnknown=true`, y el metadato `meta.nativeBookingStatus=CREATED` es histórico. No se usa esa proyección para demostrar la ausencia de F2.

## Transacciones duales pendientes

Las cinco transacciones idempotentes relacionadas continúan con `payload.status=FAILED_RETRYABLE`, F1 `COMPENSATION_PENDING` y F2 `INTENT`, sin bookingId de F2.

Se ejecutaron cinco consultas nativas independientes para F2 usando serviceId, inicio, fin, contactId y recurso esperado, además de fecha de creación posterior al inicio de la operación. Las cinco devolvieron cero resultados y sin cursor siguiente.

Esta evidencia es suficiente para una reconciliación controlada solo después de comprobar caducidad del lease, antigüedad de la llamada Writer y fingerprint íntegro. No se modificaron las transacciones durante esta lectura.

## Causa raíz de la discrepancia

- `runPendingCompensationsJob` marca la compensación de F1 como completada después de verificar cancelación nativa.
- `_reconcileBookingCompensationByBookingId` marca F1 como `COMPENSATED`, pero deja F2 `INTENT` sin una lectura nativa de ausencia.
- No existe un job dedicado que vuelva a inspeccionar las compensaciones ya completadas cuyo estado transaccional no quedó reconciliado.
- El webhook de cancelación actualiza la proyección `CitasF2`, pero no actualiza la fase idempotente.

## Corrección integrada en PR

PR #1847 (MERGED mediante squash en `876fa211709e1152a0d56bdabb5bbe083da865e1`):  
`fix/dual-compensation-phase-reconciliation-v2-20261228`

- Comprueba que el lease expiró y que el Writer lleva más de dos timeouts de API.
- Consulta Bookings Reader V2 por serviceId, startDate, endDate y contactId; valida resourceId, fechas y createdDate en cada candidato.
- Marca la fase hermana `NOT_CREATED` solo cuando la consulta completa no encuentra candidato creado desde la llamada.
- Si encuentra reserva activa, ambigüedad, identidad incompleta o paginación incompleta, conserva `REPAIR_REQUIRED`.
- Añade `reconcileCompletedBookingCompensations`, job cada hora en minuto 40, para reconciliar colas de cancelación ya completadas y persistir el resultado idempotente.
- Añade contratos `COMPENSATION-05/06`.

## Límites y aceptación

- Esta intervención no ha escrito en Wix CMS, no ha ejecutado cron manual, no ha cancelado reservas, no ha creado reservas, no ha enviado notificaciones ni ha ejecutado pagos.
- La corrección está integrada en GitHub, pero no desplegada ni sincronizada en Wix Runtime. CI PASS en SHA PR `d76ea93e84e94c552ea4d062281c848cff59187f`: Backend offline quality gates #10965, Wix platform guards #944 y Documentation quality #4203.
- Las cinco transacciones existentes no se declaran reparadas hasta ejecutar el job con el SHA integrado y hacer read-back de las cinco fases F1/F2 y del estado terminal de cada transacción.
- AEAT/Veri*Factu: sin cambios en esta PR; permanece aislado.\n- El nuevo job está declarado en `jobs.config`, pero no se ha sincronizado ni activado en Wix.\n- RELEASE: NO-GO hasta sincronización Wix autorizada, ejecución controlada del job y verificación Runtime.
