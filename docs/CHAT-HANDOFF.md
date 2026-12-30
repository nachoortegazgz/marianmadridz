# CHAT-HANDOFF — continuidad Marian Madrid

**Corte:** 2026-12-30. [STATE-NOW](STATE-NOW.md) es la única fuente del estado operativo; este archivo conserva el punto de reentrada.

## Objetivo activo
Alinear código, estado observado y documentación para continuidad IA. Mantener RELEASE NO-GO hasta aceptar Wix Runtime/E2E, read-back y conciliación.

## Último SHA
- main: `4f64c41c094efee2933c540b662a187f2fe69b15` (2026-12-30).
- PR #2257 integrada. PRs #2258–#2260 integran la limpieza por lotes.
- CI post-merge de este SHA: Backend SUCCESS `52846018944`; Wix platform guards SUCCESS `52846018873`; Documentation quality SUCCESS `52846018885`.
- Protección de rama no revalidada: API devolvió 403; issue #210 sin revalidar.

## Trabajo realizado
- Revalidación GitHub: HEAD `4f64c41c`, cero PR abiertas y tres workflows post-merge verdes. Protección de rama no revalidada por 403.
- Revalidación Wix Automations V2 paginada: 166 totales, 14 ACTIVE; las dos tareas Agent Maker continúan ACTIVE con startDate 28/12/2026. La API no expone prompts ni run history.
- PR #2243 autorizó el conector delegado únicamente para anotaciones sintéticas SharePoint; no habilitó el writer app-only.
- SharePoint app-only permanece fail-closed; AEAT continúa aislada.
- PR #2253 consolidó AI-CONTEXT, REALITY, FAILURES, STATE-NOW, handoff, README, índice y auditoría Wix; PR #2257 quedó integrada antes del cierre de limpieza #2258–#2260.
- Revalidación GitHub–Wix/Members/CMS: 45 colecciones; 13 PRIVILEGED + 3 CMS_EDITOR por Data Permissions; Members FullData/PublicData read=ANYONE; 4 Custom Embeds inspeccionados; sin cambios de configuración.
- Issues nuevas: #2254 privacidad Members; #2255 conexión Velo GitHub y reconciliación de HTML Components/Custom Embeds.

## Evidencias
- [PR #2258](https://github.com/nachoortegazgz/marianmadridz/pull/2258) — frontend público y límites de complementos.
- [PR #2259](https://github.com/nachoortegazgz/marianmadridz/pull/2259) — salud de crons y colecciones críticas.
- [PR #2260](https://github.com/nachoortegazgz/marianmadridz/pull/2260) — React peer cleanup y guarda estática; regla oficial Wix ESLint bloqueada por plugin.
- CI post-merge #2258: Backend `52843264581`, Wix `52843264672`, Docs `52843264631` SUCCESS.
- CI post-merge #2259: Backend `52844609891`, Wix `52844609894`, Docs `52844609767` SUCCESS.
- CI post-merge #2260: Backend `52846018944`, Wix `52846018873`, Docs `52846018885` SUCCESS.
- [PR #2253](https://github.com/nachoortegazgz/marianmadridz/pull/2253) — integrada en `d013dd00f2bd657f4c872d46e6f537c07510130d`.
- [PR #2257](https://github.com/nachoortegazgz/marianmadridz/pull/2257) — revalidación documental integrada; CI posterior y estado actual registrados en STATE-NOW.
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
1. En Wix Editor, confirmar repo/rama/commit del panel GitHub Integration; no conectar/desconectar ni crear repositorios. Comparar cinco HTML Components y revisar los cuatro Custom Embeds.
2. En Site Members → Manage Member Info, ocultar/retirar del perfil los campos sensibles aprobados por el propietario; no borrar campos maestros de Contacts ni registros. Verificar privacidad por campo y acceso anónimo en Runtime.
3. Inspeccionar en Dashboard las dos tareas Agent Maker y sus run logs, sin pulsar Test/Run/Rerun ni guardar cambios; clasificar las 14 automatizaciones.
4. Resolver #210: activar ruleset de main y verificar required checks mediante API.
5. Mantener RELEASE NO-GO y gates SharePoint/AEAT cerrados hasta aceptación específica.
