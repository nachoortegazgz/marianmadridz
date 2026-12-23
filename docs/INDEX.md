# Índice documental — Marian Madrid

**Entrada IA única:** [AGENTE](../AGENTE.md) → [AI-CONTEXT](AI-CONTEXT.md).  
**Política documental:** [DOCUMENTATION-POLICY](DOCUMENTATION-POLICY.md).  
**Estado único:** [STATE-NOW](STATE-NOW.md).  
**Diario IA:** [AI-HISTORY](AI-HISTORY.md), histórico acumulativo; no usar como estado vigente.  
**Guía rápida:** [OPERATIONS-QUICK-REFERENCE](OPERATIONS-QUICK-REFERENCE.md).

## Entrada y contratos para agentes IA

- [Contratos de aceptación por dominio](AI-DOMAIN-ACCEPTANCE.md) — criterios verificables y read-back para fundación, CMS, reservas, TPV, fiscalidad, M365 y release.
- [Trazabilidad requisito → contrato → código → test → evidencia](REQUIREMENT-TRACEABILITY.md) — auditoría del corte actual, discrepancias y gates pendientes por dominio.
- [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md) — procedimiento obligatorio F0–F11 para ejecutar tareas por lotes, diagnosticar, implementar, probar, integrar, verificar flujos y cerrar.

- [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) — contrato rector: SSOT, fuentes consultivas, algoritmo de desarrollo/depuración/refactorización, honestidad, anti-entropía y entrega.
- [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md) — reglas de plataforma contrastadas con documentación oficial Wix.
- [QA-E2E-CMS-COLLECTION-CONTRACT](architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md) — colección NATIVE para anotaciones E2E sintéticas, permisos y limpieza selectiva.
- [AI-CONTEXT](AI-CONTEXT.md) — secuencia mínima de lectura.
- [Auditoría 2026-12-23 — roles TPV, anotaciones QA y pareja F1/F2](audits/2026-12-23-TPV-ROLES-QA-ANNOTATIONS-DUAL-INTEGRITY.md) — cambios, contratos y evidencia pendiente.

## Contratos activos

- [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) — autoridad y reglas de intervención.
- [PROJECT-CANON](PROJECT-CANON.md) — arquitectura e invariantes.
- [QA-TESTING-POLICY](QA-TESTING-POLICY.md) — capas de prueba y efectos externos.
- [RELEASE-READINESS](RELEASE-READINESS.md) — gates GO/NO-GO.
- [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) — contrato canónico de flujo, datos y errores TPV.
- [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md) — guía consolidada de arquitectura, desarrollo, depuración, pruebas, conciliación y despliegue TPV.
- [ESQUEMA_CMS](ESQUEMA_CMS.md) — snapshot histórico; no usar para migraciones sin nueva lectura Wix.
- [Backend Velo](../src/backend/README.md) y [TPV v3](../src/backend/tpv/README.md) — mapa de WebMethods, eventos y operaciones TPV.

## Arquitectura externa Wix → Microsoft 365

