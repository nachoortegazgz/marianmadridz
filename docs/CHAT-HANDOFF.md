# CHAT-HANDOFF — reentrada Marian Madrid

**Corte:** 2026-12-30 · **main:** `9ff3fcb9d1caf7a0255fbaffa9349b3ab46beb8f`.  
[STATE-NOW](STATE-NOW.md) es la única fuente de estado operativo; este archivo contiene solo la reentrada.

## Estado de repositorio
- PR #2252 integrada por squash en `9ff3fcb9d1caf7a0255fbaffa9349b3ab46beb8f`.
- PRs abiertas: 0 en la última consulta posterior al merge.
- Checks de PR #2252: Backend offline quality gates SUCCESS (run `52677675746`); Documentation quality SUCCESS (run `52677675633`).
- CI post-merge del SHA actual: Backend run `52678005227` y Documentation run `52678005200`, ambos IN_PROGRESS en la última lectura. Revalidar antes de declarar verde.
- `main.protected=false`; issue #210 abierta.

## Realidad Wix
- GetSiteContext 2026-12-30: sitio Draft, Editor clásico, Velo activo, EUR, Europe/Madrid.
- Automations V2: 14 ACTIVE (10 PREINSTALLED, 4 APPLICATION). Dos tareas programadas delegan a Agent Maker; definiciones e historial no accesibles por la API consultada. Issue #520 P0 abierta. No ejecutar ni modificar automatizaciones.
- Wix Test Site `?rc=test-site` comparte CMS LIVE; no es sandbox de datos.
- Último E2E de reservas PR #2244: FAIL `BOOKING_QA_WRONG_SERVICE`; no se intentó submit, no hubo booking ni escrituras. La ruta autenticada posterior tampoco se aceptó; el código HTTP exacto no quedó registrado.
- RELEASE: NO-GO. Sin sincronización GitHub→Editor ni publicación verificada.

## Integraciones y límites
- SharePoint writer app-only Wix fail-closed: `SHAREPOINT_SYNC_CONFIG.ENABLED=false`. No activar cron, Power Automate HTTP Premium ni canarios.
- PR #2243 autoriza el conector delegado únicamente para anotaciones sintéticas en `MarianMadrid_RegistroFiscal/08_Auditoria_y_Trazabilidad`; el artefacto `PRUEBA-20261229-7MARIAN-DELEGATED-WRITER.json` se leyó de vuelta. No equivale a E2E Wix→Graph app-only.
- AEAT aislada; producción y remisiones bloqueadas.
- No writes de CMS LIVE, TPV, caja, pagos, cierres, automatizaciones, ACL ni secretos.

## Reentrada
1. Leer [AI-CONTEXT](AI-CONTEXT.md), [REALITY](../REALITY.md), [FAILURES](../FAILURES.md), [DELETED](../DELETED.md) y [STATE-NOW](STATE-NOW.md).
2. Revalidar CI post-merge del SHA `9ff3fcb9d1caf7a0255fbaffa9349b3ab46beb8f`.
3. Resolver primero la frontera de seguridad de #520 mediante inspección manual de definiciones/run logs, sin ejecutar tareas.
4. Continuar con P0 independientes: checkout Bookings no productivo (#1212), ciclo de vida F2 (#1210), expiración Cart V2 (#1204), concurrencia CajaActual (#525), webhook claims (#290) y conciliación TPV/fiscal (#441/#416).
5. Mantener el writer SharePoint y AEAT aislados hasta evidencia y autorización específicas.

No reutilizar recuentos, SHA ni estados de sesiones anteriores.
