# TPV v3 — mapa técnico vigente

**Ámbito:** TPV personalizada servida por `#htmlTPV.txt` y `src/public/tpvPageController.js`.
**Estado:** pagos parciales secuenciales y justificantes por parcial implementados; CI offline verificado en PR #969. Wix Preview/Runtime y conciliación online integral siguen [No comprobado]. Release comercial: **NO-GO** hasta superar los gates de `docs/RELEASE-READINESS.md`.

## 1. Frontera de acceso — decisión vigente del propietario

- La visibilidad de la página TPV se configura exclusivamente en Wix mediante permisos nativos de página.
- Los WebMethods TPV v3 declaran `Permissions.Anyone`; no aplican guards de identidad, token, siteId, rol o `MapaStaff`. `auth.getTokenInfo()` se usa solo para atribución opcional.
- `MapaStaff` puede aportar datos de directorio y nombre visible; nunca concede ni bloquea acceso a la TPV.
- **Riesgo explícito:** Wix no transmite permisos de página a WebMethods. Con `Permissions.Anyone` y sin guard backend, los endpoints pueden invocarse directamente por quien conozca sus contratos, incluso si no puede ver la página. Esta exposición está aceptada por decisión del propietario; no describir los endpoints como protegidos por la visibilidad nativa.

## 2. Flujo de interfaz y backend

- `#htmlTPV.txt`: interfaz y lógica de interacción del HTML Component.
- `src/public/widgetBridge.js`: transporte, correlación, protocolo, nonce y allowlist de origen.
- `src/pages/TPV.yl5th.js`: conexión de la página Wix con el controlador.
- `src/public/tpvPageController.js`: validación/normalización de mensajes y enrutamiento a WebMethods.
- `src/backend/tpv/*.web.js`: operaciones de dominio; `tpvRepository.js`: persistencia, ledger, locks, idempotencia y read-back.
- `tpvNativeCommerce.js`: adaptador de Wix eCommerce Orders/Order Transactions.
- `tpvSalePreparation.js` y `tpvNativeOrderPayload.js`: catálogo, preparación, impuestos y contrato del pedido nativo.

## 3. Contratos operativos vigentes

- Una sola lógica de dominio para QA y producción; fixtures/adaptadores sustituyen únicamente dependencias externas.
- Importes en céntimos enteros; idempotencia, locks con liberación/reconciliación, errores estructurados con `traceId` y read-back.
- Ledger físico append-only; rectificaciones mediante eventos compensatorios trazables.
- Medios V1: `EFECTIVO`, `TARJETA`, `BIZUM`. Tarjeta/Bizum requieren referencia y confirmación externa del operador.
- **Pagos parciales secuenciales:** una venta y un pedido Wix; un parcial y un medio por petición; cada parcial se añade al mismo pedido, con intent/ledger/auditoría propios. El lote de varios medios en una sola petición se rechaza intencionadamente. La UI presenta total, pagado y pendiente y abre un justificante individual tras cada parcial confirmado.
- `orderTransactions.addPayments` registra el pago en Wix; no realiza el movimiento de dinero ni captura tarjeta/Bizum. Los pagos de tarjeta/Bizum se reciben en proveedor externo y se anotan offline en Wix.
- La recuperación de auditoría de una venta ya cobrada no añade un pago: vuelve a leer el pedido, compara el estado agregado y reintenta solo los registros de auditoría.
- Devolución V1: solo efectivo, mediante flujo externo confirmado y registro en Wix; no hay reembolso automático de tarjeta/Bizum.
- Bonos y tarjetas regalo no están habilitados en el contrato de cobro V1.
- Ticket X es control parcial. El contrato de Cierre Z vigente en `main` debe leerse en `tpvCierres.web.js`; el desglose de seis medios y segundo conteo de PR #968 no se considera integrado mientras esa PR no supere toda la CI y se fusione.

## 4. Integración Wix Apps — alcance real

