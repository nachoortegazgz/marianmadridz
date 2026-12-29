# CHAT-HANDOFF — continuidad Marian Madrid

**Corte:** 2026-12-29. STATE-NOW es la única fuente del estado operativo global.

## Objetivo activo
Consolidar el código y las decisiones de negocio ya aprobadas, continuar los bloqueos P0/P1 y preparar aceptación Runtime sin activar efectos externos no autorizados. RELEASE sigue NO-GO.

## Último SHA
- Repo: `nachoortegazgz/marianmadridz`, rama `main`.
- HEAD: `416ee33582729568f4aa01e8e8ed55d612a59b8a`.
- Backend offline quality gates SUCCESS (`52480965646`); Wix platform guards SUCCESS (`52480965609`); Documentation quality SUCCESS (`52480965615`).
- Branch protection: `main.protected=false`; issue #210 abierta.
- Única PR abierta funcional: #2176, head `60e05042e12c06a80344d42d669a009b608e2d54`, base antigua `ae13d30033ad1a02d01d34c7ac7cef2b3ae27763`, `mergeable=false`, `mergeable_state=dirty`. No integrar job/cron ni writer TPV sin autorización específica.

## Trabajo realizado
- PR2/PR3 TPV: Bizum, fuente canónica de cierres Z, reader físico de `MovimientosCaja`, paginación de trazas y CSV administrativo/libro de facturas.
- #2182: SharePoint writer default-off y fail-closed; #2195 añade contratos de origen de cierres Z y exclusión del histórico.
- #2204: generación de marcadores QA aislada en `scripts/qaRecordMarker.js`; runtime solo acepta marcador explícito.
- HEAD actual: retirados objetos agregados `__test__` en `eventLog.js` y `fiscalAggregator.web.js`; imports de tests por namespace y comentario huérfano retirado de `security.js`.
- Cinco embeds `#html1.txt`, `#html2.txt`, `#htmlTPV.txt`, `#htmlAdmin.txt`, `#htmlWidgetCustomService.txt` presentes en main con Avenir Light/mayúsculas. #html1 mantiene estilo con ajustes de simetría/proporción.
- Auditoría: [consolidación vigente](audits/2026-12-29-current-repo-consolidation.md).

## Evidencias
- Main SHA y tres workflows SUCCESS indicados arriba.
- Lectura directa de los módulos fuente y tests afectados confirma ausencia de objetos `__test__`.
- Los cinco embeds en main contienen `mm-avenir-light-presentation`, Avenir Light y mayúsculas.
- 30 issues abiertas reconsultadas; inventario en la auditoría vigente.
- PR #2176: Backend offline SUCCESS (`52467537661`) y Wix platform guards SUCCESS (`52467537654`) sobre su head antiguo; no es mergeable con main.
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
- No activar pagos/capturas reales, notificaciones, automatizaciones, jobs, Graph writers, cambios ACL/secrets, remisiones AEAT ni publicación.
- AEAT/Veri*Factu fuera del MVP; mantener TEST_EXTERNAL y producción fiscal bloqueada.
- Test Site `?rc=test-site` comparte CMS LIVE; no es sandbox de escrituras.
- No purgar hooks, validadores, helpers con consumidores ni evidencia histórica por similitud de nombre.
- Caja 300 EUR es referencia; no inicializar sin recuento físico.

## Siguiente acción
1. Corregir y fusionar esta PR documental solo tras CI SUCCESS en su SHA final y rama actualizada.
2. Mantener #2176 sin merge hasta autorización específica para job/cron y writer TPV.
3. Continuar desde main actual y los issues abiertos; no repetir auditorías de código ya demostradas.
