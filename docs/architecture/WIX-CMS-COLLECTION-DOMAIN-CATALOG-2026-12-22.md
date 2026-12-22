# Catálogo de colecciones CMS y contratos de dominio — Marian Madrid

**Corte del inventario fuente:** 2026-12-22 · **Site ID:** 188bed94-177c-4bc9-a9f0-35080d874f3e · **Estado:** inventario de esquema, no aprobación de exportación.

Derivado del registro campo a campo v1.4.0. El JSON contiene 1.230 campos, tipos, placeholders QA, estado de linaje y referencias estáticas de código por campo para siete dominios prioritarios. El documento [WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE](WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22.md) explica el método y las limitaciones. Se localizaron referencias literales para 357 de 481 campos examinados; 124 no aparecen en los módulos inspeccionados. Esto no demuestra por sí solo productor/consumidor semántico, ni sustituye lectura live Wix, subesquemas anidados o aprobación de exportación.

## Reglas de lectura

- NATIVE identifica colecciones CMS propias; WIX_APP identifica colecciones gestionadas por apps Wix. Una colección WIX_APP no se convierte en SSOT del dominio por aparecer en CMS: usar API/eventos oficiales y resolver duplicidades.
- NATIVE_LEGACY_ENVELOPE_ONLY significa mapping genérico heredado, no columna legal aprobada.
- Destinos son candidatos de arquitectura, no permiso de exportación ni evidencia de que la carpeta exista.
- Members, Forms, Marketing y configuraciones internas quedan excluidos por defecto; no hacer dumps masivos.
- Exportación solo con mapping aprobado por campo, finalidad/base jurídica, acceso/retención, productor identificado y test.

## Inventario agregado

| Tipo | Colecciones | Campos |
|---|---:|---:|
| NATIVE | 16 | 756 |
| WIX_APP | 29 | 474 |
| **Total** | **45** | **1230** |

## Catálogo de colecciones

