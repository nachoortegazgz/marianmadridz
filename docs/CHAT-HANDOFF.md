# CHAT-HANDOFF — continuidad Marian Madrid

**Corte:** 2026-12-30. [STATE-NOW](STATE-NOW.md) es la única fuente del estado operativo; este archivo conserva el punto de reentrada.

## Objetivo activo
Alinear código, estado observado y documentación para continuidad IA. Mantener RELEASE NO-GO hasta aceptar Wix Runtime/E2E, read-back y conciliación.

## Último SHA
- Base main verificada antes de esta actualización: `d013dd00f2bd657f4c872d46e6f537c07510130d`.
- PR #2253 integrada por squash; su SHA final `c5fbb691260d99fadcd294729f88567ea06e6e1f` pasó Backend offline quality gates (52758289222) y Documentation quality (52758289288).
- CI post-merge de d013dd: Documentation SUCCESS (52758608944); Backend (52758609054) estaba IN_PROGRESS en la última lectura. Leer HEAD y CI actuales en GitHub tras esta actualización documental.
- `main.protected=false`; issue #210 abierta.

## Trabajo realizado
- Revalidación GitHub: main SHA, PRs abiertas, issues y CI.
- Revalidación Wix Automations V2 read-only: 14 ACTIVE (10 PREINSTALLED, 4 APPLICATION); dos tareas Agent Maker programadas identificadas, sin definición completa ni run history accesibles por API.
- PR #2243 autorizó el conector delegado únicamente para anotaciones sintéticas SharePoint; no habilitó el writer app-only.
- SharePoint app-only permanece fail-closed; AEAT continúa aislada.
- PR #2253 consolida AI-CONTEXT, REALITY, FAILURES, STATE-NOW, handoff, README, índice y auditoría Wix. El head inicial `6af829f7` tuvo checks SUCCESS; hay commits documentales posteriores, cuyos checks deben leerse sobre el HEAD actual antes de integrar.
- Revalidación GitHub–Wix/Members/CMS: 45 colecciones; 13 PRIVILEGED + 3 CMS_EDITOR por Data Permissions; Members FullData/PublicData read=ANYONE; 4 Custom Embeds inspeccionados; sin cambios de configuración.
- Issues nuevas: #2254 privacidad Members; #2255 conexión Velo GitHub y reconciliación de HTML Components/Custom Embeds.

## Evidencias
- [PR #2252](https://github.com/nachoortegazgz/marianmadridz/pull/2252) — merge SHA `9ff3fcb9d1caf7a0255fbaffa9349b3ab46beb8f`.
- CI post-merge #2252: Backend SUCCESS `52678005227`; Documentation quality SUCCESS `52678005200`.
- [Issue #520](https://github.com/nachoortegazgz/marianmadridz/issues/520) — inspección manual de automatizaciones y run logs pendiente.
- [Auditoría Automations P0](audits/2026-12-30-wix-automation-p0-revalidation.md).
- [Auditoría GitHub–Wix, Members/CMS y Automations](audits/2026-12-30-github-wix-members-cms-automations.md).
- Issues [#2254](https://github.com/nachoortegazgz/marianmadridz/issues/2254) y [#2255](https://github.com/nachoortegazgz/marianmadridz/issues/2255).
- [Auditoría GitHub–Wix, Members/CMS y Automations](audits/2026-12-30-github-wix-members-cms-automations.md).

## Tareas pendientes
- P0: #520 automatizaciones; #1212 checkout Bookings no productivo; #1210 lifecycle F2; #1204 expiración Cart V2; #525 concurrencia CajaActual; #441/#416 conciliación TPV/compensaciones; #290 claims atómicos.
- P1: #210 branch protection; #173 Graph ACL/upload/read-back; #2236 My Bookings F1-only; #1616 roles TPV Runtime; #522 flags pago; #523 CitasF2.
- #2255: confirmar conexión Velo GitHub en Wix Editor; comparar cinco HTML Components y revisar cuatro Custom Embeds.
- #2254: retirar/ocultar campos sensibles de Members profiles y demostrar lectura anónima denegada.

## Bloqueos
- Wix Draft; sincronización GitHub→Editor y publicación no demostradas. No se ha verificado el repo/commit en el panel GitHub Integration.
- Members FullData/PublicData mantienen read=ANYONE con campos personalizados; no se ha comprobado privacidad por campo ni lectura anónima.
- Las 14 automatizaciones están ACTIVE; dos tareas Agent Maker y sus run logs requieren inspección manual. No ejecutar ni modificar.
- Test Site comparte CMS LIVE; no es sandbox de datos. No hay checkout Bookings no productivo aceptado.
- SharePoint writer app-only sin E2E upload/read-back SHA-256; solo se permite la anotación sintética delegada.
- Branch protection de main pendiente.

## Restricciones
- No publicar/desplegar Wix ni modificar configuración de Dashboard desde este trabajo documental.
- No ejecutar pagos/capturas reales, notificaciones, automatizaciones, jobs, cron, Graph app-only writer, remisiones AEAT ni escrituras CMS LIVE compartidas.
- No borrar datos operativos ni evidencia append-only.
- No tocar `src/backend/aeat*.js` ni `services/aeat_validator/`.
- No convertir CI PASS en Runtime PASS.

## Siguiente acción
1. Confirmar CI post-merge del commit d013dd y revalidar el HEAD actual.
2. En Wix Editor, confirmar repo/rama/commit del panel GitHub Integration; no conectar/desconectar ni crear repositorios.
3. Inspeccionar manualmente campos Members y las dos tareas Agent Maker/run logs sin ejecutar; cerrar #2254, #2255 y #520 solo con evidencia.
4. Mantener RELEASE NO-GO y gates SharePoint/AEAT cerrados hasta aceptación específica.
