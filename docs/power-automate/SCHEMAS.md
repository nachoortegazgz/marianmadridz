# Esquema mínimo de listas técnicas SharePoint

**Estado de existencia (read-back Graph, 2026-12-17):** las cuatro listas descritas abajo existen como listas del sitio `MarianMadridCumplimiento`, fuera de la biblioteca `MarianMadrid_RegistroFiscal`. La consulta GET devolvió cero elementos en cada lista. La existencia no certifica que las columnas, tipos, opciones, unicidad, índices, permisos efectivos o retención coincidan con este diseño; esos contratos siguen pendientes de inspección de columnas y ACL.

Tipos indicados según columnas SharePoint. Conservar los nombres internos simples (sin espacios ni acentos). Añadir Title si SharePoint lo exige, pero no usarlo como clave primaria.

## 1. MM_IntegrationEvents

| Columna | Tipo | Obligatoria | Uso |
|---|---|---:|---|
| Title | Texto | Sí | Etiqueta técnica breve, p. ej. `SP:<itemId>` |
| ObservationKey | Texto, valores únicos | Sí | Clave idempotente `<driveId>:<itemId>` |
| DriveId | Texto | Sí | Identidad del drive |
| ItemId | Texto | Sí | Identidad del elemento |
| FileName | Texto | Sí | Nombre de archivo, no contenido |
| RelativePath | Texto multilínea | Sí | Ruta relativa observada |
| FileSize | Número | Sí | Bytes observados |
| ETag | Texto | No | Versión SharePoint |
| SharePointCreatedAt | Fecha/hora | Sí | Timestamp SharePoint, no equivale a occurredAt |
| Domain | Elección | Sí | bookings, orders, payments, tpv, cash, refunds, invoices, documents, inventory, labor, rejected |
| RouteStatus | Elección | Sí | ALLOWED, REJECTED, PATH_PERIOD_UNVERIFIED |
| ObservationStatus | Elección | Sí | OBSERVED, DUPLICATE, ERROR |
| ErrorCode | Texto | No | Código minimizado |
| FlowRunId | Texto | No | Correlación técnica |
| ObservedAt | Fecha/hora | Sí | Momento de observación del flujo |

**Unicidad:** activar valores únicos en `ObservationKey`. No indexar datos personales (no deben existir).

## 2. MM_IntegrationReconciliation

| Columna | Tipo | Obligatoria | Uso |
|---|---|---:|---|
| Title | Texto | Sí | Identificador legible |
| ReconciliationKey | Texto único | Sí | `ObservationKey + ETag` |
| ObservationKey | Texto | Sí | Referencia a MM_IntegrationEvents |
| ItemId | Texto | Sí | ID del elemento |
| RelativePath | Texto multilínea | Sí | Ruta observada |
| Result | Elección | Sí | SHAREPOINT_OBSERVATION_ONLY, MATCHED, MISSING_IN_SHAREPOINT, PATH_MISMATCH, ITEM_MISMATCH, INCOMPLETE_EVIDENCE |
| WixEvidenceAvailable | Sí/No | Sí | Debe ser No hasta que endpoint Wix GET-only esté aprobado |
| DetailsCode | Texto | No | Código técnico, nunca payload |
| CheckedAt | Fecha/hora | Sí | Momento de comprobación |

No utilizar `MATCHED` hasta disponer de evidencia Wix autenticada y compararla realmente.

## 3. MM_IntegrationDeadLetter

| Columna | Tipo | Obligatoria | Uso |
|---|---|---:|---|
| Title | Texto | Sí | Etiqueta técnica |
| DeadLetterKey | Texto único | Sí | Clave determinista de deduplicación |
| FlowName | Texto | Sí | PA-01..PA-05 |
| FlowRunId | Texto | Sí | Run ID |
| ObservationKey | Texto | No | Clave técnica de observación |
| ItemId | Texto | No | ID de elemento SharePoint |
| FailureStage | Texto | Sí | Trigger, route-validation, list-write, reconcile, document-verify |
| ErrorCode | Texto | Sí | Código controlado |
| RetryCount | Número | Sí | Recuento técnico |
| Status | Elección | Sí | OPEN, TRIAGED, RESOLVED |
| CreatedAt | Fecha/hora | Sí | Fecha de registro |

No guardar `Error.message` completo si puede contener datos sensibles; usar códigos controlados.

## 4. MM_IntegrationHealth

| Columna | Tipo | Obligatoria | Uso |
|---|---|---:|---|
| Title | Texto | Sí | Etiqueta de ventana |
| HealthKey | Texto único | Sí | `<flowName>:<windowStart>` |
| FlowName | Texto | Sí | Nombre del flujo |
| WindowStart | Fecha/hora | Sí | Inicio de ventana |
| WindowEnd | Fecha/hora | Sí | Fin de ventana |
| ObservedCount | Número | Sí | Total agregado |
| ErrorCount | Número | Sí | Total agregado |
| OpenDeadLetterCount | Número | Sí | Total agregado |
| HealthStatus | Elección | Sí | OK, WARNING, ERROR, INCOMPLETE |
| CheckedAt | Fecha/hora | Sí | Momento de cálculo |

## Estado de verificación y permisos

- Existencia de las cuatro listas: verificada por Microsoft Graph GET.
- Recuento observado: 0 elementos en cada lista (`MM_IntegrationEvents`, `MM_IntegrationReconciliation`, `MM_IntegrationDeadLetter`, `MM_IntegrationHealth`).
- Esquema físico de columnas y restricciones: NO VERIFICADO en este read-back.
- Flujos Power Automate PA-01..PA-05: no se acredita despliegue ni ejecución.

