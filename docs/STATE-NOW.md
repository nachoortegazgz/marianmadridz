# Estado actual — Marian Madrid

**Corte:** 2026-12-07 13:18 Europe/Madrid  
**Repositorio:** `nachoortegazgz/marianmadridz` · rama `main`  
**Referencia viva:** rama `main` (consultar HEAD en GitHub antes de cada intervención).  
**Último SHA de código con CI SUCCESS:** `bdacee124e35aa3040b2a83d052b9198e39ffd87`  
**Release:** **NO-GO comercial**.

La comparación GitHub confirma que los commits posteriores al SHA `bdacee` son exclusivamente documentales. Los checks del SHA `bdacee` verifican el código vigente; antes de una nueva intervención, confirmar que `main` no contiene commits de código posteriores.

## 1. CI verificado

<badge color="success">CI offline SUCCESS</badge>

| Control | Run | Resultado |
|---|---:|---|
| Backend offline quality gates | [47823327654](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47823327654) | SUCCESS |
| Gitleaks full-history scan | [47823327590](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47823327590) | SUCCESS |
| CI offline + sintaxis runner/URL guard | [47824220570](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220570) | SUCCESS (PR #1009 head) |
| Gitleaks PR #1009 | [47824220571](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220571) | SUCCESS |

**Salida literal del run 47823327654:**
- Layer 1: 40 suites · 538 PASS · 0 FAIL.
- Layer 2: 18 suites · 296 PASS · 0 FAIL.
- Suite offline completa: 120 suites · 1.086 PASS · 0 FAIL.
- Verificadores SDK eCommerce cart, transactions y TPV: SUCCESS.
- ESLint: SUCCESS.

El run anterior [47822718174](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47822718174) falló con 1.085 PASS / 1 FAIL por una aserción demasiado amplia que prohibía la mera lectura de `WIX_STORAGE_STATE_PATH`. Se corrigió para comprobar que la variable está vacía y que no se usa `storageState`; el run posterior de main quedó verde.

El run [47824220570](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220570) verificó también la sintaxis de los tres runners (smoke público, TPV autenticado y URL guard), ejecutó 120 suites / 1.086 PASS / 0 FAIL, y omitió npm audit en `pull_request`. Su cambio de workflow ya está aplicado en main. El SHA `bdacee` sigue siendo el último SHA de lógica de negocio con CI ejecutado en main; los commits posteriores son documentación y endurecimiento del workflow.

## 2. Integración de código en main

[Verificado en código]

- **Recuperación fiscal POS:** `src/backend/crons.js` vuelve a consultar el pedido Wix y comprueba su canal nativo. Solo `WEB` permite recuperación automática; POS, canal vacío o no verificable requieren conciliación manual. Test de regresión `CRON-FISCAL-RECOVERY-05`.
- **SharePoint Graph:** `ensureTargetFolder()` crea todos los segmentos de las dos rutas allowlist; `@microsoft.graph.conflictBehavior=fail` está en la query URL de creación de carpetas. Tests contractuales incorporados.
- **Smoke público:** workflow `.github/workflows/wix-published-site-runtime.yml`, sin trigger `pull_request`; solo HTTPS, allowlist, navegación anónima read-only. No se ha ejecutado smoke web en este corte.
- **Runner TPV autenticado:** `scripts/wix-published-site-tpv-e2e.mjs`, modo `read-only` por defecto. Los modos de escritura requieren flags explícitos, secretos privados y verificación real de automatizaciones/efectos externos. No ejecutado en Wix Runtime.
- **Privacidad QA:** nombre/email/teléfono del cliente QA se leen de secretos privados `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL`, `WIX_QA_CUSTOMER_PHONE`; no están hardcoded ni se incorporan a informes.
- **Preview retirado:** eliminados también los residuos `scripts/wix-preview-smoke.mjs`, `scripts/generate-wix-preview-storage-state.mjs`, `scripts/wix-preview-authenticated.mjs`, `scripts/generate-storage-state.js`, `scripts/wix-publish-pty.py` y `docs/PLAYWRIGHT-EDGE-AUTH.md`; se añadieron tests que impiden su reaparición. El workflow offline ya no valida PTY ni runner Preview. PRs omiten `npm audit` online.
- **Cierre Z:** tests contractuales cubren el flujo manual y el recuento; no se ha ejecutado Cierre Z en Runtime.

## 3. PRs y ramas

La intervención #416/limpieza QA está en la rama `fix/416-audited-caja-reconciliation-20261207`; su PR y checks deben consultarse antes de fusionar. El estado anterior de PRs cerradas corresponde al corte previo a esta rama. Las candidatas revisadas se cerraron como supersedidas, duplicadas o no integrables; no se registran como merges. Los cambios funcionales útiles se integraron selectivamente en main mediante commits revisables. Entre las PR cerradas: #979, #982, #983, #996, #999, #1003, #1004, #1005, #1006, #1007, #1008 y #1009.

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
- **Wix Runtime autenticado / persistencia:** no acreditado. La WebMethod `reconciliarCajaLegacy` no se ha invocado; la integración Wix disponible permite leer CMS/Apps, no ejecutar el proxy frontend Velo.
- **Bookings simple/dual y gap:** tests offline existentes; E2E Runtime y read-back no acreditados.
- **TPV / caja / Cierre Z:** tests offline existentes; ciclo completo Runtime, conciliación y hardware no acreditados.
- **SharePoint:** código y tests contractuales; permiso Graph write, transporte, metadatos y read-back real no acreditados.
- **Fiscal / SIF / Veri*Factu:** no aceptado ni habilitado como flujo productivo.
- **Hardware:** impresora, cajón y terminal físico no comprobados.

## 5. Issues que requieren relectura antes de actuar

- [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416): P0 sigue abierto. CMS read-only 2026-12-07: tres compensaciones `FISCAL_LEDGER/PENDING_RECOVERY` con `attempts=0`; dos pedidos QA (#10032 mixto Stores+Bookings y #10033 Bookings reembolsado) y reservas canceladas que aún discrepan con `CitasF2`; singleton `CajaActual` legacy `PRUEBA/OPEN/ONLINE`, sin sesión ni actividad TPV real, más ledger/cierre sintéticos no utilizables como soporte. `reconciliarCajaLegacy` ya existe como WebMethod separado: exige contexto autenticado/rate limit, usa lock, exige ledgers sin filas no marcadas QA, migra a bootstrap cerrado y exige auditoría/read-back; no abre sesión. Esta rama añade contrato específico y registra la suite core omitida. No se invocó en Runtime. No reintentar compensaciones ni crear asientos/movimientos; la clasificación QA del titular no resuelve el soporte fiscal/bancario ni la discrepancia Wix Bookings/CitasF2.
- [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164): bridge/calendario.
- [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209): SIF/Veri*Factu.
- [#972](https://github.com/nachoortegazgz/marianmadridz/issues/972): pedidos POS históricos; no importarlos automáticamente al ledger TPV.

## 6. Limpieza QA y cobertura de suites

- `tpv.caja-reconciliation.core.test.mjs` existía pero no estaba registrado en Layer 1 ni Layer 2; se incorpora a Layer 2.
- `wix.published-site.workflow.contract.test.mjs` y `wix.published-site.tpv-runner.contract.test.mjs` pasan a Layer 2 para que los contratos del método de QA vigente se ejecuten también en gates por capas.
- Layer 2 deja de repetir `controlOperativo.hooks.test.mjs`, `events.booking-canceled.integrity.test.mjs` y `unit.ssot.v5011.test.mjs`, ya cubiertos en Layer 1.
- Estos cambios están en la rama de intervención; CI de la PR aún pendiente. No reportar PASS local ni Runtime.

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
