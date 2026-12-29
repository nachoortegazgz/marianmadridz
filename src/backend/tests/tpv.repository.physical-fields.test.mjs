import test from "node:test";
import assert from "node:assert/strict";
import { wixDataMock } from "./loader.mjs";
import { queryTpvOperationalLedgerRecords } from "../tpv/tpvRepository.js";
import {
    BUSINESS_COLLECTIONS,
    TPV_COLLECTIONS,
    TPV_EVENT_MOVEMENT_TYPES,
    TPV_RUNTIME_POLICY,
    TPV_LEDGER_SOURCE,
} from "../internalConfig.js";

function ledgerRow(id, { taxValuesNotApplicable = false } = {}) {
    const timestamp = "2026-12-28T10:00:00.000Z";
    return {
        _id: id,
        transactionId: id,
        movementType: TPV_EVENT_MOVEMENT_TYPES[TPV_COLLECTIONS.TICKET_Z],
        recordSource: TPV_LEDGER_SOURCE,
        traceId: "trace-" + id,
        sequenceNumber: 1,
        previousRecordHash: "a".repeat(64),
        hash: "b".repeat(64),
        recordTimestamp: timestamp,
        payloadFiscal: {
            logicalCollection: TPV_COLLECTIONS.TICKET_Z,
            sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
            siteId: TPV_RUNTIME_POLICY.SITE_ID,
            ledgerVersion: TPV_RUNTIME_POLICY.LEDGER_VERSION,
            schemaVersion: TPV_RUNTIME_POLICY.SCHEMA_VERSION,
            requestFingerprint: "c".repeat(64),
            sessionId: "session-physical-readers",
            ledgerRecord: {
                sessionId: "session-physical-readers",
                operationDate: "2026-12-28",
                status: "CERRADO",
                traceId: "trace-" + id,
                recordTimestamp: timestamp,
                hash: "d".repeat(64),
                NIFEmisor: "B12345674",
                NIFDestinatario: "12345678Z",
                IRPFWithholdingRate: 0.15,
                IRPFWithholdingAmount: 15,
                ...(taxValuesNotApplicable ? { taxValuesNotApplicable: true } : {}),
            },
        },
    };
}

test("TPV repository projects physical NIF/IRPF aliases and preserves non-applicable nulls", async () => {
    wixDataMock._reset();
    wixDataMock._seed(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [
        ledgerRow("TPV-Z-PHYSICAL-TAX", {}),
        ledgerRow("TPV-Z-PHYSICAL-NO-TAX", { taxValuesNotApplicable: true }),
    ]);

    const result = await queryTpvOperationalLedgerRecords({
        sessionId: "session-physical-readers",
        movementTypes: [TPV_EVENT_MOVEMENT_TYPES[TPV_COLLECTIONS.TICKET_Z]],
        limit: 10,
    });
    assert.equal(result.records.length, 2);

    const taxable = result.records.find((row) => row._id === "TPV-Z-PHYSICAL-TAX");
    const nonTaxable = result.records.find((row) => row._id === "TPV-Z-PHYSICAL-NO-TAX");
    assert.ok(taxable);
    assert.ok(nonTaxable);
    assert.equal(taxable.cmsMovementType, TPV_EVENT_MOVEMENT_TYPES[TPV_COLLECTIONS.TICKET_Z]);
    assert.equal(taxable.nifEmisor, "B12345674");
    assert.equal(taxable.nifDestinatario, "12345678Z");
    assert.equal(taxable.irpfWithholdingRate, 0.15);
    assert.equal(taxable.irpfWithholdingAmount, 15);
    assert.equal(nonTaxable.nifEmisor, "B12345674");
    assert.equal(nonTaxable.irpfWithholdingRate, null);
    assert.equal(nonTaxable.irpfWithholdingAmount, null);
});
