# Auditoría de correspondencia campo a campo: destinos y fuentes Wix

**Fecha de corte:** 2026-12-11.  
**Sitio Wix:** `188bed94-177c-4bc9-a9f0-35080d874f3e` (Draft; Velo activo).  
**Método:** lectura de solo lectura de Wix Data Collections API `GET /v2/collections`, consulta individual de esquemas y revisión estática de writers/validadores en `src/backend/`.  
**Lectura adicional de items (consistentRead):** `MapaStaff` con `recordType=CONFIG_SISTEMA`: 0; `RegistrosHorariosStaff`: 0; `MovimientosCaja`: 1; `TransaccionesTPV`: 1; `LibroAsientosContablesDetalle`: 3.  
**Cambios de datos/esquema:** ninguno.  
**Estado:** auditoría de trazabilidad; NO constituye certificación legal ni de runtime.

## 1. Veredicto ejecutivo

**No se puede confirmar que todos los campos legalmente exigibles estén cubiertos por datos reales de Wix ni que todas las tablas destino estén operativas.** Hay campos físicos y contratos de código, pero faltan fuentes, escritores activos, colecciones destino y pruebas de persistencia. El esquema por sí solo no prueba captura.

| Dominio/destino | Estado físico observado | Fuente Wix | Writer/efecto observado | Veredicto |
|---|---|---|---|---|
| `MovimientosCaja` | Existe; revisión 119 | TPV custom, Wix eCommerce Orders/Order Transactions, Bookings y catálogos; datos del emisor/cliente y reglas del writer | `eventLog.js::registrarEventoEconomico`; `tpv/tpvVentas.web.js` tiene writer TPV separado | Parcial; campos disponibles, pero algunos valores son derivados o externos y no todos los flujos están reconciliados |
| `CajaActual` | Existe; revisión 24 | Proyección de `MovimientosCaja` y apertura/cierre | `updateCajaActualFromMovement` y `cajas.web.js` | Proyección, no fuente ni libro histórico |
| `LibroAsientosContablesDetalle` | Existe; revisión 10; 103 campos | Entrada explícita a `appendAccountingEntry`; puede enlazar `MovimientosCaja` por `documentId`/`cashMovementId` | Writer solo persiste un subconjunto; mapeo automático PGC deshabilitado | Parcial; no cubre por sí solo la contabilidad exigible |
| `HistoricoCierresZ` | Existe; revisión 48 | `MovimientosCaja`, `CajaActual`, datos de arqueo/cierre y TPV | Writer canónico existe, pero cierres sujetos a `LEDGER_WRITES_ENABLED=false` y bloqueo `recordDomain` | No operativo en producción |
| `AeatFiscalLedger` | No aparece entre las 42 colecciones live | Debería derivar del evento fiscal confirmado de Wix y su snapshot | Código/contrato existen, CMS no | Ausente; bloqueo P0 |
| `AeatFiscalOutbox` | No aparece entre las 42 colecciones live | Derivada de ledger y respuestas AEAT externas | Código/contrato existen, CMS no | Ausente; bloqueo P0 |
| `RegistroIntegracion` | Existe; revisión 5 | Writers/eventos Wix y payload de entrega | Envelope técnico | No equivale al registro fuente raw ni al ledger fiscal |
| `RegistrosHorariosStaff` | Existe; revisión 3; estado de uso documentado: 0 registros | Member/Staff Wix + acción de fichaje del web method | `horario.web.js::registrarFichaje` devuelve `CLOCKING_WRITES_DISABLED` si no está habilitado | Campos sí; captura persistida no acreditada |
| `MapaStaff` | Existe; revisión 144 | Wix Members/Bookings Staff y datos maestros introducidos/verificados por administrador | Maestro de personas, terceros y configuración SIF | La consulta actual `recordType=CONFIG_SISTEMA` devuelve 0; falta el singleton fiscal requerido |

El inventario live devuelve 42 colecciones (13 NATIVE y 29 WIX_APP). La consulta live de items devuelve 1 `MovimientosCaja`, 1 `TransaccionesTPV` y 3 `LibroAsientosContablesDetalle`; no se ha inferido que sean operaciones reales: el proyecto etiqueta los registros de desarrollo/QA según sus marcadores. Los esquemas de Wix Apps son propiedad de las aplicaciones y no deben redefinirse desde el proyecto.

## 2. Claves de lectura de la matriz

- **DIRECTO:** valor presente en una fuente Wix identificable y copiado sin inferir su significado.
- **DERIVADO:** calculado por el writer a partir de uno o más valores Wix (p. ej. periodo, cuota, hash, número de secuencia). Debe conservarse la regla y su versión.
- **CONFIG:** procede de una configuración/maestro Wix, no del evento de venta.
- **EXTERNO:** procede de un tercero/AEAT/documento de proveedor y no puede inventarse desde Wix.
- **MANUAL:** requiere captura o validación humana documentada.
- **SIN FUENTE ACREDITADA:** no se ha localizado fuente o productor activo para el dato.
- **NO ES CAMPO DE NEGOCIO:** identificador, estado de transporte, hash o metadato técnico generado por el sistema.

Que un campo exista como `TEXT`, `NUMBER` u `OBJECT` no demuestra que su estructura interna sea suficiente. Los objetos `payloadFiscal`, `lineItems`, `desgloseDetallado`, `recipientAddress` y `sistemaInformatico` necesitan contratos JSON/versionados y validación de subcampos.

