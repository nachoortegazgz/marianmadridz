# Auditoría P0 — contrato físico RawSourceOutbox vs writer

**Fecha:** 2026-12-13  
**Método:** lectura Wix GET de la colección live, lectura estática del writer/adaptador en GitHub. Sin inserciones, sin cambios de esquema, sin entregas Graph.

## Resultado

<badge>NO-GO — incompatibilidad reproducible por contrato</badge>

La colección live `RawSourceOutbox` existe en revisión **16**, contiene **0 registros** y tiene permisos CMS `ADMIN` para read/insert/update/remove. La definición devuelve 31 campos de aplicación más los campos de sistema de Wix. El writer/adaptador actual no puede satisfacer los campos obligatorios de ambas clases de fila (evento pendiente y recibo de entrega).

## Campos obligatorios en el esquema live

| Campo | Tipo | Obligatorio | Uso declarado |
|---|---|---:|---|
| recordType | TEXT | sí | RAW_SOURCE_EVENT / RAW_SOURCE_DELIVERY_RECEIPT |
| contentChecksum | TEXT | sí | SHA-256 del envelope serializado |
| occurredAt | DATETIME | sí | timestamp fuente |
| eventId | TEXT | sí | identidad evento |
| attempt | NUMBER | sí | número de intento en recibo |
| transportItemId | TEXT | sí | ID de item Graph en recibo |
| createdAt | DATETIME | sí | creación de envelope |
| environment | TEXT | sí | synthetic-qa |
| status | TEXT | sí | PENDING / DELIVERED |
| serialized | TEXT | sí | envelope canónico serializado |
| fileName | TEXT | sí | nombre artefacto |
| relativePath | TEXT | sí | ruta relativa |
| sourceDomain | TEXT | sí | dominio original |
| eventKey | TEXT | sí | clave idempotente |
| eventType | TEXT | sí | tipo evento |
| idempotencyKey | TEXT | sí | clave idempotente |
| schemaVersion | TEXT | sí | versión envelope |
| payload | OBJECT | sí | payload atómico |
| webUrl | URL | no | URL Graph |
| sourceModule | TEXT | no | módulo productor |
| sourceCollection | TEXT | no | colección fuente |
| sourceItemId | TEXT | no | ID de registro fuente |
| traceId | TEXT | no | trazabilidad |
| correlationId | TEXT | no | correlación |
| payloadHash | TEXT | no | hash payload |
| deliveryStatus | TEXT | no | estado entrega auxiliar |
| deliveryAttempts | NUMBER | no | intentos auxiliares |
| nextAttemptAt | DATETIME | no | siguiente intento |
| deliveredAt | DATETIME | no | entrega |
| lastDeliveryError | TEXT | no | error |
| testRunId | TEXT | no | ejecución sintética |

Campos de sistema Wix: `_id`, `_createdDate`, `_updatedDate`, `_owner`.

## Comparación con el código

### Reserva de evento pendiente

`rawSourceWriterCore.js` construye `pending` con `eventId,eventKey,sourceDomain,environment,occurredAt,relativePath,fileName,contentChecksum,serialized,status`.

`rawSourceOutbox.js:reserveEvent` añade `_id,recordType,occurredAt,createdAt`.

**Faltan tres campos obligatorios en la reserva:** `attempt`, `transportItemId`, `idempotencyKey`, `schemaVersion` y `payload` (cinco). El esquema exige `transportItemId` antes de que exista un ID Graph, lo que contradice el ciclo PENDING → DELIVERED. Además `attempt` está descrito como atributo de recibo, no de la reserva.

### Recibo de entrega

`markDelivered` crea una fila separada con `recordType,eventKey,eventId,sourceDomain,environment,occurredAt,relativePath,fileName,contentChecksum,status,transportItemId,webUrl,attempt,createdAt`.

**Faltan cuatro campos obligatorios:** `serialized`, `idempotencyKey`, `schemaVersion` y `payload`.

Por tanto, el esquema no es compatible con el adaptador en ninguno de los dos caminos. La escritura E2E fallaría antes de que la prueba de Graph pudiera acreditar entrega.

## Transporte Graph y destino

`sharePointGraph.js` ya no contiene constantes `RAW_QA_SITE_ID` / `RAW_QA_DRIVE_ID` ni apunta a la biblioteca `Documents`. Lee `MM_GRAPH_SITE_ID` y `MM_GRAPH_DRIVE_ID` desde Wix Secrets y exige que el drive se llame `MarianMadrid_RegistroFiscal`. La ruta sintética se compone insertando `_QA_SINTETICO` después del primer segmento de la ruta RAW permitida. No se verificó la existencia física de esas carpetas QA; `resolveExistingFolder` falla cerrado y no crea carpetas. Por tanto, la nota anterior de STATE-NOW sobre constantes QA externas queda obsoleta y se rectifica aquí.

El transporte exige `EXTERNAL_INTEGRATION_READ_ONLY=false` y `MM_GRAPH_QA_DELIVERY_ENABLED=true`. No se cambió ninguna bandera ni se invocó el transporte.

## Corrección propuesta y gates

1. Cambiar solo `transportItemId.required` a false en CMS, ya que el registro PENDING aún no dispone de ID Graph. Mantener la exigencia de ID en la lógica de recibo `DELIVERED`.
2. En el adaptador, derivar del envelope serializado `payload`, `schemaVersion` e `idempotencyKey`; conservar el serializado original en ambas filas.
3. Definir `attempt=0` solo en la fila de reserva si se decide que el campo representa contador de intentos; de lo contrario, hacerlo opcional y mantenerlo obligatorio en la validación del recibo.
4. Añadir tests de contrato con el esquema físico real (reserva y recibo), sin escribir en Wix Live.
5. Verificar las carpetas `_QA_SINTETICO` ya provisionadas dentro de las ocho raíces aprobadas; no crear raíz 09, sitio nuevo ni biblioteca nueva.
6. Solo tras lo anterior, ejecutar prueba sintética controlada y read-back SHA-256.

## Mutaciones y pruebas

- GET schema: PASS; revisión 16, 0 items, 31 campos de aplicación.
- PATCH de prueba de `attempt.required=false` y `transportItemId.required=false`: Wix respondió HTTP 400 `WDE0075 Unsupported field mask path(s): key, required`; no se aplicó ningún cambio.
- No se insertaron elementos, no se cambió el esquema, no se modificaron secretos ni flags, no se llamó a Graph, no se cambió SharePoint.

**Decisión:** P0-05 queda como BLOQUEO reproducido; no conectar productores ni habilitar writer hasta corregir esquema/adaptador y probar ambos tipos de fila.
