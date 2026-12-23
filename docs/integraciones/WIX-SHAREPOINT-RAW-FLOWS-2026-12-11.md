# Diseño operativo de flujos Wix → SharePoint — Registro fuente raw

> **RETIRADO — 2026-12-23:** este diseño de flujos RAW/Outbox y Power Automate writer no es ejecutable. No recrear flows, productores ni payloads. Wix backend + Graph es el único writer previsto; Power Automate solo alertas y conciliación auxiliar. La implementación actual y sus flags se describen en [STATE-NOW](../STATE-NOW.md) y [arquitectura Wix→M365](../architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md).


**Fecha:** 2026-12-11  
**Estado:** diseño de implementación; NO desplegado ni activado.  
**Autoridad:** ADR-2026-12-11-RAW-SOURCE-REPOSITORY y RAW-SOURCE-EVENT-CONTRACTS.  
**Biblioteca única:** `MarianMadrid_RegistroFiscal` en `/sites/MarianMadridCumplimiento`.  
**SSOT:** Wix Apps/CMS por dominio. SharePoint es custodia externa; no escribe de vuelta en Wix.

## 1. Decisión de almacenamiento

Se mantiene una única biblioteca para desarrollo, QA y producción, tal como ha confirmado el propietario. La separación se diseñará por rutas y ACL dentro de la biblioteca, pero **no se presume que esas zonas existan físicamente**:

- QA: `_QA_SINTETICO/` es una zona propuesta para fixtures sintéticos; su existencia y ACL única/no heredada no están acreditadas.
- Fuentes reales: las rutas de dominio de §3 son destinos candidatos; no se escribirá hasta aprobar el mapa físico y permisos.
- Derivados profesionales: las zonas de `04_Libros_Registro_AEAT` y cualquier área de paquetes/derivados deben validarse como tales con la gestoría; no asumir que el nombre histórico garantiza su contenido o clasificación.
- Auditoría técnica: `08_Auditoria_y_Trazabilidad/` existe en raíz; subcarpetas y permisos se verifican por separado.

No borrar ni reiniciar registros fuente, documentos, CMS o historial. Un reset QA futuro solo podrá borrar elementos dentro de `_QA_SINTETICO`, tras comprobar ruta, etiqueta `SYNTHETIC_TEST`, testRunId y ACL; nunca usar borrado recursivo sobre la biblioteca completa.

## 2. Contrato común de cada entrega

Un evento fuente produce un archivo JSON individual, no un resumen por periodo:

```json
{
  "schemaVersion": "1.0.0",
  "eventId": "id-original-o-id-determinista-documentado",
  "eventType": "tipo-original-wix",
  "sourceSystem": "WIX_BOOKINGS_V2",
  "sourceDomain": "bookings",
  "sourceCollection": "coleccion-si-aplica",
  "sourceRecordId": "id-original",
  "sourceRevision": "revision-si-la-fuente-la-expone",
  "occurredAt": "timestamp-fuente-si-existe",
  "recordedAt": "timestamp-fuente-si-existe",
  "exportedAt": "timestamp-captura-UTC",
  "timeZone": "zona-de-la-fuente-si-existe",
  "payloadContentType": "application/json",
  "rawPayload": {},
  "sourceDocument": null,
  "relatedEventIds": [],
  "correlationId": "correlacion-tecnica",
  "environment": "synthetic-qa",
  "integrationId": "wix-sharepoint-raw-v1",
  "deliveryEventId": "id-outbox"
}
```

Reglas:
- Conservar eventType, IDs, estados, tipos, null/ausente, arrays, decimales, moneda y timestamps tal como los entrega la fuente.
- No añadir importes, IVA, bases, cuentas PGC, deducibilidad, estados inferidos ni clasificación fiscal.
- No llamar a `fiscalAggregator`, `normalizeRecord`, `normalizeSummary` ni al exportador trimestral heredado.
- `occurredAt`, `recordedAt` y `exportedAt` tienen significados distintos.
- Si no hay webhook/evento nativo, el registro se etiqueta `SOURCE_SNAPSHOT` con instante y método de lectura; nunca se presenta como evento ocurrido.
- Aplicar minimización de datos por finalidad y dominio, aprobada por privacidad. No exportar PAN/CVV, secretos, tokens ni datos personales no necesarios.

## 3. Mapa fuente → flujo → carpeta