## 3. Matriz de `MovimientosCaja` — ledger fiscal/caja canónico

Es la tabla fuente fiscal más importante existente. El writer `registrarEventoEconomico` normaliza la entrada, consulta catálogo y tercero, exige configuración SIF, reserva secuencia/hash y construye el documento. No debe confundirse con `CajaActual`, que es una proyección.

| Campo destino `MovimientosCaja` | Fuente/homólogo Wix | Tipo de correspondencia | Observación / brecha |
|---|---|---|---|
| `_id` | ID CMS generado por Wix o ID del writer | NO ES CAMPO DE NEGOCIO | Identidad del registro, no número de factura |
| `transactionId` | `TransaccionesTPV._id`/clave idempotente; Order Transactions o identificador estable del pedido/pago en los handlers eCommerce | DIRECTO/DERIVADO | Debe conservarse el identificador original de cada proveedor; no equiparar automáticamente orderId con transactionId |
| `orderId` | Wix eCommerce Orders / `Stores/Orders`; `TransaccionesTPV.orderId` | DIRECTO | Relación de pedido; no prueba por sí sola el cobro |
| `refundId` | Refund Transactions de Wix eCommerce/PSP y evento refund | DIRECTO | Requiere conservar también transacción original y estado terminal del reembolso |
| `bookingId`, `linkedBookingIds`, `pairToken` | Wix Bookings V2 bookingId; `CitasF2` como proyección; `TransaccionesTPV.lineas[]` cuando se vincula una reserva | DIRECTO | `CitasF2` no sustituye al objeto/ID del Booking nativo |
| `resourceId`, `staffResourceId` | Wix Bookings Staff/Resources y `MapaStaff.resourceId` | DIRECTO/CONFIG | Fallback `CAJA_LOCAL` es valor técnico del canal, no persona trabajadora |
| `catalogId`, `thirdPartyId` | `ServiciosCatalogo`, `ComplementosCatalogo`, Catalog V3 y `MapaStaff` terceros | DIRECTO/CONFIG | El identificador de catálogo debe apuntar al producto/servicio real; no asumir que todo servicio tiene ID de producto eCommerce |
| `movementType`, `eventType`, `recordSource`, `fiscalRole`, `channelType`, `paymentMethod` | Evento nativo de pago/pedido/TPV/Booking + enums del backend | DIRECTO/NORMALIZADO | Se normalizan enums; `ONLINE` es canal, no método de pago |
| `amount`, `totalAmount`, `accountingAmount` | `TransaccionesTPV.subtotalNeto`, `totalVenta`; líneas y pagos; Order totals/transactions | DERIVADO | No tomar importes del navegador. La base/total y signo contable requieren reglas explícitas; reembolsos cambian signo según writer |
| `taxBase`, `taxAmount`, `tipoImpositivo`, `surchargeRate`, `surchargeAmount`, `withholdingBase`, `IRPFWithholdingRate`, `IRPFWithholdingAmount` | Respuesta de cálculo fiscal Wix por línea, `TransaccionesTPV.impuestosTotal`, `ServiciosCatalogo.tipoImpositivo`, `ComplementosCatalogo.tipoImpositivo` y clasificación fiscal aprobada | DERIVADO/CONFIG | Los totales agregados no sustituyen al desglose por tipo impositivo. Retenciones/recargo solo si aplican y hay fuente válida |
| `lineItems`, `desgloseDetallado` | `TransaccionesTPV.lineas[]`; Wix Order lineItems; Catalog V3; Bookings service | DIRECTO/DERIVADO | Conservar cantidad, SKU/ID, descripción, precio unitario, descuentos y clasificación fiscal por línea. Contrato interno del objeto aún requiere validación completa |
| `numSerieFactura`, `issuerInvoiceNumber`, `tipoFactura`, `tipoRectificativa` | Motor de numeración/serie y clasificación de factura | DERIVADO/CONFIG | No hay un campo nativo de Wix Stores que por sí solo garantice serie fiscal correlativa. La serie y rectificativas requieren writer y regla fiscal aprobada |
| `fechaExpedicionFactura` | Reloj del writer al emitir o documento de factura emitida validado | DERIVADO/EXTERNO | No sustituir por fecha de pedido, fecha de pago ni fecha de sincronización |
| `fechaOperacion` | Fecha de prestación/entrega/anticipo del Booking, Order o TPV | DIRECTO/DERIVADO | Debe preservarse cuando difiere de expedición; no inferir desde `_createdDate` |
| `fiscalPeriod` | `fechaExpedicionFactura` (YYYY-MM) | DERIVADO | Coherencia validada en código para libro contable; debe fijarse qué fecha gobierna cada libro |
| `nifEmisor`, `issuerLegalName`, `issuerThirdPartyTaxId`, `thirdPartyLegalName` | `MapaStaff.taxId`, `legalName`, `thirdPartyType`, `recordType` | CONFIG/DIRECTO | El writer exige exactamente un `CONFIG_SISTEMA_FISCAL`; el inventario histórico indica que no estaba acreditado. Bloqueo si falta |
| `nifDestinatario`, `recipientLegalName`, `recipientAddress`, `isB2B` | Datos de facturación del comprador en Wix Order/Checkout/Contact, o datos introducidos/confirmados por usuario y guardados como `MapaStaff` tercero | DIRECTO/MANUAL | No todos los compradores tienen NIF obligatorio; el writer debe aplicar condiciones del RD 1619/2012. No usar `contactDetails` de Booking como NIF fiscal sin validación |
| `claveRegimen`, `calificacionOperacion`, `operacionExenta`, `inversionSujetoPasivo`, `cashBasisRegime`, `article20Exempt`, `nonSubjectReason` | `ServiciosCatalogo`/`ComplementosCatalogo` y clasificación fiscal configurada; evidencia contractual/documental cuando aplique | CONFIG/MANUAL | No se deducen solo del tipo de servicio o del precio. Requieren reglas fiscales aprobadas por gestoría |
| `tipoFactura`, `tipoRectificativa`, `previousInvoiceId`, `previousInvoiceNumber`, `previousInvoiceIssueDate`, `correctionAmount`, `correctionReason` | Factura original en `MovimientosCaja` y motivo/evidencia de rectificación | DIRECTO/MANUAL/DERIVADO | La rectificativa debe enlazar el documento anterior; el motivo y la diferencia no pueden inventarse |
| `issuedByThirdPartyOrRecipient` | Configuración de autofacturación/tercero y acuerdo/documento | CONFIG/EXTERNO | Default `E` en writer no demuestra que se haya validado el supuesto legal |
| `bankReconciliationReference` | Extracto bancario/PSP y conciliación externa | EXTERNO | No existe fuente bancaria nativa demostrada en las colecciones propias consultadas |
| `hash`, `previousRecordHash`, `sequenceNumber` | Cadena y lock internos del ledger | DERIVADO | Son controles del sistema; no proceden de Wix Stores/Bookings. El hash interno no se debe etiquetar como huella AEAT sin cálculo específico |
| `schemaVersion`, `recordTimestamp`, `generationTimestamp`, `traceId`, `projectionStatus` | Backend Wix, versión de contrato y resultado del writer | NO ES CAMPO DE NEGOCIO | Necesarios para trazabilidad técnica; `recordTimestamp` debe ser momento real de registro |
| `payloadFiscal` | Snapshot construido desde los campos anteriores + catálogo + configuración SIF | DERIVADO | Es el snapshot fiscal interno canónico en el writer. No confundir con `payloadAEAT` histórico ni con XML oficial final |
| `payloadAEAT` | Contrato histórico/legado | SIN FUENTE ACTIVA ACREDITADA | El writer actual usa `payloadFiscal`; no mantener dos snapshots divergentes |
| `sistemaInformatico` | `MapaStaff` CONFIG_SISTEMA_FISCAL: `sistemaInformaticoNombre`, `idSistemaInformatico`, `verifactuVersion`, `numeroInstalacion`, indicadores y `taxId` productor | CONFIG | La consulta live devuelve 0 registros `recordType=CONFIG_SISTEMA`; el writer queda bloqueado. No usar marca Marian Madrid como sustituto |
| `estadoEnvioAEAT`, `csvAEAT`, `fechaEnvioAEAT` | Respuesta/acuse AEAT y transporte externo | EXTERNO | Wix no es fuente de CSV ni del estado aceptado por AEAT; deben guardarse solo tras respuesta validada |
| `verificationQR` | URL/datos derivados del registro fiscal y respuesta AEAT según especificación | DERIVADO/EXTERNO | El QR no es fuente del dato fiscal; la lectura/impresión física sigue pendiente |
| `digitalSignature`, `signatureAlgorithm`, `hashAlgorithm` | Firmador y algoritmo configurado; certificado/clave protegidos | DERIVADO/CONFIG | No son campos de una venta Wix. No almacenar claves privadas ni secretos en CMS |
| `vatAccrualStatus`, `linkedAdvanceId` | Evento de anticipo, aplicación y factura enlazada | DIRECTO/DERIVADO | Se necesita vínculo real con anticipo y regla de devengo; no rellenar por defecto si el caso no aplica |
| `payee`, `documentType`, `documentId`, `journalEntryId`, `incidentId`, `auditEventId`, `cashCountId`, `openingId` | Documento soporte, libro contable, control/auditoría, arqueo y sesión | DIRECTO/DERIVADO | Cada ID debe resolver a su fuente; una cadena de texto no es FK tipada ni prueba de documento |
| `NIFEmisor`, `NIFDestinatario` (campos físicos legacy) | Alias históricos de `nifEmisor`/`nifDestinatario` normalizados por `data.js` | LEGADO | Canon físico vigente del writer: claves minúsculas `nifEmisor`/`nifDestinatario`; no escribir duplicados |

