# Estado actual del proyecto — Marian Madrid

**DIRECTRIZ DE ORO:** `www.marianmadrid.es` (Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`) es el único sitio QA accesible por el dominio público, sin clientes reales, sin actividad comercial y sin registros operativos reales. Todos los datos operativos son QA/sintéticos. No añadir cautelas por actividad comercial real ni inferirla del dominio o del estado Published. Solo el propietario puede cambiar esta condición.

**Última revisión GitHub/Wix:** 2026-12-06  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Último commit funcional TPV:** PR #968 fusionada en `7cc60e04b6b203a5df26364d01c0d2b74aeb6cfb`; PR #969 (`891d006340ce90e6a62ac6606a48c9d23022cac0`) integra recuperación audit-only y justificantes parciales; PR #970 (`3d8a73ece5f3a3a09e0cb79b11b836947e2a4772`) alinea documentación. PR #954 conserva el acceso de página gobernado por Wix nativo, sin filtros paralelos por `MapaStaff`/rol.  
**CI PR #968:** backend offline quality gates run `47609403130` SUCCESS; `118 suites / 1.071 PASS / 0 FAIL`; Layer 1 `40 suites / 532 PASS / 0 FAIL`; Layer 2 `18 suites / 293 PASS / 0 FAIL`; Wix eCommerce cart/transactions SDK, TPV SDK y ESLint SUCCESS. Secret scanning run `47609403132` SUCCESS.  
**Wix live:** Orders Settings `inventoryUpdateTrigger=ON_ORDER_PLACED` actualizado y verificado por GET; `createInvoice=false` conservado. Catálogo: 24 productos, 30 variantes, 30 inventory items rastreados, una ubicación, sin stock cero/negativo.  
**CMS live:** `TransaccionesTPV=0`, `MovimientosCaja=0`; `CajaActual` conserva un singleton legado `OPEN/ONLINE/PRUEBA` sin `sessionId`; `ControlOperativo=123`, 0 locks activos; `HistoricoCierresZ=1` registro legacy simulado sin fondo verificable.  
**Runtime Wix:** [No comprobado] el workflow Wix de PR #968 ejecutó contrato estático SUCCESS; Preview/Published E2E, Playwright autenticado y Wix CLI Runtime se omitieron.  
**Decisión:** **NO-GO comercial**. Código y CI offline en verde; falta aceptación Runtime de pedidos/pagos/ledger/stock/caja, impresión, devoluciones externas y habilitación fiscal.

> Este documento es la única fuente de estado resumido. Los informes con fecha, SHA o snapshots anteriores son evidencia histórica, no estado vivo. Revalidar GitHub y Wix antes de cada intervención.

## 1. Estado verificable de GitHub

- [Verificado en GitHub] PR [#949](https://github.com/nachoortegazgz/marianmadridz/pull/949), [#950](https://github.com/nachoortegazgz/marianmadridz/pull/950), [#951](https://github.com/nachoortegazgz/marianmadridz/pull/951), [#954](https://github.com/nachoortegazgz/marianmadridz/pull/954), [#957](https://github.com/nachoortegazgz/marianmadridz/pull/957), [#958](https://github.com/nachoortegazgz/marianmadridz/pull/958), [#959](https://github.com/nachoortegazgz/marianmadridz/pull/959), [#968](https://github.com/nachoortegazgz/marianmadridz/pull/968), [#969](https://github.com/nachoortegazgz/marianmadridz/pull/969) y [#970](https://github.com/nachoortegazgz/marianmadridz/pull/970) fusionadas. #957/#958 implementan pagos parciales; #969 recupera auditoría/justificantes; #968 cierra Z por seis medios y configura reserva de stock; #954 gobierna el acceso de página por Wix nativo.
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
- [Verificado en PR #969] Recuperación audit-only de ventas ya pagadas sin repetir `addPayments`, read-back del pedido y justificante individual por parcial.
- [Verificado en PR #968] Cierre Z por EFECTIVO/TARJETA/BIZUM/BONO/TARJETA_REGALO/OTROS; primer conteo discrepante bloquea y exige segundo conteo completo; segundo conteo discrepante exige motivo y queda como declaración definitiva; fondo heredado y recuperación idempotente de movimiento/proyección.
- [Verificado en código + Wix live] Wix Orders Settings está en `ON_ORDER_PLACED`; el writer exige esa política antes de crear pedidos y la cancelación repone stock según el trigger leído. No hay inventario paralelo.
- [Verificado en Wix live] 24 productos, 30 variantes, 30 inventory items rastreados y una ubicación; sin stock cero/negativo.
- [Verificado en Wix CMS] `TransaccionesTPV=0`, `MovimientosCaja=0`, `CajaActual` mantiene un singleton legado `OPEN/ONLINE/PRUEBA` sin sesión v3; `ControlOperativo=123`, 0 locks activos; `HistoricoCierresZ=1` legado simulado sin fondo verificable.
- [Verificado en Wix Payments/Orders] 8 transacciones históricas: 5 POS Cash para #10030–#10034, 2 Pay in Person (pedido #10017 y refund #10033) y 1 tarjeta Wix Payments para #10001; 7 APPROVED, 1 REFUND. #10001 tiene Order Transaction APPROVED pero `order.paymentStatus=NOT_PAID`; #10032/#10033 son QA sintéticos confirmados; #10017/#10030/#10031/#10034 sin clasificar. Ninguna está en el ledger TPV personalizado.
- [Verificado en issue #416] La apertura de caja de 300 EUR fue autorizada previamente, pero no se ejecutó. `SESSION_OPEN` reconcilia el singleton legacy y abre la sesión en una misma operación; no existe una reconciliación independiente que lo deje cerrado.
- [CI ejecutado PR #968] 118 suites / 1.071 PASS / 0 FAIL; Layer 1 40/532; Layer 2 18/293; SDK Wix, ESLint y secret scanning SUCCESS.
- [No comprobado] Preview/Runtime autenticado de apertura, venta, pagos, stock decrement/restock, devolución, Cierre Z, read-back e impresión física.

### Identidad y configuración
- [Verificado en historial Git] Identidad colaborador USER diferenciada de MEMBER; seeder fiscal administrativo con singleton canónico y validación de identidad fiscal.
- [No comprobado] Configuración fiscal real aprobada ni activación SIF.

## 3. Bloqueos abiertos

| Issue | Prioridad | Situación | Criterio pendiente |
|---|---|---|---|
| [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416) | P0 | Abierta | Snapshot read-only 04-12: CajaActual PRUEBA/OPEN/ONLINE sin sesión/metadatos v3; 3 compensaciones PENDING_RECOVERY; 2 CitasF2 PENDING_LEDGER (0 €) vinculadas a Orders POS #10033 FULLY_REFUNDED y #10032 PAID. Writer `reconcileUnverifiedPruebaCajaActual` ya está conectado a `abrirSesionCaja` bajo lock; no se ha ejecutado. Pendientes compensaciones/proyecciones y read-back Runtime |
| [#972](https://github.com/nachoortegazgz/marianmadridz/issues/972) | P1 | Abierta | Clasificar #10017/#10030/#10031/#10034 y resolver #10001 (Wix Payments/Order Transaction APPROVED, order.paymentStatus NOT_PAID); no importar pedidos nativos al ledger TPV. |
| [PR #946](https://github.com/nachoortegazgz/marianmadridz/pull/946) | P0 | Cerrada / fusionada | Introdujo `Permissions.Anyone` + guard token/siteId; ese guard fue retirado por PR #954. |
| [PR #954](https://github.com/nachoortegazgz/marianmadridz/pull/954) | P0 | Fusionada en `d494caff` | Acceso a página TPV gobernado por visibilidad nativa Wix; no hay filtro paralelo `MapaStaff`/rol. Wix Runtime de visibilidad y acceso directo a WebMethods no comprobado; no añadir filtros no solicitados. |
| [PR #957/#958](https://github.com/nachoortegazgz/marianmadridz/pull/958) | P0 | Fusionadas | Pagos parciales secuenciales, idempotencia y recuperación legacy implementados; Runtime pendiente. |
| [PR #968](https://github.com/nachoortegazgz/marianmadridz/pull/968) | P0 | Fusionada en `7cc60e04` | Cierre Z por seis medios, segundo conteo, motivo de diferencia, fondo heredado y reserva de stock Wix `ON_ORDER_PLACED`; CI offline 118/1.071/0. Runtime pendiente. |
| [PR #969](https://github.com/nachoortegazgz/marianmadridz/pull/969) | P0 | Fusionada en `891d0063` | Recuperación audit-only de parciales y justificante individual por pago; Runtime pendiente. |
| [PR #970](https://github.com/nachoortegazgz/marianmadridz/pull/970) | P1 | Fusionada en `3d8a73ec` | Alineación documental de contratos TPV/Wix/CMS. |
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

- [Verificado en GitHub] Tras PR #968, `main` avanzó a `7cc60e04b6b203a5df26364d01c0d2b74aeb6cfb`; PR #968, #969 y #970 están fusionadas. La documentación de TPV se ha actualizado con el snapshot Wix live del 06-12-2026.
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
