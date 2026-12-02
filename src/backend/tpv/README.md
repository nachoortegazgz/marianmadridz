# TPV backend — mapa operativo vigente

**Estado:** CI offline PASS histórico; Wix Runtime no aceptado; release operativo/comercial NO-GO. Consultar [STATE-NOW](../../../docs/STATE-NOW.md) para el estado fechado y no tomar SHAs de este documento como estado actual.

## Módulos por responsabilidad

- `tpvRecordNature.js`: compatibilidad de nombre; únicamente genera `recordTimestamp` UTC. No lee corte de activación ni clasifica registros.
- `tpvSalePreparation.js` / `tpvSalePreparationCore.js`: resolución de catálogo, normalización, importes e impuestos.
- `tpvWriteV1Contract.js`: elegibilidad de preescritura V1. Requiere líneas con desglose fiscal verificable y una única tasa de IVA; admite un único medio entre `EFECTIVO`, `TARJETA` y `BIZUM`. Tarjeta/Bizum exigen referencia externa y confirmación explícita; split tender se rechaza. Una lista vacía representa intención comercial no cobrada. No autoriza ni verifica el cobro externo.
- `tpvVentas.web.js`: WebMethods de preparación, creación del pedido Wix, anotación de pago offline, readback, ledger `PAGOS`, reconciliación e idempotencia. Efectivo requiere recepción física confirmada; tarjeta/Bizum requieren confirmación del terminal/app externa y referencia. No ejecuta cobros de tarjeta ni sustituye al proveedor.
- `tpvRepository.js`: persistencia de eventos físicos, proyección de sesión, idempotencia, lock y auditoría.
- `tpvCaja.web.js`, `tpvMovimientos.web.js`, `tpvCierres.web.js`, `tpvExport.web.js`: operaciones de caja/movimientos/cierres/exportación según contratos individuales.
- `tpvPermisos.web.js` / `tpvOperatorContext.js`: contexto de operador y permisos; autorización siempre backend.
- `tpvNativeDirectory.js` y `tpvMovementContracts.js`: contratos/adaptación de catálogo y movimientos.

## Colecciones

- `TransaccionesTPV`: intención comercial, estado de venta/pago, referencia externa y resultado de conciliación; no sustituye al ledger físico de caja.
- `MovimientosCaja`: ledger físico canónico; no se borra. Las operaciones contabilizadas se corrigen mediante eventos compensatorios trazables.
- `CajaActual`: proyección de sesión.
- `ControlOperativo`: locks, deduplicación y auditoría técnica.
- `HistoricoCierresZ`: cierres con contrato de integridad propio.

## Gates y límites por contexto

- La naturaleza temporal se deriva en backend; no aceptar valores del cliente.
- No existe un interruptor global de escritura fiscal/contable. Los writers recorren el mismo código en todos los entornos y aplican validaciones de dominio, autorización, configuración, locks e idempotencia.
- La falta de configuración fiscal debe producir un error específico y accionable en la operación afectada; no deshabilitar globalmente los writers ni las suites de pruebas.
- Los fixtures sintéticos se identifican mediante metadatos; los adaptadores simulados sustituyen solo infraestructura, no la lógica de negocio.
- Los tests deben cubrir explícitamente configuración ausente/inválida y recorrido válido con fixture. No fabricar configuración fiscal real para conseguir un PASS.
- `registrarVenta` no crea intención nueva cuando `saleReady=false` para la operación evaluada; los replays idempotentes se resuelven antes del gate.
- El código incorpora creación/lectura de pedidos Wix y pagos offline de efectivo, tarjeta externa y Bizum; Wix no ejecuta el cobro. El código de devolución se limita a efectivo y registra el reembolso externo en Wix tras confirmación física. Ejecución en Wix Runtime aún no acreditada; devoluciones de tarjeta/Bizum y automatización del proveedor siguen pendientes.
- La batería Preview puede crear pedidos Wix App Live y anotar pagos offline de efectivo/tarjeta/Bizum; también puede registrar una devolución externa de efectivo. Ejecutarla solo tras revisar el alcance de datos y autorizar expresamente las escrituras; nunca equivale a capturar una tarjeta ni a recaudar dinero.
- No mutar ni reutilizar `CajaActual` ABIERTA ni ledgers históricos compartidos para pruebas persistentes. Para pruebas Wix con escritura, usar ámbito aislado y writer canónico; en unitarias/contrato usar repositorios simulados.

## Validación