### 3.1 Fuentes Wix verificables para el circuito económico

| Fuente | Campos Wix que pueden alimentar el ledger | Limitación |
|---|---|---|
| `TransaccionesTPV` (NATIVE) | `sessionId`, `orderId`, `lineas[]`, `subtotalNeto`, `subtotalNetoMinor`, `impuestosTotal`, `impuestosTotalMinor`, `totalVenta`, `totalVentaMinor`, `medioPago`, `paymentSelection[]`, `operatorId`, `createdAt`, `status`, `sourceType`, `currency`, `traceId`, `requestFingerprint`, `_id` | Es una transacción del TPV propio; no cubre automáticamente todos los pedidos web históricos ni pagos Wix anteriores |
| Wix eCommerce Orders / Order Transactions (`eCommerce/Orders`, `Stores/Orders`) | ID/número de pedido, buyer/billing info, líneas, totales, estado de pago, transacciones y reembolsos | Son fuentes WIX_APP/API; hay que conservar la respuesta fuente y sus IDs/versiones; no todas las órdenes históricas están conciliadas con los ledgers propios |
| Wix Bookings V2 (`Bookings/*` APIs) | bookingId, serviceId, resourceId, horario, estado, participante/contacto y pago según objeto | `CitasF2` es proyección propia; no sustituye el evento original Bookings |
| `ServiciosCatalogo` / `ComplementosCatalogo` (NATIVE) y Catalog V3 | SKU/ID, nombre, precio, moneda, tipo impositivo, taxIncluded, naturaleza y clasificación | El catálogo define la configuración comercial/fiscal; no acredita por sí mismo el tratamiento fiscal legal aplicado a una operación concreta |
| `MapaStaff` (NATIVE) | `taxId`, `legalName`, `address`, `contactAddress`, `recordType`, `thirdPartyType`, `resourceId`, `memberId`, `staffMemberId`, configuración SIF | Datos maestros y administrativos; deben validarse y mantenerse vigentes. No es fuente de pagos ni de facturas de proveedor |

