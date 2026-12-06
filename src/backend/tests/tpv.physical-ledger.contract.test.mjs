import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { assertMovimientosCajaRequiredFields } from "../validation.js";
import { TPV_LEDGER_SOURCE, TPV_RUNTIME_POLICY } from "../internalConfig.js";

function physicalMovement(overrides = {}) {
    return {
        recordSource: TPV_LEDGER_SOURCE,
        movementType: "TPV_CASH_MOVEMENT",
        transactionId: "TPV-MOVEMENT-OPEN-001",
        previousRecordHash: "a".repeat(64),
        schemaVersion: String(TPV_RUNTIME_POLICY.SCHEMA_VERSION),
        traceId: "TPV:site:session",
        paymentMethod: "EFECTIVO",
        channelType: "PRESENCIAL",
        operationDescription: "Apertura de caja",
        staffResourceId: null,
        amount: 0,
        totalAmount: 0,
        taxBase: 0,
        taxAmount: 0,
        sequenceNumber: 1,
        recordTimestamp: new Date("2026-12-02T18:00:00.000Z"),
        fiscalPeriod: "2026-12",
        hash: "b".repeat(64),
        payloadFiscal: {
            sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
            siteId: TPV_RUNTIME_POLICY.SITE_ID,
            ledgerVersion: TPV_RUNTIME_POLICY.LEDGER_VERSION,
            sessionId: "TPV-SESSION-20261202",
            logicalCollection: "MOVIMIENTOS_CAJA",
            idempotencyKey: "SESSION_OPEN:20261202:MOVEMENT",
            requestFingerprint: "c".repeat(64),
        },
        ...overrides,
    };
}

test("TPV physical movements require a Madrid fiscal period but no invented invoice fields", () => {
    const record = physicalMovement();
    assert.equal(assertMovimientosCajaRequiredFields(record), true);
    assert.equal(Object.hasOwn(record, "numSerieFactura"), false);
    assert.equal(Object.hasOwn(record, "tipoFactura"), false);
    assert.equal(Object.hasOwn(record, "fechaExpedicionFactura"), false);
    assert.equal(Object.hasOwn(record, "tipoImpositivo"), false);
});

test("TPV physical movements allow an unassigned staff resource without inventing an ID", () => {
    assert.equal(assertMovimientosCajaRequiredFields(physicalMovement({ staffResourceId: null })), true);
    assert.throws(
        () => assertMovimientosCajaRequiredFields(physicalMovement({ staffResourceId: "" })),
        /staffResourceId must be null or non-empty TEXT/
    );
});

test("TPV ledger writer persists absent staffResourceId as null", async () => {
    const source = await readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8");
    assert.match(source, /staffResourceId:\s*record\.operatorResourceId\s*\|\|\s*null/);
});

test("TPV physical movements reject missing or malformed fiscalPeriod", () => {
    assert.throws(
        () => assertMovimientosCajaRequiredFields(physicalMovement({ fiscalPeriod: undefined })),
        /fiscalPeriod must be YYYY-MM/
    );
    assert.throws(
        () => assertMovimientosCajaRequiredFields(physicalMovement({ fiscalPeriod: "2026-13" })),
        /fiscalPeriod must be YYYY-MM/
    );
});
