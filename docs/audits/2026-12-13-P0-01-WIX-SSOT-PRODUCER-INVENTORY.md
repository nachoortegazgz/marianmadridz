# P0-01 — Inventario de productores y fuentes SSOT de Wix

**Fecha de ejecución:** 2026-12-13  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Base revisada:** `main` en `eca1297b0053235b37195868bb0cf14f5d6373c6`  
**Sitio:** Marian Madrid Peluquería y Estética  
**Conexión Wix:** `nach`  
**Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Modo:** inspección estática + lectura Wix REST CMS; ninguna mutación.

## Resultado de la tarea

**P0-01 — Inventariar procesos y fuentes de origen: PASS documental.**

- Wix REST devolvió 45 colecciones CMS y se consultaron sus recuentos sin leer valores de los registros.
- Se revisaron los handlers Velo exportados, los principales escritores TPV/caja/jornada, el contrato raw, la outbox y las auditorías de productores.
- Se identificó qué colecciones son fuente/ledger/proyección/configuración y qué productores nativos quedan fuera del CMS propio.
- No se ha afirmado que un handler/event subscription esté desplegado ni que haya entregado eventos reales. La comprobación de Wix Runtime y de suscripciones efectivas permanece pendiente.

## 1. Inventario CMS de Wix — corte de solo lectura

Recuento actual: **45 colecciones**. Los recuentos son los devueltos por Wix en esta lectura; no se leyeron ni copiaron datos personales o fiscales.

| Dominio | Colección Wix | Registros | Uso/autoridad observada |
|---|---|---:|---|
| Reservas | Bookings / Services | 94 | Servicios nativos, catálogo/configuración; no reservas. |
| Reservas | Bookings / Schedule | 94 | Horarios nativos; no eventos de reserva. |
| Reservas | Bookings / Staff | 3 | Recursos de personal Bookings. |
| Reservas | `CITAS_F2` | 20 | Proyección interna de reservas; no sustituye al evento Bookings original. |
| Personal | `MAPA_STAFF` | 7 | Maestro de identidades/relaciones; no evento transaccional. |
| Pedidos | eCommerce / Orders | 34 | Colección CMS que coincide por ID con la Orders API en la relectura P0-02; la API/eventos siguen siendo la autoridad. |
| Pedidos | Stores / Orders | 1 | Colección Orders de Stores; no se ha probado que sea intercambiable con eCommerce Orders. |
| Pagos | Sin colección CMS de transacciones/pagos identificada | — | Fuente nativa: eCommerce Order Transactions / Wix Cashier Payment Events / PSP según operación. |
| TPV | `TRANSACCIONES_TPV` | 1 | Intención/registro operativo TPV; no acredita por sí solo cobro externo ni es copia raw del DTO. |
| Caja | `MOVIMIENTOS_CAJA` | 1 | Ledger de movimientos; contiene campos operativos y derivados. |
| Caja | `CAJA_ACTUAL` | 1 | Estado/snapshot actual; no historial de hechos. |
| Caja | `HISTORICO_CIERRES_Z` | 1 | Cierres/snapshots; no sustituye movimientos originales. |
| Fiscal | `LIBRO_ASIENTOS_CONTABLES_DETALLE` | 3 | Proyección/libro contable; no custodia del documento original. |
| Fiscal | `AEAT Fiscal Ledger (append-only)` | 0 | Ledger fiscal técnico; no equivale a factura original ni a raw-source. |
| Fiscal | `AEAT Fiscal Outbox (delivery and reconciliation)` | 0 | Estado de entrega/reconciliación fiscal. |
| Devoluciones | Sin colección CMS independiente de refunds identificada | — | Fuente: refunds y transactions del pedido nativo/PSP. |
| Inventario | Stores / Inventory | 1 | Estado de inventario por variante/ubicación; no historial completo de cambios. |
| Inventario | Stores / InventoryItems | 24 | Artículos/identidades de inventario; no historial de movimientos. |
| Jornada | `REGISTROS_HORARIOS_STAFF` | 0 | Esquema de fichajes; sin registros en el corte. |
| Jornada | `CONFIG_REGISTRO_JORNADA` | 1 | Configuración; no fichajes. |
| Integración | `RAW Source Outbox — eventos originales` | 0 | Outbox técnica creada; aún no recibe eventos de productores. |
| Integración | `REGISTRO_INTEGRACION` | 2 | Ledger técnico de integración; no archivo de eventos fuente. |
| Operación | `CONTROL_OPERATIVO` | 128 | Claims, control y metadatos operativos; no raw archive. |
| Catálogo | `SERVICIOS_CATALOGO` | 95 | Catálogo/proyección de servicios. |
| Catálogo | `COMPLEMENTOS_CATALOGO` | 36 | Catálogo/proyección de complementos. |
| Clientes/miembros | `FullData` | 13 | Datos de perfil/contacto; no usar como sustituto de los hechos de cada operación. |
| Clientes/miembros | `PrivateMembersData` | 13 | Datos privados de miembros. |
| Clientes/miembros | `PublicData` | 9 | Datos públicos de miembros. |