## 4. `LibroAsientosContablesDetalle`: esquema frente a escritor real

El esquema live tiene 103 campos, pero `accountingLedger.js::appendAccountingEntry` declara expresamente que **no está habilitado el mapeo automático de cuentas PGC** y exige líneas de cuenta/debe/haber suministradas por el caller. El escritor crea una fila por línea con este subconjunto:

`_id`, `journalEntryId`, `recordTimestamp`, `operationDescription`, `sequenceNumber`, `movementType`, `recordSource`, `documentId`, `fechaOperacion`, `fiscalPeriod`, `amount`, `accountingAmount`, `accountingSign`, `desgloseDetallado.accountCode`, `desgloseDetallado.debitAmount`, `desgloseDetallado.creditAmount`, `desgloseDetallado.cashMovementId`, `previousRecordHash`, `hash`, `traceId`, `_createdDate`.

Correspondencia del escritor:

| Campo de asiento | Fuente/homólogo | Estado |
|---|---|---|
| `documentId` | `_id` de `MovimientosCaja` u otro documento origen expresamente identificado | DIRECTO |
| `cashMovementId` | `MovimientosCaja._id` | DIRECTO, opcional |
| `fechaOperacion` | `MovimientosCaja.fechaOperacion` / fecha del documento soporte | DIRECTO |
| `fiscalPeriod` | Mes de `fechaOperacion` | DERIVADO |
| `movementType` | `MovimientosCaja.movementType` / tipo de operación documentado | DIRECTO |
| `recordSource` | Sistema/colección de origen declarados por caller | CONFIG |
| `operationDescription` | Descripción del documento/operación fuente | DIRECTO/MANUAL |
| `journalEntryId` | Identificador determinista de asiento generado por caller | DERIVADO |
| `sequenceNumber` | Orden de líneas dentro del asiento | DERIVADO |
| `accountCode` | Regla de imputación PGC aprobada por profesional | MANUAL/CONFIG | **No hay mapeo automático aprobado** |
| `debitAmount`, `creditAmount` | Importe de la operación y regla PGC aprobada | DERIVADO/MANUAL | Caller debe aportar líneas equilibradas; no se infieren cuentas |
| `amount`, `accountingAmount`, `accountingSign` | Calculados desde debe/haber | DERIVADO |
| `previousRecordHash`, `hash` | Cadena interna del libro | DERIVADO |
| `traceId`, `recordTimestamp`, `_createdDate` | Backend Wix | NO ES CAMPO DE NEGOCIO |

Los otros campos del esquema (datos laborales, IVA, retenciones, terceros, factura, firma, CSV AEAT, QR, sistema informático, usuario aprobador, etc.) **no los escribe este writer**. Algunos podrían tener fuente en `MovimientosCaja`, `MapaStaff` o `RegistrosHorariosStaff`, pero no se debe considerar que están registrados en el libro contable mientras no exista un proyector explícito, probado y reconciliado.

## 5. `HistoricoCierresZ` y `CajaActual`

| Campo destino | Fuente Wix | Tipo | Brecha/condición |
|---|---|---|---|
| `closeDate`, `operationDate`, `workDate`, `closedAt`, `timeZone` | Fecha de cierre, sesión `CajaActual`, zona `Europe/Madrid` y movimientos incluidos | DIRECTO/DERIVADO | Debe distinguir fecha de cierre de fecha de operación y conservar la zona |
| `totalCash`, `totalCard`, `totalBizum`, `totalOnline`, `totalTaxBase`, `totalTaxAmount`, `totalRefunds`, `grossSalesTotal`, `netTaxableAmount`, `netTaxAmount`, `totalOperations`, `totalAdjustments`, `totalesMedioPago`, `taxTypeBreakdown`, `movementTypeBreakdown` | Agregación reconciliada de `MovimientosCaja` y pagos confirmados/TPV | DERIVADO | Requiere conciliación por secuencia, estado de pago y devoluciones; no sumar pedidos y movimientos duplicados |
| `startSequence`, `endSequence`, `startRecordHash`, `endRecordHash`, `closingHash`, `isIntegrityVerified`, `verifiedAt` | Ledger de `MovimientosCaja` | DERIVADO | Verificar continuidad y hashes antes de cierre |
| `closedBy`, `approverUser`, `traceId`, `recordDomain`, `closingSource`, `closingStatus` | Identidad autenticada, sistema y contexto de cierre | DIRECTO/CONFIG | `recordDomain` sin valor canónico aprobado; writer/cron bloqueado |
| `estadoEnvioAEAT`, `sentTo`, `sentAt`, `packageStatus`, `packageVersion` | Outbox/respuesta AEAT o paquete gestoría | EXTERNO/DERIVADO | No equivalen a que un cierre Z sea enviado/aceptado por AEAT |
| `sku`, `wixProductId`, `stockQuantity`, `unitCost`, `stockValue`, `cuentaContable`, `inventoryClosingId` | Wix Catalog V3 Inventory/Stores InventoryItems y coste documentado | DIRECTO/EXTERNO | Coste unitario y cuenta contable no siempre están en Wix; requieren fuente de compras/valoración y criterio PGC |

