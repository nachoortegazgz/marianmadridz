> **RETIRADO / SUPERSEDIDO — 2026-12-22:** no ejecutar instrucciones de este documento que reactiven RawSourceOutbox, dispatch/captura RAW, recovery, parity o flujos PA-RAW. El propietario ordenó eliminar ese circuito. rawSharePointRouting.js se conserva intacto como resolver puro de rutas (no writer). La fuente son las colecciones Wix originales y el exportador directo Wix/Graph está pendiente; SharePoint debe recibir copias fieles sin write-back. Power Automate solo alertas/conciliación. RawSourceOutbox fue eliminada de CMS (DELETE 200; GET 404 WDE0025) tras confirmar 0 filas. Ver STATE-NOW y WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE.

# Matriz Wix CMS → SharePoint: correspondencia de fuentes y destinos

> **Reconciliación vigente 2026-12-21:** las referencias históricas a los latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` están retiradas de main; no son gates efectivos actuales. Hay call sites parciales de productores (events, bookingSaga, TPV), pero el writer predeterminado no inyecta el adaptador Outbox requerido por `rawSourceWriterCore.js` y devuelve `NOT_QUEUED / RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`. El wrapper fuerza `synthetic-qa`; no habilitar Graph ni inferir captura persistida. Consultar [STATE-NOW](../STATE-NOW.md) y [REQUIREMENT-TRACEABILITY](../REQUIREMENT-TRACEABILITY.md#6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia).

**Corte de evidencia:** 2026-12-17.  
**Sitio Wix:** `188bed94-177c-4bc9-a9f0-35080d874f3e` (Draft).  
**Biblioteca única:** `MarianMadrid_RegistroFiscal`.  
**Estado:** matriz de diseño parcial. Inventario de esquema Wix completo; mapeo funcional de 16 colecciones NATIVE; reconciliación física SharePoint GET-only incorporada. La correspondencia campo-a-artefacto está definida en el manifiesto complementario; productores, subcampos OBJECT/ARRAY y entrega E2E siguen sin certificación. No habilita escritores.

## 1. Autoridad, límites y método

- Wix CMS y las APIs nativas Wix son SSOT. SharePoint conserva copias fuente originales y derivados profesionales segregados; nunca devuelve datos a Wix.
- La lectura Wix `GET /wix-data/v2/collections?paging.limit=1000&paging.offset=0` devolvió HTTP 200, total 45: 16 colecciones NATIVE y 29 WIX_APP. Esta matriz utiliza los 16 esquemas NATIVE completos (claves/tipos de negocio) y los nombres de las 29 colecciones WIX_APP. Las colecciones WIX_APP son propiedad de Wix; no modificar sus esquemas.
- Se contrastó `src/backend/exports/rawSharePointRouting.js`, `RAW-SOURCE-EVENT-CONTRACTS.md`, `RAW-SOURCE-EIGHT-ROOT-MAP.md`, `RAW-SOURCE-MONTHLY-ROUTING.md`, `RAW-SOURCE-OUTBOX-CMS-CONTRACT.md`, la arquitectura SharePoint y la auditoría de lineage.
- La presencia de un campo o colección no demuestra que exista un productor activo, que el valor esté poblado, ni que un evento se archive. Los tipos OBJECT/ARRAY requieren contrato versionado de subcampos. El archivo SharePoint es un artefacto (envelope/adjunto) y no una columna por cada campo CMS: los campos de negocio admitidos viajan en `payload` con su clave y tipo Wix, mientras que los metadatos de transporte se proyectan al envelope; no se deben inventar columnas ni aplanar objetos.

## 2. Mapa canónico de las ocho raíces

| Raíz SharePoint | Naturaleza permitida | Fuentes Wix / destino | Regla y exclusión |
|---|---|---|---|
| `01_Facturacion_Emitida` | Documento original emitido: F1/F2, rectificativas y evidencias originales | Wix Invoices cuando exista emisión real; `MovimientosCaja` solo como referencia/enlace del hecho fiscal; Orders/TPV solo como relación | Guardar el original emitido y sus versiones/eventos; no generar factura desde un pedido, pago o movimiento. No escribir eventos RAW aquí: el router los dirige a 08/07. |
| `02_Facturacion_Recibida_Proveedores` | Factura/albarán original recibido del proveedor | Canal de recepción/documento original y adjunto; `MapaStaff` solo si el tercero está registrado y validado | No hay colección Wix NATIVE de facturas recibidas acreditada. No inferir factura a partir de pago, proveedor o asiento. Conservar bytes originales, MIME, nombre, fecha de recepción y hash. |
| `03_Cierres_Z_Diarios` | Documento/evidencia de cierre diario y arqueo | `HistoricoCierresZ` (registro de cierre); `MovimientosCaja` (hechos fuente enlazados); `CajaActual` (solo snapshot/proyección) | El cierre es distinto de sus movimientos. No usar `CajaActual` como ledger ni fabricar cierre desde el saldo actual. Preservar secuencia, hashes y estado real del cierre. |
| `04_Libros_Registro_AEAT` | Libros/entregables derivados y validados por el proceso profesional | `AeatFiscalLedger`, `MovimientosCaja`, `LibroAsientosContablesDetalle`, fuentes factura y configuración fiscal | Zona derivada, no archivo RAW. No afirmar remisión/aceptación AEAT por archivar un libro. No derivar campos ausentes ni reclasificar datos dentro del archivo fuente. |
| `05_Paquetes_Gestoria_Trimestral` | Exclusivamente paquetes trimestrales, resúmenes y entregables derivados de gestoría | Agregación controlada de libros y documentos ya validados; `LibroAsientosContablesDetalle` como fuente contable parcial | Sin envelopes RAW ni documentos fuente originales como sustitutos. El agregador trimestral heredado no es el capturador RAW. |
| `06_Inventario_y_Stock` | Actas/recuentos/cierres y eventos fuente atómicos de inventario | Wix Stores Catalog V3: `StoreCatalog/Inventory`, `StoreCatalog/Products`, `StoreCatalog/Variants`, `Stores/InventoryItems`, `Stores/Products`, `Stores/Variants`; ruta RAW del router `inventory` | La API/colecciones de inventario son fuente para cambios de stock; snapshots se etiquetan `SOURCE_SNAPSHOT`. No usar `HistoricoCierresZ` como fuente de stock salvo que contenga explícitamente un cierre de inventario. No reactivar colecciones legacy. |
| `07_Laboral_RD8_2019` | Registros horarios y correcciones laborales, ACL separada | `RegistrosHorariosStaff`; `ConfigRegistroJornada` como configuración; `MapaStaff` para identidad/atribución | Captura persistida no acreditada; writer de fichajes está bloqueado. Exportar solo datos laborales necesarios, acceso restringido y correcciones como eventos nuevos enlazados. |
| `08_Auditoria_y_Trazabilidad` | ADRs, alertas, integridad y subárbol RAW de eventos operativos | Reservas, pedidos, pagos, TPV, caja, facturas, refunds y documentos; `RegistroIntegracion`/ `RawSourceOutbox` solo como ledger técnico | Los 8 subdominios RAW de 08 son los del router. No almacenar payloads sensibles en alertas ni usar `RegistroIntegracion` como fuente transaccional. |

## 3. Matriz de colecciones Wix NATIVE

La columna «ruta» identifica el destino de custodia documental o el dominio de evento raw conforme al router. No significa que cada escritura CMS se copie automáticamente: solo eventos/fuentes originales inventariados, con productor y finalidad aprobados.

| Colección NATIVE (revisión) | Campos físicos de negocio relevantes (tipos Wix) | Dominio / raíz | Uso de la fuente y correspondencia |
|---|---|---|---|
| `AeatFiscalLedger` (2) | `transactionId:TEXT`, `numSerie:TEXT`, `ledgerRecordId:TEXT`, `sequenceNumber:NUMBER`, `previousRecordHash/recordHash/snapshotHash/payloadHash:TEXT`, `snapshot/aeatHashFields:OBJECT`, `payloadXml:TEXT`, `generatedAt/createdAt:DATETIME`, `traceId:TEXT`, `environment/recordType:TEXT` | 04 (derivado fiscal); 08/01_Fuentes…/07_Facturas solo para el evento fuente de factura si aplica | Ledger fiscal interno append-only; conservar el hecho y referencias. XML/hash/resultado generado son artefactos derivados, no campos de origen. No duplicar como «factura emitida». |
| `AeatFiscalOutbox` (2) | `transactionId/numSerie/ledgerRecordId/payloadHash:TEXT`, `deliveryStatus/consultationStatus/lastErrorCode:TEXT`, `deliveryAttempts/retryCount:NUMBER`, `createdAt/nextAttemptAt/lastAttemptAt:DATETIME`, `traceId:TEXT`, respuestas AEAT `…:TEXT/OBJECT` | 08 auditoría técnica; acuses/resultado oficial relacionados con 04 | Cola y respuesta de transporte; no es fuente de factura ni prueba de aceptación sin respuesta validada. Mantener fuera del payload original y no confundir con RawSourceOutbox. |
| `CajaActual` (24) | `cashRegisterStatus:TEXT`, importes `…Amount:NUMBER`, `openedAt/closedAt/lastMovementAt:DATETIME`, `cashMovementId/lastOperationId/transactionId/paymentId/bookingId/orderId:TEXT`, `lineItems/paymentBreakdown/sequenceCounters:OBJECT`, `traceId:TEXT` | 03 para snapshot de cierre si se genera como evidencia; 08/05_Caja_Movimientos para evento explícito de caja | Singleton/proyección del estado de caja. Nunca sustituye a `MovimientosCaja`; snapshots deben identificarse como tales. |
| `CitasF2` (61) | `bookingId/serviceId/resourceId/scheduleId:TEXT`, `slotStart/slotEnd:DATETIME`, `dateYmd/timeZone:TEXT`, `bookingType/bookingStatus/paymentStatus:TEXT`, `totalAmount:NUMBER`, `contactDetails/meta:OBJECT`, `traceId:TEXT` | 08/01_Reservas | Proyección propia reconciliable. Bookings V2 es autoridad; conservar ID/evento nativo. Minimizar `contactDetails`; no exportar PII innecesaria. |
| `ComplementosCatalogo` (144) | `addonId/sku/name:TEXT`, `price:NUMBER`, `taxIncluded:BOOLEAN`, `tipoImpositivo:NUMBER`, `durationMinutes:NUMBER`, `itemNature/codigoImpuesto/claveRegimen/cuentaContableIngreso:TEXT` | 08/02_Pedidos como referencia de línea; no exportación periódica del catálogo por defecto | Catálogo auxiliar para contextualizar una línea; no es prueba de venta, factura ni tipo fiscal definitivo. Configuración fiscal requiere aprobación separada. |
| `ConfigRegistroJornada` (1) | `configKey/timeZone/authMethod/legalBasis/dataController/schemaVersion:TEXT`, `allowedClockEvents/allowedBreakTypes:ARRAY_STRING`, `retentionYears/minDailyRestHours/maxDailyWorkMinutes:NUMBER`, `appendOnly/manualAdjustmentRequiresReason/biometricsEnabled:BOOLEAN` | 07, solo configuración y auditoría de versión | Configuración laboral, no fichaje. Restringir acceso; nunca copiar biometría/credenciales. No alterar retención o política al archivar. |
| `ControlOperativo` (97) | `controlType/dedupeKey/traceId/status/eventId:TEXT`, `recordTimestamp/expiresAt/heartbeatAt/processedAt:DATETIME`, `bookingId/resourceId/serviceId/transactionId/orderId/refundId:TEXT`, `payload:OBJECT`, `attempts/version:NUMBER` | 08/alertas y trazabilidad técnica, minimizada | Locks, idempotencia, webhooks y compensaciones. No es fuente de hechos económicos; no exportar tokens, ownerToken, payload sensible ni secretos. Estados operativos no se archivan como transacción. |
| `HistoricoCierresZ` (49) | `closeDate/operationDate:DATE`, `closedAt:DATETIME`, `fiscalPeriod/recordDomain/closingStatus:TEXT`, totales `…:NUMBER`, `taxTypeBreakdown/movementTypeBreakdown/summaryData:OBJECT`, `closingHash/closingSignature:TEXT`, `traceId:TEXT` | 03 | Evidencia del cierre Z; guardar cada cierre original y su relación con los movimientos. Los campos de totales son resumen de cierre, no reconstrucción raw. Estado SIMULATED no equivale a cierre operativo. |
| `LibroAsientosContablesDetalle` (10) | Identidad `transactionId/orderId/bookingId/documentId/journalEntryId:TEXT`; importes `amount/totalAmount/accountingAmount/taxBase/taxAmount:NUMBER`; fechas `recordTimestamp/fechaOperacion/fechaExpedicionFactura:DATETIME/DATE`; `lineItems/desgloseDetallado/payloadFiscal/payloadAEAT/sistemaInformatico:OBJECT`; `projectionStatus/schemaVersion/traceId:TEXT` | 04 (derivado); fuente enlazada en 08 por dominio | Ledger contable derivado/parcial; no existe mapeo automático PGC completo. Preservar origen y estado `SIMULATED_ONLY`; no presentar como libro validado. |
| `MapaStaff` (144) | `recordType/identityType/identityStatus/sourceSystem:TEXT`, `memberId/resourceId/staffMemberId:TEXT`, `legalName/taxId/fiscalIdType:TEXT`, `emailFiscal:EMAIL`, `contactAddress:OBJECT`, configuración SIF `sistemaInformaticoNombre/idSistemaInformatico/numeroInstalacion:TEXT`, flags VeriFactu `…:BOOLEAN` | 07 para atribución laboral; 04 para configuración fiscal solo si corresponde; 08 para auditoría de cambios autorizados | Maestro de personal/terceros/configuración. No exportar email/teléfono/domicilio salvo finalidad y base aprobadas. La existencia del esquema no acredita singleton `CONFIG_SISTEMA_FISCAL`. |
| `MovimientosCaja` (119) | `transactionId/numSerieFactura/previousRecordHash/hash/traceId:TEXT`, `sequenceNumber/amount/totalAmount/taxBase/taxAmount:NUMBER`, `recordTimestamp/generationTimestamp: DATETIME`, `fechaOperacion/fechaExpedicionFactura:DATE`, `movementType/cashOperationType/paymentMethod/channelType/operationDescription:TEXT`, `lineItems/desgloseDetallado/payloadFiscal/sistemaInformatico:OBJECT`, referencias `bookingId/orderId/refundId/staffResourceId:TEXT` | 08/05_Caja_Movimientos; 08/07_Facturas solo para el hecho documental factura; 03 para cierre que los agrupa | Ledger fuente compartido de movimientos de caja/fiscales. Conservar un evento por movimiento y sus hashes/IDs. No crear segunda colección de caja; no asumir que todo movimiento es factura. |
| `RawSourceOutbox` (19) | `eventId/eventType/sourceDomain/sourceCollection/sourceItemId/idempotencyKey/schemaVersion:TEXT`, `occurredAt/createdAt: DATETIME`, `relativePath/fileName:TEXT`, `contentChecksum/payloadHash:TEXT`, `serialized:TEXT` cifrado, `payload:OBJECT` puntero no sensible, `status/deliveryStatus:TEXT`, `attempt/deliveryAttempts:NUMBER` | Ledger técnico de 08/06/07 según ruta original; no es carpeta ni fuente de negocio | Outbox append-only para entrega. El objeto `payload` no debe contener datos raw; envelope completo solo en `serialized` cifrado. No reutilizar `RegistroIntegracion` ni `AeatFiscalOutbox`. |
| `RegistroIntegracion` (5) | `eventId/eventType/sourceModule/sourceCollection/sourceItemId/idempotencyKey/schemaVersion:TEXT`, `occurredAt/nextAttemptAt/deliveredAt:DATETIME`, `payload:OBJECT`, `payloadHash:TEXT`, `deliveryStatus/lastDeliveryError:TEXT`, `deliveryAttempts:NUMBER`, `traceId/correlationId:TEXT` | 08/Logs_Integridad_HashChain o registro técnico segregado | Envelope de integración/estado; no es ledger transaccional ni sustituto de RawSourceOutbox. No guardar snapshot fuente completo sin política de cifrado/minimización. |
| `RegistrosHorariosStaff` (3) | `recordId/laborRecordId/memberId/resourceId:TEXT`, `clockEventType/recordType/source:TEXT`, `recordedAt: DATETIME`, `workDate:DATE`, `dayKey/monthKey/timeZone:TEXT`, `clockInAt/clockOutAt:DATETIME`, `workedMinutes:NUMBER`, `recordHash/previousRecordHash/signature:TEXT`, `schemaVersion/traceId:TEXT` | 07/AAAA/Registros_Horarios_Mensuales/MM | Registro laboral append-only. Preservar original, firma/hash, actor y correcciones como nuevos eventos. En el corte no se acreditó captura persistida; writer sigue bloqueado. |
| `ServiciosCatalogo` (206) | `serviceId/title/sku/categoryId/itemNature:TEXT`, `price:NUMBER`, `taxIncluded:BOOLEAN`, `tipoImpositivo:NUMBER`, `totalDuration:NUMBER`, `staffMembers:MULTI_REFERENCE`, `bookingsStaff:ARRAY_STRING`, `internalNotes:TEXT` | 08/02_Pedidos como referencia de línea; 08/01_Reservas como servicio relacionado | Catálogo de servicios; no es evento de reserva/venta. Minimizar `internalNotes`; conservar referencia nativa de Bookings además de serviceId. |
| `TransaccionesTPV` (8) | `sessionId/orderId/operatorId/operatorResourceId:TEXT`, `lineas/paymentSelection:ARRAY`, importes `subtotalNeto/ impuestosTotal/totalVenta:NUMBER` y equivalentes Minor, `medioPago/status/sourceType/currency/traceId:TEXT`, `createdAt/recordTimestamp:DATETIME`, `requestFingerprint:TEXT` | 08/04_TPV; pagos confirmados van además a 08/03_Pagos_Transacciones cuando la fuente de pago lo confirma | Intención/operación TPV, no acredita por sí sola captura/settlement. Separar parciales, pagos y Ticket X; no tratar `sessionId` como transactionId. |

## 4. Colecciones Wix App y APIs nativas relacionadas

Las colecciones WIX_APP son de solo lectura para esta integración y no se cambian. Las APIs de producto (Bookings V2, eCommerce Orders/Order Transactions, Cashier Payments/Refunds, Stores Catalog V3 Inventory, Wix Invoices) son la autoridad por dominio cuando así lo fija el contrato; las colecciones Wix App son vistas/almacenamiento administrado y no sustituyen eventos ni APIs autoritativas.

| Colecciones WIX_APP relevantes | Dominio / raíz | Tratamiento |
|---|---|---|
| `Bookings/Schedule`, `Bookings/Services`, `Bookings/Staff` | Reservas / 08/01 | Contexto de catálogo/agenda; evento y bookingId deben proceder de Bookings V2. |
| `eCommerce/Orders`, `Stores/Orders` | Pedidos / 08/02 | eCommerce Orders API autoritativa; Stores/Orders es colección de sistema read-only. Preservar orderId, line IDs y revisiones/eventos. |
| `StoreCatalog/Inventory`, `StoreCatalog/Products`, `StoreCatalog/Variants`, `Stores/InventoryItems`, `Stores/Products`, `Stores/Variants`, `StoreCatalog/Product options & modifiers` | Inventario / 06 | Catalog V3 Inventory autoritativa. Evento nativo si disponible; lectura de lista = SOURCE_SNAPSHOT, no evento de cambio. |
| `Members/PublicData`, `Members/PrivateMembersData`, `Members/FullData` | Identidad / 07 y referencias internas | No exportar miembros por lote. Solo IDs mínimos requeridos para atribución laboral, con ACL y base aprobadas; no copiar datos privados. |
| `Locations/Locations` | Ubicaciones / 06 o contexto de pedido | Solo ID/location requerido para el evento; no snapshot de datos personales/domicilio. |
| `Blog/*`, `CampaignManager/*`, `Forms/subscribers03`, `Marketing/Coupons`, `Members/Badges`, `Stores/Collections`, `StoreCatalog/Brands`, `StoreCatalog/Categories`, `StoreCatalog/Info sections`, `StoreCatalog/Ribbons` | Sin destino de custodia raw de negocio aprobado | Contenido CMS/editorial/marketing o catálogos no necesarios para el registro fiscal/laboral. Excluidos por defecto; no copiar ni inferir una finalidad. |

## 5. Correspondencia de evento, identidad, tiempo, hash y transporte

| Campo de envelope/outbox | Fuente Wix | Regla de validación |
|---|---|---|
| `sourceCollection` | ID exacto CMS si el evento nace en colección NATIVE; vacío solo si la API/evento no tiene colección | Nunca inventar colección ni mapear una colección de proyección como SSOT. |
| `sourceRecordId` | `_id` CMS original o ID nativo del API/evento | Conservar sin sustituir por ID Graph. Si no hay eventId nativo, generar ID determinista técnico documentado. |
| `eventId/eventType` | ID/tipo exactos del webhook/API o evento generado por writer tras persistencia | No inventar evento; mantener distintos los tipos de evento de pedidos, transacciones, refund y snapshot. |
| `sourceRevision` | Revisión nativa cuando la API la proporcione | Si no está disponible, omitir; no usar revisión CMS como si fuera revisión de evento nativo. |
| `occurredAt` | Timestamp del hecho en el sistema origen | Requerido para routing mensual; ISO con offset. No sustituir por `_createdDate`, hora de captura ni fecha de envío. |
| `recordedAt` | Timestamp de registro de la fuente cuando exista | Diferente de occurredAt y exportedAt. |
| `exportedAt` | Reloj UTC de la captura | Solo auditoría de transporte; nunca determina carpeta. |
| `timeZone` | Zona horaria declarada por fuente/configuración | Usar solo si fuente la proporciona; si falta, el router conserva el año/mes del timestamp ISO con offset. |
| `idempotencyKey` | eventId nativo + source system/domain; si no existe, identidad determinista versionada por fuente/tipo/recordId/revisión | Única por evento fuente; conflicto de hash = cuarentena, no overwrite. |
| `payloadHash/contentChecksum` | Hash calculado sobre bytes UTF-8 exactos serializados para transporte | SHA-256 del artefacto exportado; no afirmar que es hash nativo del registro si no existía. |
| `serialized` | Envelope original sujeto a minimización versionada | Texto cifrado e inmutable; `payload` CMS es solo puntero no sensible. |
| `relativePath` | `resolveRawSourceMonthPath({sourceDomain, occurredAt, timeZone})` | Solo los diez dominios allowlisted; año/mes por occurredAt; labor conserva jerarquía anual especial bajo `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM`. |
| `deliveryStatus/attempt/transportItemId/webUrl` | Outbox y respuesta Graph | Metadatos técnicos fuera del payload original; recibo append-only separado. |

## 6. Reglas exactas del router (SSOT ejecutable)

| sourceDomain | Carpeta terminal bajo la raíz | Ruta mensual |
|---|---|---|
| `bookings` | 08/01_Reservas | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/AAAA/MM` |
| `orders` | 08/02_Pedidos | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/AAAA/MM` |
| `payments` | 08/03_Pagos_Transacciones | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/AAAA/MM` |
| `tpv` | 08/04_TPV | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV/AAAA/MM` |
| `cash` | 08/05_Caja_Movimientos | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/AAAA/MM` |
| `refunds` | 08/06_Devoluciones_Reembolsos | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/AAAA/MM` |
| `invoices` | 08/07_Facturas | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/AAAA/MM` |
| `documents` | 08/08_Documentos | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/AAAA/MM` |
| `inventory` | 06/03_Fuentes_Atomicas_Raw/Movimientos_Fuente | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM` |
| `labor` | `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales` | `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM` — router y prueba alineados con la estructura física observada; ACL y writer laboral siguen bloqueados |

`05_Paquetes_Gestoria_Trimestral` no es una ruta del router raw; `04_Libros_Registro_AEAT` tampoco recibe eventos raw. El router genera rutas relativas a la biblioteca canónica y no antepone `_QA_SINTETICO`. No debe crear carpetas por el mero hecho de recibir un evento: las rutas lógicas no prueban que las carpetas/ACL existan ni que el writer esté habilitado.

## 7. Brechas, controles y criterios de aceptación

1. **Fuentes sin productor acreditado:** no hay colección propia de factura recibida; la emisión depende de Wix Invoices/writer fiscal validado; el evento de inventario depende de Stores Catalog V3; Bookings y Cashier/Refund event subscriptions no están completamente demostrados. No inventar productores.
2. **Laboral:** `RegistrosHorariosStaff` existe, pero el escritor está deshabilitado y el corte anterior devolvió 0 registros. No exportar hasta autorización y prueba laboral independiente.
3. **Proyecciones:** `CitasF2`, `CajaActual`, `LibroAsientosContablesDetalle` no se deben presentar como fuente nativa completa. Mantener el ID API original y distinguir las proyecciones.
4. **Privacidad:** excluir emails, teléfonos, nombres/direcciones de clientes, NIF de compradores y contenido de `contactDetails` salvo necesidad documentada, base jurídica, minimización y ACL aprobada. Nunca exportar secretos, tokens, PAN/CVV, ownerToken o credenciales.
5. **No transformación:** raw conserva bytes/valores/ausentes/null/tipos/arrays/decimales. No llamar a agregadores fiscales, normalizadores de paquetes, cálculos PGC/IVA ni construir documentos fuente.
6. **Pruebas necesarias antes de writer:** tests de contrato por los 10 dominios; fixture JSON Schema por dominio; identidad/eventId/idempotencia; calendario occurredAt (incluyendo zona/offset y cambio de mes); hash bytes + read-back; negativos para dominio desconocido, PII prohibida, ruta no allowlisted, colisión/hash distinto y timeout incierto.
7. **Evidencia online:** prueba Wix Runtime con fixture sintético marcado, outbox append-only, Graph app-only sobre site/drive canónico, ACL efectiva, carpeta preexistente, create-only y read-back SHA-256. Ninguna escritura hasta que se retire formalmente el read-only.
8. **Documentación de diseño obsoleta:** las menciones heredadas a `09_Eventos_Operativos_Raw` en `WIX-SHAREPOINT-RAW-FLOWS-2026-12-11.md` son supersedidas por el router y el mapa de ocho raíces. No deben ejecutarse ni usarse para provisionar.

## 8. Resultado de validación de esta matriz

- **Esquema Wix:** PASS de lectura — HTTP 200, 45 colecciones, 16 NATIVE y 29 WIX_APP; los campos listados proceden del GET físico del 2026-12-17.
- **Correspondencia de raíces:** PASS para las ocho carpetas raíz y los ocho subdirectorios RAW observados bajo 08; rutas anuales/mensuales solo parcialmente presentes.
- **Paridad con router:** PASS estático — diez dominios alineados con sus carpetas terminales y la jerarquía laboral física observada; la existencia de carpetas año/mes no se presume.
- **Productores y cobertura de eventos:** PARTIAL / NOT PROVEN — la matriz no afirma wiring completo de Wix Apps, webhooks, writers ni flujos Power Automate.
- **Destino físico, ACL y entrega:** NOT PROVEN — la existencia de carpetas no acredita grant app-only, permisos efectivos, read-back ni SHA-256 E2E.
- **Escrituras:** NONE — esta operación solo lee Wix/GitHub y documenta. No modifica CMS, SharePoint, secretos, permisos, flujos ni publicación.

**Fail-closed vigente:** no habilitar writer RAW/Graph mientras falten adaptador Outbox predeterminado, autorización de hook, aislamiento y read-back; escritores fiscales/TPV/caja/laborales deshabilitados; `RELEASE: NO-GO`. Los latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` están retirados. No activar transporte ni publicar Wix con esta matriz.


## Revalidación de esquema Wix — 2026-12-17

Se completó una lectura GET-only de las 45 definiciones CMS del sitio `188bed94-177c-4bc9-a9f0-35080d874f3e`: 16 colecciones `NATIVE` y 29 `WIX_APP`, sin errores. El manifiesto de campos, tipos, marcas de sistema, permisos de colección y permisos de datos queda versionado en [WIX-CMS-FULL-SCHEMA-INVENTORY-2026-12-17.json](../audits/WIX-CMS-FULL-SCHEMA-INVENTORY-2026-12-17.json).

Este inventario no contiene registros CMS ni datos personales. Es una instantánea del esquema; no prueba el payload efectivo de eventos ni la ejecución de Velo en Runtime.


## 9. Reconciliación física de la biblioteca — lectura Graph 2026-12-17

Biblioteca consultada: `MarianMadrid_RegistroFiscal`, sitio `MarianMadridCumplimiento`, drive `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`. La lectura fue GET-only con la conexión ADMIN. Se observaron exactamente estas ocho carpetas raíz:

| Raíz física observada | Contenido inmediato observado | Estado frente a la matriz |
|---|---|---|
| `01_Facturacion_Emitida` | `2026/10` | Existe la ruta anual/mensual observada; la matriz no afirma productor de factura activo. |
| `02_Facturacion_Recibida_Proveedores` | `2026/10` | Carpeta existe; no hay colección Wix NATIVE de factura recibida acreditada. |
| `03_Cierres_Z_Diarios` | `2026/10` | Carpeta existe; requiere documento de cierre real y no simulado. |
| `04_Libros_Registro_AEAT` | `Libros_Bienes_Inversion`, `Libros_Facturas_Expedidas`, `Libros_Facturas_Recibidas` | Subcarpetas observadas; destino derivado, no RAW. |
| `05_Paquetes_Gestoria_Trimestral` | `2026-T4` | Carpeta trimestral observada; no es ruta RAW. |
| `06_Inventario_y_Stock` | `03_Fuentes_Atomicas_Raw/Movimientos_Fuente`, `Actas_Ajuste_Recuento`, `Cierres_Inventario_Anual` | La ruta terminal de inventario existe; no se observaron carpetas año/mes dentro de ella. |
| `07_Laboral_RD8_2019` | `01_Fuentes_Atomicas_Raw` (vacía) y `2026/Registros_Horarios_Mensuales` | La ruta física observada usa `2026/Registros_Horarios_Mensuales`; el router actualizado genera `AAAA/Registros_Horarios_Mensuales/MM`. La carpeta `01_Fuentes_Atomicas_Raw` hermana permanece fuera de la ruta laboral. |
| `08_Auditoria_y_Trazabilidad` | `01_Fuentes_Atomicas_Raw`, `ADRs_Decisiones_Arquitectura`, `Alertas_Sistema`, `Logs_Integridad_HashChain` | Existe el subárbol RAW con ocho dominios. |

Los ocho directorios RAW observados bajo `08/01_Fuentes_Atomicas_Raw` son exactamente: `01_Reservas`, `02_Pedidos`, `03_Pagos_Transacciones`, `04_TPV`, `05_Caja_Movimientos`, `06_Devoluciones_Reembolsos`, `07_Facturas`, `08_Documentos`. En esta lectura todos tenían `childCount=0`: **las rutas terminales existen, pero no se verificaron subcarpetas de año/mes**. No crear carpetas por esta matriz; el provisionamiento dinámico solo podrá ejecutarse con un gate aprobado y con nombres derivados de `occurredAt`.

La ruta de inventario `06/03_Fuentes_Atomicas_Raw/Movimientos_Fuente` existe y estaba vacía (`childCount=0`). La ruta laboral `07/2026/Registros_Horarios_Mensuales` fue observada físicamente; la carpeta hermana `07/01_Fuentes_Atomicas_Raw` no forma parte del destino laboral del router. La consulta se detuvo al alcanzar rate limit; no se interpreta ausencia de datos fuera de los elementos listados.

## 10. Contrato campo Wix → artefacto SharePoint

El manifiesto `../audits/WIX-SHAREPOINT-FIELD-MAP-2026-12-17.json` enumera **cada campo de las 16 colecciones NATIVE** desde el inventario Wix GET completo, con clave exacta, tipo Wix, colección de origen, clasificación de sistema y destino lógico. La correspondencia es de archivo, no de columnas SharePoint:

- Campos de negocio admitidos: `payload.<clave exacta>`, preservando tipo/valor/null y estructura; los OBJECT/ARRAY se conservan opacos hasta que exista contrato de subcampos.
- Identidad: `sourceCollection` y `sourceRecordId` identifican colección y `_id`; nunca sustituir por el ID de SharePoint.
- `_createdDate` y `_updatedDate`: solo metadatos de origen cuando la finalidad requiera conservarlos; no sustituyen `occurredAt`.
- `_owner`, datos de contacto, NIF, direcciones, notas internas y payloads con credenciales/tokens: excluidos o minimizados por política; no copiar por defecto.
- Los campos de ledger fiscal, outbox, cierres y libros contables son derivados/técnicos; no se convierten en hechos RAW ni se archivan como factura/venta.
- Colecciones WIX_APP: solo se usan las APIs/eventos autoritativos indicados en §4; no se exportan dumps de colecciones administradas ni se altera su esquema.

**Estado campo-a-campo:** cobertura de inventario 16/16 colecciones NATIVE y todas sus claves físicas en el manifiesto; la autorización de cada valor para exportación sigue condicionada por finalidad, productor, privacidad y estado del gate. No se afirma que cada campo de todas las 45 colecciones tenga permiso o productor de exportación.

## 11. Estado de aceptación actualizado

- Esquema Wix NATIVE: PASS de inventario (16 colecciones; todos los campos físicos incluidos en manifiesto).
- WIX_APP: PARTIAL; se identifican colecciones/API relevantes, pero no se autoriza copia de dumps ni se ha producido matriz de cada campo de 29 colecciones administradas.
- Ocho raíces físicas: PASS de existencia en lectura Graph.
- Ocho subcarpetas RAW de 08: PASS de existencia; meses/años: NOT PRESENT / no verificados bajo las rutas RAW.
- Inventario: ruta terminal presente; calendario mensual no observado.
- Laboral: PASS de paridad estática de ruta; carpeta anual/mensual exacta para 2026 observada. ACL, contenido y autorización del writer laboral: NOT PROVEN.
- Productores/eventos: PARTIAL / NOT PROVEN.
- ACL por dominio y app-only Graph: NOT PROVEN.
- E2E y read-back de bytes: NOT RUN.
- Escrituras: NONE; no se crearon carpetas, listas, archivos ni registros.
