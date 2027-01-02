# Índice documental — Marian Madrid

## Entrada única y precedencia documental

- [AGENTE](../AGENTE.md) — constitución del agente: misión, autoridad, seguridad y ejecución.
- [CHAT-HANDOFF](CHAT-HANDOFF.md) — punto de reentrada entre sesiones; no sustituye STATE-NOW.
- [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) — autoridad, SSOT, autonomía, autorizaciones y estados de resultado.
- [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md) — único procedimiento F0–F12.
- [AGENT-SELF-CORRECTION-PROTOCOL](AGENT-SELF-CORRECTION-PROTOCOL.md) — antibucle, registro de intentos y autocorrección.
- [AI-CONTEXT](AI-CONTEXT.md) — secuencia compacta de lectura y mapa SSOT.
- [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md) — dossier único de continuidad, arquitectura, preparación local, mapas de código e invariantes; no sustituye estado ni contratos.
- [AI-PROMPTING-GUIDE](AI-PROMPTING-GUIDE.md) — método humano–IA, plantillas de prompts, autonomía y evidencias.
- [Integraciones — alcance y vigencia](integraciones/README.md) — Estado de integración M365/SharePoint, cron, dominios por defecto y runbooks históricos; PR #2223 eliminó el gate global.
- [STATE-NOW](STATE-NOW.md) — **única fuente del estado vigente**; snapshots anteriores preservados en [archivo histórico](archive/STATE-NOW-HISTORY-2026-12-29.md).
- [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md) — requisito → decisión → código → pruebas → aceptación.
- [DOCUMENTATION-POLICY](DOCUMENTATION-POLICY.md) — jerarquía, evidencia, archivo y mantenimiento.
- [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) — conservación y precedencia histórica.

## Auditoría de gobierno IA — 2026-12-29

- [Reconciliación de documentación obsoleta — 2026-12-29](audits/2026-12-29-obsolete-docs-reconciliation.md) — estado único, histórico archivado y directrices alineadas.
- [Consolidación del gobierno documental IA](audits/2026-12-29-ai-documentation-governance.md) — autoridad, procedimiento, evidencia y continuidad.

- [Consolidación GitHub y limpieza de deuda (2026-12-31)](audits/2026-12-31-github-state-revalidation.md) — HEAD actual, PR/CI, cambios recientes de reservas y TPV, deuda residual y límites de Runtime.

## Auditorías vigentes — 2027-01-02

- [Business Coach — tarjetas didácticas para dirección de peluquería](audits/2027-01-02-business-coach-educational-cards.md) — tarjetas TOPS, finanzas, marketing, gráficas y aprendizaje para nivel principiante; pendientes CI y Runtime.

- [Readback live Wix MVP — 2027-01-02](audits/2027-01-02-live-wix-mvp-readback.md) — catálogo 94/94, 24 contratos duales, anotaciones QA, 19 alertas financieras, automatizaciones protegidas, estado TPV y gates de aceptación.
- [Cierre de sesión y handoff — 2027-01-02](audits/2027-01-02-session-close.md) — PR/CI integradas, bloqueo Runtime, próximos P0 y límites de seguridad.
- [Revalidación live y handoff operativo — 2027-01-02](audits/2027-01-02-live-revalidation-and-handoff.md) — HEAD/PR/CI, A1–A3 TPV, Wix Draft/QA, SharePoint partitions/ACL/listas y bloqueos Runtime.

## Auditorías vigentes — 2027-01-01

- [Grafos de trazabilidad y verificación de flujos (2027-01-01)](audits/2027-01-01-flows-code-traceability-graphs.md) — mapas estáticos de reservas, TPV/caja, seguridad, persistencia, integraciones y límites de aceptación.

