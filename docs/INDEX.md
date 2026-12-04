# Índice documental

**Vigencia:** 2026-12-03.
**Entrada IA:** [AI-ENTRYPOINT](AI-ENTRYPOINT.md) · [AI-INDEX](AI-INDEX.md).

## Documentos rectores

- [STATE-NOW](STATE-NOW.md): estado, evidencia fechada y pendientes. Fuente del estado actual.
- [Política QA vigente — pruebas completas](QA-TESTING-POLICY.md): sitio QA Published, cliente único mediante secretos, automatizaciones, trazabilidad, ciclos completos y tickets X/Z.
- [Matriz de ejecución QA realista](../tests/runtime/QA-EXECUTION-MATRIX.md): preflight, agenda simple/dual, TPV, pagos simulados, stock, devoluciones, X/Z, notificaciones, fiscalidad, criterios de parada y GO.
- [PROJECT-CANON](PROJECT-CANON.md): arquitectura, autoridad e invariantes.
- Directriz transversal obligatoria en PROJECT-CANON: cero bloqueos silenciosos; normalización determinista cuando proceda y error/log detallado, correlacionado y accionable para cada rechazo o salida anticipada.
- [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md): contrato TPV, bloqueos y errores.
- [Consolidación TPV 28-11-2026](TPV-PROJECT-CONSOLIDATION-2026-11-28.md): estado integrado/parcial/pendiente, evidencias CI, snapshot Wix, prioridades y runbook de ejecución.
- [RELEASE-READINESS](RELEASE-READINESS.md): gates por contexto y condiciones GO.
- [Checklist de tareas pendientes para despliegue](DEPLOYMENT-PENDING-CHECKLIST.md): prioridades pendientes consolidadas y gates de aceptación; el detalle TPV continúa en su checklist específico.
- [Checklist de correcciones rápidas](QUICK-FIXES-CHECKLIST.md): 6 correcciones de código bajo riesgo, verificadas contra `main`; no acredita aceptación Runtime.
- [Auditoría individual de issues abiertas — 03-12-2026](audits/2026-12-03-open-issues-deployment-audit.md): estado, evidencia y acción siguiente para las 22 issues del corte.
- [Baseline Wix QA read-only — 03-12-2026](audits/2026-12-03-wix-readonly-qa-baseline.md): CMS, Bookings, Orders, caja, automatizaciones y límites de la consulta.
- [Auditoría de frontera temporal TPV 2027](audits/2026-12-03-tpv-date-boundary-audit.md): brecha transversal pendiente antes de producción 2027.
- [Contrato de conciliación de sesión TPV](audits/2026-12-03-tpv-session-reconciliation-contract.md): cálculo en céntimos, devoluciones, movimientos y límites de aceptación.
- [Política de autorización de escrituras Runtime TPV](audits/2026-12-03-runtime-write-gate-policy.md): gates de QA, escrituras sintéticas y protección de efectos externos.
- [ESQUEMA_CMS](ESQUEMA_CMS.md): esquema físico Wix y lectura CMS; snapshot 27-11-2026, no live.
- [Dossier operativo maestro — Capa Externa](architecture/CAPA-EXTERNA-MASTER-DOSSIER.md): punto de entrada para configurar SharePoint, gestoría, PGC, correspondencia entre capas, informes derivados, herramientas AEAT, seguridad y plan de puesta en marcha.
- [Dossier técnico Capa 3 — registro externo](architecture/CAPA3-REGISTRO-EXTERNO-DOSSIER.md): detalle de contrato de exportación, arquitectura backend, transporte e historial de decisiones.
- [VERI*FACTU y QR tributario — dossier de implementación](architecture/VERIFACTU-QR-IMPLEMENTATION-DOSSIER.md): normativa BOE/AEAT vigente, plazo actualizado, facturas/tickets, modalidades SIF, QR, remisión XML, incidencias, arquitectura Wix/Velo y plan de pruebas.
- [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md): política y localización de documentos históricos.

## Código y ejecución

- [Backend general](../src/backend/README.md): WebMethods, permisos, Wix Data, hooks, eventos y jobs.
- [Backend TPV](../src/backend/tpv/README.md): módulos, colecciones y contratos TPV.
- [Plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md): pruebas Wix aisladas y criterios de aceptación.

## Evidencia y auditorías

- [Remediación bootstrap singleton TPV — 28-11-2026](audits/2026-11-28-tpv-caja-singleton-bootstrap.md).
- [TPV offline: resultados pendientes y capacidad Ticket Z — 28-11-2026](audits/2026-11-28-tpv-offline-capability-remediation.md).
- [Alineación especificación TPV ↔ código — 02-12-2026](audits/2026-12-02-tpv-spec-code-alignment.md): matriz requisito/implementación, cambios PR #874–#883, pruebas CI y gaps Runtime/fiscalidad.
- [Actualización TPV y verificación online — 03-12-2026](audits/2026-12-03-tpv-runtime-and-widget-update.md): correcciones de handshake/UX, contratos focalizados y límites de la comprobación pública; Runtime autenticado sigue pendiente.