- [Arquitectura técnica rectora Wix → M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) — contrato Wix-first, Graph writer, SharePoint, Power Automate auxiliar y fases de implementación.
- [Registro canónico CMS → Excel](architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json) — inventario de 1.230 campos y estado de mapping/linaje.
- [Linaje productor/consumidor — PR #1513](https://github.com/nachoortegazgz/marianmadridz/pull/1513) — siete dominios críticos; pendiente de integración y sujeto a revisión.
- [Backlog atómico de la capa externa](architecture/EXTERNAL-REGISTRY-PENDING-TASKS-2026-12-22.md) — tareas, dependencias y criterios PASS/FAIL.

## Estado y operación

- [STATE-NOW](STATE-NOW.md) — único estado vigente; las auditorías fechadas son evidencia histórica.
- [OPERATIONS-QUICK-REFERENCE](OPERATIONS-QUICK-REFERENCE.md) — mapa operativo.
- [DOSSIER-ESTADO-TECNICO-Y-CHECKLIST-DESPLIEGUE-2026-12-22](DOSSIER-ESTADO-TECNICO-Y-CHECKLIST-DESPLIEGUE-2026-12-22.md) — fotografía técnica fechada, prioridades y checklist de despliegue; revalidar contra STATE-NOW.
- [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) — documento supersedido; conservar como histórico, no ejecutar sus pasos.
- [MVP-DEPLOYMENT-MASTER-PLAN](MVP-DEPLOYMENT-MASTER-PLAN.md) — backlog detallado MVP-01…MVP-34 y post-MVP; contrastar estados con STATE-NOW.
- [CODEBASE-CLEANUP-BASELINE](CODEBASE-CLEANUP-BASELINE.md) — auditoría de limpieza y deuda técnica.

## Integraciones y arquitectura

- [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- [WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX](architecture/WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX.md) — **documento retirado/supersedido**; conservar solo como evidencia histórica, no ejecutar contratos RAW/Outbox.
- [RAW-SOURCE-REPOSITORY-ACTION-PLAN](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md) — **plan retirado/supersedido**; no reconstruir productores, Outbox ni recovery.
- [POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN](architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md) — **diseño RAW retirado/supersedido**; Power Automate queda limitado a alertas y conciliación.
- [Detalle PA-01..PA-05](architecture/POWER-AUTOMATE-PA01-PA05-DETAILS.md) — **archivo retirado**, sin especificación ejecutable.
- [Estado live de configuración externa](audits/2026-12-13-LIVE-EXTERNAL-CONFIGURATION-STATUS.md) — evidencia histórica con rectificación de esquema posterior.
- [Dossier de ejecución M365 Default](integraciones/DOSSIER-EJECUCION-M365-DEFAULT-2026-12-13.md) — inventario, permisos, secretos y gates; estado NO-GO hasta completar evidencias de tenant.
- [RAW-SOURCE-EVENT-CONTRACTS](architecture/RAW-SOURCE-EVENT-CONTRACTS.md) — contratos retirados; evidencia histórica, no contrato vigente.
- [RAW-SOURCE-MONTHLY-ROUTING](architecture/RAW-SOURCE-MONTHLY-ROUTING.md) — referencia histórica de rutas; el único módulo conservado es `rawSharePointRouting.js`, un resolver puro sin I/O.
- [RAW-SOURCE-EIGHT-ROOT-MAP](architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md) — mapa aprobado de ocho raíces.
- [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) — precedencia y conservación histórica.

## Integración AEAT

- [Provisioning CMS AEAT](integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md) — contrato y estado de colecciones; writers cerrados.
- [Auditoría AEAT/Playwright](audits/2026-12-12-AEAT-CMS-PLAYWRIGHT-PROVISIONING.md) — evidencia online y pendientes Runtime.
- [VERIFACTU-QR-IMPLEMENTATION-DOSSIER](architecture/VERIFACTU-QR-IMPLEMENTATION-DOSSIER.md) — referencia técnica; validar normativa vigente antes de actuar.

- [Auditoría CMS Draft — implementación, permisos y flujos (2026-12-16)](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md).

## Runtime y pruebas

- [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md) — secuencia read-only y gates de reserva autenticada Sandbox.
- [Smoke público read-only](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [Preview Sandbox TPV](PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md) — procedimiento manual/read-only; no equivale a GO.
- Preview Sandbox reservas simples/duales: consultar [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md) y los workflows manuales read-only; no ejecutar reservas ni pagos en esta capa.
- [Plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md) · [Matriz QA](../tests/runtime/QA-EXECUTION-MATRIX.md).
- [Auditorías y evidencias fechadas](audits/) — cada archivo acredita solo su fecha, SHA y alcance.
- [Auditoría Runtime E2E LIVE (2026-12-22)](audits/2026-12-22-runtime-e2e-live-annotations.md) — reserva demo, proyección CitasF2, colección QA y límites observados.

## Gobierno y evidencias documentales

- [Inventario documental histórico](DOCUMENTATION-INVENTORY.md) — recuento por SHA de blob; no es métrica actual.
- [Registro de contradicciones documentales](DOCUMENTATION-CONTRADICTIONS-2026-12-13.md) — decisiones y referencias a revalidar contra main.
- [Registro de integraciones y custodia de claves](INTEGRATION-CLI-SECRETS-REGISTER.md) — metadatos y límites; nunca contiene valores secretos.

## Históricos

Los snapshots, handoffs y auditorías antiguas se conservan para trazabilidad. No se cargan por defecto ni sus cifras/estados se presentan como actuales. [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) define su precedencia.

## Auditorías de aislamiento y QA

- [Wix Editor Preview — aislamiento de colecciones CMS Sandbox frente a Live (2026-12-22)](audits/2026-12-22-wix-editor-preview-sandbox-live-isolation.md): evidencia tenant de los dos entornos y límites de aislamiento de Wix App collections.

## Auditoría de limpieza y reconciliación QA

- [Auditoría de limpieza y reconciliación QA — 2026-12-23](audits/2026-12-23-code-cleanup-and-qa-reconciliation.md) — reconciliación de PR sobre main actualizado, eliminación de solapamiento y límites de evidencia.
