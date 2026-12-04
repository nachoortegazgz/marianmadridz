# Política de autorización de escrituras Runtime TPV — 2026-12-03

## Motivo

El gate anterior exigía confirmar el aislamiento CMS Preview/SANDBOX antes de permitir escrituras E2E. Esa condición no representa la clasificación funcional del proyecto: el propietario ha confirmado que el sitio actual es el QA único, que el inventario y las cantidades de caja son ficticios y que se autorizan pruebas persistentes mediante los writers canónicos en el CMS LIVE del sitio QA.

CMS LIVE/SANDBOX describe el almacén técnico de Wix; no decide si el sitio tiene actividad comercial real. El runner no debe afirmar ni inferir el data plane de una invocación Preview.

## Confirmaciones obligatorias para `mode=e2e`

1. `confirm_writes=YES`: autorización explícita de esta ejecución para crear y modificar datos operativos sintéticos.
2. `qa_site_confirmed=YES`: confirmar que el destino es el sitio QA designado y que todos los datos/identidades usados son ficticios.
3. `external_effects_guarded=YES`: confirmar que el caso no puede generar cargos bancarios, emails/SMS a terceros, notificaciones no controladas, remisiones AEAT, firma fiscal productiva ni operaciones de hardware. Las notificaciones al único cliente QA autorizado son admisibles solo tras verificar el destinatario efectivo. Las automatizaciones Wix relevantes deben estar revisadas o quedar fuera del flujo.

Los tres valores son gates manuales; el workflow no puede demostrar por sí mismo la veracidad de estas confirmaciones. Si se detecta un efecto externo concreto no neutralizado, se aplica la Norma de oro: pausa única, comunicación del efecto y alternativa; tras confirmación del propietario, continuar mediante simulación/adaptador/aislamiento. No repetir el bloqueo ni abandonar el objetivo; nunca producir el efecto externo prohibido.

## Evidencia del runner

- `qaEnvironmentClassification=OWNER_DESIGNATED_QA_SITE`: clasificación funcional comunicada por el propietario.
- `dataEnvironment`: contexto de la página/ejecución Wix; no se usa como prueba del almacén CMS.
- `cmsDataPlane=UNVERIFIED_BY_RUNNER`: el runner no afirma que la llamada use LIVE o SANDBOX.
- Cada ejecución debe conservar SHA, `testRunId`, `traceId`, identidad/rol, estado inicial, IDs de registros, read-back y estado final.

## Flujos autorizados

Agenda/reservas, colecciones CMS, inventario ficticio, ventas y pagos manuales/offline simulados, devoluciones de prueba, movimientos, conteos y cierres X/Z, siempre por WebMethods/writers canónicos. No usar escrituras directas por CMS REST para saltarse autorización, locks, idempotencia o auditoría.

## No equivalencias

- `PASS` del contrato estático de GitHub Actions no es Runtime E2E.
- `qa_site_confirmed=YES` no demuestra el data plane CMS.
- `external_effects_guarded=YES` es una confirmación manual y no una lectura automática de configuración de automatizaciones.
- Add Payments offline registra un pago previamente confirmado; no autoriza ni captura fondos.

## Workflow

`.github/workflows/wix-tpv-preview.yml` ofrece `bridge-smoke`, `read-only` y `e2e`. `bridge-smoke` es el default; `read-only` no ejecuta writers; `e2e` exige los tres gates y `STORAGE_STATE_B64` autenticado.

## Supersedencia — política QA del propietario (2026-12-03)

La política operativa completa es [QA-TESTING-POLICY](../QA-TESTING-POLICY.md), revisión 2 (2026-12-04), que sustituye la clasificación temporal por marcador único y establece la Norma de oro. La clasificación funcional QA corresponde a `www.marianmadrid.es` Published. No exigir Sandbox como condición general. Para flujos con cliente identificado se usa exclusivamente la identidad QA almacenada en secretos. Las notificaciones pueden dirigirse únicamente a ese contacto después de auditar el trigger y destinatario efectivo; las ocho automatizaciones `PREINSTALLED` de #520 requieren revisión individual. Este documento no autoriza contactos de terceros ni efectos bancarios/fiscales reales.
