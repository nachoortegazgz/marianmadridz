# Índice documental — Marian Madrid

**Vigencia:** 2026-12-06 · **Entrada:** [AI-ENTRYPOINT](AI-ENTRYPOINT.md).

## Documentación activa

- [STATE-NOW](STATE-NOW.md): estado actual único, SHA, CI, bloqueadores y siguiente secuencia.
- [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md): los siete hitos restantes y sus criterios de cierre.
- [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md): reglas maestras de autoridad y ejecución.
- [QA-TESTING-POLICY](QA-TESTING-POLICY.md): entorno QA, marcador, trazabilidad y efectos externos.
- [PROJECT-CANON](PROJECT-CANON.md): arquitectura e invariantes.
- [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md): sitio, biblioteca existente, árbol documental, ADR de metadatos y estado real de integración.
- [CAPA3-SHAREPOINT-IMPLEMENTATION-STATE](integraciones/CAPA3-SHAREPOINT-IMPLEMENTATION-STATE-2026-12-07.md): evidencias externas, permisos, secretos, clasificación y límites de verificación.
- [CAPA3-SHAREPOINT-TECHNICAL-HANDOFF](integraciones/CAPA3-SHAREPOINT-TECHNICAL-HANDOFF-2026-12-07.md): contrato técnico, rutas y creación automática, Graph, outbox, cron, errores y secuencia de continuidad.
- [ADR-2026-10-04-001-Metadatos-Condicionales](architecture/ADR-2026-10-04-001-Metadatos-Condicionales.md): copia de referencia del ADR alojado en SharePoint.
- [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md): contrato funcional TPV.
- [RELEASE-READINESS](RELEASE-READINESS.md): matriz de aceptación y decisión GO/NO-GO.
- [WIX-RUNTIME-E2E-RUNBOOK](WIX-RUNTIME-E2E-RUNBOOK.md): requisitos y procedimiento para Wix CLI Preview + Playwright Runtime E2E.
- [Plan único de cierre MVP](SEVEN-MILESTONE-CLOSEOUT-PLAN.md): siete hitos, dependencias y criterios de aceptación.
- [GEMINI-AUDIT-TRACKER](GEMINI-AUDIT-TRACKER.md): contraste punto a punto de la auditoría original.
- [ESQUEMA_CMS](ESQUEMA_CMS.md): referencia de esquema; no sustituye una lectura CMS live.
- [AI-ENTRYPOINT](AI-ENTRYPOINT.md) y [AI-INDEX](AI-INDEX.md): navegación para asistentes.
- [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md): política y localización de históricos.

## Código y ejecución

- [Backend general](../src/backend/README.md).
- [Backend TPV](../src/backend/tpv/README.md).
- [Plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md).
- [Matriz QA E2E](../tests/runtime/QA-EXECUTION-MATRIX.md).
- [Runbook Wix CLI + Playwright Runtime E2E](WIX-RUNTIME-E2E-RUNBOOK.md).

## Auditorías y evidencias

- [Auditoría Gemini original](../AUDITORI%20GEMINI%20H2O.md): fuente histórica; no asumir que sus hallazgos siguen vigentes.
- [Alineación TPV 40 puntos](audits/2026-12-03-tpv-40-point-checklist-alignment.md).
- [Auditoría actualización TPV/widget](audits/2026-12-03-tpv-runtime-and-widget-update.md).
- [Auditoría issues abiertas](audits/2026-12-03-open-issues-deployment-audit.md).
- [Baseline Wix QA read-only](audits/2026-12-03-wix-readonly-qa-baseline.md).
- [Contrato conciliación de sesión TPV](audits/2026-12-03-tpv-session-reconciliation-contract.md).

## Histórico

Los snapshots, handoffs y auditorías fechados se conservan en [archive](archive/). No son instrucciones operativas ni lecturas CMS actuales. Recuperar solo el documento necesario para la tarea; no cargar el histórico completo por defecto.

## Sustituciones

- `MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md` queda como redirección de compatibilidad; su contenido duplicado y snapshots obsoletos se retiraron del circuito activo.
- `DEPLOYMENT-PENDING-CHECKLIST.md` queda como redirección de compatibilidad.
- [RELEASE-READINESS](RELEASE-READINESS.md) contiene los gates; [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md) contiene la secuencia operativa.
