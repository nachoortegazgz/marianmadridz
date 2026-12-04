# Estado actual del proyecto — Marian Madrid

**Última revisión GitHub:** 2026-12-04  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD main verificado:** `f0ee1363b7c1f2006f4ef4ed7a984b441e4d8ee4` — `fix(tpv): sanitize legacy CajaActual bootstrap` (04-12-2026 17:57 UTC).  
**CI del HEAD:** backend quality gates SUCCESS (run `47392643190`): `119 suites / 1.062 PASS / 0 FAIL`; ESLint SUCCESS; secret scanning SUCCESS (run `47392643122`).  
**Decisión:** **NO-GO comercial**. El código integrado supera CI offline; la aceptación Wix Runtime, la conciliación operativa y la habilitación fiscal no están acreditadas.

> Este documento es la única fuente de estado resumido. Los informes con fecha, SHA o snapshots anteriores son evidencia histórica, no estado vivo. Revalidar GitHub y Wix antes de cada intervención.

## 1. Estado verificable de GitHub

- [Verificado en GitHub] `main` apunta a `f0ee1363b7c1f2006f4ef4ed7a984b441e4d8ee4`; commits recientes incluyen la reconciliación de proyecciones de pagos Bookings y el saneamiento del singleton `CajaActual`.
- [Verificado en GitHub] PR [#940](https://github.com/nachoortegazgz/marianmadridz/pull/940) abierta sobre `main`; incluye depuración de siete símbolos/helpers, retirada del simulador de pago sin consumidores y su suite exclusiva. CI verde en HEAD de código/test `03f91a5e` (antes de esta retirada): 119 suites / 1.062 PASS / 0 FAIL, ESLint, contrato TPV estático y Gitleaks SUCCESS; nueva ejecución pendiente. No es Wix Runtime.
- [CI ejecutado] Backend quality gates: [run 47392643190](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47392643190) — `completed / success`; log literal: `TOTAL: suites=119 pass=1062 fail=0 failedSuites=0`; `npm run lint` SUCCESS.
- [CI ejecutado] Secret scanning: [run 47392643122](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47392643122) — `completed / success`.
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
| [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416) | P0 | Abierta | Snapshot read-only 04-12: CajaActual PRUEBA/OPEN/ONLINE sin sesión/metadatos v3; 3 compensaciones PENDING_RECOVERY; 2 CitasF2 PENDING_LEDGER (0 €) vinculadas a Orders POS #10033 FULLY_REFUNDED y #10032 PAID. Writer `reconcileUnverifiedPruebaCajaActual` ya está conectado a `abrirSesionCaja` bajo lock; no se ha ejecutado. Pendientes compensaciones/proyecciones y read-back Runtime |
| [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209) | P0 | Abierta | SIF/Veri*Factu: mapa fiscal, contrato/hash, vectores oficiales, remisión/recuperación y aprobación |
| [#211](https://github.com/nachoortegazgz/marianmadridz/issues/211) | P1 | Abierta | Campaña E2E autenticada Bookings + Payments + agentes, con efectos externos controlados |
| [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164) | P1 | Abierta | Handshake del calendario en navegador/Wix Preview; conservar allowlist y validación de source |

El estado de las issues se ha consultado en GitHub durante esta revisión. Los detalles CMS contenidos en sus cuerpos son históricos salvo que incluyan una lectura fechada posterior.

## 4. Límites de aceptación

- [No comprobado] SHA/fingerprint de código instalado en Wix Editor/Published y sincronización Git↔Wix.
- [No comprobado] Wix CLI autenticado (`wix whoami`), Preview/Published E2E y Playwright autenticado.
- [Verificado en Wix read-only 2026-12-04] CajaActual=1 legacy PRUEBA/OPEN/ONLINE, sin sessionId ni metadata TPV v3; ControlOperativo=119 (3 compensaciones PENDING_RECOVERY); CitasF2=17 (2 PENDING_LEDGER, totalAmount=0); TransaccionesTPV=0; MovimientosCaja=0; MapaStaff=5 (0 CONFIG_SISTEMA). No se han realizado escrituras CMS, pedidos, pagos, reservas ni automatizaciones.
- [No comprobado] Impresión física, cajón, lector, conciliación bancaria y transporte real de Capa 3.
- SIF/Veri*Factu permanece separado y fail-closed. No declarar conformidad ni activar remisiones productivas.

## 5. Siguiente secuencia obligatoria

1. **#416 — proyección operativa:** snapshot y pedidos correlacionados. La reparación de CitasF2 para canales POS está en `runPendingCompensationsJob`, que también procesa las tres compensaciones; no ejecutar el cron global mientras sigan pendientes.
2. **#416 — caja:** la normalización de CajaActual se ejecuta dentro de `SESSION_OPEN`, tras validar operador, sesión y efectivo de apertura. No abrir sesión hasta contar efectivo y confirmar el estado operativo; exigir read-back.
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

La intervención elimina seis símbolos muertos y ajusta un contrato offline; actualiza el estado GitHub/CI y registra un snapshot Wix read-only. No modifica CMS, reservas, pedidos, pagos ni ledgers; no ejecuta el cron global ni Wix Runtime.
