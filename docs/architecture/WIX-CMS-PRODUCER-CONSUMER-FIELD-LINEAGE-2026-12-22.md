> **Nota de vigencia 2026-12-28:** este documento conserva el análisis de campos de la versión anterior. `accountingLedger.js` y sus referencias de línea son históricos: el módulo se retiró en PR #2098 por ausencia de callers. `LibroAsientosContablesDetalle` y los hooks de integridad CMS permanecen, pero no existe writer PGC activo.

> **Rectificación de estado — 2026-12-22:** los hallazgos RAW que siguen en el cuerpo describen la baseline auditada y son evidencia histórica, no el diseño vigente. El propietario ha ordenado retirar Outbox, productores, dispatch, recovery, parity y cron; PR #1584 está integrada en main (merge SHA 27d3caf68f48d573fcf0e44f3162aeb931566ea4). Se preservan las escrituras en colecciones fuente. RawSourceOutbox fue eliminada de CMS (DELETE 200; GET 404 WDE0025, 0 filas antes del borrado). Falta sincronizar y validar Wix Classic Runtime; el exportador general de colecciones Wix→SharePoint queda como trabajo distinto y pendiente.

> **Reconciliación con arquitectura Wix-first — 2026-12-22:** este informe conserva el linaje estático de siete colecciones críticas. La arquitectura/destinos actuales se rigen por [WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE](WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) y el [registro canónico de 1.230 campos](WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json). La antigua matriz v1.4.0 separada se retira para evitar dos registros competidores. El registro canónico conserva ahora `lineageAudit`, `producerModules`, `consumerModules`, `codeReferences`, recuentos y placeholders QA válidos por campo. Los 481 campos de las siete colecciones tienen revisión estática; 357 contienen referencias literales y 124 no tienen coincidencias en los módulos inspeccionados; los 749 restantes siguen sin inspección de linaje. 0 columnas legales Excel están aprobadas.
>
> **Verificación de baseline:** el SHA de código inspeccionado fue `767b736e43161a931ddb619535dbdb2c8bcd4080`. Comparé 18 módulos de productores/consumidores entre esa baseline y main `08f10400eb97ab723bb98e960511ce885b8792bd`; los contenidos son byte-idénticos. Esto valida que las referencias estáticas de esos módulos siguen correspondiendo al código main leído, pero no acredita Runtime ni ejecución.
>
> **Cambio de arquitectura:** los callsites RAW/outbox descritos en el informe son evidencia de la baseline auditada, no código vigente objetivo. La rama remove-rawsource-outbox-pipeline-20261222 retira esos módulos, callsites, endpoints y cron; RawSourceOutbox ya fue eliminada de CMS (GET 404 WDE0025). Wix backend + Graph es el writer externo objetivo único; Power Automate solo observación, alertas y conciliación. Los destinos de esta revisión son candidatos del registro canónico, no autorizaciones de exportación.

---

# Linaje estático de productores, consumidores y campos CMS — Marian Madrid

**Fecha de auditoría:** 2026-12-22  
**Rama inspeccionada:** `docs/wix-cms-sharepoint-compliance-map-2026-12-22`  
**SHA de código inspeccionado:** base funcional `767b736e43161a931ddb619535dbdb2c8bcd4080`; documentación y registro de linaje actualizados en la rama de trabajo (ver SHA de rama en PR). No se atribuye el inventario live a un SHA funcional distinto.  
**Inventario:** 45 colecciones / 1.230 campos; registro JSON v1.4.0 con referencias estáticas de código por campo para los siete dominios prioritarios.

> **Alcance y honestidad:** esta es una inspección estática del grafo de código, validadores, constantes, hooks, eventos y jobs. No es una prueba Runtime Wix, una lectura de tenant ni una autorización de exportación. La existencia de un writer no demuestra que se ejecute; la existencia de un campo no demuestra que se rellene. Los estados de campo del JSON distinguen evidencia explícita, evidencia solo a nivel de colección y campos aún no trazados.

## 1. Hallazgos críticos y correcciones

1. **RAW no está retirado del código.** Se mantienen llamadas desde TPV ventas, TPV Z, reservas, fichajes y eventos eCommerce. El wrapper por defecto invoca `writeRawSourceEvent(input)` sin inyectar el adaptador `outbox`; `rawSourceWriterCore.js` exige `adapters.outbox.reserveEvent` y `markDelivered`, y falla con `RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`. `dispatchRawSourceBestEffort` captura el error y solo lo registra, sin romper la transacción Wix. El job de recuperación cada dos horas sigue declarado, pero no convierte las llamadas por defecto en captura durable. **No es una ruta de exportación sin pérdida.**
2. **El cierre Z v3 no escribe en `HistoricoCierresZ`.** `tpvCierres.web.js` escribe `TPV_LOGICAL_TICKET_Z` y el movimiento `CIERRE` mediante `tpvRepository.insertTpvEvent`, que persiste en `MovimientosCaja`; luego actualiza `CajaActual`. El envío RAW secundario etiqueta erróneamente `sourceCollection: "HistoricoCierresZ"`. `verifyNightlyZClosing` lee esa colección heredada, pero no crea el cierre.
3. **Contabilidad (snapshot histórico):** el writer `accountingLedger.js::appendAccountingEntry` fue retirado en PR #2098. El snapshot de campos que sigue construía `desgloseDetallado.accountCode`, `debitAmount`, `creditAmount` y `cashMovementId`. El validador exige esos subcampos y líneas balanceadas. El inventario plano de CMS solo ve el campo OBJECT `desgloseDetallado`; por tanto, la afirmación anterior de que el código carecía de cuenta/debe/haber era imprecisa. No se encontró caller de negocio del writer; no hay reglas PGC aprobadas ni posting automático demostrado.
4. **Jornada:** `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `ADJUSTMENTS_ENABLED=false`. El método devuelve `CLOCKING_WRITES_DISABLED` antes de insertar. El writer define eventos firmados, pero no genera por sí mismo un registro diario agregado de inicio/fin ni exporta legalmente la jornada.
5. **Reservas:** Bookings V2 nativo es la autoridad; `CitasF2` es una proyección insertada/reconciliada por backend. No debe tratarse como copia autoritativa del registro nativo ni como libro de pagos.

## 2. Matriz de dominio

| Colección | Autoridad y papel | Productor(es) estáticos | Consumidores estáticos | Destino candidato / decisión |
|---|---|---|---|---|
| `TransaccionesTPV` | TPV backend Velo; `orderId` enlaza al pedido eCommerce nativo. `TransaccionesTPV` es el registro de venta TPV, no el ledger de caja. | `tpvVentas.web.js::registrarVentaCore` (insert/update); `dataAccess.js` aplica `assertTransaccionesTPVRecord`. | `tpvRepository.js::queryTpvRecords` y `queryTpvExportRecordsPage`; `tpvRefunds.web.js`; `tpvCierres.web.js`; `tpvExport.web.js`. | 01_Facturacion_Emitida/AAAA/MM/Tickets_TPV_Individuales (candidato). No exportar hasta confirmar el documento original de venta y aprobar mapping fiscal. |
| `CajaActual` | Proyección/singleton operativo; nunca ledger ni evidencia única de movimiento. | `tpvRepository.js::initializeTpvCaja`, apertura de sesión, `persistTpvSessionClose`/proyección; `cajas.web.js::updateCajaActualFromMovement` para la proyección económica compatible. | `tpvRepository.js`, `tpvCaja.web.js`, `tpvCierres.web.js`, `eventLog.js`, `crons.js`. | No exportar como fuente de ventas ni ledger. Es proyección/singleton; no mapear a una hoja de hechos. |
| `MovimientosCaja` | Ledger append-only físico/fiscal con dos contratos semánticos diferenciados por `recordSource`, `movementType` y envelope. | `tpvRepository.js::insertTpvEvent` para eventos TPV v3; `eventLog.js::registrarEventoEconomico` para movimientos económicos/fiscales. `cajas.web.js::registerManualTransaction` y `registerBookingPayment` son tombstones fail-closed, no writers. | `tpvRepository.js` y `tpvExport.web.js`; `fiscalAggregator.web.js`; `eventLog.js`; `cajas.web.js::updateCajaActualFromMovement`; `events.js` y `crons.js` para reconciliación. | 03_Cierres_Z_Diarios/Registro_Caja_y_Cierres.xlsx y 08_Auditoria_y_Trazabilidad para manifiestos/integridad; libros AEAT derivados solo tras aprobación. |
| `HistoricoCierresZ` | Colección histórica separada. No es el destino canónico del Cierre Z TPV v3. | No se encontró callsite activo de insert en el código inspeccionado. `tpvCierres.web.js` escribe el evento `TPV_LOGICAL_TICKET_Z` en `MovimientosCaja` y actualiza `CajaActual`. | `crons.js::verifyNightlyZClosing` hace lectura por `Z_<fecha>`; `data.js` bloquea update/remove; `dataAccess.js` valida inserciones. | No mapear como Z actual: estructura histórica sin writer v3 acreditado. El documento Z v3 se deriva de `MovimientosCaja`/ticket lógico y la proyección de sesión. |
| `LibroAsientosContablesDetalle` | Ledger append-only de asientos; no es fuente original de ventas/pagos ni diario PGC completo certificado. | `accountingLedger.js::appendAccountingEntry` es un primitive writer disponible, pero no se encontró caller de negocio en el árbol inspeccionado. Requiere líneas balanceadas suministradas explícitamente. | El mismo módulo realiza lecturas fuertes, idempotencia y hash-chain; `dataAccess.js` valida inserción; `data.js` protege append-only. | 05_Paquetes_Gestoria_Trimestral/Paquete_Gestoria.xlsx → AsientosPropuestos (solo candidato derivado), cuando gestoría confirme obligación/plan de cuentas y apruebe el mapping. No generar Diario PGC por inferencia. |
| `RegistrosHorariosStaff` | Eventos de fichaje Wix; identidad por resource/member context. | `horario.web.js::registrarFichajeCore` define el writer, pero `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `ADJUSTMENTS_ENABLED=false`; devuelve `CLOCKING_WRITES_DISABLED` antes de insertar. | `horario.web.js` consultas de historial/integridad; `validation.js::assertRegistrosHorariosStaff`. No se ha demostrado una exportación laboral operativa. | 07_Laboral_RD8_2019/Registro_Jornada.xlsx → Jornada (candidato), con ACL laboral restringida, únicamente cuando el writer, pares diarios y export/read-back estén probados. |
| `CitasF2` | Wix Bookings V2 nativo es la autoridad de reserva y estado; `CitasF2` es proyección CMS reconciliable, no la reserva nativa. | `bookingCore.js::_persistBooking` inserta/actualiza proyección; `bookingSaga.js::executeBookingSaga` orquesta F1/F2; `events.js` sincroniza lifecycle nativo. | `events.js` pagos/cancelaciones/reprogramaciones; `crons.js` reconciliación y recuperación; `bookingCore.js` replay/colisiones; lectores de agenda según sus contratos. | 08_Auditoria_y_Trazabilidad con referencias mínimas de eventos Bookings V2. No exportar `contactDetails` completo ni duplicar el registro de Bookings. |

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

