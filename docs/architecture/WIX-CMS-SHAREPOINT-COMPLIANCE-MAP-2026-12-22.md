> **RECTIFICACIÓN VINCULANTE 2026-12-22 — precedencia arquitectónica:** el contrato [WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22](WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md) es la fuente de diseño vigente. Wix persiste los hechos y el backend Wix/Graph es el único writer operativo de documentos/libros. Power Automate se limita a observación, alertas y conciliación; no extrae ni escribe registros originales, no actualiza libros y no escribe en Wix. No crear un segundo ledger RAW/outbox de negocio. Las descripciones PA como writer del cuerpo de este documento quedan supersedidas y no son instrucciones ejecutables. Mantener RELEASE NO-GO y gates de activación.

# Wix CMS → SharePoint: inventario vivo y plan de cumplimiento
**Corte:** 2026-12-22  
**Wix Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Repositorio base:** `main` en `767b736e43161a931ddb619535dbdb2c8bcd4080`  
**Biblioteca:** `MarianMadrid_RegistroFiscal`  
**Estado:** inventario y diseño documental; NO acredita extracción, escritura, Excel operativo ni E2E.

## 1. Decisión de arquitectura vigente

1. Wix CMS y las aplicaciones Wix conservan el registro original de cada hecho en su colección/dominio autoritativo.
2. El backend Wix/Graph debe leer esos registros ya persistidos, seleccionar exclusivamente campos autorizados y escribir documentos/libros en SharePoint. Power Automate no extrae ni escribe registros de negocio.
3. No se crea una segunda colección Wix que replique eventos de negocio. `RawSourceOutbox` no es el registro original y su uso como segundo ledger de negocio queda fuera del diseño solicitado por el propietario el 2026-12-22. Sin embargo, la inspección estática de 22-12 encuentra callsites residuales en TPV, Z, reservas, fichajes y eventos eCommerce; el dispatch por defecto falla por ausencia del adaptador atómico y lo absorbe como best-effort. No declarar el wiring retirado hasta eliminarlo en PR técnica.
4. SharePoint es la copia documental/evidencial y la capa de libros de trabajo; nunca es writer de Wix ni autoridad para recalcular operaciones.
5. Cada fila de destino debe conservar como mínimo la identidad de origen: `sourceCollection`, `sourceRecordId`, clave de negocio, fecha de ocurrencia, versión del mapa y referencia al documento fuente. El ID de SharePoint no reemplaza al ID Wix.
6. Los datos no deben transformarse silenciosamente. La conversión de tipo/fecha/decimal para cumplir una plantilla oficial es una proyección declarada; el valor original y su tipo se conservan en el registro Wix.

Esta decisión supersede en lo que se refiere al transporte de negocio los diseños históricos que exigían `RawSourceOutbox` como segundo ledger Wix. No borra la evidencia histórica ni autoriza a eliminar código/colección en esta intervención documental.

## 2. Inventario CMS comprobado

El linaje estático por campo de los dominios críticos se documenta en [WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22](WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22.md) y en el registro JSON v1.4.0. El registro incluye referencias de código heurísticas, no una demostración AST de productor/consumidor. No confundir evidencia a nivel de colección con trazabilidad de cada campo.

Se consultó Wix Data con paginación explícita: 45 colecciones, 16 `NATIVE` y 29 `WIX_APP`. La segunda página devolvió las cinco últimas colecciones. Se contrastaron los identificadores/revisiones con el inventario versionado del 2026-12-17: no se observó deriva de revisión. La definición completa de campos y tipos se conserva en [WIX-CMS-FULL-SCHEMA-INVENTORY-2026-12-17.json](../audits/WIX-CMS-FULL-SCHEMA-INVENTORY-2026-12-17.json): 1.230 campos, 756 en NATIVE y 474 en WIX_APP.

Se consultó el total de registros por colección y hasta tres registros de muestra por colección. La muestra se resumió sin revelar valores personales. Los recuentos son el total informado por Wix en el momento de la consulta; no son un histórico ni prueban que nunca existieran registros.

### 2.1 Colecciones NATIVE: registros actuales

| Colección | Campos inventariados | Registros Wix | Datos que modela / uso de destino |
|---|---:|---:|---|
| `AeatFiscalLedger` | 20 | 0 | Secuencia fiscal, identificadores, hashes, snapshot y XML; ledger fiscal derivado/técnico, no factura fuente. |
| `AeatFiscalOutbox` | 29 | 0 | Estado/reintentos/respuestas de transporte AEAT; auditoría técnica. |
| `CajaActual` | 87 | 0 | Estado/snapshot de caja, apertura, saldo, pagos, último movimiento, ticket y desglose; nunca sustituye al ledger de movimientos. |
| `CitasF2` | 30 | 0 | Proyección CMS reconciliable de reservas (filas de fase F1/F2), servicio/recurso/slot, estado y referencias; Bookings V2 nativo es la autoridad. |
| `ComplementosCatalogo` | 17 | 36 | Catálogo auxiliar: SKU, precio, naturaleza, duración, IVA, régimen y cuenta contable sugerida. No acredita venta. |
| `ConfigRegistroJornada` | 24 | 1 | Política/configuración de fichaje, zona horaria, eventos, descansos, retención y controles. No es registro horario. |
| `ControlOperativo` | 34 | 1 | Idempotencia, locks, rate limits, trazas, estado de operación y payload técnico. No es un hecho económico. |
| `HistoricoCierresZ` | 67 | 0 | Colección Z histórica heredada. No se encontró callsite activo de insert; `verifyNightlyZClosing` la lee. Z v3 se escribe en `MovimientosCaja` y proyecta `CajaActual`. |
| `LibroAsientosContablesDetalle` | 104 | 0 | Writer `appendAccountingEntry` disponible sin caller de negocio localizado; líneas balanceadas y `desgloseDetallado` con accountCode/debitAmount/creditAmount/cashMovementId; sin mapping PGC aprobado. |
| `MapaStaff` | 52 | 7 | Maestro de staff/terceros, roles, recursos e identidad fiscal. Las muestras contienen marcadores placeholder/no verificados; no tratarlas como identidades fiscales confirmadas. |
| `MovimientosCaja` | 118 | 0 | Ledger append-only con dos contratos: `tpvRepository.insertTpvEvent` para TPV v3 y `eventLog.registrarEventoEconomico` para hechos fiscales/económicos. Separar por recordSource/movementType; no asumir todos los campos en todos los eventos. |
| `RawSourceOutbox` | 35 | 0 | Wiring RAW residual; el dispatch por defecto no inyecta adaptador atómico y falla de forma no bloqueante. Job de recuperación cada 2h aún declarado. No es captura fiable ni writer vigente. |
| `RegistroIntegracion` | 21 | 0 | Metadatos de entrega, correlación, hash y reintentos; auditoría técnica, no ledger económico. |
| `RegistrosHorariosStaff` | 48 | 0 | Writer de eventos firmado definido pero deshabilitado (`WRITES_ENABLED=false`, `ADJUSTMENTS_ENABLED=false`); no demuestra registro diario agregado ni exportación laboral. |
| `ServiciosCatalogo` | 43 | 95 | Catálogo de servicios, SKU/precio/IVA, duración F1/F2/exposición, recursos y reglas de reserva. No es una reserva ni una venta. |
| `TransaccionesTPV` | 27 | 0 | Sesión/operador, líneas, subtotal, impuestos, total, selecciones de pago, estado y conciliación; destino de trazabilidad TPV. |

