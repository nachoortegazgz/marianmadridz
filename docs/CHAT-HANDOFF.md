# CHAT-HANDOFF — continuidad Marian Madrid

**Corte:** 2026-12-30. [STATE-NOW](STATE-NOW.md) es la única fuente del estado operativo; este archivo conserva el punto de reentrada.

## Objetivo activo
Alinear código, estado observado y documentación para continuidad IA. Mantener RELEASE NO-GO hasta aceptar Wix Runtime/E2E, read-back y conciliación.

## Último SHA
- main: consultar `GET /repos/nachoortegazgz/marianmadridz/commits/main`; último SHA comprobado antes de esta actualización documental: `a6134a027441f7056e0d610f95a50343d23ef816` (PR #2263 integrada).
- PR #2257–#2263 integradas; 0 PR abiertas en la última consulta.
- CI de main antes del merge documental #2262: Backend SUCCESS `52846818369`, Docs SUCCESS `52846818339`; Wix guards SUCCESS `52846018873` sobre último SHA con código `4f64c41c`. PR #2262 Documentation quality SUCCESS `52850755155`; merge commit `df83789e`.
- GET /rulesets devuelve `[]`; branch protection devuelve 403 a la integración. Estado de protección no verificable; issue #210 abierta.

## Trabajo realizado
- Revalidación GitHub: HEAD `85d818a5`, cero PR abiertas; CI Backend/Docs verde sobre HEAD actual.
- Revalidación Wix Automations V2: 14 ACTIVE antes de contención. Dos tareas programadas Agent Maker pasaron a INACTIVE con read-back; revisiones 4→5 y 3→4, trigger/actions/taskId preservados. Quedan 12 ACTIVE: 10 PREINSTALLED y 2 APPLICATION de formularios/email a colaboradores. La API no expone instrucciones ni run history.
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
- [Issue #520](https://github.com/nachoortegazgz/marianmadridz/issues/520) — dos tareas Agent Maker programadas contenidas; instrucciones/run logs y siete preinstaladas protegidas pendientes.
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
- Quedan 12 automatizaciones ACTIVE; las dos tareas Agent Maker programadas están INACTIVE. Siete PREINSTALLED mantienen bloqueo de estado. No disparar formularios, notificaciones ni triggers de miembros/pagos.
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
3. Inspeccionar manualmente instrucciones/run history de las dos tareas Agent Maker ya desactivadas; clasificar las 12 automatizaciones restantes sin dispararlas.
4. Resolver #210: activar ruleset de main y verificar required checks mediante API.
5. Mantener RELEASE NO-GO y gates SharePoint/AEAT cerrados hasta aceptación específica.


## Revalidación de pendientes — 2026-12-30
- `src/velo.dependencies.json` no está en el árbol Git. Wix documenta que se crea automáticamente al instalar el primer npm package; no editarlo manualmente. El panel GitHub Integration de Wix Editor debe confirmar repo, rama y commit; no desconectar/reconectar.
- `#1918`: clasificación offline/mixta ya falla a `MANUAL_REVIEW_REQUIRED` antes del writer; tests EVENT-PAYMENT-13/14 y CI actual PASS. Runtime/retry incierto pendientes.
- `#290/#291`: claim atómico y borrado condicional presentes; runtime Wix pendiente. #164/#159/#162 tienen correcciones offline documentadas, con aceptación runtime aún pendiente.
- #210: rulesets vacíos; endpoint de branch protection 403 a la integración. Configuración de seguridad de rama no se ha cambiado.
- P0 Runtime sin vía segura acreditada: #1212 Bookings checkout de prueba, #1210 lifecycle F2, #1204 pago tardío Cart V2, #525 concurrencia CajaActual, #416 compensaciones/caja, #520 automatizaciones y #290 claims. Test Site comparte CMS LIVE.
- #2254: campos sensibles presentes en esquema Members ANYONE; no se leyeron valores ni se cambiaron perfiles. Requiere revisión de privacidad en Dashboard.
- Site Context actual devuelve Draft; RELEASE NO-GO. Sellos AEAT, M365, trazas y fichajes permanecen cerrados.