## Auditorías vigentes — 2026-12-30
- [Revalidación GitHub–Wix, Members/CMS y Automations](audits/2026-12-30-github-wix-members-cms-automations.md) — HEAD/PR, falta de evidencia de conexión GitHub Integration, cuatro Custom Embeds, 45 colecciones, Data Permissions y campos Members sensibles; issues #2254/#2255.
- [Revalidación P0 de Wix Automations](audits/2026-12-30-wix-automation-p0-revalidation.md) — inventario de 166 automatizaciones, 14 ACTIVE, dos tareas Agent Maker sin run history accesible por API; issue #520.
- [Auditoría Capa 3 M365, política Bookings y cierre MVP (2026-12-30)](audits/2026-12-30-m365-capa3-readback-and-bookings-consolidation.md) — separación de evidencia API y atestaciones del operador, routing de facturas, flags fail-closed, merge de PR #2244 y bloqueo E2E `BOOKING_QA_WRONG_SERVICE`.

## Auditorías vigentes — 2026-12-29
- [Fianza fija opcional, máximo de tres complementos y disponibilidad](audits/2026-12-29-bookings-zero-deposit-and-addon-limit.md) — fianza configurable por servicio (0 EUR actual, read-back 94/94), pago presencial por defecto, calendario móvil y presentación F1-only.
- [Impuestos nativos Wix y conciliación TPV](audits/2026-12-29-wix-native-tax-settings.md) — región ES, mappings, cálculo en vivo, Orders read-back, PRs/CI y límites Runtime.

- [Retirada de depuración local frontend](audits/2026-12-29-frontend-local-debug-removal.md) — retirada del bypass standalone y logs debug; handshake obligatorio y CI contractual.

- [Consolidación del gobierno documental IA](audits/2026-12-29-ai-documentation-governance.md) — autoridad, merge, F0–F12, antibucle, evidencia y continuidad.
- [Paridad producción/QA: retirada de generación de marcadores del runtime](audits/2026-12-29-production-parity-qa-marker-runtime.md) — generación aislada en scripts; backend operativo sin flag ni modo de generación.
- [Retirada de test hooks del runtime](audits/2026-12-29-runtime-test-hook-removal.md) — exportaciones de helpers sin objetos `__test__` en módulos desplegables.
- [Retirada de LOCAL_FIXTURE del runtime AEAT](audits/2026-12-29-aeat-local-fixture-runtime-removal.md) — builder backend limitado a `TEST_EXTERNAL`; fixture XML estático validado por XSD.
- [Gate SharePoint default-off](audits/2026-12-29-sharepoint-writer-default-off.md) — auditoría histórica supersedida por PR #2223; no describe el gate actual.

## Cierre e inventario — 2026-12-29

- [Auditoría de cierre e inventario vivo](audits/2026-12-29-project-closeout-review.md) — estado GitHub, PR #2195, PR #2176, 30 issues abiertas, limpieza de código y límites de aceptación.

## Consolidación vigente — 2026-12-29

- [Consolidación vigente de código, decisiones y backlog](audits/2026-12-29-current-repo-consolidation.md) — baseline funcional `7073ab7`, PR #2223 retiró el gate global SharePoint; cron horario activo en código, Runtime/Graph aún no aceptado.

## Estado consolidado actual

- [Auditoría histórica de commits y deuda de código (2026-12-29)](audits/2026-12-29-code-debt-history-review.md) — diffs #2154–#2173, residuos de #2168, fixture TPV y decisiones de conservación.

- [Auditoría de impacto y deuda posterior a ediciones (2026-12-29)](audits/2026-12-29-post-edit-debt-audit.md) — PR #2146–#2169, limpieza segura, cierres Z, lectores canónicos y pendientes Runtime/tenant.


- [Consolidación PR2/PR3 TPV, lectores y exportaciones (2026-12-29)](audits/2026-12-29-pr2-pr3-integration.md) — Bizum, cierres Z, lectores de campos físicos, CSV fiscal, paginación de trazas, CI y límites Runtime.

- [Auditoría visual de componentes HTML (2026-12-29)](audits/2026-12-29-html-widgets-avenir-layout.md) — Avenir Light en los cinco widgets, proporciones responsive de #html1, CI y sincronización manual pendiente.

