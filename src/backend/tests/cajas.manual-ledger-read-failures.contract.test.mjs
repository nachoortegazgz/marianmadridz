import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("C0-CASH-RECOVERY-01 never treats claim or movement read failures as absence", async () => {
    const source = await readFile(new URL("../cajas.web.js", import.meta.url), "utf8");

    const replayStart = source.indexOf("async function _matchesManualTransactionReplay(");
    const replayEnd = source.indexOf("\nfunction validateFiscalMovementContract", replayStart);
    assert.ok(replayStart >= 0 && replayEnd > replayStart);
    const replay = source.slice(replayStart, replayEnd);
    assert.match(replay, /await dalGet\(CONTROL_OPERATIVO_COL, claimId, "strong"\);/);
    assert.doesNotMatch(replay, /\.catch\(/);

    const queueStart = source.indexOf("async function _queueCompensation(");
    const queueEnd = source.indexOf("\nasync function validateFiscalConfig", queueStart);
    assert.ok(queueStart >= 0 && queueEnd > queueStart);
    const queue = source.slice(queueStart, queueEnd);
    assert.match(queue, /COMPENSATION_RESULT_UNKNOWN/);
    assert.match(queue, /insertError: insertError\?\.message/);
    assert.match(queue, /readError: readError\?\.message/);
    assert.doesNotMatch(queue, /dalGet\(CONTROL_OPERATIVO_COL, record\._id, "strong"\)\.catch\(/);

    const claimStart = source.indexOf("} catch (claimError) {", source.indexOf("controlType: CONTROL_TYPE.LEDGER_IDEMPOTENCY"));
    const claimEnd = source.indexOf("\n        let saved;", claimStart);
    assert.ok(claimStart >= 0 && claimEnd > claimStart);
    const recovery = source.slice(claimStart, claimEnd);
    assert.doesNotMatch(recovery, /\.catch\(\(\) => \(\{ items: \[\] \}\)\)/);
    assert.match(recovery, /phase: "MOVEMENT_LOOKUP"/);
    assert.match(recovery, /phase: "CLAIM_LOOKUP"/);
    assert.match(recovery, /retainLedgerLock = true/);
    assert.match(recovery, /LEDGER_RESULT_UNKNOWN/);
    assert.match(recovery, /existingMovement\?\.items\?\.length > 1/);
    assert.match(recovery, /_matchesManualTransactionReplay\(/);
    assert.match(recovery, /TRANSACTION_ID_PAYLOAD_CONFLICT/);
    assert.match(recovery, /rollbackFiscalSequence\(ledgerLock, seq\)/);
});
