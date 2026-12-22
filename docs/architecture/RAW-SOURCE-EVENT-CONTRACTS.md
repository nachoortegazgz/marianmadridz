> **ARCHIVO HISTÓRICO — NO IMPLEMENTAR COMO TRANSPORTE ACTUAL.** Los contratos RAW describen un diseño anterior con colección/outbox. La decisión del propietario de 2026-12-22 elimina el segundo ledger de negocio del diseño objetivo. Conservar este documento para entender el código heredado y sus tests hasta completar la retirada segura.

# Contratos de eventos fuente atómicos por dominio

> **Reconciliación de implementación — 2026-12-21:** el texto histórico de este documento describe auditorías anteriores y no acredita el wiring actual. Existen call sites parciales de productores desde `events.js`, `booking/bookingSaga.js` y `tpvVentas.web.js`, cubiertos por tests offline. Sin embargo, `dispatchRawSourceBestEffort` usa `writeRawSourceEvent` por defecto; `rawSourceWriter.js` no inyecta adaptador Outbox, y `rawSourceWriterCore.js` exige `adapters.outbox.reserveEvent`. La ruta por defecto termina en `NOT_QUEUED / RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`; no hay captura persistida demostrada ni Runtime. Ver [REQUIREMENT-TRACEABILITY](../REQUIREMENT-TRACEABILITY.md#6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia) y [STATE-NOW](../STATE-NOW.md).

**Estado histórico:** borrador técnico P0 supersedido el 2026-12-22; no desplegado y no implementar.  
**Autoridad:** [ADR-2026-12-11-RAW-SOURCE-REPOSITORY](../architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md).  
**Inventario:** [RAW-SOURCE-P0-INVENTORY-2026-12-11](../audits/RAW-SOURCE-P0-INVENTORY-2026-12-11.md).

## 1. Regla del contrato

El canal raw transporta el hecho tal como lo registró el sistema fuente. No genera una representación fiscal, contable o comercial nueva. Cada evento se entrega individualmente; las relaciones entre eventos se expresan mediante IDs originales. Los eventos distintos no se consolidan en una única fila.

El contrato no permite:
- cálculos de IVA, bases, cuotas, importes netos, totales o deducibilidad;
- asignación de cuentas PGC, naturaleza de operación, criterio de devengo o clasificación fiscal;
- redondeo, conversión monetaria, normalización semántica, recorte de cadenas o sustitución de estados;
- inferir pagos, facturas, devoluciones, fichajes o movimientos que no existan como fuente;
- reemplazar el payload original por una proyección CMS.

La serialización para transporte puede ser determinista, pero debe preservar el valor y tipo de cada campo, las diferencias entre campo ausente y null, arrays, orden cuando sea significativo, precisión numérica, zona horaria y codificación.

## 2. Sobre común versionado

Cada dominio tendrá un JSON Schema independiente que compone este sobre. El sobre no obliga a inventar campos que la fuente no proporcione: los campos de procedencia no disponibles se declaran ausentes/null según el contrato, nunca se rellenan por inferencia.

```json
{
  "schemaVersion": "1.0.0",
  "eventId": "ID estable del evento fuente o ID determinista documentado del envelope",
  "eventType": "TIPO_ORIGINAL_DEL_EVENTO",
  "sourceSystem": "WIX_BOOKINGS_V2 | WIX_ECOMMERCE | WIX_STORES | WIX_CASHIER | WIX_PAYMENTS | MARIAN_TPV | MARIAN_CASH | MARIAN_LABOR",
  "sourceDomain": "bookings | orders | payments | tpv | cash | invoices | refunds | inventory | labor | documents",
  "sourceCollection": "colección nativa o CMS exacta, si aplica",
  "sourceRecordId": "ID original del registro",
  "sourceRevision": "revisión/versión original, si la fuente la proporciona",
  "occurredAt": "timestamp del hecho según la fuente, si existe",
  "occurredAtSource": "source_event | source_record_updated_at | source_record_created_at",
  "recordedAt": "timestamp de persistencia en el sistema fuente, si existe",
  "exportedAt": "timestamp de captura/exportación",
  "timeZone": "zona declarada por la fuente; no reinterpretar",
  "payloadContentType": "application/json",
  "rawPayload": {},
  "sourceDocument": {
    "documentId": "ID original, si existe",
    "fileName": "nombre original",
    "mimeType": "MIME original",
    "sizeBytes": 0,
    "sha256": "hash SHA-256 de los bytes originales",
    "contentReference": "referencia técnica a los bytes originales"
  },
  "relatedEventIds": [],
  "correlationId": "correlación técnica sin inferir relación económica",
  "environment": "development | synthetic-qa | production",
  "integrationId": "identidad del conector de salida",
  "deliveryEventId": "ID del evento técnico de entrega"
}
```

Reglas:
- `eventId` debe conservar el ID de origen cuando exista. Si Wix no expone ID de evento, crear una identidad técnica determinista documentada a partir de sistema, tipo, recordId y revisión; no presentarla como ID nativo.
- `occurredAtSource` distingue la procedencia temporal: `source_event` solo cuando el timestamp viene del evento nativo; `source_record_updated_at` o `source_record_created_at` cuando el wrapper carece de timestamp de evento y se usa una fecha del registro fuente. Nunca etiquetar una fecha de registro como timestamp de evento ni sustituirla por el reloj del worker.
- `rawPayload` conserva la estructura recibida o leída de la fuente, sin proyectar a campos normalizados. La política de minimización debe ser explícita, versionada y revisada por privacidad; nunca se altera el registro fuente.
- `sourceDocument` solo se incluye cuando existe documento. La referencia debe resolver a los bytes originales; SHA-256 se calcula sobre esos bytes, no sobre un PDF regenerado.
- `occurredAt`, `recordedAt` y `exportedAt` no son intercambiables.
- `relatedEventIds` solo contiene relaciones expresamente presentes en la fuente o confirmadas por un vínculo nativo.
- Los metadatos de entrega (reintentos, Graph item ID, resultado read-back, hash remoto) viven en un ledger técnico separado; no se insertan dentro del payload fuente original.

## 3. Tipos de evento por dominio

Los siguientes nombres son familias contractuales objetivo, no afirmación de que todos los webhooks estén configurados o disponibles en Wix. El adaptador debe conservar el eventType real de Wix/CMS y registrar su correspondencia en una tabla versionada.

| Dominio | Hechos separados que se deben capturar | IDs/vínculos originales mínimos | Fuente primaria |
|---|---|---|---|
| Reservas | booking created, confirmed, rescheduled, canceled, status changed | eventId, bookingId, serviceId/resourceId si vienen en el payload, revisión | Bookings V2 |
| Pedidos | order created, updated, approved, canceled, status changed | eventId, orderId, lineItemId, catálogo/variante | Wix eCommerce Orders API y eventos nativos |
| Transacciones de pedido | payment/refund added, payment updated, refund completed | eventId, orderId, paymentId, refundId, refund transaction IDs | Wix eCommerce Order Transactions |
| Pagos Cashier | transaction created/updated, payment completed, refund created/updated | eventId, transactionId, providerTransactionId, wixAppOrderId, Cashier order ID | Wix Cashier Payment Event / Refund Created / Refund Updated; Transactions List solo snapshot |
| TPV | sale intent, line change, cada parcial de pago, confirmación del operador, Ticket X | saleId, orderId, transactionId, paymentIntentId, ticketId | TPV CMS + Orders/Transactions |
| Caja | cash movement, cash count, opening/closing event, Ticket Z | movementId, sequenceId, sessionId, closeId, linked event IDs | MovimientosCaja / cierre TPV |
| Facturas emitidas | invoice issued/published/voided, credit note/rectifying invoice issued | invoiceId, invoice number/series, original invoice reference, source order/transaction IDs cuando existan | Wix Invoices o writer fiscal validado |
| Facturas recibidas | supplier invoice received/uploaded, attachment added, replacement/correction received | documentId, original file, receivedAt, provider reference as supplied | documento recibido / canal de entrada |
| Devoluciones | return requested/received/approved, refund requested/completed/failed/reversed | returnId, refundId, transactionId, orderId, lineItemId | Wix eCommerce / PSP |
| Inventario | inventory item/variant change, quantity change, availability change, stock adjustment | inventoryItemId, variantId, productId, locationId, native event/revision | Wix Stores Catalog V3 |
| Jornada laboral | clock-in, clock-out, correction requested/approved/rejected | laborRecordId, staff/member ID, original record ID, signature/hash | RegistrosHorariosStaff |
| Documentos | original document created/received/attached/replaced, audit action | documentId, parent sourceRecordId, version, original bytes | sistema de origen |

No emitir un evento artificial para completar una secuencia. Si una fuente no ofrece un evento nativo, se podrá crear un snapshot de lectura con `eventType=SOURCE_SNAPSHOT`, `snapshotAt`, método de consulta, paginación y límites; nunca se etiquetará como webhook ni como hecho ocurrido en ese instante.

## 3.1 Autoridad Wix para pedidos, pagos y refunds — decisión P0-02

La Orders API de Wix eCommerce es la fuente autoritativa de pedidos del sitio. La consulta en vivo confirmó que cubre líneas procedentes de Wix Bookings y Wix Stores. La colección CMS eCommerce/Orders devolvió 34 registros y sus 34 IDs coincidieron con los 34 pedidos de la API; se conserva como vista/colección CMS, no como sustituto del evento nativo ni del historial de revisiones. Stores/Orders devolvió 1 registro y la documentación oficial la define como colección de sistema read-only (sin create/update/remove); no es la fuente SSOT.

Pagos y pedidos son hechos distintos. El pedido describe la compra; el pago/transacción describe el movimiento/registro de fondos. Wix documenta estas APIs separadamente:
- eCommerce Order Transactions conserva registros de pagos/refunds asociados al orderId; no ejecuta por sí misma el cobro ni el reembolso.
- Wix Cashier Transactions List proporciona historial de transacciones del sitio y es útil como SOURCE_SNAPSHOT de reconciliación, no como evento original.
- Wix Cashier Payment Event es el webhook recomendado para notificar transacciones de todos los PSP. Refund Created y Refund Updated son eventos separados para los refunds.
- Los eventos específicos de Wix Payments no sustituyen al evento Cashier global si hay más de un PSP.

**Vínculo Cashier → eCommerce confirmado:** el identificador de pedido de Cashier (order.id) no es el ID de Wix eCommerce. El vínculo expuesto por el esquema es order.description.wixAppOrderId. En la lectura de prueba, las 8 transacciones Cashier tenían 8 wixAppOrderId únicos y los 8 coincidían con pedidos de eCommerce. Se deben conservar ambos identificadores y no sobrescribir uno con el otro.

**Cobertura observada en el sitio (solo lectura):** 34 pedidos eCommerce; 34/34 grupos de Order Transactions; 8 registros de pago y 1 refund; 8 transacciones Cashier enlazadas mediante wixAppOrderId. La lectura inicial P0-01 que anotó eCommerce/Orders=1 se corrige a 34 en la auditoría P0-01 actualizada y en el informe P0-02.

**Eventos y brecha de implementación:**
- El código actual exporta order created/updated/canceled y order payment status updated.
- El Velo event wixEcom_onOrderTransactionsUpdated está documentado, pero no se habilita por esta decisión: la suite actual contiene una aserción negativa que exige que events.js no lo exporte. Su disponibilidad y entrega en Runtime deben verificarse antes de reconsiderarlo.
- No se encontró handler ni suscripción acreditada para Cashier Payment Event, Refund Created o Refund Updated.
- La lectura de Order Transactions usada por conciliación no equivale a archivar el evento raw.
- RawSourceOutbox sigue vacía y no hay evidencia de productores de dominio conectados a writeRawSourceEvent.

Reglas:
1. Mantener ORDER_CREATED/UPDATED/CANCELED/PAYMENT_STATUS_UPDATED separados de ORDER_TRANSACTIONS_UPDATED y de los eventos Cashier/Refund.
2. Conservar el event ID y payload original de cada fuente, junto con orderId, paymentId, refundId y provider IDs solo cuando vengan del evento.
3. Conservar Cashier transactionId, Cashier order.id y order.description.wixAppOrderId como campos diferentes.
4. Las lecturas de lista/historial se etiquetan SOURCE_SNAPSHOT con método, filtros, momento, paginación y límites. No se presentan como webhook.
5. No ejecutar Add Payments, Update Payment Status, Refund Payments ni operaciones de movimiento de dinero desde el capturador raw.
6. No duplicar eventos Velo y webhooks de app sin idempotencia basada en la identidad nativa y el tipo de evento.

Documentación oficial: Orders API Search Orders; Working with Payments, Transactions, and Orders; Order Transactions API; Cashier Transactions List; Cashier Payment Event; Refund Created/Updated; Wix Stores Collections; Velo onOrderTransactionsUpdated. La evidencia y el alcance de pruebas están en docs/audits/2026-12-13-P0-02-WIX-ORDERS-PAYMENTS-SOURCE-AUTHORITY.md.

## 4. Contratos y validaciones por dominio

Cada JSON Schema de dominio debe especificar:
1. `eventType` y payload fuente permitidos, sin renombrar valores de origen.
2. campos obligatorios realmente garantizados por la API fuente y campos opcionales;
3. semántica de ausente vs null, enums, tipos, unidades y precisión;
4. identificador estable y revisión/event ID;
5. timestamp fuente y su significado;
6. documentos originales y checksum de bytes;
7. política de minimización por categoría de dato;
8. relaciones explícitas a otros eventos;
9. reglas de idempotencia y conflicto de revisión;
10. test de round-trip que compare payload y tipos.

No se aprobará un dominio si solo se exporta una proyección propia cuando existe una fuente nativa con mayor granularidad.

## 5. Pruebas de no transformación

Para cada evento sintético de fixture:
- comparar el objeto de origen con el payload serializado/deserializado;
- comprobar claves, tipos, valores, arrays, null, ausentes y precisión;
- comprobar que no se invoca ningún agregador, normalizador fiscal, conversor de unidades ni clasificador;
- comprobar que IDs de pedido, pago, refund, booking, ticket y factura permanecen independientes;
- comprobar que la fuente y el documento no cambian tras la entrega;
- calcular SHA-256 de los bytes antes de enviar y después de read-back;
- provocar duplicado, timeout incierto, conflicto de revisión, fallo de hash y reintento; ninguno puede sobrescribir un original;
- registrar todos los eventos como verificados, rechazados con causa o pendientes recuperables.

## 6. Separación de responsabilidades

- **Wix:** autoridad del evento original y su documento.
- **Capturador raw:** copia fiel, envelope técnico, versión, procedencia y minimización aprobada.
- **Outbox de transporte:** estado de entrega separado, append-only y sin interpretación contable.
- **SharePoint fuentes:** custodia de copias fuente.
- **Gestoría:** análisis y producción de derivados fuera de la zona fuente.
- **Power Automate:** validación técnica, alertas y tareas; no modifica fuentes ni escribe en Wix.

## 7. Estado de implementación

No existen todavía evidencias de que estos sobres se emitan desde Wix Runtime. El exportador C3 trimestral actual es un paquete contable agregado y normalizado, y no satisface este contrato. La auditoría P0-03 confirma que el mapping del adaptador coincide con los campos obligatorios del schema observado en revisión 19; itemRead/itemInsert/itemUpdate/itemRemove están en PRIVILEGED. Se corrigió que el campo CMS payload (no cifrado) duplicara el rawPayload, dejando solo un puntero técnico y conservando el payload completo en serialized (cifrado e inmutable). No se ha hecho insert/read-back real por el latch read-only. El transporte binario aún no está integrado con outbox/recuperación. Existe wiring parcial de productores (eCommerce, bookingSaga, TPV y fichajes), pero no hay fixtures auténticas de Wix Runtime ni cobertura completa de dominios. El transporte Graph lee site/drive desde secretos, cuyos valores no se han leído; PR #1333 está mergeada y el código compara fail-closed con los IDs canónicos antes de pedir token. Falta despliegue y lectura de `targetMatchesCanonical` en Wix Runtime. El serializador JSON raw preserva los valores estructurales probados; se corrigió la serialización de -0 y se añadieron WIX_CASHIER a los schemas de pagos/refunds. P0-03 permanece BLOCKED hasta probar el outbox en entorno sintético, integrar binarios, registrar intentos de entrega y validar fixtures auténticas. Véase [auditoría P0-03](../audits/2026-12-13-P0-03-RAW-EXPORT-NO-LOSS-AUDIT.md). Este documento define el objetivo para el canal raw nuevo; no autoriza a conectar el exportador C3 ni a desplegar código.


### Addendum de implementación — 2026-12-17

La afirmación histórica de ausencia total de productores queda corregida: el código actual contiene productores parciales para Orders/payment status, snapshots de refunds, bookingSaga, ventas TPV, cierres Z y fichajes. La PR #1446 integrada en main (merge commit 41a51514ba5566e2ff133bc7acbc004446c731f1) adelanta la captura eCommerce original antes del handler de negocio, añade ORDER_CANCELED y preserva todos los estados del evento de payment status con su identidad nativa.

Este wiring no cubre todavía los eventos nativos completos del ciclo Bookings, los webhooks Cashier, facturas, inventario ni documentos. Tampoco acredita emisión en Wix Runtime, persistencia CMS ni entrega SharePoint. El Outbox live sigue vacío y los gates permanecen cerrados.
