# Linaje estático de productores, consumidores y campos CMS — Marian Madrid

**Fecha de auditoría:** 2026-12-22  
**Rama inspeccionada:** `docs/wix-cms-sharepoint-compliance-map-2026-12-22`  
**SHA de código inspeccionado:** base funcional `767b736e43161a931ddb619535dbdb2c8bcd4080`; documentación y registro de linaje actualizados en la rama de trabajo (ver SHA de rama en PR). No se atribuye el inventario live a un SHA funcional distinto.  
**Inventario:** 45 colecciones / 1.230 campos; registro JSON v1.4.0 con referencias estáticas de código por campo para los siete dominios prioritarios.

> **Alcance y honestidad:** esta es una inspección estática del grafo de código, validadores, constantes, hooks, eventos y jobs. No es una prueba Runtime Wix, una lectura de tenant ni una autorización de exportación. La existencia de un writer no demuestra que se ejecute; la existencia de un campo no demuestra que se rellene. Los estados de campo del JSON distinguen evidencia explícita, evidencia solo a nivel de colección y campos aún no trazados.

## 1. Hallazgos críticos y correcciones

1. **RAW no está retirado del código.** Se mantienen llamadas desde TPV ventas, TPV Z, reservas, fichajes y eventos eCommerce. El wrapper por defecto invoca `writeRawSourceEvent(input)` sin inyectar el adaptador `outbox`; `rawSourceWriterCore.js` exige `adapters.outbox.reserveEvent` y `markDelivered`, y falla con `RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`. `dispatchRawSourceBestEffort` captura el error y solo lo registra, sin romper la transacción Wix. El job de recuperación cada dos horas sigue declarado, pero no convierte las llamadas por defecto en captura durable. **No es una ruta de exportación sin pérdida.**
2. **El cierre Z v3 no escribe en `HistoricoCierresZ`.** `tpvCierres.web.js` escribe `TPV_LOGICAL_TICKET_Z` y el movimiento `CIERRE` mediante `tpvRepository.insertTpvEvent`, que persiste en `MovimientosCaja`; luego actualiza `CajaActual`. El envío RAW secundario etiqueta erróneamente `sourceCollection: "HistoricoCierresZ"`. `verifyNightlyZClosing` lee esa colección heredada, pero no crea el cierre.
3. **Contabilidad:** `accountingLedger.js::appendAccountingEntry` existe y construye `desgloseDetallado.accountCode`, `debitAmount`, `creditAmount` y `cashMovementId`. El validador exige esos subcampos y líneas balanceadas. El inventario plano de CMS solo ve el campo OBJECT `desgloseDetallado`; por tanto, la afirmación anterior de que el código carecía de cuenta/debe/haber era imprecisa. No se encontró caller de negocio del writer; no hay reglas PGC aprobadas ni posting automático demostrado.
4. **Jornada:** `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `ADJUSTMENTS_ENABLED=false`. El método devuelve `CLOCKING_WRITES_DISABLED` antes de insertar. El writer define eventos firmados, pero no genera por sí mismo un registro diario agregado de inicio/fin ni exporta legalmente la jornada.
5. **Reservas:** Bookings V2 nativo es la autoridad; `CitasF2` es una proyección insertada/reconciliada por backend. No debe tratarse como copia autoritativa del registro nativo ni como libro de pagos.

## 2. Matriz de dominio

| Colección | Autoridad y papel | Productor(es) estáticos | Consumidores estáticos | Destino candidato / decisión |
|---|---|---|---|---|
| `TransaccionesTPV` | TPV backend Velo; `orderId` enlaza al pedido eCommerce nativo. `TransaccionesTPV` es el registro de venta TPV, no el ledger de caja. | `tpvVentas.web.js::registrarVentaCore` (insert/update); `dataAccess.js` aplica `assertTransaccionesTPVRecord`. | `tpvRepository.js::queryTpvRecords` y `queryTpvExportRecordsPage`; `tpvRefunds.web.js`; `tpvCierres.web.js`; `tpvExport.web.js`. | 01_Facturacion_Emitida/AAAA/MM/Tickets_TPV_Individuales (candidato). No exportar hasta confirmar el documento original de venta y aprobar mapping fiscal. |
| `CajaActual` | Proyección/singleton operativo; nunca ledger ni evidencia única de movimiento. | `tpvRepository.js::initializeTpvCaja`, apertura de sesión, `persistTpvSessionClose`/proyección; `cajas.web.js::updateCajaActualFromMovement` para la proyección económica compatible. | `tpvRepository.js`, `tpvCaja.web.js`, `tpvCierres.web.js`, `eventLog.js`, `crons.js`. | No exportar como fuente de ventas. Snapshot técnico mínimo en 03_Cierres_Z_Diarios o 08_Auditoria_y_Trazabilidad solo si se aprueba finalidad. |
| `MovimientosCaja` | Ledger append-only físico/fiscal con dos contratos semánticos diferenciados por `recordSource`, `movementType` y envelope. | `tpvRepository.js::insertTpvEvent` para eventos TPV v3; `eventLog.js::registrarEventoEconomico` para movimientos económicos/fiscales. `cajas.web.js::registerManualTransaction` y `registerBookingPayment` son tombstones fail-closed, no writers. | `tpvRepository.js` y `tpvExport.web.js`; `fiscalAggregator.web.js`; `eventLog.js`; `cajas.web.js::updateCajaActualFromMovement`; `events.js` y `crons.js` para reconciliación. | 03_Cierres_Z_Diarios para evidencia de caja/cierre y 08_Auditoria_y_Trazabilidad para integridad; libros AEAT derivados solo tras aprobación. |
| `HistoricoCierresZ` | Colección histórica separada. No es el destino canónico del Cierre Z TPV v3. | No se encontró callsite activo de insert en el código inspeccionado. `tpvCierres.web.js` escribe el evento `TPV_LOGICAL_TICKET_Z` en `MovimientosCaja` y actualiza `CajaActual`. | `crons.js::verifyNightlyZClosing` hace lectura por `Z_<fecha>`; `data.js` bloquea update/remove; `dataAccess.js` valida inserciones. | No mapear como Z actual hasta encontrar y validar un productor activo. El documento Z v3 se deriva de `MovimientosCaja`/ticket lógico y la proyección de sesión. |
| `LibroAsientosContablesDetalle` | Ledger append-only de asientos; no es fuente original de ventas/pagos ni diario PGC completo certificado. | `accountingLedger.js::appendAccountingEntry` es un primitive writer disponible, pero no se encontró caller de negocio en el árbol inspeccionado. Requiere líneas balanceadas suministradas explícitamente. | El mismo módulo realiza lecturas fuertes, idempotencia y hash-chain; `dataAccess.js` valida inserción; `data.js` protege append-only. | 04_Libros_Registro_AEAT y/o 05_Paquetes_Gestoria_Trimestral solo cuando gestoría confirme libro/plan de cuentas y se apruebe el mapping. |
| `RegistrosHorariosStaff` | Eventos de fichaje Wix; identidad por resource/member context. | `horario.web.js::registrarFichajeCore` define el writer, pero `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `ADJUSTMENTS_ENABLED=false`; devuelve `CLOCKING_WRITES_DISABLED` antes de insertar. | `horario.web.js` consultas de historial/integridad; `validation.js::assertRegistrosHorariosStaff`. No se ha demostrado una exportación laboral operativa. | 07_Laboral_RD8_2019 con ACL laboral restringida, únicamente cuando el writer, pares diarios y export/read-back estén probados. |
| `CitasF2` | Wix Bookings V2 nativo es la autoridad de reserva y estado; `CitasF2` es proyección CMS reconciliable, no la reserva nativa. | `bookingCore.js::_persistBooking` inserta/actualiza proyección; `bookingSaga.js::executeBookingSaga` orquesta F1/F2; `events.js` sincroniza lifecycle nativo. | `events.js` pagos/cancelaciones/reprogramaciones; `crons.js` reconciliación y recuperación; `bookingCore.js` replay/colisiones; lectores de agenda según sus contratos. | 08_Auditoria_y_Trazabilidad con referencias mínimas. No exportar `contactDetails` completo ni duplicar el registro de Bookings. |

