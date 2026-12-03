# Contrato de conciliación de sesión TPV — 2026-12-03

## Fuente y alcance

`buildTpvSessionSummary(session)` mantiene las cinco lecturas canónicas del repositorio:
- Ventas confirmadas de `TransaccionesTPV`.
- Ventas pendientes o que requieren reconciliación.
- Apuntes de pago de `PAGOS`.
- Devoluciones confirmadas de `REEMBOLSOS`.
- Movimientos físicos de caja.

`calculateTpvSessionSummary()` es el cálculo puro que recibe esas lecturas y devuelve importes enteros en céntimos. No escribe CMS, no cierra sesiones y no reemplaza el control de permisos/locks del WebMethod.

## Reglas aritméticas

- `grossSalesMinor` suma únicamente ventas confirmadas.
- `totalRefundsMinor` suma importes positivos de devoluciones confirmadas.
- Cada devolución confirmada tiene su apunte negativo `REEMBOLSO_CONFIRMADO` en el medio de pago original.
- `totalCollectedMinor` suma los apuntes de pago, incluidos los negativos de devolución.
- `netSalesMinor = grossSalesMinor - totalRefundsMinor`.
- Una devolución de una venta de una sesión anterior se atribuye a la sesión en que se ejecuta el reembolso; por ello el neto de actividad de la sesión puede ser negativo si la devolución supera sus ventas del día. No se debe rechazar ese caso si el ledger de pagos y devoluciones concilia.
- `expectedCashMinor = openingCashMinor + cashMinor + cashInMinor - cashOutMinor`.
- `DEVOLUCION_EFECTIVO` es evidencia correlacionada con el apunte negativo; no se vuelve a restar en movimientos para evitar duplicar la devolución.
- Solo movimientos `ENTRADA`, `SALIDA` y `RETIRADA` confirmados alteran el efectivo esperado.
- Las ventas pendientes se exponen aparte y `assertNoPendingTpvSales()` bloquea el cierre Z.
- El cierre Z también consulta `getPendingTpvRefunds()`; una devolución no conciliada bloquea el cierre.

## Validación

El cálculo rechaza importes fraccionarios, importes negativos en ventas/devoluciones, signo incorrecto de pagos, métodos desconocidos y desbordamiento de enteros seguros. Los importes se mantienen en céntimos; no se utilizan floats para sumar dinero.

## Pruebas offline

`src/backend/tests/tpv.session-summary.core.test.mjs` cubre cobros mixtos, movimientos confirmados/no confirmados, devolución en efectivo, desglose servicio/producto, ventas pendientes, importes inválidos, signos incorrectos, método no soportado y overflow.

La CI valida la función pura y el contrato estático. No acredita que los datos de Wix Runtime tengan la forma esperada ni que un cierre Z real se complete correctamente. La aceptación Runtime requiere ejecutar el flujo canónico con fixture sintético, leer de vuelta cada ledger y verificar la caja y el ticket Z.