**Corrección posterior P0-02:** la cifra inicial de eCommerce/Orders (1) se sustituye por 34 tras Count Data Items + Query Data Items con consistentRead y Search Orders (34); los 34 IDs CMS coinciden con los 34 IDs de Orders API. Véase [P0-02 — autoridad de pedidos y pagos](2026-12-13-P0-02-WIX-ORDERS-PAYMENTS-SOURCE-AUTHORITY.md). Stores/Orders permanece en 1 y es una colección de sistema read-only.

Las otras colecciones corresponden a contenido, blog, campañas, cupones, categorías, productos, variantes, ubicaciones y configuración de aplicaciones Wix. No se clasifican como eventos transaccionales raw.

## 2. Productores y handlers encontrados en código

### Reservas — Wix Bookings V2

Archivo: `src/backend/events.js`.

| Export Velo | Hecho fuente |
|---|---|
| `wixBookings_onBookingCreated` | Booking creado |
| `wixBookingsV2_onBookingConfirmed` | Booking confirmado |
| `wixBookings_onBookingRescheduled` | Booking reprogramado |
| `wixBookingsV2_onBookingCanceled` | Booking cancelado |

Los handlers pasan por claim idempotente y sincronizan `CITAS_F2`. El evento Velo decodificado está disponible en la frontera, pero no se archiva íntegro en raw. La proyección no es el SSOT del evento.

### Pedidos y estados de pago — Wix eCommerce

Archivo: `src/backend/events.js`.

| Export Velo | Hecho fuente |
|---|---|
| `wixEcom_onOrderCreated` | Pedido creado |
| `wixEcom_onOrderUpdated` | Pedido actualizado; incluye la ruta que detecta estados refund |
| `wixEcom_onOrderCanceled` | Pedido cancelado |
| `wixEcom_onOrderPaymentStatusUpdated` | Cambio de estado de pago del pedido |

El estado del pedido no demuestra por sí solo autorización, captura, transacción individual ni liquidación. Los eventos de pedido y de pago deben conservarse como hechos distintos.

### Pagos y transacciones

Productores identificados documentalmente:
- Wix eCommerce Order Transactions API.
- Wix Cashier Payment Event (REST webhook), cuya suscripción efectiva y delivery del sitio no están acreditados.
- Respuesta/identidad del PSP cuando exista un proveedor externo.

La lectura de Order Transactions realizada para conciliar refunds no es un evento original: si se archiva, debe etiquetarse como snapshot de consulta con método, fecha, paginación y límites.

### TPV y caja — WebMethods propios

Archivos principales:
- `src/backend/tpv/tpvVentas.web.js`
- `src/backend/tpv/tpvNativeCommerce.js`
- `src/backend/tpv/tpvCierres.web.js`
- `src/backend/cajas.web.js`
- `src/backend/eventLog.js`

Operaciones encontradas:
- `registrarVenta`: intención de venta TPV, creación de pedido Wix POS y conciliación de pago.
- `registrarCobroVentaPendiente`: pago parcial y conciliación.
- `generarCierreZ`: cierre Z TPV.
- `registerManualTransaction` / `registrarEventoEconomico`: movimientos manuales y económicos.

Son escritores de negocio, con validación y normalización. La captura raw debe conservar el DTO autorizado original y respuestas nativas relevantes antes de normalizar, sin duplicar ni volver a ejecutar cobros, pedidos o movimientos.

### Devoluciones y reembolsos

Archivos: `src/backend/events.js`, `src/backend/refundTransactions.js`.

Se consulta la lista de transacciones del pedido y se reconcilian refunds terminales. No se encontró una captura append-only del objeto refund y de cada transacción original. Cancelación de pedido/reserva no es sinónimo de refund.

### Inventario

Autoridad: Wix Stores Catalog V3 Inventory. Se identificaron los eventos REST documentados:
- Inventory Item Created.
- Inventory Item Updated.
- Inventory Item Updated With Reason.
- Inventory Item Stock Status Updated.
- Inventory Item Deleted.

No se encontró un handler Velo de inventario en `events.js`. Esto no prueba que no existan eventos Wix; falta verificar la suscripción de la app, receptor, autenticación, entrega y reintentos del sitio. No crear un ledger paralelo que se convierta en autoridad del stock.

### Facturas y documentos

Wix Invoices figura como aplicación instalada. No se identificó en los módulos revisados un productor conectado que archive el objeto factura original y los bytes del PDF/XML. El libro fiscal/contable no sustituye al documento fuente.

No se identificó un productor propio de facturas recibidas de proveedores. Hace falta definir el canal de recepción del archivo original y su metadato de recepción.

### Jornada laboral

