# Estado actual del proyecto — Marian Madrid

**DIRECTRIZ DE ORO:** `www.marianmadrid.es` (Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`) es el único sitio QA accesible por el dominio público, sin clientes reales, sin actividad comercial y sin registros operativos reales. Todos los datos operativos son QA/sintéticos. No añadir cautelas por actividad comercial real ni inferirla del dominio o del estado Published. Solo el propietario puede cambiar esta condición.

**Última revisión GitHub:** 2026-12-05  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Último commit funcional TPV verificado:** `d494caff37e6722e605d54dbf0440d045146d3a8` — PR #954. PR #955 (`6a2cb640`) sincroniza únicamente documentación; no modifica código TPV.  
**CI previo al merge #951:** backend offline quality gates SUCCESS (run `47475510914`): `118 suites / 1.062 PASS / 0 FAIL`; Layer 1 `40 suites / 523 PASS / 0 FAIL`; Layer 2 `18 suites / 291 PASS / 0 FAIL`; SDK checks y ESLint SUCCESS. Audit artifact: 13 moderadas, 0 altas y 0 críticas. Secret scanning SUCCESS (run `47475510908`).  
**CI post-merge #954:** backend quality gates run `47581015962` SUCCESS; `118 suites / 1.059 PASS / 0 FAIL`; Layer 1, Layer 2, contratos SDK y ESLint SUCCESS. Secret scanning run `47581015953` SUCCESS. En PR, el workflow Wix TPV ejecutó únicamente el contrato estático sin credenciales Wix (`47580869376` SUCCESS); no es Wix Preview/Runtime.  
**Decisión:** **NO-GO comercial**. La aceptación Wix Runtime, conciliación operativa, transporte SharePoint y habilitación fiscal no están acreditados.

> Este documento es la única fuente de estado resumido. Los informes con fecha, SHA o snapshots anteriores son evidencia histórica, no estado vivo. Revalidar GitHub y Wix antes de cada intervención.

## 1. Estado verificable de GitHub

- [Verificado en GitHub] PR [#949](https://github.com/nachoortegazgz/marianmadridz/pull/949), [#950](https://github.com/nachoortegazgz/marianmadridz/pull/950), [#951](https://github.com/nachoortegazgz/marianmadridz/pull/951), [#954](https://github.com/nachoortegazgz/marianmadridz/pull/954) y [#955](https://github.com/nachoortegazgz/marianmadridz/pull/955) fusionadas. #954 contiene el cambio funcional TPV; #955 solo sincroniza documentación.
- [Verificado en GitHub] PR #943, #945, #948, #942 y #946 cerradas. El guard token/siteId que #946 introdujo queda retirado por #954.
- [CI ejecutado] PR #951 backend offline quality gates: [run 47475510914](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47475510914) — `completed / success`; log literal: `TOTAL: suites=118 pass=1062 fail=0 failedSuites=0`; Layer 1 `40/523/0`; Layer 2 `18/291/0`; SDK checks y `npm run lint` SUCCESS.
- [CI ejecutado] PR #951 secret scanning: run `47475510908` SUCCESS. Audit artifact: 13 advisories moderate, 0 high, 0 critical.
- [CI post-merge] PR #954: [backend quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47581015962) SUCCESS; [secret scanning](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47581015953) SUCCESS. PR #955 documentación: backend quality gates y secret scanning SUCCESS (runs `47581260029`, `47581259954`). Wix Runtime autenticado sigue sin ejecutarse.
- [No comprobado] Wix Runtime/Preview, Playwright autenticado, Graph SharePoint y ejecución local en checkout local.

## 2. Avances integrados

### Reservas y sincronización
- [Verificado en historial Git] Writer Bookings V2 elevado unificado para F1/F2.
- [Verificado en historial Git] Reconciliación de cancelación dual condicionada a estados nativos de ambas reservas; pares incompletos permanecen en reparación.
- [Verificado en historial Git] Retirada de helper de duración F2 contradictorio.
- [No comprobado] Aceptación E2E autenticada en Wix Preview/dominio público.

### TPV y caja
- [Verificado en PR #933/#934] Idempotencia de venta y refund, recuperación de replay, locks de sesión y lock CAS global del ledger físico, validación de movimientos, filtro de Ticket Z por sesión y recuperación protegida por estado de pedido PAID.
- [Verificado en PR #934] Reconciliador CajaActual usa `recordSource` canónico, comprueba identidad del singleton y conserva snapshot monetario legado antes de normalizar la proyección.
- [Verificado en PR #951] Export C3 usa `hasPruebaMarker()`; rechaza paquetes con filas sin marcador, no clasifica por año y pagina el outbox append-only desde el evento más antiguo, con error explícito ante límite de escaneo.
- [Verificado en GitHub] #949, #950 y #951 integradas; suite offline/SDK/lint pre-merge SUCCESS en #951.
- [No comprobado] Caja, venta, pago, devolución, X/Z, read-back, conciliación y entrega SharePoint en Wix Runtime.

### Identidad y configuración
- [Verificado en historial Git] Identidad colaborador USER diferenciada de MEMBER; seeder fiscal administrativo con singleton canónico y validación de identidad fiscal.
- [No comprobado] Configuración fiscal real aprobada ni activación SIF.

## 3. Bloqueos abiertos

| Issue | Prioridad | Situación | Criterio pendiente |
|---|---|---|---|
| [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416) | P0 | Abierta | Snapshot read-only 04-12: CajaActual PRUEBA/OPEN/ONLINE sin sesión/metadatos v3; 3 compensaciones PENDING_RECOVERY; 2 CitasF2 PENDING_LEDGER (0 €) vinculadas a Orders POS #10033 FULLY_REFUNDED y #10032 PAID. Writer `reconcileUnverifiedPruebaCajaActual` ya está conectado a `abrirSesionCaja` bajo lock; no se ha ejecutado. Pendientes compensaciones/proyecciones y read-back Runtime |
| [PR #946](https://github.com/nachoortegazgz/marianmadridz/pull/946) | P0 | Cerrada / fusionada | Introdujo `Permissions.Anyone` + guard token/siteId; ese guard fue retirado por PR #954. |
| [PR #954](https://github.com/nachoortegazgz/marianmadridz/pull/954) | P0 | Fusionada en `d494caff` | Acceso a página TPV exclusivamente por visibilidad nativa Wix; WebMethods sin guard de identidad/rol. La invocación directa de endpoints queda expuesta y está aceptada por decisión del propietario. CI post-merge SUCCESS; Wix Runtime no comprobado. |
| [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209) | P0 | Abierta | SIF/Veri*Factu: mapa fiscal, contrato/hash, vectores oficiales, remisión/recuperación y aprobación |
| [#211](https://github.com/nachoortegazgz/marianmadridz/issues/211) | P1 | Abierta | Campaña E2E autenticada Bookings + Payments + agentes, con efectos externos controlados |
| [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164) | P1 | Abierta | Handshake del calendario en navegador/Wix Preview; conservar allowlist y validación de source |

El estado de las issues se ha consultado en GitHub durante esta revisión. Los detalles CMS contenidos en sus cuerpos son históricos salvo que incluyan una lectura fechada posterior.

## 4. Límites de aceptación

- [No comprobado] SHA/fingerprint de código instalado en Wix y sincronización Git↔dominio público. `GetSiteContext` devolvió estado Wix `Draft` el 2026-12-05, mientras la URL pública respondió con la página del sitio; esta discrepancia queda abierta para Hito 1.
- [No comprobado] Wix CLI autenticado (`wix whoami`), Preview y dominio público E2E y Playwright autenticado.
- [Verificado en Wix read-only 2026-12-05] 42 colecciones CMS. `CajaActual`=1 (`PRUEBA/OPEN/ONLINE`, sin `sessionId`, fondo/efectivo/esperado/contado 0 €, `salesCount=0`, última operación `INITIAL_STATE`, referencia `PRUEBA-...-ORDERID`); `ControlOperativo`=119 (3 `COMPENSATION/PENDING_RECOVERY`, 0 intentos; 13 `TPV_TEST_RUN` históricos); `CitasF2`=17 (14 CONFIRMED, 3 PENDING; 2 `PENDING_LEDGER`, ambos importe 0 €); `TransaccionesTPV`=0; `MovimientosCaja`=0. Lectura completa de los 119 registros de `ControlOperativo` y de las 17 proyecciones `CitasF2`. No se han realizado escrituras CMS, pedidos, pagos, reservas ni automatizaciones.
- [No comprobado] Impresión física, cajón, lector, conciliación bancaria y transporte real de Capa 3.
- SIF/Veri*Factu permanece separado y fail-closed. No declarar conformidad ni activar remisiones productivas.

## 5. Plan de cierre — siete hitos restantes

La secuencia y criterios de aceptación están centralizados en [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md). El siguiente trabajo ejecutable es Hito 1: baseline Runtime en dominio público y reconciliación canónica #416. No se consideran completados hitos por documentación o tests offline.

## 6. Documentación rectora

- [Directrices maestras](PROJECT-DIRECTIVES.md)
- [Política QA](QA-TESTING-POLICY.md)
- [Canon de arquitectura](PROJECT-CANON.md)
- [Flujo TPV](TPV-UNIFIED-FLOW.md)
- [Plan de cierre y prompts](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md)
- [Release readiness](RELEASE-READINESS.md)
- [Índice documental](INDEX.md)

## 7. Registro de esta revisión

La lectura Wix de 2026-12-05 enumeró 42 colecciones, leyó los esquemas de cinco colecciones y completó lectura de los 119 registros `ControlOperativo` y las 17 proyecciones `CitasF2`; fue estrictamente read-only. La web pública respondió y mostró su contenido. `GetSiteContext` reportó `Draft`; no se infiere que el dominio y el código servido estén sincronizados.

La revisión integra #949 (limpieza de import), #950 (auditoría Bookings), #951 (export C3) y #954 (acceso TPV nativo Wix). #946 quedó cerrada y su guard de token/siteId se retiró. La exposición de WebMethods `Permissions.Anyone` está documentada y aceptada por el propietario. No se han ejecutado escrituras CMS, reservas, pedidos, pagos, crons ni Wix Runtime; el transporte SharePoint no está verificado.
