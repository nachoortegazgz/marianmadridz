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
2. Implementar los sobres y JSON Schemas de [RAW-SOURCE-EVENT-CONTRACTS](../architecture/RAW-SOURCE-EVENT-CONTRACTS.md).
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


## Inventario puntual de productores y handlers — 2026-12-13

Esta actualización procede de inspección estática de los archivos actuales de `main`. Es un inventario de símbolos/código, no prueba de registro de webhooks en el Dashboard ni de despliegue del mismo SHA en Wix Runtime.

### Webhooks backend exportados

En `src/backend/events.js` (SHA `2a532599e05fc88494c57d88a0ab88804bc38efe`) se localizaron exactamente estos ocho exports de eventos Wix:

| Dominio | Handler exportado | Alcance observado |
|---|---|---|
| Reservas | `wixBookings_onBookingCreated` | Alta nativa; sincroniza proyección CitasF2 |
| Reservas | `wixBookingsV2_onBookingConfirmed` | Confirmación nativa; sincroniza proyección CitasF2 |
| Reservas | `wixBookings_onBookingRescheduled` | Reprogramación nativa |
| Reservas | `wixBookingsV2_onBookingCanceled` | Cancelación nativa |
| Pedidos | `wixEcom_onOrderCreated` | Alta de pedido; marcador/idempotencia y lógica operativa |
| Pagos | `wixEcom_onOrderPaymentStatusUpdated` | Cambio de estado de pago; resuelve pedido/transacciones y efectos existentes |
| Pedidos / devoluciones | `wixEcom_onOrderUpdated` | Revisa estados refund parciales/completos y consulta transacciones refund |
| Pedidos | `wixEcom_onOrderCanceled` | Cancelación de pedido |

Estos handlers ejecutan lógica de negocio/proyección, conciliación y marcadores de procesamiento. No constituyen un capturador raw: no se ha localizado en ellos una entrega append-only de cada payload fuente a SharePoint ni un raw outbox por evento. La presencia del export no acredita que el webhook esté registrado o activo en Wix.

### TPV y caja: writers operativos, no canal raw

- `src/backend/tpv/tpvVentas.web.js` (SHA `b336e97ceca11de6ad95fabfb9a79701a76bfff3`) exporta cinco WebMethods: `validarVentaBorrador`, `registrarVenta`, `registrarCobroVentaPendiente`, `cancelarVentaPendienteTPV` y `obtenerEstadoVentaTPV`. `tpvNativeCommerce.js` crea/lee pedidos nativos y gestiona pagos/reembolsos TPV. Son operaciones comerciales y no un registro raw universal de cada transición.
- `src/backend/cajas.web.js` (SHA `45f22ad7f28e9f324dc89728edbc1b547842543f`) contiene `registerManualTransaction` y `registerBookingPayment`. El README TPV mantiene documentada la coexistencia de pagos de reservas por writer legacy y TPV v3 sobre `MovimientosCaja`; no se deben consolidar ni sustituir sus contratos durante esta captura.
- `src/backend/data.js` conserva hooks de validación y protección de ledgers. `MovimientosCaja`, `TransaccionesTPV`, `ControlOperativo` y otros CMS propios son registros/proyecciones de la aplicación; no reemplazan el payload nativo de Wix Orders/Transactions ni los documentos originales.

### Jornada laboral

