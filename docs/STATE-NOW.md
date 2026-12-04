# Addendum operativo vigente — 2026-12-04, post-merge PR #934

**Este bloque prevalece sobre cualquier SHA, estado de PR o conclusión contradictoria en el histórico de este documento.**

- **HEAD funcional de main antes de esta actualización documental:** `da07b8f84066d4f3deef3ddf7c545254eb66d7ba` (GitHub Branch API).
- **PR funcionales abiertas en ese corte:** 0. PR #934 fusionada; PR #933 fusionada; PR #932 cerrada sin merge; PR #931 documental fusionada.
- **Esta actualización documental:** PR #935, limitada a `STATE-NOW.md` y `RELEASE-READINESS.md`; no modifica código funcional.
- **CI post-merge main:** Backend offline quality gates SUCCESS, run `47383029979`; Secret scanning SUCCESS, run `47383029910`.
- **Salida literal del backend CI:** `TOTAL: suites=119 pass=1060 fail=0 failedSuites=0`; Layer 1: 40 suites / 524 PASS / 0 FAIL; Layer 2: 18 suites / 292 PASS / 0 FAIL.
- **SDK:** Wix eCommerce Cart V2, Order Transactions, Wix Data bulkPatch y TPV SDK checks SUCCESS.
- **ESLint:** `npm run lint` completado SUCCESS en el mismo job.
- **PR #934 pre-merge:** Backend offline quality gates SUCCESS (run `47382781884`), Secret scanning SUCCESS (`47382781874`) y workflow Wix PR SUCCESS (`47382781864`). Este último solo ejecuta sintaxis/contratos estáticos; no es Preview/Runtime autenticado.
- **PR #933:** fusionada en `a8eb0d99ab3a1564215e6e8f6c22e0b98a4357a3` pese a Backend offline quality gates FAILURE. PR #934 corrigió los contratos fallidos y endureció el writer de reconciliación antes de cerrar el lote.
- **PR #932:** cerrada sin merge; su trabajo de backend quedó incluido en #933. No reabrir ni fusionar su rama.
- **Wix Runtime autenticado:** [No comprobado]. No se ejecutó workflow_dispatch, Preview, Published E2E ni Playwright autenticado.
- **Wix CLI / sincronización Editor:** [No comprobado]. No se ejecutó `wix dev`, `wix whoami` ni despliegue. No se afirma que el SHA de GitHub esté instalado en Wix.
- **CMS / pedidos / pagos / reservas / automatizaciones:** sin mutaciones en esta intervención. No se ejecutaron compensaciones ni jobs.
- **Clone local:** no se completó un checkout local; los cambios se realizaron mediante la integración GitHub. No se afirma ejecución local de `npm test` o ESLint.

## Correcciones incorporadas por PR #934

1. Reconciliación `CajaActual`: el filtro de ledger usa `recordSource: TPV_LEDGER_SOURCE`, que coincide con el writer físico `_buildTpvLedgerItem`. El filtro previo por `source` podía omitir movimientos reales y producir un falso cero.
2. El reconciliador exige el `_id` y `singletonKey` canónicos antes de modificar el singleton.
3. Los importes y contadores monetarios que el bootstrap normaliza a cero quedan archivados en `conceptOperations.tpvRuntime.legacyProjection`; no se pierde el snapshot legado.
4. Contratos corregidos para el enum `TPV_PHYSICAL_LEDGER_LOCK`, el reconciliador de caja, el controller de ventas, widgets, compensaciones y refund session-lock.

## Bloqueos que permanecen

- **#416 P0:** sigue abierta. El código de reconciliación está endurecido, pero no se ha ejecutado en Wix Runtime ni se ha modificado `CajaActual`. El último snapshot CMS read-only citado más abajo no se considera actualizado por el merge.
- **#209 P0:** SIF/Veri*Factu sigue fail-closed y no está certificado/operativo. No activar emisión productiva.
- **#211 P1:** Bookings + Wix Payments + agentes externos sin campaña E2E autenticada.
- **#164 P1:** bridge del calendario sin E2E real en navegador/Wix Preview.
- **Release:** **NO-GO comercial**. CI offline verde no acredita aceptación Runtime, conciliación real, despliegue Wix ni cumplimiento fiscal.