**Brecha crítica:** en esta lectura estaban a cero `CajaActual`, `MovimientosCaja`, `TransaccionesTPV`, `HistoricoCierresZ`, `LibroAsientosContablesDetalle`, `CitasF2`, `RegistrosHorariosStaff`, `AeatFiscalLedger`, `AeatFiscalOutbox`, `RawSourceOutbox` y `RegistroIntegracion`. Esto no demuestra ausencia histórica ni sustituye una auditoría de todos los procesos Wix; sí significa que no hay registros actuales en esas colecciones que permitan demostrar el circuito completo de TPV/caja/Z/contabilidad/laboral en este corte.

### 2.2 Colecciones WIX_APP: registros actuales

Son colecciones administradas por Wix. No se debe cambiar su esquema ni tratarlas como un dump genérico de datos personales. Para cada dominio se debe preferir la API/evento nativo autoritativo de Wix y extraer solo lo que el contrato de destino requiera.

| Colección WIX_APP | Campos inventariados | Registros Wix | Contenido/uso |
|---|---:|---:|---|
| `Blog/Categories` | 11 | 0 | Categorías del blog. |
| `Blog/Posts` | 27 | 2 | Artículos, contenido, autor, publicación, etiquetas y métricas. |
| `Blog/Tags` | 7 | 0 | Etiquetas del blog. |
| `Bookings/Schedule` | 5 | 94 | Horarios/slots de servicios; estructura de agenda. |
| `Bookings/Services` | 20 | 94 | Servicios, duración, precio, moneda, pago y capacidad. |
| `Bookings/Staff` | 3 | 3 | Recursos/staff de Bookings. |
| `CampaignManager/campaigns` | 32 | 1 | Campaña comercial; muestra con estado expired. |
| `CampaignManager/userConfig` | 5 | 1 | Configuración del widget de campañas. |
| `eCommerce/Orders` | 46 | 3 | Pedidos eCommerce, líneas, estado de pago, totales, impuestos, comprador y fulfillment. |
| `Forms/subscribers03` | 6 | 2 | Suscripciones; contiene email, por tanto PII. |
| `Locations/Locations` | 17 | 3 | Ubicaciones, dirección, contacto, estado y zona horaria. |
| `Marketing/Coupons` | 23 | 3 | Cupones, vigencia, tipo, límites y descuentos. |
| `Members/Badges` | 11 | 2 | Insignias y asignación a miembros. |
| `Members/FullData` | 28 | 13 | Perfil completo; incluye campos de contacto y datos personales/sensibles. No exportar por defecto. |
| `Members/PrivateMembersData` | 15 | 13 | Datos privados de miembros, email/teléfonos/estado. No exportar por defecto. |
| `Members/PublicData` | 12 | 9 | Perfil público; no equivale a autorización para copiarlo a SharePoint. |
| `StoreCatalog/Brands` | 6 | 3 | Marcas de catálogo. |
| `StoreCatalog/Categories` | 17 | 3 | Categorías de productos. |
| `StoreCatalog/Info sections` | 9 | 1 | Secciones informativas de productos. |
| `StoreCatalog/Inventory` | 17 | 3 | Inventario de catálogo V3: variante, cantidad, estado, ubicación y producto. |
| `StoreCatalog/Product options & modifiers` | 12 | 3 | Opciones y modificadores. |
| `StoreCatalog/Products` | 42 | 3 | Productos catálogo V3, visibilidad, variantes, medios e inventario relacionado. |
| `StoreCatalog/Ribbons` | 6 | 3 | Etiquetas/ribbons de catálogo. |
| `StoreCatalog/Variants` | 16 | 3 | Variantes V3, SKU, precio, opciones, dimensiones y estado de inventario. |
| `Stores/Collections` | 5 | 15 | Colecciones comerciales de productos. |
| `Stores/InventoryItems` | 6 | 24 | Artículos de inventario legacy, producto, variantes y control de cantidad. |
| `Stores/Orders` | 23 | 1 | Pedido de tienda; la muestra indica estado de pago PAID y fulfillment FULFILLED. No sustituye a la API de pedidos/pagos. |
| `Stores/Products` | 35 | 24 | Productos, SKU, precio, stock, moneda, descuento y variantes. |
| `Stores/Variants` | 12 | 30 | Variantes legacy, SKU, stock y producto. |

**Lectura de los datos:** los dominios con mayor volumen actual son agenda/servicios (94/94), catálogo de servicios (95), staff/terceros (7), productos/stock (24/24/30 en las colecciones legacy), y pedidos (3 eCommerce + 1 Stores). Los ledgers propios de TPV/caja/fiscal/contabilidad/laboral están vacíos en el corte. Las colecciones Members/Forms/Locations incluyen PII; solo deben suministrar referencias minimizadas cuando la finalidad y permisos estén aprobados.

## 3. Auditoría de la matriz existente en GitHub