- Las cifras de CI deben consultarse en la evidencia fechada de [STATE-NOW](../../../docs/STATE-NOW.md), no reutilizar métricas históricas de PR anteriores.
- Clasificación: pruebas de corte ausente, anterior, igualdad, posterior y timestamps inválidos.
- No acreditado en la última auditoría: Wix Preview/Runtime, UI E2E, permisos reales de rol, persistencia online, concurrencia Wix, hardware y recuperación.
- Los tests offline acreditan su nivel concreto; no sustituyen aceptación Runtime ni requieren habilitar producción.

La autoridad de flujo es [docs/TPV-UNIFIED-FLOW.md](../../../docs/TPV-UNIFIED-FLOW.md); el estado de aceptación es [docs/STATE-NOW.md](../../../docs/STATE-NOW.md).


## Acceso de operadores

`getMyCajeroContext()` valida la identidad Wix en backend. Para `MEMBER`, exige un único registro `MapaStaff`, `resourceId` GUID y `rolWebsite` canónico autorizado (ADMIN, GESTION o ESTILISTA). El rol procede del registro CMS, no de una lista fija de IDs de recursos, por lo que la asignación de un nuevo profesional no requiere editar código.

Los sujetos Wix `USER` mantienen el comportamiento histórico ADMIN. `auth.getTokenInfo()` no diferencia OWNER/CO-OWNER de otros colaboradores; no se atribuye esa granularidad sin una fuente de roles de sitio verificable. Visitantes, miembros sin mapeo único y roles inválidos se deniegan. La autorización efectiva sigue en cada WebMethod; la visibilidad de la página o del widget no es un control de seguridad.

La cobertura offline no sustituye la prueba con cada tipo de identidad en Wix Preview/Runtime.

 
## Sincronización automática de la interfaz

El HTML Component aplica el bootstrap recibido al conectar y al refrescar el contexto: caja, catálogo activo (servicios o productos) y personal. Las operaciones operativas pasan por un ciclo de lectura de CASHIER_STATE antes y después de su WebMethod. La lectura posterior se intenta también cuando el WebMethod falla o el resultado queda incierto.

El ciclo incluye apertura, ventas, movimientos, devoluciones, Ticket X/Z, resumen, auditoría y exportaciones. Se serializa en el cliente para evitar operaciones concurrentes sobre la misma proyección visual. Un fallo de lectura previa impide enviar la operación. Un fallo de lectura posterior a una escritura no se presenta como éxito confirmado: conserva la idempotencia y exige conciliación antes de repetir.

Este refresco es read-only. No abre caja, no crea movimientos y no sustituye los guards ni la idempotencia del backend. La aceptación en Wix Preview/Runtime continúa pendiente.

## Inicialización y contrato de persistencia

`initializeTpvCaja(traceId)` inicializa únicamente el singleton `CajaActual` en estado `CERRADA`, bajo lock de proyección y con read-back del ID fijo. El bootstrap explicita defaults para todos los campos de negocio del esquema CMS: importes/contadores en cero, objetos y arrays vacíos, fechas e identificadores operativos/fiscales no aplicables a null. No crea una sesión, movimiento económico, factura ni cierre.

La apertura efectiva sigue siendo `abrirSesionCaja` (`SESSION_OPEN`): resuelve primero identidad/rol del operador, exige la previsualización de la sesión y un importe de apertura válido, inicializa la proyección y después persiste sesión, movimiento físico y auditoría bajo lock/idempotencia.

Los movimientos físicos TPV incluyen `fiscalPeriod` `YYYY-MM` calculado en `SDK_CONFIG.TZ`. No fabrican campos de factura. En CMS, `numSerieFactura`, `tipoFactura`, `fechaExpedicionFactura` y `tipoImpositivo` son opcionales para permitir movimientos físicos no fiscales; la validación del writer fiscal conserva la obligatoriedad condicional. `fiscalPeriod` sigue siendo obligatorio.

Los locks `TPV_SESSION_LOCK` y `TPV_REFUND_LOCK` deben incluir versión numérica, expiración DATETIME, ámbito (`sessionId` o `saleId`) en `payload`, `sourceType`/ `siteId` canónicos y clave de deduplicación determinista. `ownerToken` y `recordNature` son campos legacy rechazados en nuevas escrituras; sus filas históricas no se reescriben.

El writer `registrarVenta` de `TransaccionesTPV` debe persistir `createdAt` (igual al `recordTimestamp`) y los tres importes minor en céntimos, incluido `subtotalNetoMinor`. `operatorResourceId` es opcional para identidades Wix `USER` ADMIN sin recurso Bookings; `operatorId` permanece obligatorio y la autorización no se relaja.