## 3. Evidencia por módulo

### TPV, ventas, pagos, caja y Z

- `src/backend/tpv/tpvVentas.web.js`: inserta/actualiza `TransaccionesTPV`; la ruta de venta usa el writer de ventas y el repositorio para reanudar/reconciliar intents. La validación de esquema está en `src/backend/validation.js::assertTransaccionesTPVRecord` (líneas 535–598).
- `src/backend/tpv/tpvRepository.js`: separa discriminadores lógicos `TPV_LOGICAL_*` de colecciones físicas. Ventas → `TransaccionesTPV`; eventos físicos/pagos/reembolsos/tickets X/Z → `MovimientosCaja`; sesiones → `CajaActual`; auditoría → `ControlOperativo`. El repositorio serializa secuencia/hash/idempotencia y lee de vuelta los registros.
- `src/backend/tpv/tpvCierres.web.js`: genera Ticket Z, persiste `TPV_LOGICAL_TICKET_Z` y movimiento `CIERRE` en `MovimientosCaja`, después proyecta cierre en `CajaActual`. El segundo recuento y la conciliación pertenecen a este flujo.
- `src/backend/tpv/tpvExport.web.js`: expone páginas de exportación de movimientos/auditoría, no es el writer transaccional.
- `src/backend/tpv/tpvRefunds.web.js`: consulta la venta y su elegibilidad, y coordina devoluciones con el repositorio nativo; no debe inferirse un refund a partir de una venta.
- `src/backend/eventLog.js::registrarEventoEconomico`: segundo contrato de movimientos económicos/fiscales en `MovimientosCaja`, con su propia normalización, payload fiscal, hash, lock y proyección. No es el writer de Z TPV v3.
- `src/backend/cajas.web.js::registerManualTransaction` y `registerBookingPayment`: interfaces tombstone fail-closed; no son productores activos. `updateCajaActualFromMovement` es una proyección y no un writer de movimientos.
- `src/backend/crons.js::verifyNightlyZClosing`: auditoría observacional por lectura de `HistoricoCierresZ`; si no encuentra Z, alerta para revisión manual. No escribe Z ni modifica `CajaActual`.

