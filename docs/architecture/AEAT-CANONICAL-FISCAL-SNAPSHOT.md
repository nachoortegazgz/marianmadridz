# AEAT — contrato de Snapshot Fiscal Canónico v1

## Alcance
Módulo puro `src/backend/aeatFiscalSnapshot.js`. No lee Wix ni CMS, no escribe ledgers, no numera, no firma, no genera QR y no remite a AEAT. La conexión a writers queda expresamente fuera de Fase 1.

## Autoridad de datos
- Emisor y domicilio fiscal: secreto canónico `MM_FISCAL_ISSUER_CONFIG` en Wix Secrets Manager. El acceso se realiza exclusivamente mediante `getSecretValue` elevado con `auth.elevate` y el resolver `getFiscalIssuerConfig` de `backend/secretAccess.js`.
- Sistema informático: el mismo secreto contiene `softwareName`, `softwareVersion`, `softwareId`, `installationNumber`, los indicadores VeriFactu y `fechaInicioVerifactu`. Las series `F1`/`F2` se validan en el resolver y quedan disponibles en el objeto de configuración.
- El secreto JSON se valida con esquema cerrado y caché en memoria limitada a 30 segundos. Si falta, es inválido o el proveedor no responde, la resolución falla cerrada; no existe fallback a CMS ni a valores de marca.
- Líneas, importes, descuentos, tipos IVA y referencias: DTO normalizado por backend desde `TransaccionesTPV`, Wix eCom Orders o Bookings.
- Destinatario F1: NIF y razón social procedentes de servidor, con `validated=true` tras validación fiscal real.
- El módulo exige `source.serverResolved=true` y rechaza campos no declarados. La marca es un contrato entre módulos backend; no constituye por sí sola una prueba criptográfica de procedencia.

## Convención monetaria de entrada
Todos los importes son céntimos enteros seguros. `grossAmountCents` es el importe de línea con IVA incluido y antes del descuento. `discountGrossCents` es el descuento asignado por servidor a esa línea, también IVA incluido. El módulo descuenta primero descuento y anticipo para comprobar el neto de línea. La base imponible y la cuota IVA se reciben ya calculadas por el servidor desde el pedido/transacción y deben sumar exactamente ese neto; el módulo no recalcula impuestos ni aplica redondeos propios. El tipo IVA explícito de la línea se conserva y no hay tipo por defecto. Solo acepta 0, 4, 10 y 21 % en puntos básicos.

`irpfRateBps` y `surchargeRateBps` son opcionales; su ausencia equivale a cero. La retención y el recargo se calculan solo si la línea los declara expresamente. La retención se conserva separada en el snapshot.

## F1/F2
- `HAIRDRESSING` y `RETAIL_CONSUMER`: límite 300.000 céntimos IVA incluido.
- `GENERAL`: límite 40.000 céntimos IVA incluido.
- Se emite F1 cuando se solicita factura completa con destinatario validado o se supera el límite; si no hay destinatario válido, se rechaza.
- En los demás casos se clasifica F2. Los datos de CRM no solicitados no se incorporan al destinatario F2.

## Anticipos de reserva
`BOOKING_ADVANCE` emite una factura independiente por el importe cobrado en el anticipo. `BOOKING_SETTLEMENT` exige una factura de anticipo emitida y asignaciones por línea (`advanceAppliedCents`); verifica que el anticipo pertenece a la misma reserva y que la aplicación no supera su importe. El importe final se calcula solo sobre el resto pendiente, evitando duplicar el anticipo.

## Devoluciones y anulaciones
- Reembolso de factura F2 emitida: rectificativa R5.
- Reembolso de factura F1 emitida: rectificativa R1.
- Ambas se marcan `TipoRectificativa=I` y referencian la factura original. El importe rectificativo se representa con signo negativo.
- `RegistroAnulacion` solo se produce mediante `FORMAL_CANCELLATION` con `formalCancellation=true` y referencia a factura emitida.
- `originalInvoice.operationDate` se conserva de forma opcional en `canceledInvoice` cuando la fuente la aporta. ConsultaLR utiliza esa fecha para `PeriodoImputacion`; si no existe, aplica el fallback AEAT a `issueDate`.
- Aperturas, cambios, retiradas, cierres Z, movimientos internos y registros QA se excluyen.

## Inmutabilidad y límites
El snapshot y sus subobjetos se congelan recursivamente. Los hashes históricos de MovimientosCaja y LibroAsientosContablesDetalle no se leen ni modifican. El mapper devuelve un contrato de datos para el builder, pero no llama al builder ni conecta writers. Los tipos y claves fiscales no declarados se rechazan; no se sustituyen por F1/01/S1 ni por un tipo impositivo supuesto.


## Estado de adopción del resolver — auditoría 2026-12-17

Este documento define el contrato canónico previsto; **no acredita que todos los consumidores del repositorio lo utilicen todavía**. La inspección estática de `main` encontró consumidores legacy activos:

- `src/backend/eventLog.js`: mantiene `_buildFiscalSystemConfig` / `_getFiscalSystemConfig` y consulta `MapaStaff` por `recordType=CONFIG_SISTEMA`.
- `src/backend/fiscalAggregator.web.js`: `_getBusinessTaxId` consulta `MapaStaff` y exige `CONFIG_SISTEMA_FISCAL`.
- `src/backend/events.js`: `_getEmisorFiscal` lee `SECRETS.FISCAL_NIF_EMISOR` y conserva un nombre de emisor hard-coded.
- `src/backend/cajas.web.js`: conserva consumidores legacy de secretos fiscales; no se elimina ni se sustituye sin mapear todos sus callers y compensaciones.

Por tanto, el resolver `getFiscalIssuerConfig` en `backend/secretAccess.js` es el contrato canónico para los módulos que ya lo consumen, pero **la migración global del emisor/SIF está ABIERTA**. No configurar ni poblar un secreto real por inferencia, no borrar secretos legacy y no habilitar writers. Las series F1/F2 están validadas por el resolver, pero su uso efectivo en todos los numeradores no está demostrado.

La migración se cerrará únicamente con: (1) todos los consumidores inventariados y migrados, (2) pruebas de contrato por consumidor y de ausencia de lecturas CMS/secretos legacy donde corresponda, (3) pruebas de regresión de series y numeración, y (4) CI verde. La aceptación Wix Runtime y fiscal sigue siendo un gate externo separado.