### 3.1 Resultado

- `docs/audits/WIX-CMS-FULL-SCHEMA-INVENTORY-2026-12-17.json`: 45 colecciones y 1.230 campos; sigue alineado por revisión de colección con la lectura live del 2026-12-22.
- `docs/audits/WIX-SHAREPOINT-FIELD-MAP-2026-12-17.json`: 16 colecciones NATIVE y 756 campos. La comprobación programática confirma que cada campo de esas 16 colecciones está enumerado una vez, sin campos ausentes ni desconocidos respecto al inventario.
- Las 29 colecciones WIX_APP (474 campos) no tienen una matriz campo-a-destino. Esto es deliberado en parte porque son colecciones administradas por Wix: el contrato debe apuntar a APIs/eventos nativos, no exportar indiscriminadamente su contenido.
- La matriz actual asigna principalmente `payload.<sourceField>` dentro de un envelope y una ruta de carpeta. **No es una matriz de Excel**: no identifica para cada dato el nombre exacto de libro, hoja, columna AEAT/PGC, transformación permitida, obligatoriedad legal, origen Wix y regla de privacidad.
- Por tanto, el estado correcto es: **inventario físico completo; mapeo NATIVE a envelope completo; mapeo legal Wix→Excel/hoja/columna incompleto; WIX_APP→destino incompleto; transporte/Power Automate no acreditado**.

### 3.2 Writer contable, estructura anidada y mapping PGC pendiente

`accountingLedger.js::appendAccountingEntry` genera líneas balanceadas y escribe `desgloseDetallado.accountCode`, `debitAmount`, `creditAmount` y `cashMovementId`. `validation.js::assertAccountingLedgerRecord` exige esos subcampos y valida la igualdad entre importe, debe/haber y signo. El inventario CMS plano solo registra `desgloseDetallado` como OBJECT, por lo que su subesquema debe documentarse aparte. La inspección estática no encontró caller de negocio del writer fuera de pruebas offline. No existe mapping automático aprobado de ventas/movimientos a cuentas PGC ni plan de cuentas confirmado. Por tanto, el writer disponible no demuestra un Libro Diario completo ni habilita asientos automáticos.

### 3.3 Fuentes documentales que no existen como colección Wix acreditada

- No se ha identificado una colección NATIVE específica de facturas recibidas de proveedores ni una fuente Wix que contenga los bytes originales de esas facturas.
- No se ha identificado una colección NATIVE específica de factura emitida. Los campos fiscales repartidos entre `MovimientosCaja` y `LibroAsientosContablesDetalle` son metadatos/proyecciones; no demuestran que exista el documento original de factura.
- No hay un ledger de movimientos de inventario propio identificado. Las colecciones Wix Stores muestran catálogo/stock, pero una cantidad disponible o snapshot no acredita el historial completo de entradas, salidas, ajustes, coste y valoración.
- Los pedidos, cobros, devoluciones y reservas se deben obtener de sus dominios/API Wix autoritativos. No equiparar pedido, venta, pago, devolución, factura, movimiento de caja y asiento contable.

## 4. Estado físico de la biblioteca SharePoint

Sitio: `/sites/MarianMadridCumplimiento`. Biblioteca canónica: `MarianMadrid_RegistroFiscal`. La lectura fue GET-only.

| Raíz física | Contenido observado | Evaluación |
|---|---|---|
| `01_Facturacion_Emitida` | `2026/10/Facturas_Completas_F1` y `Tickets_Simplificados_F2` | Estructura creada; subcarpetas sin documentos. |
| `02_Facturacion_Recibida_Proveedores` | `2026/10/Albaranes_Recepcion` y `Facturas_Proveedor` | Estructura creada; sin documentos. |
| `03_Cierres_Z_Diarios` | `2026/10` | Vacía; no hay cierre Z físico observado. |
| `04_Libros_Registro_AEAT` | `Libros_Bienes_Inversion`, `Libros_Facturas_Expedidas`, `Libros_Facturas_Recibidas` | Las tres carpetas existen y están vacías. |
| `05_Paquetes_Gestoria_Trimestral` | `2026-T4/Acuse_Envio_AEAT`, `Mayor_Contable`, `Resumen_IVA_IRPF` | Subcarpetas existen y están vacías. |
| `06_Inventario_y_Stock` | `03_Fuentes_Atomicas_Raw/Movimientos_Fuente/2026/12`, `Actas_Ajuste_Recuento`, `Cierres_Inventario_Anual` | Estructura presente; no se observan movimientos/actas/cierres. |
| `07_Laboral_RD8_2019` | `01_Fuentes_Atomicas_Raw` y `2026/Registros_Horarios_Mensuales` | Estructura presente; no se acreditó registro laboral exportado. |
| `08_Auditoria_y_Trazabilidad` | Subárbol RAW con ocho dominios, ADRs, alertas, logs y ficheros SIM/QA | Hay artefactos de simulación y probes; no son registros de negocio ni libros oficiales. |

No se localizaron libros XLSX en las carpetas examinadas ni en la búsqueda previa de archivos Excel. No se afirma que la biblioteca completa carezca de XLSX sin un barrido recursivo exhaustivo. La mera existencia de carpetas no prueba que exista un libro, una tabla, un flujo, una ACL de aplicación ni una escritura.

## 5. Diseño de destino normativo y Excel

### 5.1 AEAT — IVA e IRPF

La AEAT publicó las especificaciones 2025-2026 del formato electrónico común de Libros Registro, versión 18.02.2026. Para contribuyentes no obligados al SII, los libros pueden requerirse en XLSX y el formato también alimenta servicios de importación. La AEAT distingue:
- IVA: hoja `EXPEDIDAS`, hoja `RECIBIDAS` y, cuando proceda, `BIENES-INVERSIÓN`.
- IRPF estimación directa: `INGRESOS`, `GASTOS` y, cuando proceda, `BIENES-INVERSIÓN`.
- Libro conjunto: `EXPEDIDAS_INGRESOS`, `RECIBIDAS_GASTOS` y, cuando proceda, `BIENES-INVERSIÓN`.