### Reservas

- `src/backend/booking/bookingCore.js::_persistBooking`: crea/actualiza la proyección `CitasF2` usando `BOOKING_FIELDS`; minimiza `contactDetails` a nombre, apellidos, email, teléfono e IDs de miembro/contacto cuando están presentes.
- `src/backend/booking/bookingSaga.js::executeBookingSaga`: orquesta la reserva nativa y persiste la proyección. La reserva F1/F2 se debe verificar por IDs nativos, recurso, slot, `pairToken` y relación de fases.
- `src/backend/events.js`: procesa los eventos Bookings V2 y reconcilia estados de `CitasF2` con Bookings nativo. Los crons recuperan proyecciones faltantes/inconsistentes; no convierten CitasF2 en fuente autoritativa.
- La Orders API de Wix eCommerce es la autoridad del pedido/pago nativo; `eCommerce/Orders` es vista WIX_APP. No equiparar booking, order, payment, refund y cash movement.

### Laboral

- `src/backend/horario.web.js::registrarFichajeCore` define los campos de evento, calcula fecha y claves Europe/Madrid, firma HMAC y hash, y valida el registro.
- `src/backend/internalConfig.js::STAFF_CLOCKING_CONFIG` mantiene escrituras y ajustes deshabilitados. El registro no es operativo por el mero hecho de existir el método.
- `clockInAt`, `clockOutAt`, `scheduledStartAt`, `scheduledEndAt`, `breakStartAt`, `breakEndAt`, `workedMinutes`, `breakMinutes` y `overtimeMinutes` aparecen en el esquema, pero el writer actual no los asigna. No declarar cumplimiento laboral ni generar hojas de horas completas hasta resolver su semántica y prueba diaria.

### Contabilidad

- `src/backend/accountingLedger.js::appendAccountingEntry` es un writer de líneas balanceadas con idempotencia, lock y hash-chain. El payload actual requiere al menos dos líneas y hasta 20; cada línea aporta `accountCode`, `debitAmount`, `creditAmount`.
- El escritor genera un subconjunto de campos CMS y los detalles anidados en `desgloseDetallado`. No se localizó un caller de negocio fuera de las pruebas offline. No se debe poblar automáticamente desde movimientos TPV hasta aprobar plan de cuentas, reglas, contrapartidas y conciliación.

## 4A. Actualización v1.4.0 — referencias por campo en código

El registro JSON v1.4.0 es la fuente de verdad del linaje por campo. Añade `codeReferences[]` y `codeReferenceCount` a cada campo de las siete colecciones prioritarias. Cada referencia conserva ruta, línea, clasificación heurística y fragmento de código. La clasificación sirve para navegar hasta el punto de uso; no es una prueba AST de flujo de datos ni demuestra que el valor se persista en Runtime.

