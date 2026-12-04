# Estado actual del proyecto — Marian Madrid

**Corte GitHub:** 04-12-2026 21:05 CET  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD main verificado:** `48edda3a638751ad9f2ba9323930b49930b86818` — baseline actual consultado el 04-12-2026.  
**CI del HEAD:** backend quality gates SUCCESS (run `47392643190`): `119 suites / 1.062 PASS / 0 FAIL`; ESLint SUCCESS; secret scanning SUCCESS (run `47392643122`).  
**Decisión:** **NO-GO comercial**. El código integrado supera CI offline; la aceptación Wix Runtime, la conciliación operativa y la habilitación fiscal no están acreditadas.

## 1. GitHub y CI

- [Verificado en GitHub] PR [#940](https://github.com/nachoortegazgz/marianmadridz/pull/940): MERGED en `c6fc0fb77a9b06865e84c8d3f3049cd15430a553`.
- [Verificado en GitHub] PR [#941](https://github.com/nachoortegazgz/marianmadridz/pull/941): OPEN, mergeable, HEAD `af2b5e3eebc9c64aa8574866f4bab7729704adaf`; no fusionada. Elimina el endpoint legacy de exportación y nuevas escrituras QA paralelas, preservando los registros históricos.
- [CI ejecutado] En main `479cc1de`: backend quality gates SUCCESS, run [47413615255](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47413615255); secret scan SUCCESS, run [47413615401](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47413615401).
- [Métrica exacta verificada para el mismo código base] En `48edda3a`: 118 suites / 1.057 PASS / 0 FAIL; ESLint SUCCESS y secret scan SUCCESS. Los commits posteriores en main hasta `479cc1de` son documentales. No declarar Runtime PASS por CI.
- [No comprobado] Ejecución local en checkout, Wix CLI autenticado, fingerprint Git↔Wix, Preview E2E y Playwright autenticado.

- [Verificado en GitHub] `main` apunta a `48edda3a`; CI SUCCESS: 118 suites / 1.057 PASS / 0 FAIL, ESLint SUCCESS y secret scan SUCCESS.
- [Verificado en GitHub] PR [#940](https://github.com/nachoortegazgz/marianmadridz/pull/940) MERGED en `c6fc0fb`; PR [#941](https://github.com/nachoortegazgz/marianmadridz/pull/941) abierta. HEAD `dc09504a`: 118 suites / 1.056 PASS / 0 FAIL, ESLint SUCCESS, contrato TPV estático SUCCESS (14 PASS / 0 FAIL) y Gitleaks SUCCESS. No acredita Wix Runtime.
- [CI ejecutado] Backend quality gates: [run 47392643190](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47392643190) — `completed / success`; log literal: `TOTAL: suites=119 pass=1062 fail=0 failedSuites=0`; `npm run lint` SUCCESS.
- [CI ejecutado] Secret scanning: [run 47392643122](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47392643122) — `completed / success`.
- [No comprobado] Ejecución local de `npm test`/ESLint en un checkout local.

- [Verificado en Wix GetSiteContext] Sitio Marian Madrid, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, Published, Premium, Editor clásico, Velo activo; actualización indicada 04-12-2026 17:34. Apps: Bookings, Stores Catalog V3, Wix Invoices V1, Payments, Members Area, Gift Cards, Forms & Payments, Blog y Promote SEO.
- [Wix read-only query 04-12-2026 (lectura live de esta intervención)] `CajaActual` total=1: `_id=SINGLE_ITEM_ID`, `singletonKey=CAJA_PRINCIPAL`, `recordNature=PRUEBA`, `cashRegisterStatus=OPEN`, `snapshotSource=ONLINE`, sin `sessionId`, `openingCashAmount=0`, `sequenceCounters={creditNote:0,invoice:0,ticket:0}`, `conceptOperations=[]`. `TransaccionesTPV=0` y `MovimientosCaja=0`. La forma coincide con el candidato exacto que cubre PR #942; no se ha escrito nada.
- [Snapshot Wix read-only 04-12-2026] `CajaActual`: 1 singleton legacy `PRUEBA/OPEN/ONLINE`, sin sesión ni metadatos TPV v3. `TransaccionesTPV=0`; `MovimientosCaja=0`; `ControlOperativo=119` (3 `PENDING_RECOVERY`, 13 `TPV_TEST_RUN` históricos); `CitasF2=17` (2 `PENDING_LEDGER`, importe 0 €); `TPV_TEST_SESSION_LOCK=0`. MapaStaff: 5; no se observó `CONFIG_SISTEMA_FISCAL`.
- [No ejecutado] Ninguna escritura CMS, reserva, pedido, pago, devolución, cierre ni cron durante esta revisión. Los recuentos anteriores son un snapshot fechado, no una consulta live de esta intervención.

## 3. Hito actual 1/10 — Preview y apertura controlada

- [Verificado en código main] `abrirSesionCaja()` exige SiteMember, resuelve operador, valida el importe y `expectedSessionId`, ejecuta `reconcileUnverifiedPruebaCajaActual()` bajo lock, inicializa, abre sesión, escribe movimiento `APERTURA` y auditoría, y hace read-back de sesión/movimiento/auditoría/`CajaActual`. El read-back incompleto devuelve `TPV_SESSION_OPEN_READBACK_INCOMPLETE` con resultado incierto/reconciliación requerida.
- [Bug detectado en código main] `readTpvCajaSnapshot()` no exponía como abrible el singleton legacy exacto `PRUEBA/OPEN/ONLINE`; `obtenerEstadoCaja()` devolvía `canOpenSession=false`, y la UI deshabilitaba el botón. El writer sí sabía reconciliarlo, pero la UI impedía llegar a él.
- [CI offline PASS / PR #942 abierta] Predicado read-only de elegibilidad estricta para el singleton ID/clave exactos, naturaleza PRUEBA, estado OPEN/ONLINE, sin sesión y contadores válidos. El runner añade `session-open` con `opening_cash` explícito y read-back de `CASHIER_STATE`; retorna antes de cualquier otra escritura. Se elimina el importe fijo de 300 € del runner y se parametrizan las expectativas de efectivo del E2E completo. El writer conserva ledger vacío, lock, scope y read-back. No se modifica CMS. Métricas HEAD PR: 118 suites / 1.060 PASS / 0 FAIL; ESLint SUCCESS; workflow TPV estático 15 PASS / 0 FAIL; secret scan SUCCESS. No se ha ejecutado Preview.
- [No comprobado] Preview autenticado, apertura efectiva y read-back en Runtime. No se asume fondo inicial de 300 €; se usará el efectivo contado y confirmado en el momento de la prueba.

## 4. Bloqueos y límites

- [P0 #416] Resolver por separado 2 proyecciones `CitasF2/PENDING_LEDGER` y 3 compensaciones `PENDING_RECOVERY`; no ejecutar el cron global mientras mezcle tipos de compensación.
- [P0 #209] Configuración fiscal/SIF/Veri*Factu sin aceptar. No emitir conformidad ni remitir registros AEAT.
- [P1 #211/#164] E2E Bookings/Payments/automatizaciones y handshake del calendario pendientes.
- Hardware, roles nativos, conciliación, Published smoke y SharePoint Graph Runtime no comprobados.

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
- [Verificado en Wix read-only 2026-12-04] CajaActual=1 legacy PRUEBA/OPEN/ONLINE, sin sessionId ni metadata TPV v3; ControlOperativo=119 (3 compensaciones PENDING_RECOVERY, 13 TPV_TEST_RUN históricos); CitasF2=17 (2 PENDING_LEDGER, totalAmount=0); TransaccionesTPV=0; MovimientosCaja=0; MapaStaff=5 (0 CONFIG_SISTEMA). TPV_TEST_SESSION_LOCK=0. No se han realizado escrituras CMS, pedidos, pagos, reservas ni automatizaciones.
- [No comprobado] Impresión física, cajón, lector, conciliación bancaria y transporte real de Capa 3.
- SIF/Veri*Factu permanece separado y fail-closed. No declarar conformidad ni activar remisiones productivas.

## 5. Siguiente secuencia obligatoria

1. **#416 — proyección operativa:** snapshot y pedidos correlacionados. La reparación de CitasF2 para canales POS está en `runPendingCompensationsJob`, que también procesa las tres compensaciones; no ejecutar el cron global mientras sigan pendientes.
2. **#416 — caja:** la normalización de CajaActual se ejecuta dentro de `SESSION_OPEN`, tras validar operador, sesión y efectivo de apertura. No abrir sesión hasta contar efectivo y confirmar el estado operativo; exigir read-back.
3. **Runtime TPV:** confirmar SHA/fingerprint Wix; ejecutar apertura, venta sintética, movimientos, devolución permitida, X/Z y conciliación, con testRunId/traceId y efectos externos protegidos.
4. **Bookings/calendario:** E2E simple/dual, gap, cancelación, reprogramación y handshake de iframe.
5. **Fiscal y release:** resolver #209 con BOE/AEAT y asesoría; completar Capa 3/hardware; emitir decisión por capa y aprobación expresa.

## 6. Documentación rectora

- [Plan de cierre y cuenta atrás 1/10–10/10](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md)
- [Plan de Capa Externa SharePoint](CAPA_EXTERNA_PLAN.md)
- [Dossier operativo maestro Capa Externa](architecture/CAPA-EXTERNA-MASTER-DOSSIER.md)
- [Release Readiness](RELEASE-READINESS.md)
- [Directrices maestras](PROJECT-DIRECTIVES.md)
- [Política QA](QA-TESTING-POLICY.md)