El fichero debe seguir el diseño XLSX y nombres de hoja de AEAT. No crear un XLSX artesanal incompatible ni asumir que la plantilla común es aplicable a quien esté obligado al SII. La importación Pre303/Renta WEB consultada admite XLSX de hasta 4 MB y libros acumulados desde 1 de enero hasta fin del periodo, sin fraccionar el libro por trimestre. Los paquetes trimestrales de gestoría no sustituyen el libro YTD. El nombre de importación concatena ejercicio, NIF, tipo C/D/T y nombre/razón social en el orden oficial; NIF solo en exportación restringida. Usar el validador AEAT y volver a comprobar la plantilla del ejercicio. El propietario confirma el 2026-12-22 que Marian Madrid tributa como persona física en IRPF. Sigue pendiente confirmar con la gestoría si la actividad está en estimación directa simplificada, estimación directa normal o estimación objetiva/módulos y el régimen de IVA; la forma jurídica por sí sola no determina los libros aplicables. La biblioteca debe conservar el dato fuente de forma neutral y permitir generar la plantilla oficial correspondiente sin rehacer ni perder registros.

**Propuesta de almacenamiento:** un libro canónico por ejercicio y régimen en `04_Libros_Registro_AEAT/AAAA`, conservando exactamente las hojas/códigos de la plantilla oficial vigente. Las subcarpetas actuales pueden mantenerse como clasificación documental, pero no se deben generar copias divergentes del mismo libro. Los documentos originales de facturas permanecen en 01/02; el libro AEAT es un índice/registro derivado.

**Campos de salida que deben mapearse a origen Wix o a documento proveedor:**

| Hoja/registro | Dato de destino requerido | Origen Wix candidato actual | Estado |
|---|---|---|---|
| EXPEDIDAS | Número/serie, fecha expedición, fecha operación, destinatario y NIF cuando proceda, base por tipo, tipo IVA, cuota, tipo de factura/rectificativa, régimen y referencias | `MovimientosCaja.numSerieFactura`, `fechaExpedicionFactura`, `fechaOperacion`, `NIFDestinatario`, `recipientLegalName`, `taxBase`/`baseImponibleOImporteNoSujeto`, `tipoImpositivo`, `taxAmount`, `tipoFactura`, `tipoRectificativa`, `claveRegimen`, `previousInvoiceNumber`; contraste con `LibroAsientosContablesDetalle` y documento Wix Invoices | Campos candidatos existen; colección de movimientos está a 0 y documento original no comprobado. No exportar hasta read-back y conciliación. |
| RECIBIDAS | Número/serie proveedor, fecha expedición/operación, razón social/NIF emisor, base, tipo, cuota soportada/deducible, fecha recepción/registro y, si aplica, pagos RECC | No hay colección Wix NATIVE de factura recibida. `LibroAsientosContablesDetalle` tiene campos de tercero e impuestos, pero no prueba el documento proveedor ni la fuente original | **Bloqueado por falta de fuente original Wix/documental identificada.** No inventar datos del proveedor ni derivarlos de un pago. |
| BIENES-INVERSIÓN | Identificación individual del bien, factura/documento aduanero, inicio de uso, prorrata definitiva y regularizaciones, baja y factura de entrega | `StoreCatalog/Products`, `Stores/Products`, `StoreCatalog/Inventory`, `Stores/InventoryItems`, `Stores/Variants`, `HistoricoCierresZ` (campos de inventario) | Hay datos de producto/stock, pero no un registro de inmovilizado, factura de adquisición, inicio de uso ni prorrata. Requiere origen documental/contable específico. |
| INGRESOS | Fecha, descripción, contraparte/documento, importe, retención y clasificación fiscal | `MovimientosCaja`, `TransaccionesTPV`, Orders API Wix eCommerce (CMS `eCommerce/Orders` como vista); `Stores/Orders` es colección de sistema read-only, no SSOT | No equiparar pedido o TPV con ingreso devengado. Evitar doble conteo de canales. Ledgers NATIVE estaban a 0 en el corte inspeccionado. |
| GASTOS | Fecha, proveedor, documento, concepto, base/gasto deducible, IVA soportado y retenciones | Factura/documento de proveedor y su anotación; no existe fuente NATIVE de factura recibida | **Bloqueado** hasta identificar recepción de factura y su registro original. |

Los libros expedidos/recibidos deben separar rectificativas y respetar los casos de resumen permitidos. El contenido mínimo general de facturas expedidas incluye número/serie, fechas, destinatario/NIF, base, tipo y cuota; el de recibidas incluye número/serie o número de recepción según el régimen aplicable, fechas, proveedor/NIF, base, tipo, cuota y cuota deducible. El régimen de criterio de caja puede exigir además fecha/importe/medio de pago.

**Factura electrónica B2B:** RD 238/2026 y Orden HAC/1028/2026 aplican a operaciones domésticas entre empresarios/profesionales dentro de su ámbito; quedan excluidas las facturas simplificadas del art. 4 RD 1619/2012 salvo la excepción del art. 7.2, además de otras exclusiones del art. 4 RD 238/2026. Plazos desde 06-10-2026: 12 meses (>8 M EUR de volumen de operaciones anterior: 06-10-2027) y 24 meses (resto: 06-10-2028). Para personas físicas/entidades en atribución IRPF con volumen ≤8 M EUR, la DT tercera difiere 12 meses adicionales la obligación de comunicar estados (arts. 10 y 12): previsión 06-10-2029 si la aplicación efectiva individual empieza 06-10-2028. Conservar el original en sintaxis admitida (UBL/Facturae/EDIFACT/Peppol BIS); si plataforma privada, copia fiel UBL simultánea y marcada como copia. La solución pública usa EN16931/UBL; no duplicar copia si se emite/interconecta por ella. Registrar código único NIF emisor+serie+número+fecha, rechazo y pago efectivo completo. SharePoint no es plataforma emisora.

### 5.2 PGC y contabilidad

El Código de Comercio, art. 25, exige contabilidad ordenada, seguimiento cronológico, elaboración periódica de balances e inventarios, Libro de Inventarios y Cuentas Anuales y Libro Diario. El PGC define el contenido de cuentas anuales (balance, pérdidas y ganancias, estado de cambios en patrimonio neto, flujos de efectivo y memoria, con las excepciones legales del modelo abreviado) y exige integridad, fiabilidad y registro por devengo.