Las rutas mensuales existentes conservan `AAAA/MM` donde se han verificado. La nueva zona `09_Eventos_Operativos_Raw` y las subrutas nuevas de inventario/laboral son propuestas lógicas, no carpetas constatadas. La auditoría live del 2026-12-13 no encontró `09_Eventos_Operativos_Raw`, `07_Laboral_RD8_2019` ni `Movimientos_Fuente` en las ubicaciones consultadas. No crear ni escribir hasta completar inventario recursivo, resolver colisiones, aprobar esquema/mapa físico y ACL diferenciadas.

| Flujo | Fuente autoritativa Wix | Hechos atómicos a conservar | Destino recomendado |
|---|---|---|---|
| F01 Reservas | Bookings V2; handlers en `src/backend/events.js`; `CitasF2` es proyección, no SSOT | creación, confirmación, cambio/reprogramación, cancelación, estado; bookingId, eventId, revisión/payload | `09_Eventos_Operativos_Raw/01_Reservas/AAAA/MM/` |
| F02 Pedidos y líneas | Wix eCommerce Orders / Stores Catalog V3; handlers `events.js` | pedido, cada línea, variante, cantidad, descuento/estado nativo, cambios y cancelación | `09_Eventos_Operativos_Raw/02_Pedidos/AAAA/MM/` |
| F03 Pagos y transacciones | Wix Order Transactions y PSP | intento, autorización, captura, pago confirmado, fallo, reversión, liquidación solo si la fuente la ofrece; paymentId, transactionId, PSP ref | `09_Eventos_Operativos_Raw/03_Pagos_Transacciones/AAAA/MM/` |
| F04 TPV | TPV CMS + Orders/Transactions; `tpvVentas.web.js`, `tpvNativeCommerce.js` | intención de venta, líneas, parciales, confirmación del medio, Ticket X, vínculo explícito orderId/transactionId | `09_Eventos_Operativos_Raw/04_TPV/AAAA/MM/` |
| F05 Caja y movimientos | `MovimientosCaja`; `CajaActual` es proyección; Cierre Z canónico TPV v3 | cada entrada/salida, apertura/cierre, arqueo, Ticket X/Z, secuencia y hashes | `03_Cierres_Z_Diarios/AAAA/MM/` para cierre y `09_Eventos_Operativos_Raw/05_Caja_Movimientos/AAAA/MM/` para movimientos |
| F06 Facturas emitidas | Wix Invoices cuando exista emisión real y writer fiscal validado | documento original emitido, alta/publicación/anulación y rectificativa como hecho independiente | `01_Facturacion_Emitida/AAAA/MM/Facturas_Completas_F1/` o `Tickets_Simplificados_F2/` |
| F07 Facturas recibidas | archivo original del proveedor + canal de recepción real | bytes originales, recepción, versión, justificantes; no inferir desde pago | `02_Facturacion_Recibida_Proveedores/AAAA/MM/Facturas_Proveedor/` y `Albaranes_Recepcion/` |
| F08 Devoluciones | Wix Orders/refund transactions y PSP; `refundTransactions.js` resuelve estados terminales | solicitud, refundId, transacciones, completada/fallida/revertida, importe/moneda fuente, líneas devueltas | `09_Eventos_Operativos_Raw/06_Devoluciones_Reembolsos/AAAA/MM/` |
| F09 Inventario | Wix Stores Catalog V3 Inventory | cambio nativo de item/variante/cantidad/availability; snapshots etiquetados | `06_Inventario_y_Stock/Movimientos_Fuente/AAAA/MM/` (subcarpeta nueva propuesta); actas/cierres anuales siguen siendo documentos separados |
| F10 Jornada | `RegistrosHorariosStaff` y `ConfigRegistroJornada`, solo tras habilitar y validar writer | fichaje original, actor, timestamps, hash/firma, corrección como nuevo evento relacionado | `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM/` |
| F11 Documentos y auditoría | documentos/adjuntos del dominio y auditoría nativa | bytes originales, MIME, tamaño, ID, versión, hash y evento de alta/cambio | junto a su dominio; evidencia de entrega en `08_Auditoria_y_Trazabilidad/Logs_Integridad_HashChain/AAAA/MM/` |

`04_Libros_Registro_AEAT` y `05_Paquetes_Gestoria_Trimestral` son zonas derivadas. No deben recibir eventos raw ni reemplazar los documentos fuente. `08_Auditoria_y_Trazabilidad/Alertas_Sistema` recibe solo alertas técnicas minimizadas, no copias de payloads sensibles.

## 4. Flujos de ejecución detallados

### F00 — Registro y encolado de evento fuente

