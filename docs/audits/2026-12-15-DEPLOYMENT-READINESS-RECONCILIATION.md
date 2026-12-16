# Reconciliación de preparación de despliegue y deuda — 2026-12-15

**Base:** `d17cad4308987ab8d951000cf2c90c4201f964c8`  
**Rama:** `docs/deployment-readiness-reconciliation-20261215`  
**Propósito:** fijar el estado técnico comprobado después de la segunda limpieza y separar tareas ejecutables de validaciones externas diferidas.

## Cambios integrados en main

- PR #1391 está fusionada en `d17cad4308987ab8d951000cf2c90c4201f964c8`.
- El provisionador exige exactamente un grant de la aplicación Wix y que contenga únicamente `write`; rechaza que la app administrativa sea la misma que la app Wix.
- El read-back de creación verifica ID, nombre, padre y Drive canónico.
- Se retiró un contrato de test redundante y se consolidaron las comprobaciones en `src/backend/tests/sharePointGraph.contract.test.mjs`.
- La limpieza Staff/Bookings mantiene las fuentes nativas Wix Bookings Staff Members y Contacts para identidad operativa; no elimina el mapa local de roles porque aún tiene consumidores legacy documentados.

## Tarea M365 aplazada por instrucción

PR #1392 permanece draft. La creación del Environment, secretos de certificado y ejecución Graph VerifyOnly se excluyen de esta pasada. No se cierra ni fusiona automáticamente esa PR: queda aislada para retomarse cuando exista configuración administrativa disponible.

No se ejecutó el workflow, no se importó certificado, no se obtuvo token Graph, no se verificó el grant del sitio canónico y no se hizo ninguna escritura en SharePoint. El informe JSON no existe todavía como evidencia de ejecución.

## Revisión de deuda: decisión conservadora

| Área | Decisión | Motivo |
|---|---|---|
| Staff/Bookings | Mantener mapa funcional local | Hay consumidores legacy; no se ha acreditado un reemplazo nativo completo de roles funcionales |
| MapaStaff/CMS | No borrar colección ni datos | Puede conservar contratos fiscales/terceros e histórico |
| Jobs/cron | Mantener configuración; no activar | Implementación no equivale a autorización de ejecución |
| AEAT/fiscal | Sin cambios | Núcleo fiscal aislado y escritores deshabilitados |
| RAW/Graph | Sin activación | Falta evidencia física y autorización de captura |
| Widgets HTML | Sin cambios | Actualización manual en Wix realizada por el operador |
| Wix Runtime | Sin publicación | Falta evidencia de sincronización, SHA desplegado y pruebas Preview/Live |

## Evidencia CI conocida

- PR #1391: merge a `main` en `d17cad4308987ab8d951000cf2c90c4201f964c8`; los checks de backend offline, Gitleaks y enlaces Markdown reportados terminaron SUCCESS.
- PR #1392, HEAD `8b556c3f5e16e67f7a5f2e8ff0d4e769fdacb1ac`: Backend quality gates, Gitleaks, Markdown local links y parse reportados SUCCESS. Sólo evidencia de CI offline/estático.

## Gates no satisfechos

- GitHub Environment/secretos/certificado administrativo y ejecución Graph VerifyOnly.
- Lectura física de las rutas QA y grant app-only en el sitio SharePoint canónico.
- Despliegue Wix verificable por SHA, pruebas Runtime/Preview y automatización Playwright dual.
- Round-trip sintético, idempotencia/checksum y read-back físico.
- Aceptación fiscal, hardware y autorización formal de release.

## Seguridad

Se mantienen sin cambios todos los flags de bloqueo: `RAW_SOURCE_CAPTURE_MODE="disabled"`, `EXTERNAL_INTEGRATION_READ_ONLY=true`, `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false`.

**Resultado:** documentación reconciliada; ninguna certificación externa añadida. **RELEASE NO-GO** permanece vigente.

## Auditoría posterior de writer fiscal legacy — 2026-12-15

La implementación de escritura fiscal legacy de `cajas.web.js` se retiró en la rama de limpieza; permanecen únicamente wrappers fail-closed para compatibilidad. `citasManager.confirmPayment` aún depende de `registerBookingPayment`, por lo que la migración al writer canónico continúa siendo un gate funcional. Ver `docs/audits/2026-12-15-COMPLETED-TASK-AUDIT-AND-LEGACY-RETIREMENT.md`.