`CajaActual` es una proyección de sesión y saldo; no es el ledger histórico. `HistoricoCierresZ` conserva el cierre, pero el escritor está bloqueado por política hasta completar identidad `recordDomain`, configuración y pruebas.

## 6. AEAT: destino propuesto pero no provisionado

El contrato `docs/integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md` define `AeatFiscalLedger` y `AeatFiscalOutbox`; la lectura live del catálogo no encuentra ninguna de las dos. `MovimientosCaja` no debe tratarse como sustituto automático del ledger AEAT separado.

| Campo propuesto `AeatFiscalLedger` | Fuente/homólogo | Tipo |
|---|---|---|
| `environment` | Política de despliegue (`TEST_EXTERNAL`/producción) | CONFIG; no dato Wix de operación |
| `recordType` | Evento fiscal alta/anulación derivado del writer y de la operación legal | DERIVADO |
| `sequenceNumber` | Secuencia fiscal bajo lock | DERIVADO |
| `transactionId` | `TransaccionesTPV._id`, order transaction o ID estable del evento económico | DIRECTO |
| `numSerie` | `MovimientosCaja.numSerieFactura` / serie del emisor | DIRECTO/CONFIG |
| `ledgerRecordId` | ID determinista enlazado al registro fiscal | DERIVADO |
| `previousRecordHash`, `recordHash` | Campos oficiales de encadenamiento, calculados con el contrato AEAT versionado | DERIVADO |
| `snapshotHash`, `payloadHash` | Snapshot fiscal y XML exacto serializado | DERIVADO |
| `snapshot` | Copia inmutable del hecho fiscal + datos de factura/tercero/IVA desde fuentes autorizadas | DERIVADO |
| `aeatHashFields` | Subconjunto canónico exigido por especificación AEAT | DERIVADO |
| `payloadXml` | Builder XML usando el esquema AEAT fijado | DERIVADO; no es un campo de origen Wix |
| `generatedAt`, `createdAt`, `traceId` | Backend Wix/CMS | NO ES CAMPO DE NEGOCIO |

| Campo propuesto `AeatFiscalOutbox` | Fuente/homólogo | Tipo |
|---|---|---|
| `ledgerRecordId`, `transactionId`, `numSerie`, `payloadHash` | Registro correspondiente de `AeatFiscalLedger` | DIRECTO |
| `deliveryStatus`, `deliveryAttempts`, `retryCount`, `nextAttemptAt`, `lastAttemptAt`, `lastErrorCode` | Worker/puente de transporte | DERIVADO técnico |
| `consultationStatus` | Consulta de estado a AEAT | EXTERNO |
| `aeatResponseGatewayJobId`, `aeatResponseTransportStatus` | Gateway/worker externo | EXTERNO técnico |
| `aeatResponseStatus`, `aeatResponseSummary`, `CSV` | Respuesta validada de AEAT | EXTERNO; nunca se inventa desde Wix |
| `createdAt`, `traceId` | Backend Wix | NO ES CAMPO DE NEGOCIO |

**Brecha:** la provisión CMS, los índices únicos, permisos ADMIN/backend, hooks y prueba read-back no se han aplicado. El esquema propuesto puede transportar snapshot/XML y respuesta, pero la cobertura debe validarse contra la versión exacta de XSD/algoritmo AEAT y los casos de factura aplicables antes de afirmar suficiencia.

## 7. Jornada laboral: campos existentes, captura bloqueada

`RegistrosHorariosStaff` tiene campos adecuados para `resourceId`, `memberId`, `recordId`, `clockEventType`, `recordType`, `source`, `recordedAt`, `workDate`, `dayKey`, `monthKey`, `timeZone`, `clockInAt`, `clockOutAt`, pausas, ajustes, actor, dispositivo, hash, firma, versión y trazabilidad.

Fuentes: identidad autenticada Wix Member (`memberId`), recurso de Wix Bookings/Staff (`resourceId`), contexto `MapaStaff`, acción del usuario `registrarFichaje`, reloj del backend y zona `Europe/Madrid`. El web method construye el registro y firma/hash, pero devuelve `CLOCKING_WRITES_DISABLED` mientras `STAFF_CLOCKING_CONFIG.WRITES_ENABLED` no sea true. La consulta live `consistentRead` confirma 0 registros. Por tanto no existe cobertura operativa acreditada de inicio/fin diarios pese a que el esquema sí contiene los campos.

Los campos `deviceIpAddress`, `signature`, `recordHash`, `previousRecordHash`, `registeredBy`, `approvedByUserId`, `adjustmentReason` y `meta` son de captura/seguridad y no proceden automáticamente de Wix Bookings; requieren captura autorizada y controles de privacidad. No activar biometría por inferencia.

## 8. Requisitos legales contrastados y correspondencia

### Facturas emitidas