| Colección exacta | Tipo | Revisión | Campos | Dominio/función y autoridad | Política actual | Destino candidato |
|---|---|---:|---:|---|---|---|
| AeatFiscalLedger | NATIVE | 2 | 20 | Fiscal SIF — Ledger técnico fiscal futuro; no es fuente de ventas ni debe escribirse en MVP. | FUTURE_SIF_EVIDENCE_ONLY | 04_Libros_Registro_AEAT/SIF_Futuro |
| AeatFiscalOutbox | NATIVE | 2 | 29 | Fiscal SIF — Cola técnica de remisión fiscal heredada; no reactivar como transporte documental. | FUTURE_SIF_EVIDENCE_ONLY | 08_Auditoria_y_Trazabilidad |
| Blog/Categories | WIX_APP | 4 | 11 | Contenido web — Categorías editoriales; no ledger. | EXCLUDE_NON_BUSINESS_LEDGER | — |
| Blog/Posts | WIX_APP | 0 | 27 | Contenido web — Publicaciones editoriales; excluir de libros económicos. | EXCLUDE_NON_BUSINESS_LEDGER | — |
| Blog/Tags | WIX_APP | 0 | 7 | Contenido web — Etiquetas editoriales; excluir de libros económicos. | EXCLUDE_NON_BUSINESS_LEDGER | — |
| Bookings/Schedule | WIX_APP | 0 | 5 | Reservas — Configuración de disponibilidad; no equivale a reserva confirmada. | WIX_APP_API_REVIEW | 08_Auditoria_y_Trazabilidad (solo evidencia mínima si procede) |
| Bookings/Services | WIX_APP | 5 | 20 | Reservas/catálogo — Catálogo de servicios y precio publicado; no prueba de venta/ingreso. | WIX_APP_API_REVIEW | 08_Auditoria_y_Trazabilidad (referencia mínima) |
| Bookings/Staff | WIX_APP | 0 | 3 | Reservas/laboral — Recursos staff; referencia restringida, no perfil laboral completo. | WIX_APP_API_REVIEW | 07_Laboral_RD8_2019 (solo ID mínimo y con finalidad) |
| CajaActual | NATIVE | 24 | 87 | TPV/caja — Snapshot de caja; no ledger ni origen de movimientos. | NATIVE_LEGACY_ENVELOPE_ONLY | 03_Cierres_Z_Diarios (snapshot técnico si aprobado) |
| CampaignManager/campaigns | WIX_APP | 0 | 32 | Marketing — Campañas y widgets; no exportar como registro económico. | EXCLUDE_NON_BUSINESS_LEDGER | — |
| CampaignManager/userConfig | WIX_APP | 0 | 5 | Marketing — Preferencias/configuración de marketing; excluir. | EXCLUDE_NON_BUSINESS_LEDGER | — |
| CitasF2 | NATIVE | 61 | 30 | Reservas — Proyección auxiliar F2; no es fuente de Bookings ni reserva comercializable. | NATIVE_LEGACY_ENVELOPE_ONLY | 08_Auditoria_y_Trazabilidad (solo referencia técnica) |
| ComplementosCatalogo | NATIVE | 144 | 17 | Catálogo TPV — Maestro de complementos/servicios; no es venta ni movimiento de stock. | NATIVE_LEGACY_ENVELOPE_ONLY | 08_Auditoria_y_Trazabilidad (referencia versionada si procede) |
| ConfigRegistroJornada | NATIVE | 1 | 24 | Laboral — Configuración de reglas de jornada; acceso restringido. | NATIVE_RESTRICTED_CONFIG | 07_Laboral_RD8_2019 (solo política aprobada) |
| ControlOperativo | NATIVE | 97 | 34 | Operación técnica — Eventos/control/dedupe; payload libre requiere revisión de minimización y schema. | NATIVE_TECH_METADATA_ONLY | 08_Auditoria_y_Trazabilidad |
| eCommerce/Orders | WIX_APP | 0 | 46 | Pedidos/eCommerce — La Orders API de Wix eCommerce es la fuente autoritativa del pedido; CMS eCommerce/Orders es vista/colección sincronizada. Confirmar API/eventos por operación y no duplicar con Stores/Orders. | WIX_APP_API_REVIEW | 08_Auditoria_y_Trazabilidad y referencia en 01 cuando factura vinculada |
| Forms/subscribers03 | WIX_APP | 0 | 6 | Marketing/Forms — Suscriptores y datos de contacto; excluir de libros fiscales/laborales. | EXCLUDE_PERSONAL_DATA | — |
| HistoricoCierresZ | NATIVE | 49 | 67 | TPV/caja Z — Colección histórica heredada. No se encontró callsite activo de insert en el código inspeccionado; el cron la consulta por Z_fecha. El Z v3 se escribe en MovimientosCaja y proyecta CajaActual. | LEGACY_READ_ONLY_NO_ACTIVE_WRITER_FOUND | No usar como origen Z v3; revisar histórico por separado |
| LibroAsientosContablesDetalle | NATIVE | 10 | 104 | Contabilidad — Writer appendAccountingEntry disponible, pero sin caller de negocio localizado. Exige líneas balanceadas y subcampos anidados accountCode/debitAmount/creditAmount/cashMovementId en desgloseDetallado. Sin plan de cuentas ni mapping PGC aprobado. | WRITER_PRIMITIVE_NO_CALLER_NO_PGC_MAPPING | 04_Libros_Registro_AEAT / 05 gestoría solo tras aprobación |
| Locations/Locations | WIX_APP | 6 | 17 | Ubicaciones — Localización del negocio; solo referencia mínima. | WIX_APP_API_REVIEW | 08_Auditoria_y_Trazabilidad (referencia mínima) |
| MapaStaff | NATIVE | 144 | 52 | Laboral/identidad — Mapa de identidades y datos fiscales/contacto; acceso restringido y allowlist. | NATIVE_RESTRICTED_PII | 07_Laboral_RD8_2019 (solo campos estrictamente exigibles) |
| Marketing/Coupons | WIX_APP | 0 | 23 | Marketing/descuentos — Solo el descuento aplicado desde transacción fuente, no el catálogo completo. | EXCLUDE_NON_BUSINESS_LEDGER | — |
| Members/Badges | WIX_APP | 0 | 11 | Members — Insignias de usuarios; excluir. | EXCLUDE_PERSONAL_DATA | — |
| Members/FullData | WIX_APP | 0 | 28 | Members — Perfil completo con datos personales/sensibles; excluir por defecto. | EXCLUDE_PERSONAL_DATA | — |
| Members/PrivateMembersData | WIX_APP | 4 | 15 | Members — Datos privados de miembros; excluir por defecto. | EXCLUDE_PERSONAL_DATA | — |
| Members/PublicData | WIX_APP | 0 | 12 | Members — Perfil público; no usar como fuente fiscal/laboral. | EXCLUDE_PERSONAL_DATA | — |
| MovimientosCaja | NATIVE | 119 | 118 | TPV/caja — Ledger de movimientos; preservar cada movimiento tipado y relación con venta/pago/devolución. | NATIVE_LEGACY_ENVELOPE_ONLY | 03_Cierres_Z_Diarios y 08 trazabilidad |
| RawSourceOutbox | NATIVE | 19 | 35 | Integración RAW heredada — callsites siguen en TPV, Z, reservas, fichajes y eventos eCommerce, pero dispatch por defecto no inyecta adaptador atómico y falla con RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED; wrapper lo oculta como best-effort. Job de recuperación cada 2h sigue declarado. No es captura fiable ni arquitectura objetivo. | LEGACY_NON_DURABLE_DISPATCH_PENDING_RETIREMENT | — |
| RegistroIntegracion | NATIVE | 5 | 21 | Integración técnica — Estado de entrega; schema incluye payload que no debe copiarse ni ampliarse sin migración. | NATIVE_TECH_METADATA_ONLY | 08_Auditoria_y_Trazabilidad |
| RegistrosHorariosStaff | NATIVE | 3 | 48 | Laboral/jornada — Writer registrarFichajeCore definido, pero STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false y ADJUSTMENTS_ENABLED=false. Campos diarios clockInAt/clockOutAt y pausas no los escribe el writer actual. | WRITER_DEFINED_BUT_DISABLED | 07_Laboral_RD8_2019 solo tras habilitación autorizada y prueba de jornada diaria |
| ServiciosCatalogo | NATIVE | 206 | 43 | Catálogo servicios — Maestro de servicios/precios; no operación de venta. | NATIVE_LEGACY_ENVELOPE_ONLY | 08_Auditoria_y_Trazabilidad (referencia mínima) |
| StoreCatalog/Brands | WIX_APP | 0 | 6 | Stores/catálogo — Maestro de marcas; no ledger. | EXCLUDE_NON_BUSINESS_LEDGER | — |
| StoreCatalog/Categories | WIX_APP | 0 | 17 | Stores/catálogo — Categorías de producto; no ledger. | EXCLUDE_NON_BUSINESS_LEDGER | — |
| StoreCatalog/Info sections | WIX_APP | 0 | 9 | Stores/catálogo — Textos informativos de producto; no ledger. | EXCLUDE_NON_BUSINESS_LEDGER | — |
| StoreCatalog/Inventory | WIX_APP | 0 | 17 | Stores/inventario — Estado actual de stock por variante/ubicación; no historial de movimientos. | WIX_APP_API_REVIEW | 06_Inventario_y_Stock (snapshot solo tras validar API) |
| StoreCatalog/Product options & modifiers | WIX_APP | 0 | 12 | Stores/catálogo — Opciones y modificadores; no ledger. | EXCLUDE_NON_BUSINESS_LEDGER | — |
| StoreCatalog/Products | WIX_APP | 0 | 42 | Stores/catálogo — Catálogo de productos; maestro, no venta ni movimiento. | WIX_APP_API_REVIEW | 06_Inventario_y_Stock (catálogo snapshot mínimo) |
| StoreCatalog/Ribbons | WIX_APP | 0 | 6 | Stores/catálogo — Etiquetas comerciales; excluir. | EXCLUDE_NON_BUSINESS_LEDGER | — |
| StoreCatalog/Variants | WIX_APP | 0 | 16 | Stores/catálogo — Variantes/SKU; maestro, no movimiento de inventario. | WIX_APP_API_REVIEW | 06_Inventario_y_Stock (referencia mínima) |
| Stores/Collections | WIX_APP | 0 | 5 | Stores/catálogo — Colecciones comerciales; excluir de libros. | EXCLUDE_NON_BUSINESS_LEDGER | — |
| Stores/InventoryItems | WIX_APP | 0 | 6 | Stores/inventario — Estado de inventario; no acredita entradas/salidas históricas. | WIX_APP_API_REVIEW | 06_Inventario_y_Stock (snapshot si procede) |
| Stores/Orders | WIX_APP | 0 | 23 | Pedidos/Stores — Colección de sistema read-only observada; no SSOT. No exportar como segunda venta; reconciliar ID solo para auditoría si procede. | WIX_APP_API_REVIEW | 08_Auditoria_y_Trazabilidad y referencia en 01 si procede |
| Stores/Products | WIX_APP | 7 | 35 | Stores/catálogo — Catálogo de productos; no operación económica. | WIX_APP_API_REVIEW | 06_Inventario_y_Stock (snapshot mínimo) |
| Stores/Variants | WIX_APP | 0 | 12 | Stores/catálogo — Variantes de productos; no movimiento de stock. | EXCLUDE_NON_BUSINESS_LEDGER | — |
| TransaccionesTPV | NATIVE | 8 | 27 | TPV ventas — Registro de venta TPV; validar líneas, IVA, número/serie, estado y documento original. | NATIVE_LEGACY_ENVELOPE_ONLY | 01_Facturacion_Emitida/Tickets_TPV_Individuales; 04 libros derivados |

