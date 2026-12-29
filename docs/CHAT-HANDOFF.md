# CHAT-HANDOFF — continuidad Marian Madrid

**Corte:** 2026-12-29. STATE-NOW es la única fuente del estado operativo global.

## Objetivo activo
Resolver bloqueos P0/P1 y preparar aceptación Runtime sin activar efectos externos no autorizados. RELEASE sigue NO-GO.

## Último SHA
- Repo: `nachoortegazgz/marianmadridz`, rama `main`.
- HEAD: `b86aa43c5a5e6f79770e44df2a4942943b8e6b79`.
- Post-merge main: Backend offline SUCCESS (`52483828257`), Wix platform guards SUCCESS (`52483828438`), Documentation quality SUCCESS (`52483828265`).
- PR #2213 integrada: head `fdeaf60dec20812cba748e39707106bb5bce5a8b`; Backend SUCCESS (`52483581750`), Wix guards SUCCESS (`52483581746`), Documentation SUCCESS (`52483581755`).
- Branch protection: `main.protected=false`; issue #210 abierta.
- PR #2176: OPEN no-Draft, head `60e05042e12c06a80344d42d669a009b608e2d54`, base antigua `ae13d30033ad1a02d01d34c7ac7cef2b3ae27763`, `mergeable=false`, `mergeable_state=dirty`. No integrar job/cron ni writer TPV sin autorización específica.
- PR #2214 consolidación documental y #2213 cleanup frontend integradas; #2207, #2210 y #2212 cerradas sin merge por supersedidas.

## Trabajo realizado
- TPV: Bizum, fuente canónica de cierres Z, reader físico de `MovimientosCaja`, paginación de trazas y CSV administrativo/libro de facturas.
- #2182: SharePoint writer default-off y fail-closed; #2195 añade contratos de origen de cierres Z y exclusión del histórico.
- #2204: generación de marcadores QA aislada en scripts; runtime acepta solo marcadores explícitos.
- #2205: retirados objetos `__test__` de `eventLog.js` y `fiscalAggregator.web.js`.
- #2206: eliminado `LOCAL_FIXTURE/PRUEBA_ONLY` del builder AEAT runtime; solo `TEST_EXTERNAL`, XML golden estático de CI.
- #2211: AGENTE actualizado a ejecución development-first; mutaciones solo en entornos realmente aislados; Test Site sigue compartiendo CMS LIVE.
- #2213: retirado bypass standalone local, helper query-param huérfano y logs de depuración frontend; handshake nonce/bridge obligatorio.
- Cinco embeds Avenir Light/mayúsculas presentes en main; #html1 mantiene estilo con ajustes de simetría/proporción.
- Auditoría: [consolidación vigente](audits/2026-12-29-current-repo-consolidation.md).

## Evidencias
- Main HEAD y workflows post-merge descritos arriba.
- PR #2213 checks SUCCESS sobre SHA exacto; diff limitado a tres widgets, una página Velo, tests contractuales y auditoría.
- 30 issues abiertas reconsultadas; inventario en la auditoría vigente.
- PR #2176: checks SUCCESS sobre head antiguo; no es mergeable con main.
- No se ejecutó Wix Runtime/E2E, CMS, pagos, SharePoint/Graph, jobs ni publicación en esta intervención.

## Tareas pendientes
- Resolver incidencias P0 de integridad TPV/automatizaciones mediante cambios offline focalizados y PRs, sin activar jobs.
- Preparar batería Runtime autenticada cuando los efectos externos estén contenidos y el tenant/gates autorizados.
- Revalidar read-only la configuración Bookings de depósitos antes de afirmar que el 30% está aplicado.
- Sincronizar los cinco embeds al Wix Editor clásico y verificar visualmente en Runtime.
- Mantener #2176 sin merge hasta autorización específica, actualización con main y CI sobre SHA final.

## Bloqueos
- RELEASE NO-GO: Runtime/E2E, roles efectivos, caja tras recuento físico, F1/F2/Cart V2, conciliación TPV y hardware no aceptados.
- Branch protection no configurada.
- No se ha demostrado sincronización Git→Wix Editor ni lectura autenticada completa del tenant.
- Configuración efectiva de depósitos Bookings no revalidada; existe contradicción documental histórica, registrada en STATE-NOW.

## Restricciones
- #2211 no convierte Test Site en sandbox: `?rc=test-site` comparte CMS LIVE; las mutaciones sobre datos compartidos siguen sujetas a gates/autorización.
- No activar pagos/capturas reales, notificaciones, automatizaciones, jobs, Graph writers, cambios ACL/secrets, remisiones AEAT ni publicación.
- AEAT/Veri*Factu fuera del MVP; mantener TEST_EXTERNAL y producción fiscal bloqueada.
- No purgar hooks, validadores, helpers con consumidores ni evidencia histórica por similitud de nombre.
- Caja 300 EUR es referencia; no inicializar sin recuento físico.

## Siguiente acción
1. Continuar desde main actual y los issues abiertos; no repetir auditorías de código ya demostradas.
2. Mantener #2176 sin merge hasta autorización específica para job/cron y writer TPV.
3. Preparar aceptación Runtime cuando los gates y efectos externos estén controlados.
