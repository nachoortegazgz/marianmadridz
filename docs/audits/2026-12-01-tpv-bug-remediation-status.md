# TPV — estado de remediación de bugs y Fase 1

Fecha: 2026-12-01  
Base revisada: `74b03e0ea38019f34152d81c8e6b3590e5039dc8`  
Especificación: `ESPECIFICACIÓN TÉCNICA TPV.md` (main) + matriz de botones facilitada por el usuario.

## Cambios de código integrados

| PR | Commit de merge | Cambio |
|---|---|---|
| #842 | `60385eeac7eee427c830c2dcc8779fcec06317d4` | Ticket X sustituye al arqueo parcial; elimina la ruta funcional obsoleta y el WebMethod huérfano de bootstrap. |
| #844 | `472ef201151a96bfd5c2ed417cab1e7e0fa15778` | Corrige identidad peer del bridge TPV, correlación de mensajes, elimina `MM_ACCESS_UPDATED` alternativo, protege confirmaciones y exige sesión abierta en acciones de caja. |
| #846 | `796b04f24d43daef02950cce5dfe236b2f3fb11f` | Invalida pagos preparados tras cambios de ticket y presenta comprobante operativo de Cierre Z. |
| #847 | `74b03e0ea38019f34152d81c8e6b3590e5039dc8` | Incorpora auditoría consolidada de los 14 bloques y discrepancias entre especificación y colecciones reales. |

## Validación comprobada

- PR #844: Layer 1 32 suites / 443 tests PASS; Layer 2 16 / 273 PASS; suite offline completa 100 / 924 PASS.
- PR #846: Layer 1 32 / 446 PASS; Layer 2 16 / 273 PASS; suite offline completa 100 / 927 PASS.
- Main tras PR #846: Layer 1 32 / 446 PASS; Layer 2 16 / 273 PASS; suite offline completa 100 / 927 PASS.
- Gitleaks/secret scan: PASS en los heads anteriores y en main `74b03e0`.
- Main `74b03e0`: GitHub Actions `Backend quality gates` y `Gitleaks full-history scan` completados con conclusión `success` (2/2 checks).
- Wix TPV workflow estático: PASS.
- Los pasos de Preview URL, Playwright autenticado y E2E aparecen `SKIPPED` en los eventos PR. Runtime E2E no está acreditado.
- Site Context Wix: sitio Marian Madrid Published. No se hicieron escrituras de prueba sobre el sitio publicado en esta intervención.

## Checklist de los 14 bloques de bugs

| # | Bloque | Estado | Pendiente |
|---:|---|---|---|
| 1 | Bridge / `MM_ACCESS_UPDATED` | COMPLETADO EN CÓDIGO | Validar UNKNOWN, READ_ONLY y DENIED en Preview autenticado. |
| 2 | Doble envío / timeout | PARCIAL | Modal con SUBMITTING; falta «Consultar resultado» y reset visual exclusivo Preview, sin borrar ni repetir operaciones. |
| 3 | Sesión de caja | PARCIAL | Movimientos, X y Z comprueban ABIERTA en UI y backend; devolución no está habilitada. Falta E2E. |
| 4 | Importes en céntimos | PARCIAL | Contrato/ledger usan minor units; faltan casos de frontera explícitos 0,01 €, 12,50 €, IVA, exacto, exceso y cambio ejecutados en Runtime. |
| 5 | Pagos preparados | COMPLETADO EN CÓDIGO | Editar líneas invalida el pago; aviso persiste hasta reintroducción o vaciado. |
| 6 | Devolución en efectivo | PENDIENTE | No hay writer completo con lock venta/sesión, límite acumulado, pago compensatorio, movimiento, auditoría y readback. `requestRefund` sigue deshabilitada. |
| 7 | Cierre Z / diferencia | PARCIAL | Backend calcula diferencia y exige motivo cuando procede; recibo Z operativo añadido. Falta E2E de diferencia positiva/negativa. |
| 8 | Operaciones inciertas antes de Z | PENDIENTE | Falta conciliar estados confirmados/rechazados/inciertos y resolver solo operaciones de prueba. |
| 9 | Ticket X / paginación | PARCIAL | Ticket X expone ahora `pendingRefundsCount`, `reconciliationStatus` e `integrityStatus`, y declara `PENDING_REFUNDS` como incidencia sin escribir ledger ni bloquear la consulta. Siguen pendientes `totalOperations`, `truncated` y `TEST_INCOMPLETE`; no se debe declarar integridad completa hasta que el origen pueda demostrar exhaustividad de consulta. |
| 10 | Impresión / cajón | PENDIENTE | Diálogo de navegador no confirma periférico; faltan PRINT_RECEIPT, OPEN_CASH_DRAWER y simulador Preview. |
| 11 | Comprobantes | PARCIAL | Apertura/X existentes y recibo Z añadido; faltan comprobantes completos de venta, devolución y movimientos. |
| 12 | Proyección de caja | PENDIENTE | Falta reconstrucción verificable de CajaActual desde MovimientosCaja con lock y auditoría. |
| 13 | Configuración fiscal | PARCIAL | Estado/error de configuración se expone y la preparación bloquea con motivo; falta verificador dedicado y configuración fiscal de prueba segregada. |
| 14 | Crons / cierre automático | PARCIAL | Se corrige documentación del job: verifica/alerta, no cierra automáticamente. Falta paridad jobs.config↔exports y DRY_RUN verificado en Runtime. |

