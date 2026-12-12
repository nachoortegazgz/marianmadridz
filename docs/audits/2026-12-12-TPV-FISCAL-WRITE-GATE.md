# Auditoria: barrera fail-closed del writer fiscal TPV

**Fecha:** 2026-12-12  
**Alcance:** TPV → AEAT local ledger/outbox.  
**Estado:** cambio preparado en rama de seguridad; pendiente de CI y merge.  
**Entorno:** sin escrituras online durante esta revision.

## Hallazgo

`tpvVentas.web.js` invoca `appendAeatFiscalRecordForTpvSale` tras confirmar una venta y persistir su auditoria. El modulo `aeatTpvEmission.js` lee `CONFIG_SISTEMA_FISCAL` desde `MapaStaff` y, si la configuracion es valida, llama a `appendAeatFiscalRecordFromBuilder`, que escribe en `AeatFiscalLedger` y `AeatFiscalOutbox` con `environment: TEST_EXTERNAL`.

El sondeo Wix GET-only anterior no encontro la configuracion ni las colecciones AEAT en CMS. Eso provocaba una salida diferida por configuracion ausente, pero no era una barrera de seguridad: crear posteriormente esa fila podria habilitar escrituras sin una aprobacion de release independiente.

## Correccion fail-closed

- Nuevo contrato `AEAT_TPV_FISCAL_WRITES_ENABLED = false` en `internalConfig.js`.
- `appendAeatFiscalRecordForTpvSale` devuelve `AEAT_TPV_FISCAL_WRITES_DISABLED` antes de leer configuracion CMS, adquirir secuencia o escribir ledger/outbox.
- La barrera es independiente de `EXTERNAL_INTEGRATION_READ_ONLY`: una protege exportacion Capa 3; la otra protege el writer fiscal TPV.
- No se desactiva el registro comercial de la venta ni la sesion/caja TPV.
- No se activa remision AEAT, firma productiva ni QR. El codigo de builder local queda sin invocacion desde TPV mientras la barrera este cerrada.
- La adaptacion de pagos Wix es registro offline de un pago ya recibido, no cobro ni autorizacion de dinero. Tarjeta/Bizum requieren referencia externa y confirmacion explicita del operador.

## Pruebas

- Se sustituye un `test.todo` por un contrato activo de pagos externos y writer fiscal bloqueado.
- `aeatTpvEmission.contract.test.mjs` comprueba que la barrera se evalua antes de lectura CMS y escritura ledger.
- CI completo, auditoria npm, validadores Wix/TPV, ESLint y Gitleaks pendientes en esta rama.

## Gates para reactivar

Solo cambiar el flag tras:
1. Verificar esquemas y permisos efectivos de `AeatFiscalLedger` y `AeatFiscalOutbox` en un sitio/coleccion aislado.
2. Validar especificaciones AEAT vigentes, datos del emisor, series, hash, XML, firma/QR cuando proceda y trazabilidad.
3. Probar con datos sinteticos, idempotencia, concurrencia, read-back y recuperacion en TEST_EXTERNAL aislado.
4. Aprobar explicitamente el release fiscal. No usar la mera presencia de `CONFIG_SISTEMA_FISCAL` como autorizacion.

No se ejecutaron cron jobs, writers CMS, cobros, remisiones ni operaciones de SharePoint.