**Propuesta de carpeta 05** (los paquetes trimestrales siguen siendo derivados, no el ledger fuente):
- `Libro_Diario`: fecha contable, número de asiento, cuenta PGC, concepto, documento origen, debe, haber, tercero y trazabilidad.
- `Mayor_General`: cuenta, asiento, fecha, concepto, debe, haber, saldo y referencia al diario.
- `Balance_Sumas_y_Saldos`: cuenta, saldo inicial, movimientos debe/haber y saldo final.
- `Inventario_y_Cuentas_Anuales`: inventario, balance, pérdidas y ganancias, memoria y estados que correspondan a la forma/tamaño de la entidad.
- `Conciliaciones`: caja, bancos, TPV, pasarelas, pagos y devoluciones.
- `Paquetes_Gestoria_Trimestral/AAAA-Tn`: exportaciones revisadas, resúmenes, conciliación y acuses.

**Campos mínimos que faltan en el origen contable para generar asientos PGC completos:** código de cuenta y nombre de cuenta aplicados a cada línea; debe y haber explícitos o una regla de signo/unidad inequívoca; fecha contable; número/serie de asiento; concepto contable; referencia al documento; tercero/contraparte; centro de coste si procede; regla de IVA/retención y versión de política contable. El esquema actual contiene `journalEntryId`, `accountingAmount`, `accountingSign`, `operationDescription`, importes, impuestos y referencias, pero no el código de cuenta ni columnas `debit`/`credit`. No se debe pedir a Power Automate que invente asientos o elija cuentas PGC.

### 5.3 Facturas y documentos originales

- `01_Facturacion_Emitida`: original F1, F2/ticket simplificado cuando proceda, rectificativas, PDF/XML/UBL emitido, serie, fecha, hash y relación con movimiento/registro. Para factura electrónica B2B conservar UBL/EN16931 exacto y estados/acuse; PDF solo representación adicional. La fuente debe ser la aplicación Wix Invoices/flujo fiscal oficial o plataforma de facturación aprobada, no la reconstrucción desde un pedido.
- `02_Facturacion_Recibida_Proveedores`: PDF/XML original del proveedor, albarán/DUA si procede, fecha de recepción, hash, proveedor/NIF y referencia a la anotación del libro. No hay colección Wix recibida acreditada; el origen de estos documentos debe definirse expresamente.
- `03_Cierres_Z_Diarios`: un documento por caja/fecha con cierre final emitido por la única lógica Wix de Z, segundo recuento, totales por medio, secuencias, hashes, usuario y referencias a movimientos. No calcular Z en Power Automate ni desde `CajaActual`.

### 5.4 Inventario

`06_Inventario_y_Stock` debe separar:
- `Movimientos_Fuente`: entradas, salidas, ajustes, reservas de stock, devoluciones y correcciones, con productId, variantId, SKU, locationId, cantidad/unidad, fecha, motivo, actor y referencia de operación.
- `Actas_Ajuste_Recuento`: recuento físico, cantidades sistema/físicas, diferencias, motivo, aprobador y evidencia.
- `Cierres_Inventario_Anual`: inventario valorizado, coste unitario, criterio de valoración y conciliación con contabilidad.

Wix tiene colecciones de catálogo/stock y snapshots, pero no se ha acreditado un ledger completo de movimientos ni un registro de inmovilizado. No tratar `quantity` o `inStock` como historial de movimientos o valoración contable.

### 5.5 Laboral

`07_Laboral_RD8_2019` debe conservar el registro diario exigible con identidad laboral mínima, fecha, hora concreta de inicio y finalización, pausas/incidencias cuando proceda, ajustes, motivo, actor, timestamps y evidencia de integridad. Acceso restringido y sin exportar perfiles completos. `RegistrosHorariosStaff` tiene 48 campos pero 0 registros en el corte inspeccionado; además, el writer `registrarFichajeCore` está deshabilitado (`WRITES_ENABLED=false`, `ADJUSTMENTS_ENABLED=false`). El writer define eventos con `recordedAt`/`clockEventType`, pero no asigna `clockInAt`, `clockOutAt`, pausas ni minutos trabajados. No hay prueba de jornada diaria completa ni read-back laboral.

La obligación de registro diario y conservación de cuatro años está actualmente en el artículo 34.9 del Estatuto de los Trabajadores; el Real Decreto-ley 8/2019 fue la norma que introdujo la modificación, pero no debe citarse como si el propio RDL fuera hoy el precepto operativo autónomo.

### 5.6 Auditoría e integración

`08_Auditoria_y_Trazabilidad` conserva la versión del mapa, ejecución de PA, correlación de origen/destino, errores/reintentos, conciliación de recuentos, resultado de read-back, hash de archivo y evidencias de revisión. No debe contener PAN/CVV, contraseñas, tokens, credenciales, payloads personales completos ni datos laborales accesibles a usuarios generales.

El subárbol SharePoint `08/01_Fuentes_Atomicas_Raw` puede custodiar copias documentales originales de los datos autorizados, pero no justifica duplicar el evento de negocio en una segunda colección CMS. El dato fuente se persiste una vez en la colección Wix del dominio; el backend Wix/Graph extrae esa misma identidad para el destino externo. Power Automate solo observa los metadatos de entrega y concilia evidencias.

## 6. Contrato de cada fila Excel / archivo externo

Cada registro exportado debe incluir metadatos de trazabilidad separados de las columnas de negocio:
- `sourceCollection`, `sourceRecordId`, `sourceRevision` si está disponible.
- `sourceOccurredAt` (fecha del hecho), `sourceCreatedAt`, `exportedAt` en UTC con zona explícita.
- `mappingId`, `mappingVersion`, `targetWorkbook`, `targetSheet`, `targetRowKey`.
- `payloadHash`/hash del fichero, `flowRunId`, resultado de escritura y read-back.
- Identificador de negocio: `transactionId`, `orderId`, `bookingId`, `refundId`, `invoiceId`, `journalEntryId` o `laborRecordId`, según dominio.

