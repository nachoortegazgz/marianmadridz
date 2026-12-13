# Inventario P0 de procesos y fuentes — Registro raw

**Fecha de revisión:** 2026-12-11  
**Rama de trabajo:** `fix/raw-source-qa-delivery-gate-current-main`  
**Base revisada:** `c93d65c5983554918e48a14094cae5e187d6aec2`  
**Autoridad:** [ADR-2026-12-11-RAW-SOURCE-REPOSITORY](../architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md)

## Alcance y nivel de evidencia

Este inventario es una inspección estática del repositorio y una reconciliación con snapshots de Wix/SharePoint ya documentados. No se ejecutaron writers, webhooks, reservas, pagos, reembolsos, cierres, fichajes ni operaciones de Wix Runtime. No se ha inspeccionado el código desplegado en Wix ni se ha probado la entrega app-only desde Wix.

Etiquetas:
- **Confirmado en código:** módulo/función o colección referenciada directamente por el código actual.
- **Snapshot previo:** dato de una auditoría de solo lectura anterior; no implica que siga igual en el momento de esta revisión.
- **Pendiente:** falta una lectura actual, contrato completo, documento original, o prueba de extremo a extremo.

## Matriz proceso → fuente → writers → eventos/documentos

| Dominio | Fuente autoritativa | Writers/lectores identificados en el repositorio | Hechos atómicos que deben preservarse | Estado / brechas |
|---|---|---|---|---|
| Reservas | Wix Bookings V2 | `src/backend/events.js` handlers Bookings V2; `src/backend/booking/bookingCore.js`; lectores/reconciliadores nativos en `src/backend/crons.js`. `CitasF2` es proyección propia, no SSOT. | Cada evento nativo de creación, confirmación, reprogramación, cancelación y cambio de estado; bookingId, eventId, revisión nativa y payload recibido. | Confirmado en código. Falta inventariar todas las variantes reales del payload, webhooks configurados en Wix y documentos adjuntos originales. No convertir reserva en factura ni pago. |
| Pedidos / Stores | Wix eCommerce Orders; catálogo y variantes Wix Stores Catalog V3 | `events.js` procesa eventos de pedidos y pagos; `crons.js` contiene reconciliación de pedidos sin marcador; módulos TPV `tpvNativeCommerce.js` / `tpvVentas.web.js` crean pedidos TPV. | Pedido, líneas, cantidades, variantes, descuentos/valores nativos, estado, orderId, revisiones y cada transición nativa. | Confirmado en código. Falta un inventario completo de todos los callers, opciones de creación y eventos configurados en Wix. Un pedido no es un cobro ni una factura. |
| Pagos / transacciones | Wix eCommerce Order Transactions y proveedor de pago que realmente procesó cada transacción | `events.js`, `refundTransactions.js`, `tpvNativeCommerce.js`, `tpvVentas.web.js`; reconciliadores en `crons.js`. | Intento, autorización, captura/pago confirmado, transacción, parcial, liquidación/settlement cuando exista, fallo, reversión y referencia PSP; cada ID y estado nativo por separado. | Confirmado parcialmente en código. Falta mapear por proveedor y endpoint la disponibilidad de settlement/fees y demostrar qué evento contiene la evidencia final. No inferir pago desde pedido PAID sin su transacción fuente. |
| TPV / venta presencial | Wix Order + transacción nativa y registros operativos propios TPV | `src/backend/tpv/tpvVentas.web.js`, `tpvNativeCommerce.js`, módulos TPV; colecciones `TransaccionesTPV`, `ControlOperativo` y `MovimientosCaja`. | Intención/venta, cada línea, cada parcial de pago, confirmación del medio, vínculo orderId/transactionId, Ticket X y acciones del operador. | Confirmado en código. `TransaccionesTPV` representa intención/venta; no prueba cobro. Falta inventariar cada WebMethod y diferenciar recibo operativo de factura fiscal. Runtime no probado. |
| Caja / cierres | `MovimientosCaja` como ledger de movimientos; `CajaActual` como proyección; Cierre Z canónico TPV v3 | `src/backend/cajas.web.js`, TPV v3 y `crons.js::verifyNightlyZClosing`; `HistoricoCierresZ` es colección heredada según documentación TPV. | Cada entrada/salida, apertura/cierre si existe, arqueo, Ticket X, cierre Z, secuencias, hashes, timestamps y evidencia original. | Confirmado en código/documentación. `CajaActual` no es fuente histórica. Falta cerrar inventario de todos los writers/callers y determinar documentos binarios generados. No ejecutar cierres en esta auditoría. |
| Facturas emitidas | Writer fiscal Wix propio y/o Wix Invoices cuando exista emisión real | `eventLog.js::registrarEventoEconomico` y ruta legacy `cajas.web.js::registerManualTransaction` crean registros fiscales; Wix Invoices está instalado pero la auditoría previa no encontró writer TPV de `@wix/invoices`. | Factura original emitida, número/serie, fecha del hecho, estado nativo, bytes/PDF/XML original cuando exista, hash, evento de emisión y rectificaciones separadas. | Parcial. No asumir que `MovimientosCaja` equivale a una factura o a un documento fiscal oficial. Wix Invoices writer y documento original deben verificarse en runtime. |
| Facturas recibidas / proveedores | Documento original recibido de proveedor y registro de recepción independiente | No se ha identificado un writer automático de factura recibida en el código inspeccionado; el repositorio fiscal contiene referencias a documentos/proveedores y contabilidad. | Archivo original byte a byte, remitente/proveedor según documento, fecha de recepción, ID de carga y cualquier justificante asociado. | Pendiente. Requiere identificar canal real de recepción, carga manual, email/SharePoint y su identidad; no generar datos a partir de pagos. |
| Devoluciones / reembolsos | Wix eCommerce refund/Order Transactions y PSP | `events.js` usa `resolveCompletedRefunds` desde `refundTransactions.js`; handlers de estado de pago/pedido; efectos de stock corresponden a Wix. | Solicitud de devolución, refundId, refund transaction ID, estado completado/fallido, importe nativo, moneda, líneas/cantidades devueltas y evidencia PSP disponible. | Confirmado parcialmente. No convertir cancelación de reserva en refund. No inferir rectificativa: conservar evento nativo de refund y, si se emite, factura rectificativa como hecho/documento independiente. |
| Inventario / stock | Wix Stores Catalog V3 Inventory | Catálogo/consulta nativa Wix; los documentos de arquitectura y `src/backend/tpv/README.md` asignan a Wix la autoridad de stock. | Cada cambio nativo observable de item/variante/cantidad/availability, referencia a orderId/lineItem cuando Wix la suministre y snapshot con instante de lectura claramente etiquetado como snapshot. | No se identifica writer de stock custom vigente como autoridad. `MovimientosInventario`/contratos legacy no deben reactivarse ni exportarse como sustituto del stock nativo. Falta definir disponibilidad de eventos nativos y captura periódica no destructiva. |
| Jornada laboral | `RegistrosHorariosStaff` y configuración `ConfigRegistroJornada` en Wix CMS | Referencias en `securityEngine.js` a firma HMAC de fichajes; UI staff de consulta; `ConfigRegistroJornada` consta en snapshot Wix del 08-12. | Fichaje original de entrada/salida, actor, timestamps originales, hash/firma, corrección como evento nuevo con vínculo al original y justificante. | Pendiente / bloqueado. Snapshot previo indica writers deshabilitados y cero fichajes en un corte anterior; no se ha refrescado el esquema de ConfigRegistroJornada ni ejecutado un writer. No inferir fichaje desde agenda/reserva. |
| Documentos y auditoría | Documento nativo de cada proceso y registro de auditoría de su sistema de origen | Adjuntos de Wix/CMS, `ControlOperativo`, `RegistroIntegracion` y documentos SharePoint. | Bytes originales, nombre, MIME, tamaño, origen, ID del documento, hash y evento de alta/cambio/entrega. | Falta inventario de todos los campos de adjuntos y políticas de minimización por dominio. `RegistroIntegracion` es ledger técnico de transporte, no ledger transaccional. |

