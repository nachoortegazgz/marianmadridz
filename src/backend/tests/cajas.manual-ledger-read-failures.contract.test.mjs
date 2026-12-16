import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("C0-CASH-RECOVERY-01 compensation insertion fails closed when read-back is uncertain", async () => {
    const source = await readFile(new URL("../cajas.web.js", import.meta.url), "utf8");

    const queueStart = source.indexOf("async function _queueCompensation(");
    const queueEnd = source.indexOf("\nfunction _formatAEATDateTimeMadrid", queueStart);
    assert.ok(queueStart >= 0 && queueEnd > queueStart);
    const queue = source.slice(queueStart, queueEnd);
    assert.match(queue, /COMPENSATION_RESULT_UNKNOWN/);
    assert.match(queue, /insertError: insertError\?\.message/);
    assert.match(queue, /readError: readError\?\.message/);
    assert.match(queue, /dalGet\(CONTROL_OPERATIVO_COL, record\._id, "strong"\)/);
    assert.doesNotMatch(queue, /dalGet\(CONTROL_OPERATIVO_COL, record\._id, "strong"\)\.catch\(/);
});

test("C0-CASH-LEGACY-RETIREMENT-01 old writer internals are absent and compatibility APIs fail closed", async () => {
    const source = await readFile(new URL("../cajas.web.js", import.meta.url), "utf8");
    assert.doesNotMatch(source, /_registerManualTransactionInternal|_matchesManualTransactionReplay|_computeSignature|_generateVerificationQR|_getLastMovement|_assertPeriodNotClosed/);
    assert.match(source, /function _legacyFiscalWriterDisabled\(traceId\)/);
    assert.match(source, /LEGACY_FISCAL_WRITES_DISABLED/);
    assert.match(source, /export async function registerBookingPayment\(\.\.\.args\)/);
});