| Colección | Campos | Con referencias literales | Sin referencia en módulos inspeccionados | Referencias registradas | Lectura correcta |
|---|---:|---:|---:|---:|---|
| `TransaccionesTPV` | 27 | 26 | 1 | 1.802 | Writer de venta y validación estática; revisar el subesquema de `lineas` y pago. |
| `CajaActual` | 87 | 82 | 5 | 1.260 | Proyección/snapshot; no es ledger. Las referencias deben clasificarse por writer, lectura y proyección. |
| `MovimientosCaja` | 118 | 85 | 33 | 1.645 | Dos contratos de ledger; separar `recordSource` y `movementType`. |
| `HistoricoCierresZ` | 67 | 26 | 41 | 460 | Referencias históricas/de lectura; no se encontró writer activo para Z v3. |
| `LibroAsientosContablesDetalle` | 104 | 81 | 23 | 1.159 | Referencias al primitive writer/validador; no se localizó caller de negocio. |
| `RegistrosHorariosStaff` | 48 | 28 | 20 | 445 | Referencias al writer deshabilitado; no demuestra jornada diaria completa. |
| `CitasF2` | 30 | 29 | 1 | 2.987 | Proyección de Bookings V2; no es autoridad de reserva. |
| **Total** | **481** | **357** | **124** | **9.758** | Evidencia estática de localización, no certificación de escritura. |

### Cómo interpretar las referencias

- `codeReferences` está limitada a un máximo de 12 referencias por campo para evitar inflar el registro; `codeReferenceCount` conserva el número detectado por el barrido.
- El barrido busca nombres literales de campos en módulos seleccionados por colección, excluye líneas que parecen comentarios y clasifica patrones de lectura/escritura/validación mediante heurísticas. Puede haber falsos positivos (constantes, nombres compartidos, validación genérica) y falsos negativos (spread, alias, destructuring, claves dinámicas, wrappers o llamadas indirectas).
- Para declarar productor se debe seguir el valor desde su origen hasta el objeto enviado al insert/update; para consumidor, desde el read/query hasta su uso observable. Una coincidencia de texto no satisface ese criterio.
- Los campos sin referencia no deben borrarse ni renombrarse por esta razón: pueden proceder de integraciones nativas Wix, hooks, payloads anidados, datos históricos o módulos no incluidos.
- El registro no incluye todavía subcampos internos exhaustivos de `lineas`, `paymentSelection`, `desgloseDetallado`, `contactDetails`, `sequenceCounters` y otros objetos; estos requieren contrato anidado separado.

### Consecuencias por dominio

1. **TPV:** el writer crea la transacción, pero `lineas` y `paymentSelection` necesitan subesquema validado y correspondencia con Orders/Order Transactions. No afirmar split tender o PDF original por la mera existencia de esos campos.
2. **Caja:** `CajaActual` es proyección de sesión. El ledger operativo es `MovimientosCaja`, con contratos TPV v3 y evento económico separados; el campo presente en una colección no se presupone presente en el otro.
3. **Z:** el Z v3 se registra en `MovimientosCaja` y proyecta `CajaActual`. `HistoricoCierresZ` es legado consultado por el cron nocturno; no mapear sus campos como Z vigente.
4. **Contabilidad:** el writer define `desgloseDetallado.accountCode/debitAmount/creditAmount/cashMovementId`, pero no se halló caller productivo. Sin plan de cuentas/reglas aprobadas, no hay posting automático.
5. **Reservas:** Bookings V2 es autoridad; `CitasF2` es proyección reconciliable. No exportar el objeto completo `contactDetails`.
6. **Laboral:** el writer de fichajes está bloqueado por flags. Las columnas de entrada/salida y pausas del esquema no las escribe el core actual; no se ha probado el registro diario exigido.

## 4. Linaje campo por campo de los siete dominios críticos

El siguiente índice enumera todos los campos del inventario de las siete colecciones prioritarias. La referencia de estado de campo que se muestra aquí es una fotografía previa de v1.3.0; el estado vigente y las referencias `path:line` están en el JSON v1.4.0. No usar las tablas copiadas aquí como fuente de verdad del estado actualizado.

### TransaccionesTPV — 27 campos