## Hallazgo P0: el exportador C3 actual no cumple el contrato raw-source

La inspección de `main` detecta una incompatibilidad material:

1. `src/backend/exports/exportCore.js` obtiene `getQuarterlyTaxSummaryInternal` y `getLibroRegistroFacturasExpedidasInternal` desde `fiscalAggregator.web.js`; no lee cada fuente nativa por dominio como eventos atómicos.
2. `src/backend/exports/exportContract.js` declara `ACCOUNTING_QUARTERLY` y ejecuta `normalizeRecord` / `normalizeSummary`. Entre otras operaciones, recorta cadenas, cambia formato de fechas, pasa importes a unidades menores, ordena registros, agrega recuentos/totales/desgloses de pago y exige campos interpretativos como `taxTreatment`, `operationNature` y `movementType`.
3. En la base `main` revisada (`c93d65c`), `src/backend/exports/sharePointGraph.js` contenía una ruta `PRODUCTION_CANDIDATE` a `05_Paquetes_Gestoria_Trimestral`.
4. En esa misma base, `src/backend/jobs.config` declaraba `prepareC3QuarterlyPackage` y `deliverPendingC3Packages`.

**Conclusión:** el artefacto C3 trimestral es un producto agregado/normalizado heredado. No debe reutilizarse como exportador del repositorio de fuentes atómicas. La existencia de SHA-256/read-back en el adaptador no convierte un payload transformado en fuente raw. No se ha observado que estos jobs hayan ejecutado en Wix Runtime en esta revisión.

