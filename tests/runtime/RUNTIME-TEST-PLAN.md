# Plan de pruebas Runtime — Marian Madrid

**Estado:** este documento sustituye el plan histórico de Wix Preview.  
**Entrada IA:** [AI-CONTEXT](../../docs/AI-CONTEXT.md).  
**Política:** [QA-TESTING-POLICY](../../docs/QA-TESTING-POLICY.md).  
**Estado vivo:** [STATE-NOW](../../docs/STATE-NOW.md).

## 1. Entornos vigentes

| Capa | Uso | Límite |
|---|---|---|
| CI offline | Unitarias, contratos, suites, SDK, lint y análisis estático | No acredita Wix Runtime |
| Smoke público publicado | Navegación HTTPS anónima read-only | No usa login, cookies ni storage state; no valida TPV autenticado |
| TPV publicado autenticado | Runner scripts/wix-published-site-tpv-e2e.mjs; modo read-only por defecto | Requiere storage state QA privado; no ejecutado en este corte |
| Escrituras QA E2E | Modos session-open y e2e del runner | Solo con autorización explícita y guardas externas verificadas |
| Producción comercial | No habilitada | NO-GO hasta aceptación técnica, fiscal, operativa y hardware |

Wix CLI Preview, su workflow y el controlador PTY están retirados para esta fase. No ejecutar ni reintroducir como gate/fallback.

## 2. Runbooks operativos

- [Smoke público read-only](../../docs/PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [TPV publicado autenticado](../../docs/PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md).
- [Criterios de aceptación](../../docs/RELEASE-READINESS.md).
- [Plan de cierre](../../docs/SEVEN-MILESTONE-CLOSEOUT-PLAN.md).

## 3. Harness y configuración vigentes

- El runtime de negocio se valida en el sitio publicado mediante `scripts/wix-runtime-site-smoke.mjs` (anónimo/read-only) y `scripts/wix-published-site-tpv-e2e.mjs` (autenticado).
- No existe suite Playwright para Wix Editor ni Wix CLI Preview. Se retiraron su configuración, setup de sesión y prueba de navegación al editor; no instalar `@playwright/test` para ejecutar los gates del repositorio.
- `tests/runtime/webhook-claim-concurrency.harness.js` es un harness invocable de forma explícita desde el sitio publicado; su lógica auxiliar se prueba offline desde `webhookClaimConcurrencyProbe.test.mjs`. No es un test Playwright ni forma parte del runner automático Runtime.
- `tests/runtime/runtime-all.spec.js` y `tests/runtime/caja-concurrency.spec.js` eran harnesses manuales ligados a Preview y sin consumidores activos; se retiran. Los históricos archivados se conservan como evidencia, no como instrucciones.

## 4. Separación de pruebas públicas y Wix Runtime

- El smoke Playwright navega el dominio publicado sin autenticación, cookies persistentes ni acciones de escritura. Acredita navegación y carga pública, no que el SHA de GitHub esté sincronizado con Velo.
- La detección del widget de reservas es una métrica independiente: `READY` significa que el selector conocido se detectó y pasó sus comprobaciones; `NOT_DETECTED` significa que el selector no se encontró y **no** demuestra que el widget esté roto ni que funcione. Un widget detectado con errores sí hace fallar el smoke.
- Los errores de consola se conservan como diagnóstico; los errores JavaScript de página, navegación, HTTP y recursos propios del dominio siguen siendo criterios de fallo.
- Las consultas Wix API read-only se ejecutan separadamente mediante la integración Wix y con endpoints/esquemas oficiales verificados. Alcance: configuración de servicios Bookings, disponibilidad, estado de fixtures QA y proyecciones CMS. No crean, actualizan ni borran entidades; no ejecutan saga, checkout, pagos, cierres ni webhooks.
- Las pruebas de TPV autenticado no se mezclan con el smoke público. El runner autenticado requiere sesión QA privada y su modo read-only; no exportar ni adjuntar storage state a los artefactos.

Read-back Wix API más reciente: [fixtures QA y configuración dual, 2026-12-11](../../docs/audits/2026-12-11-wix-runtime-qa-fixture-readback.md). Confirma 3 reservas demo y 3 proyecciones CMS, mismo recurso F1/F2 y discrepancia de configuración `F2.payment.options.inPerson` frente a CMS `inPersonPayment`. No acredita ejecución de la saga Velo.

Read-back TPV Caja/Cierre Z: [auditoría read-only, 2026-12-11](../../docs/audits/2026-12-11-tpv-caja-runtime-readonly.md). La caja actual sigue siendo una proyección `OPEN/ONLINE` sin `conceptOperations.tpvRuntime`; no existe sesión canónica para Ticket X/Cierre Z. Migración y apertura QA quedan pendientes de autorización; no se mutó CajaActual.

Revisión del YAML manual propuesto: [auditoría de seguridad y utilidad, 2026-12-11](../../docs/audits/2026-12-11-wix-runtime-workflow-proposal-review.md). No incorporarlo: interpolación shell insegura del input, nombres de secretos no verificados, reintroducción de Preview/PTY y paso de bloqueo de escrituras meramente informativo.

### Workflow manual autenticado read-only

`.github/workflows/wix-published-site-tpv-readonly.yml` ejecuta el runner TPV publicado con autenticación QA, pero solo en modo `read-only`. Es `workflow_dispatch` con confirmación `SOLO_LECTURA`; necesita el secreto privado `WIX_TPV_STORAGE_STATE_JSON`. Valida primero la suite offline y nunca sube el storage state como artefacto. El SHA del runner no acredita el SHA desplegado en Wix.

No se añade aún ejecución de escritura a Actions: la migración de CajaActual es un WebMethod `Permissions.Admin` sin superficie UI confirmada y el código GitHub no está acreditado como desplegado. No saltarse el DAL con REST CMS ni activar `session-open/e2e` hasta sincronizar el código y completar la migración canónica.

## 5. Evidencia requerida

Registrar SHA completo, workflow/run, entorno, caso, identidad técnica cuando aplique, request/response, traceId, testRunId, informe y read-back. Distinguir:

- [Ejecutado en CI/offline]
- [Ejecutado en web pública]
- [Ejecutado en Wix Runtime]
- [No comprobado]

No ejecutar dos baterías de escritura simultáneamente. No adoptar ni cerrar una sesión preexistente. No hacer cargos bancarios reales ni remisiones AEAT no autorizadas. Cierre Z permanece manual en el flujo de negocio; el runner de pruebas debe identificar claramente cualquier cierre de una sesión que él mismo haya abierto.

## 6. Estado

El smoke público y el runner TPV autenticado están versionados. Ninguno se considera ejecutado por el mero hecho de existir. La ausencia de detección del widget se informa como `NOT_DETECTED`, no como prueba de fallo funcional. Consultar [STATE-NOW](../../docs/STATE-NOW.md) para el estado y la evidencia del SHA actual.
