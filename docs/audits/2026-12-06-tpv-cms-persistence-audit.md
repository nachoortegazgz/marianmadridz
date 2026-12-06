# TPV CMS persistence audit — 2026-12-06

## Scope

Offline/source audit of the TPV write path from sale intent through physical ledger, payment events, cash projection and audit evidence. No customer data, orders, payments, cash sessions or ledger items were created or changed.

## Live Wix CMS contracts read

Read through the Wix Data Collections API.

### TransaccionesTPV — revision 8

Required fields verified:
- `sessionId` TEXT
- `lineas` ARRAY
- `subtotalNeto`, `subtotalNetoMinor` NUMBER
- `impuestosTotal`, `impuestosTotalMinor` NUMBER
- `totalVenta`, `totalVentaMinor` NUMBER
- `paymentSelection` ARRAY
- `operatorId` TEXT
- `createdAt` DATETIME
- `status`, `sourceType`, `requestFingerprint`, `currency`, `traceId` TEXT
- `requiresReconciliation` BOOLEAN

`operatorResourceId` is TEXT and `required=false`. The TPV context intentionally does not assign a Wix staff resource. The backend validator previously contradicted the CMS contract by requiring a non-empty value; corrected to accept null and reject malformed non-null values.

### MovimientosCaja — revision 119

Required fields verified:
- `hash`, `transactionId`, `previousRecordHash`, `schemaVersion`, `traceId`, `movementType`, `paymentMethod`, `channelType`, `operationDescription`, `fiscalPeriod` TEXT
- `amount`, `sequenceNumber`, `totalAmount` NUMBER
- `recordTimestamp` DATETIME

`staffResourceId` is TEXT and now `required=false`. It was previously required although the TPV writer had no valid staff-resource identifier to place there. The Wix field definition was updated using Update Data Collection Field, preserving its name, type, encryption setting and plugins. The field was read back successfully at revision 119. Backend fiscal validation continues to require staff attribution for non-TPV fiscal records.

## Defects corrected in source

1. `assertTransaccionesTPVRecord()` no longer treats optional `operatorResourceId` as required.
2. `assertMovimientosCajaRequiredFields()` permits `staffResourceId=null`, rejects empty strings and invalid non-null types.
3. `_buildTpvLedgerItem()` persists an absent `staffResourceId` as null, never as an empty string or fabricated resource ID.
4. Payment events persist `saleCompleted`. `CajaActual.salesCount` now increments only on the final partial payment that leaves the order fully paid; it no longer increments once per partial tender. Refund payment events remain excluded.
5. Tests cover both nullable-resource contracts and the single-sale projection rule.

## Field mapping review

- Sale intent: all live required TransaccionesTPV fields are populated by the writer; money is stored in both major units and integer minor units, with the minor fields typed NUMBER.
- Physical ledger: all live required MovimientosCaja fields are populated by the physical writer; amounts are converted from integer minor units to EUR NUMBER fields, timestamps are Date/DATETIME, fiscal period is YYYY-MM, and the ledger envelope remains an OBJECT.
- Operator attribution: `operatorId` remains the actor identity; `operatorResourceId` / `staffResourceId` remain null when no Wix resource is assigned.
- Payment projection: each tender updates the payment-method amount; only `saleCompleted=true` increments the sale counter.
- Audit: `appendTpvAudit()` writes the required ControlOperativo identity, trace, dedupe and OBJECT payload fields.
- Cierre Z v3: its canonical evidence remains in MovimientosCaja; HistoricoCierresZ is legacy and is not the v3 writer target.

## Verification

- [Verified in Wix CMS] TransaccionesTPV required-field set and optional operatorResourceId; revision 8.
- [Verified in Wix CMS] MovimientosCaja required-field set and staffResourceId optional; revision 119 after successful read-back.
- [Verified in code] Writer/validator field mappings and new offline contract assertions.
- [Not verified] GitHub backend offline suite and ESLint for this PR: no corresponding workflow result was available at audit close; Gitleaks completed successfully.
- [Not verified] Wix Preview/Runtime, live item writes/read-back, payment provider, thermal printing and authenticated E2E.

## Change set

PR #974: https://github.com/nachoortegazgz/marianmadridz/pull/974

PR remains open and unmerged. Do not treat source corrections or CMS schema adjustment as Runtime/E2E proof.