El siguiente registro deriva de JSON schemaVersion 1.4.0. Incluye los 481 campos de las siete colecciones prioritarias. Para cada campo muestra su estado y hasta dos referencias de código con ruta y línea; si existen más, se indica el número de coincidencias detectadas.

**Advertencia:** las referencias provienen de búsqueda literal heurística en módulos seleccionados. Una coincidencia no demuestra que el valor llegue al insert/update ni que el consumidor lo use semánticamente. Los fragmentos son pistas para revisión manual, no pruebas AST, Runtime o de datos no nulos. Los campos sin coincidencia no se consideran obsoletos ni se eliminan. La fuente de verdad completa es el JSON, que conserva hasta 12 referencias por campo y el recuento total.

### TransaccionesTPV — 27 campos (TPV — venta individual)

| Campo | Tipo Wix | Estado linaje v1.4.0 | Referencias de código (muestra) |
|---|---|---|---|
| `recordNature` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `operatorResourceId` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:512 (WRITE_OR_PROJECTION); src/backend/tpv/tpvVentas.web.js:811 (REFERENCE); +15 coincidencias |
| `recordTimestamp` | DATETIME | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:394 (READ_OR_QUERY); src/backend/tpv/tpvVentas.web.js:707 (WRITE_OR_PROJECTION); +34 coincidencias |
| `sessionId` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:260 (WRITE_OR_PROJECTION); src/backend/tpv/tpvVentas.web.js:335 (WRITE_OR_PROJECTION); +239 coincidencias |
| `orderId` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:249 (READ_OR_QUERY); src/backend/tpv/tpvVentas.web.js:261 (WRITE_OR_PROJECTION); +200 coincidencias |
| `lineas` | ARRAY | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:100 (READ_OR_QUERY); src/backend/tpv/tpvVentas.web.js:102 (WRITE_OR_PROJECTION); +30 coincidencias |
| `subtotalNeto` | NUMBER | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:138 (WRITE_OR_PROJECTION); src/backend/tpv/tpvVentas.web.js:265 (WRITE_OR_PROJECTION); +9 coincidencias |
| `subtotalNetoMinor` | NUMBER | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:941 (WRITE_OR_PROJECTION); src/backend/tpv/tpvVentas.web.js:1104 (READ_OR_QUERY); +2 coincidencias |
| `impuestosTotal` | NUMBER | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:139 (WRITE_OR_PROJECTION); src/backend/tpv/tpvVentas.web.js:266 (WRITE_OR_PROJECTION); +8 coincidencias |
| `impuestosTotalMinor` | NUMBER | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:943 (WRITE_OR_PROJECTION); src/backend/tpv/tpvVentas.web.js:1105 (READ_OR_QUERY); +6 coincidencias |
| `totalVenta` | NUMBER | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:104 (WRITE_OR_PROJECTION); src/backend/tpv/tpvVentas.web.js:140 (WRITE_OR_PROJECTION); +11 coincidencias |
| `totalVentaMinor` | NUMBER | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:209 (READ_OR_QUERY); src/backend/tpv/tpvVentas.web.js:264 (WRITE_OR_PROJECTION); +20 coincidencias |
| `medioPago` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:190 (WRITE_OR_PROJECTION); src/backend/tpv/tpvVentas.web.js:217 (READ_OR_QUERY); +25 coincidencias |
| `paymentSelection` | ARRAY | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:187 (WRITE_OR_PROJECTION); src/backend/tpv/tpvVentas.web.js:207 (WRITE_OR_PROJECTION); +43 coincidencias |
| `operatorId` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:132 (READ_OR_QUERY); src/backend/tpv/tpvVentas.web.js:513 (WRITE_OR_PROJECTION); +65 coincidencias |
| `createdAt` | DATETIME | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:268 (WRITE_OR_PROJECTION); src/backend/tpv/tpvVentas.web.js:343 (WRITE_OR_PROJECTION); +26 coincidencias |
| `status` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:259 (READ_OR_QUERY); src/backend/tpv/tpvVentas.web.js:307 (WRITE_OR_PROJECTION); +214 coincidencias |
| `sourceType` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:300 (WRITE_OR_PROJECTION); src/backend/tpv/tpvVentas.web.js:373 (WRITE_OR_PROJECTION); +32 coincidencias |
| `requiresReconciliation` | BOOLEAN | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:251 (READ_OR_QUERY); src/backend/tpv/tpvVentas.web.js:294 (WRITE_OR_PROJECTION); +67 coincidencias |
| `draftOrderReason` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:250 (READ_OR_QUERY); src/backend/tpv/tpvVentas.web.js:252 (READ_OR_QUERY); +20 coincidencias |
| `requestFingerprint` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:708 (WRITE_OR_PROJECTION); src/backend/tpv/tpvVentas.web.js:809 (REFERENCE); +27 coincidencias |
| `currency` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:170 (WRITE_OR_PROJECTION); src/backend/tpv/tpvVentas.web.js:269 (WRITE_OR_PROJECTION); +25 coincidencias |
| `traceId` | TEXT | `STATIC_WRITER_AND_VALIDATOR_FIELD` | src/backend/tpv/tpvVentas.web.js:75 (REFERENCE); src/backend/tpv/tpvVentas.web.js:92 (REFERENCE); +451 coincidencias |
| `_id` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` | src/backend/tpv/tpvVentas.web.js:258 (READ_OR_QUERY); src/backend/tpv/tpvVentas.web.js:262 (READ_OR_QUERY); +151 coincidencias |
| `_createdDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` | src/backend/tpv/tpvVentas.web.js:268 (READ_OR_QUERY); src/backend/tpv/tpvVentas.web.js:343 (READ_OR_QUERY); +18 coincidencias |
| `_updatedDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` | src/backend/tpv/tpvRepository.js:398 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:906 (WRITE_OR_PROJECTION); +12 coincidencias |
| `_owner` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` | src/backend/validation.js:501 (VALIDATION_OR_HOOK); src/backend/dataAccess.js:520 (VALIDATION_OR_HOOK) |

### CajaActual — 87 campos (Caja — snapshot/proyección de sesión)

