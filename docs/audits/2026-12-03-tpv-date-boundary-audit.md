> **HISTÓRICO SUPERSEDIDO — 2026-12-04:** esta auditoría documenta la propuesta anterior de clasificación por fecha (`<2027-01-01=TEST / >=2027-01-01=REAL`). El propietario la ha retirado. No implementar su helper temporal, frontera ni matriz de fechas. La clasificación vigente depende exclusivamente del marcador `PRUEBA-AAAAMMDD-0000XXX` y del helper único compartido descrito en [QA-TESTING-POLICY](../QA-TESTING-POLICY.md), revisión 2. Se conserva el resto del documento solo como evidencia histórica de la auditoría efectuada en 2026-12-03.

# Auditoría histórica supersedida de frontera temporal TPV — 2026-12-03

**Baseline:** `main` / `34053155d35466bcc535d7d3ce08b436b8693381`  
**Entorno funcional:** QA único del proyecto según `docs/archive/2026-11/qa/QA-ENVIRONMENT-SSOT.md`.  
**Regla de negocio del propietario:** un solo código; la fecha de operación separa pruebas (`< 2027-01-01`) de actividad real (`>= 2027-01-01`). No añadir una ruta de negocio paralela por flags de entorno.

## 1. Resultado

**Prioridad: P0 — requisito previo a producción 2027.**

**[Verificado en código]** La implementación TPV persiste timestamps y un origen técnico de ledger, pero no aplica de forma transversal la frontera temporal 2027. La búsqueda de código fuente no encontró el literal `2027-01-01` en los módulos runtime; solo aparece en un test de exportación fiscal como `periodEndExclusive`.

La implementación actual no debe declararse conforme a la regla temporal hasta que exista una única clasificación derivada de la fecha de cada operación y todos los lectores/agregadores/exportadores relevantes apliquen el mismo contrato.

## 2. Evidencia por módulo

| Archivo / símbolo | Evidencia actual | Brecha |
|---|---|---|
| `src/backend/tpv/tpvRecordNature.js::createTpvRecordMetadata` (L1–L6) | Solo valida y devuelve `recordTimestamp`. | No deriva naturaleza temporal ni expone un clasificador común. |
| `src/backend/internalConfig.js::TPV_RUNTIME_POLICY` | Define SOURCE_TYPE, SITE_ID, LEDGER_VERSION, SCHEMA_VERSION, TAX_COUNTRY, CUSTOMER_NOTIFICATIONS_ENABLED y HARDWARE_ENABLED. | No contiene fecha de corte; SOURCE_TYPE=TPV es origen técnico, no test/producción. |
| `src/backend/tpv/tpvUtils.js::makeTpvPayload` (L230–L257) | Elimina del payload recibido `isSynthetic`, `realPayment`, `realPayments`, `processingMode`, `reconciliationStatus` y run IDs legacy; genera metadata técnica TPV_LEDGER. | No clasifica por fecha. Es correcto no confiar en flags del caller; falta derivación backend por timestamp. |
| `src/backend/tpv/tpvRepository.js::_buildTpvLedgerItem` (L955–L1028) | Deriva `fiscalPeriod=YYYY-MM` usando `Europe/Madrid`; persiste `recordTimestamp`, `fiscalPeriod` y `recordSource=TPV_LEDGER`. | No calcula si la operación pertenece al periodo de pruebas o al real. El periodo mensual no sustituye la frontera anual. |
| `src/backend/tpv/tpvExport.web.js` (L308–L320) | Filtra por recordSource, tipo y rango solicitado `desde/hasta`. | No aplica ni expone una clasificación temporal común. |
| `src/backend/tpv/tpvMovimientos.web.js` | Proyecta el ledger operativo y tipos de movimiento. | No hay filtro/campo temporal de test/real observado en el módulo. |
| `src/backend/fiscalAggregator.web.js` (L238–L245) | Excluye siempre `recordSource=TPV_LEDGER` de la consulta fiscal por periodo. | La exclusión es por origen, no por fecha; no implementa por sí sola el corte 2027. No cambiarla sin definir la autoridad fiscal del TPV. |
| `src/backend/cajas.web.js` (L589–L597 y otros lectores) | Excluye `TPV_LEDGER` del head/lectores fiscales. | Igual: separación de ledgers por origen, no clasificación temporal. |
| `src/backend/eventLog.js::_getLastCashEvent` (L323–L330) | Excluye `TPV_LEDGER` del head fiscal. | No aplica frontera temporal. |
| `src/backend/tests/tpv.web-modules.contract.test.mjs` | El literal `2027-01-01` aparece como fin exclusivo de un periodo de exportación de prueba. | No es un test de clasificación por fecha ni de comportamiento antes/después del corte. |

