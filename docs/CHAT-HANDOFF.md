# CHAT-HANDOFF — continuidad Marian Madrid

**Corte verificado:** 2026-12-30. [STATE-NOW](STATE-NOW.md) es la única fuente del estado operativo global; este archivo conserva solo el punto de reentrada.

## Objetivo activo
Consolidar el repositorio y cerrar únicamente los hitos que tengan evidencia suficiente. Mantener RELEASE NO-GO hasta completar aceptación Wix Runtime/E2E, read-back, conciliación y controles de efectos externos.

## Último SHA
- Rama `main`: `f88b62729da4c7252957d47fa1e13ee92d9f33a3` tras squash merge de PR #2248.
- PR #2248 documental integrada. Checks del SHA de PR: Documentation quality SUCCESS (run 52663336463) y Backend offline quality gates SUCCESS (run 52663336550).
- PR #2247 integrada previamente en `c563d6ea5650d0354b9f3c4b3d35e9f7050b765b`; rechazo de F2 oculto directo en bookingSaga y regresión offline QA-DUAL-BOOKING-09.

## Trabajo realizado
- Revalidación GitHub: main HEAD y PR #2248; inventario abierto previo a la PR de cierre devolvió cero PR abiertas.
- Actualización documental propuesta en PR #2249: STATE-NOW, PROJECT-DIRECTIVES y CHAT-HANDOFF.
- Reconciliación de PROJECT-DIRECTIVES con el gate real SharePoint: `SHAREPOINT_SYNC_CONFIG.ENABLED=false`, cron/runner fail-closed.
- Auditoría Wix Automations V2 read-only: 14 ACTIVE; ninguna automatización modificada ni ejecutada.
- No se hicieron cambios de código funcional, CMS, pagos, automatizaciones, secretos, ACL, publicación ni despliegue.

## Evidencias
- PR #2248: https://github.com/nachoortegazgz/marianmadridz/pull/2248 — merge SHA `f88b62729da4c7252957d47fa1e13ee92d9f33a3`; ambos checks SUCCESS.
- PR #2249: https://github.com/nachoortegazgz/marianmadridz/pull/2249 — docs-only; Backend offline quality gates run 52663692166 y Documentation quality run 52663692065. Documentation quality falló inicialmente por faltar las ocho secciones normativas del handoff; se corrige en esta revisión.
- Wix GetSiteContext 2026-12-30: Draft, Wix Editor clásico, Velo activo, EUR, Europe/Madrid.
- Wix Automations V2 query: 14 ACTIVE (10 PREINSTALLED, 4 APPLICATION). Dos APPLICATION de formularios; dos scheduled_trigger con acción `agent_maker-delegate_to_llm`. Definición de tareas y run history no inspeccionados.
- Código SharePoint: `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; AEAT producción bloqueada.

## Tareas pendientes
- P0: #520 automatizaciones activas y run history; #1212 entorno no productivo compatible con Bookings checkout; #1210 ciclo de vida nativo F2 tras pago F1; #1204 expiración Cart V2/pago tardío; #525 concurrencia/read-back CajaActual; #441 canal POS y recuperación fiscal; #416 compensaciones/caja; #290 claims atómicos de webhooks.
- P1: #210 branch protection; #522 conciliación flags de pago Bookings/CMS; #173 Graph QA ACL/upload/read-back; #1616 roles TPV Runtime; #291 política CMS; #261 inserciones de ledgers; #523 reconciliación CitasF2; #2236 My Bookings F1-only; #188 Members Area E2E; #211 campaña Bookings/Payments; #159, #162 y #164 Runtime de seguridad/recuperación.
- Sincronización de cinco embeds con Wix Editor y validación visual Runtime pendientes.

## Bloqueos
- Sitio Wix Draft; sincronización GitHub → Wix Editor y publicación no demostradas.
- Las cuatro automatizaciones APPLICATION activas incluyen dos tareas LLM programadas. Faltan definición de tareas e historial de ejecuciones; la API consultada no ofreció evidencia de run logs en esta sesión. No dispararlas ni editarlas.
- Wix Test Site comparte CMS LIVE; no es sandbox de datos. No hay entorno de checkout Bookings de prueba validado.
- SharePoint writer permanece fail-closed; E2E Wix → Graph → SharePoint con hash/read-back y ACL no aceptado.
- Branch protection de main sigue pendiente (#210).

## Restricciones
- No publicar ni desplegar Wix.
- No ejecutar pagos/capturas reales, notificaciones a terceros, automatizaciones, jobs, cron, Graph writers, remisiones AEAT ni escrituras CMS/SharePoint compartidas.
- No limpiar ni borrar datos operativos o evidencia append-only.
- No convertir CI PASS en Runtime PASS, ni una conexión de integración en aceptación E2E.

## Siguiente acción
1. Inspeccionar desde Wix Automations UI, con identidad administradora, las dos tareas LLM y el historial de ejecuciones, sin ejecutar ni editar automatizaciones.
2. Continuar el trabajo independiente P0/P1 con pruebas offline y PRs pequeñas.
3. Mantener RELEASE NO-GO hasta satisfacer los gates Runtime/E2E y reconciliación por dominio.

**El inventario vivo de PRs/issues debe consultarse en GitHub; no reutilizar recuentos de snapshots anteriores.**