| Campo | Tipo Wix | Estado del linaje estático |
|---|---|---|
| `recordNature` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `operatorResourceId` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `recordTimestamp` | DATETIME | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `sessionId` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `orderId` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `lineas` | ARRAY | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `subtotalNeto` | NUMBER | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `subtotalNetoMinor` | NUMBER | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `impuestosTotal` | NUMBER | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `impuestosTotalMinor` | NUMBER | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `totalVenta` | NUMBER | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `totalVentaMinor` | NUMBER | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `medioPago` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `paymentSelection` | ARRAY | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `operatorId` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `createdAt` | DATETIME | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `status` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `sourceType` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `requiresReconciliation` | BOOLEAN | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `draftOrderReason` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `requestFingerprint` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `currency` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `traceId` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` |
| `_id` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |
| `_createdDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_updatedDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_owner` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |

### CajaActual — 87 campos

| Campo | Tipo Wix | Estado del linaje estático |
|---|---|---|
| `recordNature` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `fixtureId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `environment` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `commitSha` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `testRunId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `recordTimestamp` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `singletonKey` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `closedAt` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `closedBy` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `cierreZReference` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `openedAt` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `openedBy` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `operationDateHour` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `cashRegisterStatus` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `openingCashAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `openingCardAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `openingBizumAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `openingOtherAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `cashAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `cardAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `bizumAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `otherAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `cashMovementId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `lastMovementAt` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `snapshotSource` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `salesCount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `expectedCash` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `countedCash` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `difference` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `differenceReason` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `sequenceCounters` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `ticketSequence` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `lastOperationId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `lastOperationType` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `lastOperationAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `lastOperationPaymentMethod` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `lastOperationAt` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `lastOperationStatus` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `traceId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `posIntegrationStatus` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `ticketSyncStatus` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `orderId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `checkoutId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `paymentId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `transactionId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `paymentReference` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `paymentStatus` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `paymentMethod` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `paymentBreakdown` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `amountReceived` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `changeReturned` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `posPaymentStatus` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `posPaymentMethod` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `posPaymentProvider` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `posAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `posCurrency` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `posPaidAt` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `ticketNumber` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `ticketIssuedAt` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `ticketType` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `ticketSeries` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `lineItems` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `conceptOperations` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `conceptQuantities` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `customerName` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `customerTaxId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `customerAddress` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `netPrice` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `discountAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `roundingAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `taxableBaseTotal` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `appliedTax` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `taxTotal` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `ticketTotal` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `fiscalText` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `verifactuReference` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `verificationQr` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `ticketXControlReference` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `contactId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `catalogItemId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `serviceId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `bookingId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `snapshotUpdatedAt` | ARRAY | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `_id` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |
| `_createdDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_updatedDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_owner` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |

### MovimientosCaja — 118 campos

