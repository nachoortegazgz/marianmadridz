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
- [AI-CONTEXT](AI-CONTEXT.md) — secuencia mínima de lectura.

## Contratos activos

- [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) — autoridad y reglas de intervención.
- [PROJECT-CANON](PROJECT-CANON.md) — arquitectura e invariantes.
- [QA-TESTING-POLICY](QA-TESTING-POLICY.md) — capas de prueba y efectos externos.
- [RELEASE-READINESS](RELEASE-READINESS.md) — gates GO/NO-GO.
- [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) — contrato canónico de flujo, datos y errores TPV.
- [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md) — guía consolidada de arquitectura, desarrollo, depuración, pruebas, conciliación y despliegue TPV.
- [ESQUEMA_CMS](ESQUEMA_CMS.md) — snapshot histórico; no usar para migraciones sin nueva lectura Wix.
- [Backend Velo](../src/backend/README.md) y [TPV v3](../src/backend/tpv/README.md) — mapa de WebMethods, eventos y operaciones TPV.

## Estado y operación

- [STATE-NOW](STATE-NOW.md) — único estado vigente; las auditorías fechadas son evidencia histórica.
- [OPERATIONS-QUICK-REFERENCE](OPERATIONS-QUICK-REFERENCE.md) — mapa operativo.
- [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) — bloqueos y pendientes vivos.
- [MVP-DEPLOYMENT-MASTER-PLAN](MVP-DEPLOYMENT-MASTER-PLAN.md) — backlog detallado MVP-01…MVP-34 y post-MVP; contrastar estados con STATE-NOW.
- [CODEBASE-CLEANUP-BASELINE](CODEBASE-CLEANUP-BASELINE.md) — auditoría de limpieza y deuda técnica.

## Integraciones y arquitectura

- [WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22](architecture/WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md) — **contrato arquitectónico vigente**: Wix SSOT, Wix/Graph writer único, Power Automate solo observación/alertas/conciliación, biblioteca, formatos, mapping, QA, seguridad, normativa y fases PASS/FAIL.
- [UNIFIED-IMPLEMENTATION-AND-COMPLIANCE-PLAN](architecture/UNIFIED-IMPLEMENTATION-AND-COMPLIANCE-PLAN.md) — plan rector de cumplimiento; subordinado al contrato arquitectónico anterior.
- [WIX-SHAREPOINT-IMPLEMENTATION-PLAYBOOK-2026-12-22](architecture/WIX-SHAREPOINT-IMPLEMENTATION-PLAYBOOK-2026-12-22.md) — playbook de ejecución y runbooks; cualquier mención antigua de Power Automate como writer está supersedida.
- [WIX-CMS-FIELD-TO-DESTINATION-REGISTER-2026-12-22](architecture/WIX-CMS-FIELD-TO-DESTINATION-REGISTER-2026-12-22.json) — inventario de 1.230 campos; no equivale a mapping legal aprobado.
- [WIX-CMS-COLLECTION-DOMAIN-CATALOG-2026-12-22](architecture/WIX-CMS-COLLECTION-DOMAIN-CATALOG-2026-12-22.md) — catálogo de las 45 colecciones con rol, revisión, número de campos, política y destino candidato; no sustituye contratos de productores.
- [WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22](architecture/WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22.md) — referencias estáticas por campo de siete dominios críticos y limitaciones de evidencia.

- [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- [WIX-CMS-SHAREPOINT-COMPLIANCE-MAP-2026-12-22](architecture/WIX-CMS-SHAREPOINT-COMPLIANCE-MAP-2026-12-22.md) — inventario live de 45 colecciones, recuentos y diseño AEAT/PGC/Excel; no acredita E2E.
### Referencias heredadas (solo auditoría histórica; no implementar)

- [WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX](architecture/WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX.md) — matriz del transporte RAW histórico; no es contrato vigente.
- [RAW-SOURCE-REPOSITORY-ACTION-PLAN](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md) — plan de código RAW/outbox heredado; revisar consumidores antes de retirar.
- [POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN](architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md) — especificación histórica de observación RAW; solo PA de alertas/conciliación permitidos por el contrato nuevo.
- [Detalle PA-01..PA-05](architecture/POWER-AUTOMATE-PA01-PA05-DETAILS.md) — archivo retirado, no ejecutable.
- [Estado live de configuración externa](audits/2026-12-13-LIVE-EXTERNAL-CONFIGURATION-STATUS.md) — evidencia histórica con rectificación de esquema posterior.
- [Dossier de ejecución M365 Default](integraciones/DOSSIER-EJECUCION-M365-DEFAULT-2026-12-13.md) — inventario, permisos, secretos y gates; estado NO-GO hasta completar evidencias de tenant.
- [RAW-SOURCE-EVENT-CONTRACTS](architecture/RAW-SOURCE-EVENT-CONTRACTS.md).
- [RAW-SOURCE-MONTHLY-ROUTING](architecture/RAW-SOURCE-MONTHLY-ROUTING.md) — resolvedor puro; no habilita writer ni aprovisionamiento.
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

## Gobierno y evidencias documentales

- [Inventario documental histórico](DOCUMENTATION-INVENTORY.md) — recuento por SHA de blob; no es métrica actual.
- [Registro de contradicciones documentales](DOCUMENTATION-CONTRADICTIONS-2026-12-13.md) — decisiones y referencias a revalidar contra main.
- [Registro de integraciones y custodia de claves](INTEGRATION-CLI-SECRETS-REGISTER.md) — metadatos y límites; nunca contiene valores secretos.

## Históricos

Los snapshots, handoffs y auditorías antiguas se conservan para trazabilidad. No se cargan por defecto ni sus cifras/estados se presentan como actuales. [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) define su precedencia.

## Auditorías de aislamiento y QA

- [Wix Editor Preview — aislamiento de colecciones CMS Sandbox frente a Live (2026-12-22)](audits/2026-12-22-wix-editor-preview-sandbox-live-isolation.md): evidencia tenant de los dos entornos y límites de aislamiento de Wix App collections.
