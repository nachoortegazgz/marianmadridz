# Auditoría de frontera temporal TPV — 2026-12-03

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
