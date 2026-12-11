# Plan de pruebas Runtime — Marian Madrid

**Estado:** gates read-only versionados; ejecución Wix Preview autenticada pendiente de run y read-back.  
**Política:** [QA-TESTING-POLICY](../../docs/QA-TESTING-POLICY.md).  
**Estado vivo:** [STATE-NOW](../../docs/STATE-NOW.md).

## 1. Entornos

| Capa | Uso | Límite |
|---|---|---|
| CI offline | Unitarias, contratos, SDK, lint y análisis estático | No acredita Wix Runtime |
| Smoke público LIVE | Navegación HTTPS anónima read-only | No usa login ni storage state |
| Wix Editor Preview TPV | Runner autenticado read-only sobre CMS Sandbox | Requiere storage state privado |
| Local Editor | Pruebas interactivas de código con Wix Git Integration | Requiere Wix CLI y sesión IDE/browser |
| Escrituras QA E2E | Fuera del workflow actual | Solo Preview, autorización expresa y guardas externas verificadas |
| LIVE comercial | Operación publicada | No usar para escrituras E2E |

El propietario confirma que Wix Editor Preview usa automáticamente CMS Sandbox y que LIVE publicado convive en paralelo. URL Preview aprobada: `https://www.marianmadrid.es/tpv?rc=test-site`.

## 2. Wix Git Integration y Local Editor

- [Verificado en código] `wix.config.json` contiene el `siteId` de Marian Madrid y `uiVersion=15941`; el `siteId` coincide con el contexto Wix. Es evidencia de configuración del proyecto, no read-back del SHA cargado en el Editor.
- Wix documenta el flujo Local Editor para sitios Wix Editor/Classic: clonar el repo, Node.js `24.22.1+`, instalar `@wix/cli` globalmente, autenticar con una API key que tenga permiso **Wix CLI - Git Integration** y ejecutar `wix dev`. En cloud IDE se usa `wix dev --tunnel`.
- El botón Preview del Local Editor ejecuta el código local. Los archivos de código se editan desde el IDE; no desde el Local Editor.
- No modificar campos de colecciones durante QA: Wix documenta que esos cambios pueden reflejarse en LIVE inmediatamente, antes de publicar.
- `wix preview` crea una vista compartible, no un Test Site, y usa HTTP Functions LIVE. No sustituye a Editor Preview/Sandbox.
- `wix publish` publica en producción. No usarlo para pruebas.

[No comprobado] No hay read-back del SHA Velo cargado en Wix ni ejecución de `wix dev` en esta sesión. El contexto Wix devuelve Draft, Editor clásico y Velo habilitado. El contenedor actual usa Node 22.16.0 y no dispone de Wix CLI/API key. La integración GitHub disponible no permite leer o modificar los secretos `WIX_CLI_API_KEY` ni `WIX_TPV_STORAGE_STATE_JSON`.

## 3. Workflows read-only

### Preview Sandbox TPV

Archivo: `.github/workflows/wix-preview-sandbox-tpv.yml`.

- Push a `main` cuando cambian TPV/páginas; también admite `workflow_dispatch`.
- Fija `WIX_TPV_TARGET=preview` y `WIX_TPV_E2E_MODE=read-only`.
- Usa la URL Preview aprobada por defecto; el dispatch permite override explícito.
- Requiere `WIX_TPV_STORAGE_STATE_JSON`; valida cookies/origins, materializa el JSON temporal con permisos restrictivos y lo elimina en `always()`.
- Si falta el secreto, falla antes de abrir el navegador.
- No abre caja, registra ventas, cobra, reembolsa ni genera Ticket X/Z.

### Smoke público LIVE

Archivo: `.github/workflows/wix-published-site-runtime.yml`.

- Push a `main` ante cambios de reservas/TPV; también admite dispatch manual.
- Navegación HTTPS anónima, sin cookies ni storage state y sin acciones de escritura.
- Informa por separado el estado del widget de reservas: `READY`, `NOT_DETECTED` o `FAIL`. `NOT_DETECTED` no demuestra que el widget esté roto ni que funcione; un widget detectado con errores sí hace fallar el smoke.
- No acredita que el SHA de GitHub esté sincronizado con Velo ni sustituye al runner autenticado Preview.

No interpretar un fallo por secreto ausente como fallo funcional de Wix. Tampoco interpretar un workflow en verde como prueba de escrituras o conciliación: revisar siempre el informe y sus operaciones.

## 4. Runbooks y auditorías

- [Preview Sandbox TPV autenticado](../../docs/PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).
- [Smoke público read-only](../../docs/PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [Preflight Wix Runtime QA](../../docs/audits/2026-12-11-wix-runtime-qa-preflight.md).
- [Read-back fixtures QA Bookings](../../docs/audits/2026-12-11-wix-runtime-qa-fixture-readback.md).
- [Auditoría TPV Caja y Cierre Z](../../docs/audits/2026-12-11-tpv-caja-runtime-readonly.md).
- [Revisión de seguridad del workflow propuesto](../../docs/audits/2026-12-11-wix-runtime-workflow-proposal-review.md).
- [Criterios de aceptación](../../docs/RELEASE-READINESS.md).

## 5. Evidencia obligatoria

Registrar SHA completo, workflow/run, entorno, caso, identidad técnica (sin PII), request/response, `traceId`, `testRunId`, informe y read-back. Distinguir:

- [Ejecutado en CI/offline]
- [Ejecutado en web pública]
- [Ejecutado en Wix Runtime]
- [No comprobado]

No ejecutar dos baterías de escritura simultáneamente. No adoptar ni cerrar una sesión preexistente. No hacer cargos bancarios reales ni remisiones AEAT no autorizadas. Cierre Z permanece manual en el flujo de negocio.

## 6. Criterio

La existencia de workflows no es evidencia Runtime. Un resultado read-only acredita únicamente los casos, identidad, bridge, capabilities y lecturas que figuren en su informe. No acredita apertura/cierre de caja, ventas, cobros, reembolsos, exportación, conciliación ni conformidad fiscal. Consultar [STATE-NOW](../../docs/STATE-NOW.md) para el SHA y los resultados actuales.
