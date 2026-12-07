# Estado actual — Marian Madrid

**Corte:** 2026-12-07  
**Repositorio:** `nachoortegazgz/marianmadridz` · rama `main`  
**HEAD main observado:** `f5d75c65572baeac741a44ccd279e9ee1d077bcc`  
**PR activa:** [#1006](https://github.com/nachoortegazgz/marianmadridz/pull/1006) · head probado `278d232970e234ea574a461de8730c323f897d35`  
**Release:** **NO-GO comercial**.

Este documento es el registro operativo único. No reutilizar snapshots históricos como lectura actual de CMS ni atribuir checks de una rama a otro SHA.

## 1. GitHub y CI

[Ejecutado en GitHub Actions] Backend offline quality gates [run 47823156788](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47823156788), SHA `278d232970e234ea574a461de8730c323f897d35`:
- Layer 1: 40 suites / 538 PASS / 0 FAIL.
- Layer 2: 18 suites / 296 PASS / 0 FAIL.
- Suite completa: 120 suites / 1.086 PASS / 0 FAIL.
- Contratos smoke público: 4 PASS; TPV publicado autenticado: 5 PASS; workflow publicado: 3 PASS.
- Verificadores SDK Cart V2, Order Transactions y TPV: SUCCESS.
- ESLint: SUCCESS.
- Sintaxis de smoke público, runner TPV autenticado y URL guard: SUCCESS.
- `npm audit` y artefacto se omiten en eventos `pull_request`.

[Ejecutado en GitHub Actions] Gitleaks full-history scan [run 47823156978](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47823156978): SUCCESS.

El SHA probado es el HEAD de la PR #1006. No se ha obtenido aquí un run separado para el HEAD actual de `main` (`f5d75c6...`); no atribuirle directamente los resultados de la PR.

## 2. PRs abiertas

| PR | Alcance | Estado |
|---|---|---|
| [#1006](https://github.com/nachoortegazgz/marianmadridz/pull/1006) | Elimina runners Preview residuales, amplía sintaxis offline y alinea contrato smoke | Abierta, `mergeable=true` |

Las PR anteriores #999, #1003, #1004, #1005, #1008 y las ramas de validación temporales están cerradas. No quedan PR adicionales abiertas en la búsqueda actual del repositorio.

### Diff pendiente de #1006

- Elimina `scripts/wix-preview-pty.py`.
- Elimina `scripts/wix-preview-tpv-e2e.mjs`.
- Añade comprobación `node --check` del runner TPV publicado y `published-site-url-guard.mjs` al workflow offline.
- Conserva el contrato del smoke publicado: verifica que `WIX_STORAGE_STATE_PATH` se lee y se exige vacío, sin prohibir la propia comprobación.

La PR no ejecuta Wix Preview, Runtime online, CMS ni operaciones de negocio.

## 3. Estado técnico verificado en main

[Verificado en código] `src/backend/crons.js` reconsulta el pedido Wix y exige `currentOrder.channelInfo.type === WEB` antes de replay automático `EVENT_LOG_ORDER`. Canal POS o no verificable requiere reconciliación manual. El test `CRON-FISCAL-RECOVERY-05` cubre payload histórico WEB con canal nativo POS y comprueba ausencia de movimientos/asientos/proyecciones.

[Verificado en código] `src/backend/exports/sharePointGraph.js` crea cada segmento de las rutas permitidas y envía `@microsoft.graph.conflictBehavior=fail` en la query URL. Contrato offline de SharePoint incluido.

[Verificado en código] El runner `scripts/wix-published-site-tpv-e2e.mjs` solo acepta `WIX_RUNTIME_URL` HTTPS y hosts Marian Madrid allowlisted. No usa Preview, no bloquea service workers ni intercepta globalmente peticiones. El modo predeterminado es `read-only`; las escrituras requieren flags QA/efectos externos explícitos.

[Verificado en código] El workflow `wix-published-site-runtime.yml` no tiene trigger `pull_request`. El smoke público es anónimo y read-only. PRs ejecutan gates offline.

[No comprobado] El runtime TPV autenticado, Bookings V2, persistencia CMS, SharePoint write/read-back, fiscalidad productiva y hardware no se han validado en esta intervención.

## 4. Issue #416 y datos QA

[#416](https://github.com/nachoortegazgz/marianmadridz/issues/416) sigue siendo el bloqueo de integridad. La clasificación sintética de los pedidos QA fue confirmada por el propietario en la auditoría previa. El snapshot CMS/Orders/Bookings de esa auditoría es histórico; releer el CMS antes de cualquier writer.

No ejecutar replay, reconciliación, movimientos, devoluciones, cierre Z ni cambios Booking/CitasF2 a partir de snapshots antiguos. La resolución requiere origen trazable, writer canónico idempotente y read-back.

Otros issues relevantes: #164 bridge/calendario; #209 SIF/Veri*Factu; #972 clasificación de pedidos POS históricos.

## 5. Política operativa vigente

- Sitio QA: `https://www.marianmadrid.es`; clasificación QA solo cambia por orden expresa del propietario.
- Wix CLI Preview no es método de prueba ni fallback. La PR #1006 elimina los dos runners Preview residuales.
- Smoke público: HTTPS read-only, sin login, storage state ni acciones de negocio.
- Runner TPV autenticado: modo `read-only` por defecto; requiere storage state QA privado. Los modos `session-open` y `e2e` no se ejecutan sin autorización explícita y comprobación real de automatizaciones/efectos externos.
- No ejecutar cargos PSP reales ni remisiones AEAT no autorizadas.
- Una sola lógica de dominio. Fixtures/adaptadores sustituyen dependencias/efectos externos, no reglas de negocio.
- Ledgers y cierres finalizados son append-only. Cierre Z manual y arqueo separado por medio de pago.

## 6. Siguiente secuencia

1. Revisar y, si procede, integrar #1006; su CI offline está verde en el SHA indicado.
2. Ejecutar smoke público read-only fuera de PR y guardar informe.
3. Ejecutar runner TPV autenticado en modo `read-only` con storage state QA privado; no habilitar escrituras aún.
4. Resolver #416 mediante lectura CMS actual, disposición auditable y read-back.
5. Completar E2E Bookings/TPV, SharePoint write/read-back, fiscalidad y hardware en gates separados.

## 7. Etiquetas de evidencia

- `[Verificado en código]`: SHA y archivos inspeccionados.
- `[Ejecutado en CI/offline]`: run, SHA, suites y salida.
- `[Ejecutado en web pública]`: navegación HTTPS read-only.
- `[Ejecutado en Wix Runtime]`: ejecución real autenticada, request/response y read-back.
- `[No comprobado]`: sin evidencia suficiente.

**Decisión vigente: NO-GO comercial.**
