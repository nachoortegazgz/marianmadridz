# CHAT-HANDOFF — continuidad Marian Madrid

**Corte verificado:** 2026-12-30. [STATE-NOW](STATE-NOW.md) es la única fuente del estado operativo global; este archivo conserva el punto de reentrada.

## Baseline
- Repositorio: `nachoortegazgz/marianmadridz`, rama `main`.
- HEAD verificado tras squash merge de PR #2248: `f88b62729da4c7252957d47fa1e13ee92d9f33a3`.
- PR #2248 (documentación F2) integrada. Checks del SHA de PR: Documentation quality SUCCESS (run 52663336463) y Backend offline quality gates SUCCESS (run 52663336550).
- PR #2247 ya integrada en `c563d6ea5650d0354b9f3c4b3d35e9f7050b765b`; rechazo de F2 oculto directo en bookingSaga y regresión offline QA-DUAL-BOOKING-09.
- Sincronización GitHub → Wix Editor y publicación no demostradas.

## Wix / integraciones
- Sitio Marian Madrid Peluquería y Estética, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`: Draft, Wix Editor clásico, Velo activo, EUR, Europe/Madrid.
- Apps instaladas: Bookings, Members Area, Payments, Invoices V1, Stores V3, Forms & Payments, Gift Cards, Blog y SEO.
- Automations V2 read-only 2026-12-30: 14 ACTIVE (10 PREINSTALLED, 4 APPLICATION). Dos APPLICATION activas son formularios; dos son scheduled_trigger con acción `agent_maker-delegate_to_llm`. Definición de tareas y run history no inspeccionados; ninguna automatización modificada ni ejecutada. Issue #520 sigue abierta.
- SharePoint writer fail-closed: `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; AEAT producción deshabilitada. No activar Graph, cron, Power Automate ni canarios.
- RELEASE NO-GO. No publicar, probar checkout real, emitir pagos, notificar terceros ni escribir CMS compartido.

## Pendientes críticos (no cerrar sin evidencia)
- P0: #520 automatizaciones activas y run history; #1212 entorno no productivo compatible con Bookings checkout; #1210 ciclo de vida nativo F2 tras pago F1; #1204 expiración Cart V2/pago tardío; #525 concurrencia/read-back CajaActual; #441 canal POS y recuperación fiscal; #416 compensaciones/caja; #290 claims atómicos de webhooks.
- P1: #210 branch protection; #2236 vista My Bookings F1-only; #188 E2E autenticado Members Area; #211 campaña Bookings/Payments E2E; #159, #162 y #164 pruebas Runtime de seguridad/recuperación.
- El inventario vivo de PRs/issues debe consultarse en GitHub; no reutilizar recuentos de snapshots.

## Próxima acción
1. Resolver el acceso administrativo necesario para inspeccionar las dos tareas LLM y el historial de ejecuciones de Automations V2, sin disparar ni editar automatizaciones.
2. Continuar el trabajo independiente de Runtime y documentación; mantener RELEASE NO-GO hasta satisfacer los gates de cada dominio.
3. Actualizar STATE-NOW y este handoff tras cada integración o evidencia nueva.

**No convertir CI PASS en Runtime PASS, ni una conexión de integración en aceptación E2E.**
