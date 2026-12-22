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

## Capa externa — arquitectura vigente

- [Arquitectura técnica Wix → Microsoft 365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) — contrato rector del stack, autoridad de datos, colecciones CMS, flujos, Graph, Excel, SharePoint, Power Automate, seguridad y fases de implementación.
- [Registro de 1.230 campos CMS → destinos Excel candidatos](architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json) — inventario de 45 colecciones; ningún campo tiene todavía columna legal aprobada.

## Integraciones — documentación histórica/supersedida

Los documentos RAW/Outbox y Power Automate writer que siguen se conservan como evidencia histórica del diseño anterior. **No son contratos activos ni deben implementarse** sin reconciliación con la arquitectura técnica vigente.
- [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md) — histórico; la arquitectura Wix-first nueva prevalece.
- [WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX](architecture/WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX.md) — matriz RAW heredada, supersedida.
- [RAW-SOURCE-REPOSITORY-ACTION-PLAN](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md) — retirada del circuito legado pendiente de micro-PRs.
- [POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN](architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md) — PA writer/ingesta heredada, supersedida.
- [POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN](architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md) — diseño PA heredado, supersedido.
- [RAW-SOURCE-EVENT-CONTRACTS](architecture/RAW-SOURCE-EVENT-CONTRACTS.md), [RAW-SOURCE-OUTBOX-CMS-CONTRACT](architecture/RAW-SOURCE-OUTBOX-CMS-CONTRACT.md), [RAW-SOURCE-ACCESS-MATRIX](architecture/RAW-SOURCE-ACCESS-MATRIX.md) y [RAW-SOURCE-MONTHLY-ROUTING](architecture/RAW-SOURCE-MONTHLY-ROUTING.md) — contratos del circuito retirado.
- [Auditoría de autenticación/ACL/rutas 2026-12-22](audits/2026-12-22-CAPA-EXTERNA-AUTH-ACL-ROUTING.md) — evidencia de conexión delegada; no acredita writer app-only.
- [Estado live de configuración externa](audits/2026-12-13-LIVE-EXTERNAL-CONFIGURATION-STATUS.md) y [Dossier M365 2026-12-13](integraciones/DOSSIER-EJECUCION-M365-DEFAULT-2026-12-13.md) — históricos, revalidar contra tenant.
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
