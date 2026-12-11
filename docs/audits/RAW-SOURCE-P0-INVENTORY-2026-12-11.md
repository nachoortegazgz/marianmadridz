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
