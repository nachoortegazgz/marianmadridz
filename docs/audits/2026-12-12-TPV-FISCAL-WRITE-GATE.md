# Auditoria: barrera fail-closed del writer fiscal TPV

**Fecha:** 2026-12-12  
**Alcance:** TPV → AEAT local ledger/outbox.  
**Estado:** PR [#1163](https://github.com/nachoortegazgz/marianmadridz/pull/1163) fusionada en `66395ee40634b4da46251b6bace17518aace726e`; CI de PR SUCCESS.  
**Entorno:** sin escrituras online durante esta revision.

## Hallazgo

`tpvVentas.web.js` invoca `appendAeatFiscalRecordForTpvSale` tras confirmar una venta y persistir su auditoria. El modulo `aeatTpvEmission.js` lee `CONFIG_SISTEMA_FISCAL` desde `MapaStaff` y, si la configuracion es valida, llama a `appendAeatFiscalRecordFromBuilder`, que escribe en `AeatFiscalLedger` y `AeatFiscalOutbox` con `environment: TEST_EXTERNAL`.

El sondeo Wix GET-only anterior no encontro la configuracion ni las colecciones AEAT en CMS. Eso provocaba una salida diferida por configuracion ausente, pero no era una barrera de seguridad: crear posteriormente esa fila podria habilitar escrituras sin una aprobacion de release independiente.

## Correccion fail-closed

- Nuevo contrato `AEAT_TPV_FISCAL_WRITES_ENABLED = false` en `internalConfig.js`.
- `appendAeatFiscalRecordForTpvSale` devuelve `AEAT_TPV_FISCAL_WRITES_DISABLED` antes de leer configuracion CMS, adquirir secuencia o escribir ledger/outbox.
- La barrera es independiente de `EXTERNAL_INTEGRATION_READ_ONLY`: una protege exportacion Capa 3; la otra protege el writer fiscal TPV.
- No se desactiva el registro comercial de la venta ni la sesion/caja TPV.
- Desde TPV v3 no se activa remision AEAT, firma ni QR: el builder local queda sin invocacion mientras la barrera este cerrada. La ausencia de envio AEAT no equivale a certificar toda la ruta fiscal legacy.
- La adaptacion de pagos Wix es registro offline de un pago ya recibido, no cobro ni autorizacion de dinero. Tarjeta/Bizum requieren referencia externa y confirmacion explicita del operador.

## Ruta legacy residual — fuera del alcance del gate TPV v3

La barrera nueva protege `tpvVentas.web.js → aeatTpvEmission.js`. No desactiva `cajas.web.registerBookingPayment`, utilizado por el flujo legacy de pagos de reservas y por recuperaciones/compensaciones. Esa ruta puede persistir en `MovimientosCaja`, calcular hash/firma mediante el servicio signer y generar un QR de entorno TEST_EXTERNAL.

Se conserva deliberadamente para no romper la recuperacion de pagos de reservas. No debe confundirse con el writer TPV v3 ni interpretarse como prueba de conformidad AEAT. Pendiente: mapear todos sus callers, definir sustitucion/migracion, validar firma y QR con contratos oficiales y crear una barrera independiente antes de retirar la compatibilidad legacy. No desactivar este writer sin probar compensaciones e idempotencia.

## Pruebas

- Se sustituye un `test.todo` por un contrato activo de pagos externos y writer fiscal bloqueado.
- `aeatTpvEmission.contract.test.mjs` comprueba que la barrera se evalua antes de lectura CMS y escritura ledger.
- Backend offline quality gates [run 48903443433](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48903443433): SUCCESS; Layer 1/2, suite completa, validadores SDK Wix y ESLint SUCCESS. Gitleaks [run 48903443533](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48903443533): SUCCESS.
- `npm audit` se omite en pull_request; el primer push post-merge fue cancelado por commits posteriores. El workflow final de main [run 48904127727](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48904127727) terminó SUCCESS, incluyendo npm audit, Layer 1/2, suite completa, SDK verifiers y ESLint. Gitleaks push [run 48904127749](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48904127749): SUCCESS.

## Gates para reactivar

Solo cambiar el flag tras:
1. Verificar esquemas y permisos efectivos de `AeatFiscalLedger` y `AeatFiscalOutbox` en un sitio/coleccion aislado.
2. Validar especificaciones AEAT vigentes, datos del emisor, series, hash, XML, firma/QR cuando proceda y trazabilidad.
3. Probar con datos sinteticos, idempotencia, concurrencia, read-back y recuperacion en TEST_EXTERNAL aislado.
4. Aprobar explicitamente el release fiscal. No usar la mera presencia de `CONFIG_SISTEMA_FISCAL` como autorizacion.

No se ejecutaron cron jobs, writers CMS, cobros, remisiones ni operaciones de SharePoint.
