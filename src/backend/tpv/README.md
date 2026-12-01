# TPV backend — mapa operativo vigente

**Estado:** CI offline PASS histórico; Wix Runtime no aceptado; release operativo/comercial NO-GO. Consultar [STATE-NOW](../../../docs/STATE-NOW.md) para el estado fechado y no tomar SHAs de este documento como estado actual.

## Módulos por responsabilidad

- `tpvRecordNature.js`: compatibilidad de nombre; únicamente genera `recordTimestamp` UTC. No lee corte de activación ni clasifica registros.
- `tpvSalePreparation.js` / `tpvSalePreparationCore.js`: resolución de catálogo, normalización, importes e impuestos.
- `tpvWriteV1Contract.js`: elegibilidad de preescritura V1. Requiere líneas con desglose fiscal verificable y una única tasa de IVA; admite como único medio de cobro `EFECTIVO`. Una lista de pagos vacía representa intención comercial no cobrada. No confirma pago ni persistencia.
- `tpvVentas.web.js`: WebMethods de preparación y registro de intención comercial; no aplica bloqueos globales fiscales/contables. Mantiene requisitos de catálogo, pago, inventario, presentación al consumidor y contrato de datos.
- `tpvRepository.js`: persistencia de eventos físicos, proyección de sesión, idempotencia, lock y auditoría.
- `tpvCaja.web.js`, `tpvMovimientos.web.js`, `tpvCierres.web.js`, `tpvExport.web.js`: operaciones de caja/movimientos/cierres/exportación según contratos individuales.
- `tpvPermisos.web.js` / `tpvOperatorContext.js`: contexto de operador y permisos; autorización siempre backend.
- `tpvNativeDirectory.js` y `tpvMovementContracts.js`: contratos/adaptación de catálogo y movimientos.

## Colecciones

- `TransaccionesTPV`: intención comercial pendiente/no contable.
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
- El código incorpora la creación/lectura de pedidos Wix y la anotación de cobro offline de efectivo; su ejecución en Wix Runtime aún no está acreditada. Tarjeta y reembolsos siguen pendientes de proveedor y conciliación.
- La batería Preview puede crear pedidos Wix App Live y anotar pagos offline. Ejecutarla solo tras revisar el alcance de datos y autorizar expresamente las escrituras; nunca equivale a capturar una tarjeta ni a recaudar dinero.
- No mutar ni reutilizar `CajaActual` ABIERTA ni ledgers históricos compartidos para pruebas persistentes. Para pruebas Wix con escritura, usar ámbito aislado y writer canónico; en unitarias/contrato usar repositorios simulados.

## Validación

- Las cifras de CI deben consultarse en la evidencia fechada de [STATE-NOW](../../../docs/STATE-NOW.md), no reutilizar métricas históricas de PR anteriores.
- Clasificación: pruebas de corte ausente, anterior, igualdad, posterior y timestamps inválidos.
- No acreditado en la última auditoría: Wix Preview/Runtime, UI E2E, permisos reales de rol, persistencia online, concurrencia Wix, hardware y recuperación.
- Los tests offline acreditan su nivel concreto; no sustituyen aceptación Runtime ni requieren habilitar producción.

La autoridad de flujo es [docs/TPV-UNIFIED-FLOW.md](../../../docs/TPV-UNIFIED-FLOW.md); el estado de aceptación es [docs/STATE-NOW.md](../../../docs/STATE-NOW.md).
