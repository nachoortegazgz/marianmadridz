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
