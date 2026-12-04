# Hito 4 — Decisión y simplificación del TPV

**Fecha:** 2026-12-01  
**Issue:** #791  
**Main baseline:** `fce16db8a655e80f31df582e7ea716587df17e93`  
**Rama documental:** `docs/hito4-tpv-decision-baseline-2026-12-01`  
**Estado:** INICIADO — auditoría técnica/documental completada; decisiones de negocio y validaciones de cuenta pendientes.

## 1. Objetivo del hito

Determinar si Marian Madrid necesita mantener un TPV personalizado o si Wix nativo cubre el flujo presencial. Si se mantiene, reducirlo a las capacidades diferenciales imprescindibles, sin duplicar catálogo, inventario, pedidos, pagos, miembros ni facturación.

No se han realizado cambios funcionales, migraciones, escrituras Wix, pagos, pedidos, reservas, movimientos de caja ni publicaciones en esta intervención.

## 2. Reconciliación de repositorio y corrección del informe Qwen

**[Verificado en GitHub]** El workspace de Qwen descrito como `HEAD 29084a2`, shallow/graft y sin remoto, no representa el árbol actual de `main`.

- PR #783: MERGED; merge SHA `32e5f000f5dfdcddfc749a58dc34b6142ca918e7`.
- PR #790: MERGED; merge SHA `fce16db8a655e80f31df582e7ea716587df17e93`.
- Los módulos de simulación y el puente sí existen en el repositorio oficial.

Rutas verificadas en `main`:
- `#htmlTPV.txt`
- `src/pages/TPV.yl5th.js`
- `src/public/tpvPageController.js`
- `src/backend/tpv/tpvPaymentSimulator.js`
- `src/backend/tpv/tpvPaymentSimulation.web.js`

Contrato:
- Acción: `PAYMENT_SIMULATE`
- WebMethod: `simularPasarelaPago`
- Función pura: `simulateTpvGatewayPayment`

El simulador devuelve resultados deterministas y declara `providerCalled:false`, `realPayment:false`, `persisted:false`, `externalSideEffects:false`, `dataPlane:NO_CMS_ACCESS`. No es un cobro ni una confirmación de pago Wix.

## 3. Entorno Wix actual

**[Ejecutado en Wix GetSiteContext, 2026-12-01]**
- Sitio: Marian Madrid Peluquería y Estética.
- Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- Estado: **Published**.
- Editor Type devuelto por Wix: `Editor`.
- Velo habilitado; EUR; Europe/Madrid; región ES.
- Aplicaciones instaladas: Bookings, Stores Catalog V3, Gift Cards, Invoices V1, Payments, Members Area, Forms & Payments, Blog y Promote SEO.

Esta lectura actual sustituye las anotaciones anteriores de estado Draft. No se ha publicado ni cambiado nada en esta intervención.

**Consecuencia de QA:** no ejecutar escrituras E2E por defecto. Los pedidos/Bookings nativos y las automatizaciones pueden producir efectos sobre el sitio publicado. La existencia de datos sintéticos anteriores a 2027 no convierte una escritura en inocua ni garantiza aislamiento Sandbox.

No se ha verificado el estado de activación/verificación de la cuenta Wix Payments, la disponibilidad de hardware ni el estado de `WIX_STORAGE_STATE_B64`.

## 4. Arquitectura TPV actual — módulos y responsabilidades