| Campo | Tipo Wix | Estado del linaje estático |
|---|---|---|
| `resourceId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `staffResourceId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `fixtureId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `environment` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `commitSha` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `testRunId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `tipoImpositivo` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `fechaExpedicionFactura` | DATE | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `tipoFactura` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `numSerieFactura` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `recordNature` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `workDate` | DATE | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `memberId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `laborRecordId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `cashDenominationBreakdown` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `nextCashBalance` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `previousCashBalance` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `cashOperationType` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `cashMovementType` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `documentType` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `payee` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `userRole` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `approvedByUserId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `correctionRequestedBy` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `reviewedByUserId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `authorizedByUserId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `confirmedByUserId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `createdByUserId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `closedAt` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `confirmedAt` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `journalEntryId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `incidentId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `cashCountId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `openingId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `auditEventId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `documentId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `payloadAEAT` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `NIFEmisor` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `NIFDestinatario` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `IRPFWithholdingRate` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `IRPFWithholdingAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `baseImponibleOImporteNoSujeto` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `signatureAlgorithm` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `hashAlgorithm` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `verificationQR` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `digitalSignature` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `generationTimestamp` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `serviceIdRedeemed` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `giftCardOperation` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `giftCardId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `accountingSign` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `lineItems` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `recordSource` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `desgloseDetallado` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `bankReconciliationReference` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `vatAccrualStatus` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `linkedAdvanceId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `article20Exempt` | BOOLEAN | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `cashBasisRegime` | BOOLEAN | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `nonSubjectReason` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `issuerThirdPartyTaxId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `thirdPartyLegalName` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `issuedByThirdPartyOrRecipient` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `isB2B` | BOOLEAN | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `issuerLegalName` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `correctionAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `issuerInvoiceNumber` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `previousInvoiceIssueDate` | DATE | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `previousInvoiceNumber` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `correctionReason` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `withholdingBase` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `surchargeRate` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `linkedBookingIds` | ARRAY_STRING | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `bookingId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `hash` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `amount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `taxAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `taxBase` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `sequenceNumber` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `transactionId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `previousRecordHash` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `recordTimestamp` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `schemaVersion` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `traceId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `movementType` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `totalAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `paymentMethod` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `channelType` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `operationDescription` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `fechaOperacion` | DATE | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `recipientLegalName` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `recipientAddress` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `payloadFiscal` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `sistemaInformatico` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `estadoEnvioAEAT` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `csvAEAT` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `fechaEnvioAEAT` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `tipoRectificativa` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `previousInvoiceId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `claveRegimen` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `calificacionOperacion` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `operacionExenta` | BOOLEAN | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `inversionSujetoPasivo` | BOOLEAN | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `surchargeAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `fiscalRole` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `eventType` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `thirdPartyId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `catalogId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `pairToken` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `orderId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `refundId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `fiscalPeriod` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `accountingAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `projectionStatus` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `_id` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |
| `_createdDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_updatedDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_owner` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |

### HistoricoCierresZ — 67 campos

| Campo | Tipo Wix | Estado del linaje estático |
|---|---|---|
| `totalTips` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `recordNature` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `workDate` | DATE | `NO_ACTIVE_WRITER_FIELD` |
| `memberId` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `staffResourceId` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `laborRecordId` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `snapshotJSON` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `closedAt` | DATETIME | `NO_ACTIVE_WRITER_FIELD` |
| `timeZone` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `closingSchemaVersion` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `closingSource` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `auditedRecordsCount` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `taxTypeBreakdown` | OBJECT | `NO_ACTIVE_WRITER_FIELD` |
| `movementTypeBreakdown` | OBJECT | `NO_ACTIVE_WRITER_FIELD` |
| `endTicketNumber` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `startTicketNumber` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `totalOperations` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `totalAdjustments` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `closeDate` | DATE | `NO_ACTIVE_WRITER_FIELD` |
| `totalRefunds` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `fiscalPeriod` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `totalTaxAmount` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `totalTaxBase` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `totalOnline` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `totalBizum` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `totalCard` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `totalCash` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `closedBy` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `recordDomain` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `closingStatus` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `operationDate` | DATE | `NO_ACTIVE_WRITER_FIELD` |
| `consolidatedTotalAmount` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `grossSalesTotal` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `netTaxableAmount` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `netTaxAmount` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `totalesMedioPago` | OBJECT | `NO_ACTIVE_WRITER_FIELD` |
| `startSequence` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `endSequence` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `startRecordHash` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `endRecordHash` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `isIntegrityVerified` | BOOLEAN | `NO_ACTIVE_WRITER_FIELD` |
| `closingHash` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `closingSignature` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `closingSignatureStatus` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `verifiedAt` | DATETIME | `NO_ACTIVE_WRITER_FIELD` |
| `approverUser` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `estadoEnvioAEAT` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `traceId` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `inventoryClosingId` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `fiscalYear` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `closingType` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `sku` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `wixProductId` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `stockQuantity` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `unitCost` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `stockValue` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `cuentaContable` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `summaryData` | OBJECT | `NO_ACTIVE_WRITER_FIELD` |
| `invoiceData` | OBJECT | `NO_ACTIVE_WRITER_FIELD` |
| `packageStatus` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `packageVersion` | NUMBER | `NO_ACTIVE_WRITER_FIELD` |
| `sentTo` | TEXT | `NO_ACTIVE_WRITER_FIELD` |
| `sentAt` | DATETIME | `NO_ACTIVE_WRITER_FIELD` |
| `_id` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |
| `_createdDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_updatedDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_owner` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |

### LibroAsientosContablesDetalle — 104 campos

| Campo | Tipo Wix | Estado del linaje estático |
|---|---|---|
| `resourceId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `recordNature` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `workDate` | DATE | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `memberId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `laborRecordId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `fechaEnvioAEAT` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `sequenceNumber` | NUMBER | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `documentId` | TEXT | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `auditEventId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `transactionId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `orderId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `bookingId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `linkedBookingIds` | ARRAY_STRING | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `refundId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `linkedAdvanceId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `journalEntryId` | TEXT | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `incidentId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `staffResourceId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `catalogId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `thirdPartyId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `pairToken` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `giftCardId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `giftCardOperation` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `serviceIdRedeemed` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `recordSource` | TEXT | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `recordTimestamp` | DATETIME | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `generationTimestamp` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `fechaOperacion` | DATE | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `fechaExpedicionFactura` | DATE | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `confirmedAt` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `closedAt` | DATETIME | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `fiscalPeriod` | TEXT | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `schemaVersion` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `traceId` | TEXT | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `eventType` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `movementType` | TEXT | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `paymentMethod` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `channelType` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `operationDescription` | TEXT | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `amount` | NUMBER | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `totalAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `accountingAmount` | NUMBER | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `accountingSign` | NUMBER | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `taxBase` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `taxAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `tipoImpositivo` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `correctionAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `correctionReason` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `surchargeRate` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `surchargeAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `withholdingBase` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `IRPFWithholdingRate` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `IRPFWithholdingAmount` | NUMBER | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `lineItems` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `desgloseDetallado` | OBJECT | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `bankReconciliationReference` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `projectionStatus` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `NIFEmisor` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `issuerLegalName` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `issuerThirdPartyTaxId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `thirdPartyLegalName` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `issuedByThirdPartyOrRecipient` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `NIFDestinatario` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `recipientLegalName` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `recipientAddress` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `isB2B` | BOOLEAN | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `tipoFactura` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `numSerieFactura` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `claveRegimen` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `calificacionOperacion` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `fiscalRole` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `operacionExenta` | BOOLEAN | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `article20Exempt` | BOOLEAN | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `cashBasisRegime` | BOOLEAN | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `nonSubjectReason` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `tipoRectificativa` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `previousInvoiceId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `previousInvoiceNumber` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `previousInvoiceIssueDate` | DATE | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `inversionSujetoPasivo` | BOOLEAN | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `payloadFiscal` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `payloadAEAT` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `sistemaInformatico` | OBJECT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `estadoEnvioAEAT` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `csvAEAT` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `verificationQR` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `digitalSignature` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `signatureAlgorithm` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `hashAlgorithm` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `hash` | TEXT | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `previousRecordHash` | TEXT | `WRITER_PAYLOAD_FIELD_NO_PRODUCTION_CALLER` |
| `createdByUserId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `confirmedByUserId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `authorizedByUserId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `reviewedByUserId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `approvedByUserId` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `correctionRequestedBy` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `userRole` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `payee` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `documentType` | TEXT | `COLLECTION_LEVEL_ONLY_FIELD_OWNERSHIP_PENDING` |
| `_id` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |
| `_createdDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_updatedDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_owner` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |

### RegistrosHorariosStaff — 48 campos

| Campo | Tipo Wix | Estado del linaje estático |
|---|---|---|
| `resourceId` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `recordNature` | TEXT | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `memberId` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `employeeNumber` | TEXT | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `staffName` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `workplaceId` | TEXT | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `workplaceName` | TEXT | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `recordId` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `laborRecordId` | TEXT | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `clockEventType` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `recordType` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `source` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `recordedAt` | DATETIME | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `recordedTime` | DATETIME | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `workDate` | DATE | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `dayKey` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `monthKey` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `timeZone` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `clockInAt` | DATETIME | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `clockOutAt` | DATETIME | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `workedMinutes` | NUMBER | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `scheduledStartAt` | DATETIME | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `scheduledEndAt` | DATETIME | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `breakStartAt` | DATETIME | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `breakEndAt` | DATETIME | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `breakMinutes` | NUMBER | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `overtimeMinutes` | NUMBER | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `absenceType` | TEXT | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `isManualAdjustment` | BOOLEAN | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `adjustmentReason` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `adjustedAt` | DATETIME | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `adjustedByUserId` | TEXT | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `registeredBy` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `registeredByMemberId` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `approvedByUserId` | TEXT | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `reviewedByUserId` | TEXT | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `deviceId` | TEXT | `SCHEMA_FIELD_NOT_WRITTEN_BY_CURRENT_TIMEclock_CORE` |
| `deviceIpAddress` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `signature` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `recordHash` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `previousRecordHash` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `schemaVersion` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `traceId` | TEXT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `meta` | OBJECT | `WRITER_FIELD_BUT_FEATURE_DISABLED` |
| `_id` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |
| `_createdDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_updatedDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_owner` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |

### CitasF2 — 30 campos

| Campo | Tipo Wix | Estado del linaje estático |
|---|---|---|
| `slotStart` | DATETIME | `STATIC_BOOKING_PROJECTION_FIELD` |
| `recordNature` | TEXT | `SCHEMA_FIELD_OR_HOOK_DERIVED_REQUIRES_TRACE` |
| `timeZone` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `cancellationReason` | TEXT | `SCHEMA_FIELD_OR_HOOK_DERIVED_REQUIRES_TRACE` |
| `privacyNoticePurpose` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `privacyNoticeAcceptedAt` | DATETIME | `STATIC_BOOKING_PROJECTION_FIELD` |
| `privacyNoticeVersion` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `totalAmount` | NUMBER | `STATIC_BOOKING_PROJECTION_FIELD` |
| `slotEnd` | DATETIME | `STATIC_BOOKING_PROJECTION_FIELD` |
| `bookingId` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `traceId` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `bookingType` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `bookingStatus` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `paymentStatus` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `serviceId` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `resourceId` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `pairToken` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `dateYmd` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `scheduleId` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `contactDetails` | OBJECT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `cashMovementId` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `revision` | NUMBER | `STATIC_BOOKING_PROJECTION_FIELD` |
| `_id` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |
| `meta` | OBJECT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `_createdDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_updatedDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` |
| `_owner` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` |
| `orderId` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `thirdPartyId` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |
| `catalogId` | TEXT | `STATIC_BOOKING_PROJECTION_FIELD` |

