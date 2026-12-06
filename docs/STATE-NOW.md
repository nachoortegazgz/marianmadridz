# Estado actual del proyecto — Marian Madrid

**DIRECTRIZ DE ORO:** `www.marianmadrid.es` (Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`) es el único sitio QA accesible por el dominio público, sin clientes reales, sin actividad comercial y sin registros operativos reales. Todos los datos operativos son QA/sintéticos. No añadir cautelas por actividad comercial real ni inferirla del dominio o del estado Published. Solo el propietario puede cambiar esta condición.

**Última revisión GitHub:** 2026-12-06  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Último commit funcional TPV:** `fceaf3a590d0ea30b31017f9066245d65e2b9945` — merge de PR #958. PR #957 (`90c6c183`) implementó pagos parciales secuenciales; PR #958 endureció idempotencia/reintentos, recuperaciones legacy y cobertura offline. PR #954 (`d494caff`) conserva el acceso de página gobernado por Wix nativo, sin filtros paralelos por `MapaStaff`/rol. PR #959/#960 añadieron únicamente sincronización documental; no modifican código TPV.  
**CI post-merge #958:** backend offline quality gates run `47592715273` SUCCESS; `118 suites / 1.063 PASS / 0 FAIL`; Layer 1 `40 suites / 525 PASS / 0 FAIL`; Layer 2 `18 suites / 291 PASS / 0 FAIL`; verificaciones SDK y ESLint SUCCESS. Secret scanning run `47592715276` SUCCESS.  
**Runtime Wix:** [No comprobado] no se ejecutó Preview/Published E2E autenticado, ni `Add Payments` sobre pedido real de QA, ni read-back de pedido/pagos/ledger, ni impresión física. El workflow de PR solo valida contratos estáticos; no equivale a Runtime.  
**Decisión:** **NO-GO comercial**. Pagos parciales secuenciales implementados y CI offline verificado; aceptación Runtime, conciliación operativa, transporte SharePoint y habilitación fiscal no acreditados.

> Este documento es la única fuente de estado resumido. Los informes con fecha, SHA o snapshots anteriores son evidencia histórica, no estado vivo. Revalidar GitHub y Wix antes de cada intervención.

## 1. Estado verificable de GitHub

- [Verificado en GitHub] PR [#949](https://github.com/nachoortegazgz/marianmadridz/pull/949), [#950](https://github.com/nachoortegazgz/marianmadridz/pull/950), [#951](https://github.com/nachoortegazgz/marianmadridz/pull/951), [#954](https://github.com/nachoortegazgz/marianmadridz/pull/954), [#957](https://github.com/nachoortegazgz/marianmadridz/pull/957), [#958](https://github.com/nachoortegazgz/marianmadridz/pull/958) y [#959](https://github.com/nachoortegazgz/marianmadridz/pull/959) fusionadas. #957/#958 contienen el flujo de pagos parciales secuenciales y sus pruebas; #954 gobierna el acceso de página por Wix nativo.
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
- [No comprobado] Caja, venta, pago, devolución, X/Z, read-back, conciliación y entrega SharePoint en Wix Runtime.

### Capa 3 — auditoría, exportación y custodia
- [Verificado en PR #951] Export C3 usa `hasPruebaMarker()`; rechaza paquetes con filas sin marcador, no clasifica por año y pagina el outbox append-only desde el evento más antiguo, con error explícito ante límite de escaneo.
- [Verificado en rama de PR #966; aún no integrado en main] `integrationOutbox.js` valida metadatos de manifiesto, metadatos del resultado de entrega SharePoint recibido por el writer y reintentos antes de append; su test contractual incorpora regresiones para entradas numéricas inválidas, `attemptNumber` booleano y `nextAttemptAt` no textual.
- [Verificado en GitHub] PR #951 integrada; PR #966 abierta, mergeable y con CI offline/secret scanning SUCCESS. No presentar el endurecimiento #966 como código de `main` hasta su merge.
- [No comprobado] Entrega efectiva SharePoint/Microsoft Graph y read-back real en Wix Runtime.

### Identidad y configuración
- [Verificado en historial Git] Identidad colaborador USER diferenciada de MEMBER; seeder fiscal administrativo con singleton canónico y validación de identidad fiscal.
- [No comprobado] Configuración fiscal real aprobada ni activación SIF.

## 3. Bloqueos abiertos

| Issue | Prioridad | Situación | Criterio pendiente |
|---|---|---|---|
| [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416) | P0 | Abierta | Snapshot read-only 04-12: CajaActual PRUEBA/OPEN/ONLINE sin sesión/metadatos v3; 3 compensaciones PENDING_RECOVERY; 2 CitasF2 PENDING_LEDGER (0 €) vinculadas a Orders POS #10033 FULLY_REFUNDED y #10032 PAID. Writer `reconcileUnverifiedPruebaCajaActual` ya está conectado a `abrirSesionCaja` bajo lock; no se ha ejecutado. Pendientes compensaciones/proyecciones y read-back Runtime |
| [PR #946](https://github.com/nachoortegazgz/marianmadridz/pull/946) | P0 | Cerrada / fusionada | Introdujo `Permissions.Anyone` + guard token/siteId; ese guard fue retirado por PR #954. |
| [PR #954](https://github.com/nachoortegazgz/marianmadridz/pull/954) | P0 | Fusionada en `d494caff` | Acceso a página TPV gobernado por visibilidad nativa Wix; no hay filtro paralelo `MapaStaff`/rol. Wix Runtime de visibilidad y acceso directo a WebMethods no comprobado; no añadir filtros no solicitados. |
| [PR #957/#958](https://github.com/nachoortegazgz/marianmadridz/pull/958) | P0 | Fusionadas en `90c6c183` / `fceaf3a5` | Pagos parciales secuenciales implementados en código y CI offline; Runtime Preview, read-back de Wix Orders/Payments, ledger, tickets y conciliación de caja pendientes. |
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


## Addendum vigente — 2026-12-06 — pagos parciales secuenciales

- [Verificado en GitHub] main apunta a fceaf3a590d0ea30b31017f9066245d65e2b9945. PR #957 y #958 están fusionadas; PR #959 es esta actualización documental y está fusionada en main (`8227ebe3`).
- [Verificado en código por diff de PR] Una venta conserva un único pedido Wix. Cada cobro parcial se envía de forma secuencial con un paymentIntentId propio y orderTransactions.addPayments; el backend acumula pagos confirmados, calcula amountPaidMinor y pendingBalanceMinor, y solo considera pagada la venta al alcanzar el total.
- [Verificado en diff/tests de PR] La interfaz muestra total, pagado y pendiente; ofrece registro del pago restante, mantiene intent/medio/referencia/importe en reintentos, y evita repetir un cobro externo ya iniciado. El exceso de efectivo se trata como cambio; solo el importe aplicado se añade al pedido.
- [Verificado en GitHub Actions] Backend offline quality gates run [47592715273](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47592715273) SUCCESS; 118 suites, 1.063 PASS, 0 FAIL; Layer 1 40/525/0; Layer 2 18/291/0; SDK y ESLint SUCCESS. Secret scanning [47592715276](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47592715276) SUCCESS.
- [No comprobado] Wix Preview autenticado: venta única, dos o más parciales de medios distintos, Add Payments y read-back del mismo pedido, persistencia de PAGOS/ledger/auditoría, emisión/impresión de cada justificante y saldo pendiente tras cada parcial.
- [No comprobado] El workflow Wix del PR no ejecuta Runtime: su job de PR valida sintaxis/contratos y declara ausencia de credenciales. Para Runtime requiere workflow_dispatch, STORAGE_STATE_B64, URL Preview y autorización explícita de escrituras QA/efectos externos. No se ha despachado.
- [Pendiente P0 #416] Tres compensaciones fiscales PENDING_RECOVERY y la reconciliación del singleton CajaActual; no reintentar, completar, borrar ni fabricar ledgers sin reconstruir el origen.
- [Pendiente P0 #209] Configuración fiscal/SIF y Veri*Factu: identidad emisora, serie, declaración responsable, vectores AEAT, hash, transporte, certificado y autorización de asesoría/titular.
- [Pendiente P1 #211] Campaña E2E Bookings/Payments/webhooks/agentes con sandbox confirmado, datos sintéticos y comunicaciones neutralizadas.
- [Pendiente P1 #164] Validación de MessageEvent.source y handshake del calendario en navegador/Wix Preview; conservar allowlist y rechazo de iframe hermano.
- [No comprobado] El estado de sincronización Git↔Wix y fingerprint del código servido. No se ha desplegado con Wix CLI ni se ha modificado CMS/configuración.

**Criterio de aceptación de pagos parciales:** un único pedido; por ejemplo, 30,00 EUR efectivo + 20,00 EUR tarjeta externa confirmada + resto Bizum confirmado. Después de cada parcial: ticket del importe aplicado, venta abierta y saldo pendiente correcto. Al último parcial: total conciliado, estado PAID/CONFIRMADA y saldo cero. No se acepta una prueba de mocks como evidencia Runtime.


## Addendum vigente — 2026-12-06 — Capa 3 outbox SharePoint

- [Verificado en GitHub] PR [#966](https://github.com/nachoortegazgz/marianmadridz/pull/966) abierta y mergeable; rama `fix/c3-outbox-writer-validation-20261206-main`, commit de código `8bbbb8c2c4c4d00781b73f7c7c7fc4ceddd90238`, HEAD actual de PR `6c3d3fb58c5391dc93587e2d750f8a20e85b5b0e`, base main `aa2025a8b03397b11913433e9bd2191042cf6b11`. PR #963 quedó cerrada como sustituida. La PR #966 no está fusionada: los cambios no forman todavía parte de main.
- [Verificado en código de la rama #966] `src/backend/exports/integrationOutbox.js`: `appendC3PreparedEvent`, `appendC3VerifiedEvent` y `appendC3DeliveryFailureEvent` usan normalización/validación estricta de exportId, artifactId, checksum SHA-256, año, trimestre y recordCount; exigen fileName/itemId y checksum coincidente en read-back; rechazan attemptNumber booleano y nextAttemptAt no textual/inválido. Se mantienen ID determinista, idempotencia, read-back fuerte y append-only.
- [Verificado en tests de la rama #966] `src/backend/tests/integrationOutbox.contract.test.mjs`: regresiones para recordCount inválido, periodo inválido, fileName ausente, attemptNumber booleano y timestamp numérico.
- [CI offline PASS] Backend quality gates run [47600190049](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47600190049): Capa 1 = 40 suites / 525 PASS / 0 FAIL; Capa 2 = 18 suites / 291 PASS / 0 FAIL; suite completa = 118 suites / 1.064 PASS / 0 FAIL; contrato outbox = 8 PASS / 0 FAIL; SDK eCommerce Cart, SDK eCommerce Transactions, SDK TPV y ESLint SUCCESS. Secret scanning run [47600190100](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47600190100) SUCCESS.
- [No comprobado] Wix Runtime/Preview/Published, Microsoft Graph real, permisos efectivos de la biblioteca y read-back real SharePoint. CI offline no acredita transporte ni despliegue.
- [Pendiente de cierre Git] Fusionar PR #966 tras revisión/aceptación y verificar post-merge CI sobre el nuevo SHA de main.
- [Pendiente Runtime Capa 3] Confirmar biblioteca/carpeta y permisos SharePoint; ejecutar entrega controlada y read-back con identidad/traceId/testRunId y sin PII/secrets innecesarios.
- [Alcance de este hilo] No se modifican TPV ni reservas.