| Campo | Tipo Wix | Estado linaje v1.4.0 | Referencias de código (muestra) |
|---|---|---|---|
| `recordNature` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `fixtureId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `environment` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `commitSha` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `testRunId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `recordTimestamp` | DATETIME | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:300 (REFERENCE); src/backend/tpv/tpvRepository.js:357 (READ_OR_QUERY); +39 coincidencias |
| `singletonKey` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:426 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:449 (WRITE_OR_PROJECTION); +10 coincidencias |
| `closedAt` | DATETIME | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:299 (REFERENCE); src/backend/tpv/tpvRepository.js:1054 (WRITE_OR_PROJECTION); +44 coincidencias |
| `closedBy` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1100 (REFERENCE); src/backend/tpv/tpvRepository.js:1132 (REFERENCE); +5 coincidencias |
| `cierreZReference` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1512 (WRITE_OR_PROJECTION) |
| `openedAt` | DATETIME | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:299 (REFERENCE); src/backend/tpv/tpvRepository.js:835 (WRITE_OR_PROJECTION); +44 coincidencias |
| `openedBy` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:836 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1220 (READ_OR_QUERY); +6 coincidencias |
| `operationDateHour` | DATETIME | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1443 (WRITE_OR_PROJECTION) |
| `cashRegisterStatus` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:435 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:475 (READ_OR_QUERY); +28 coincidencias |
| `openingCashAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1218 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:1410 (WRITE_OR_PROJECTION); +3 coincidencias |
| `openingCardAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1449 (WRITE_OR_PROJECTION) |
| `openingBizumAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1450 (WRITE_OR_PROJECTION) |
| `openingOtherAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1451 (WRITE_OR_PROJECTION) |
| `cashAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:478 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:842 (WRITE_OR_PROJECTION); +13 coincidencias |
| `cardAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:844 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1300 (READ_OR_QUERY); +4 coincidencias |
| `bizumAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:845 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1301 (READ_OR_QUERY); +2 coincidencias |
| `otherAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:846 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1302 (READ_OR_QUERY); +3 coincidencias |
| `cashMovementId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1462 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:2184 (WRITE_OR_PROJECTION); +6 coincidencias |
| `lastMovementAt` | DATETIME | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1463 (WRITE_OR_PROJECTION); src/backend/cajas.web.js:154 (REFERENCE); +2 coincidencias |
| `snapshotSource` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:436 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:476 (READ_OR_QUERY); +13 coincidencias |
| `salesCount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:847 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1284 (READ_OR_QUERY); +6 coincidencias |
| `expectedCash` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:843 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1046 (WRITE_OR_PROJECTION); +16 coincidencias |
| `countedCash` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1045 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1076 (REFERENCE); +8 coincidencias |
| `difference` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1047 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1078 (REFERENCE); +8 coincidencias |
| `differenceReason` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1036 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:1330 (READ_OR_QUERY); +12 coincidencias |
| `sequenceCounters` | OBJECT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1398 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:1465 (WRITE_OR_PROJECTION); +21 coincidencias |
| `ticketSequence` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1464 (WRITE_OR_PROJECTION) |
| `lastOperationId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:902 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1148 (WRITE_OR_PROJECTION); +3 coincidencias |
| `lastOperationType` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:903 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1149 (WRITE_OR_PROJECTION); +8 coincidencias |
| `lastOperationAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1319 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:1470 (WRITE_OR_PROJECTION) |
| `lastOperationPaymentMethod` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1320 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:1471 (WRITE_OR_PROJECTION) |
| `lastOperationAt` | DATETIME | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:904 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1150 (WRITE_OR_PROJECTION); +3 coincidencias |
| `lastOperationStatus` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:905 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1151 (WRITE_OR_PROJECTION); +3 coincidencias |
| `traceId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:71 (REFERENCE); src/backend/tpv/tpvRepository.js:72 (REFERENCE); +349 coincidencias |
| `posIntegrationStatus` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1474 (WRITE_OR_PROJECTION) |
| `ticketSyncStatus` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1475 (WRITE_OR_PROJECTION) |
| `orderId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:574 (REFERENCE); src/backend/tpv/tpvRepository.js:577 (REFERENCE); +68 coincidencias |
| `checkoutId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1477 (WRITE_OR_PROJECTION) |
| `paymentId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1426 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1478 (WRITE_OR_PROJECTION); +2 coincidencias |
| `transactionId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:368 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:1419 (WRITE_OR_PROJECTION); +51 coincidencias |
| `paymentReference` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1480 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1715 (READ_OR_QUERY); +1 coincidencias |
| `paymentStatus` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1420 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1481 (WRITE_OR_PROJECTION); +28 coincidencias |
| `paymentMethod` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1016 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:1029 (WRITE_OR_PROJECTION); +23 coincidencias |
| `paymentBreakdown` | OBJECT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1483 (WRITE_OR_PROJECTION) |
| `amountReceived` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1484 (WRITE_OR_PROJECTION) |
| `changeReturned` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1485 (WRITE_OR_PROJECTION) |
| `posPaymentStatus` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1421 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1486 (WRITE_OR_PROJECTION) |
| `posPaymentMethod` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1487 (WRITE_OR_PROJECTION) |
| `posPaymentProvider` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1488 (WRITE_OR_PROJECTION) |
| `posAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1422 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1489 (WRITE_OR_PROJECTION) |
| `posCurrency` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1490 (WRITE_OR_PROJECTION) |
| `posPaidAt` | DATETIME | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1491 (WRITE_OR_PROJECTION) |
| `ticketNumber` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1492 (WRITE_OR_PROJECTION) |
| `ticketIssuedAt` | DATETIME | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1493 (WRITE_OR_PROJECTION) |
| `ticketType` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1494 (WRITE_OR_PROJECTION); src/backend/tpv/tpvCaja.web.js:465 (WRITE_OR_PROJECTION); +1 coincidencias |
| `ticketSeries` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1495 (WRITE_OR_PROJECTION) |
| `lineItems` | OBJECT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1496 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1661 (WRITE_OR_PROJECTION); +11 coincidencias |
| `conceptOperations` | OBJECT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:898 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:899 (WRITE_OR_PROJECTION); +9 coincidencias |
| `conceptQuantities` | OBJECT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1497 (WRITE_OR_PROJECTION) |
| `customerName` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1498 (WRITE_OR_PROJECTION) |
| `customerTaxId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1499 (WRITE_OR_PROJECTION) |
| `customerAddress` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1500 (WRITE_OR_PROJECTION) |
| `netPrice` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1501 (WRITE_OR_PROJECTION) |
| `discountAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1502 (WRITE_OR_PROJECTION) |
| `roundingAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1503 (WRITE_OR_PROJECTION) |
| `taxableBaseTotal` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1504 (WRITE_OR_PROJECTION) |
| `appliedTax` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1505 (WRITE_OR_PROJECTION) |
| `taxTotal` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1506 (WRITE_OR_PROJECTION) |
| `ticketTotal` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1511 (WRITE_OR_PROJECTION) |
| `fiscalText` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1507 (WRITE_OR_PROJECTION) |
| `verifactuReference` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1508 (WRITE_OR_PROJECTION) |
| `verificationQr` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1509 (WRITE_OR_PROJECTION) |
| `ticketXControlReference` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1510 (WRITE_OR_PROJECTION) |
| `contactId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1514 (WRITE_OR_PROJECTION) |
| `catalogItemId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1515 (WRITE_OR_PROJECTION); src/backend/crons.js:2064 (READ_OR_QUERY) |
| `serviceId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1516 (WRITE_OR_PROJECTION); src/backend/crons.js:1276 (REFERENCE); +14 coincidencias |
| `bookingId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1517 (WRITE_OR_PROJECTION); src/backend/cajas.web.js:759 (REFERENCE); +62 coincidencias |
| `snapshotUpdatedAt` | ARRAY | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1513 (WRITE_OR_PROJECTION) |
| `_id` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` | src/backend/tpv/tpvRepository.js:142 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:368 (READ_OR_QUERY); +160 coincidencias |
| `_createdDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` | src/backend/tpv/tpvRepository.js:397 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1031 (READ_OR_QUERY); +23 coincidencias |
| `_updatedDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` | src/backend/tpv/tpvRepository.js:398 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:906 (WRITE_OR_PROJECTION); +20 coincidencias |
| `_owner` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` | src/backend/validation.js:501 (VALIDATION_OR_HOOK); src/backend/dataAccess.js:520 (VALIDATION_OR_HOOK) |

### MovimientosCaja — 118 campos (Caja/TPV — ledger físico con dos contratos semánticos)

| Campo | Tipo Wix | Estado linaje v1.4.0 | Referencias de código (muestra) |
|---|---|---|---|
| `resourceId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:761 (WRITE_OR_PROJECTION); src/backend/eventLog.js:766 (READ_OR_QUERY); +13 coincidencias |
| `staffResourceId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1658 (WRITE_OR_PROJECTION); src/backend/eventLog.js:765 (WRITE_OR_PROJECTION); +6 coincidencias |
| `fixtureId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `environment` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `commitSha` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `testRunId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `tipoImpositivo` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:384 (WRITE_OR_PROJECTION); src/backend/eventLog.js:486 (WRITE_OR_PROJECTION); +10 coincidencias |
| `fechaExpedicionFactura` | DATE | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:376 (WRITE_OR_PROJECTION); src/backend/eventLog.js:668 (READ_OR_QUERY); +7 coincidencias |
| `tipoFactura` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:378 (WRITE_OR_PROJECTION); src/backend/eventLog.js:460 (READ_OR_QUERY); +10 coincidencias |
| `numSerieFactura` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:375 (WRITE_OR_PROJECTION); src/backend/eventLog.js:546 (WRITE_OR_PROJECTION); +13 coincidencias |
| `recordNature` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `workDate` | DATE | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/validation.js:763 (VALIDATION_AND_READ); src/backend/validation.js:764 (VALIDATION_OR_HOOK); +3 coincidencias |
| `memberId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/validation.js:364 (VALIDATION_AND_READ); src/backend/validation.js:365 (VALIDATION_AND_READ); +3 coincidencias |
| `laborRecordId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `cashDenominationBreakdown` | OBJECT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `nextCashBalance` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `previousCashBalance` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `cashOperationType` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `cashMovementType` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `documentType` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `payee` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `userRole` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `approvedByUserId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `correctionRequestedBy` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `reviewedByUserId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `authorizedByUserId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `confirmedByUserId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `createdByUserId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `closedAt` | DATETIME | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:299 (REFERENCE); src/backend/tpv/tpvRepository.js:1054 (WRITE_OR_PROJECTION); +43 coincidencias |
| `confirmedAt` | DATETIME | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:300 (REFERENCE); src/backend/data.js:1107 (VALIDATION_AND_READ); +5 coincidencias |
| `journalEntryId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/validation.js:191 (VALIDATION_OR_HOOK); src/backend/validation.js:198 (VALIDATION_AND_READ) |
| `incidentId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `cashCountId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `openingId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `auditEventId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `documentId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/validation.js:192 (VALIDATION_OR_HOOK); src/backend/validation.js:202 (VALIDATION_AND_READ) |
| `payloadAEAT` | OBJECT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `NIFEmisor` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/data.js:65 (VALIDATION_OR_HOOK) |
| `NIFDestinatario` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/cajas.web.js:296 (REFERENCE); src/backend/data.js:66 (VALIDATION_OR_HOOK) |
| `IRPFWithholdingRate` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/data.js:67 (VALIDATION_OR_HOOK) |
| `IRPFWithholdingAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/data.js:68 (VALIDATION_OR_HOOK) |
| `baseImponibleOImporteNoSujeto` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:382 (WRITE_OR_PROJECTION); src/backend/data.js:333 (VALIDATION_OR_HOOK) |
| `signatureAlgorithm` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `hashAlgorithm` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `verificationQR` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/cajas.web.js:835 (WRITE_OR_PROJECTION) |
| `digitalSignature` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `generationTimestamp` | DATETIME | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:404 (WRITE_OR_PROJECTION); src/backend/eventLog.js:805 (WRITE_OR_PROJECTION); +1 coincidencias |
| `serviceIdRedeemed` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `giftCardOperation` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `giftCardId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `accountingSign` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/fiscalAggregator.web.js:97 (READ_OR_QUERY); src/backend/validation.js:216 (VALIDATION_OR_HOOK); +3 coincidencias |
| `lineItems` | OBJECT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1496 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1661 (WRITE_OR_PROJECTION); +11 coincidencias |
| `recordSource` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:369 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:402 (WRITE_OR_PROJECTION); +15 coincidencias |
| `desgloseDetallado` | OBJECT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:405 (WRITE_OR_PROJECTION); src/backend/eventLog.js:806 (WRITE_OR_PROJECTION); +9 coincidencias |
| `bankReconciliationReference` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:759 (WRITE_OR_PROJECTION); src/backend/cajas.web.js:298 (READ_OR_QUERY) |
| `vatAccrualStatus` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:758 (WRITE_OR_PROJECTION); src/backend/cajas.web.js:300 (READ_OR_QUERY) |
| `linkedAdvanceId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:757 (WRITE_OR_PROJECTION); src/backend/cajas.web.js:302 (READ_OR_QUERY); +1 coincidencias |
| `article20Exempt` | BOOLEAN | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:396 (READ_OR_QUERY); src/backend/eventLog.js:755 (WRITE_OR_PROJECTION) |
| `cashBasisRegime` | BOOLEAN | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:395 (READ_OR_QUERY); src/backend/eventLog.js:754 (WRITE_OR_PROJECTION) |
| `nonSubjectReason` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:394 (READ_OR_QUERY); src/backend/eventLog.js:745 (WRITE_OR_PROJECTION) |
| `issuerThirdPartyTaxId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:374 (READ_OR_QUERY); src/backend/eventLog.js:744 (WRITE_OR_PROJECTION) |
| `thirdPartyLegalName` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:373 (READ_OR_QUERY); src/backend/eventLog.js:743 (WRITE_OR_PROJECTION) |
| `issuedByThirdPartyOrRecipient` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:372 (READ_OR_QUERY); src/backend/eventLog.js:742 (WRITE_OR_PROJECTION) |
| `isB2B` | BOOLEAN | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:740 (WRITE_OR_PROJECTION) |
| `issuerLegalName` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:368 (READ_OR_QUERY); src/backend/eventLog.js:519 (READ_OR_QUERY); +2 coincidencias |
| `correctionAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:733 (WRITE_OR_PROJECTION) |
| `issuerInvoiceNumber` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:732 (WRITE_OR_PROJECTION) |
| `previousInvoiceIssueDate` | DATE | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:400 (READ_OR_QUERY); src/backend/eventLog.js:731 (WRITE_OR_PROJECTION) |
| `previousInvoiceNumber` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:399 (READ_OR_QUERY); src/backend/eventLog.js:730 (WRITE_OR_PROJECTION) |
| `correctionReason` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:728 (WRITE_OR_PROJECTION); src/backend/cajas.web.js:324 (READ_OR_QUERY) |
| `withholdingBase` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:389 (READ_OR_QUERY); src/backend/eventLog.js:496 (WRITE_OR_PROJECTION); +4 coincidencias |
| `surchargeRate` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:385 (READ_OR_QUERY); src/backend/eventLog.js:492 (WRITE_OR_PROJECTION); +1 coincidencias |
| `linkedBookingIds` | ARRAY_STRING | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:674 (READ_OR_QUERY); src/backend/eventLog.js:768 (WRITE_OR_PROJECTION); +12 coincidencias |
| `bookingId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1517 (WRITE_OR_PROJECTION); src/backend/cajas.web.js:759 (REFERENCE); +62 coincidencias |
| `hash` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:372 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:1381 (REFERENCE); +27 coincidencias |
| `amount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:600 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:1102 (REFERENCE); +39 coincidencias |
| `taxAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1654 (WRITE_OR_PROJECTION); src/backend/eventLog.js:383 (READ_OR_QUERY); +17 coincidencias |
| `taxBase` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1653 (WRITE_OR_PROJECTION); src/backend/eventLog.js:382 (READ_OR_QUERY); +8 coincidencias |
| `sequenceNumber` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:356 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:364 (REFERENCE); +35 coincidencias |
| `transactionId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:368 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:1419 (WRITE_OR_PROJECTION); +51 coincidencias |
| `previousRecordHash` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:365 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:1606 (READ_OR_QUERY); +25 coincidencias |
| `recordTimestamp` | DATETIME | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:300 (REFERENCE); src/backend/tpv/tpvRepository.js:357 (READ_OR_QUERY); +42 coincidencias |
| `schemaVersion` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:378 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:379 (READ_OR_QUERY); +26 coincidencias |
| `traceId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:71 (REFERENCE); src/backend/tpv/tpvRepository.js:72 (REFERENCE); +370 coincidencias |
| `movementType` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:367 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:403 (READ_OR_QUERY); +53 coincidencias |
| `totalAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:599 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:1651 (WRITE_OR_PROJECTION); +28 coincidencias |
| `paymentMethod` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1016 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:1029 (WRITE_OR_PROJECTION); +27 coincidencias |
| `channelType` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1656 (WRITE_OR_PROJECTION); src/backend/eventLog.js:459 (READ_OR_QUERY); +8 coincidencias |
| `operationDescription` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1657 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1715 (READ_OR_QUERY); +18 coincidencias |
| `fechaOperacion` | DATE | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:377 (WRITE_OR_PROJECTION); src/backend/eventLog.js:669 (READ_OR_QUERY); +6 coincidencias |
| `recipientLegalName` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:370 (READ_OR_QUERY); src/backend/eventLog.js:519 (READ_OR_QUERY); +4 coincidencias |
| `recipientAddress` | OBJECT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:371 (READ_OR_QUERY); src/backend/eventLog.js:524 (READ_OR_QUERY); +3 coincidencias |
| `payloadFiscal` | OBJECT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:349 (READ_OR_QUERY); src/backend/tpv/tpvRepository.js:350 (WRITE_OR_PROJECTION); +18 coincidencias |
| `sistemaInformatico` | OBJECT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:364 (REFERENCE); src/backend/eventLog.js:397 (WRITE_OR_PROJECTION); +2 coincidencias |
| `estadoEnvioAEAT` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `csvAEAT` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `fechaEnvioAEAT` | DATETIME | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/data.js:438 (VALIDATION_OR_HOOK) |
| `tipoRectificativa` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:379 (WRITE_OR_PROJECTION); src/backend/eventLog.js:727 (WRITE_OR_PROJECTION) |
| `previousInvoiceId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:144 (READ_OR_QUERY); src/backend/eventLog.js:398 (READ_OR_QUERY); +7 coincidencias |
| `claveRegimen` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:390 (WRITE_OR_PROJECTION); src/backend/eventLog.js:751 (WRITE_OR_PROJECTION); +4 coincidencias |
| `calificacionOperacion` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:391 (WRITE_OR_PROJECTION); src/backend/eventLog.js:752 (WRITE_OR_PROJECTION) |
| `operacionExenta` | BOOLEAN | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:392 (WRITE_OR_PROJECTION); src/backend/eventLog.js:753 (WRITE_OR_PROJECTION) |
| `inversionSujetoPasivo` | BOOLEAN | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:393 (WRITE_OR_PROJECTION); src/backend/eventLog.js:749 (WRITE_OR_PROJECTION) |
| `surchargeAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:386 (READ_OR_QUERY); src/backend/eventLog.js:493 (WRITE_OR_PROJECTION); +5 coincidencias |
| `fiscalRole` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:714 (WRITE_OR_PROJECTION); src/backend/cajas.web.js:314 (READ_OR_QUERY); +4 coincidencias |
| `eventType` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:608 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:2109 (REFERENCE); +35 coincidencias |
| `thirdPartyId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:774 (WRITE_OR_PROJECTION); src/backend/validation.js:367 (VALIDATION_AND_READ); +6 coincidencias |
| `catalogId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:310 (REFERENCE); src/backend/eventLog.js:311 (REFERENCE); +8 coincidencias |
| `pairToken` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:772 (WRITE_OR_PROJECTION); src/backend/crons.js:1206 (WRITE_OR_PROJECTION); +39 coincidencias |
| `orderId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:574 (REFERENCE); src/backend/tpv/tpvRepository.js:577 (REFERENCE); +69 coincidencias |
| `refundId` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvExport.web.js:131 (READ_OR_QUERY); src/backend/tpv/tpvExport.web.js:194 (WRITE_OR_PROJECTION); +12 coincidencias |
| `fiscalPeriod` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:1600 (REFERENCE); src/backend/tpv/tpvRepository.js:1647 (REFERENCE); +11 coincidencias |
| `accountingAmount` | NUMBER | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/eventLog.js:123 (READ_OR_QUERY); src/backend/eventLog.js:491 (WRITE_OR_PROJECTION); +24 coincidencias |
| `projectionStatus` | TEXT | `STATIC_REFERENCE_FOUND_SEMANTICS_REVIEW_REQUIRED` | src/backend/tpv/tpvRepository.js:504 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:527 (READ_OR_QUERY); +13 coincidencias |
| `_id` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` | src/backend/tpv/tpvRepository.js:142 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:368 (READ_OR_QUERY); +160 coincidencias |
| `_createdDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` | src/backend/tpv/tpvRepository.js:397 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:1031 (READ_OR_QUERY); +25 coincidencias |
| `_updatedDate` | DATETIME | `WIX_MANAGED_SYSTEM_FIELD` | src/backend/tpv/tpvRepository.js:398 (WRITE_OR_PROJECTION); src/backend/tpv/tpvRepository.js:906 (WRITE_OR_PROJECTION); +20 coincidencias |
| `_owner` | TEXT | `WIX_MANAGED_SYSTEM_FIELD` | src/backend/validation.js:501 (VALIDATION_OR_HOOK); src/backend/dataAccess.js:520 (VALIDATION_OR_HOOK) |

### HistoricoCierresZ — 67 campos (Cierres Z — colección histórica heredada)

| Campo | Tipo Wix | Estado linaje v1.4.0 | Referencias de código (muestra) |
|---|---|---|---|
| `totalTips` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `recordNature` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `workDate` | DATE | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/validation.js:763 (VALIDATION_AND_READ); src/backend/validation.js:764 (VALIDATION_OR_HOOK); +3 coincidencias |
| `memberId` | TEXT | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/validation.js:364 (VALIDATION_AND_READ); src/backend/validation.js:365 (VALIDATION_AND_READ); +3 coincidencias |
| `staffResourceId` | TEXT | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/cajas.web.js:494 (READ_OR_QUERY); src/backend/eventLog.js:765 (WRITE_OR_PROJECTION); +5 coincidencias |
| `laborRecordId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `snapshotJSON` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `closedAt` | DATETIME | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/cajas.web.js:77 (READ_OR_QUERY); src/backend/cajas.web.js:78 (READ_OR_QUERY); +17 coincidencias |
| `timeZone` | TEXT | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/crons.js:1666 (WRITE_OR_PROJECTION); src/backend/cajas.web.js:260 (WRITE_OR_PROJECTION); +8 coincidencias |
| `closingSchemaVersion` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `closingSource` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `auditedRecordsCount` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `taxTypeBreakdown` | OBJECT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `movementTypeBreakdown` | OBJECT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `endTicketNumber` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `startTicketNumber` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `totalOperations` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `totalAdjustments` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `closeDate` | DATE | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/validation.js:170 (VALIDATION_OR_HOOK) |
| `totalRefunds` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `fiscalPeriod` | TEXT | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/eventLog.js:682 (WRITE_OR_PROJECTION); src/backend/validation.js:165 (VALIDATION_OR_HOOK); +7 coincidencias |
| `totalTaxAmount` | NUMBER | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/validation.js:176 (VALIDATION_OR_HOOK) |
| `totalTaxBase` | NUMBER | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/validation.js:176 (VALIDATION_OR_HOOK) |
| `totalOnline` | NUMBER | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/validation.js:176 (VALIDATION_OR_HOOK) |
| `totalBizum` | NUMBER | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/validation.js:177 (VALIDATION_OR_HOOK) |
| `totalCard` | NUMBER | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/validation.js:177 (VALIDATION_OR_HOOK) |
| `totalCash` | NUMBER | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/validation.js:177 (VALIDATION_OR_HOOK) |
| `closedBy` | TEXT | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/validation.js:165 (VALIDATION_OR_HOOK) |
| `recordDomain` | TEXT | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/validation.js:165 (VALIDATION_OR_HOOK) |
| `closingStatus` | TEXT | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/crons.js:1683 (WRITE_OR_PROJECTION) |
| `operationDate` | DATE | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/crons.js:1699 (WRITE_OR_PROJECTION); src/backend/crons.js:1704 (WRITE_OR_PROJECTION); +1 coincidencias |
| `consolidatedTotalAmount` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `grossSalesTotal` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `netTaxableAmount` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `netTaxAmount` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `totalesMedioPago` | OBJECT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `startSequence` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `endSequence` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `startRecordHash` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `endRecordHash` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `isIntegrityVerified` | BOOLEAN | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `closingHash` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `closingSignature` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `closingSignatureStatus` | TEXT | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/crons.js:1684 (READ_OR_QUERY) |
| `verifiedAt` | DATETIME | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/data.js:644 (VALIDATION_OR_HOOK) |
| `approverUser` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `estadoEnvioAEAT` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `traceId` | TEXT | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/crons.js:178 (REFERENCE); src/backend/crons.js:191 (REFERENCE); +222 coincidencias |
| `inventoryClosingId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `fiscalYear` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `closingType` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `sku` | TEXT | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/data.js:1525 (VALIDATION_AND_READ); src/backend/data.js:1526 (VALIDATION_OR_HOOK); +1 coincidencias |
| `wixProductId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `stockQuantity` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `unitCost` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `stockValue` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `cuentaContable` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `summaryData` | OBJECT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `invoiceData` | OBJECT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `packageStatus` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `packageVersion` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `sentTo` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `sentAt` | DATETIME | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/data.js:644 (VALIDATION_OR_HOOK) |
| `_id` | TEXT | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/crons.js:127 (READ_OR_QUERY); src/backend/crons.js:137 (READ_OR_QUERY); +125 coincidencias |
| `_createdDate` | DATETIME | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/crons.js:583 (REFERENCE); src/backend/crons.js:634 (REFERENCE); +16 coincidencias |
| `_updatedDate` | DATETIME | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/crons.js:779 (READ_OR_QUERY); src/backend/crons.js:830 (READ_OR_QUERY); +13 coincidencias |
| `_owner` | TEXT | `LEGACY_SCHEMA_OR_READ_REFERENCE_ONLY` | src/backend/validation.js:501 (VALIDATION_OR_HOOK); src/backend/dataAccess.js:520 (VALIDATION_OR_HOOK) |