## 5. Circuito RAW residual y decisión

Callsites todavía presentes:
- `tpvVentas.web.js` tras persistir una venta TPV (payload resumido).
- `tpvCierres.web.js` tras un cierre Z (payload resumido; declara erróneamente HistoricoCierresZ como sourceCollection).
- `bookingSaga.js` tras crear booking (payload resumido de Bookings).
- `horario.web.js` tras fichaje (payload resumido; el writer de fichajes está actualmente deshabilitado).
- `events.js` para ORDER_CREATED/UPDATED/CANCELED, cambios de estado de pago y snapshots de refund; el productor eCommerce conserva estructura del evento y redacta campos sensibles.

El dispatch predeterminado no proporciona el adaptador atómico requerido. El cron `recoverRawSourceOutboxJob` está en `jobs.config` con `0 */2 * * *` y consume la outbox si hubiera registros pendientes. La ruta no satisface captura sin pérdida, no debe describirse como activa ni utilizarse como fundamento de exportación. Su retirada exige una PR de código separada, eliminación de todos los callsites, job, endpoints/telemetría/tests RAW y revisión de consumidores; conservar las funciones C3 de `sharePointGraph.js`.

## 6. Reglas de exportación resultantes

1. No exportar campos solo porque existan en CMS. Cada fila debe pasar de `NOT_APPROVED` a mapping revisado con productor, consumidor, finalidad, base jurídica, retención, minimización, transformación, libro/hoja/columna y prueba de read-back.
2. `CajaActual` nunca sustituye a `MovimientosCaja`; `HistoricoCierresZ` no sustituye al Ticket Z v3 de `MovimientosCaja`.
3. `CitasF2` no sustituye a Bookings V2; `eCommerce/Orders` no sustituye a Orders API; Stores/Orders no debe duplicar el pedido.
4. No producir asientos PGC hasta que exista un caller autorizado y mapping contable aprobado. El subobjeto `desgloseDetallado` requiere schema anidado documentado.
5. No exportar jornada como cumplimiento laboral mientras el writer esté deshabilitado y no se demuestre el registro diario completo.
6. Los datos personales de clientes/staff deben pasar por allowlist por finalidad; excluir perfiles Members completos y reducir contacto en reservas.
7. No habilitar SharePoint write ni Power Automate writer. La arquitectura vigente reserva el writer de documentos a backend Wix/Graph; PA queda en observación, alertas y conciliación.