## 3. Interpretación correcta

- `recordSource=TPV_LEDGER` identifica el origen técnico de un movimiento TPV. No puede utilizarse como sinónimo de sintético/real.
- `sourceType=TPV` identifica el dominio TPV. Tampoco determina si el movimiento pertenece a pruebas o producción.
- `fiscalPeriod=YYYY-MM` es un periodo contable/operativo. No determina por sí solo la naturaleza del registro.
- Los flags `isSynthetic`, `realPayment`, `processingMode` o run IDs enviados por el cliente no son fuente de autorización ni deben aceptarse como verdad. La naturaleza temporal debe derivarse en backend del timestamp fiable de la operación.
- Wix Test Purchase Flow no es el mecanismo para aplicar la regla del proyecto. Ese modo solo controla determinados checkouts eCommerce; puede seguir reduciendo stock, ejecutar fulfillment, crear/actualizar contactos y enviar emails transaccionales, y no admite artículos Bookings.

## 4. Contrato técnico que falta aprobar/implementar

La solución debe mantener una sola ruta de negocio y derivar la clasificación en backend:

1. Definir un helper puro central (nombre por decidir) que reciba el timestamp autoritativo de cada evento y el timezone `Europe/Madrid`, y devuelva una clasificación estable derivada del instante local:
   - operación local anterior a `2027-01-01 00:00:00 Europe/Madrid` → periodo de pruebas;
   - operación local desde `2027-01-01 00:00:00 Europe/Madrid` → periodo real.
2. El timestamp se fija en el servidor en el momento de la operación; nunca aceptar una fecha de clasificación enviada por el HTML.
3. Aplicar el mismo helper a ventas, líneas, pagos, movimientos, devoluciones, cancelaciones, auditoría, arqueos y cierres, usando el timestamp propio de cada evento. No reclasificar un evento posterior usando la fecha de creación de la venta original.
4. Mantener el hash/idempotency fingerprint vinculado a los campos temporales y a la clasificación derivada; una repetición con payload conflictivo debe fallar.
5. Definir cómo se comportan operaciones cruzadas de año: una venta de diciembre cobrada/reembolsada en enero tiene eventos con fechas distintas; el pago/reembolso se clasifica por su propio instante, sin reescribir la venta original.
6. Los lectores y exportadores deben filtrar por naturaleza temporal cuando el consumidor lo requiera. Los informes fiscales productivos deben excluir pruebas sin depender de un flag manipulable.
7. Mantener `TPV_LEDGER` como origen técnico y no modificar la separación actual de ledgers hasta aprobar su interacción con facturación/SIF.
8. No habilitar envío AEAT, facturas productivas, PSP, notificaciones ni hardware por el mero cambio de fecha. La fecha clasifica el registro; no sustituye los gates legales o de integración externa.

## 5. Matriz mínima de pruebas

| Timestamp Europe/Madrid | Clasificación esperada |
|---|---|
| 2026-12-31 23:59:59.999 | TEST |
| 2027-01-01 00:00:00.000 | REAL |
| 2027-01-01 00:00:00.001 | REAL |
| 2026-12-31T22:59:59.999Z | TEST |
| 2026-12-31T23:00:00.000Z | REAL |
| 2026-12-31T23:00:00.001Z | REAL |

Además:
- Tests de cada writer y de cada lector/agregador/exportador relevante.
- Venta en 2026, pago en 2027 y refund en 2027: cada evento conserva su timestamp y clasificación propia.
- Replay idempotente conserva la misma clasificación del evento original; un nuevo evento compensatorio usa su propio timestamp.
- Manipulación del reloj/fecha desde frontend no cambia la clasificación.
- Registros históricos sin timestamp válido: error estructurado o cuarentena; nunca inferir por `sourceType` o estado.
- Comparación de totales: los registros TEST no contaminan agregados productivos ni se pierden en exportaciones de auditoría.

## 6. Verificación

- **[Verificado en código]** La metadata temporal actual se limita a `recordTimestamp`; TPV persiste además `fiscalPeriod` mensual y `recordSource=TPV_LEDGER`.
- **[Verificado en búsqueda de código]** El corte literal `2027-01-01` no aparece en los módulos runtime inspeccionados; solo en un test como fin exclusivo de un periodo de exportación.
- **[No comprobado]** No se ejecutó runtime, Preview ni una simulación con el reloj en ambos lados del corte.
- **[No comprobado]** No se verificó el comportamiento de todos los consumidores de facturación, cierres, contabilidad, exportación y SharePoint frente a una clasificación temporal común.