- `src/backend/horario.web.js` (SHA `536975cc46bd05634b8f93d48e785aa8ada0451c`) contiene `registrarFichaje` y la ruta de ajustes.
- `src/backend/internalConfig.js` (SHA `22c9e298e7bbc363dbff8a2f8afc627adb4a8535`) fija `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `ADJUSTMENTS_ENABLED=false`; el writer falla cerrado.
- `RegistrosHorariosStaff_beforeInsert` normaliza campos DateTime de CMS y valida el registro; update/remove están bloqueados por el hook append-only. La integración raw debe capturar el registro fuente almacenado sin reconstruirlo ni modificarlo.
- No se ejecutó ni habilitó ningún fichaje.

### Brechas que el código estático no resuelve

- No se encontró export de webhook Wix Invoices en `events.js`; falta demostrar el productor y recuperar el documento emitido original. La ruta lógica `invoices` no prueba esa capacidad.
- No se identificó un evento webhook dedicado de inventario en `events.js`; Wix Stores Catalog V3 permanece como fuente nativa. Antes de diseñar captura de cambios debe verificarse qué eventos/API de inventario están realmente disponibles; un snapshot deberá etiquetarse como snapshot, no como evento.
- Devoluciones se procesan desde estados de pedido/pago y consultas de transacciones; falta mapear la disponibilidad de eventos refund nativos por PSP y preservar payloads/transacciones fuente individuales.
- Facturas de proveedor/documentos adjuntos: no está acreditado el canal de recepción ni la recuperación de bytes originales.
- La lista de ocho exports no demuestra configuración de webhooks, ejecución ni sincronización de código en Runtime.

### Decisión de implementación

No escribir todavía JSON Schemas definitivos para payloads de Wix que no se han obtenido ni inventar eventos para completar huecos. Siguiente paso P0: obtener, en modo lectura, la configuración de webhooks/automations y los contratos reales de cada fuente, junto con ejemplos sintéticos representativos de cada variante. Después fijar fixtures y esquemas versionados. Mantener raw writer/outbox separados del C3 y conservar el bloqueo `EXTERNAL_INTEGRATION_READ_ONLY=true`.

### Reconciliación con auditorías GET-only y revisión de código — 2026-12-13

- La auditoría estática de productores se revalidó contra `main` `8e977591761926d9bbb4a2bbf8aee6b784c1944e`; ver [Wix producers and raw source-event audit](2026-12-13-WIX-PRODUCER-SOURCE-EVENT-AUDIT.md).
- **Inventario/stock:** la ausencia de handler de inventario en `events.js` no significa ausencia de eventos nativos. Catalog V3 documenta webhooks REST de Inventory Item Created/Updated/Updated With Reason/Stock Status Updated/Deleted. Suscripciones, app propietaria, endpoint, JWT, entrega y reintentos siguen sin verificación. No registrar ni activar.
- **Pagos y refunds:** conservar la distinción entre Orders, Order Transactions, Cashier Payment Event y Refund Created/Updated. Ninguno debe sustituirse por otro ni convertirse en una proyección contable como si fuera el original.
- **Facturas:** el sitio tiene Wix Invoices V1; los eventos/PDF de Invoices V4 son candidatos documentales, no compatibilidad confirmada. No invocar V4 sin comprobar migración.
- **Raw:** los handlers Velo actuales no persisten el objeto de evento completo en un almacén raw independiente. Los claims y `WEBHOOK_EVENT` no sustituyen esa captura. No conectar aún writers ni outbox a Runtime.
- **SharePoint:** la segunda revalidación GET-only confirma la ruta canónica `/sites/MarianMadridCumplimiento`, biblioteca fiscal y estructura observada; no observa zonas raw/derivados/QA ni lista técnica. ACL efectiva y flujos Power Automate siguen sin verificación administrativa. Ver [segunda revalidación M365](2026-12-13-M365-LIVE-READONLY-SECOND-PASS.md).
- Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`; no mover ni modificar históricos; producción **NO-GO**.


## Inventario real de Wix Automations y catálogo de triggers — 2026-12-13

**Método:** consultas REST oficiales de Wix Automations V2 y Trigger Catalog, todas GET/POST de lectura. Sitio bloqueado: `188bed94-177c-4bc9-a9f0-35080d874f3e` (Marian Madrid Peluquería y Estética). Paginación completa verificada; no se modificó ninguna automatización.

### Estado de automatizaciones

