# TPV — revalidación de accesibilidad, CMS y Wix Apps (2026-12-31)

## Alcance y seguridad

Auditoría estática de `#htmlTPV.txt`, backend y contratos, junto con lecturas de solo lectura de Wix CMS y del contexto de la web Marian Madrid. No se consultaron items operativos ni datos personales de clientes, y no se realizaron escrituras, pagos, devoluciones, aperturas/cierres de caja, cambios de stock, automatizaciones, sincronizaciones externas ni publicación.

El sitio consultado continúa en estado **Draft**, con Wix Editor clásico y Velo habilitado, moneda EUR y zona horaria Europe/Madrid. Por tanto, este documento no afirma homologación de Preview/Runtime ni ACL nativa de página.

## Código TPV e interfaz

- PR #2288 ya integra en `main` las capacidades explícitas calculadas en backend y sus controles de interfaz.
- La TPV se conecta a `#htmlTPV` desde `src/pages/TPV.yl5th.js` mediante `initializeTpvPage` y el protocolo `MM_READY/MM_CONTEXT`.
- El HTML tiene 106 IDs estáticos/dinámicos detectados en el documento fuente, sin duplicados en el markup literal; los 43 botones literales declaran `type`.
- El modal principal ya declara `role=dialog`, `aria-modal=true`, título/descripción accesibles, gestión de foco, ciclo de Tab, Escape y devolución del foco al elemento de origen.
- La revisión estática detectó seis controles creados dinámicamente sin nombre accesible explícito: búsqueda de cliente, selección de variante, importe/concepto de movimiento, ID de venta para devolución y motivo de devolución. PR #2291 añade `aria-label` a los seis y tests contractuales para impedir la regresión.
- Los inputs del segundo conteo Z ya están dentro de etiquetas `label` con el nombre del medio de pago.

La verificación de accesibilidad aquí es de código/contrato; no sustituye pruebas con lector de pantalla, teclado y navegador real, excluidas por la instrucción de no ejecutar Runtime.

## Contratos Wix CMS observados

Lectura del API oficial Wix Data Collections sobre el sitio indicado. Todos los identificadores existen; no se modificaron revisiones ni campos.

| Colección | Tipo | Revisión | Campos | Permiso de items |
|---|---|---:|---:|---|
| `CajaActual` | NATIVE | 24 | 87 | PRIVILEGED |
| `ControlOperativo` | NATIVE | 99 | 34 | PRIVILEGED |
| `MovimientosCaja` | NATIVE | 119 | 118 | PRIVILEGED |
| `TransaccionesTPV` | NATIVE | 8 | 27 | PRIVILEGED |
| `CitasF2` | NATIVE | 63 | 30 | PRIVILEGED |
| `ServiciosCatalogo` | NATIVE | 206 | 43 | CMS_EDITOR |
| `ComplementosCatalogo` | NATIVE | 144 | 17 | CMS_EDITOR |
| `HistoricoCierresZ` | NATIVE | 49 | 67 | PRIVILEGED |

Campos obligatorios relevantes observados:

- `ControlOperativo`: `controlType` TEXT, `dedupeKey` TEXT, `traceId` TEXT y `payload` OBJECT.
- `MovimientosCaja`: `hash`, `transactionId`, `previousRecordHash`, `schemaVersion`, `traceId`, `movementType`, `paymentMethod`, `channelType`, `operationDescription`, `fiscalPeriod` TEXT; `amount`, `sequenceNumber`, `totalAmount` NUMBER; `recordTimestamp` DATETIME.
- `TransaccionesTPV`: `sessionId`, `operatorId`, `status`, `sourceType`, `requestFingerprint`, `currency`, `traceId` TEXT; `lineas` y `paymentSelection` ARRAY; importes principales y minor-unit NUMBER; `createdAt` DATETIME; `requiresReconciliation` BOOLEAN.
- `CitasF2`: `slotStart/slotEnd/dateYmd` DATETIME, `totalAmount` NUMBER y referencias/estados de reserva y pago TEXT.

Compatibilidad ya establecida y reobservada: `TransaccionesTPV.operatorResourceId` y `MovimientosCaja.staffResourceId` son opcionales; no se deben fabricar identificadores de recurso. La naturaleza de cierre Z v3 se mantiene en `MovimientosCaja`; `HistoricoCierresZ` es histórico/legacy, no el writer canónico v3.

