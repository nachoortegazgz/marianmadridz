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


## Estado de adopción del resolver — actualización 2026-12-17

Los consumidores backend identificados en la auditoría se han migrado en la rama
`fix/fiscal-issuer-consumers-series-reconcile`:

- `src/backend/eventLog.js`: preflight SIF resuelto desde
  `getFiscalIssuerConfig`; conserva validación fail-closed antes de upsert
  auxiliar y adquisición del lock.
- `src/backend/fiscalAggregator.web.js`: el NIF del emisor procede de
  `issuer.taxId` del resolver; eliminada la lectura de `MapaStaff`.
- `src/backend/events.js`: emisor y razón social proceden de
  `issuer.taxId` y `issuer.legalName`; eliminado el fallback de marca y la
  lectura del secreto escalar `FISCAL_NIF_EMISOR`.
- `cajas.web.js` no contiene una lectura ejecutable de
  `FISCAL_NIF_EMISOR`; se conserva el secreto externo hasta completar
  verificación de referencias en Runtime y la revisión de custodia.

Las pruebas de contrato del agregador, eventos y preflight de eventLog se han
alineado con el resolver. La suite completa y CI de la rama deben pasar antes
de integrar.

Las series F1/F2 se validan y se conservan sin transformación en
`getFiscalIssuerConfig`. El ledger AEAT actual genera deliberadamente
numeración aislada `TEST-AAAA-NNNNN` para `TEST_EXTERNAL`; no debe sustituirse
por series operativas F1/F2 mientras el writer siga en entorno de prueba. Por
ello, la equivalencia del contrato secreto queda probada, pero la numeración
fiscal operativa F1/F2 continúa pendiente de especificación y prueba end-to-end
en un entorno autorizado. No se afirma que esté certificada.

La aceptación Wix Runtime del secreto real, la integridad de las series
operativas y la certificación fiscal siguen siendo gates externos. No habilitar
writers ni publicar a producción.
