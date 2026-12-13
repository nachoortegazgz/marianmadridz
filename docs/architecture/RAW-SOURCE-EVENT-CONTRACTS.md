# Contratos de eventos fuente atómicos por dominio

**Estado:** borrador técnico P0 para revisión; no desplegado.  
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
  "sourceSystem": "WIX_BOOKINGS_V2 | WIX_ECOMMERCE | WIX_STORES | WIX_PAYMENTS | MARIAN_TPV | MARIAN_CASH | MARIAN_LABOR",
  "sourceDomain": "bookings | orders | payments | tpv | cash | invoices | refunds | inventory | labor | documents",
  "sourceCollection": "colección nativa o CMS exacta, si aplica",
  "sourceRecordId": "ID original del registro",
  "sourceRevision": "revisión/versión original, si la fuente la proporciona",
  "occurredAt": "timestamp del hecho según la fuente, si existe",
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
| Pedidos | order created, updated, approved, canceled, status changed | eventId, orderId, lineItemId, catálogo/variante | Wix eCommerce Orders |
| Pagos | payment intent, authorization, capture/paid, failed, transaction update, settlement cuando exista | paymentId, transactionId, orderId, PSP reference, moneda | Order Transactions / proveedor |
| TPV | sale intent, line change, cada parcial de pago, confirmación del operador, Ticket X | saleId, orderId, transactionId, paymentIntentId, ticketId | TPV CMS + Orders/Transactions |
| Caja | cash movement, cash count, opening/closing event, Ticket Z | movementId, sequenceId, sessionId, closeId, linked event IDs | MovimientosCaja / cierre TPV |
| Facturas emitidas | invoice issued/published/voided, credit note/rectifying invoice issued | invoiceId, invoice number/series, original invoice reference, source order/transaction IDs cuando existan | Wix Invoices o writer fiscal validado |
| Facturas recibidas | supplier invoice received/uploaded, attachment added, replacement/correction received | documentId, original file, receivedAt, provider reference as supplied | documento recibido / canal de entrada |
| Devoluciones | return requested/received/approved, refund requested/completed/failed/reversed | returnId, refundId, transactionId, orderId, lineItemId | Wix eCommerce / PSP |
| Inventario | inventory item/variant change, quantity change, availability change, stock adjustment | inventoryItemId, variantId, productId, locationId, native event/revision | Wix Stores Catalog V3 |
| Jornada laboral | clock-in, clock-out, correction requested/approved/rejected | laborRecordId, staff/member ID, original record ID, signature/hash | RegistrosHorariosStaff |
| Documentos | original document created/received/attached/replaced, audit action | documentId, parent sourceRecordId, version, original bytes | sistema de origen |

No emitir un evento artificial para completar una secuencia. Si una fuente no ofrece un evento nativo, se podrá crear un snapshot de lectura con `eventType=SOURCE_SNAPSHOT`, `snapshotAt`, método de consulta, paginación y límites; nunca se etiquetará como webhook ni como hecho ocurrido en ese instante.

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

No existen todavía evidencias de que estos sobres se emitan desde Wix Runtime. El exportador C3 trimestral actual es un paquete contable agregado y normalizado, y no satisface este contrato. Este documento define el objetivo para el canal raw nuevo; no autoriza a conectar el exportador existente ni a desplegar código.


## Estado de implementación — Ronda 3 · 2026-12-13

- **PLANNED / CONTRACT DESIGN:** los contratos documentan la estructura de eventos por dominio; no equivalen a captura Runtime validada de todos los productores.
- **PLANNED:** evidencias de payloads originales Wix, comparación campo a campo, tests round-trip por dominio y lectura posterior Graph.
- **PROVISIONED:** solo la estructura de ocho raíces de SharePoint está confirmada físicamente.
- El canal RAW no puede calcular, clasificar, resumir ni normalizar semánticamente el payload original. Los hash/checksums se conservan en metadatos/ledger técnico separado.