- [Read-back histórico de reservas Wix (2026-12-29)](audits/2026-12-29-live-wix-reservations-readback.md) — evidencia histórica de 24 pares duales y disponibilidad; su sección de fianzas está supersedida.
- [Auditoría histórica de disponibilidad y fianzas (2026-12-29)](audits/2026-12-29-bookings-deposit-availability.md) — regla porcentual supersedida; conservar solo como antecedente. La política vigente está en la auditoría de fianza fija opcional.
- [Cierre histórico de seguimiento de reservas (2026-12-29)](audits/2026-12-29-reservations-followup-closeout.md) — conserva el estado anterior del depósito parcial del 30 %; supersedido por la política actual de fianza fija opcional.
- [Auditoría de cierre GitHub y bloqueos de proyecto (2026-12-28)](audits/2026-12-28-github-project-closeout.md) — corte HEAD, PR abiertas, issues, CI, branch protection y decisión RELEASE NO-GO.

- [Auditoría de cierre SharePoint, TPV y GitHub (2026-12-28)](audits/2026-12-28-sharepoint-partitions-and-chat-closeout.md) — evidencia histórica y límites de tenant; el addendum superior de STATE-NOW prevalece para el estado actual.

- [Dossier de estado del repositorio (2026-12-28)](DOSSIER-ESTADO-ACTUAL-REPOSITORIO-2026-12-28.md) — snapshot histórico de las 05:29 Europe/Madrid; no usar como baseline vigente. [STATE-NOW](STATE-NOW.md) prevalece para estado, SHA, PR, CI y bloqueos.

## Gobierno y contratos

- [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) — gobierno, autoridad, SSOT y límites · [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md) — procedimiento único F0–F12 y economía de contexto · [AI-DOMAIN-ACCEPTANCE](AI-DOMAIN-ACCEPTANCE.md).
- [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) · [PROJECT-CANON](PROJECT-CANON.md).
- [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md) · [QA-TESTING-POLICY](QA-TESTING-POLICY.md).
- [RELEASE-READINESS](RELEASE-READINESS.md) — gates GO/NO-GO; el estado real siempre se lee en STATE-NOW.

## Reservas y TPV

- [Auditoría arquitectónica de duplicidades Bookings DUP-01–DUP-12 (2026-12-28)](audits/2026-12-28-bookings-duplication-boundaries.md) — autoridad Wix, proyección CitasF2, F1/F2 con gap de exposición y plan de simplificación segura.

- [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md).
- [Auditoría de reservas online RES-01–RES-28](audits/2026-12-28-reservas-online-auditoria-pendientes.md) — backlog priorizado, evidencia preliminar y pruebas de aceptación pendientes.
- [HTMLADMIN-BUSINESS-COACH-DATA-MAP](architecture/HTMLADMIN-BUSINESS-COACH-DATA-MAP.md) — arquitectura, fuentes, métricas y portal editorial Business Coach.
- [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) — flujo TPV, datos, autorización, errores y cierre Z.
- [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md) · [TPV-AUDIT-IMPLEMENTATION-BACKLOG](TPV-AUDIT-IMPLEMENTATION-BACKLOG.md).
- Mapas de código: [Backend Velo](../src/backend/README.md) y [TPV v3](../src/backend/tpv/README.md).

## CMS y QA

- [Conciliación ControlOperativo y cierre Z (2026-12-28)](audits/2026-12-28-controloperativo-alert-reconciliation.md) — 19 reservas canceladas/pagadas, seis pedidos, alerta de identidad y cierre Z; evidencia tenant read-only y bloqueos.
- [Poda de código y campaña Runtime (2026-12-28)](audits/2026-12-28-code-pruning-runtime-campaign.md) — revalidación de handlers deprecated, `.jsw`, `suppressAuth`, CAS/read-back y límites de la campaña autenticada.
- [Writer app-only Wix y Runtime autenticado (2026-12-28)](audits/2026-12-28-wix-app-only-writer-runtime-readiness.md) — presencia de secretos, estado de los gates, evidencia Graph delegada y campañas read-only pendientes.
- [Evidencia SharePoint y preparación Runtime (2026-12-28)](audits/2026-12-28-live-qa-evidence-readiness.md) — rutas físicas QA existentes, ACL delegada, canario preexistente y límites del writer app-only Wix.
- [Contrato anotaciones E2E CMS](architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md).
- [Auditoría TPV RBAC / QA / F1-F2 (2026-12-23)](audits/2026-12-23-TPV-ROLES-QA-ANNOTATIONS-DUAL-INTEGRITY.md) — evidencia fechada de PR #1637; Runtime pendiente.
- [Auditoría anotaciones QA TPV Runtime (2026-12-23)](audits/2026-12-23-tpv-qa-annotation-runtime-bridge.md) — PR #1643, read-back CMS y bloqueos de aceptación.
- [Auditoría CMS Draft](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md) — **histórica/supersedida por PR #1723**; no describe el código activo.