### LibroAsientosContablesDetalle — 104 campos (Contabilidad — primitive writer sin caller localizado)

| Campo | Tipo Wix | Estado linaje v1.4.0 | Referencias de código (muestra) |
|---|---|---|---|
| `resourceId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:208 (WRITE_OR_PROJECTION); src/backend/validation.js:101 (VALIDATION_AND_READ); +14 coincidencias |
| `recordNature` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `workDate` | DATE | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:763 (VALIDATION_AND_READ); src/backend/validation.js:764 (VALIDATION_OR_HOOK); +3 coincidencias |
| `memberId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:364 (VALIDATION_AND_READ); src/backend/validation.js:365 (VALIDATION_AND_READ); +3 coincidencias |
| `laborRecordId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `fechaEnvioAEAT` | DATETIME | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:438 (VALIDATION_OR_HOOK) |
| `sequenceNumber` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:87 (WRITE_OR_PROJECTION); src/backend/accountingLedger.js:91 (READ_OR_QUERY); +34 coincidencias |
| `documentId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:59 (READ_OR_QUERY); src/backend/accountingLedger.js:70 (REFERENCE); +9 coincidencias |
| `auditEventId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `transactionId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:265 (VALIDATION_OR_HOOK); src/backend/validation.js:307 (VALIDATION_OR_HOOK); +29 coincidencias |
| `orderId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:508 (VALIDATION_OR_HOOK); src/backend/validation.js:584 (VALIDATION_AND_READ); +57 coincidencias |
| `bookingId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:86 (VALIDATION_AND_READ); src/backend/validation.js:87 (VALIDATION_OR_HOOK); +57 coincidencias |
| `linkedBookingIds` | ARRAY_STRING | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:674 (READ_OR_QUERY); src/backend/eventLog.js:768 (WRITE_OR_PROJECTION); +9 coincidencias |
| `refundId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:508 (VALIDATION_OR_HOOK); src/backend/eventLog.js:11 (REFERENCE); +5 coincidencias |
| `linkedAdvanceId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:757 (WRITE_OR_PROJECTION) |
| `journalEntryId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:58 (READ_OR_QUERY); src/backend/accountingLedger.js:67 (REFERENCE); +21 coincidencias |
| `incidentId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `staffResourceId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:268 (VALIDATION_AND_READ); src/backend/validation.js:269 (VALIDATION_AND_READ); +4 coincidencias |
| `catalogId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:394 (VALIDATION_AND_READ); src/backend/data.js:395 (VALIDATION_OR_HOOK); +8 coincidencias |
| `thirdPartyId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:367 (VALIDATION_AND_READ); src/backend/validation.js:368 (VALIDATION_AND_READ); +6 coincidencias |
| `pairToken` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:106 (VALIDATION_AND_READ); src/backend/validation.js:107 (VALIDATION_OR_HOOK); +39 coincidencias |
| `giftCardId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `giftCardOperation` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `serviceIdRedeemed` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `recordSource` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:62 (READ_OR_QUERY); src/backend/accountingLedger.js:74 (REFERENCE); +16 coincidencias |
| `recordTimestamp` | DATETIME | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:322 (READ_OR_QUERY); src/backend/accountingLedger.js:330 (REFERENCE); +33 coincidencias |
| `generationTimestamp` | DATETIME | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:438 (VALIDATION_OR_HOOK); src/backend/eventLog.js:404 (WRITE_OR_PROJECTION); +1 coincidencias |
| `fechaOperacion` | DATE | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:63 (READ_OR_QUERY); src/backend/accountingLedger.js:128 (WRITE_OR_PROJECTION); +16 coincidencias |
| `fechaExpedicionFactura` | DATE | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:324 (VALIDATION_AND_READ); src/backend/validation.js:325 (VALIDATION_OR_HOOK); +5 coincidencias |
| `confirmedAt` | DATETIME | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:1107 (VALIDATION_AND_READ); src/backend/data.js:1108 (WRITE_OR_PROJECTION); +4 coincidencias |
| `closedAt` | DATETIME | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:644 (VALIDATION_OR_HOOK); src/backend/data.js:783 (VALIDATION_AND_READ); +8 coincidencias |
| `fiscalPeriod` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:64 (READ_OR_QUERY); src/backend/accountingLedger.js:78 (REFERENCE); +15 coincidencias |
| `schemaVersion` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:265 (VALIDATION_OR_HOOK); src/backend/validation.js:307 (VALIDATION_OR_HOOK); +11 coincidencias |
| `traceId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:57 (REFERENCE); src/backend/accountingLedger.js:133 (WRITE_OR_PROJECTION); +197 coincidencias |
| `eventType` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:502 (VALIDATION_OR_HOOK); src/backend/validation.js:624 (VALIDATION_AND_READ); +31 coincidencias |
| `movementType` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:61 (READ_OR_QUERY); src/backend/accountingLedger.js:73 (REFERENCE); +25 coincidencias |
| `paymentMethod` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:254 (VALIDATION_AND_READ); src/backend/validation.js:265 (VALIDATION_OR_HOOK); +5 coincidencias |
| `channelType` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:255 (VALIDATION_AND_READ); src/backend/validation.js:265 (VALIDATION_OR_HOOK); +4 coincidencias |
| `operationDescription` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:60 (READ_OR_QUERY); src/backend/accountingLedger.js:73 (REFERENCE); +13 coincidencias |
| `amount` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:53 (REFERENCE); src/backend/accountingLedger.js:54 (REFERENCE); +26 coincidencias |
| `totalAmount` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:141 (VALIDATION_AND_READ); src/backend/validation.js:142 (VALIDATION_OR_HOOK); +16 coincidencias |
| `accountingAmount` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:544 (WRITE_OR_PROJECTION); src/backend/validation.js:216 (VALIDATION_OR_HOOK); +8 coincidencias |
| `accountingSign` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:545 (WRITE_OR_PROJECTION); src/backend/validation.js:216 (VALIDATION_OR_HOOK); +3 coincidencias |
| `taxBase` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:161 (VALIDATION_OR_HOOK); src/backend/eventLog.js:382 (READ_OR_QUERY); +5 coincidencias |
| `taxAmount` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:165 (VALIDATION_OR_HOOK); src/backend/data.js:362 (VALIDATION_OR_HOOK); +5 coincidencias |
| `tipoImpositivo` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:316 (VALIDATION_OR_HOOK); src/backend/data.js:1558 (VALIDATION_AND_READ); +9 coincidencias |
| `correctionAmount` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:733 (WRITE_OR_PROJECTION) |
| `correctionReason` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:728 (WRITE_OR_PROJECTION) |
| `surchargeRate` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:385 (READ_OR_QUERY); src/backend/eventLog.js:492 (WRITE_OR_PROJECTION); +1 coincidencias |
| `surchargeAmount` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:229 (VALIDATION_OR_HOOK); src/backend/eventLog.js:386 (READ_OR_QUERY); +2 coincidencias |
| `withholdingBase` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:389 (READ_OR_QUERY); src/backend/eventLog.js:496 (WRITE_OR_PROJECTION); +1 coincidencias |
| `IRPFWithholdingRate` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:67 (VALIDATION_OR_HOOK) |
| `IRPFWithholdingAmount` | NUMBER | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:68 (VALIDATION_OR_HOOK) |
| `lineItems` | OBJECT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:100 (VALIDATION_AND_READ); src/backend/data.js:101 (VALIDATION_AND_READ); +9 coincidencias |
| `desgloseDetallado` | OBJECT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:290 (READ_OR_QUERY); src/backend/accountingLedger.js:291 (WRITE_OR_PROJECTION); +12 coincidencias |
| `bankReconciliationReference` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:759 (WRITE_OR_PROJECTION) |
| `projectionStatus` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:547 (WRITE_OR_PROJECTION); src/backend/eventLog.js:811 (WRITE_OR_PROJECTION); +7 coincidencias |
| `NIFEmisor` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:65 (VALIDATION_OR_HOOK) |
| `issuerLegalName` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:368 (READ_OR_QUERY); src/backend/eventLog.js:519 (READ_OR_QUERY); +2 coincidencias |
| `issuerThirdPartyTaxId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:374 (READ_OR_QUERY); src/backend/eventLog.js:744 (WRITE_OR_PROJECTION) |
| `thirdPartyLegalName` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:373 (READ_OR_QUERY); src/backend/eventLog.js:743 (WRITE_OR_PROJECTION) |
| `issuedByThirdPartyOrRecipient` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:372 (READ_OR_QUERY); src/backend/eventLog.js:742 (WRITE_OR_PROJECTION) |
| `NIFDestinatario` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:66 (VALIDATION_OR_HOOK) |
| `recipientLegalName` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:217 (VALIDATION_OR_HOOK); src/backend/data.js:356 (VALIDATION_OR_HOOK); +3 coincidencias |
| `recipientAddress` | OBJECT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:353 (VALIDATION_AND_READ); src/backend/data.js:357 (VALIDATION_OR_HOOK); +3 coincidencias |
| `isB2B` | BOOLEAN | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:740 (WRITE_OR_PROJECTION) |
| `tipoFactura` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:256 (VALIDATION_AND_READ); src/backend/validation.js:309 (VALIDATION_OR_HOOK); +7 coincidencias |
| `numSerieFactura` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:307 (VALIDATION_OR_HOOK); src/backend/data.js:124 (VALIDATION_OR_HOOK); +5 coincidencias |
| `claveRegimen` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:526 (VALIDATION_AND_READ); src/backend/data.js:527 (VALIDATION_AND_READ); +4 coincidencias |
| `calificacionOperacion` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:391 (WRITE_OR_PROJECTION); src/backend/eventLog.js:752 (WRITE_OR_PROJECTION) |
| `fiscalRole` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:371 (VALIDATION_AND_READ); src/backend/data.js:373 (VALIDATION_OR_HOOK); +2 coincidencias |
| `operacionExenta` | BOOLEAN | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:392 (WRITE_OR_PROJECTION); src/backend/eventLog.js:753 (WRITE_OR_PROJECTION) |
| `article20Exempt` | BOOLEAN | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:396 (READ_OR_QUERY); src/backend/eventLog.js:755 (WRITE_OR_PROJECTION) |
| `cashBasisRegime` | BOOLEAN | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:395 (READ_OR_QUERY); src/backend/eventLog.js:754 (WRITE_OR_PROJECTION) |
| `nonSubjectReason` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:394 (READ_OR_QUERY); src/backend/eventLog.js:745 (WRITE_OR_PROJECTION) |
| `tipoRectificativa` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:379 (WRITE_OR_PROJECTION); src/backend/eventLog.js:727 (WRITE_OR_PROJECTION) |
| `previousInvoiceId` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/data.js:367 (VALIDATION_AND_READ); src/backend/data.js:398 (VALIDATION_AND_READ); +5 coincidencias |
| `previousInvoiceNumber` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:399 (READ_OR_QUERY); src/backend/eventLog.js:730 (WRITE_OR_PROJECTION) |
| `previousInvoiceIssueDate` | DATE | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:400 (READ_OR_QUERY); src/backend/eventLog.js:731 (WRITE_OR_PROJECTION) |
| `inversionSujetoPasivo` | BOOLEAN | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:393 (WRITE_OR_PROJECTION); src/backend/eventLog.js:749 (WRITE_OR_PROJECTION) |
| `payloadFiscal` | OBJECT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:290 (VALIDATION_AND_READ); src/backend/data.js:114 (VALIDATION_AND_READ); +8 coincidencias |
| `payloadAEAT` | OBJECT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `sistemaInformatico` | OBJECT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/eventLog.js:364 (REFERENCE); src/backend/eventLog.js:397 (WRITE_OR_PROJECTION); +2 coincidencias |
| `estadoEnvioAEAT` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `csvAEAT` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `verificationQR` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `digitalSignature` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `signatureAlgorithm` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `hashAlgorithm` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `hash` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:305 (READ_OR_QUERY); src/backend/accountingLedger.js:336 (READ_OR_QUERY); +14 coincidencias |
| `previousRecordHash` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:337 (READ_OR_QUERY); src/backend/accountingLedger.js:365 (READ_OR_QUERY); +18 coincidencias |
| `createdByUserId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `confirmedByUserId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `authorizedByUserId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `reviewedByUserId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `approvedByUserId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `correctionRequestedBy` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `userRole` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `payee` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `documentType` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `_id` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:204 (WRITE_OR_PROJECTION); src/backend/accountingLedger.js:438 (WRITE_OR_PROJECTION); +117 coincidencias |
| `_createdDate` | DATETIME | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:220 (WRITE_OR_PROJECTION); src/backend/accountingLedger.js:450 (WRITE_OR_PROJECTION); +17 coincidencias |
| `_updatedDate` | DATETIME | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/accountingLedger.js:221 (WRITE_OR_PROJECTION); src/backend/accountingLedger.js:401 (WRITE_OR_PROJECTION); +14 coincidencias |
| `_owner` | TEXT | `WRITER_PRIMITIVE_REFERENCE_NO_CALLER_PROVEN` | src/backend/validation.js:501 (VALIDATION_OR_HOOK); src/backend/dataAccess.js:520 (VALIDATION_OR_HOOK) |

### RegistrosHorariosStaff — 48 campos (Laboral — writer definido pero deshabilitado)

| Campo | Tipo Wix | Estado linaje v1.4.0 | Referencias de código (muestra) |
|---|---|---|---|
| `resourceId` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:109 (WRITE_OR_PROJECTION); src/backend/horario.web.js:240 (WRITE_OR_PROJECTION); +38 coincidencias |
| `recordNature` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/internalConfig.js:162 (REFERENCE) |
| `memberId` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:6 (REFERENCE); src/backend/horario.web.js:110 (WRITE_OR_PROJECTION); +21 coincidencias |
| `employeeNumber` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `staffName` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:111 (WRITE_OR_PROJECTION); src/backend/internalConfig.js:839 (REFERENCE) |
| `workplaceId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `workplaceName` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `recordId` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:108 (WRITE_OR_PROJECTION); src/backend/internalConfig.js:840 (REFERENCE); +10 coincidencias |
| `laborRecordId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `clockEventType` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:112 (WRITE_OR_PROJECTION); src/backend/horario.web.js:281 (READ_OR_QUERY); +10 coincidencias |
| `recordType` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:8 (REFERENCE); src/backend/horario.web.js:113 (WRITE_OR_PROJECTION); +15 coincidencias |
| `source` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:114 (WRITE_OR_PROJECTION); src/backend/internalConfig.js:843 (REFERENCE); +1 coincidencias |
| `recordedAt` | DATETIME | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:115 (WRITE_OR_PROJECTION); src/backend/horario.web.js:342 (WRITE_OR_PROJECTION); +14 coincidencias |
| `recordedTime` | DATETIME | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:116 (WRITE_OR_PROJECTION); src/backend/horario.web.js:287 (REFERENCE); +5 coincidencias |
| `workDate` | DATE | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:117 (WRITE_OR_PROJECTION); src/backend/internalConfig.js:846 (REFERENCE); +5 coincidencias |
| `dayKey` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:118 (WRITE_OR_PROJECTION); src/backend/horario.web.js:285 (REFERENCE); +16 coincidencias |
| `monthKey` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:119 (WRITE_OR_PROJECTION); src/backend/horario.web.js:286 (REFERENCE); +15 coincidencias |
| `timeZone` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:77 (WRITE_OR_PROJECTION); src/backend/horario.web.js:120 (WRITE_OR_PROJECTION); +4 coincidencias |
| `clockInAt` | DATETIME | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `clockOutAt` | DATETIME | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `workedMinutes` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `scheduledStartAt` | DATETIME | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `scheduledEndAt` | DATETIME | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `breakStartAt` | DATETIME | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `breakEndAt` | DATETIME | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `breakMinutes` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `overtimeMinutes` | NUMBER | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `absenceType` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `isManualAdjustment` | BOOLEAN | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `adjustmentReason` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:123 (WRITE_OR_PROJECTION); src/backend/horario.web.js:729 (REFERENCE); +7 coincidencias |
| `adjustedAt` | DATETIME | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `adjustedByUserId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `registeredBy` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:121 (WRITE_OR_PROJECTION); src/backend/internalConfig.js:850 (REFERENCE) |
| `registeredByMemberId` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:122 (WRITE_OR_PROJECTION); src/backend/internalConfig.js:851 (REFERENCE) |
| `approvedByUserId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `reviewedByUserId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `deviceId` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `deviceIpAddress` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:124 (WRITE_OR_PROJECTION); src/backend/horario.web.js:301 (READ_OR_QUERY); +1 coincidencias |
| `signature` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/internalConfig.js:858 (REFERENCE); src/backend/validation.js:787 (VALIDATION_AND_READ); +1 coincidencias |
| `recordHash` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/internalConfig.js:855 (REFERENCE); src/backend/internalConfig.js:998 (REFERENCE); +4 coincidencias |
| `previousRecordHash` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:126 (WRITE_OR_PROJECTION); src/backend/internalConfig.js:859 (REFERENCE); +5 coincidencias |
| `schemaVersion` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:127 (WRITE_OR_PROJECTION); src/backend/horario.web.js:327 (WRITE_OR_PROJECTION); +12 coincidencias |
| `traceId` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:56 (REFERENCE); src/backend/horario.web.js:61 (REFERENCE); +140 coincidencias |
| `meta` | OBJECT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:125 (WRITE_OR_PROJECTION); src/backend/internalConfig.js:854 (REFERENCE); +2 coincidencias |
| `_id` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/horario.web.js:308 (READ_OR_QUERY); src/backend/horario.web.js:311 (READ_OR_QUERY); +60 coincidencias |
| `_createdDate` | DATETIME | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/validation.js:501 (VALIDATION_OR_HOOK); src/backend/dataAccess.js:520 (VALIDATION_OR_HOOK) |
| `_updatedDate` | DATETIME | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/validation.js:501 (VALIDATION_OR_HOOK); src/backend/dataAccess.js:453 (VALIDATION_AND_READ); +4 coincidencias |
| `_owner` | TEXT | `WRITER_DEFINED_BUT_FEATURE_DISABLED` | src/backend/validation.js:501 (VALIDATION_OR_HOOK); src/backend/dataAccess.js:520 (VALIDATION_OR_HOOK) |