| Módulo | Responsabilidad comprobada |
|---|---|
| `src/backend/internalConfig.js` | `TPV_COLLECTIONS` lógicas, medios de pago, política y enums |
| `src/backend/tpv/tpvUtils.js` | importes en céntimos, IDs, idempotencia, fingerprints y validaciones |
| `src/backend/tpv/tpvContext.js` | contexto de sitio/ledger |
| `src/backend/tpv/tpvRepository.js` | persistencia lógica, proyección CajaActual, locks, idempotencia y consultas |
| `src/backend/tpv/tpvCaja.web.js` | bootstrap, lectura y apertura de sesión |
| `src/backend/tpv/tpvVentas.web.js` | preparación, persistencia comercial, pedido nativo, recuperación y read-back |
| `src/backend/tpv/tpvNativeCommerce.js` | Create Order, lectura/recuperación del pedido y Add Payments offline para efectivo |
| `src/backend/tpv/tpvNativeOrderPayload.js` | contrato de pedido Wix, líneas, impuestos, canal POS y opciones de notificación |
| `src/backend/tpv/tpvSalePreparation.js` | catálogo nativo y cálculo de impuestos Wix |
| `src/backend/tpv/tpvCatalogo.web.js` | lectura de servicios Bookings y productos/variantes Stores V3, staff y clientes |
| `src/backend/tpv/tpvMovimientos.web.js` | movimientos de caja, lectura y exportaciones |
| `src/backend/tpv/tpvCierres.web.js` | resumen, Ticket X y Ticket Z |
| `src/backend/tpv/tpvAuditoria.web.js` | lectura de auditoría |
| `src/backend/tpv/tpvExport.web.js` | exportación de movimientos |
| `src/backend/tpv/tpvPermisos.web.js` | capabilities TPV por identidad/rol |
| `src/backend/tpv/tpvPaymentSimulator.js` | doble determinista de contrato PSP sin efectos |
| `src/backend/tpv/tpvPaymentSimulation.web.js` | WebMethod protegido para simulación |
| `src/public/tpvPageController.js` | bridge y dispatch de operaciones |
| `src/pages/TPV.yl5th.js` | montaje del HTML Component |
| `#htmlTPV.txt` | interfaz de caja, catálogo, ticket, pagos, movimientos y cierres |

**No crear un segundo repositorio TPV, nuevas colecciones `TPV_QA_*` ni una política paralela.** `TPV_COLLECTIONS` contiene discriminadores lógicos, no nombres de colecciones CMS físicas.

El comentario de `internalConfig.js` identifica como fuentes físicas:
- eventos de cajón/movimientos: `MovimientosCaja`;
- ventas comerciales: `TransaccionesTPV`;
- auditoría: `ControlOperativo`;
- sesiones: `CajaActual`.

El repositorio debe seguir siendo el punto común de persistencia/proyección. Mantener locks, idempotencia, append-only y trazabilidad hasta demostrar mediante pruebas que una garantía puede retirarse.

### Clasificación sintético/real por fecha

- `TPV_RUNTIME_POLICY.SOURCE_TYPE` vale `TPV`: identifica el origen/dominio, no la naturaleza real o sintética.
- `src/backend/tpv/tpvRecordNature.js::createTpvRecordMetadata()` persiste `recordTimestamp`; no introduce un modo de negocio distinto.
- Conforme a la directriz del propietario, la clasificación previa a 2027 debe derivarse del timestamp del registro/operación. No añadir flags de entorno que creen rutas funcionales diferentes.
- **Pendiente técnico:** comprobar que todos los agregadores, filtros fiscales, exportaciones y consumidores aplican el mismo corte temporal y no clasifican por `sourceType`, `isSynthetic` o flags divergentes.

## 5. Qué hace hoy el TPV

### Catálogo e impuestos

- Servicios: consulta de Wix Bookings mediante `services.queryServices`.
- Productos/variantes: consulta de Wix Stores Catalog V3 mediante `productsV3`.
- La preparación valida precio/catálogo y utiliza `taxSettings.getTaxSettings` y `taxCalculation.calculateTax`.
- La gestión de inventario se delega en el pedido Wix; no debe añadirse un stock paralelo.
- Servicios con precio no fijo quedan fuera del contrato actual de preparación.

### Pedido y cobro

