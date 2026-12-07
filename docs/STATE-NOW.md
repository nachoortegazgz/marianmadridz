# Estado actual — Marian Madrid

**Corte:** 2026-12-07 (post-merge #1016; CajaActual legacy reconciliation y QA cleanup integrados)  
**Repositorio:** `nachoortegazgz/marianmadridz` · rama `main`  
**Referencia viva:** rama `main` (consultar HEAD en GitHub antes de cada intervención).  
**Último SHA de código/workflow con CI SUCCESS en main:** `5980539089d58962e21cc5587c078416a9d047cc`.  
**Release:** **NO-GO comercial**.

**HEAD main verificado tras merge #1016:** `5980539089d58962e21cc5587c078416a9d047cc`. El push ejecutó workflow offline completo y Gitleaks; ambos finalizaron SUCCESS.

## 1. CI verificado

<badge color="success">CI offline SUCCESS</badge>

| Control | Run | Resultado |
|---|---:|---|
| Backend offline quality gates | [47823327654](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47823327654) | SUCCESS |
| Gitleaks full-history scan | [47823327590](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47823327590) | SUCCESS |
| CI offline + sintaxis runner/URL guard | [47824220570](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220570) | SUCCESS (PR #1009 head) |
| Gitleaks PR #1009 | [47824220571](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220571) | SUCCESS |
| CI offline tras merge #1010 | [47825861004](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47825861004) | SUCCESS (main `251d711`) |
| Gitleaks tras merge #1010 | [47825860877](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47825860877) | SUCCESS |
| CI offline tras merge #1012 | [47828192214](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47828192214) | SUCCESS (main `d62f458`) |
| Gitleaks tras merge #1012 | [47828192259](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47828192259) | SUCCESS |
| CI offline tras merge #1016 | [47832101574](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47832101574) | SUCCESS · 121 suites / 1.093 PASS / 0 FAIL |
| Gitleaks tras merge #1016 | [47832101294](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47832101294) | SUCCESS |
| CI offline ampliado SharePoint | [47827517805](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47827517805) | SUCCESS (PR #1012 head `bbad89f`) |
| Gitleaks PR #1012 | [47827517830](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47827517830) | SUCCESS |

**Salida literal del run 47823327654:**
- Layer 1: 40 suites · 541 PASS · 0 FAIL (main tras merge #1016).
- Layer 2: 20 suites · 275 PASS · 0 FAIL (main tras merge #1016).
- Suite offline completa: 120 suites · 1.086 PASS · 0 FAIL.
- Verificadores SDK eCommerce cart, transactions y TPV: SUCCESS.
- ESLint: SUCCESS.

El run anterior [47822718174](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47822718174) falló con 1.085 PASS / 1 FAIL por una aserción demasiado amplia que prohibía la mera lectura de `WIX_STORAGE_STATE_PATH`. Se corrigió para comprobar que la variable está vacía y que no se usa `storageState`; el run posterior de main quedó verde.

El run [47824220570](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220570) verificó también la sintaxis de los tres runners (smoke público, TPV autenticado y URL guard), ejecutó 120 suites / 1.086 PASS / 0 FAIL, y omitió npm audit en `pull_request`. Su cambio de workflow ya está aplicado en main. El push posterior al merge #1012 ejecutó el workflow sobre `d62f458`: 121 suites / 1.089 PASS / 0 FAIL. Tras merge #1016, el run `47832101574` verificó `5980539`: Layer 1 40 suites / 541 PASS / 0 FAIL; Layer 2 20 suites / 275 PASS / 0 FAIL; suite completa 121 suites / 1.093 PASS / 0 FAIL; SDK y ESLint SUCCESS. Gitleaks `47832101294` SUCCESS.

## 2. Integración de código en main

[Verificado en código]

- **Recuperación fiscal POS:** `src/backend/crons.js` vuelve a consultar el pedido Wix y comprueba su canal nativo. Solo `WEB` permite recuperación automática; POS, canal vacío o no verificable requieren conciliación manual. Test de regresión `CRON-FISCAL-RECOVERY-05`.
- **SharePoint Graph:** `ensureTargetFolder()` crea todos los segmentos de las dos rutas allowlist; `@microsoft.graph.conflictBehavior=fail` está en la query URL de creación de carpetas. Tests contractuales incorporados.
- **Smoke público:** workflow `.github/workflows/wix-published-site-runtime.yml`, sin trigger `pull_request`; solo HTTPS, allowlist, navegación anónima read-only. No se ha ejecutado smoke web en este corte.
- **Runner TPV autenticado:** `scripts/wix-published-site-tpv-e2e.mjs`, modo `read-only` por defecto. Los modos de escritura requieren flags explícitos, secretos privados y verificación real de automatizaciones/efectos externos. No ejecutado en Wix Runtime.
- **Privacidad QA:** nombre/email/teléfono del cliente QA se leen de secretos privados `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL`, `WIX_QA_CUSTOMER_PHONE`; no están hardcoded ni se incorporan a informes.
- **Preview retirado:** eliminados `scripts/wix-preview-pty.py`, `scripts/wix-preview-tpv-e2e.mjs`, `src/backend/tests/wix.preview.workflow.contract.test.mjs` y el workflow `wix-tpv-preview.yml`. El workflow offline ya no valida PTY ni el runner Preview. PRs omiten `npm audit` online.
- **Cierre Z:** tests contractuales cubren el flujo manual y el recuento; no se ha ejecutado Cierre Z en Runtime.
- **Issue #416 / CajaActual:** PR #1016 integrada. `reconcileUnverifiedCajaActual()` ahora guarda snapshot legacy, actorId y auditoría append-only idempotente en `ControlOperativo`, exige lock/ledger gate/read-back y deja la proyección en bootstrap `CERRADA`. WebMethod `reconciliarCajaLegacy` autenticada/rate-limited y acción UI `SESSION_RECONCILE` con confirmación; no abre sesión ni crea movimientos/ventas/cierre. No se ha invocado en Runtime ni se ha modificado CMS.

## 3. PRs y ramas

**PR revisadas:** #1010, #1012 y #1016 integradas; #1011, #1013, #1015, #1017 y #1019 cerradas como supersedidas/no fusionadas. La limpieza final de siete TODOs Preview se tramita en una PR separada; consultar GitHub para el estado vivo.

Motivos principales:
- Ramas divergidas con conflictos o sin checks en su HEAD.
- Duplicidad entre candidatas con el mismo SHA.
- PR fiscal antigua que reintroducía resolución de operador/rol TPV y Wix Preview, contraria a decisiones vigentes.
- Cambios ya integrados selectivamente y sustituidos por documentación rectora actual.

## 4. Entornos y pruebas

- **CI/offline:** verificado en el SHA indicado.
- **Smoke web pública:** workflow y crawler versionados; no ejecutado en esta intervención, cuyo alcance fue offline.
- **TPV publicado autenticado:** runner versionado, modo read-only por defecto; no ejecutado.
- **Escrituras QA E2E:** no ejecutadas en este corte.
- **Wix Runtime autenticado / persistencia:** no acreditado.
- **Bookings simple/dual y gap:** tests offline existentes; E2E Runtime y read-back no acreditados.
- **TPV / caja / Cierre Z:** tests offline existentes; ciclo completo Runtime, conciliación y hardware no acreditados.
- **SharePoint:** contrato y transporte Graph ejercitados offline con mock determinista: creación de carpeta, upload, read-back SHA-256, conflicto 409 y mismatch fail-closed; 3 tests PASS. Permiso Graph write, tenant real, metadatos y read-back real no acreditados.
- **CajaActual / #416:** `reconciliarCajaLegacy` integrado; contexto autenticado, rate-limit, locks, elegibilidad estructural/ledger, bootstrap cerrado, read-back y auditoría append-only con atribución del operador. Tests offline de core y contratos PASS; el writer no se ha invocado ni se ha leído/escrito CMS en Runtime.
- **Fiscal / SIF / Veri*Factu:** no aceptado ni habilitado como flujo productivo.
- **Hardware:** impresora, cajón y terminal físico no comprobados.

## 5. Issues que requieren relectura antes de actuar

- [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416): P0 sigue abierto. Código de CajaActual integrado en PR #1016 y CI offline SUCCESS, pero no ejecutado en Wix Runtime. Snapshot CMS read-only 2026-12-07: 3 compensaciones `PENDING_RECOVERY`, attempts 0; #10033 refund sin asiento original/rectificativa fuente y pago con canal POS frente a payload histórico ONLINE; #10032 mezcla Stores+Bookings y requiere conciliación manual; Bookings `CANCELED/PAID` frente a CitasF2 `CONFIRMED/PENDING_LEDGER`. CajaActual singleton `PRUEBA/OPEN/ONLINE`, sin sessionId ni actividad TPV real; ledger/cierre presentes son sintéticos y no prueban fondos. No reintentar compensaciones ni crear asientos/movimientos; no cerrar issue hasta resolución trazable y pruebas Runtime controladas.
- [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164): bridge/calendario.
- [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209): SIF/Veri*Factu.
- [#972](https://github.com/nachoortegazgz/marianmadridz/issues/972): pedidos POS históricos; no importarlos automáticamente al ledger TPV.

## 6. Limpieza QA pendiente de integrar

- Retirados del árbol activo por PR #1016 los scripts residuales de Preview (`wix-preview-smoke`, `generate-wix-preview-storage-state`, `wix-preview-authenticated`, `generate-storage-state`, `wix-publish-pty`) y `docs/PLAYWRIGHT-EDGE-AUTH.md`.
- `tpv.caja-reconciliation.core.test.mjs` y contratos de smoke/runner TPV publicado registrados en Layer 2; tres suites duplicadas retiradas de Layer 2.
- Esta PR elimina siete `test.todo` etiquetados Wix Preview en `tpv.native-reconciliation.contract.test.mjs`; se conserva el TODO de pruebas negativas publicadas para pagos/fiscalidad.

## 7. Decisiones operativas vigentes

1. Sitio QA designado: `https://www.marianmadrid.es`; clasificación QA solo cambia por orden expresa del propietario.
2. Smoke público anónimo read-only; no login, reservas, ventas, pagos, cancelaciones, escrituras CMS ni notificaciones.
3. No usar Wix CLI Preview como requisito ni fallback.
4. Una sola lógica de dominio para pruebas y operación; fixtures/adaptadores sustituyen dependencias externas, no reglas.
5. No cargos/capturas bancarias reales ni remisiones AEAT no autorizadas.
6. No borrar ledgers ni cierres append-only; rectificar mediante eventos trazables.
7. Cierre Z manual en el flujo de negocio y arqueo separado por medio de pago.
8. No declarar Runtime PASS, conciliación, conformidad fiscal o GO comercial por CI offline.

**Decisión vigente: NO-GO comercial.**