**Acción de seguridad aplicada en esta rama de corrección:** se elimina la ruta `PRODUCTION_CANDIDATE`, se exige `SYNTHETIC_TEST` y la bandera `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY=true`, y se retiran los dos crons C3. La corrección aún requiere CI, revisión y merge. Incluso después del merge, el exportador seguirá siendo un paquete agregado/normalizado heredado, no un canal raw; debe mantenerse fuera del repositorio de fuentes.

## Inventario SharePoint observado en esta revisión

Sitio resuelto: `/sites/MarianMadridCumplimiento`.

Bibliotecas:
- `MarianMadrid_RegistroFiscal` — existe.
- `Documentos` — existe; no es la biblioteca fiscal.

Elementos de raíz enumerados en `MarianMadrid_RegistroFiscal`:
- `01_Facturacion_Emitida`
- `02_Facturacion_Recibida_Proveedores`
- `03_Cierres_Z_Diarios`
- `04_Libros_Registro_AEAT`
- `06_Inventario_y_Stock`
- `08_Auditoria_y_Trazabilidad`

No aparecieron en esa enumeración raíz `05_Paquetes_Gestoria_Trimestral` ni `_QA_SINTETICO`. No se ha movido, renombrado, creado ni borrado contenido. Las carpetas 01–08 son una estructura histórica; sus nombres no demuestran que los documentos que contienen sean raw ni que estén correctamente separados.

## Puertas de cierre P0

- [ ] Inventario completo de todos los handlers, WebMethods, CMS writers, crons, automations y documentos por dominio, con callers y colecciones físicas.
- [ ] Esquema raw versionado por dominio con evento original y payload fiel; distinguir evento, snapshot y documento.
- [ ] Pruebas contractuales de round-trip que demuestren conservación de tipos, nulos/ausentes, precisión, estados e IDs.
- [ ] Prueba negativa: el canal raw no llama a fiscalAggregator, normalizadores de exportación, cálculos, clasificación PGC/IVA ni agregaciones.
- [ ] Entrega sintética Wix Runtime → SharePoint → read-back con SHA-256 del contenido original coincidente.
- [ ] Todos los eventos esperados aparecen como exportados, rechazados con causa o pendientes recuperables; cero omisiones silenciosas.

