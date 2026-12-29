# AI-CONTEXT — punto de entrada compacto

**Orden de inicio obligatorio:** [AGENTE](../AGENTE.md) → [STATE-NOW](STATE-NOW.md) → [CHAT-HANDOFF](CHAT-HANDOFF.md) → [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md) → [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md) → contrato del dominio afectado.

- [STATE-NOW](STATE-NOW.md) es la única fuente del estado operativo global. Revalidar rama, HEAD, PR, checks, issues y sistemas externos antes de actuar.
- [CHAT-HANDOFF](CHAT-HANDOFF.md) conserva el punto de reentrada de la última sesión; no sustituye STATE-NOW ni constituye evidencia viva.
- [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md) contiene arquitectura, sistemas propietarios e invariantes estables.
- [AGENT-SELF-CORRECTION-PROTOCOL](AGENT-SELF-CORRECTION-PROTOCOL.md) es la fuente canónica del control antibucle y la corrección de desviaciones.
- [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) es la fuente canónica de autoridad, SSOT, autonomía, autorizaciones, evidencia y estados de resultado.
- [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md) es el único procedimiento F0–F12.
- [INDEX](INDEX.md) es el catálogo de contratos, runbooks, auditorías y mapas de código.

## Precedencia y SSOT

1. Propietario: objetivos, requisitos, alcance, prioridades y autorizaciones.
2. Documentación oficial del proveedor y normativa BOE/AEAT: contratos técnicos y legales.
3. Contratos canónicos y ADR aprobados del repositorio.
4. Código y tests del SHA inspeccionado: implementación versionada.
5. Lecturas actuales de Wix/Microsoft/proveedores: configuración, permisos y datos efectivos.
6. CI, Runtime, E2E y despliegue: cada nivel acredita solo lo ejecutado.
7. Documentación histórica, handoffs y conversaciones: contexto, nunca prueba del estado actual.

Wix Apps gobierna sus dominios nativos; Wix CMS, entidades propias y proyecciones; GitHub, código versionado; SharePoint, custodia documental. GitHub no demuestra sincronización con Wix Editor.

## Baseline de auditoría — 2026-12-29

- `main` HEAD revalidado 2026-12-29: `9f2a0c25e80459480c26436804f0f00784fe5b15`; commit documental posterior al cambio funcional #2206. #2204 aísla generación QA, #2205 retira `__test__`, #2206 retira `LOCAL_FIXTURE` del runtime AEAT. Backend offline, Wix guards, Documentation y AEAT validator SUCCESS en el SHA funcional #2206.
- PR #2165, #2166, #2173, #2175, #2180, #2182, #2185 y #2174 integradas; ver detalles y SHA en [STATE-NOW](STATE-NOW.md).
- PR #2182 integrada: writer SharePoint vuelve a estar deshabilitado por defecto y falla cerrado antes de efectos externos.
- PR #2184, #2186, #2183, #2181, #2179, #2171, #2188, #2189 y #2190 cerradas sin merge. #2186/#2189/#2190 intentaban habilitar el writer SharePoint sin autorización; #2188 añadía una exportación histórica duplicada con campos fiscales. PR #2176 sigue OPEN no-Draft, desactualizada y `mergeable_state=dirty`; no integrar job/cron ni escrituras financieras sin autorización específica. PR #2207 documental cerrada sin merge al avanzar main.
- PR #2174, #2187, #2192, #2193, #2195, #2204, #2205 y #2206 integradas. Main HEAD actual `9f2a0c25e80459480c26436804f0f00784fe5b15`; #2204 aisló generación QA, #2205 retiró test hooks y #2206 retiró LOCAL_FIXTURE del runtime AEAT. PR #2176 no está integrada y requiere autorización específica.
- Main actual: el commit funcional #2206 obtuvo Backend offline, Wix platform guards, Documentation quality y AEAT XML validator/gateway SUCCESS; Backend post-merge SUCCESS (`52481940712`). El HEAD `9f2a0c25` posterior solo refresca STATE-NOW.

Inventario de las 30 issues abiertas: [auditoría de cierre e inventario vivo](audits/2026-12-29-project-closeout-review.md).

## Límites de entorno

- Wix Editor clásico + Velo + JavaScript SDK V2; no migrar a Wix Studio ni introducir APIs legacy.
- Test Site `?rc=test-site` comparte CMS LIVE; no es sandbox de escrituras.
- No activar pagos/capturas reales, notificaciones, automatizaciones, jobs, writers externos, uploads Graph ni remisiones AEAT sin gates y autorización específica.
- Veri*Factu/producción fiscal fuera del MVP; mantener `TEST_EXTERNAL` y writers/comunicaciones deshabilitados.
- No asumir transacciones multi-documento Wix Data; usar locks, idempotencia, correlación, read-back y conciliación conforme a contratos.

## Mapa de lectura por dominio

- Reservas: contratos de Bookings/F1-F2, [matriz E2E](E2E-RESERVAS-MATRIZ.md), [plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md).
- TPV: [flujo único](TPV-UNIFIED-FLOW.md), [guía](TPV-DEVELOPMENT-GUIDE.md), [mapa backend](../src/backend/tpv/README.md).
- Wix/Velo: [contrato de desarrollo](WIX-DEVELOPMENT-CONTRACT.md), [mapa backend](../src/backend/README.md).
- QA/CMS: [política QA](QA-TESTING-POLICY.md), contratos de colección y [matriz Runtime](../tests/runtime/QA-EXECUTION-MATRIX.md).
- Fiscal: [snapshot AEAT](architecture/AEAT-CANONICAL-FISCAL-SNAPSHOT.md) y dossier Veri*Factu/QR; consultar BOE/AEAT antes de cambiar código.
- M365: arquitecturas Wix→Graph/SharePoint y backlog de integración enlazados desde [INDEX](INDEX.md).
- Aceptación: [RELEASE-READINESS](RELEASE-READINESS.md) y [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md).

## Disciplina

Aplicar siempre el algoritmo canónico F0–F12. Recuperar contexto progresivamente, comparar alternativas y definir PASS/FAIL antes de editar. Ante fallo, conservar evidencia, registrar hipótesis/intentos, localizar causa raíz, cambiar de estrategia tras dos intentos no concluyentes y repetir la prueba original solo con cambio de condiciones o evidencia. Distinguir EJECUTADO, VERIFICADO, CORRECTO, PARCIAL, PENDIENTE y BLOQUEADO; para pruebas conservar PASS/FAIL/NOT RUN/SKIPPED/IN_PROGRESS/CANCELLED. No repetir auditorías sin baseline nuevo ni presentar NOT RUN/BLOCKED como PASS.