Antes de ejecutar cualquier writer o job, obtener un snapshot read-only actual de las entidades afectadas y seguir el plan maestro y sus gates.

---

# Addendum operativo vigente — 2026-12-04, verificado después del merge documental

**Este bloque prevalece sobre cualquier SHA, estado de PR o conclusión contradictoria más abajo en el histórico de este archivo.**

- **main:** 85d3b6283cc14370a4f1f87a0c4e0c2d3d7049c7 (verificado mediante GitHub Branch API).
- **PR abiertas:** 0 al corte consultado. PR #927 figura integrada en el historial del main actual; no mantener la afirmación histórica de que sigue abierta.
- **Issues relevantes abiertas:** #416 P0, #209 P0, #211 P1 y #164 P1.
- **CI del SHA main:** Backend offline quality gates SUCCESS, run 47338930799; Secret scanning SUCCESS, run 47338930755.
- **Salida literal npm test en CI:** TOTAL: suites=116 pass=1028 fail=0 failedSuites=0. Layer 1: 40 suites / 504 PASS / 0 FAIL. Layer 2: 18 suites / 292 PASS / 0 FAIL.
- **SDK:** verificaciones Wix eCommerce Cart V2, Order Transactions y TPV SDK completadas SUCCESS.
- **ESLint:** npm run lint completado SUCCESS en el mismo job.
- **Runtime Wix:** [No comprobado] en este corte; el CI anterior no sustituye Preview/Published autenticado.
- **Cambios de esta intervención:** rama fix/mvp-hardening creada desde main; 3 commits documentales en la rama fix/mvp-hardening (PR #931). No se modificó código funcional, CMS, Wix, automatizaciones, pedidos, pagos, reservas ni ledgers. No se ejecutó npm test local ni ESLint local.

El snapshot CMS de este documento continúa siendo una lectura read-only fechada y no se presume actualizado por el mero cambio documental. Antes de ejecutar cualquier writer o job debe obtenerse una nueva lectura de las entidades afectadas y seguir el plan maestro.

Plan de ejecución, lotes atómicos y Prompts 0–5: [MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md).

---

# Consolidación vigente — 2026-12-04

**HEAD main al abrir PR #930:** `517615e178287001b883a63448f08d174cf31908` (PR #929, docs-only) · **Baseline funcional:** `fa4d457c384e8f617865badce6260cf911c4cd7d` · **PR #927:** MERGED · **Release:** NO-GO comercial.  
**CI post-merge:** 116 suites / 1.028 PASS / 0 FAIL; Layer 1 40/504; Layer 2 18/292. Wix SDK checks, ESLint y secret scanning SUCCESS.  
**Wix Runtime autenticado:** no acreditado. El workflow TPV de PR #927 omitió URL Runtime, autenticación, browser state y E2E.  
**Issues abiertas:** #416 P0, #209 P0, #211 P1 y #164 P1. PR #928 quedó cerrada como supersedida por PR #929.

**Wix CMS read-only:** ControlOperativo 109 (3 compensaciones PENDING_RECOVERY); CitasF2 17 (2 PENDING_LEDGER con totalAmount=0; 6 amountReconciliationRequired); CajaActual singleton PRUEBA/OPEN, snapshotSource ONLINE, sin sessionId/runtime metadata y apertura/cierre/esperado/contado 0; TransaccionesTPV 0; MovimientosCaja 0; MapaStaff.recordType=CONFIG_SISTEMA: 0 filas; ID singleton esperado CONFIG_SISTEMA_FISCAL.

**Diagnóstico nuevo #416:** CajaActual no es una sesión TPV v3 abierta válida. El código la clasifica LEGACY_UNVERIFIED y rechaza el bootstrap porque no cumple el contrato canónico. Requiere migración backend con lock, auditoría append-only y read-back; no editar CMS directamente.

**Automatizaciones Wix:** 160 consultadas, 8 activas PREINSTALLED (7 bloqueadas para cambio de estado, 1 modificable); ninguna de las ocho activas tiene trigger Bookings. Emails nativos de Bookings siguen pendientes de revisión.

**Runner/CLI:** `.github/workflows/wix-tpv-preview.yml` usa `STORAGE_STATE_B64`, no `WIX_STORAGE_STATE_B64`; no instala/autentica Wix CLI ni consume `CLI_API_KEY`. El procedimiento local correcto es Wix CLI for Sites: `wix dev` / `npm run dev`, `wix login`, `wix whoami`; publicar solo tras GO con Latest commit from origin/main.

El plan y checklist vigentes están en [MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md). PR #929 (docs-only) se fusionó con CI offline 116 suites / 1.028 PASS / 0 FAIL y secret scanning SUCCESS. PR #930 es otra actualización documental sin cambios funcionales. El contenido histórico de este documento queda subordinado a esta consolidación.
---

# Estado actual del proyecto — Marian Madrid

**Corte:** 2026-12-04 · **Release:** NO-GO comercial.  
**Repositorio:** `nachoortegazgz/marianmadridz` · **Rama de trabajo:** `fix/tpv-native-wix-admin-access-2026-12-04`.  
**PR:** [#927 — delegar visibilidad TPV en roles nativos Wix](https://github.com/nachoortegazgz/marianmadridz/pull/927) · abierta, sin merge.  
**HEAD de código:** `6f3896d325fa24b03a3fbad4dba9d8b76e9974a9` (código y contratos actuales; CI del HEAD en ejecución).  
Se mantienen las limpiezas TPV ya documentadas y se incorporan: separación de pago operativo frente a estado fiscal/SIF en webhooks de Bookings/eCommerce; actualización de `CitasF2.totalAmount` desde el importe de la línea Bookings de Wix Orders; reconciliación cron de proyecciones históricas `PENDING_LEDGER`; migración del Cierre Z del panel Admin al writer TPV v3; allowlist sin wildcard y handshake con nonce criptográfico.  
**Base PR/main observada:** `cf5af4beff2ba12fb2327bb8f632cbc0b2282d5c`. La comparación GitHub mantiene la rama sin commits por detrás; revalidar antes de integrar.

## 1. Decisión SSOT de acceso TPV — 2026-12-04

- La visibilidad de la página TPV se configura exclusivamente con permisos nativos de página Wix: cualquier miembro con cualquier rol asignado puede ver el acceso; los miembros sin rol no deben verlo.
- Los WebMethods de los diez módulos TPV v3 usan `Permissions.SiteMember`. El código TPV v3 no filtra por `ADMIN/GESTION/ESTILISTA`, `MapaStaff`, tipo `USER/MEMBER` ni condición de colaborador.
- `getMyCajeroContext()` obtiene `auth.getTokenInfo()` para atribución y rate limit, no para autorizar; `isCollaborator` queda null (desconocido). Si no hay `subjectId`, usa `WIX_SITE_MEMBER` como clave compartida de rate limit: Runtime debe verificar un `subjectId` estable por miembro. `MapaStaff` conserva funciones de negocio y mapeo de profesionales, no autorización TPV.
- **Límite técnico que se acepta:** Wix no propaga los roles de visibilidad de página a WebMethods. Un miembro autenticado sin rol podría invocar directamente un WebMethod si conoce su contrato, aunque no vea la página. No añadir un segundo RBAC en backend por decisión expresa del propietario.
- La visibilidad de página debe comprobarse en Wix Runtime con dos cuentas: miembro con rol (acceso visible) y miembro sin rol (acceso oculto). La invocación directa y `Permissions.SiteMember` se validan como frontera separada.
- Los helpers legacy `isCajero()/requireCajero()` permanecen para consumidores antiguos de `cajas.web.js` y `security.web.js`; no forman parte del flujo TPV v3 ni deben reconectarse a él. No se eliminan sin migrar y verificar esos consumidores.

## 2. Estado verificado en repositorio y CI

### Código

- **[Verificado en código]** `#htmlTPV.txt` → `tpvPageController.js` → módulos `src/backend/tpv/*.web.js`; el controlador enruta la TPV personalizada a WebMethods v3.
- **[Verificado en código]** los diez módulos TPV v3 declaran `Permissions.SiteMember`; los contextos de operador no consultan roles ni `MapaStaff` para conceder acceso.
- **[Verificado en código]** se retiraron los estados UI de autorización por rol (`accessState/canOperate`), los botones duplicados de refresco, la ruta de refresco `ACCESS` sin consumidor, la referencia no declarada `pendingContextRefreshes`, los atributos `data-requires-tpv-write` y el Set vacío `PERMANENTLY_DISABLED`; el simulador de pago no está expuesto en la UI operativa. `isCollaborator` queda null y el helper de identidad no clasifica USER/MEMBER.
- **[Verificado en código] CORR-03:** `eventLog.js` comparte el `ledgerLock` con la proyección `CajaActual`.
- **[Verificado en código] CORR-06:** el botón de franja muestra la hora F1; F2 permanece en el payload dual.
- **[Verificado en código] CORR-07:** `#html1.txt` mantiene add-ons seleccionados, invalida disponibilidad al cambiar la selección y envía `addOnIds` en consultas de días/franjas y payload de reserva. `reservas.web.js` valida y propaga add-ons nativos; contratos offline cubren transporte y persistencia F1/F2.
- **[Verificado en código] CORR-08:** el placeholder ya no promete selección de profesional preferido.
- **[No reproducible] CORR-01:** la versión actual de `callRaw` no usa `options.skipAccessRefresh`.

### GitHub Actions — SHA `0d08ee3ec2fa7f7f2c3b3d5614122399f8ab9886`

- **Backend offline quality gates:** SUCCESS · run [47317728335](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47317728335).
- **Layer 1:** 40 suites · 504 PASS · 0 FAIL.
- **Layer 2:** 18 suites · 292 PASS · 0 FAIL.
- **Suite completa:** 114 suites · 1.021 PASS · 0 FAIL.
- **Wix SDK contract checks:** SUCCESS en el log de backend.
- **Secret scanning:** SUCCESS · run [47317728491](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47317728491).
- **Workflow TPV Preview/Published QA:** SUCCESS como contrato estático sin credenciales Wix · run [47317728570](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47317728570). Se omitieron (SKIPPED) los pasos de URL Runtime, autorización de E2E, browser state, instalación de Playwright y ejecución autenticada. **No es Runtime PASS.**

**Comprobado parcialmente en Wix:** lectura CMS/Orders en modo solo lectura el 2026-12-04; ver sección 3. No se modificaron registros.  
**No comprobado:** configuración real de permisos de página, sincronización Git↔Wix y SHA desplegado, Bookings Runtime, inventario/automatizaciones, PSP, devoluciones externas, impresión/hardware y ejecución Preview/Published autenticada.

## 3. Informe adjunto — simulación estática E2E

Fuente incorporada: informe adjunto por el propietario (`Texto pegado.txt`). El informe se define como dry-run estático; no ejecuta navegador, Node/Playwright ni Wix Runtime. Los datos CMS/automatizaciones/checkout citados son observaciones de su corte, no estado vivo acreditado ahora.

| Hallazgo | Estado vigente |
|---|---|
| CORR-01 — `callRaw/options.skipAccessRefresh` | NO REPRODUCIBLE en el HTML actual. |
| CORR-02 — configuración fiscal ausente y asiento económico/fiscal | **CORREGIDO EN CÓDIGO para webhooks nuevos + reconciliador cron**: paymentStatus refleja el estado Wix PAID/REFUNDED; `meta.fiscalLedgerStatus` conserva PENDING/RECORDED/PENDING_RECOVERY/MANUAL_REVIEW_REQUIRED; `CitasF2.totalAmount` se actualiza desde la línea Bookings. Fiscal/SIF sigue fail-closed; CI/Runtime y recuperación histórica pendientes. |
| CORR-03 — lock de proyección CajaActual | CORREGIDO EN CÓDIGO; CI offline PASS; Runtime pendiente. |
| CORR-04 — origen/nonce y contrato Z de `#htmlAdmin.txt` | **CORREGIDO EN CÓDIGO**: allowlist explícita sin wildcard, nonce criptográfico ecoado, bridgeId/version/messageId/requestId y Cierre Z por writer TPV v3 con sesión, efectivo contado, motivo e idempotencia. Wix Runtime pendiente. |
| CORR-05 — exportación legacy `exportarMovimientos` | **PARCIAL**: no se encuentra consumidor en el repositorio; las rutas activas son exportaciones keyset. Mantener el endpoint legacy hasta rastrear posibles consumidores externos en Wix. |
| CORR-06 — botón muestra hora F2 | CORREGIDO EN CÓDIGO; CI offline PASS; Runtime pendiente. |
| CORR-07 — add-ons en disponibilidad/reserva | CORREGIDO EN CÓDIGO + contratos offline; Bookings Runtime pendiente. |
| CORR-08 — placeholder de profesional preferido | CORREGIDO EN CÓDIGO; CI offline PASS; Runtime pendiente. |

Las cifras del informe adjunto no se reutilizan como métricas actuales. El 2026-12-04 se hizo una lectura directa de CMS y Wix Orders, sin escrituras:

### 3.1 Snapshot vivo de CMS y pedidos — 2026-12-04

| Recurso | Lectura verificada | Consecuencia |
|---|---|---|
| `CitasF2` | 17 registros; 2 `PENDING_LEDGER`. Ambos tienen `totalAmount=0`. | Proyección económica pendiente de reconciliar. |
| Wix Order #10032 | `PAID`, total 92,45 €; incluye una línea Bookings de 18,15 € y dos líneas Store. | Su recuperación fiscal está clasificada como `MANUAL/UNSUPPORTED_ORDER_COMPOSITION`. |
| Wix Order #10033 | `FULLY_REFUNDED`, línea Bookings de 18,15 €. | Existe compensación de reembolso con `ORIGINAL_ORDER_LEDGER_MISSING`; requiere revisión manual. |
| `ControlOperativo` | 109 registros; 3 compensaciones `PENDING_RECOVERY`. | Una recuperación Bookings-only automática; una composición mixta manual; una rectificación de reembolso sin processor configurado. |
| `MapaStaff` | 5 registros; no existe `CONFIG_SISTEMA_FISCAL`. | SIF fiscal permanece bloqueado por configuración ausente. |
| `TransaccionesTPV` / `MovimientosCaja` | 0 / 0 registros. | No hay ciclo de venta TPV v3 acreditado en CMS. |
| `CajaActual` | 1 singleton: `recordNature=PRUEBA`, `cashRegisterStatus=OPEN`, `sessionId=null`, `projectionStatus=null`, `canStartSession=null`, apertura/esperado 0 € y `countedCash` ausente. | Proyección huérfana; puede impedir abrir sesión TPV v3. No editar directamente: reconciliar mediante writer/lock canónico. |
| `HistoricoCierresZ` | 1 registro. | No acredita por sí solo un cierre TPV v3 válido. |

Los dos pedidos citados son evidencia de discrepancia entre el estado de pago/refund de Wix y la proyección `CitasF2`; no se han corregido directamente. El nuevo webhook y el cron pueden reconciliar el estado operativo y el importe de la línea Bookings, sin afirmar que el asiento fiscal esté realizado.



## 4. Pendientes priorizados

### P0 — cerrar integridad y flujos principales

1. **CORR-02:** desplegar y ejecutar webhook/cron; comprobar que las dos proyecciones pendientes pasan a PAID/REFUNDED con importe correcto y estado fiscal separado. Resolver las tres compensaciones; configurar SIF solo tras validación normativa.
2. **CORR-04:** ejecutar handshake Admin en Wix Preview/Published y Cierre Z TPV v3 con sesión real, recuento físico, motivo de diferencia, idempotencia y read-back. Código corregido; aceptación Runtime pendiente.
3. **Reservas simples y duales:** probar Bookings V2 F1 → gap/exposición → F2, atomicidad, locks, compensaciones, cancelación/reprogramación y recuperación ante fallo parcial.
4. **CORR-07 Runtime:** verificar en Bookings real los add-ons seleccionados, desmarcado intencional, recálculo de precio/duración y disponibilidad al cambiar fecha/franja; comprobar persistencia en ambas fases.
5. **Conciliación Bookings ↔ CitasF2:** comparar reservas, cancelaciones y estados; revisar automatizaciones y webhooks antes de ejecutar escrituras o notificaciones.
6. **TPV Runtime completo:** primero resolver la proyección huérfana `CajaActual OPEN/sessionId=null` mediante el flujo canónico; después apertura → ventas/pagos soportados → movimientos → devolución en efectivo → Ticket X → Ticket Z → exportación → read-back CMS/Orders/ledger/auditoría.

### P1 — integraciones y operación

7. **CORR-05:** revisar export legacy y consumidores; preservar export keyset activo.
8. Verificar efectos de Wix Test Mode en Orders, inventario y automatizaciones. Las observaciones del informe no equivalen a consulta viva.
9. Completar pruebas por medio de pago. V1 registra EFECTIVO/TARJETA/BIZUM; tarjeta/Bizum requieren confirmación externa y referencia, no son captura PSP. Split tender, bonos/tarjeta regalo y devoluciones externas no están integrados.
10. Verificar paginación, volumen CMS, auditoría por medio de pago, reintentos, pendientes y recuperación.
11. Confirmar hardware, cajón, impresora térmica y lector; CSS/print no demuestra conexión física.
12. Validar transporte Capa 3, SharePoint y automatizaciones con destinatarios efectivos verificados.

### P2 — cumplimiento y cierre

13. Completar revisión SIF/Veri*Factu con BOE/AEAT vigentes, esquema fiscal, series, huellas, QR, registros de alta/anulación y proveedor/firmante si aplica. No remitir a AEAT ni activar firma productiva hasta aprobación expresa.
14. Confirmar configuración de página TPV en Wix y prueba con miembros con/sin rol; registrar el límite de invocación directa de `Permissions.SiteMember`.
15. Reconciliar todos los puntos pendientes de `GEMINI-AUDIT-TRACKER.md`, `TPV-REGISTROS-CHECKLIST.md` y `RELEASE-READINESS.md`; cada cierre con archivo/símbolo, SHA, test/run y evidencia Runtime cuando aplique.
16. Rastrear consumidores externos de `obtenerPermisosTPV`: el controlador TPV actual no consume el descriptor `tpvPermisos.web.js`; conservarlo como compatibilidad hasta demostrar que puede retirarse.
17. Completar revisión de PR #927, checks del HEAD final y merge controlado. La última comparación observada mostró la rama adelantada y sin commits por detrás; revalidar antes de integrar. No declarar merge ni despliegue.
18. Revisar warnings de dependencias del CI (`glob@7.2.3` deprecado y uso de `url.parse` deprecado); identificar dependencia directa/transitiva y planificar actualización compatible con Wix SDK, sin upgrades masivos. El workflow de auditoría pasó, pero no se dispone de un conteo de advisories en el log.

## 5. Reglas vigentes de verificación

- [Verificado en código] significa lectura del archivo en un SHA identificado.
- [CI offline PASS] significa workflow completado y logs con cifras exactas; no acredita Wix Runtime.
- [Ejecutado en Wix Preview/Runtime] exige ejecución autenticada real, entorno, identidad, caso y evidencia de read-back.
- No borrar ledgers, movimientos contabilizados ni cierres; corregir mediante eventos compensatorios trazables.
- No introducir lógica paralela de negocio para QA ni cortes temporales por fecha. Los adaptadores sustituyen solo efectos externos.
- No declarar GO comercial hasta completar RELEASE-READINESS y aprobación expresa del propietario.

## 6. Fuentes rectoras

- [Directrices maestras](PROJECT-DIRECTIVES.md)
- [Canon de arquitectura](PROJECT-CANON.md)
- [Política QA](QA-TESTING-POLICY.md)
- [Flujo TPV unificado](TPV-UNIFIED-FLOW.md)
- [Checklist TPV](TPV-REGISTROS-CHECKLIST.md)
- [Tracker Gemini](GEMINI-AUDIT-TRACKER.md)
- [Release readiness](RELEASE-READINESS.md)


**Nota de CI:** un run intermedio falló únicamente porque `staff.identity.contract.test.mjs` aún esperaba `isCollaborator === false`. La decisión de no clasificar esa condición quedó reflejada como `null`; el test se corrigió y el run final indicado arriba pasó con 0 fallos.

## Addendum de auditoría de backlog — 2026-12-04

### Baseline de main y correcciones integradas

El informe de auditoría aportado por el propietario compara c796a9d con cf5af4b e identifica las PR #912–#926 como integradas en main. El informe declara ejecución local de npm test: 114 suites / 1.017 PASS / 0 FAIL en cf5af4b. Se conserva como evidencia aportada; no se atribuye a Runtime Wix ni se presenta como ejecución realizada en esta intervención.

- #912 documentación post-merge #911.
- #913–#915 autorización TPV, puente async e identidad/directorio staff.
- #916 add-ons, bfcache y slug.
- #917 export ICS dual y confirmación.
- #918 paginación Bookings y proyecciones ledger.
- #919 idempotencia de apertura con read-back.
- #920 crons TPV y Z nocturno read-only.
- #921 configuración fiscal P0.
- #922 Writer V2 elevado para reservas.
- #923 seeder CONFIG_SISTEMA y singleton.
- #924 identidad USER/MEMBER.
- #925 reconciliación de pares duales cancelados.
- #926 retirada de helper F2 contradictorio.

Aclaración: el fallo de tests asociado a #907/#908 se atribuye a expectativas obsoletas del corte UTC-2027, corregidas por #909; no se clasifica como fallo Runtime.

### Backlog añadido y reconciliado

1. **P0 PR #927 — bookingLineAmounts en processCompletedEcommerceRefund:** el informe identificó un ReferenceError en el HEAD intermedio b09882e. En el HEAD revisado de esta rama, la función declara el parámetro bookingLineAmounts = {}, por lo que la referencia libre descrita ya no está presente [Verificado en código]. Sigue pendiente comprobar que todos los call-sites pasan el mapa de importes correcto y que los tests cubren tanto reembolso fiscal exitoso como MANUAL_REVIEW_REQUIRED. No fusionar hasta CI verde del HEAD final.
2. **P1 issue #164 — bridge del calendario:** el código de main descrito en la issue ya valida e.source === window.parent y origen confiable. No queda como corrección de código rápida; queda pendiente E2E en navegador/Wix Preview, incluido iframe hermano del mismo origen confiable. No relajar allowlist ni usar *.
3. **P0 issue #416 — compensaciones y singleton de caja:** reconstruir el origen de cada compensación PENDING_RECOVERY, comprobar ledger original, idempotencia y estado real de CajaActual; reconciliar mediante writers/locks canónicos. No descartar ni reintentar a ciegas ni cerrar caja antes de read-back.
4. **P1 issue #211 — campaña E2E Bookings/Payments/agentes externos:** ejecutar con identidad autenticada y efectos externos protegidos. Distinguir fixture/offline de pedido, pago, webhook y automatización reales. No completar checkout no manual si puede generar cargo real.
5. **P0 issue #209 — SIF/Veri*Factu:** completar contrato común de huellas, vectores oficiales, configuración fiscal, certificado/representación, cliente AEAT/parser y validación normativa. Mantener fail-closed y no activar remisiones productivas antes de aprobación.
6. **P1 — privacidad del informe:** revisar el documento original con PII y confirmar que la copia/versión entregable está redactada; no inferirlo por el nombre del archivo ni por una mención en el informe. Registrar archivo, versión y comprobación de campos identificativos.
7. **P1 — marcador de pruebas:** verificar sobre el artefacto real que el marcador sustituyó la fecha/campo temporal esperado y que no quedó la fecha literal anterior. Comprobar writers y readers/export/reportes; no marcar cerrado solo por inspección del template.

### CI de esta rama — último corte observado

En el HEAD 6238df7b4c9779d15dd43dce1af54cf3c1d1c98d, el workflow Backend offline quality gates falló: 116 suites / 1.027 PASS / 1 FAIL. Las capas 1 y 2 terminaron con 40 suites / 504 PASS / 0 FAIL y 18 suites / 292 PASS / 0 FAIL. El único fallo identificado fue ReferenceError: page is not defined en admin-tpv-zclosing.contract.test.mjs; se corrigió cargando src/pages/ZONA MARIAN.gn7mx.js en el test (commit posterior 85ae45c). CI del commit correctivo y del siguiente HEAD documental aún debe reejecutarse. Secret scanning y el workflow Runtime figuran en verde, pero ese estado no demuestra E2E autenticado ni aceptación Runtime.

**Estado:** NO-GO comercial. PR #927 sigue abierta y no fusionada. Ninguna de las issues #164/#416/#211/#209 se considera cerrada por este addendum.
