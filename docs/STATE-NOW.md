# Estado actual del proyecto — Marian Madrid

**Última revisión GitHub:** 2026-12-04  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD main al cierre de PR #936:** `086b7abb3d8e22f947981e9351c5bdede877c78c` (consolidación documental)  
**Baseline funcional revisado:** `41c3354f75c249fb5d29a07eab356b20a16711f3` (sin cambios funcionales en PR #936)  
**Decisión:** **NO-GO comercial**. El código integrado supera CI offline; la aceptación Wix Runtime, la conciliación operativa y la habilitación fiscal no están acreditadas.

> Este documento es la única fuente de estado resumido. Los informes con fecha, SHA o snapshots anteriores son evidencia histórica, no estado vivo. Revalidar GitHub y Wix antes de cada intervención.

## 1. Estado verificable de GitHub

- [Verificado en GitHub] La base funcional inspeccionada fue `41c3354f75c249fb5d29a07eab356b20a16711f3`; la PR documental #936 se integró después como `086b7abb3d8e22f947981e9351c5bdede877c78c`.
- [Verificado en GitHub] No hay pull requests abiertas en el repositorio.
- [CI ejecutado] Backend offline quality gates: [run 47383701957](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47383701957) — `completed / success`.
- [CI ejecutado] Secret scanning: [run 47383702063](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47383702063) — `completed / success`.
- [Log literal] Suite completa: `TOTAL: suites=119 pass=1060 fail=0 failedSuites=0`.
- [CI ejecutado] Wix SDK checks: Cart V2, Order Transactions, TPV SDK — SUCCESS. `npm run lint` — SUCCESS.
- [No comprobado] Ejecución local de `npm test`/ESLint en un checkout local.

## 2. Avances integrados

### Reservas y sincronización
- [Verificado en historial Git] Writer Bookings V2 elevado unificado para F1/F2.
- [Verificado en historial Git] Reconciliación de cancelación dual condicionada a estados nativos de ambas reservas; pares incompletos permanecen en reparación.
- [Verificado en historial Git] Retirada de helper de duración F2 contradictorio.
- [No comprobado] Aceptación E2E autenticada en Wix Preview/Published.

### TPV y caja
- [Verificado en PR #933/#934] Idempotencia de venta y refund, recuperación de replay, locks de sesión y lock CAS global del ledger físico, validación de movimientos, filtro de Ticket Z por sesión y recuperación protegida por estado de pedido PAID.
- [Verificado en PR #934] Reconciliador CajaActual usa `recordSource` canónico, comprueba identidad del singleton y conserva snapshot monetario legado antes de normalizar la proyección.
- [CI ejecutado] Contratos y suite offline verdes en el HEAD revisado.
- [No comprobado] Caja, venta, pago, devolución, X/Z, read-back y conciliación en Wix Runtime.

### Identidad y configuración
- [Verificado en historial Git] Identidad colaborador USER diferenciada de MEMBER; seeder fiscal administrativo con singleton canónico y validación de identidad fiscal.
- [No comprobado] Configuración fiscal real aprobada ni activación SIF.

## 3. Bloqueos abiertos

| Issue | Prioridad | Situación | Criterio pendiente |
|---|---|---|---|
| [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416) | P0 | Abierta | Snapshot CMS read-only nuevo; correlación de compensaciones y CajaActual; reconciliación únicamente por writer/lock canónico y read-back |
| [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209) | P0 | Abierta | SIF/Veri*Factu: mapa fiscal, contrato/hash, vectores oficiales, remisión/recuperación y aprobación |
| [#211](https://github.com/nachoortegazgz/marianmadridz/issues/211) | P1 | Abierta | Campaña E2E autenticada Bookings + Payments + agentes, con efectos externos controlados |
| [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164) | P1 | Abierta | Handshake del calendario en navegador/Wix Preview; conservar allowlist y validación de source |

El estado de las issues se ha consultado en GitHub durante esta revisión. Los detalles CMS contenidos en sus cuerpos son históricos salvo que incluyan una lectura fechada posterior.

## 4. Límites de aceptación

- [No comprobado] SHA/fingerprint de código instalado en Wix Editor/Published y sincronización Git↔Wix.
- [No comprobado] Wix CLI autenticado (`wix whoami`), Preview/Published E2E y Playwright autenticado.
- [No comprobado] Snapshot CMS actualizado tras PR #934; no se han realizado escrituras CMS, pedidos, pagos, reservas ni automatizaciones en esta revisión.
- [No comprobado] Impresión física, cajón, lector, conciliación bancaria y transporte real de Capa 3.
- SIF/Veri*Factu permanece separado y fail-closed. No declarar conformidad ni activar remisiones productivas.

## 5. Siguiente secuencia obligatoria

1. **#416 — solo lectura:** obtener snapshot nuevo de `CajaActual`, `MovimientosCaja`, `TransaccionesTPV`, `CitasF2` y `ControlOperativo`; correlacionar cada registro con Orders/Bookings/Payments. No ejecutar cron ni writer antes de entender los estados.
2. **#416 — reconciliación controlada:** preparar transición idempotente por writer/lock canónico; preservar ledger y evidencia; ejecutar solo tras revisión del before-state y read-back.
3. **Runtime TPV:** confirmar SHA/fingerprint Wix; ejecutar apertura, venta sintética, movimientos, devolución permitida, X/Z y conciliación, con testRunId/traceId y efectos externos protegidos.
4. **Bookings/calendario:** E2E simple/dual, gap, cancelación, reprogramación y handshake de iframe.
5. **Fiscal y release:** resolver #209 con BOE/AEAT y asesoría; completar Capa 3/hardware; emitir decisión por capa y aprobación expresa.

## 6. Documentación rectora

- [Directrices maestras](PROJECT-DIRECTIVES.md)
- [Política QA](QA-TESTING-POLICY.md)
- [Canon de arquitectura](PROJECT-CANON.md)
- [Flujo TPV](TPV-UNIFIED-FLOW.md)
- [Plan de cierre y prompts](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md)
- [Release readiness](RELEASE-READINESS.md)
- [Índice documental](INDEX.md)

## 7. Registro de esta revisión

La intervención actualiza documentación y navegación. No modifica código funcional, CMS, Wix Editor/Published, reservas, pedidos, pagos, ledgers ni automatizaciones. El CI se consultó en GitHub y sus logs; no se ejecutó localmente ni en Wix Runtime.
