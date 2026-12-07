# Estado actual — Marian Madrid

**Corte:** 2026-12-07 (main post-merge #1012; PR #1014 en verificación)  
**Repositorio:** `nachoortegazgz/marianmadridz` · rama `main`  
**Referencia viva:** rama `main` (consultar HEAD en GitHub antes de cada intervención).  
**Último SHA de código/workflow con CI SUCCESS en main:** `d62f458288c76d8c22507ea112c025875779ab17`  
**PR #1012:** integrada en `d62f458288c76d8c22507ea112c025875779ab17`; CI push SUCCESS. **PR #1014:** `fix/416-qa-cleanup-final-20261207`, CI pendiente.  
**Release:** **NO-GO comercial**.

**HEAD main verificado tras merge #1012:** `d62f458288c76d8c22507ea112c025875779ab17`. Backend offline quality gates y Gitleaks del push finalizaron SUCCESS.

## 1. CI verificado

<badge color="success">CI offline SUCCESS</badge>

| Control | Run | Resultado |
|---|---:|---|
| Backend offline quality gates | [47823327654](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47823327654) | SUCCESS |
| Gitleaks full-history scan | [47823327590](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47823327590) | SUCCESS |
| CI offline + sintaxis runner/URL guard | [47824220570](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220570) | SUCCESS (PR #1009 head) |
| Gitleaks PR #1009 | [47824220571](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220571) | SUCCESS |
| CI offline tras merge #1010 | [47825861004](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47825861004) | SUCCESS (main `251d711`) |
| CI offline tras merge #1012 | [47828192214](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47828192214) | SUCCESS (main `d62f458`; 121 suites / 1.089 PASS / 0 FAIL) |
| Gitleaks tras merge #1012 | [47828192259](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47828192259) | SUCCESS |
| Gitleaks tras merge #1010 | [47825860877](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47825860877) | SUCCESS |
| CI offline ampliado SharePoint | [47827517805](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47827517805) | SUCCESS (PR #1012 head `bbad89f`) |
| Gitleaks PR #1012 | [47827517830](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47827517830) | SUCCESS |

**Salida literal del run 47823327654:**
- Layer 1: 40 suites · 538 PASS · 0 FAIL.
- Layer 2: 18 suites · 296 PASS · 0 FAIL.
- Suite offline completa: 120 suites · 1.086 PASS · 0 FAIL.
- Verificadores SDK eCommerce cart, transactions y TPV: SUCCESS.
- ESLint: SUCCESS.

El run anterior [47822718174](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47822718174) falló con 1.085 PASS / 1 FAIL por una aserción demasiado amplia que prohibía la mera lectura de `WIX_STORAGE_STATE_PATH`. Se corrigió para comprobar que la variable está vacía y que no se usa `storageState`; el run posterior de main quedó verde.

El run [47824220570](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220570) verificó también la sintaxis de los tres runners (smoke público, TPV autenticado y URL guard), ejecutó 120 suites / 1.086 PASS / 0 FAIL, y omitió npm audit en `pull_request`. Su cambio de workflow ya está aplicado en main. El push posterior al merge #1010 volvió a ejecutar el workflow completo sobre `251d711`: 40 suites / 538 PASS en Layer 1; 18 / 296 en Layer 2; 120 / 1.086 PASS / 0 FAIL en suite completa; SDK, ESLint y Gitleaks SUCCESS.

## 2. Integración de código en main

[Verificado en código]

- **Recuperación fiscal POS:** `src/backend/crons.js` vuelve a consultar el pedido Wix y comprueba su canal nativo. Solo `WEB` permite recuperación automática; POS, canal vacío o no verificable requieren conciliación manual. Test de regresión `CRON-FISCAL-RECOVERY-05`.
- **SharePoint Graph:** `ensureTargetFolder()` crea todos los segmentos de las dos rutas allowlist; `@microsoft.graph.conflictBehavior=fail` está en la query URL de creación de carpetas. Tests contractuales incorporados.
- **Smoke público:** workflow `.github/workflows/wix-published-site-runtime.yml`, sin trigger `pull_request`; solo HTTPS, allowlist, navegación anónima read-only. No se ha ejecutado smoke web en este corte.
- **Runner TPV autenticado:** `scripts/wix-published-site-tpv-e2e.mjs`, modo `read-only` por defecto. Los modos de escritura requieren flags explícitos, secretos privados y verificación real de automatizaciones/efectos externos. No ejecutado en Wix Runtime.
- **Privacidad QA:** nombre/email/teléfono del cliente QA se leen de secretos privados `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL`, `WIX_QA_CUSTOMER_PHONE`; no están hardcoded ni se incorporan a informes.
- **Preview retirado:** eliminados `scripts/wix-preview-pty.py`, `scripts/wix-preview-tpv-e2e.mjs`, `src/backend/tests/wix.preview.workflow.contract.test.mjs` y el workflow `wix-tpv-preview.yml`. El workflow offline ya no valida PTY ni el runner Preview. PRs omiten `npm audit` online.
- **Cierre Z:** tests contractuales cubren el flujo manual y el recuento; no se ha ejecutado Cierre Z en Runtime.

## 3. PRs y ramas

**Corte previo a esta intervención:** PR #1012 integrada mediante squash; no había PR abiertas en la consulta inmediatamente posterior. La intervención actual está en [PR #1014](https://github.com/nachoortegazgz/marianmadridz/pull/1014), draft; no fusionar sin CI del SHA exacto.

Motivos principales:
- Ramas divergidas con conflictos o sin checks en su HEAD.
- Duplicidad entre candidatas con el mismo SHA.
- PR fiscal antigua que reintroducía resolución de operador/rol TPV y Wix Preview, contraria a decisiones vigentes.
- Cambios ya integrados selectivamente y sustituidos por documentación rectora actual.

## 4. Entornos y pruebas

- **CI/offline:** verificado en el SHA indicado.
- **Smoke web pública:** workflow y crawler versionados; ejecución no acreditada.
- **TPV publicado autenticado:** runner versionado, modo read-only por defecto; no ejecutado.
- **Escrituras QA E2E:** no ejecutadas en este corte.
- **Wix Runtime autenticado / persistencia:** no acreditado.
- **Bookings simple/dual y gap:** tests offline existentes; E2E Runtime y read-back no acreditados.
- **TPV / caja / Cierre Z:** tests offline existentes; ciclo completo Runtime, conciliación y hardware no acreditados.
- **SharePoint:** contrato y transporte Graph ejercitados offline con mock determinista: creación de carpeta, upload, read-back SHA-256, conflicto 409 y mismatch fail-closed; 3 tests PASS en run `47828192214`. Permiso Graph write, tenant real, metadatos y read-back real no acreditados.
- **Fiscal / SIF / Veri*Factu:** no aceptado ni habilitado como flujo productivo.
- **Hardware:** impresora, cajón y terminal físico no comprobados.

## 5. Issues que requieren relectura antes de actuar

- [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416): P0 abierto. `reconcileUnverifiedCajaActual()` ya exige singleton exacto, estado legacy estructural, lock y ledgers TPV sin filas no marcadas QA, pero en `main` no persistía auditoría ni exponía reconciliación independiente. Esta rama añade `ensureLegacyCajaReconciliationAudit()` append-only y WebMethod `reconciliarCajaLegacy` autenticada/rate-limited que migra a bootstrap cerrado sin abrir sesión, con read-back; lo conecta a `tpvPageController.js` mediante `SESSION_RECONCILE` y al botón condicionado `Regularizar caja inicial` en `#htmlTPV.txt`, con confirmación explícita y comprobación de respuesta/read-after-write. Tres compensaciones fiscales siguen `PENDING_RECOVERY/attempts=0`; #10033 requiere ledger original y rectificativa fuente; pago #10033 conserva discrepancia canal POS vs payload histórico ONLINE; #10032 es mixto Stores+Bookings y permanece MANUAL; bookings cancelados y CitasF2 aún discrepantes. No reintentar ni crear ledger/movimientos. Wix Runtime no ejecutado.
- [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164): bridge/calendario.
- [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209): SIF/Veri*Factu.
- [#972](https://github.com/nachoortegazgz/marianmadridz/issues/972): pedidos POS históricos; no importarlos automáticamente al ledger TPV.

## 6. Limpieza QA y cobertura de suites

- Retirados del árbol activo los residuos de Wix Preview: `wix-preview-smoke.mjs`, `generate-wix-preview-storage-state.mjs`, `wix-preview-authenticated.mjs`, `generate-storage-state.js`, `wix-publish-pty.py` y `PLAYWRIGHT-EDGE-AUTH.md`.
- `tpv.caja-reconciliation.core.test.mjs` y los contratos de smoke público/runner TPV publicado se registran en Layer 2. Se eliminan de Layer 2 tres suites duplicadas ya ejecutadas en Layer 1 (`controlOperativo.hooks`, `events.booking-canceled.integrity`, `unit.ssot.v5011`).
- Test contractual añadido para asegurar que `reconciliarCajaLegacy` no abre sesión ni escribe movimientos/ventas/cierres; se comprueba también el puente `SESSION_RECONCILE` y la UI confirmatoria. La ejecución CI de esta rama está pendiente. La primera PR #1013 falló por omisión de la nueva WebMethod en el catálogo de clasificación de persistencia; la clasificación ya está corregida en esta rama de reemplazo.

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