## Permisos

- PA: lectura de metadatos de la biblioteca canónica.
- PA: crear/leer elementos únicamente en las listas técnicas necesarias.
- No conceder permisos de edición de archivos/carpetas RAW.
- No ampliar permisos Graph de la aplicación Wix para que Power Automate funcione.
- Revisar permisos efectivos y conexiones antes de activar.


## Fase 3B - Power Automate observation-only and Teams Workflows (Standard)

### PA-01..PA-05 execution boundary

PA-01 through PA-05 are specified as `SHAREPOINT_OBSERVATION_ONLY`: their source trigger is a native SharePoint event (created/modified file or item, as appropriate), followed by path validation and writes only to the technical `MM_Integration*` lists. They must not call Wix, Graph HTTP actions, arbitrary HTTP endpoints, or premium HTTP connectors; they must not edit, move, delete, or upload RAW files. A reconciliation result must remain `SHAREPOINT_OBSERVATION_ONLY` or `INCOMPLETE_EVIDENCE` until authenticated Wix read-only evidence is separately approved and compared. This is a design constraint, not evidence that five flows are deployed or enabled.

### Teams Workflows incoming alert payload (Standard)

The incoming webhook contract is deliberately small and contains no customer, employee, invoice, tax-ID, payment-card, or file-content data. The Workflow trigger accepts this JSON; the flow formats a Teams Adaptive Card using standard Teams actions. Do not use the Premium HTTP action or an HTTP action to call external services.

Required JSON fields:
- `schemaVersion`: fixed string `1.0`.
- `alertType`: `RECONCILIATION_DISCREPANCY` or `DEADLETTER_OPENED`.
- `severity`: `WARNING` or `ERROR`.
- `occurredAtUtc`: ISO-8601 UTC timestamp.
- `environment`: fixed string `TEST_EXTERNAL`.
- `flowName`: one of `PA-01`..`PA-05`.
- `flowRunId`: Power Automate run identifier.
- `observationKey`: technical SharePoint observation key; optional for a dead-letter without an observation.
- `itemId`: SharePoint item identifier; optional if unavailable.
- `relativePath`: normalized path, never a download URL.
- `result`: one of `PATH_MISMATCH`, `ITEM_MISMATCH`, `MISSING_IN_SHAREPOINT`, `INCOMPLETE_EVIDENCE`, `SHAREPOINT_OBSERVATION_ONLY`.
- `errorCode`: controlled code, no raw exception text.
- `retryCount`: non-negative integer.
- `traceId`: technical correlation ID.

Example payload:
```json
{
  "schemaVersion": "1.0",
  "alertType": "RECONCILIATION_DISCREPANCY",
  "severity": "WARNING",
  "occurredAtUtc": "2026-12-28T12:00:00Z",
  "environment": "TEST_EXTERNAL",
  "flowName": "PA-04",
  "flowRunId": "08585293847562000123456789000CU00",
  "observationKey": "drive-id:item-id",
  "itemId": "item-id",
  "relativePath": "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/2026/12",
  "result": "INCOMPLETE_EVIDENCE",
  "errorCode": "WIX_EVIDENCE_NOT_APPROVED",
  "retryCount": 0,
  "traceId": "trace-canary-001"
}
```

For `DEADLETTER_OPENED`, set `alertType` accordingly, use `severity: ERROR`, and populate `errorCode`, `retryCount`, `flowRunId`, and `traceId`; keep `observationKey`, `itemId`, and `relativePath` only when available. The Teams card should show the alert type, severity, flow, run ID, result/error code, and timestamp. Never render raw exception messages or personal data.

### Microsoft Graph path and canary handling

When constructing Graph path-based URLs, URI-encode each path segment independently and preserve `/` as the segment separator. Resolve the destination through the exact document-library `driveId` and parent folder item ID; never fall back to the site's default drive. The canary run must retain its created `driveId` and `itemId`, read back that exact item, compare SHA-256, and delete only that same item in `finally`. A canary that cannot be deleted is an incomplete run and must be reported for manual cleanup. The operator-run PowerShell canary uses delegated Microsoft Graph `Files.ReadWrite`, the least-privileged permission listed for DriveItem deletion; it is not the Wix app-only `Sites.Selected` preflight and does not prove that the Wix writer can access the library. The independent Z-closure source domain routes to the existing `03_Cierres_Z_Diarios` root. `Provision-SharePointMonthlyPartitions.ps1` must provision `2026/12` and `2027/01` under that root before read-only monthly preflight; the root alone is not sufficient. Exact cleanup uses the same `driveId`/`itemId` and an `If-Match` eTag precondition. Creating the separate `02_Documentacion_Gestoria` document library is a different Graph operation. Microsoft documents `Sites.Manage.All` as the least-privileged permission and `Sites.ReadWrite.All` as a higher application permission. The Entra audit dated 2026-12-17 already found global `Sites.ReadWrite.All` and `Sites.FullControl.All` assignments on the Wix app; this is an overbroad existing grant, not a missing permission. Do not use those global grants as an implicit workaround; library provisioning remains unexecuted and least-privilege remediation requires separate owner approval. Do not substitute a folder.

### Fase 3 readiness gates

- This Power Automate webhook is an alert-only destination; it neither runs nor replaces the canonical Wix → Graph → SharePoint writer.
- No Teams workflow URL, connection, or secret is stored in this repository.
- Do not enable the flow until the owner validates the trigger, connector licensing, recipients, and a synthetic `PRUEBA` event.
- A successful Teams post is not reconciliation evidence and does not change `RELEASE: NO-GO`.