**Disparador:** evento nativo Wix Bookings/eCommerce/Orders o writer de dominio confirmado. Para CMS propio, el punto de captura es el writer autoritativo después de persistir correctamente el hecho. No usar una automatización genérica que vuelva a escribir el registro de negocio.

**Pasos:**
1. Capturar payload original, tipo exacto del evento, ID de evento/registro y revisión disponible.
2. Confirmar que el evento corresponde a un writer/trigger inventariado y a un dominio aprobado.
3. Aplicar política de minimización versionada sin modificar el original.
4. Construir sobre raw versionado y calcular SHA-256 sobre bytes canónicos de transporte, registrando que es hash del artefacto exportado, no hash de origen si no existía.
5. Crear entrada append-only en outbox técnico Wix con estado `PENDING`, clave idempotente y referencia a origen.
6. Si el mismo ID/revisión ya existe, registrar duplicado sin crear otra entrega.
7. Si la fuente no da ID de evento, usar identidad determinista documentada basada en sourceSystem + eventType + sourceRecordId + revision; marcarla como identidad técnica.

**Prohibido:** calcular importes, convertir estados, emitir facturas, crear movimientos o cambiar datos fuente.

### F01–F11 — Enrutamiento por dominio

Cada familia usa el mapa de §3 y un contrato JSON Schema independiente. El router no decide el dominio desde el contenido financiero; usa el tipo de evento/colección declarado por el writer. Eventos desconocidos pasan a cuarentena técnica, no a una carpeta elegida por heurística.

### F12 — Transporte Graph app-only

1. Reclamación atómica de outbox con lease y compare-and-swap.
2. Obtener token client-credentials solo desde secretos Wix; no delegar tokens a SharePoint/Power Automate.
3. Verificar siteId y driveId contra la biblioteca exacta `MarianMadrid_RegistroFiscal`.
4. Construir ruta allowlist desde dominio y fecha fuente válida. Rechazar `..`, rutas absolutas, caracteres de escape y rutas no registradas.
5. Crear únicamente directorios permitidos; cargar con conflicto `fail` (nunca overwrite).
6. Leer de vuelta el elemento y comparar SHA-256 de los bytes descargados.
7. Registrar Graph item ID, webUrl, checksum remoto, estado y hora en outbox técnico.
8. Si hay timeout incierto, consultar destino por idempotency key/hash antes de reintentar; nunca repetir PUT a ciegas.
9. Si el destino existe con hash distinto, bloquear y generar alerta; no sobrescribir.

### F13 — Reconciliación y recuperación

- Reconciliar outbox Wix con SharePoint por deliveryEventId, eventId, artifactId y SHA-256.
- Estados técnicos: PENDING, CLAIMED, SENT_UNVERIFIED, VERIFIED, RETRYABLE_FAILURE, PERMANENT_FAILURE, OUTCOME_UNKNOWN, DUPLICATE, QUARANTINED.
- Reintentos acotados con backoff solo para fallos transitorios identificados; OUTCOME_UNKNOWN requiere lectura previa.
- Replay manual por evento individual, nunca replay masivo sin dry-run y autorización.
- Las alertas contienen códigos, IDs técnicos y traceId; no incluyen payload ni datos de cliente.

### F14 — Snapshot de reconciliación

Para dominios que no ofrecen webhook/evento verificable, usar consultas paginadas de solo lectura y guardar snapshots separados, con `eventType=SOURCE_SNAPSHOT`, `snapshotAt`, query/cursor y límites. No inferir movimientos entre snapshots como eventos exactos si la fuente no ofrece historial.

### F15 — Documentos binarios originales

- Descargar el archivo original desde la referencia nativa autorizada.
- Preservar bytes, nombre original, MIME y tamaño.
- Calcular SHA-256 antes de carga y tras read-back.
- Guardar documento y sidecar JSON que enlaza sourceDocumentId/sourceRecordId.
- No regenerar PDF, no convertir formatos y no sustituir el original por una vista previa.
- Si el documento no está disponible, marcar pendiente; no crear un documento sustituto.

## 5. Metadatos SharePoint recomendados

Usar columnas existentes solo después de comprobar nombres internos y tipos reales. Propuesta de columnas técnicas (opcionales a nivel biblioteca, obligatoriedad por tipo de documento en el validador):

- `SourceSystem`, `SourceDomain`, `SourceEventType`
- `SourceRecordId`, `SourceRevision`, `EventId`
- `OccurredAt`, `RecordedAt`, `ExportedAt`
- `SchemaVersion`, `PayloadSha256`, `DocumentSha256`
- `CorrelationId`, `DeliveryEventId`, `Environment`, `DeliveryStatus`