Reglas:
1. Una fila destino se actualiza/idempotiza por clave de negocio y origen, no por posición de fila.
2. Paginación completa de Wix; no asumir que una consulta devuelve todos los elementos.
3. No perder arrays/objects: conservar su estructura original en el registro de origen o en un artefacto JSON adjunto versionado; solo aplanar los campos exigidos por una hoja oficial.
4. Ausente, null, cero y cadena vacía son valores distintos.
5. Importe original y unidades menores se conservan; las conversiones de presentación se documentan.
6. Un timeout de SharePoint no se interpreta como fallo seguro: hacer read-back antes de reintentar para evitar duplicados.
7. Si el destino exige un campo sin origen Wix, el mapeo queda bloqueado; no se rellena con un valor inferido ni una constante no autorizada.

## 7. Automatización: lo que falta probar

- Power Automate: no se inspeccionó ni modificó ningún flujo en esta lectura. No se acredita trigger, identidad escritora, conexión Wix, paginación, mapping, Excel Online, concurrencia, retry, read-back ni ejecución real.
- Real-time: recomendación técnica de persistir primero en Wix y exportar después, desacoplando la transacción de la disponibilidad de SharePoint. La modalidad (trigger/webhook o polling) debe validarse con conectores/licencias realmente disponibles; no asumir que HTTP premium está habilitado.
- Cierre Z: la programación 23:30 Europe/Madrid debe invocar la lógica única `tpvCierres.web.js`; Power Automate solo transporta el resultado. No se ha verificado un job activo ni un cierre real a las 23:30.
- Pruebas necesarias: fixture `PRUEBA` en cada colección de dominio, lectura Wix, escritura en workbook de prueba dentro de la biblioteca real solo tras gate, read-back de fila/archivo, hash, conciliación de conteos y repetición idempotente. No ejecutar cobros, notificaciones ni remisiones AEAT.

## 8. Criterios de aceptación para cerrar el mapeo

| Criterio | PASS requerido | Estado 2026-12-22 |
|---|---|---|
| Inventario de 45 colecciones | ID, tipo, revisión, esquema y permisos contrastados | PASS inventario; 45 colecciones y revisiones coincidentes con snapshot. |
| Contenido CMS | Recuento por colección y muestra tipada minimizada | PASS lectura limitada; muestras de hasta 3, no export completo ni PII. |
| Campos NATIVE | Todos los campos con tratamiento y ruta | PASS para 756 campos hacia envelope/ruta lógica. |
| Campos WIX_APP | API autoritativa y datos permitidos por dominio | PARTIAL; 29 colecciones listadas, sin matriz campo-a-columna. |
| Excel AEAT | Plantilla oficial 2026, hoja/columna exacta y validación | NOT DONE. |
| PGC | Diario/Mayor/cuentas, código de cuenta, debe/haber y política aprobada | BLOCKED: campos de cuenta/débito/crédito no existen en esquema actual. |
| Facturas recibidas | Fuente original y anotación enlazada | BLOCKED: no existe colección Wix NATIVE acreditada. |
| Inventario | Historial de movimientos y valoración reconciliados | PARTIAL: catálogo/stock presente; ledger de movimientos no acreditado. |
| Laboral | Fichajes persistidos y exportados con ACL | NOT DONE: 0 registros en colección de fichajes. |
| SharePoint | Libros/archivos creados y read-back | NOT DONE: carpetas existen; no se observaron libros XLSX en las rutas examinadas. |
| Power Automate | Flujos live, identidad, mapping, retries y read-back | NOT VERIFIED. |
| E2E | Mismo ID Wix leído en la fila/archivo final, sin pérdida | NOT RUN. |

## 9. Normativa y fuentes oficiales consultadas

- AEAT, *Formatos de los Libros Registro de IVA e IRPF*, especificaciones 2025-2026, versión 18.02.2026: https://sede.agenciatributaria.gob.es/static_files/Sede/Tema/IVA/Fact_registro/Libros_registro/Formato_Electronico_Comun_Libros_Registro_IVA_IRPF.pdf
- AEAT, libros registro IVA: https://sede.agenciatributaria.gob.es/Sede/iva/libros-registro.html
- AEAT, contenido de facturas recibidas: https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/manual-iva-2026/capitulo-10-obligac-formales-suj-registro/obligaciones-materia-libros-registro-iva/libros-registro-iva/libro-registro-facturas-recibidas/contenido-lrfr.html
- BOE, RD 1619/2012, Reglamento de facturación, texto consolidado actualizado 31-03-2026: https://www.boe.es/eli/es/rd/2012/11/30/1619/con/20260331
- BOE, RD 238/2026, sistema de factura electrónica B2B: https://www.boe.es/eli/es/rd/2026/03/25/238/con
- BOE, Orden HAC/1028/2026, solución pública de factura electrónica, publicada 05-10-2026 y en vigor desde 06-10-2026: https://www.boe.es/eli/es/o/2026/10/02/hac1028/con
- BOE, Código de Comercio, art. 25 (libro Diario e Inventarios y Cuentas Anuales): https://boe.es/buscar/act.php?id=BOE-A-1885-6627
- BOE, RD 1514/2007, Plan General de Contabilidad, texto consolidado: https://boe.es/buscar/act.php?id=BOE-A-2007-19884
- BOE, Estatuto de los Trabajadores, art. 34.9 (registro diario y conservación cuatro años): https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430

La aplicabilidad de cada libro depende de la forma jurídica, régimen fiscal, obligaciones de IVA/SII, IRPF/IS, actividad y criterio de la gestoría. Este documento define trazabilidad técnica; no sustituye la calificación tributaria/contable del obligado.

La factura electrónica B2B se regula separadamente por RD 238/2026 y Orden HAC/1028/2026: 12 meses desde 06-10-2026 para volumen anterior >8 M EUR (06-10-2027) y 24 meses para el resto (06-10-2028), con ámbito y exclusiones; no convierte tickets B2C en factura B2B. UBL/EN16931, copia fiel a solución pública cuando corresponda y comunicación de estados/pagos.

## 10. Alcance de esta actualización

Solo se propone documentación versionada en rama aislada. No se han modificado colecciones CMS, registros, código Velo, permisos SharePoint, bibliotecas, ficheros Excel, flujos Power Automate, jobs, secretos, publicación Wix ni datos productivos.