## Contratos de dominio y brechas transversales

### TPV, pagos y caja
- TransaccionesTPV es candidato de origen para venta TPV; el inventario muestra lineas como campo compuesto, pero no contiene schema anidado ni demuestra que cada línea incluya SKU, cantidad, precio, descuentos, bases, tipos/cuotas y referencias.
- MovimientosCaja es ledger de movimientos; no convertir CajaActual (snapshot) en movimientos. Cada movimiento necesita tipo semántico, importe/unidad menor, medio, fecha/hora, actor, vínculo a venta/pago/devolución y estado de conciliación.
- Pagos mixtos requieren fuente de pago real y relación uno-a-muchos con la venta. No inferir el cobro a partir de medioPago si la transacción admite varios medios.
- HistoricoCierresZ no es el destino canónico del Z v3. tpvCierres.web.js es el único ejecutor de Z y persiste el ticket lógico y movimiento CIERRE en MovimientosCaja; actualiza CajaActual. verifyNightlyZClosing solo lee HistoricoCierresZ y alerta si falta el registro heredado. No crear un cierre mediante PA/Excel.

### Facturación y contabilidad
- No se ha acreditado colección NATIVE específica de facturas recibidas/proveedores ni API/plataforma Wix que emita/reciba factura B2B. Requiere elegir canal de emisión/recepción, preservar original en sintaxis admitida (UBL/Facturae/EDIFACT/Peppol BIS), copia fiel UBL/acuse si plataforma privada, estados y pagos. No convertir SharePoint/PA en plataforma emisora.
- LibroAsientosContablesDetalle tiene un writer appendAccountingEntry que requiere accountCode de seis dígitos, debitAmount y creditAmount dentro de desgloseDetallado; el inventario plano solo ve el campo OBJECT. No se encontró caller de negocio y no hay plan de cuentas/reglas PGC aprobados. No inferir ni automatizar asientos.
- No se ha aprobado workbook, hoja o encabezado fiscal exacto. Para importación AEAT el XLSX normalizado consultado tiene hojas oficiales y límite 4 MB, acumulado YTD; no dividir por trimestre. Los campos se mantienen sin destino legal.

