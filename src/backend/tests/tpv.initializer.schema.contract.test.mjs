import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("CajaActual bootstrap initializes every business field in the current CMS schema", async () => {
    const [source, core] = await Promise.all([
        readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8"),
        readFile(new URL("../tpv/tpvCajaReconciliationCore.js", import.meta.url), "utf8"),
    ]);
    const start = core.indexOf("export function buildCanonicalTpvCajaBootstrap(");
    const end = core.indexOf("\nexport function buildCanonicalUnverifiedCajaProjection", start);
    assert.ok(start >= 0 && end > start, "shared CajaActual bootstrap builder must exist");
    const builder = core.slice(start, end);
    const match = builder.match(/return \{([\s\S]*?)\n    \};/);
    assert.ok(match, "canonical bootstrap object must exist in the shared builder");
    assert.match(source, /buildCanonicalTpvCajaBootstrap\(/);

    const keys = new Set(
        [...match[1].matchAll(/^\s{8}([A-Za-z_$][\w$]*)\s*:/gm)].map((entry) => entry[1])
    );
    const expectedBusinessFields = [
        "recordTimestamp", "singletonKey", "closedAt", "closedBy",
        "cierreZReference", "openedAt", "openedBy", "operationDateHour",
        "cashRegisterStatus", "openingCashAmount", "openingCardAmount",
        "openingBizumAmount", "openingOtherAmount", "cashAmount", "cardAmount",
        "bizumAmount", "otherAmount", "cashMovementId", "lastMovementAt",
        "snapshotSource", "salesCount", "expectedCash", "countedCash", "difference",
        "differenceReason", "sequenceCounters", "ticketSequence", "lastOperationId",
        "lastOperationType", "lastOperationAmount", "lastOperationPaymentMethod",
        "lastOperationAt", "lastOperationStatus", "traceId", "posIntegrationStatus",
        "ticketSyncStatus", "orderId", "checkoutId", "paymentId", "transactionId",
        "paymentReference", "paymentStatus", "paymentMethod", "paymentBreakdown",
        "amountReceived", "changeReturned", "posPaymentStatus", "posPaymentMethod",
        "posPaymentProvider", "posAmount", "posCurrency", "posPaidAt", "ticketNumber",
        "ticketIssuedAt", "ticketType", "ticketSeries", "lineItems", "conceptOperations",
        "conceptQuantities", "customerName", "customerTaxId", "customerAddress",
        "netPrice", "discountAmount", "roundingAmount", "taxableBaseTotal", "appliedTax",
        "taxTotal", "ticketTotal", "fiscalText", "verifactuReference", "verificationQr",
        "ticketXControlReference", "contactId", "catalogItemId", "serviceId", "bookingId",
        "snapshotUpdatedAt",
    ];

    assert.deepEqual(
        expectedBusinessFields.filter((field) => !keys.has(field)),
        [],
        "the empty singleton must explicitly initialize every business field; Wix system fields are platform-generated"
    );
    assert.doesNotMatch(match[1], /recordNature\s*:/);
    assert.doesNotMatch(match[1], /ownerToken\s*:/);
    assert.match(match[1], /snapshotUpdatedAt:\s*\[\]/);
    assert.match(match[1], /sequenceCounters:\s*\{ \.\.\.sequenceCounters \}/);
    assert.match(match[1], /paymentBreakdown:\s*\{\}/);
    assert.match(match[1], /cashRegisterStatus:\s*"CERRADA"/);
    assert.match(match[1], /openingCashAmount:\s*0/);
    assert.match(match[1], /expectedCash:\s*0/);
    assert.match(match[1], /countedCash:\s*0/);
    assert.match(match[1], /difference:\s*0/);
    assert.match(match[1], /ticketSequence:\s*0/);
});
