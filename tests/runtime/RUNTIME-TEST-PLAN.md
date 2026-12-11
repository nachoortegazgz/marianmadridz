# Plan de pruebas Runtime — Marian Madrid

**Estado:** workflow Wix Editor Preview versionado; ejecución Runtime pendiente de evidencia.  
**Política:** [QA-TESTING-POLICY](../../docs/QA-TESTING-POLICY.md).  
**Estado vivo:** [STATE-NOW](../../docs/STATE-NOW.md).

## 1. Entornos

| Capa | Uso | Límite |
|---|---|---|
| CI offline | Unitarias, contratos, suites, SDK, lint y análisis estático | No acredita Wix Runtime |
| Smoke público LIVE | Navegación HTTPS anónima read-only | No usa login ni storage state |
| Wix Editor Preview TPV | Runner autenticado read-only sobre CMS Sandbox | Requiere storage state privado; workflow aún no ejecutado en este corte |
| Escrituras QA E2E | Fuera del workflow actual | Solo Preview, autorización expresa y guardas externas verificadas |
| LIVE comercial | Operación publicada | No usar para escrituras E2E |

El propietario confirma que Wix Editor Preview usa automáticamente CMS Sandbox y que LIVE publicado convive en paralelo. URL de Preview permitida: `https://www.marianmadrid.es/tpv?rc=test-site`.

## 2. Workflow Preview

Archivo: `.github/workflows/wix-preview-sandbox-tpv.yml`.

- Disparador manual `workflow_dispatch`; no se ejecuta en PR.
- Permisos GitHub: `contents: read`.
- Fija `WIX_TPV_TARGET=preview` y `WIX_TPV_E2E_MODE=read-only`.
- Requiere secreto privado `WIX_TPV_STORAGE_STATE_JSON`; valida cookies/origins y materializa el archivo con permisos restrictivos.
- Valida el destino y contratos del runner antes de abrir el navegador.
- Ejecuta el TPV autenticado sin invocar métodos de negocio mutadores.
- Elimina el storage state temporal y carga un informe anonimizado como artefacto con retención limitada.

No interpretar un fallo por secreto ausente como fallo funcional de Wix. Tampoco interpretar un workflow en verde como prueba de escrituras o conciliación: revisar siempre el informe y sus operaciones.

## 3. Runbooks y harness

- [Preview Sandbox TPV autenticado](../../docs/PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).
- [Smoke público read-only](../../docs/PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [Criterios de aceptación](../../docs/RELEASE-READINESS.md).

El runner compartido es `scripts/wix-published-site-tpv-e2e.mjs`; el destino se selecciona explícitamente y el validador separa Preview de LIVE. El workflow versionado solo invoca modo `read-only`. No reintroducir el antiguo controlador PTY/Preview como fallback.

## 4. Evidencia obligatoria

Registrar SHA completo, workflow/run, entorno, caso, identidad técnica (sin PII), request/response, `traceId`, `testRunId`, informe y read-back. Distinguir:

- [Ejecutado en CI/offline]
- [Ejecutado en web pública]
- [Ejecutado en Wix Runtime]
- [No comprobado]

No ejecutar dos baterías de escritura simultáneamente. No adoptar ni cerrar una sesión preexistente. No hacer cargos bancarios reales ni remisiones AEAT no autorizadas. Cierre Z permanece manual en el flujo de negocio.

## 5. Criterio

La existencia del workflow no es evidencia Runtime. Un resultado read-only acredita únicamente los casos, identidad, bridge, capacidades y lecturas que figuren en su informe. No acredita apertura/cierre de caja, ventas, cobros, reembolsos, exportación, conciliación ni conformidad fiscal. Consultar [STATE-NOW](../../docs/STATE-NOW.md) para el SHA y los resultados actuales.