- Query Automations devolvió **161 automatizaciones** en dos páginas; `hasNext=false`.
- Estado: **10 ACTIVE / 151 INACTIVE**.
- Origen: **120 PREINSTALLED, 34 APPLICATION, 6 USER, 1 RECIPE**. Ninguna estaba archivada en el resultado.
- Las 10 activas son PREINSTALLED. No aparece una automatización propia de integración a SharePoint entre las activas.
- Las seis automatizaciones `origin=USER` están INACTIVE:
  - `Registro CRM - Nuevos Contactos` — `contacts-new_contact_was_created`
  - `ALERTA FACTURAS VENCIDAS - Cobro Interno` — `wix_invoices-invoice_overdue`
  - `REACTIVACION - Cliente Inactivo 60 dias` — `wix_bookings-session_ended`
  - `Registro Contable - Pagos Recibidos` — `wix_bookings-booking_paid`
  - `BIENVENIDA VIP - Nuevo Cliente` — `contacts-new_contact_was_created`
  - `RECORDATORIO CHAT 2H - Cita Proxima` — `wix_bookings-session_starts`
- Las 24 automatizaciones `origin=APPLICATION` con trigger programado (`wix_automations-scheduled_trigger`) están INACTIVE. Incluyen nombres de análisis de reservas, CMS, SSOT, predespliegue, control laboral, TPV física e informe laboral. Su nombre no prueba que ejecuten el trabajo descrito; están inactivas y no se ha inspeccionado su grafo/acción.
- No se ejecutó Test Automation: esa operación ejecuta acciones reales incluso en automatizaciones inactivas.

### Catálogo de triggers instalado

- Resolve Triggers recorrió 4 páginas: **91 resultados únicos de 91** (coincidencia exacta con el total informado).
- Triggers relevantes disponibles en las aplicaciones instaladas:
  - **Bookings:** 18; incluye sesión reservada, reserva cancelada, solicitud aprobada/rechazada, actualización de sesión y otros eventos.
  - **eCommerce:** 14; incluye pedido creado/actualizado/cancelado, estado de pago, pago añadido, refund completado, transacciones actualizadas y checkout abandonado.
  - **Invoices V1:** 5; factura emitida/enviada/pagada/vencida y pago recibido.
  - **Wix Payments:** 2 triggers de estado de cuenta del proveedor (PagarMe); no son el catálogo de transacciones de todos los PSP.
  - **Stores Catalog V3:** 4; incluye producto creado, pero no se identificó un trigger genérico de cada cambio de existencias/movimiento de inventario.
- Se leyeron payload schemas de triggers representativos. El trigger de Wix eCommerce `wix_e_commerce-order_placed` presenta un objeto pedido con IDs, estado, pagos, reembolsos, facturas, líneas y resúmenes. Los triggers de Bookings presentan campos de reserva y datos operativos; deben contrastarse con el objeto nativo de Booking antes de usarlos como contrato fuente.
- **Limitación crítica de Invoices V1:** `invoice_issued`, `invoice_sent`, `invoice_paid` y `invoice_payment_received` exponen campos de automatización (invoice_id/number, fechas, total, contacto y resúmenes `item_1…item_10`, links de preview, etc.). No equivalen a los bytes del documento original ni prueban acceso a PDF/XML completo, todas las líneas o adjuntos. El payload de automatización no debe tratarse como copia íntegra de factura.
- La disponibilidad de triggers demuestra capacidad de automatización dentro de Wix, no registro de webhooks externos, suscripción activa, entrega garantizada ni captura append-only en SharePoint. Las automatizaciones no sustituyen un raw event receiver ni un raw outbox.

### Consecuencias para arquitectura y ejecución