- [Auditoría de persistencia operativa — 28-11-2026](audits/2026-11-28-operational-persistence-audit.md): lectura Wix de colecciones propias, conciliación Bookings/eCommerce y brechas de persistencia por dominio.
- [Remediación P0 TPV ledger / cierre Z — 28-11-2026](audits/2026-11-28-p0-tpv-ledger-zclosing-remediation.md): aislamiento de lectores fiscales, conservación de contadores compartidos y estado del cierre Z.

- [Verificación del sitio y capas — 27-11-2026](audits/2026-11-27-current-site-layer-verification.md).
- [Auditoría integral de colecciones CMS — 27-11-2026](audits/2026-11-27-full-cms-collections-audit.md).
- [Aceptación MVP read-only — 27-11-2026](audits/2026-11-27-mvp-runtime-readonly-acceptance.md).
- [Alineación widget TPV / acciones — 27-11-2026](audits/2026-11-27-tpv-widget-action-alignment.md).
- [Auditoría Capa 0 — 28-11-2026](audits/2026-11-27-capa0-hardening.md): correcciones integradas y deuda pendiente; el nombre del archivo conserva la fecha original.
- [Conciliación de bugs Capa 0 — 28-11-2026](audits/2026-11-28-capa0-bug-reconciliation.md): hallazgos BUG-001…020 y resultados integrados en PR #670.
- [Propagación de errores Staff/Members/DAL — PR #675](audits/2026-11-28-capa0-provider-error-propagation.md): cambios integrados y CI offline PASS.
- [Hardening Capa 0 posterior a PR #675 — PR #679](audits/2026-11-28-capa0-post-675-hardening.md): sort Wix estricto, redacción ampliada, metadatos JSON-safe y bookingType canónico; 91 suites / 816 tests PASS en el SHA correctivo.
- [Preparación export Capa 3 — PR #641](audits/2026-11-27-capa3-export-preparation.md): contrato JSON y preparación backend; no acredita transporte SharePoint.
- [Secretos, importes y configuración Capa 0](audits/2026-11-28-capa0-secrets-money-config.md): errores de secretos, validación monetaria y constantes canónicas.
- [Contrato transactionId fiscal — 27-11-2026](qa/2026-11-27-p0-fiscal-transaction-contract.md).
- [Corrección SSOT escritores fiscales append-only — 28-11-2026](qa/2026-11-28-fiscal-writer-append-only-ssot.md): elimina la interpretación errónea de un bloqueo normativo global; diferencia append-only de prerequisitos reales de configuración.
- [Contrato de errores TPV — 27-11-2026](qa/2026-11-27-tpv-actionable-error-contract.md).
- [ADR transporte HtmlComponent — 26-11-2026](architecture/ADR-2026-11-26-WIX-HTMLCOMPONENT-TRANSPORT.md).

## Archivo histórico

- [Índice histórico de noviembre 2026](archive/2026-11/README.md).
- [Revisión documento a documento del archivo — 28-11-2026](archive/2026-11/ARCHIVE-REVIEW-2026-11-28.md): inventario de 161 documentos, clasificación y supersedencias.
- [Dossier consolidado histórico](archive/2026-11/DOSSIER CONSOLIDADO.txt).
- [Dossier de flujos Capa 1–3](archive/2026-11/reference/DOSSIER-FLUJOS-CAPA-1-A-CAPA-3.md).
- [Base de conocimiento histórica](archive/2026-11/PROJECT-KNOWLEDGE-BASE.md).
- [Decision log](archive/2026-11/DECISION-LOG.md).
- [Directriz de desarrollo 20-11-2026](archive/2026-11/PROJECT-OWNER-DIRECTIVE-2026-11-20.md).

Los informes, snapshots, ADRs, handoffs y QA anteriores se conservan bajo `docs/archive/2026-11/`. No se cargan todos por defecto; consultar el índice histórico y recuperar solo el documento pertinente.

## Mantenimiento

- STATE-NOW se actualiza cuando cambia estado/evidencia.
- PROJECT-CANON se modifica solo al cambiar una decisión/invariante aprobada.
- TPV-UNIFIED-FLOW y ESQUEMA_CMS se modifican solo cuando cambia su contrato o se obtiene un nuevo read-back.
- AI-ENTRYPOINT y AI-INDEX orientan la recuperación; no sustituyen fuentes técnicas.
- No duplicar resúmenes ni copiar snapshots/CI completos en múltiples documentos.
- Los históricos se conservan para trazabilidad; marcar claramente lo supersedido y enlazar su sustituto.