- `tpvNativeOrderPayload.js` genera pedido Wix con `channelInfo.type=POS`, referencia externa, estado `APPROVED` y `paymentStatus=NOT_PAID`.
- Las opciones de pedido deshabilitan notificaciones al comprador y al negocio.
- El inventario depende de la estrategia nativa de aprobación/configuración Wix; no inferir el momento de decremento sin verificar el ajuste del sitio.
- El bridge actual `SALE_REGISTER` fuerza `pagos: []`, `medioPago: null` y `paymentStatus: PENDING`. La interfaz muestra cobros deshabilitados y deshabilita todos los controles de pago.
- Sin embargo, `tpvVentas.web.js` contiene una ruta de Add Payments para efectivo offline a través de `orderTransactions.addPayments`, y `tpvPermisos.web.js` publica `acceptPayment: true`. Esta diferencia entre capability, UI/bridge y WebMethod es una **inconsistencia contractual que debe resolverse** antes de habilitar cobros. No se ha ejecutado ni invocado.
- `PAYMENT_SIMULATE` no persiste y no confirma un pago nativo.
- Devoluciones: deshabilitadas en el controller (`TPV_REFUND_DISABLED`); no existe en el flujo actual una devolución externa confirmada.
- La cancelación de un pedido no pagado no equivale a reembolsar un pedido pagado.

### Caja, tickets y hardware

- Hay operaciones de sesión, movimientos de caja, resumen, historial, Ticket X/Z y exportación.
- Las capabilities de Ticket X/Z y exportaciones están limitadas a ADMIN; la lectura de auditoría excluye ESTILISTA.
- Impresión física: no integrada (`printReceipt:false`); hardware desactivado (`HARDWARE_ENABLED:false`).
- La UI presenta impresión de ticket como pendiente.

### Bonos y tarjetas regalo

- Wix Gift Cards está instalado.
- El enum de medios contiene `BONO` y `TARJETA_REGALO`, pero la UI indica que el saldo no es verificable y mantiene ambas opciones deshabilitadas.
- La existencia de Wix Gift Cards no acredita que el canje esté integrado en el TPV custom.

### Facturación

- Wix Invoices V1 está instalado.
- En los módulos TPV revisados no se ha identificado un flujo completo de emisión/rectificación de factura desde la venta presencial.
- El cálculo fiscal del pedido Wix no equivale por sí mismo a una factura emitida ni a conformidad SIF/VERI*FACTU.
- Mantener la emisión fiscal separada y deshabilitada hasta que se determine una única autoridad de facturación y se complete el hito fiscal correspondiente.

## 6. Roles y capabilities actuales

**[Verificado en código]** `security.js` resuelve la identidad desde el miembro autenticado y su ficha staff. Los roles permitidos por el guard TPV son:
- `ADMIN`
- `GESTION`
- `ESTILISTA`

La respuesta de `obtenerPermisosTPV` expone lectura, catálogo, búsqueda de clientes, resumen, creación de venta, apertura de sesión y movimientos; algunas acciones se limitan a ADMIN. Esto es un contrato actual de código, no una aprobación de negocio ni una prueba Runtime de cada identidad.

Pendiente de decisión: quién puede vender, cobrar, abrir/cerrar caja, hacer arqueos, emitir X/Z, exportar, devolver y acceder a auditoría. No elevar roles globales ni inferir autorización a partir de emails.

## 7. Comparativa Wix nativo — fuentes oficiales

La documentación actual de Wix aporta estas capacidades:

1. **Wix Mobile POS:** permite vender servicios Bookings, productos Stores y tarjetas regalo en un mismo pedido; acepta efectivo en todas las regiones. La guía de configuración enumera SumUp como integración de terceros disponible en España.
2. **Wix Payments POS:** la solución POS de Wix con Wix Payments como proveedor está disponible, según la ayuda consultada, para comerciantes de EE. UU., Canadá y Reino Unido; no es una opción equivalente para el comercio español.
3. **Create Order:** la API oficial permite registrar pedidos externos/POS y después registrar pagos mediante Add Payments. La documentación advierte que la aprobación del pedido puede enviar confirmación y que la estrategia de aprobación controla cuándo se reduce inventario. El payload actual del TPV suprime notificaciones, pero debe mantenerse la comprobación en cada flujo.

Fuentes:
- Wix Mobile POS y Bookings: https://support.wix.com/es/article/pos-de-wix-bookings-reservar-servicios-y-aceptar-pagos-con-la-app-wix
- Wix Mobile POS y países/integraciones: https://support.wix.com/es/article/pos-m%C3%B3vil-de-wix-configurar-un-punto-de-venta
- Wix Payments POS y países: https://support.wix.com/es/article/habilitar-el-punto-de-venta-pos-para-wix-payments
- Wix Create Order API: https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/create-order

