# Plan de pruebas Runtime — Marian Madrid

**Estado:** este documento sustituye el plan histórico de Wix Preview.  
**Entrada IA:** [AI-CONTEXT](../../docs/AI-CONTEXT.md).  
**Política:** [QA-TESTING-POLICY](../../docs/QA-TESTING-POLICY.md).  
**Estado vivo:** [STATE-NOW](../../docs/STATE-NOW.md).

## 1. Entornos vigentes

| Capa | Uso | Límite |
|---|---|---|
| CI offline | Unitarias, contratos, suites, SDK, lint y análisis estático | No acredita Wix Runtime |
| Smoke público publicado | Navegación HTTPS anónima read-only | No usa login, cookies ni storage state; no valida TPV Preview Sandbox autenticado |
| TPV Preview Sandbox autenticado | Runner scripts/wix-published-site-tpv-e2e.mjs; modo read-only por defecto | Requiere storage state QA privado; no ejecutado en este corte |
| Escrituras QA E2E | Modos session-open y e2e del runner | Solo con autorización explícita y guardas externas verificadas |
| Producción comercial | No habilitada | NO-GO hasta aceptación técnica, fiscal, operativa y hardware |

Wix CLI Preview, su workflow y el controlador PTY están retirados para esta fase. No ejecutar ni reintroducir como gate/fallback.

## 2. Runbooks operativos

- [Smoke público read-only](../../docs/PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [TPV Preview Sandbox autenticado](../../docs/PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).
- [Criterios de aceptación](../../docs/RELEASE-READINESS.md).
- [Plan de cierre](../../docs/SEVEN-MILESTONE-CLOSEOUT-PLAN.md).

## 3. Harness y configuración vigentes

- El runtime de negocio se valida en el sitio publicado mediante `scripts/wix-runtime-site-smoke.mjs` (anónimo/read-only) y `scripts/wix-published-site-tpv-e2e.mjs` (autenticado).
- No existe suite Playwright para Wix Editor ni Wix CLI Preview. Se retiraron su configuración, setup de sesión y prueba de navegación al editor; no instalar `@playwright/test` para ejecutar los gates del repositorio.
- `tests/runtime/webhook-claim-concurrency.harness.js` es un harness invocable de forma explícita desde el sitio publicado; su lógica auxiliar se prueba offline desde `webhookClaimConcurrencyProbe.test.mjs`. No es un test Playwright ni forma parte del runner automático Runtime.
- `tests/runtime/runtime-all.spec.js` y `tests/runtime/caja-concurrency.spec.js` eran harnesses manuales ligados a Preview y sin consumidores activos; se retiran. Los históricos archivados se conservan como evidencia, no como instrucciones.

## 4. Evidencia requerida

Registrar SHA completo, workflow/run, entorno, caso, identidad técnica cuando aplique, request/response, traceId, testRunId, informe y read-back. Distinguir:

- [Ejecutado en CI/offline]
- [Ejecutado en web pública]
- [Ejecutado en Wix Runtime]
- [No comprobado]

No ejecutar dos baterías de escritura simultáneamente. No adoptar ni cerrar una sesión preexistente. No hacer cargos bancarios reales ni remisiones AEAT no autorizadas. Cierre Z permanece manual en el flujo de negocio; el runner de pruebas debe identificar claramente cualquier cierre de una sesión que él mismo haya abierto.

## 5. Estado

El smoke público y el runner TPV Preview Sandbox autenticado están versionados. Ninguno se considera ejecutado por el mero hecho de existir. Consultar [STATE-NOW](../../docs/STATE-NOW.md) para el estado y la evidencia del SHA actual.