## Microsoft 365

- [Dossier consolidado de Capa Externa (2026-12-28)](architecture/CAPA-EXTERNA-DOSSIER-CONSOLIDADO-2026-12-28.md) — decisiones de negocio, topología RAW/Gestoría, exportables CSV, datos faltantes y gates Fase 1–3.

- [Arquitectura Wix → M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) — diseño histórico; estado de gate supersedido por PR #2223.
- [Retirada del gate global SharePoint (PR #2223)](audits/2026-12-29-sharepoint-global-gate-removal.md) — código y cron actuales, sin evidencia de Runtime/Graph.
- [Backlog Wix → Graph](architecture/EXTERNAL-REGISTRY-PENDING-TASKS-2026-12-22.md) — tareas técnicas; estado reconciliado con STATE-NOW.
- [Registro de campos Wix → Excel](architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json) — inventario, no mapping aprobado ni libro fiscal.
- [Arquitectura SharePoint](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- [Auditoría SharePoint rutas canónicas y ACL (2026-12-26)](audits/2026-12-26-sharepoint-canonical-route-preflight.md) — evidencia Graph delegada, discrepancia `AAAA-Tn` y gates app-only pendientes.

## Fiscalidad

- [Subsistema AEAT aislado y gates de aceptación (2026-12-31)](architecture/AEAT-ISOLATED-SUBSYSTEM-PLAN-2026-12-31.md) — fronteras de seguridad, flujo, normativa vigente, pruebas y gates de producción.


- [Snapshot fiscal canónico](architecture/AEAT-CANONICAL-FISCAL-SNAPSHOT.md).
- [Dossier Veri*Factu / QR](architecture/VERIFACTU-QR-IMPLEMENTATION-DOSSIER.md) — referencia técnica; no habilita producción fiscal.
- [Provisioning CMS AEAT](integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md) — writers cerrados.

## Runtime y despliegue

- [Auditoría profunda y checklist de despliegue (2026-12-25)](audits/2026-12-25-deep-audit-deployment-checklist.md) — doble pasada, evidencia GitHub/Wix y gates actuales; decisión NO-GO.

- [Plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md) · [Matriz QA](../tests/runtime/QA-EXECUTION-MATRIX.md).
- [Reservas Test Site read-only — disponibilidad simple/dual](../tests/runtime/RUNTIME-TEST-PLAN.md) — ejecución condicionada a los gates del STATE-NOW.
- [Smoke público read-only](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [Runner autenticado TPV Test Site — read-only](PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).
- [Checklist despliegue](DEPLOYMENT-PENDING-CHECKLIST.md) — referencia supersedida; no ejecutar sin reconciliar con STATE-NOW.
- [Dossier técnico 2026-12-22](DOSSIER-ESTADO-TECNICO-Y-CHECKLIST-DESPLIEGUE-2026-12-22.md) — fotografía histórica, no estado actual.

## Estado técnico y fallos reproducibles

- [REALITY](../REALITY.md) — última lectura de publicación Wix, páginas y Runtime.
- [FAILURES](../FAILURES.md) — fallos abiertos, correcciones aceptadas y reproducción mínima.

## Auditorías y evidencias fechadas

- [Revalidación GitHub–Wix, Members/CMS y Automations (2026-12-30)](audits/2026-12-30-github-wix-members-cms-automations.md) — HEAD/CI actuales, permisos CMS, privacidad Members, cuatro Custom Embeds y 14 automatizaciones activas.
- [Consolidación GitHub (2026-12-28)](audits/2026-12-28-github-consolidation.md) — clasificación de PR #1994–#1997, CI del main, issues abiertas y decisión de no-go.

- [Corrección entorno Test Site / CMS LIVE / Payments TEST (2026-12-24)](audits/2026-12-24-wix-test-site-live-safe-mode.md) — directiva del propietario y límites de verificación.
- [Errores de validación Wix deployment (2026-12-24)](audits/2026-12-24-wix-deployment-undefined-globals.md) — globals ES2021 y referencias no definidas en reservas/TPV.
- [Globals locales para Wix deployment lint (2026-12-24)](audits/2026-12-24-wix-deployment-file-scoped-globals.md) — corrección file-scoped para BigInt/globalThis tras reproducirse no-undef.
- [Auditoría de correcciones P0 Booking/SharePoint (2026-12-28)](audits/2026-12-28-auditoria-correcciones-p0-bookings-sharepoint.md) — fencing de transacciones, redacción de preflight y matriz de estado de los 14 hallazgos.
- [TPV CajaActual — CAS de reconciliación y límites Runtime (2026-12-28)](audits/2026-12-28-tpv-caja-reconciliation-cas.md) — corrección condicional integrada en PR #1958, CI offline y campaña Runtime aún no ejecutada.
- [BigInt en snapshot fiscal AEAT (2026-12-28)](audits/2026-12-28-wix-aeat-snapshot-bigint.md) — corrección file-scoped y evidencia de PR #1839; validación Wix pendiente.
- [Recuperación de compensación en reservas duales (2026-12-28)](audits/2026-12-28-dual-booking-compensation-recovery.md) — evidencia read-only del tenant, causa del fallo de lectura nativa y corrección en PR #1840.
- [Reconciliación de fase F2 tras compensación (2026-12-28)](audits/2026-12-28-dual-booking-compensation-phase-reconciliation.md) — cinco cancelaciones nativas verificadas, F2 ausentes por Reader V2 y reconciliación integrada en PR #1847.
- [Correlación MM_BOOK del widget de servicio (2026-12-24)](audits/2026-12-24-service-widget-message-correlation.md) — causa raíz, parche y límites de verificación de Runtime.
- [Auditoría Runtime de reservas online (2026-12-24)](audits/2026-12-24-bookings-online-runtime-findings.md) — lectura Wix de Balayage F1/F2, disponibilidad nativa, parche fail-closed y aceptación pendiente.

- [Auditoría limpieza QA 2026-12-23](audits/2026-12-23-code-cleanup-and-qa-reconciliation.md).
- [Reconciliación PR #1641 y CI (2026-12-23)](audits/2026-12-23-pr-1641-documentation-reconciliation.md) — Bookings Reader V2, protección de evidencias y corrección de tests; Runtime y Graph writer permanecen bloqueados.
- [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) define precedencia. Snapshots y auditorías fechadas conservan evidencia; no gobiernan el estado vigente.
- Los diseños RAW/Outbox y Power Automate writer están retirados; se conservan como historial y no son instrucciones ejecutables.

## Continuidad histórica — solo consulta

- [Auditoría global y dossier de continuidad (2026-12-01)](audits/2026-12-01-global-audit-and-handoff.md) — fotografía histórica; para continuidad actual usar [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md) y [STATE-NOW](STATE-NOW.md).
- [Dossier de continuidad histórico (2026-12-01)](archive/2026-12/DOSSIER-CONTINUACION-HISTORY-2026-12-01.md) — archivo histórico, no operativo.
- [Dossier técnico y checklist de despliegue (2026-12-22)](DOSSIER-ESTADO-TECNICO-Y-CHECKLIST-DESPLIEGUE-2026-12-22.md) — snapshot histórico, no estado vigente.
- [Auditoría de reservas online y complementos nativos (2026-12-28)](audits/2026-12-28-reservations-addons-cleanup.md) — selección de Add-On Groups, validación y retirada de probe QA.