### Reservas y pedidos
- Bookings/* debe leerse mediante API/eventos oficiales Bookings V2. La tabla CMS WIX_APP es inventario, no contrato de evento.
- La Orders API de Wix eCommerce es la fuente autoritativa del pedido; CMS eCommerce/Orders es vista/colección sincronizada. Stores/Orders es colección de sistema read-only observada, no SSOT ni segunda venta.
- Mantener F1 reservable/comercializable y F2 auxiliar no reservable por cliente.

### Laboral e inventario
- RegistrosHorariosStaff tiene writer definido pero deshabilitado (WRITES_ENABLED=false; ADJUSTMENTS_ENABLED=false). El writer registra eventos firmados, no un resumen diario completo; clockInAt/clockOutAt, pausas y minutos planificados/trabajados no son asignados por ese writer. No declarar cumplimiento laboral ni exportar como registro completo.
- StoreCatalog/Inventory y Stores/InventoryItems son estados/snapshots; no se ha identificado fuente de movimientos completa (compras, ventas, ajustes, mermas y devoluciones).
- Separar permisos laborales de fiscal/contable; limitar campos de identidad y contacto.

### Integración
- RegistroIntegracion contiene actualmente un campo payload; el nuevo contrato prohíbe usarlo como segunda copia de hechos de negocio. No reutilizarlo para payload completo sin migración y aprobación.
- RawSourceOutbox permanece en inventario y código heredados, pero el dispatch predeterminado no tiene adaptador atómico y no garantiza captura durable. Retirada requiere PR técnica separada, callsites/callers cero, job/endpoints/tests actualizados y conservación de evidencia.
- Colecciones NATIVE con prefijo AEAT quedan fuera del MVP y no se usan para recrear/remitir registros fiscales.

## Campos y esquema exacto

El JSON enlazado es el registro técnico autoritativo de cada campo e incluye colección, revisión, nombre, tipo Wix, required, readOnly, systemField, ruta candidata, política, estado y QA placeholders únicos. Los valores canónicos de sourceApi/sourceEvent/productor/consumidor/privacidad/finalidad/base legal/retención/transformación/workbook/hoja/columna siguen pendientes; los placeholders no son datos reales ni autorizan exportación. Actualizar al cambiar la revisión de cualquier colección.

## Definition of Done

1. Releer live las 45 colecciones y revisiones en F0 antes de implementar.
2. Inspeccionar código de cada productor/consumidor y API oficial por dominio.
3. Obtener ejemplos controlados QA por tipo de operación, incluyendo campos compuestos y referencias.
4. Definir invariantes y campos requeridos para cada registro original.
5. Completar mapping legal campo a campo o exclusión justificada.
6. Verificar retención, base jurídica, ACL y segregación por biblioteca.
7. Probar escritura Wix, lectura posterior, exportación, read-back y conciliación con SHA/IDs.
8. No declarar aprobado un dominio con colecciones vacías, schema incompleto o productor desconocido.

**Estado:** catálogo generado desde inventario del 2026-12-22; productores/consumidores, payloads compuestos, registros reales y mapping legal siguen pendientes de validación.
