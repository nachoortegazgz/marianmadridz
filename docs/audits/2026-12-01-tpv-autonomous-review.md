# Auditoría autónoma TPV — 2026-12-01

## Alcance y evidencia

- Repositorio: `nachoortegazgz/marianmadridz`
- Rama base consultada: `main`
- SHA base: `9e39b7bef945636154690ed804aa9527a33bc840`
- Revisión: lectura estática de contratos y módulos TPV en GitHub.
- Runtime/Preview: **no ejecutado**.
- CMS/Orders/Bookings: **sin escrituras**.
- No se declara aceptación E2E ni CI PASS por esta revisión.

## Estado de repositorio consultado

- No había PR abiertas en la consulta.
- La consulta de estados y workflows asociada al SHA no devolvió registros; esto no acredita checks exitosos.
- `docs/STATE-NOW.md` conserva como actualización superior el SHA `ffa940d...`, distinto del HEAD consultado. Debe reconciliarse en una actualización de estado posterior con evidencia de CI/Runtime, no inferir que el contenido histórico sigue describiendo el HEAD.

## Contratos revisados

### Venta y cobro

- `tpvWriteV1Contract.js` permite como único medio físico `EFECTIVO`; rechaza `TARJETA`, Bizum, bonos, tarjeta regalo y otros medios.
- El contrato permite intención comercial sin pagos (`pagos: []`) y no afirma que exista cobro.
- La validación exige líneas con desglose fiscal verificable y una única tasa de IVA para este writer V1.
- `tpvSalePreparationCore.js` también rechaza medios distintos de efectivo.
- `tpvVentas.web.js` crea/recupera el pedido nativo Wix y registra el cobro offline de efectivo con estados de recuperación. El estado de la venta y la persistencia del ledger son etapas separadas.
- La README anterior describía V1 como «EFECTIVO/TARJETA», contradiciendo el código y los tests. Esta discrepancia documental se corrige en esta rama.

### Caja, movimientos y cierres

- `tpvCaja.web.js` trata la lectura de estado como read-only; el bootstrap se ejecuta en la operación explícita de apertura.
- `tpvCierresCore.js` calcula importes en céntimos y concilia cobros frente a ventas netas; el cierre Z comprueba conciliación y bloquea reembolsos pendientes.
- El cierre Z persiste primero el registro de cierre y luego reconcilia la proyección; contempla recuperación/replay si falla la proyección.
- `MovimientosCaja` se usa como ledger físico canónico; `CajaActual` es proyección.

### Permisos y exportación

- `tpvPermisos.web.js` declara capacidades de lectura, venta, cobro, movimientos, conteo parcial, tickets X/Z y exportación. `requestRefund` y `printReceipt` permanecen desactivadas.
- El código de exportación tiene contratos separados para movimientos y auditoría; las consultas y la autorización requieren validación Runtime con operador real.

## Hallazgos y decisiones

1. **Discrepancia documental corregible:** README decía que el writer V1 soportaba efectivo y tarjeta; el código y los tests solo admiten efectivo. Corregido en esta rama.
2. **Cobro tarjeta pendiente técnico:** no existe writer/terminal conectado en el flujo revisado. No debe mostrarse como cobro soportado ni activarse por una capability genérica.
3. **Devoluciones pendientes:** la capability de solicitud está apagada y el módulo de ventas documenta el proveedor no configurado; no presentar refunds como funcionalidad operativa.
4. **Aceptación Runtime pendiente:** identidad autenticada, presencia del HTML Component efectivo, handshake, escritura aislada, lectura posterior, concurrencia y cierre Z siguen sin acreditación por esta revisión.
5. **Estado documental pendiente:** `docs/STATE-NOW.md` debe actualizarse cuando exista evidencia fechada y correlacionada con el SHA real; no se modifica sin CI/Runtime verificables.

## Matriz de certeza

- [Verificado en código] Contrato V1 de un solo medio EFECTIVO; rechazo de otros medios; flujo de pedido Wix/efectivo; bootstrap explícito; conciliación y cierre Z; capabilities de refunds/impresión apagadas.
- [No comprobado] Ejecución de tests sobre este SHA en esta intervención, Wix Preview/Runtime, persistencia CMS online, concurrencia real, permisos efectivos de operador y E2E widget-backend.