## 7. Validaciones pendientes para cerrar linaje

- Completar field-level tracing de las 749 filas inicialmente no inspeccionadas y 282 con evidencia solo de colección. En v1.4.0 se añadió un barrido literal de referencias para los siete dominios (no AST/dataflow): 481 campos examinados; 357 tienen al menos una referencia literal y 124 no la tienen en los módulos inspeccionados. Los campos con referencias siguen necesitando interpretación semántica y prueba; las 38 colecciones restantes no han sido auditadas campo a campo.
- Inspeccionar schema anidado de `lineas`, `paymentSelection`, `payloadFiscal`, `desgloseDetallado`, `contactDetails`, `sequenceCounters` y objetos de jornada.
- Obtener lectura live Wix de esquema/revisión y datos actuales; el SHA no demuestra tenant.
- Ejecutar solo en entorno de prueba aislado y autorizado: persistencia, lectura posterior, concurrencia, idempotencia, conciliación y export/read-back Graph.
- No declarar conformidad legal, laboral, contable o fiscal a partir de la inspección estática.

## 8. Referencias de código

- `src/backend/internalConfig.js`: colecciones físicas, discriminadores lógicos, campos de reservas/jornada y feature gates.
- `src/backend/dataAccess.js` y `src/backend/validation.js`: validación central de inserciones.
- `src/backend/data.js` y `src/backend/dataAccessPolicy.js`: hooks y políticas append-only.
- `src/backend/tpv/tpvRepository.js`, `tpvVentas.web.js`, `tpvCierres.web.js`, `tpvRefunds.web.js`, `tpvExport.web.js`: TPV.
- `src/backend/booking/bookingCore.js`, `bookingSaga.js`, `src/backend/events.js`, `src/backend/crons.js`: reservas y reconciliación.
- `src/backend/horario.web.js`: fichajes.
- `src/backend/accountingLedger.js`, `src/backend/eventLog.js`, `src/backend/cajas.web.js`, `src/backend/fiscalAggregator.web.js`: contabilidad, movimientos y caja.
- `src/backend/exports/rawSourceWriterCore.js`, `rawSourceDispatch.js`, `rawSourceEcomProducers.js`, `rawBookingLifecycle.js`, `src/backend/jobs.config`: wiring RAW residual.