| App/API | Uso verificado en código | Límite / aceptación pendiente |
|---|---|---|
| Wix Stores Catalog V3 | Lectura de productos y variantes, visibilidad, precio y estado básico de disponibilidad. | No hay consulta explícita de `inventoryItemsV3` ni read-back de existencias desde TPV. El comportamiento de deducción depende de Orders Settings y `orderApprovalStrategy: DEFAULT`; verificar el ajuste real del sitio y el efecto de venta POS antes de aceptar stock. |
| Wix Bookings | Lectura de servicios y proveedores; las líneas de servicio del pedido usan el catálogo Bookings. | La venta de un servicio en TPV no demuestra por sí sola que exista una reserva Bookings ni que se vincule un `bookingId`. |
| Wix CRM Contacts V5 | Búsqueda y revalidación backend del contacto seleccionado; el contacto puede asociarse a `buyerInfo` del pedido. | Read-back Runtime del contacto/pedido pendiente. |
| Wix eCommerce Orders | `createOrder`, `getOrder`, búsqueda por `externalOrderId`, cancelación y read-back. Pedido POS con notificaciones desactivadas. | Runtime, concurrencia, efectos reales de stock y conciliación online pendientes. |
| Wix eCommerce Order Transactions | `addPayments` y listado de transacciones; pagos offline de efectivo/tarjeta externa/Bizum. | Es registro contable del pago en el pedido, no captura ni transferencia de fondos. |
| Wix Payments | No hay integración de captura/terminal acreditada en el flujo TPV. | Datáfono y Bizum externos; sin PSP conectado al TPV. |
| Wix Gift Cards / bonos | No integrados en cobro V1. | No habilitar hasta disponer de consulta de saldo, consumo y conciliación. |
| Wix Invoices V1 | No hay emisión de factura TPV integrada. | El justificante impreso de pago no debe confundirse con factura simplificada/factura fiscal. |
| Wix Members | Visibilidad de página nativa Wix. | No equivale a autorización de los WebMethods; rige la decisión de acceso indicada en §1. |

## 5. Colecciones CMS y ledger

- `TransaccionesTPV`: registro comercial canónico de la venta, estado, pagos seleccionados, importes acumulados, pedido Wix e incidencias de conciliación.
- `MovimientosCaja`: ledger físico append-only, secuenciado y encadenado por hash interno. Los discriminadores `TPV_LOGICAL_PAGOS`, `TPV_LOGICAL_REEMBOLSOS`, `TPV_LOGICAL_MOVIMIENTOS_CAJA`, `TPV_LOGICAL_TICKET_X` y `TPV_LOGICAL_TICKET_Z` son tipos lógicos, no colecciones CMS independientes; se persisten en `MovimientosCaja`.
- `CajaActual`: proyección/singleton de sesión, no ledger de movimientos.
- `ControlOperativo`: locks, deduplicación, coordinación y operaciones de recuperación.
- `HistoricoCierresZ`: histórico de cierres Z.
- `TPV_LOGICAL_VENTAS` se materializa en `TransaccionesTPV`; las sesiones se representan en `CajaActual`. No crear colecciones paralelas llamadas PAGOS/VENTAS/SESIONES para satisfacer los discriminadores lógicos.

## 6. Verificación y límites

- PR #969 fusionada en `891d006340ce90e6a62ac6606a48c9d23022cac0`: 118 suites, 1.063 PASS, 0 FAIL; Layer 1: 40 suites / 526 PASS; Layer 2: 18 suites / 291 PASS; contratos SDK Wix y ESLint SUCCESS. Secret scanning SUCCESS.
- El workflow Wix de la PR #969 ejecutó el contrato estático sin credenciales; Playwright/Preview/Published fueron omitidos. Por tanto, Runtime sigue [No comprobado].
- PR #968 (Cierre Z por medios, segundo conteo y fondo heredado) mantiene CI offline FAILURE en run `47603403842`; no fusionar hasta corregir las suites fallidas y obtener nueva ejecución completa en verde.
- No se ha ejecutado desde esta auditoría ninguna escritura CMS, creación de pedido, cobro, cierre, compensación ni despliegue Wix.
- La auditoría completa y sus fuentes se encuentran en [2026-12-06 TPV Wix Apps/CMS audit](../../../docs/audits/2026-12-06-tpv-wix-apps-cms-audit.md).
- No marcar Runtime PASS ni GO comercial sin ejecución autenticada en Wix, read-back de CMS/Apps, conciliación y evidencia asociada al SHA exacto.
