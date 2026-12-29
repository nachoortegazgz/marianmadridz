# Integraciones — alcance y vigencia

**Revisión:** 2026-12-29.

> **M365 / SharePoint Capa Externa: FUERA DEL MVP FASE 1 — PAUSADA.** Los documentos de provisión, arquitectura, runbooks y backlog que aparecen abajo son referencia histórica/futura, no órdenes activas. No ejecutar particiones, scripts Apply, cambios ACL/Entra, creación de flujos, Graph uploads/read-back, sincronización, jobs, cron ni writers. El writer permanece `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; el job horario debe ser no-op. Para reactivar la capa se requiere cambio explícito de alcance, gates, revisión de privacidad y autorización específica.

## Fuentes de autoridad

1. [STATE-NOW](../STATE-NOW.md): estado y configuración observada.
2. [PROJECT-DIRECTIVES](../PROJECT-DIRECTIVES.md): alcance MVP, decisiones y autorizaciones.
3. [Auditoría SharePoint writer default-off — 2026-12-29](../audits/2026-12-29-sharepoint-writer-default-off.md): gate actual y validación.
4. [Verificación de capa externa — 2026-12-29](../audits/2026-12-29-sharepoint-external-layer-verification.md): evidencia histórica de solo lectura y estado del gate.

## Documentos conservados como referencia

| Documento | Estado / uso |
|---|---|
| [Dossier de ejecución M365 Default](DOSSIER-EJECUCION-M365-DEFAULT-2026-12-13.md) | Histórico. No ejecutar pasos ni comandos. |
| [Runbook operativo Wix + M365](../OPERATOR-RUNBOOK-PHASE1-WIX-M365.md) | Pausado. Su secuencia de provisión no pertenece al MVP Fase 1. |
| [Arquitectura Wix → M365](../architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) | Diseño histórico; estados de runner/cron supersedidos por default-off. |
| [Dossier Capa Externa](../architecture/CAPA-EXTERNA-DOSSIER-CONSOLIDADO-2026-12-28.md) | Decisiones de diseño del 28-12; runner/cron habilitados en código supersedidos por default-off. |
| [Mapa de ocho raíces RAW](../architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md) | Mapa de referencia histórico; no aprovisionar carpetas ni particiones. |
| [Backlog External Registry](../architecture/EXTERNAL-REGISTRY-PENDING-TASKS-2026-12-22.md) | Backlog histórico pausado; no ejecutar tareas Fase 2/3. |
| [Diseño de flujos Power Automate](../architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md) | Diseño de referencia, no autorización para crear/activar flujos. |
| [Arquitectura SharePoint](../architecture/SHAREPOINT-REAL-ARCHITECTURE.md) | Referencia técnica; no provisión ni cambios de ACL. |
| [M365 RAW backlog](../workstreams/M365-RAW-BACKLOG.md) | Pausado, fuera del alcance MVP Fase 1. |
| [SharePoint RAW QA provisioning](../operations/SHAREPOINT-RAW-QA-PROVISIONING.md) | Retirado; no reconstruir Outbox ni circuito RAW. |

## Restricciones no negociables mientras esté pausada

- No aprovisionar bibliotecas, carpetas, particiones ni destinos QA.
- No modificar ACL, Entra ID, secretos, permisos app-only ni conexiones.
- No crear, activar o despachar flujos Power Automate.
- No activar cron, writers ni sincronizaciones Graph.
- No hacer uploads, read-back ni reset de datos compartidos.
- No reconstruir `RawSourceOutbox`, dispatch, recovery, parity ni un segundo writer.
- Las auditorías históricas no autorizan acciones; prevalecen STATE-NOW y PROJECT-DIRECTIVES.

La documentación se conserva para no perder análisis, mappings y decisiones de una posible fase futura. Su presencia en el repositorio no significa que la capa esté aprobada, desplegada o dentro del alcance actual.