### CitasF2 — 30 campos (Reservas — proyección CMS de Bookings V2)

| Campo | Tipo Wix | Estado linaje v1.4.0 | Referencias de código (muestra) |
|---|---|---|---|
| `slotStart` | DATETIME | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:807 (REFERENCE); src/backend/booking/bookingCore.js:809 (REFERENCE); +31 coincidencias |
| `recordNature` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/internalConfig.js:162 (REFERENCE) |
| `timeZone` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/events.js:1749 (WRITE_OR_PROJECTION); src/backend/events.js:2359 (WRITE_OR_PROJECTION); +11 coincidencias |
| `cancellationReason` | TEXT | `NO_REFERENCE_FOUND_IN_INSPECTED_MODULES` | Sin referencia en módulos inspeccionados |
| `privacyNoticePurpose` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:1971 (WRITE_OR_PROJECTION); src/backend/booking/bookingSaga.js:1621 (WRITE_OR_PROJECTION); +4 coincidencias |
| `privacyNoticeAcceptedAt` | DATETIME | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:1968 (WRITE_OR_PROJECTION); src/backend/booking/bookingCore.js:1969 (READ_OR_QUERY); +6 coincidencias |
| `privacyNoticeVersion` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:1967 (WRITE_OR_PROJECTION); src/backend/booking/bookingSaga.js:1619 (WRITE_OR_PROJECTION); +4 coincidencias |
| `totalAmount` | NUMBER | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:353 (REFERENCE); src/backend/booking/bookingCore.js:374 (REFERENCE); +59 coincidencias |
| `slotEnd` | DATETIME | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:808 (REFERENCE); src/backend/booking/bookingCore.js:809 (REFERENCE); +29 coincidencias |
| `bookingId` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:251 (REFERENCE); src/backend/booking/bookingCore.js:252 (REFERENCE); +360 coincidencias |
| `traceId` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:251 (REFERENCE); src/backend/booking/bookingCore.js:257 (WRITE_OR_PROJECTION); +796 coincidencias |
| `bookingType` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:1880 (READ_OR_QUERY); src/backend/booking/bookingCore.js:1881 (REFERENCE); +40 coincidencias |
| `bookingStatus` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:1731 (REFERENCE); src/backend/booking/bookingCore.js:1909 (WRITE_OR_PROJECTION); +57 coincidencias |
| `paymentStatus` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:444 (READ_OR_QUERY); src/backend/booking/bookingCore.js:446 (READ_OR_QUERY); +91 coincidencias |
| `serviceId` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:668 (READ_OR_QUERY); src/backend/booking/bookingCore.js:669 (REFERENCE); +256 coincidencias |
| `resourceId` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:563 (REFERENCE); src/backend/booking/bookingCore.js:564 (REFERENCE); +179 coincidencias |
| `pairToken` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:1231 (REFERENCE); src/backend/booking/bookingCore.js:1232 (REFERENCE); +216 coincidencias |
| `dateYmd` | DATETIME | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:1848 (REFERENCE); src/backend/booking/bookingCore.js:1849 (REFERENCE); +33 coincidencias |
| `scheduleId` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:566 (REFERENCE); src/backend/booking/bookingCore.js:567 (WRITE_OR_PROJECTION); +52 coincidencias |
| `contactDetails` | OBJECT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:1700 (REFERENCE); src/backend/booking/bookingCore.js:1702 (WRITE_OR_PROJECTION); +32 coincidencias |
| `cashMovementId` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:1734 (REFERENCE); src/backend/booking/bookingCore.js:1962 (READ_OR_QUERY); +11 coincidencias |
| `revision` | NUMBER | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:554 (REFERENCE); src/backend/booking/bookingCore.js:1931 (READ_OR_QUERY); +62 coincidencias |
| `_id` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:10 (READ_OR_QUERY); src/backend/booking/bookingCore.js:11 (READ_OR_QUERY); +207 coincidencias |
| `meta` | OBJECT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:1720 (REFERENCE); src/backend/booking/bookingCore.js:1721 (REFERENCE); +121 coincidencias |
| `_createdDate` | DATETIME | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:2012 (READ_OR_QUERY); src/backend/booking/bookingCore.js:2141 (READ_OR_QUERY); +20 coincidencias |
| `_updatedDate` | DATETIME | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:2013 (READ_OR_QUERY); src/backend/booking/bookingCore.js:2142 (READ_OR_QUERY); +14 coincidencias |
| `_owner` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:2014 (READ_OR_QUERY); src/backend/booking/bookingCore.js:2143 (READ_OR_QUERY); +2 coincidencias |
| `orderId` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:1733 (REFERENCE); src/backend/booking/bookingCore.js:1961 (READ_OR_QUERY); +221 coincidencias |
| `thirdPartyId` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:13 (REFERENCE); src/backend/booking/bookingCore.js:1917 (READ_OR_QUERY); +10 coincidencias |
| `catalogId` | TEXT | `STATIC_BOOKING_PROJECTION_REFERENCE_REVIEW_REQUIRED` | src/backend/booking/bookingCore.js:1918 (READ_OR_QUERY); src/backend/booking/bookingCore.js:1948 (REFERENCE); +6 coincidencias |