## 7. Decisión de despliegue

**NO-GO para producción a partir de 2027 hasta cerrar este GAP.** La regla temporal es un requisito de dominio del propietario, no un simple flag de QA. Debe implementarse en código único, cubrir todos los eventos y consumidores relevantes y pasar CI + pruebas Runtime en el sitio QA actual. No se modifica ningún registro histórico ni se activa ningún writer fiscal durante esta auditoría.


## 8. Addendum — consumer dependency map (2026-12-03)

### 8.1 Canonical cutoff

The business boundary is the instant **2026-12-31T23:00:00.000Z**, equivalent to **2027-01-01 00:00:00 Europe/Madrid**. The comparison is inclusive for REAL:

- timestamp before 2026-12-31T23:00:00.000Z → TEST;
- timestamp at or after 2026-12-31T23:00:00.000Z → REAL.

Use the authoritative timestamp of each event. Do not compare a UTC calendar date to 2027-01-01; that would misclassify the final local hour of 2026. Do not persist a caller-supplied classification.

### 8.2 Persistence contract constraint

**[Verificado en código]** src/backend/tests/tpv-record-nature.test.mjs explicitly asserts that createTpvRecordMetadata() emits only recordTimestamp, not recordNature or isSynthetic. The current src/backend/tpv/README.md also states that recordNature is a legacy field rejected for new writes. Do not add recordNature to the CMS schema or new write payloads.

The shared classifier, when implemented, must be a pure derivation from a validated timestamp. Consumers may use its return value in memory; no new persisted nature flag is required.

### 8.3 Verified TPV write and read paths

| Surface | Current source | Consequence for temporal work |
|---|---|---|
| Sale intent | tpvVentas.web.js::registrarVenta | Server creates recordTimestamp with new Date(); createdAt is set to the same Date on TransaccionesTPV. Keep one timestamp for this event. |
| Physical ledger | tpvRepository.js::_buildTpvLedgerItem | Uses the event recordTimestamp (with legacy fallbacks) to persist MovimientosCaja.recordTimestamp and derive local fiscalPeriod. A shared classifier must not replace fiscalPeriod. |
| Other TPV events | tpvRepository.js::insertTpvEvent | Creates event metadata server-side before appending the physical ledger item; preserve per-event timestamps for payments, refunds, movements, tickets and session events. |
| Cash movement read | tpvMovimientos.web.js::obtenerMovimientosCaja | Reads the operational ledger by session and maps events to the widget. This is an operational view, not a fiscal export. |
| Session summary / X / Z | tpvCierresCore.js::buildTpvSessionSummary, tpvCierres.web.js, tpvCaja.web.js | Aggregates session-scoped sales, pending sales, payments, refunds and cash movements. Do not hide TEST events from the QA operational flow; if a report needs separation, expose/filter it explicitly without breaking reconciliation. |
| Movement export | tpvExport.web.js | Contains a date-range legacy export and active cursor-based movement/audit exports. Their contracts differ; apply the same temporal policy only after identifying the intended consumer and preserving cursor semantics. |
| TPV audit export | tpvExport.web.js::exportarAuditoriaTPV | Reads ControlOperativo audit events by processedAt; it is not equivalent to the physical movement ledger. |
| Audit read | tpvAuditoria.web.js | Session-scoped audit projection; must be checked separately if a production-facing report is introduced. |

### 8.4 Fiscal and accounting boundaries that must remain distinct

**[Verificado en código]** fiscalAggregator.web.js, cajas.web.js and eventLog.js exclude recordSource=TPV_LEDGER from the existing fiscal chain/head readers. This is source separation, not the temporal cutoff. Do not remove or weaken these exclusions as part of this task: the TPV physical ledger is not yet established as an issuer/SIF fiscal ledger.

**[Verificado en código]** accountingLedger.js consumes recordTimestamp for ordering and predecessor lookup. It needs a separate review of which accounting entries are derived from TPV and how TEST rows are prevented from entering productive accounting exports. Reading timestamps does not prove that it applies the 2027 cutoff.

**[Pendiente de inspección]** Booking/eCommerce event projections, cancellation/refund compensations, invoice generation, gestoría snapshots/exports and SharePoint integrations need a dedicated consumer map. Do not assume the TPV-only search covers them.

### 8.5 Safe implementation sequence