El artículo 6 del RD 1619/2012 exige, según el tipo de factura y supuestos aplicables, número/serie correlativo, fecha de expedición, identificación y NIF de emisor/destinatario cuando proceda, domicilios, descripción, datos de base imponible/precio/descuentos, tipo y cuota de IVA, fecha de operación si distinta y menciones de exención, inversión del sujeto pasivo, regímenes especiales o facturación por tercero cuando proceda.

| Requisito | Campo(s) destino | Fuente Wix acreditada | Estado |
|---|---|---|---|
| Número/serie correlativa | `numSerieFactura`, `sequenceNumber` | Secuenciador del writer, no Wix Orders | PARCIAL; falta prueba de series por tipo/rectificativa |
| Fecha expedición | `fechaExpedicionFactura` | Reloj del writer/documento de factura | PARCIAL; falta factura emitida y E2E |
| Emisor: nombre/NIF/domicilio | `issuerLegalName`, `nifEmisor`, `sistemaInformatico`/config | `MapaStaff` CONFIG_SISTEMA_FISCAL propuesto | BLOQUEADO si no existe singleton completo; dirección fiscal estructurada debe confirmarse |
| Destinatario: nombre/NIF/domicilio | `recipientLegalName`, `nifDestinatario`, `recipientAddress` | Wix Order billing/checkout/contact o `MapaStaff` tercero validado | PARCIAL; no es universal NIF, falta fuente estructurada obligatoria por caso |
| Descripción, precio unitario, cantidad, descuento | `lineItems`, `operationDescription`, `desgloseDetallado` | `TransaccionesTPV.lineas[]`, Wix Order lineItems, Catalog V3 | PARCIAL; validar subcampos y conservar datos por línea |
| Base, tipo y cuota por operación | `taxBase`, `tipoImpositivo`, `taxAmount`, `payloadFiscal` | cálculo fiscal Wix por línea y catálogo | PARCIAL; necesita desglose y conciliación de redondeos |
| Fecha operación/anticipo | `fechaOperacion`, `linkedAdvanceId`, `vatAccrualStatus` | Booking/Order/TPV y evento anticipo | PARCIAL; fuente/fecha de anticipo depende de cada caso |
| Exención, no sujeción, ISP, criterio caja y regímenes | `operacionExenta`, `nonSubjectReason`, `inversionSujetoPasivo`, `cashBasisRegime`, `claveRegimen`, `calificacionOperacion` | Catálogo/configuración y documentos justificativos | PARCIAL; requiere decisión fiscal por supuesto |
| Rectificativa | `tipoRectificativa`, `previousInvoiceId`, `previousInvoiceNumber`, `previousInvoiceIssueDate`, `correctionReason`, `correctionAmount` | Registro/factura original + causa documentada | PARCIAL; no puede generarse solo con una venta actual |

### VeriFactu / sistema de facturación

El RD 1007/2023 exige integridad, conservación, accesibilidad, legibilidad, trazabilidad e inalterabilidad; generación automática del registro de alta al expedir factura; encadenamiento, fecha/hora de registro, huella y firma electrónica, registro de eventos y capacidad de exportación segura. La cobertura no se demuestra con tener campos `hash` y `digitalSignature`: hacen falta algoritmos exactos, eventos, estados, declaración responsable, XSD/validación, runtime y pruebas de extremo a extremo.

| Requisito | Destino/código | Fuente | Estado |
|---|---|---|---|
| Alta/anulación y secuencia | `recordType`, `sequenceNumber`, ledger | Writer fiscal y evento de factura | CMS AEAT ausente |
| Encadenamiento y hash | `previousRecordHash`, `recordHash` / hash AEAT | Registro fiscal anterior + campos canónicos | Hay hash interno y código AEAT separado; no asumir equivalencia |
| Firma electrónica | `digitalSignature`, `signatureAlgorithm` | Certificado/servicio de firma y payload | No se acredita firma de producción ni certificado operativo |
| Registro de eventos | `ControlOperativo`, `RegistroIntegracion` y diseño de eventos | Eventos Wix/acciones del sistema | No se ha demostrado el registro de eventos normativo completo |
| Remisión/acuse/CSV | Outbox y resumen respuesta | AEAT externa | Outbox CMS ausente; sin aceptación real |
| Conservación/exportación | SharePoint biblioteca fiscal y copias legibles | Wix como origen; SharePoint como custodia | Transporte Graph y ACL aún no cerrados |

### Jornada

El art. 34.9 del Estatuto de los Trabajadores (introducido por RDL 8/2019) exige registro diario con hora concreta de inicio y finalización por persona trabajadora, conservación durante cuatro años y disponibilidad a trabajadores, representantes e Inspección. El esquema tiene campos, pero el writer deshabilitado y cero registros impiden acreditar cumplimiento.

### Contabilidad y conservación

El Código de Comercio, arts. 28–30, exige libro diario, inventarios/cuentas anuales, claridad y orden cronológico, y conservación de libros, correspondencia, documentación y justificantes durante seis años desde el último asiento. La tabla de asientos existente no basta: falta el plan/reglas PGC aprobados, cobertura de compras/gastos/bancos/activos y conciliación de asientos equilibrados con documentos fuente.

## 9. Gaps de fuente Wix que impiden cobertura completa