## Próxima secuencia

1. Completar inventario de callers por dominio y obtener contratos de payload/documento originales de Wix.
2. Implementar los sobres y JSON Schemas de [RAW-SOURCE-EVENT-CONTRACTS](RAW-SOURCE-EVENT-CONTRACTS.md).
3. Separar el exportador C3 legado del nuevo canal raw y mantenerlo bloqueado para producción.
4. Solo después, preparar el mapa físico fuente/derivados y las ACL de desarrollo/producción.


## Revalidación de código y estado operativo — 2026-12-13

Esta sección actualiza los hallazgos del inventario estático del 2026-12-11. No sustituye una inspección de Wix Runtime ni acredita que los eventos estén configurados en el sitio.

### Canal raw y exportador C3

- `src/backend/exports/rawSharePointRouting.js` es un resolvedor puro de rutas allowlisted; su comentario y API no realizan I/O. PR #1194 integró diez dominios, incluido `invoices`, y la aceptación de segundos fraccionarios ISO hasta nueve dígitos. La ruta `invoices` es solo una ruta lógica: no demuestra que exista un productor de facturas ni un evento nativo configurado.
- No se ha localizado un raw writer ni un raw outbox independiente. `src/backend/exports/integrationOutbox.js` implementa `appendC3PreparedEvent` y `appendC3VerifiedEvent` para el paquete C3, con `EVENT_TYPE = C3_PACKAGE_PREPARED`; no debe reutilizarse como outbox raw.
- `src/backend/exports/exportCore.js` obtiene datos de `fiscalAggregator.web.js` mediante `getQuarterlyTaxSummaryInternal` y `getLibroRegistroFacturasExpedidasInternal`, y construye `ACCOUNTING_QUARTERLY`. `exportContract.js` normaliza registros, convierte importes a unidades menores, tasas a basis points y genera recuentos/totales/desgloses. Se confirma que el exportador C3 no cumple el contrato de fuente atómica y permanece excluido del canal raw.
- `src/backend/exports/sharePointGraph.js` sigue siendo el transporte del paquete C3: exige `dataClassification=SYNTHETIC_TEST`, la bandera `GRAPH_QA_DELIVERY_ENABLED=true` y limita la ruta a `_QA_SINTETICO`. No es un writer raw por dominio.
- `EXTERNAL_INTEGRATION_READ_ONLY=true` permanece en `internalConfig.js`; bloquea la preparación y entrega C3 en los límites de dominio. No se ha activado la bandera sintética ni se ha ejecutado ninguna entrega.

### Fuentes con bloqueo o cobertura parcial