1. Implement a pure timestamp classifier using the exact Europe/Madrid cutoff instant above; reject invalid/missing timestamps. Keep createTpvRecordMetadata() limited to its current timestamp-only persistence contract.
2. Add boundary tests for one millisecond before, exactly at, and one millisecond after the cutoff, including equivalent UTC/Europe-Madrid instants.
3. Add a consumer-by-consumer policy table: operational QA display, session reconciliation, fiscal issuer, accounting ledger, management export, audit export and historical recovery. Each must explicitly state whether TEST is included, excluded or separately reported.
4. Integrate the classifier only into consumers whose policy is settled. Do not globally filter repository reads: that would break QA operations and potentially make session ledgers unreconcilable.
5. Include sale in 2026, payment in 2027 and refund in 2027 as separate events; each retains its own timestamp and is classified independently.
6. Verify replay/idempotency preserves the original event timestamp; a new compensating event uses its own server timestamp.
7. Keep fiscal issuer/SIF/AEAT, PSP, customer communications and hardware gates independent from temporal classification.

### 8.6 Verification update

- **[Verificado en código]** Sale creation obtains its timestamp on the server and copies it to createdAt; the physical ledger persists its own event timestamp and derives fiscalPeriod in Europe/Madrid.
- **[Verificado en código]** The session summary is session-scoped and reads sales, pending sales, payments, refunds and movements; it must not be globally filtered by the temporal classifier.
- **[Verificado en código]** Existing fiscal readers exclude TPV by technical recordSource; this remains a separate ledger-authority decision.
- **[No comprobado]** No production consumer currently applies the 2027 cutoff consistently.
- **[No comprobado]** Accounting, booking/eCommerce, gestoría and SharePoint consumer paths have not yet been exhaustively mapped.
- **[No comprobado]** No Runtime/Preview test has crossed the 2027 boundary; no CMS writer or external integration was executed in this audit.


### 8.7 Wix Bookings/eCommerce and the non-TPV fiscal ledger

| Flow | Verified source behavior | Temporal implication |
|---|---|---|
| Wix Bookings webhook | events.js receives platform events, uses webhook claims, and projects booking state through bookingCore into CitasF2. CitasF2 is a mutable booking projection, not the fiscal movement ledger. | Do not classify a financial event from the appointment slot date. A cancellation/refund correction is a new economic event and needs its own server timestamp. |
| eCommerce payment/refund | events.js resolves native Orders/Transactions and calls registrarEventoEconomico for fiscal effects. | Each payment/refund event must use the timestamp of its own accepted event, not the original order creation date. |
| Fiscal writer | eventLog.js::registrarEventoEconomico creates ts = new Date() on the server, then persists recordTimestamp = new Date(ts). | The current writer already has a server-authoritative event timestamp. The 2027 classifier can derive from that instant without trusting webhook payload dates. |
| Fiscal chain head | eventLog.js::_getLastCashEvent selects the highest sequenceNumber greater than zero, excluding TPV_LEDGER only. It has no temporal boundary. | A 2026 TEST entry can remain the predecessor/head when the first 2027 REAL fiscal event is appended. Filtering it out naively can break sequence/hash continuity. This requires an explicit chain-generation or genesis decision before implementation. |
| Quarterly fiscal aggregation | fiscalAggregator.web.js::_fetchQuarterMovements filters by fiscalPeriod, positive sequence and recordSource != TPV_LEDGER. It does not filter by recordTimestamp cutoff. | fiscalPeriod alone is not proof that the operation was created in the REAL period. The aggregate needs a reviewed policy for TEST rows, corrections and historical issue dates. |

**Critical design decision still open:** the owner’s date rule determines TEST/REAL for each event, but the existing fiscal ledger is append-only and uses a single sequence/hash chain. Before changing its head query or quarterly aggregation, decide how the 2027 REAL chain begins without rewriting 2026 TEST rows and without linking the first REAL fiscal record to a TEST predecessor. Do not solve this by deleting historical records, changing old timestamps, or silently skipping a hash predecessor.

The writer currently creates the fiscal event timestamp on the server. It does not prove that the entire chain is partitioned by temporal class. A safe implementation must preserve append-only evidence and define a separate chain namespace/sequence only if the physical schema and approved fiscal contract support it. That schema/contract has not yet been verified.

- **[Verificado en código]** eventLog.js generates the fiscal event timestamp server-side and persists it as a CMS DATETIME.
- **[Verificado en código]** the fiscal head query has no 2027 cutoff and excludes TPV only by technical source.
- **[Verificado en código]** quarterly fiscal aggregation filters fiscalPeriod and TPV source, not the event timestamp boundary.
- **[No comprobado]** no 2027 fiscal chain generation/partition exists or has been validated.