## 11. Addendum de requisitos del propietario — persona física, peluquería y tickets TPV (2026-12-22)

### 11.1 Perfil operativo confirmado
- Marian Madrid es una peluquería de barrio, pequeña empresa/autónoma, con dos personas de staff y la propietaria.
- La titular tributa como persona física en IRPF.
- La biblioteca SharePoint está destinada a custodiar datos fuente originales para que la gestoría contable externa pueda acceder a ellos, clasificarlos y generar los libros, declaraciones y documentos exigibles por la normativa vigente o futura.
- No se pretende que SharePoint/Power Automate sustituya al TPV, al registro original Wix ni al trabajo de calificación contable/fiscal de la gestoría.
- No se presume si la actividad tributa en estimación directa simplificada, directa normal o módulos, ni el régimen de IVA. Confirmarlo con la gestoría. El diseño de captura conserva los datos comunes y permite distintas vistas/plantillas según régimen.

### 11.2 Libros IRPF y libros IVA: destino del dato
La AEAT distingue obligaciones según el régimen:
- Actividad empresarial en estimación directa simplificada: libro registro de ventas e ingresos, compras y gastos, y bienes de inversión.
- Actividad profesional en estimación directa: ingresos, gastos, bienes de inversión y provisiones de fondos/suplidos.
- Actividad en estimación objetiva: obligaciones específicas, incluyendo bienes de inversión cuando se deduzcan amortizaciones y, para determinadas actividades, ventas/ingresos.
- En IVA simplificado, revisar el libro de facturas recibidas, adquisiciones de activos fijos y las obligaciones de facturas emitidas cuando la actividad concreta lo requiera.
La gestoría debe confirmar la clasificación de la actividad de peluquería, epígrafe IAE, régimen IRPF e IVA. La captura Wix/SharePoint no decide el régimen ni calcula módulos.

**Diseño de libros de trabajo para la gestoría:**
- Libro anual de IRPF, con hojas oficiales de AEAT aplicables: `INGRESOS` o `EXPEDIDAS_INGRESOS`, `GASTOS` o `RECIBIDAS_GASTOS`, y `BIENES-INVERSIÓN` cuando proceda.
- Libro anual de IVA, con hojas oficiales vigentes que correspondan a su régimen: facturas expedidas/recibidas y bienes de inversión, cuando proceda.
- Los libros se mantienen por ejercicio completo; los paquetes trimestrales son entregas/conciliaciones a gestoría, no sustituyen al libro anual ni fraccionan su histórico.
- La AEAT indica para la importación IRPF que el libro anual se entrega en un único XLSX con las hojas exigidas, con asientos desde el primer día del año hasta el fin del trimestre consultado; usar el diseño oficial vigente y no una tabla propia que se presente como plantilla oficial.
- No añadir por defecto Libro Diario/Mayor/PGC completo como obligación legal de esta persona física. La gestoría puede llevar contabilidad auxiliar o PGC voluntario/por exigencia del régimen, pero el alcance se confirma según la modalidad y obligaciones concretas.

### 11.3 Expediente individual obligatorio por cada ticket TPV
**Requisito:** cada ticket/justificante emitido por cualquier venta TPV debe tener su propio expediente/carpeta individual, sin agrupar tickets distintos dentro de un único PDF/registro agregado.

Ruta canónica propuesta:
`01_Facturacion_Emitida/AAAA/MM/Tickets_TPV_Individuales/AAAA-MM-DD_SERIE_NUMERO_IDVENTA/`

Contenido mínimo del expediente (un mismo ID Wix de origen en todos los artefactos):
1. `ticket-original.pdf` o el formato original que efectivamente emita el TPV. No reconstruirlo si no existe el original.
2. `ticket-source.json`: copia fiel de todos los campos realmente persistidos en `TransaccionesTPV`, sin inventar campos ni reconstruir líneas. El esquema actual incluye `lineas` como ARRAY y totales/base/impuestos a nivel de transacción, pero el inventario no contiene el subesquema anidado de cada línea ni prueba que incluya SKU, descuentos, desglose de bases/cuotas o documento original. Enriquecimientos deben obtenerse de Orders/Order Transactions y catálogos Wix autoritativos, con referencias separadas y sin duplicar la venta.
3. `payments.json`: solo transacciones y métodos de pago realmente confirmados por Orders/Order Transactions y el ledger TPV. `paymentSelection` en TransaccionesTPV no prueba por sí sola el cobro ni la disponibilidad de split tender. Cada pago debe enlazarse a su fuente nativa, importe, medio, estado y movimiento de caja si existe.
4. `adjustments-refunds.json` cuando existan: anulaciones, rectificativas, devoluciones, reembolsos, vínculos al ticket original, motivos, importes, fechas y actor autorizado. Nunca sobrescribir el ticket original: registrar el evento posterior enlazado.
5. `manifest.json`: `sourceCollection`, `sourceRecordId`, IDs nativos enlazados, fecha de ocurrencia, versión del mapping, hashes, writerRunId/traceId, identificador de petición Graph y resultado/read-back. Power Automate no es writer ni debe ser requisito de Flow Run ID para una exportación Wix/Graph.

La copia debe conservar exactamente la representación fuente disponible en Wix; la pérdida o ausencia de campos en el registro origen no se puede reparar mediante una proyección. Los campos adicionales AEAT se proyectan por separado y con regla documentada. El ticket original solo se adjunta si el TPV realmente lo produce y se recupera sin reconstrucción; ese artefacto no está acreditado por la inspección estática. Datos personales del cliente solo se incluyen cuando son exigibles o necesarios para el tipo de factura; no copiar perfiles completos de Members. Restringir acceso a gestoría y personal autorizado según el principio de mínimo privilegio.

El identificador de carpeta debe derivarse de serie+número cuando el ticket sea factura/factura simplificada y añadir el ID de venta Wix para evitar colisiones. Si el TPV no produce número/serie/documento original, el expediente queda marcado como incompleto y se abre incidencia; no fabricar numeración fiscal desde Power Automate.