- **Facturas emitidas:** la ruta raw `invoices` está en el resolvedor, pero no se ha acreditado un productor Wix Invoices. Los writers `registrarEventoEconomico` y `registerManualTransaction` generan registros fiscales propios; no equivalen automáticamente al documento/factura original. La emisión y los bytes originales requieren verificación específica.
- **Facturas recibidas:** sigue sin identificarse el canal real de recepción/carga del documento original. No derivar facturas recibidas desde pagos o proveedores.
- **Jornada laboral:** `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `ADJUSTMENTS_ENABLED=false` en `internalConfig.js`. `horario.web.js::registrarFichaje` falla cerrado con `CLOCKING_WRITES_DISABLED` mientras la bandera esté cerrada. No se debe inferir fichaje desde agenda ni activar writers durante esta auditoría.
- **Devoluciones:** `refundTransactions.js::resolveCompletedRefunds` reconcilia estados terminales e importes; es lógica de interpretación/conciliación para el writer fiscal, no sustituto del payload original del evento refund. Capturar el evento fuente y sus transacciones originales por separado.
- **Reservas, pedidos, pagos, TPV y caja:** continúan identificados en el inventario original, pero falta completar el mapa de todos los callers, transiciones nativas, payloads exactos, documentos y revisiones. El inventario de código no demuestra webhooks activos ni ejecución runtime.

### SharePoint y Power Automate

- La revalidación SharePoint 2026-12-13 está en `docs/audits/2026-12-13-SHAREPOINT-POWER-AUTOMATE-READONLY-AUDIT.md`. La biblioteca fiscal no presenta todavía una zona raw, una zona de derivados ni una zona QA separada; no se ha creado ni movido contenido.
- El propietario confirma que Power Automate Management, Power Platform para administradores V2 y SharePoint están conectados/autenticados en la interfaz Microsoft. Esta confirmación no acredita flujos, solution connection references ni permisos de ejecución.
- No hay acciones administrativas Power Automate invocables en esta conversación; `List Flows as Admin (V2)` y `Get Flow as Admin` no se han ejecutado. El inventario de flujos queda pendiente, sin inferir que el entorno esté vacío.
- Wix site context consultado: sitio `Marian Madrid Peluquería y Estética` en estado `Draft`, Velo habilitado. No se ha demostrado sincronización del código raw con Runtime ni activación de productores.

### Gates P0 que permanecen abiertos

1. Leer en Wix Runtime los eventos nativos y sus payloads por dominio, sin disparar operaciones reales.
2. Identificar productores/callers y documentos originales, incluyendo Wix Invoices y recepción de facturas proveedor.
3. Definir JSON Schemas por dominio y pruebas round-trip que conserven tipos, ausencia/null, precisión, estados e IDs.
4. Implementar raw outbox y raw writer independientes del C3, con idempotencia, create-only, read-back y SHA-256 de bytes originales.
5. Ejecutar el inventario administrativo de Power Automate cuando las acciones estén invocables y comparar flujos/conexiones con el diseño PA-01..PA-05.
6. No crear carpetas/listas en la biblioteca fiscal real hasta aprobar el entorno QA aislado y la matriz ACL.

**Resultado:** el inventario P0 está ampliado con verificaciones estáticas actuales; la cobertura de procesos, productores runtime y entrega raw siguen incompletas. Producción permanece **NO-GO**.


## Auditoría ampliada de productores Wix y conservación del evento fuente — 2026-12-13

Revisión estática de `main` sobre `events.js`, writers TPV/caja, jornada laboral, exportadores y documentación de Runtime. Los hallazgos describen el código versionado; no prueban que ese mismo SHA esté sincronizado/desplegado en Wix Runtime.

### Matriz de procesos y fuentes reales identificadas

| Proceso | Fuente/productor identificado en código | Persistencia actual | ¿Conserva el evento/payload original raw? | Estado y brecha |
|---|---|---|---|---|
| Reservas | Wix Bookings V2: `BOOKING_CREATED`, `BOOKING_CONFIRMED`, `BOOKING_RESCHEDULED`, `BOOKING_CANCELED`; exports Velo en `events.js`. | Proyección `CitasF2`; control de idempotencia `WEBHOOK_CLAIM/WEBHOOK_EVENT`. | **No acreditado.** Se extraen `eventId`, `bookingId` y `booking`; se proyecta el objeto a CitasF2. El marcador conserva identidad/tipo y metadatos técnicos, no el envelope íntegro. | La gestión de reservas permanece en backend Wix. Capturar además el envelope original de cada transición sin sustituir ni interferir con el algoritmo de reservas. |
| Pedidos eCommerce | Wix eCommerce: `ORDER_CREATED`, `ORDER_PAYMENT_STATUS_UPDATED`, `ORDER_UPDATED`, `ORDER_CANCELED`. | `ORDER_CREATED` solo deja marcador; el pago confirmado WEB genera movimiento fiscal `ORDER-{orderId}`; cancelación actualiza proyección de reservas vinculadas; refund genera rectificación. | **No.** `ORDER_CREATED` persiste conteo de líneas y autoridad de inventario, no pedido completo. El pago/actualización extraen campos para lógica fiscal. | Falta una copia inmutable del pedido/evento original en canal raw, incluidas revisiones y cambios de estado. Canales no WEB se desvían a revisión manual. |
| Pagos | Estado del pedido Wix y Wix Order Transactions; `orders.getOrder` y `orderTransactions.listTransactionsForSingleOrder`. | Movimiento fiscal agregado por pedido WEB y lecturas de transacciones para conciliar devoluciones; TPV añade pagos offline a pedido existente. | **Parcial/no.** Se usa el estado y se consulta el proveedor; no se archiva el conjunto original de transacciones/pagos como eventos raw independientes. | Separar pedido, intento/pago, transacción del proveedor y confirmación externa. No tratar `Add Payments` como cobro/autorizar tarjeta: registra pago offline ya recibido. |
| TPV / ventas | WebMethods `registrarVenta`, `registrarCobroVentaPendiente`, cancelación y reconciliación; `tpvNativeCommerce.js` crea pedidos POS y añade pagos offline. | `TransaccionesTPV`, pedido Wix, pagos de pedido, auditoría y `MovimientosCaja`. | **No.** Son writers de dominio y proyecciones; no un outbox raw de las solicitudes/respuestas/eventos originales. | Capturar la solicitud original autorizada, cada parcial/intento, resultado nativo/read-back y transición, sin cambiar el flujo comercial ni duplicar cobros. |
| Caja / movimientos | `registerManualTransaction` en `cajas.web.js`; `registrarEventoEconomico` en `eventLog.js`; writers TPV físicos. | `MovimientosCaja` (ledger) y `CajaActual` (proyección). | **No.** El motor normaliza claves, enums, catálogo e importes antes de guardar. | Conservar el DTO/evento de entrada original aparte; el ledger fiscal actual no es la biblioteca raw ni debe convertirse en tal. |
| Cierres Z | `generarCierreZ` en `tpvCierres.web.js`; writer canónico TPV. | Registro de cierre y proyección/sesión TPV; `HistoricoCierresZ` contiene legado documentado. | **No.** El cierre es un agregado derivado de movimientos, recuentos y sesión. | Almacenar el evento de cierre y los datos de recuento originales como fuente de operación; mantener el documento/cálculo de cierre como derivado separado. No migrar históricos. |
| Devoluciones | Eventos `ORDER_PAYMENT_STATUS_UPDATED` y `ORDER_UPDATED` cuando el pedido está `PARTIALLY_REFUNDED/FULLY_REFUNDED`; lectura autoritativa Order Transactions. | `refundTransactions.js` valida terminalidad y conciliación; `processCompletedEcommerceRefund` genera movimiento `REFUND-{orderId}-{refundId}`. | **No.** Se extrae refundId/importe de resumen y transacciones exitosas; no se conserva el objeto refund + transacciones íntegro. | Raw por refund y por transacción, con estado original, importes, timestamps y vínculo al pedido; mantener rectificación fiscal como derivado. |
| Inventario / stock | Wix Stores/Catalog nativo. `ORDER_CREATED` declara `inventoryAuthority=WIX_CATALOG_OWNER` y `NO_CUSTOM_STOCK_WRITE`; configuración Wix usa trigger `ON_ORDER_PLACED`. | Stock/variantes permanecen en Wix Catalog/Inventory; no hay writer de stock custom en el handler inspeccionado. | **No acreditado.** No se identificó un productor/event handler de cambios de stock en el código inspeccionado. | Identificar API/eventos de inventory item y registrar snapshots/movimientos nativos con ID/revisión; no duplicar ni mutar stock nativo. Coste y valoración requieren fuente adicional. |
| Facturas emitidas | Motor fiscal `registrarEventoEconomico`, writer TPV fiscal (actualmente gateado) y app Wix Invoices instalada según auditoría anterior. | `MovimientosCaja`/ledger fiscal y, si se habilita en futuro, paquete C3 agregado. | **No acreditado.** No se localizó un productor que capture el documento original de Wix Invoices ni bytes PDF/XML emitidos. | Identificar evento/ID de Wix Invoices y descargar/custodiar bytes originales; separar factura emitida de asiento/registro fiscal y del paquete trimestral. |
| Facturas recibidas | No se identificó productor Wix, colección ni writer de documentos de proveedor. | Ninguna fuente original acreditada en Wix. | **No.** | Requiere canal documental externo/carga controlada: fichero original, metadatos del proveedor y registro de recepción; no inferirlo desde pagos/proveedores. |
| Jornada laboral | WebMethod `registrarFichaje` y `registrarAjusteHorario` en `horario.web.js`. | `RegistrosHorariosStaff`, con hash SHA-256 y firma HMAC cuando los writers estén habilitados. | **No.** El método construye el registro sellado desde opciones autenticadas; no conserva el request envelope íntegro. | `WRITES_ENABLED=false` y `ADJUSTMENTS_ENABLED=false`; se mantiene bloqueado. Capturar request/evento raw cuando se autorice QA aislado, sin activar ahora. |

### Hallazgos transversales sobre pérdida/transformación

1. `events.js` valida y normaliza envelopes de Bookings/eCommerce y aplica lógica de dominio. `markEventAsProcessed` almacena un marcador con eventId, eventType, processedAt, traceId y metadata limitada; no persiste `eventPayload` completo.
2. La reserva de exclusividad `WEBHOOK_CLAIM` evita concurrencia/replay, pero no es un outbox raw ni una copia probatoria del evento.
3. `CitasF2`, `MovimientosCaja`, `TransaccionesTPV`, `CajaActual` y `HistoricoCierresZ` son proyecciones/ledgers de negocio con reglas propias; no sustituyen el evento fuente íntegro.
4. `registrarEventoEconomico` aplica `normalizeMovementKeys`, normaliza enums y resuelve catálogo/importes antes de insertar. Este comportamiento puede seguir siendo necesario para su finalidad fiscal, pero queda explícitamente fuera del canal raw.
5. El exportador C3 transforma el origen en `ACCOUNTING_QUARTERLY`: normaliza campos, convierte importes a minor units, tipos a basis points y produce agregados. No reutilizar como raw.
6. No se ha encontrado un outbox raw independiente por dominio ni un escritor raw Wix→SharePoint. `rawSharePointRouting.js` solo resuelve rutas allowlisted.

### Acciones P0 resultantes

- P0.1 Crear capturador append-only antes de las transformaciones de los handlers: guardar envelope íntegro, tipo, eventId, fuente, ID de entidad, revisión/versionado, timestamps y hash de bytes serializados. Si el proveedor no entrega revisión/timestamp, registrar ausencia explícita, no inferir.
- P0.2 Separar outbox raw de `WEBHOOK_EVENT`, `WEBHOOK_CLAIM` y C3; clave idempotente por sistema+tipo+eventId+revisión, create-only y replay seguro.
- P0.3 Para WebMethods (TPV, caja y fichajes), capturar el DTO original en la frontera de entrada antes de normalizar; nunca registrar credenciales, tokens ni secretos. Aplicar minimización de logs y custodia cifrada.
- P0.4 Añadir productores específicos para Inventory/Catalog y Wix Invoices después de inspeccionar sus contratos API y permisos; no simular eventos ausentes.
- P0.5 Definir canal de facturas recibidas/proveedores con carga del archivo original.
- P0.6 Implementar lectura de SharePoint y SHA-256 real solo en QA aislado, tras aprobar ACL y ubicación; no escribir en biblioteca fiscal real.
- P0.7 Pruebas sintéticas round-trip por dominio: igualdad byte a byte del envelope/archivo original, null/ausencia/tipos/precisión/orden y duplicados/concurrencia/replay.

**Conclusión actualizada:** el repositorio ya tiene productores operativos de dominio para Bookings/eCommerce/TPV/caja, pero no una captura raw atómica independiente. No hay evidencia suficiente de productores para Wix Invoices, facturas recibidas o cambios de inventario como eventos independientes. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`; no habilitar writers laborales/fiscales ni producción.
