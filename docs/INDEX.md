# Índice documental — Marian Madrid

**Entrada IA:** [AGENTE](../AGENTE.md) → [AI-CONTEXT](AI-CONTEXT.md) → [AI-ENTRYPOINT](AI-ENTRYPOINT.md).  
**Política documental:** [DOCUMENTATION-POLICY](DOCUMENTATION-POLICY.md).  
**Estado único:** [STATE-NOW](STATE-NOW.md).  
**Guía rápida:** [OPERATIONS-QUICK-REFERENCE](OPERATIONS-QUICK-REFERENCE.md).

## Contratos activos

- [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) — autoridad y reglas de intervención.
- [PROJECT-CANON](PROJECT-CANON.md) — arquitectura e invariantes.
- [QA-TESTING-POLICY](QA-TESTING-POLICY.md) — capas de prueba y efectos externos.
- [RELEASE-READINESS](RELEASE-READINESS.md) — gates GO/NO-GO.
- [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) — TPV, caja y Cierre Z.
- [ESQUEMA_CMS](ESQUEMA_CMS.md) — diccionario; prevalece la lectura CMS live.
- [Backend Velo](../src/backend/README.md) y [TPV v3](../src/backend/tpv/README.md) — mapa de WebMethods, eventos y operaciones TPV.

## Estado y operación

- [STATE-NOW](STATE-NOW.md) — único estado vigente; los bloques posteriores son evidencias históricas fechadas.
- [OPERATIONS-QUICK-REFERENCE](OPERATIONS-QUICK-REFERENCE.md) — mapa operativo.
- [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) — bloqueos y pendientes vivos.
- [CODEBASE-CLEANUP-BASELINE](CODEBASE-CLEANUP-BASELINE.md) — auditoría de limpieza, cambios confirmados y deuda pendiente.

## Integraciones y arquitectura