**Conclusión técnica provisional:** no está justificado replicar catálogo, inventario, pedidos, pagos o gift cards si Wix Mobile POS cubre el flujo real. Sí puede existir una necesidad diferencial de caja interna, permisos por staff, movimientos, arqueo, cierres X/Z, trazabilidad o interfaz adaptada. Hay que comparar el flujo de la cuenta concreta antes de retirar el TPV custom.

## 8. Recomendación técnica provisional

Mantener provisionalmente el TPV custom solo como **capa mínima de caja/operación interna**, mientras se valida Wix Mobile POS + SumUp:

- Catálogo y precios: Wix Bookings / Stores V3.
- Impuestos: cálculo nativo Wix.
- Pedidos: Wix eCommerce.
- Inventario: Wix Stores, sin ledger paralelo.
- Pagos: solo método nativo/proveedor expresamente aprobado y probado; no confundir Add Payments offline con captura de tarjeta.
- Gift Cards: Wix Gift Cards nativo, solo después de integrar y probar consulta/canje.
- Caja: conservar únicamente sesión, movimientos, arqueo, X/Z y auditoría que no cubra la solución nativa.
- Factura/SIF: una autoridad de emisión; no duplicar Wix Invoices y SIF propio.
- Hardware/impresión: mantener deshabilitados hasta elegir proveedor y comprobar integración.
- Devoluciones: no habilitar hasta diseñar el flujo nativo de refund y su reflejo append-only.

No ejecutar esta recomendación como cambio de código hasta que se apruebe el alcance funcional.

## 9. Tareas Hito 4

### Completadas autónomamente
- [x] Reconciliar el informe Qwen con el árbol real de `main`; verificar que PR #783 está integrada y los módulos existen.
- [x] Leer el contexto actual Wix y registrar estado Published y aplicaciones instaladas.
- [x] Inventariar módulos TPV, catálogo, persistencia, caja, ventas, cierres, permisos y simulador.
- [x] Identificar el conflicto `acceptPayment:true` vs UI/bridge sin cobros y ruta backend Add Payments.
- [x] Identificar alcance incompleto de Gift Cards, devoluciones, impresión/hardware y facturación.
- [x] Contrastar capacidades POS con documentación oficial Wix.
- [x] Crear issue de seguimiento #791.

### Pendiente de decisión del propietario
- [x] Mantener TPV propio; decisión confirmada el 2026-12-03.
- [ ] Aprobar matriz de roles y capacidades.
- [ ] Confirmar si el TPV vende productos, servicios, gift cards, bonos/paquetes, cargos personalizados y descuentos.
- [x] Mantener el cobro con datáfono externo y confirmación del operador; Wix `Add Payments` solo registra el pago offline ya recibido, no ejecuta el cargo. Confirmado el 2026-12-03.
- [ ] Definir documento de salida: recibo, pedido, factura o combinación; y su autoridad.
- [ ] Definir política de devoluciones y canje de bonos/tarjetas regalo.

### Pendiente técnico autónomo tras la decisión
- [ ] Mapa exhaustivo de consumidores e imports del TPV y de cada capability.
- [ ] Resolver la discrepancia `acceptPayment` / controller / WebMethod Add Payments.
- [ ] Verificar settings de inventario y notificaciones del pedido Wix.
- [ ] Verificar integración real Wix Mobile POS/SumUp disponible en la cuenta.
- [ ] Proponer módulos a conservar/retirar con dependencias y plan de rollback.
- [ ] Añadir tests de contrato y ejecutar CI sobre PR.
- [ ] Runtime read-only y, solo con aislamiento aprobado, pruebas de escritura sintéticas.

## Actualización de decisión — 2026-12-03