1. **No usar Wix Automations como transporte primario de datos atómicos a SharePoint.** Su función potencial es notificación/orquestación; conservar el canal de captura raw independiente y con control de idempotencia/read-back.
2. **No activar las seis automatizaciones de usuario ni las 24 programadas.** No están validadas contra el diseño actual y algunas podrían duplicar lógica, alterar caja o emitir comunicaciones.
3. **Facturas:** leer documentos por la API nativa de Invoices V1 y conservar los bytes/identificadores originales en un canal de documentos separado; no generar un archivo fiscal a partir de `item_1…item_10` ni de `preview_link`.
4. **Devoluciones:** el catálogo sí dispone de `order_transactions-refund_completed`; obtener su schema completo y contrastarlo con las transacciones/refunds nativos y sus variantes PSP antes de contrato definitivo.
5. **Inventario:** no confundir `Product Created` con movimientos de stock. Consultar API nativa de inventario y decidir si la fuente disponible es evento, registro de ajuste o snapshot; etiquetar el tipo de evidencia.
6. **Power Automate:** no se ha verificado todavía el estado de flows/connections del tenant. No inferir su existencia/activación a partir de automatizaciones Wix.
7. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`; no crear automations, triggers, webhooks, carpetas ni writers.

### Evidencia oficial

- Wix Query Automations: https://dev.wix.com/docs/api-reference/business-management/automations/automations/automations-v2/query-automations
- Wix Resolve Triggers: https://dev.wix.com/docs/api-reference/business-management/automations/triggers/trigger-catalog/resolve-triggers
- Wix Get Trigger By App Id And Key: https://dev.wix.com/docs/api-reference/business-management/automations/triggers/trigger-catalog/get-trigger-by-app-id-and-key


## Corrección/ampliación: Wix REST webhooks fuera del catálogo de Automations — 2026-12-13

La conclusión anterior “no se encontró un trigger genérico de movimientos de inventario” se refería al **Trigger Catalog de Wix Automations** (91 entradas), no a todos los eventos REST de Wix. La documentación oficial confirma webhooks nativos REST de Catalog V3 que no aparecen como triggers de Automations.

### Inventario V3: eventos REST disponibles

La documentación de Wix identifica:
- `inventory-item-created`
- `inventory-item-updated`
- `inventory-item-updated-with-reason`
- `inventory-item-stock-status-updated`
- `inventory-item-deleted`

El ejemplo oficial de `inventory-item-updated-with-reason` contiene un sobre con `id`, `entityFqdn`, `slug`, `entityId`, `actionEvent.bodyAsJson.currentEntity`, `reason`, `appId`, `modifiedFields` y `eventTime`. El estado actual del inventario es por variante y ubicación (`variantId` + `locationId`). Esto abre una fuente de eventos para registrar cambios de inventario, pero el payload ejemplificado no debe presumirse como libro contable completo de movimientos ni como delta before/after: se conservará íntegro y se contrastará con las APIs nativas/ajustes operativos.
- Documentación: https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/inventory-items-v3/inventory-item-updated-with-reason
- Introducción: https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/inventory-items-v3/introduction
- Modelo: https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/about-inventory-management

### Pagos y devoluciones: webhook transversal recomendado

La guía oficial de Wix “Working with Payments, Transactions, and Orders” distingue Orders de Payments/Transactions y recomienda Wix Cashier **Payment Event** para recibir eventos de transacciones de todos los PSP. Para refunds, la documentación dirige a **Refund Created** y **Refund Updated**. Los webhooks de Orders no sustituyen los de transacciones y viceversa.
- Payment Event: https://dev.wix.com/docs/api-reference/business-management/payments/cashier/cashier-pay/payment-event/introduction
- Guía de elección: https://dev.wix.com/docs/api-reference/business-management/payments/working-with-payments-transactions-and-orders
- Refund Created / Updated: https://dev.wix.com/docs/api-reference/business-management/payments/refunds/refund-created y https://dev.wix.com/docs/api-reference/business-management/payments/refunds/refund-updated

### Facturas: REST webhook v4 y API de documento

La búsqueda oficial también localiza el webhook REST `invoice-created` de `wix.invoices.invoices.v4.invoice` y el API Invoices v4 `Generate PDF Document` + `Get Invoice.documentInfo.downloadUrl`. Sin embargo, la app instalada en el sitio se identifica como Wix Invoices V1, y la documentación advierte que Invoices API v4 puede responder 428 si el sitio aún no está migrado. Por tanto, V4 es una ruta candidata que requiere comprobar compatibilidad/migración real; no se ha llamado ni se afirma que esté disponible. No generar ni recuperar documentos hasta confirmar versión y permisos.
- Invoice Created: https://dev.wix.com/docs/api-reference/business-management/get-paid/invoices/invoices/invoice-created
- Invoices API introduction/migration notice: https://dev.wix.com/docs/api-reference/business-management/get-paid/invoices/invoices/introduction
- Generate PDF: https://dev.wix.com/docs/api-reference/business-management/get-paid/invoices/invoices/generate-pdf-document
- Get Invoice: https://dev.wix.com/docs/api-reference/business-management/get-paid/invoices/invoices/get-invoice

### Suscripción y estado real: aún no verificados

La existencia de una referencia webhook no demuestra que la aplicación de integración tenga la suscripción registrada ni que un endpoint receptor esté publicado y autenticado. La documentación de Wix describe la configuración de webhooks como parte de los componentes de una app; no se ha identificado/validado aquí la app propietaria, suscripciones, endpoint URL, entrega, reintentos o validación JWT. Tampoco se ha probado un callback.

**Corrección de arquitectura:** los eventos REST de Inventory V3 y Payment/Refund pueden ser fuentes primarias candidatas de eventos; Wix Automations queda separado como orquestación de negocio. La siguiente tarea P0 es identificar la app propietaria de las suscripciones y hacer inventario GET-only de las suscripciones y endpoints; después implementar/revisar un receptor raw que almacene el sobre JWT/evento original sin transformación, y contrastar con lectura de la entidad nativa. No registrar ni activar webhooks hasta validar app, permisos, endpoint, firma, idempotencia, seguridad y destino raw.


### Payloads REST contrastados con ejemplos completos — ampliación

- **Inventory Item Created (Catalog V3):** `entityAsJson` + `eventTime`, `triggeredByAnonymizeRequest`, `entityEventSequence`; el objeto contiene ID, revision, created/updated, variant/location/product, tracking/quantity/status y preorder.
- **Inventory Item Updated (Catalog V3):** `updatedEvent.currentEntityAsJson` + `modifiedFields`, eventTime y secuencia. El ejemplo de `modifiedFields` no permite asumir que siempre contenga un before-image íntegro.
- **Inventory Item Updated With Reason:** `actionEvent.bodyAsJson.currentEntity`, `reason`, `appId`, `modifiedFields` y eventTime. Conservar el sobre completo; el motivo es evidencia de origen, no una clasificación añadida por la integración.
- **Refund Created:** objeto con refund ID, revision, fechas, chargeId, currencyCode, amount, full y status.
- **Refund Updated:** `updatedEvent.currentEntity` más `modifiedFields`, que en el ejemplo incluye status anterior y providerRefundId; evento con eventTime. No se debe deduplicar solo por chargeId: preservar refund ID, revision y envelope/event identity.
- **Payments:** la guía oficial recomienda Payment Event de Wix Cashier para eventos de transacción de todos los PSP. Refund Created/Updated son webhooks independientes. El inventario de Wix Automations (161) no sustituye este canal de webhook REST.
- **Inventario:** API Inventory Items V3 representa un estado por variante+ubicación y ofrece Query/Get; los webhooks de cambio aportan eventos. La API de lectura de estado no sustituye los eventos ni acredita un historial completo anterior a la suscripción.

Referencias:
- https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/inventory-items-v3/inventory-item-created
- https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/inventory-items-v3/inventory-item-updated
- https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/inventory-items-v3/inventory-item-updated-with-reason
- https://dev.wix.com/docs/api-reference/business-management/payments/refunds/refund-created
- https://dev.wix.com/docs/api-reference/business-management/payments/refunds/refund-updated


### Identificación de la app propietaria de las automatizaciones programadas

La appId `139ef4fa-c108-8f9a-c7be-d5f492a2c939`, asociada como `triggerAppId` a las 24 automatizaciones APPLICATION con trigger programado, se consultó con **Get App** (GET, sin secretos). Wix devolvió:
- `name = Wix Automations`
- `status = ACTIVE`
- `namespace = @triggers-group/automations`
- `codeIdentifier = TriggersGroupAutomations`
- `hasSecretsReturned = false`

Por tanto, esas 24 automatizaciones son de la app de plataforma Wix Automations, no evidencia de una app de integración Marian Madrid ni de un receptor propio de webhooks. No se debe usar esta appId como propietario de suscripciones de la integración.


## Revisión del límite de captura en los handlers Velo actuales — 2026-12-13

Archivos verificados en `main`:
- `src/backend/events.js`, SHA `2a532599e05fc88494c57d88a0ab88804bc38efe`.
- `src/backend/webhookEventClaims.js`, SHA `9ad986825a47ec319bc8a13362c91330fa8d2a2e`.

Hallazgos:
1. `_readWixBackendEvent(event, expectedEventType)` valida que el input sea un objeto y devuelve **el mismo objeto** sin normalizarlo ni clonarlo. El comentario del módulo indica que Wix verifica/decodifica la entrega gestionada antes de llamar al handler; Velo no expone aquí el JWT REST original.
2. Todos los ocho exports pasan primero por `_runClaimedWixEvent`. Este obtiene `eventPayload.metadata.id` y llama a `runWithWebhookEventClaim` **antes de ejecutar el handler de dominio**.
3. `runWithWebhookEventClaim` adquiere un claim durable; si ya está COMPLETED responde duplicate; si está BUSY falla; si el handler falla libera el claim y propaga error; solo marca el claim COMPLETED cuando el handler termina correctamente.
4. Los handlers actuales procesan reservas, pedidos, pagos y refunds en proyecciones/ledgers. No se encontró una escritura append-only del objeto `eventPayload` completo a un almacén raw ni a SharePoint. Los marcadores `WEBHOOK_EVENT`/claims son metadatos de idempotencia, no copias del evento fuente.

Consecuencia: hoy existe una buena base de claim/retry por `metadata.id`, pero el evento original no se archiva íntegro. La futura captura debe ejecutarse como primera operación dentro del bloque con claim y antes de cualquier normalización/efecto de negocio, con escritura raw idempotente por identidad del evento. Si raw write tiene éxito y falla después el handler, el replay debe detectar el mismo evento y no crear una segunda copia. Si raw write falla, el handler debe fallar para liberar/reintentar el claim. Mantener el raw receiver/outbox independiente de los marcadores y proyecciones existentes. Esto es diseño propuesto; no se modificó código.


## Corrección de biblioteca objetivo — 2026-12-13

La auditoría inicial de este inventario inspeccionó `MarianMadrid_RegistroFiscal`; ese drive no es el destino correcto del canal raw. El propietario confirmó `Documentos` / `Documentos compartidos`, drive `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S`. En esa biblioteca se provisionaron ocho rutas raw por dominio con `2026/11` y la ruta de inventario `06_Inventario_y_Stock/Movimientos_Fuente/2026/11`. Se eliminó una carpeta anidada vacía `Documentos/MarianMadrid_RegistroFiscal` y sus dos descendientes vacíos. Se preservó `Documentos/2026/2026-11`. No se creó la ruta laboral ni la zona de derivados por falta de ACL diferenciada. Ver [auditoría de corrección](2026-12-13-SHAREPOINT-DOCUMENTOS-LIBRARY-CORRECTION.md).