1. **Facturas recibidas/proveedores:** no se ha identificado una colección/writer Wix que capture el documento original de proveedor, su NIF/serie/fecha, bases, IVA soportado, retenciones, vencimientos y pagos. Requiere carga documental estructurada o integración externa; no se puede generar desde ventas TPV.
2. **Gastos, bancos y conciliación:** `bankReconciliationReference` es un campo, no una fuente bancaria. No se ha acreditado feed de extractos, movimientos bancarios ni matching PSP.
3. **Datos fiscales del emisor:** `MapaStaff` contiene campos, pero el writer exige un único `CONFIG_SISTEMA_FISCAL` completo y validado. La existencia de campos no demuestra que el registro esté presente ni vigente.
4. **Datos fiscales de clientes:** Wix Orders/Checkout/Contacts puede contener datos de facturación, pero no todos los clientes tienen NIF obligatorio; faltan reglas por tipo de factura y validación de dirección/país/ID fiscal.
5. **AEAT:** las dos colecciones destino faltan en Wix; tampoco hay respuesta AEAT real, CSV aceptado ni transporte certificado.
6. **Asientos PGC:** no hay reglas automáticas aprobadas. `accountCode`, debe/haber y contrapartidas se entregan al writer; el esquema no puede suplir el juicio contable.
7. **Jornada:** writer bloqueado y sin registros; no hay fuente alternativa para demostrar fichajes diarios persistidos.
8. **Inventario y coste:** Wix Catalog V3 aporta stock/cantidad y producto; el coste histórico, valoración y cuenta contable requieren compras y reglas de valoración que no están acreditadas.
9. **Wix Invoices:** la app está instalada, pero la auditoría previa confirma que no existe writer TPV ni prueba de emisión ni compatibilidad fiscal española. No contarla como fuente hasta integrar y probar.
10. **Histórico Wix:** pedidos/pagos históricos no reconciliados con `TransaccionesTPV`/`MovimientosCaja` no deben importarse ni compensarse automáticamente; cada uno necesita clasificación y evidencia.

## 10. Acciones P0/P1 recomendadas

| Prioridad | Acción | Condición de aceptación |
|---|---|---|
| P0 | Provisionar `AeatFiscalLedger` y `AeatFiscalOutbox` en CMS con índices únicos, permisos backend y hooks | GET esquema confirma campos/tipos/índices/permisos; test insert/read-back solo en sandbox |
| P0 | Completar y validar `MapaStaff.CONFIG_SISTEMA_FISCAL` | Singleton único, datos contrastados con documentación fiscal, no secretos |
| P0 | Formalizar JSON Schema versionados para `payloadFiscal`, `lineItems`, `desgloseDetallado`, `recipientAddress`, `sistemaInformatico` | Todos los subcampos AEAT aplicables mapeados; no claves libres ni campos omitidos |
| P0 | Matriz de productores por cada flujo Wix (Bookings, eCommerce, TPV, devoluciones, facturas, caja) | Cada evento tiene writer real, payload fuente, ID estable, revision y prueba runtime |
| P1 | Crear ingestión de facturas recibidas/proveedores y documentos fuente | Archivo original, metadatos y datos fiscales reconciliados |
| P1 | Diseñar/importar extractos y conciliación bancaria/PSP | Fuente externa autorizada y correspondencia 1:1 con pagos y documentos |
| P1 | Aprobar reglas PGC con gestoría y activar proyector contable solo después | Catálogo de cuentas, reglas por evento, debe=haber, pruebas de asientos y reversión append-only |
| P1 | Resolver `recordDomain`/configuración de cierre Z y activar writer laboral solo tras pruebas | Gates de seguridad y concurrencia; fichajes de prueba con read-back |
| P1 | Cerrar entrega SharePoint raw con ACL y hash | ACL aisladas, ruta allowlist, read-back y reconciliación por eventId/hash |

## 11. Decisión de seguridad

Esta auditoría no cambia colecciones, campos, índices, permisos, registros, automatizaciones, secretos, Wix Runtime ni SharePoint. No habilitar producción, escritores fiscales, cierres Z, jornada o AEAT por el hecho de completar esta matriz. Los huecos se resuelven con nuevas fuentes/eventos o captura externa documentada; nunca rellenando datos ausentes con valores supuestos.

## 12. Fuentes normativas consultadas

- RD 1619/2012, art. 6, Reglamento de obligaciones de facturación: https://www.boe.es/eli/es/rd/2012/11/30/1619/con/20260331
- RD 1007/2023, requisitos de los sistemas informáticos de facturación, arts. 8–13: https://www.boe.es/eli/es/rd/2023/12/05/1007/con
- RDL 8/2019, art. 10 (registro diario de jornada, conservación y disponibilidad): https://www.boe.es/eli/es/rdl/2019/03/08/8/con
- Código de Comercio, arts. 28–30: https://www.boe.es/eli/es/rd/1885/08/22/(1)

## 13. Archivos y contratos de implementación revisados

- `docs/integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md`
- `docs/ESQUEMA_CMS.md` (diccionario histórico; prevalece la lectura live 2026-12-11)
- `src/backend/eventLog.js`
- `src/backend/accountingLedger.js`
- `src/backend/horario.web.js`
- `src/backend/tpv/tpvVentas.web.js`
- `src/backend/data.js`, `src/backend/dataAccessPolicy.js`, `src/backend/validation.js`
- `docs/audits/2026-12-06-tpv-wix-apps-cms-audit.md`
- `docs/archive/2026-11/qa/2026-11-20-cms-insert-contract-audit.md`
## 14. Apéndice de cobertura exacta del esquema de 103 campos del libro contable

El siguiente inventario evita interpretar que los 103 campos se rellenan porque estén declarados. La clasificación se refiere al writer `appendAccountingEntry` inspeccionado; otros productores solo se considerarán acreditados cuando se localicen y prueben.