## 5. Circuito RAW residual y decisión

Callsites todavía presentes:
- `tpvVentas.web.js` tras persistir una venta TPV (payload resumido).
- `tpvCierres.web.js` tras un cierre Z (payload resumido; declara erróneamente HistoricoCierresZ como sourceCollection).
- `bookingSaga.js` tras crear booking (payload resumido de Bookings).
- `horario.web.js` tras fichaje (payload resumido; el writer de fichajes está actualmente deshabilitado).
- `events.js` para ORDER_CREATED/UPDATED/CANCELED, cambios de estado de pago y snapshots de refund; el productor eCommerce conserva estructura del evento y redacta campos sensibles.

El dispatch predeterminado no proporciona el adaptador atómico requerido. El cron `recoverRawSourceOutboxJob` está en `jobs.config` con `0 */2 * * *` y es legado. La ruta no satisface captura sin pérdida, no debe describirse como activa ni utilizarse como fundamento de exportación. El diseño objetivo no crea otra outbox. Su retirada exige PRs de código separadas para callsites, job, endpoints/telemetría/tests RAW y módulos huérfanos; conservar las funciones C3 de `sharePointGraph.js` hasta migrarlas al writer único.

## 6. Reglas de exportación resultantes

1. No exportar campos solo porque existan en CMS. Cada fila debe pasar de `NOT_APPROVED` a mapping revisado con productor, consumidor, finalidad, base jurídica, retención, minimización, transformación, libro/hoja/columna y prueba de read-back.
2. `CajaActual` nunca sustituye a `MovimientosCaja`; `HistoricoCierresZ` no sustituye al Ticket Z v3 de `MovimientosCaja`.
3. `CitasF2` no sustituye a Bookings V2; `eCommerce/Orders` no sustituye a Orders API; Stores/Orders no debe duplicar el pedido.
4. No producir asientos PGC hasta que exista un caller autorizado y mapping contable aprobado. El subobjeto `desgloseDetallado` requiere schema anidado documentado.
5. No exportar jornada como cumplimiento laboral mientras el writer esté deshabilitado y no se demuestre el registro diario completo.
6. Los datos personales de clientes/staff deben pasar por allowlist por finalidad; excluir perfiles Members completos y reducir contacto en reservas.
7. No habilitar SharePoint write hasta completar gates. La arquitectura vigente reserva el writer de documentos a backend Wix/Graph; PA queda en observación, alertas y conciliación. No crear ni alimentar una segunda `RawSourceOutbox`.

