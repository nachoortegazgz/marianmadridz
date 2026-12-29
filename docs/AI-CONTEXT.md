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

- `main` HEAD vigente: `b86aa43c5a5e6f79770e44df2a4942943b8e6b79`. PR #2213 retiró el bypass local de confirmación y logs frontend; PR #2211 consolidó ejecución development-first con gates para efectos reales/compartidos. PR #2204/2205/2206 también integradas.
- Post-merge main: Backend offline SUCCESS (`52483828257`), Wix platform guards SUCCESS (`52483828438`) y Documentation quality SUCCESS (`52483828265`).
- PR #2213 checks en SHA exacto `fdeaf60dec20812cba748e39707106bb5bce5a8b`: Backend offline SUCCESS (`52483581750`), Wix guards SUCCESS (`52483581746`), Documentation quality SUCCESS (`52483581755`).
- PR #2165, #2166, #2173, #2175, #2180, #2182, #2185, #2174, #2195, #2204, #2205, #2206, #2211, #2213 y #2214 integradas; ver detalles y SHA en [STATE-NOW](STATE-NOW.md).
- PR #2182 mantiene SharePoint writer deshabilitado por defecto y fail-closed antes de efectos externos.
- PR #2176 sigue OPEN no-Draft, desactualizada y `mergeable_state=dirty`; no integrar job/cron ni escrituras financieras sin autorización específica. PR #2207, #2210 y #2212 documentales cerradas sin merge.
- PR #2213: eliminados modo standalone local, `getQueryParam` huérfano y logs `console.info/debug` de widgets; handshake obligatorio.
- PR #2211: ejecución autónoma por defecto y mutaciones solo en entornos realmente aislados. Test Site `?rc=test-site` comparte CMS LIVE y no es sandbox de escrituras.
- Inventario de las 30 issues abiertas: [auditoría de cierre e inventario vivo](audits/2026-12-29-project-closeout-review.md).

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