El propietario confirma mantener el TPV propio y cobrar en un datáfono externo. Para tarjeta/Bizum, el flujo aprobado es la confirmación del operador tras completar el cobro externo y el registro posterior del pago offline en Wix. Esto **no** es una integración de captura con Wix Payments ni una conexión API al datáfono; no se debe describir `Add Payments` como pasarela o autorización bancaria.

La decisión resuelve la alternativa custom frente a POS nativo y el flujo de registro de pago, pero no cierra la matriz de roles, alcance comercial, recibo/factura, devoluciones ni la aceptación Runtime. No se modificó configuración Wix ni se ejecutaron cobros.

## 10. Pendientes heredados que se conservan abiertos

- **Hito 1 / #435:** evidencia del HTML Component efectivo, sesión autenticada, `WIX_STORAGE_STATE_B64`, workflow read-only y aislamiento Sandbox frente a Live.
- **Hito 2 / #188, #523, #416:** Writer F1/F2, Members Area, ownership, reconciliación de seis/14 proyecciones y compensaciones financieras. No alterar históricos ni compensaciones.
- **Hito 3 / #261, #290, #520:** aceptación Runtime de permisos CMS y claims; inspección read-only del historial de automatizaciones. No disparar triggers.
- **#525:** concurrencia real de todos los escritores de CajaActual; PR #528 integrada, Runtime pendiente.
- **#237:** retirada del inventario custom solo tras inventario completo de consumidores y pruebas nativas.
- **#209:** SIF/VERI*FACTU, facturación y validación normativa.
- **#173:** Capa 3/SharePoint, transporte y read-back.
- **#521:** accesibilidad.
- **#211, #441:** E2E de pagos/webhooks y guard POS.
- **#415:** maestro fiscal/MapaStaff.
- **#159, #164, #291, #162, #223, #434, #442:** mantener abiertos hasta revalidar sus criterios de aceptación.

## 11. Estado de ejecución y límites

- **[Verificado en GitHub]** PR #783 y #790 fusionadas; los módulos indicados existen en main.
- **[Verificado en código]** auditoría estática de los archivos enumerados.
- **[Ejecutado en Wix API]** GetSiteContext; estado Published y apps instaladas.
- **[Verificado por documentación oficial]** capacidades y limitaciones regionales POS indicadas arriba.
- **[No comprobado]** disponibilidad efectiva de Wix Mobile POS/SumUp en la cuenta, estado de Wix Payments, storage state, runtime del TPV, identidad/capabilities en Preview, entrega de notificaciones, configuración real de inventario y comportamiento de caja bajo concurrencia.
- No se ejecutó ninguna prueba Runtime ni se realizaron escrituras Wix en esta intervención.

**Criterio de cierre Hito 4:** decisión de negocio registrada, arquitectura diferencial mínima aprobada, contratos de roles/pagos/pedidos/inventario/recibos/factura definidos y plan CI/Runtime trazable. Hasta entonces, Hito 4 permanece EN CURSO y no se retira ni habilita ninguna capacidad.

## Addendum oficial: disponibilidad real de SumUp y semántica Add Payments — 01-12-2026

### 1. Contradicción en documentación Wix sobre SumUp

Se contrastaron dos artículos oficiales vigentes:

- La guía específica **Wix Mobile POS: configurar un punto de venta con SumUp** enumera España entre los países disponibles y dirige a conectar SumUp desde Acepta pagos:
  https://support.wix.com/es/article/integraciones-de-pos-externos-configurar-un-punto-de-venta-con-sumup
- El artículo general **Conectar SumUp como proveedor de pagos** advierte expresamente que desde marzo de 2025 SumUp no está disponible temporalmente para nuevas conexiones; los comercios ya conectados pueden seguir procesando pagos, pero si desconectan no pueden volver a conectar:
  https://support.wix.com/es/article/conectar-sumup-como-proveedor-de-pagos

La segunda advertencia impide asumir que una nueva cuenta española pueda conectar SumUp hoy. La documentación POS puede no estar actualizada respecto al bloqueo de nuevas conexiones.

**Dato de cuenta pendiente:** comprobar en Dashboard → Acepta pagos si Marian Madrid ya tiene SumUp conectado. No desconectar ni reconectar SumUp durante la comprobación.