**Persistidos por `appendAccountingEntry`:**

`_id`, `journalEntryId`, `recordTimestamp`, `operationDescription`, `sequenceNumber`, `movementType`, `recordSource`, `documentId`, `fechaOperacion`, `fiscalPeriod`, `amount`, `accountingAmount`, `accountingSign`, `desgloseDetallado`, `previousRecordHash`, `hash`, `traceId`, `_createdDate`.

**Dentro de `desgloseDetallado`:** `accountCode`, `debitAmount`, `creditAmount`, `cashMovementId`.

**Declarados en el esquema, pero no escritos por este writer:**

`resourceId`, `recordNature`, `workDate`, `memberId`, `laborRecordId`, `fechaEnvioAEAT`, `auditEventId`, `transactionId`, `orderId`, `bookingId`, `linkedBookingIds`, `refundId`, `linkedAdvanceId`, `incidentId`, `staffResourceId`, `catalogId`, `thirdPartyId`, `pairToken`, `giftCardId`, `giftCardOperation`, `serviceIdRedeemed`, `generationTimestamp`, `fechaExpedicionFactura`, `confirmedAt`, `closedAt`, `schemaVersion`, `eventType`, `paymentMethod`, `channelType`, `totalAmount`, `taxBase`, `taxAmount`, `tipoImpositivo`, `correctionAmount`, `correctionReason`, `surchargeRate`, `surchargeAmount`, `withholdingBase`, `IRPFWithholdingRate`, `IRPFWithholdingAmount`, `lineItems`, `bankReconciliationReference`, `projectionStatus`, `NIFEmisor`, `issuerLegalName`, `issuerThirdPartyTaxId`, `thirdPartyLegalName`, `issuedByThirdPartyOrRecipient`, `NIFDestinatario`, `recipientLegalName`, `recipientAddress`, `isB2B`, `tipoFactura`, `numSerieFactura`, `claveRegimen`, `calificacionOperacion`, `fiscalRole`, `operacionExenta`, `article20Exempt`, `cashBasisRegime`, `nonSubjectReason`, `tipoRectificativa`, `previousInvoiceId`, `previousInvoiceNumber`, `previousInvoiceIssueDate`, `inversionSujetoPasivo`, `payloadFiscal`, `payloadAEAT`, `sistemaInformatico`, `estadoEnvioAEAT`, `csvAEAT`, `verificationQR`, `digitalSignature`, `signatureAlgorithm`, `hashAlgorithm`, `createdByUserId`, `confirmedByUserId`, `authorizedByUserId`, `reviewedByUserId`, `approvedByUserId`, `correctionRequestedBy`, `userRole`, `payee`, `documentType`, `_updatedDate`, `_owner`.

El campo `totalAmount` y el desglose de impuestos pueden existir en el documento fuente `MovimientosCaja`, pero no se copian al asiento por el writer actual; solo se guarda el importe de la línea contable calculado desde debe/haber. Por tanto no se debe usar el libro de asientos actual como sustituto del registro de facturas ni del libro registro de IVA.

## 15. Apéndice de cobertura del escritor fiscal `registrarEventoEconomico`

El writer fiscal construye un documento `MovimientosCaja` con un subconjunto explícito de campos, no con todos los 119 campos físicos. Los campos que construye directamente o deriva en `baseMovement`/`doc` son:

`sequenceNumber`, `numSerieFactura`, `fechaExpedicionFactura`, `fechaOperacion`, `fiscalPeriod`, `movementType`, `eventType`, `paymentMethod`, `channelType`, `amount`, `totalAmount`, `accountingAmount`, `taxBase`, `taxAmount`, `tipoImpositivo`, `surchargeRate`, `surchargeAmount`, `irpfWithholdingAmount`, `irpfWithholdingRate`, `withholdingBase`, `fiscalRole`, `operationDescription`, `tipoFactura`, `tipoRectificativa`, `correctionReason`, `previousInvoiceId`, `previousInvoiceNumber`, `previousInvoiceIssueDate`, `issuerInvoiceNumber`, `correctionAmount`, `nifEmisor`, `issuerLegalName`, `nifDestinatario`, `recipientLegalName`, `recipientAddress`, `isB2B`, `issuedByThirdPartyOrRecipient`, `thirdPartyLegalName`, `issuerThirdPartyTaxId`, `nonSubjectReason`, `inversionSujetoPasivo`, `claveRegimen`, `calificacionOperacion`, `operacionExenta`, `cashBasisRegime`, `article20Exempt`, `linkedAdvanceId`, `vatAccrualStatus`, `bankReconciliationReference`, `resourceId`, `staffResourceId`, `linkedBookingIds`, `transactionId`, `orderId`, `refundId`, `pairToken`, `thirdPartyId`, `catalogId`, `schemaVersion`, `recordSource`, `lineItems`, `hash`, `previousRecordHash`, `recordTimestamp`, `generationTimestamp`, `desgloseDetallado`, `payloadFiscal`, `projectionStatus`, `traceId`, `_createdDate`.

**Importante:** algunos campos de entrada proceden del caller o del catálogo, no de una fuente Wix garantizada por el writer. En particular NIF/domicilio del destinatario, serie/número de factura, fecha de operación, motivos de rectificación, clasificación fiscal y retenciones necesitan evidencia o reglas externas cuando apliquen. La presencia del campo en el objeto `doc` no demuestra que la fuente de origen lo haya aportado correctamente.