No asumir que los nombres de display son nombres internos Graph. Inspeccionar columnas reales antes de aplicar metadatos. Los campos fiscales históricos (NIF, serie, fecha operación, estado AEAT) solo son obligatorios para el tipo de documento al que apliquen.

## 6. Nomenclatura de archivo

- Evento: `<eventType>__<sourceRecordId>__<revision-or-eventId>__<sha256-12>.json`
- Documento original: conservar nombre exacto; almacenar sidecar `<documentId>__source.json` si la política exige metadatos.
- Snapshot: `SOURCE_SNAPSHOT__<sourceDomain>__<snapshotAtUTC>__<cursorDigest>.json`
- QA: prefijo `SYNTHETIC__<testRunId>__` y manifiesto `environment=synthetic-qa`; nunca mezclar con rutas reales.

## 7. Seguridad, ACL y transición QA → producción

La misma biblioteca no significa compartir permisos entre carpetas. Requisitos:
- ACL únicas en `_QA_SINTETICO`; solo propietarios/operadores QA expresamente identificados y principal de prueba.
- Fuentes productivas: app Wix crea nuevos elementos y hace read-back; no modifica ni borra elementos ya verificados.
- Gestoría: lectura en fuentes; escritura solo en área de derivados autorizada.
- Datos laborales: ACL restringida adicional, no accesible a todos los lectores de facturación.
- Usuarios `marian@` y `admin@`: resolver Object ID, tipo de cuenta y roles efectivos; no asumir permisos por alias.
- Principal Graph: grant `Sites.Selected` limitado al sitio y rol mínimo requerido; verificar token app-only y operaciones reales.
- Versionado, auditoría unificada, retención/Records Management, DLP y protección de eliminación deben comprobarse en tenant. SharePoint no es WORM por defecto.

**Bloqueo observado 2026-12-11:** el grupo general Integrantes aparece con rol `write` en la biblioteca/carpeta consultada. No activar transporte ni crear carpetas de escritura hasta que SharePoint Owner/Admin revise y aplique ACL específicas. Los conectores ChatGPT no ofrecen en esta sesión una acción administrativa de ACL. Los cinco nombres de secretos Graph están presentes en Wix; la bandera `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` no está presente. No leer ni copiar valores secretos.

## 8. QA y criterios de aceptación

1. La carpeta `_QA_SINTETICO` existe y tiene ACL únicas verificadas.
2. Todos los fixtures están marcados `SYNTHETIC_TEST`, con testRunId y datos ficticios.
3. El sitio/drive ID de Graph coincide con la biblioteca única.
4. El permiso app-only site-specific está verificado.
5. La bandera QA solo se crea en Wix Draft/Preview y solo después de los gates anteriores.
6. Se prueban create, read-back, SHA-256, idempotencia, conflicto, timeout incierto, reintento, duplicado, payload inválido y clasificación productiva rechazada.
7. Se demuestra round-trip por dominio: tipos, null/ausente, arrays, precisión y timestamps intactos.
8. No se crean reservas, cobros, refunds, cierres ni facturas reales; no se invoca AEAT.
9. No se modifica ni borra un archivo existente fuera de QA.
10. Se comprueba que al retirar la bandera el transporte falla cerrado.

## 9. Estado y tareas siguientes

| Tarea | Estado |
|---|---|
| Biblioteca única y drive ID | Confirmado en lectura |
| Mapa conceptual de dominios y carpetas | Documentado aquí |
| Inventario de writers por dominio | Parcial; falta inspección exhaustiva y Runtime |
| JSON Schemas de dominio completos | Pendiente |
| Outbox raw por evento fuente | Pendiente; no confundir con outbox C3 trimestral |
| Router raw y transporte Graph por dominio | Pendiente; código C3 actual no cumple contrato raw |
| ACL únicas QA y separación de datos laborales | Bloqueado por permisos efectivos |
| Grant app-only Graph site-specific | No verificado |
| Bandera QA en Wix | Ausente; no crear hasta ACL |
| Wix Runtime → Graph → SharePoint → SHA-256 | No ejecutado |
| Automatizaciones Wix propias | 40 encontradas inactivas; no activar en esta sesión |
| Power Automate | No conectado; opcional para alertas/conciliación auxiliar, no para transporte fuente |

**Resultado:** diseño detallado listo para implementación; integración operativa y pruebas de escritura siguen NO-GO. Este documento no declara despliegue, activación, entrega, retención legal ni cumplimiento normativo.
