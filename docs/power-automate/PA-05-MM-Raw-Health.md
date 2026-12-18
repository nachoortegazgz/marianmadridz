# PA-05 — MM-Raw-Health

**Tipo:** Instant cloud flow (Manually trigger a flow).  
**Trigger:** Manual; sin recurrence durante certificación.  
**Estado inicial:** OFF.

## Objetivo

Generar una instantánea agregada de salud a partir de las listas técnicas. No afirmar salud de Wix, Graph ni producción: solo medir observaciones PA visibles.

## Acciones

1. Trigger **Manually trigger a flow**, sin entradas.
2. **Get items — MM_IntegrationEvents**: seleccionar ObservationStatus y ObservedAt; limitar a ventana acordada.
3. **Get items — MM_IntegrationReconciliation**: seleccionar Result y CheckedAt.
4. **Get items — MM_IntegrationDeadLetter**: seleccionar Status y CreatedAt.
5. Calcular contadores agregados: ObservedCount, ErrorCount, OpenDeadLetterCount, resultados incompletos/discrepantes.
6. Determinar HealthStatus:
   - ERROR si hay dead letters OPEN o errores de flujo.
   - WARNING si hay observaciones incompletas o resultados no conciliados.
   - OK solo si no hay incidencias en el conjunto consultado.
   - INCOMPLETE si alguna lista no está disponible o el lote está truncado.
7. **Create item — MM_IntegrationHealth** con HealthKey única, ventana, contadores y CheckedAt.
8. Opcional: notificación a Teams/Outlook solo después de aprobar destinatario, conexión y contenido minimizado. No incluir nombres de archivos ni identificadores personales.

## Pruebas

- Listas vacías: INCOMPLETE (no afirmar sistema sano por falta de datos).
- Dead-letter OPEN: ERROR.
- Observaciones sin evidencia Wix: WARNING/INCOMPLETE, nunca MATCHED.
- Lote truncado o lista inaccesible: INCOMPLETE.
- Ejecución solo manual; no recurrencia ni activación automática.


## Live implementation — 2026-12-18

Created in solution `MM_RawSource_Integration`; flow ID `8634131e-c739-ced0-7ef6-632b81772396`; read-back state **Stopped**.

- Manual trigger, no recurrence or notification.
- Reads Events, Event errors, Reconciliation and OPEN DeadLetter rows (maximum 500 per query).
- Computes ObservedCount, ErrorCount, OpenDeadLetterCount and a conservative status; any reconciliation rows keep status at WARNING unless an error/dead-letter requires ERROR.
- Writes one Health snapshot using a unique timestamp-based HealthKey.
- Uses standard SharePoint solution reference `new_sharedsharepointonl-98611efe-c305-41ab-87dd-8cc2d9f2dae1` / `new_sharedsharepointonline_71791`.
- No run has been triggered. This is not a time-windowed or production health monitor; pagination/truncation beyond 500 is not yet handled.

Read-only OData query verification on 2026-12-18: `ObservationStatus eq 'ERROR'` returned 0 Events rows; `Status eq 'OPEN'` returned the existing single SIM DeadLetter row. Therefore the next manual PA-05 snapshot should report ERROR from the open simulated dead-letter; this is a simulation baseline, not a production incident. No row was created or changed.


## QA runtime test — 2026-12-18

The write action was changed to a mandatory QA namespace for this test: Title `QA-PA05 health snapshot`; HealthKey prefix `QA-PA05:`. Manual run ID: `08584039966144063934723146740CU15`. The flow was stopped immediately after invocation (stop API returned `currentState=Stopped`).

Graph read-back from the canonical `MM_IntegrationHealth` list confirmed new item ID 2 with HealthStatus `ERROR`, ObservedCount=1, ErrorCount=0 and OpenDeadLetterCount=1. The single OPEN DeadLetter is the preserved SIM baseline, not a production incident. Existing SIM Health item ID 1 was unchanged. This verifies the manual trigger → SharePoint reads → QA Health write → Graph read-back path. FlowStudio quota was exhausted before run terminal status/final state could be fetched; recheck both when access is restored.
