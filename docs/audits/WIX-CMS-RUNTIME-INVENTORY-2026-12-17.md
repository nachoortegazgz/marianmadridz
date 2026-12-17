# Wix CMS runtime inventory — 2026-12-17

## Scope and evidence

A live, read-only Wix Data API request was executed against the existing Marian Madrid site using the connected Wix account. The request returned HTTP 200 and reported **45 collections**. This document records only the collection metadata and item counts actually returned by that request; it is not a full export of all 45 schemas.

No collection, item, permission, automation, or site publication was modified.

## Fiscal collections observed

| Collection ID | Display name | Type | Revision | Field count reported | Business field keys returned |
|---|---|---:|---:|---:|---|
| `AeatFiscalLedger` | AEAT Fiscal Ledger (append-only) | NATIVE | 2 | 20 | environment, recordType, sequenceNumber, transactionId, numSerie, ledgerRecordId, previousRecordHash, recordHash, snapshotHash, payloadHash, snapshot, aeatHashFields, payloadXml, generatedAt, createdAt, traceId |
| `AeatFiscalOutbox` | AEAT Fiscal Outbox (delivery and reconciliation) | NATIVE | 2 | 29 | environment, transactionId, numSerie, ledgerRecordId, payloadHash, deliveryStatus, deliveryAttempts, retryCount, consultationStatus, createdAt, nextAttemptAt, lastAttemptAt, lastErrorCode, traceId, aeatResponseGatewayJobId, aeatResponseTransportStatus, aeatResponsePayloadHash, aeatResponseStatus, aeatResponseSummary, aeatResponseActor, aeatResponseConsultaGatewayJobId, aeatResponseConsultaTransportStatus, aeatResponseConsultaStatus, aeatResponseConsultaSummary, aeatResponseConsultaActor |

The API returned these permissions for both fiscal collections:

- Collection permissions: insert/update/remove/read = `ADMIN`.
- Data permissions: itemRead/itemInsert/itemUpdate/itemRemove = `PRIVILEGED`.

The same read-only request called the CMS item-count endpoint for each fiscal collection:

| Collection | HTTP status | Total items |
|---|---:|---:|
| `AeatFiscalLedger` | 200 | 0 |
| `AeatFiscalOutbox` | 200 | 0 |

Zero items means no records were returned by the count operation at the time of this check. It does not demonstrate a working fiscal pipeline, AEAT submission, or production readiness.

## Other operational collections observed

| Collection ID | Display name | Revision | Field count reported | Selected returned field keys |
|---|---|---:|---:|---|
| `RegistroIntegracion` | REGISTRO_INTEGRACION | 5 | 21 | eventId, eventType, sourceModule, sourceCollection, sourceItemId, occurredAt, traceId, correlationId, idempotencyKey, schemaVersion, payload, payloadHash, deliveryStatus, deliveryAttempts, nextAttemptAt, deliveredAt, lastDeliveryError |
| `MovimientosCaja` | MOVIMIENTOS_CAJA | 119 | 118 | resourceId, fixtureId, environment, recordTimestamp, cashOperationType, cashMovementType, payloadAEAT, signatureAlgorithm, hashAlgorithm, digitalSignature, generationTimestamp, transactionId, previousRecordHash, traceId, estadoEnvioAEAT, projectionStatus |
| `CajaActual` | CAJA_ACTUAL | 24 | 87 | recordNature, fixtureId, environment, singletonKey, cashRegisterStatus, openingCashAmount, cashAmount, cardAmount, bizumAmount, cashMovementId, lastOperationId, traceId, posIntegrationStatus, paymentId, transactionId, ticketNumber, verifactuReference, verificationQr |
| `RegistrosHorariosStaff` | REGISTROS_HORARIOS_STAFF | 3 | 48 | resourceId, recordNature, memberId, employeeNumber, staffName, workplaceId, recordId, laborRecordId, clockEventType, recordedAt, workDate, timeZone, clockInAt, clockOutAt, workedMinutes, recordHash, previousRecordHash, traceId |
| `ConfigRegistroJornada` | CONFIG_REGISTRO_JORNADA | 1 | 24 | configKey, timeZone, allowedClockEvents, retentionYears, appendOnly, manualAdjustmentRequiresReason, biometricsEnabled, authMethod, legalBasis, dataController, schemaVersion |

These are existing collections. This inventory does not authorize creation of duplicate AEAT, cash, labor, or integration collections.

## Reconciliation decisions

1. Keep Wix as the system of record (SSOT).
2. Keep SharePoint as the external evidence/archive layer; do not write SharePoint-derived values back into Wix.
3. Treat `AeatFiscalLedger` and `AeatFiscalOutbox` as existing Wix structures; do not create replacements.
4. Treat `RegistroIntegracion` as the existing integration event/dispatch record. Validate its runtime writers and delivery semantics before connecting an external flow.
5. Preserve `MovimientosCaja` as the shared physical cash movement collection; do not create a second cash collection.
6. Keep the existing privileged access restrictions on fiscal collections unless a separately reviewed security change is approved.
7. Do not enable fiscal, commercial, labor, notification, or external integration writes as part of this inventory.

## Explicitly not proven

- Complete schema and field-level source-to-destination mapping for all 45 collections.
- Collection hooks, backend writers, frontend callers, Wix App event triggers, or automation definitions.
- Runtime creation of ledger/outbox records.
- Graph app-only access or SharePoint upload/read-back.
- Power Automate flow definitions, connection references, owners, triggers, or actions.
- AEAT/VeriFactu legal or technical certification.
- Wix site publication or production readiness.

## Next implementation gate

Build a field-level mapping from actual Wix source collections and native process events to the eight approved SharePoint roots. For each mapping, record source collection/event, immutable source ID, event timestamp, payload/version, hash, destination route, idempotency key, retention/access classification, and test evidence. Validate the mapping read-only before enabling any writer.

**Release remains NO-GO.** Keep `RAW_SOURCE_CAPTURE_MODE=disabled`, `EXTERNAL_INTEGRATION_READ_ONLY=true`, fiscal writers disabled, and the Wix site unpublished until independent gates pass.