### 2. Restricción regional Wix Payments POS

Wix documenta que el POS con Wix Payments como proveedor está disponible únicamente para comerciantes de EE. UU., Canadá y Reino Unido; no es la alternativa de cobro con tarjeta para un comercio español:
https://support.wix.com/es/article/habilitar-el-punto-de-venta-pos-para-wix-payments

Wix Mobile POS admite efectivo en todas las regiones. La aceptación de tarjeta en España depende de una integración externa elegible y efectivamente conectada.

### 3. Semántica exacta de Add Payments

La API oficial **Add Payments**:
https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/add-payments

- Añade registros de pago al pedido.
- **No realiza el cargo real** en tarjeta ni efectivo.
- Recalcula `paymentStatus` de forma asíncrona.
- Rechaza la llamada completa si un external transaction ID ya existe en el pedido.

Por tanto, el WebMethod Add Payments solo puede registrar un pago ya cobrado externamente o efectivo ya recibido. No es una pasarela, un terminal ni un simulador de cobro. La capability `acceptPayment` no debe interpretarse como autorización para capturar tarjeta.

### 4. Efectos de Create Order

La API Create Order para POS externo:
https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/create-order

- Puede reducir inventario al crear el pedido o cuando se paga, según `orderApprovalStrategy`.
- Enviar confirmación por email cuando el pedido se aprueba.
- Debe revisarse el contrato de notificaciones/inventario antes de cualquier Runtime E2E.

### Decisión provisional revisada

- **Si SumUp ya está conectado:** Wix Mobile POS + SumUp merece una prueba aislada de compatibilidad con Bookings y Stores; no desconectar la integración.
- **Si SumUp no está conectado:** no asumir que se podrá contratar/conectar ahora. Mantener la comparación abierta y estudiar un terminal/proveedor alternativo con API soportada, sin habilitar cobros.
- El TPV custom puede conservar la capa diferencial de caja, arqueo, cierres X/Z, permisos por staff y auditoría; no debe duplicar catálogo, inventario ni pedidos nativos sin necesidad demostrada.
- Efectivo offline puede registrarse con Add Payments solo después de recibir el efectivo y con idempotencia; tarjeta exige confirmación externa del terminal/proveedor y transaction ID antes de registrar el pago en Wix.

**No se ha conectado/desconectado ningún proveedor, creado ningún pedido ni añadido pagos.** Hito 4 continúa EN CURSO hasta confirmar el estado SumUp de la cuenta y aprobar alcance funcional.

### 5. Capacidades POS nativas adicionales verificadas

La documentación de Wix Mobile POS también cubre:
- Venta conjunta de servicios Wix Bookings y productos Wix Stores en un mismo pedido.
- Canje de tarjetas regalo virtuales en ventas de productos Stores y servicios Bookings.
- Venta de tarjetas regalo físicas en POS; las virtuales solo se compran online.
- Venta presencial de planes de precios/paquetes de membresía y cobro de facturas.
- Cargos personalizados y cobro de importes libres.

Fuentes oficiales:
- Resumen POS móvil: https://support.wix.com/es/article/pos-m%C3%B3vil-de-wix-resumen-general
- Canje de tarjetas regalo virtuales: https://support.wix.com/es/article/pos-m%C3%B3vil-de-wix-acerca-de-las-tarjetas-de-regalo-virtuales-en-un-pos-m%C3%B3vil
- Venta de tarjetas regalo físicas: https://support.wix.com/es/article/pos-m%C3%B3vil-de-wix-vender-tarjetas-de-regalo-f%C3%ADsicas-en-un-pos-m%C3%B3vil
- POS Bookings: https://support.wix.com/es/article/wix-bookings-pos-selling-services-at-a-mobile-point-of-sale

Estas capacidades reducen la necesidad de implementar catálogo, gift cards, paquetes y cargos personalizados en TPV custom, **si** la combinación regional de POS + proveedor está efectivamente disponible para la cuenta. La limitación regional y la advertencia de nuevas conexiones SumUp siguen prevaleciendo hasta comprobar el proveedor activo en Dashboard.