Archivo: `src/backend/horario.web.js`.
- `registrarFichaje`: WebMethod de SiteMember.
- `registrarAjusteHorario`: WebMethod administrativo.
- Los writers permanecen deshabilitados por configuración.
- CMS confirma 0 registros en `REGISTROS_HORARIOS_STAFF`.

No inferir fichajes desde Bookings ni agenda.

## 3. Separación de SSOT, proyecciones y transporte

| Elemento | Clasificación | ¿Es el archivo raw? |
|---|---|---|
| Wix Bookings V2 event | Evento fuente | Sí, una vez capturado íntegro. |
| Wix eCommerce order event | Evento fuente | Sí, una vez capturado íntegro. |
| Wix Cashier Payment Event / transacción nativa | Evento/registro fuente | Sí, conservando cada hecho por separado. |
| Wix Catalog V3 inventory event | Evento fuente | Sí, una vez suscripción/delivery verificados. |
| Wix Invoices object + PDF/XML | Documento fuente | Sí, con bytes originales y metadatos. |
| `CITAS_F2` | Proyección | No. |
| `MOVIMIENTOS_CAJA`, `CAJA_ACTUAL`, `HISTORICO_CIERRES_Z` | Ledger/snapshot de negocio | No. |
| `LIBRO_ASIENTOS_CONTABLES_DETALLE`, AEAT ledger | Proyección/libro fiscal | No. |
| `WEBHOOK_CLAIM`, `CONTROL_OPERATIVO`, `REGISTRO_INTEGRACION` | Idempotencia/auditoría técnica | No. |
| `RAW Source Outbox` | Outbox de transporte | Es staging técnico, no productor; actualmente vacía. |
| C3 quarterly package | Derivado contable agregado/normalizado | No. |

## 4. Estado de código raw y destino M365

- Contrato común: `src/backend/schemas/raw-source-envelope-1.0.0.schema.json`.
- Construcción/serialización: `src/backend/rawSource/rawEnvelope.js`.
- Frontera pública: `src/backend/exports/rawSourceWriter.js`.
- Core: `src/backend/exports/rawSourceWriterCore.js`.
- Outbox: `src/backend/exports/rawSourceOutbox.js`.
- Enrutamiento: `src/backend/exports/rawSharePointRouting.js`.
- Transporte Graph y read-back: `src/backend/exports/sharePointGraph.js`.

**Resultado de la revalidación:** `EXTERNAL_INTEGRATION_READ_ONLY=true`; la outbox CMS contiene cero eventos; el escritor público devuelve `RAW_WRITER_EXTERNAL_READ_ONLY`; el core solo admite `synthetic-qa`. No hay productores de dominio conectados a `writeRawSourceEvent` en el código inspeccionado. No se activó ningún flujo ni se escribió en SharePoint.

## 5. Matriz de cierre de P0-01

| Verificación | Resultado |
|---|---|
| Enumerar todas las colecciones CMS | PASS — 45/45 consultadas. |
| Consultar recuentos CMS sin exponer datos | PASS — 45/45 consultas completadas, 0 fallos. |
| Inventariar handlers Velo exportados | PASS estático — 8 exports identificados. |
| Inventariar escritores TPV/caja/jornada | PASS estático — módulos principales identificados. |
| Distinguir evento fuente, snapshot, proyección y ledger | PASS documental. |
| Verificar suscripciones REST efectivas de inventario/pagos/facturas | PENDIENTE — no se afirma que estén activas. |
| Verificar eventos entregados en Wix Runtime | PENDIENTE — requiere entorno publicado y pruebas sintéticas controladas. |
| Conectar productores a raw outbox | PENDIENTE — siguiente tarea, no incluida en P0-01. |

## 6. Pruebas y seguridad

Pruebas realizadas:
1. Wix REST GET de listado de colecciones: 45 colecciones.
2. Wix REST POST Query Data Items para cada colección, límite 1 y `returnTotalCount=true`: 45 consultas correctas, 0 fallos.
3. Inspección estática de los archivos fuente enumerados y contratos de productor.
4. Revisión de configuración: latch read-only y gates fiscales/laborales cerrados.

No se ejecutaron escrituras Wix, Graph, SharePoint ni Power Automate. No se leyeron secretos ni valores de registros personales/fiscales. La prueba de recuentos es de lectura; no acredita disponibilidad de eventos en Runtime.

## 7. Decisión y siguiente tarea

**P0-01 queda completada y testada en el alcance de inventario documental/CMS.** No significa que la captura raw esté implementada ni que el sitio esté listo para producción.

Siguiente tarea, separada y no iniciada aquí: **P0-02 — Resolver fuente autoritativa por canal y evento, especialmente eCommerce Orders frente a Stores Orders, y especificar los productores de pagos/transacciones.** Después se abordará la captura raw previa a normalización.

Mantener:
- `EXTERNAL_INTEGRATION_READ_ONLY=true`
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`
- writers de jornada deshabilitados
- SharePoint/Power Automate sin activación de producción