## 7. Registro canónico y validaciones pendientes para cerrar linaje

El registro maestro campo-a-campo es [WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json](WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json). Incluye los 1.230 campos, destinos candidatos, estados de linaje, productores/consumidores estáticos y referencias de código. Cada valor desconocido conserva un placeholder QA explícito (`QA-...-NOT-VERIFIED`, `...-NOT-APPROVED`); esos placeholders son marcadores de trabajo, nunca datos fuente ni aprobaciones. Las columnas legales, base jurídica, retención y transformaciones siguen sin aprobar.



- Completar field-level tracing de las 749 filas `NOT_INSPECTED_STATIC_LINEAGE`. En el corte v1.4.0 quedan además 159 campos con referencia literal pero semántica pendiente, 124 sin referencia en los módulos inspeccionados, 26 de esquema histórico/read-only, 81 asociados al primitive writer contable sin caller probado y 28 asociados al writer laboral deshabilitado. Los 22 campos del writer TPV/validador y 29 de proyección Bookings también requieren verificación de valor y ejecución. Las 38 colecciones restantes no han sido auditadas campo a campo.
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


> Addendum 2026-12-22: el registro canónico de 1.230 campos y sus guardas estáticas se incorporaron en #1521. Este documento sigue siendo evidencia de linaje estático, no aprobación legal ni prueba de ejecución/runtime. El SHA vigente y los checks deben leerse en `docs/STATE-NOW.md` y GitHub.
