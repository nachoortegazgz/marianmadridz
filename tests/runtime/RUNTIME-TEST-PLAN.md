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

## 4. Pruebas Wix API read-only

Las consultas de Bookings V2 y CMS pueden comprobar configuración nativa, disponibilidad, duración, gap y recursos sin crear reservas. Registrar endpoint/documentación, Site ID, ventana y resultados agregados. Para reservas duales:
- F1 debe ser visible y reservable online.
- F2 debe permanecer oculta y no reservable online.
- El gap procede de `ServiciosCatalogo.exposureDuration` en F1.
- Validar la coincidencia temporal y el mismo recurso entre F1 y F2; no interpretar slots F2 como reservas ni exigir `bookable=true`.
- Estas consultas no prueban la saga, los writers, el checkout ni las proyecciones CMS.

Prueba read-only más reciente: [Bookings F1/F2, 2026-12-11](../../docs/audits/2026-12-11-bookings-runtime-readonly-dual-probe.md).

## 5. Evidencia requerida

Registrar SHA completo, workflow/run, entorno, caso, identidad técnica cuando aplique, request/response, traceId, testRunId, informe y read-back. Distinguir:

- [Ejecutado en CI/offline]
- [Ejecutado en web pública]
- [Ejecutado en Wix Runtime]
- [No comprobado]

No ejecutar dos baterías de escritura simultáneamente. No adoptar ni cerrar una sesión preexistente. No hacer cargos bancarios reales ni remisiones AEAT no autorizadas. Cierre Z permanece manual en el flujo de negocio; el runner de pruebas debe identificar claramente cualquier cierre de una sesión que él mismo haya abierto.

## 5. Estado

El smoke público y el runner TPV autenticado están versionados. Ninguno se considera ejecutado por el mero hecho de existir. Consultar [STATE-NOW](../../docs/STATE-NOW.md) para el estado y la evidencia del SHA actual.
