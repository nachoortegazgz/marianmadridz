# Estado actual del proyecto — Marian Madrid

**Corte GitHub:** 04-12-2026 21:05 CET  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD main:** `479cc1defe66985050817ec1998189304798e6ce` — rename de `PLANNING_CAPA_EXTERNA.md` a `CAPA_EXTERNA_PLAN.md`. El código TPV de main incluye el saneamiento `f0ee1363` y la limpieza de PR #940.  
**Wix:** Published · Premium · Wix Editor clásico · Velo enabled · Europe/Madrid · EUR.  
**Decisión:** **NO-GO comercial** hasta Runtime E2E, conciliación #416 y decisión fiscal #209.

## 1. GitHub y CI

- [Verificado en GitHub] PR [#940](https://github.com/nachoortegazgz/marianmadridz/pull/940): MERGED en `c6fc0fb77a9b06865e84c8d3f3049cd15430a553`.
- [Verificado en GitHub] PR [#941](https://github.com/nachoortegazgz/marianmadridz/pull/941): OPEN, mergeable, HEAD `af2b5e3eebc9c64aa8574866f4bab7729704adaf`; no fusionada. Elimina el endpoint legacy de exportación y nuevas escrituras QA paralelas, preservando los registros históricos.
- [CI ejecutado] En main `479cc1de`: backend quality gates SUCCESS, run [47413615255](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47413615255); secret scan SUCCESS, run [47413615401](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47413615401).
- [Métrica exacta verificada para el mismo código base] En `48edda3a`: 118 suites / 1.057 PASS / 0 FAIL; ESLint SUCCESS y secret scan SUCCESS. Los commits posteriores en main hasta `479cc1de` son documentales. No declarar Runtime PASS por CI.
- [No comprobado] Ejecución local en checkout, Wix CLI autenticado, fingerprint Git↔Wix, Preview E2E y Playwright autenticado.

## 2. Wix y CMS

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

## 5. Documentación rectora

- [Plan de cierre y cuenta atrás 1/10–10/10](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md)
- [Plan de Capa Externa SharePoint](CAPA_EXTERNA_PLAN.md)
- [Dossier operativo maestro Capa Externa](architecture/CAPA-EXTERNA-MASTER-DOSSIER.md)
- [Release Readiness](RELEASE-READINESS.md)
- [Directrices maestras](PROJECT-DIRECTIVES.md)
- [Política QA](QA-TESTING-POLICY.md)