## Wix Apps y autoridad de datos

El sitio tiene instaladas Bookings, Stores Catalog V3, Wix eCommerce, Members Area, Gift Cards, Invoices V1, Wix Payments y Forms & Payments.

Se observaron también colecciones de sistema `WIX_APP`:

| Colección app-owned | App propietaria | Revisión | Campos |
|---|---|---:|---:|
| `Bookings/Services` | Wix Bookings | 5 | 20 |
| `Bookings/Staff` | Wix Bookings | 0 | 3 |
| `StoreCatalog/Products` | Wix Stores | 0 | 44 |
| `StoreCatalog/Inventory` | Wix Stores | 0 | 17 |
| `eCommerce/Orders` | Wix eCommerce | 0 | 46 |

La integración del código respeta la autoridad de cada app:

- Catálogo de servicios: `@wix/bookings` (`services.queryServices`).
- Catálogo de productos/variantes: `@wix/stores` Catalog V3 (`productsV3.queryProducts/getProduct`).
- Pedidos y transacciones: `@wix/ecom` (`orders`, `orderTransactions`, `orderBilling`, `ordersSettings`).
- Reservas y saldos Bookings: `@wix/bookings` (`bookings`, `extendedBookings`).
- No se debe convertir una colección `WIX_APP` en colección CMS de escritura TPV; su app nativa sigue siendo la autoridad.

## Respuesta actual de catálogos nativos

Consultas paginadas de solo lectura contra las APIs nativas (HTTP 200):

- Wix Stores Catalog V3: **24 productos visibles**, una página de 100; no se devolvieron datos de producto al informe.
- Wix Bookings Services V2: **94 servicios**, total informado por Wix y `tooManyToCount=false`.

Esto confirma que los catálogos nativos consultados responden y que el TPV puede leer los catálogos con las versiones instaladas. No se modificaron productos, variantes, precios, servicios, staff ni inventario.

## Configuración nativa de pedidos e inventario

Lectura actual de Orders Settings (GET):

- `inventoryUpdateTrigger=ON_ORDER_PLACED`.
- `createInvoice=false`.
- `autoGenerateInvoiceOnPaidOrder=true` aparece también en la respuesta extendida.

No se ha cambiado esa configuración. La combinación de los dos indicadores de factura se conserva como dato literal de la respuesta y no se interpreta aquí como prueba de emisión de factura. Debe mantenerse separada la conciliación de pedido, pago y factura.

## Sincronización, pagos y límites

- Ventas comerciales TPV: `TransaccionesTPV`; ledger físico: `MovimientosCaja`; proyección de caja: `CajaActual`; idempotencia, locks y auditoría: `ControlOperativo`.
- El pago de venta se concilia con pedido/transacciones Wix; la proyección de caja no sustituye al pedido nativo.
- `TPV_RUNTIME_POLICY.HARDWARE_ENABLED=false`: no hay integración homologada con terminal físico. Tarjeta/Bizum exigen referencia externa y confirmación explícita del operador; el código no demuestra captura/settlement de tarjeta presente.
- Gift Cards está instalada, pero no se ofrece como método TPV v1; saldo, canje, void y refund no están homologados.
- Invoices V1 está instalada, pero no se certifica emisión TPV ni su compatibilidad fiscal por esta auditoría.
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `EXECUTION_TRACES_SYNC_ENABLED=false`: la sincronización externa con SharePoint permanece cerrada. No se debe declarar que está sincronizado ni activar writers/cron sin preflight de permisos y aprobación separada.
- No se importaron ni reconciliaron automáticamente pedidos/pagos históricos que no tienen vínculo probado con el ledger TPV.

## Pendientes fuera del alcance autorizado

1. Wix Preview/Runtime, ACL nativa de página y E2E autenticado por rol.
2. Pruebas visuales/lector de pantalla en navegador real.
3. Prueba operativa aislada con fixtures sintéticos y read-back en CMS, si se autoriza expresamente un sandbox real.
4. Homologación de terminal físico, Gift Cards, emisión de factura TPV y comunicaciones AEAT.
5. Preflight de Graph/SharePoint, grants/ACL, deployment y read-back antes de habilitar sincronización externa.

**Veredicto:** código principal TPV integrado; contratos CMS y autoridades de Wix Apps revalidados en lectura; corrección adicional de accesibilidad propuesta en PR #2291. No equivale a habilitación comercial ni a homologación Runtime.