## Avance incremental adicional — Ticket X (rama de Fase 1)

Se prepara una mejora de solo lectura para que Ticket X no oculte incoherencias entre el registro de devolución, los apuntes compensatorios y la salida de efectivo. El informe consulta `getPendingTpvRefunds(sessionId)` y expone `pendingRefundsCount`, `reconciliationStatus` e `integrityStatus`; los estados `MATCHED` y `CHECKS_PASSED` se limitan a los registros cargados, y una devolución incompleta añade `PENDING_REFUNDS` a incidencias. No modifica `MovimientosCaja`, `CajaActual`, auditoría ni estado de sesión. Esta mejora no implementa ni habilita devoluciones.

No se añade `truncated: false` ni un `totalOperations` inventado: el código actual no acredita que todas las fuentes del informe hayan sido consultadas exhaustivamente. Esos campos quedan pendientes hasta que la paginación devuelva metadatos de completitud verificables.

## Modo de pruebas aislado

No están implementados aún `TEST_PREVIEW`, `REFUND_TEST_MODE`, `SIMULATE_DRAWER_OPEN`, `REBUILD_CASH_PROJECTION_TEST`, `DRY_RUN_CLOSING_Z`, `RESET_PENDING_OPERATION` ni `MARK_TEST_OPERATION_RESOLVED`.

No se aceptará un booleano del HTML como prueba de Preview. La detección frontend del modo de vista no es autorización backend. Antes de habilitar simuladores se debe demostrar aislamiento server-side de colecciones, ledger y proyecciones, y exclusión de esos registros de las consultas productivas. No crear colecciones CMS automáticamente ni reutilizar discriminadores históricos `SIMULATED_TPV_*` como autorización.

## Discrepancias de la especificación que deben mantenerse visibles

1. La especificación declara que el uso directo de `TransaccionesTPV` no queda confirmado. El código actual sí lo utiliza: `tpvVentas.web.js` crea/actualiza ventas en `BUSINESS_COLLECTIONS.TRANSACCIONES_TPV`, y `obtenerEstadoVentaTPV` realiza readback sobre esa colección. Debe corregirse el texto documental; no duplicar la venta en otra colección.
2. Los nombres `TpvCashSessions`, `TpvSales`, `TpvCashMovements`, `TpvRefunds`, `TpvReports` y `TpvAuditLog` son modelos recomendados, no colecciones físicas confirmadas. La implementación actual usa `CajaActual`, `MovimientosCaja`, `TransaccionesTPV`, `HistoricoCierresZ` y `ControlOperativo`.
3. `MovimientosCaja` es el ledger físico append-only; `CajaActual` es proyección. No crear un segundo ledger ni colecciones espejo sin una migración justificada.
4. Los tipos físicos actuales son discriminadores TPV específicos (por ejemplo `TPV_SALE`, `TPV_PAYMENT`, `TPV_REFUND`, `TPV_CASH_MOVEMENT`), no los alias genéricos propuestos en el modelo lógico.

## Próxima secuencia

1. Implementar devolución en efectivo con lock, límite acumulado, ledger compensatorio, movimiento de caja, auditoría y readback.
2. Completar metadatos de integridad/paginación de Ticket X.
3. Diseñar aislamiento server-side de Preview.
4. Conciliar operaciones inciertas antes de Z.
5. Completar comprobantes restantes y separar impresión de apertura de cajón.
6. Reconstruir CajaActual desde MovimientosCaja.
7. Validar jobs.config, exports y DRY_RUN.
8. Ejecutar Preview autenticado y E2E con datos aislados.

**Aceptación:** Fase 1 no cerrada. La base está saneada en bridge, sesión, Ticket X, pagos preparados y recibo Z, pero siguen pendientes devolución, recuperación de operaciones, aislamiento de pruebas, proyección, comprobantes y Runtime E2E. Estado operativo/comercial: **NO-GO**.