- [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- [WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX](architecture/WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX.md) — matriz por dominio de orígenes Wix, contrato RAW, outbox, rutas SharePoint, estado físico y brechas de integración.
- [RAW-SOURCE-REPOSITORY-ACTION-PLAN](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md).
- [POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN](architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md) — diseño PA-01..PA-05, seguridad, idempotencia, QA y bloqueos; consultar STATE-NOW para configuración efectiva en tenant.
- [Auditoría M365 / SharePoint read-only 2026-12-12](audits/2026-12-12-M365-READONLY-REVALIDATION.md) — acceso delegado, secretos por metadatos y bloqueos app-only/ACL/flows.
- [Preflight M365 y repositorio 2026-12-12](audits/2026-12-12-SESSION-PREFLIGHT-M365-REPO.md) — alcance real, barreras conservadas y bloqueos de administración tenant.
- [M365-CURRENT-SESSION-EXECUTION](audits/2026-12-13-M365-CURRENT-SESSION-EXECUTION.md) — comprobaciones en vivo de Wix/SharePoint, código RAW y bloqueos Power Automate.
- [Preflight M365/Wix/Power Automate 2026-12-13](audits/2026-12-13-M365-WIX-POWER-AUTOMATE-PREFLIGHT.md) — identidad SharePoint, biblioteca fiscal exacta, contexto Wix Partner y límites reales de Power Automate.
- [PREDEPLOY-RECOVERED-WORK-2026-12-12](PREDEPLOY-RECOVERED-WORK-2026-12-12.md) — recuperación de revisiones interrumpidas y matriz predespliegue.
- [RAW-SOURCE-EVENT-CONTRACTS](architecture/RAW-SOURCE-EVENT-CONTRACTS.md).
- [RAW-SOURCE-MONTHLY-ROUTING](architecture/RAW-SOURCE-MONTHLY-ROUTING.md) — resolvedor puro; sin writer/ACL/creación de carpetas.
- [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) — precedencia y conservación histórica.

## Integración AEAT

- [Provisioning CMS AEAT](integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md) — contrato y estado de colecciones, permisos e índices; writers cerrados.
- [Auditoría AEAT/Playwright 2026-12-12](audits/2026-12-12-AEAT-CMS-PLAYWRIGHT-PROVISIONING.md) — evidencia online y pendientes Runtime.

## Runtime y pruebas

- [Playwright reservas autenticado read-only](../.github/workflows/wix-booking-preview-authenticated-readonly-runtime.yml) — disponibilidad simple/dual con sesión QA privada; sin creación de reservas.
- [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md) — secuencia read-only y gates de reserva autenticada Sandbox; consultar estado vivo antes de afirmar ejecución.
- [Smoke público read-only](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [Preview Sandbox TPV](PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md) — procedimiento manual/read-only; no equivale a GO.
- [Preview Sandbox reservas simples/duales](../.github/workflows/wix-booking-preview-runtime.yml) — workflow manual con escritura sintética explícitamente autorizada; no se ejecuta en PR ni por push.
- [Auditoría de preparación read-only Capa 3](audits/2026-12-12-READONLY-ECOSYSTEM-RELEASE-GATE.md) — barrera externa activa y límites de certificación.
- [Barrera fiscal TPV](audits/2026-12-12-TPV-FISCAL-WRITE-GATE.md) — writer fiscal bloqueado por defecto hasta aprobar gates AEAT.
- [Plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md) · [Matriz QA](../tests/runtime/QA-EXECUTION-MATRIX.md).
- [Revalidación de contratos de eventos Wix MVP-01](audits/2026-12-13-WIX-EVENTS-CONTRACT-REVALIDATION.md) — nombres Velo Bookings V2/eCommerce, wrappers e idempotencia; Runtime pendiente.
- [Mapa de writers legacy MVP-02](audits/2026-12-13-LEGACY-CASH-WRITER-CALLGRAPH.md) — call graph de pagos de reservas, ledger legacy, proyección de caja y recuperación.
- [CAS de transacciones de reserva MVP-15](audits/2026-12-13-BOOKING-TRANSACTION-CAS.md) — versionado condicional de estados, claims y writer intent F1/F2.
- [Identidad y rate limit de confirmPayment MVP-15](audits/2026-12-13-CONFIRM-PAYMENT-IDENTITY-RATE-LIMIT.md) — sesión resuelta antes del rate limit, sin usar orderId controlado por cliente.
- [Auditorías y evidencias fechadas](audits/) — evidencia de una ejecución concreta, nunca sustituto del estado live.

## Históricos

Los snapshots, handoffs y auditorías antiguas se conservan para trazabilidad. No se cargan por defecto ni sus cifras/estados se presentan como actuales. [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) define su precedencia.


- [RAW-SOURCE-EIGHT-ROOT-MAP](architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md) — mapa aprobado de ocho raíces, rutas raw mensuales, custodia, IDs técnicos y gates.
- [Auditoría de alineación raw de ocho raíces](audits/2026-12-13-RAW-SOURCE-EIGHT-ROOT-ALIGNMENT.md) — cambios del router, pruebas y límites de provisión SharePoint.
- [Confirmación sin lightbox y DOM dual seguro MVP-16](audits/2026-12-13-CONFIRMATION-QUERY-AND-DUAL-DOM.md) — fallback por query y validación server-side; renderizado dual con DOM seguro.

- [Reservas ONLINE, notificaciones y dateYmd — MVP-17](audits/2026-12-13-BOOKING-ONLINE-NOTIFICATION-DATE.md) — Cart V2 offline, gate de notificaciones, dateYmd Europe/Madrid y guard read-only del puente BOOK.


## Reconciliación documental M365 (2026-12-13)
- [Auditoría de reconciliación documental](audits/2026-12-13-DOCUMENTATION-RECONCILIATION.md) — destinos, permisos confirmados, evidencia reutilizable y verificaciones pendientes.
- [Guía operativa rápida](OPERATIONS-QUICK-REFERENCE.md) — consultar estado y accesos antes de repetir auditorías.


## Gobierno documental

- [Propiedad de rutas entre hilos](THREAD-OWNERSHIP.md).
- [Inventario documental por SHA de blob](DOCUMENTATION-INVENTORY.md).
- [Registro de capacidades y límites del agente](AGENT-CAPABILITIES.md).

- [Informe de comprobación de enlaces documentales](LINK-CHECK-REPORT-2026-12-13.md): alcance, resultado y límites de la verificación del 2026-12-13.

- [Registro de contradicciones documentales](DOCUMENTATION-CONTRADICTIONS-2026-12-13.md): citas dobles, resolución y sospechas no confirmadas.

- [Registro de integraciones, CLI y custodia de claves](INTEGRATION-CLI-SECRETS-REGISTER.md): contratos, modos de autenticación, comandos literales y nombres de credenciales sin valores.