**Separación de documentos:**
- Los tickets individuales de venta se guardan en la ruta anterior.
- Ticket X (arqueo informativo) y Ticket Z (cierre diario) son informes de caja y se guardan además en `03_Cierres_Z_Diarios/AAAA/MM/DD`; no reemplazan tickets de venta ni libros AEAT.
- Un ticket devuelto/anulado conserva el expediente original y agrega un artefacto de incidencia/reembolso enlazado; no se elimina ni modifica el original.

### 11.4 Cierre Z diario y ventana operativa
El propietario define la ventana de negocio diaria como:
- `windowStart`: día anterior a las 23:30:00 en `Europe/Madrid`, inclusive.
- `windowEnd`: día actual a las 23:30:00 en `Europe/Madrid`, exclusivo.
- Regla: `windowStart <= occurredAt < windowEnd`. Un movimiento con timestamp exactamente 23:30 pertenece al período que comienza, no al que termina.
- La clave de período será fecha/hora local de cierre + caja/sesión; almacenar ambos límites como instantes UTC y el identificador de zona para resolver correctamente cambios DST. No usar sumas fijas de 24 horas para calcular el inicio en días de cambio horario.
- A las 23:30 se debe congelar el conjunto de operaciones elegibles, comprobar ventas pendientes, pagos, devoluciones, conciliación y sesión; crear un único cierre por período/caja con idempotencia. El Z se persiste en Wix por la lógica única `tpvCierres.web.js`; Power Automate solo exporta el resultado a SharePoint.
- La apertura siguiente debe usar el mismo límite de período, sin huecos ni solapamientos. Operaciones tardías se registran como incidencia/reapertura controlada, nunca se insertan silenciosamente en un Z ya cerrado.

**Limitación comprobada del código actual:** `generarCierreZ` es un WebMethod protegido por `requireTpvMarianManager`; exige `sessionId`, `idempotencyKey`, `countAttempt`, `countedByPaymentMethod` y `cashWithdrawn`. Si el primer recuento no cuadra, el flujo marca cierre pendiente y exige un segundo recuento; si tampoco cuadra, exige motivo. Bloquea el cierre ante ventas pendientes, devoluciones pendientes o conciliación inconsistente. Por tanto, el cierre Z actual no es autónomo a las 23:30: requiere recuento físico/confirmación humana y no existe evidencia de un job que lo programe. **No se debe fabricar un recuento físico** usando el efectivo esperado. La automatización segura debe:
1. preparar/congelar a las 23:30 el período exacto y emitir alerta/resumen de importes esperados;
2. solicitar/recoger el recuento físico autorizado;
3. ejecutar el único cierre Wix con primera cuenta y, si procede, segunda cuenta y motivo;
4. read-back del registro Z, cierre de sesión y exportación a SharePoint;
5. si no hay recuento o existen pendientes, dejar el período en `CIERRE_PENDIENTE`, alertar y no declarar Z cerrado.

Si el propietario requiere un Z final completamente automático sin intervención humana, primero debe aprobarse una regla de cierre sin recuento físico y validarse expresamente su conformidad operativa/fiscal con la gestoría. No se implementa esa excepción por inferencia.

### 11.5 SharePoint: creación de carpeta
En la biblioteca `MarianMadrid_RegistroFiscal` se creó y verificó la ruta de diciembre de 2026:
`01_Facturacion_Emitida/2026/12/Tickets_TPV_Individuales`.
La carpeta está vacía; no hay tickets exportados ni automatización de carga demostrada. Se creó también la misma subcarpeta dentro de `2026/10` durante la inspección de la estructura histórica; esa carpeta tampoco contiene datos. La existencia de carpetas no prueba ejecución del flujo.

### 11.6 Estado y criterios pendientes
- Persona física IRPF: CONFIRMADO por el propietario.
- Modalidad IRPF (directa simplificada/normal o módulos) y régimen IVA: PENDIENTE de gestoría.
- Expediente individual por ticket: DISEÑO DEFINIDO; carpeta base 2026/12 creada; aún no hay flujo que escriba un expediente.
- Campos TPV: el código fuente actual confirma que el registro de venta contiene líneas, total, subtotal, impuestos, pagos y referencias de pedido/pago/ledger; comprobar schema completo y los documentos emitidos en el siguiente lote.
- Ventana Z `[D-1 23:30, D 23:30)`: REQUISITO CONFIRMADO; no implementado.
- Cierre final automático sin recuento físico: NO AUTORIZADO/NO DISEÑADO; la función existente exige recuento real y mantiene gates de conciliación.
- No se han modificado código funcional, CMS, jobs, automatizaciones, datos Wix, permisos ni archivos Excel. La única escritura externa de esta addenda fue crear las carpetas indicadas en SharePoint.


---

## 12. Corrección rectora de titular y ubicación (2026-12-22)

- **Titular/propietaria: MARIAN MADRID**, persona física. El identificador de cuenta administrativa no debe sustituir al nombre de la titular.
- **Ubicación del negocio: Zaragoza capital, provincia de Zaragoza, Aragón, España.** No Bilbao, País Vasco ni territorio foral.
- La hipótesis de diseño IRPF estimación directa simplificada + IVA general sigue siendo provisional y no se eleva a hecho censal.
- La territorialidad SIF se debe evaluar en territorio común, sujeto a verificación del domicilio fiscal y competencia tributaria efectiva. No aplicar TicketBAI por la ubicación del establecimiento.
- El calendario SIF de este documento queda subordinado a la actualización normativa del 22-12-2026: RDL 43/2026, de 24-11-2026, y nota AEAT que sitúa la adaptación de SIF de usuarios antes del 06-10-2028. El calendario anterior 01-01-2027/01-07-2027 queda superado para el plazo de adaptación de usuarios.
- El plan rector detallado y consolidado es [UNIFIED-IMPLEMENTATION-AND-COMPLIANCE-PLAN.md](UNIFIED-IMPLEMENTATION-AND-COMPLIANCE-PLAN.md). En caso de contradicción, aplicar el plan rector y volver a verificar BOE/AEAT antes de implementar.

Esta corrección no cambia el CMS, las transacciones, el TPV, las conexiones, los permisos, los flujos ni la configuración fiscal real.
