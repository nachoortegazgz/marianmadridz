import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const cajaSource = readFileSync(
    fileURLToPath(new URL("../cajas.web.js", import.meta.url)),
    "utf8",
);

test("TPV writer appends a pending AEAT marker only after the Wix ledger insert", () => {
    assert.match(cajaSource, /import \{ appendAeatMovementPendingEvent \} from "backend\/aeatOutbox"/);
    assert.match(cajaSource, /async function _appendAeatPendingBestEffort\(/);
    const insertIndex = cajaSource.indexOf("saved = await dalInsert(MOVIMIENTOS_CAJA_COL, movement)");
    const outboxIndex = cajaSource.indexOf("_appendAeatPendingBestEffort(saved, traceId, transactionId)");
    assert.ok(insertIndex >= 0, "canonical MovimientosCaja insert must exist");
    assert.ok(outboxIndex > insertIndex, "AEAT outbox marker must follow successful ledger persistence");
    assert.match(cajaSource, /aeatOutboxStatus/);
    assert.match(cajaSource, /OUTBOX_WRITE_FAILED/);
});

test("TPV idempotent replay retries the same AEAT outbox marker", () => {
    assert.match(
        cajaSource,
        /Ledger idempotent duplicate detected[\s\S]{0,500}_appendAeatPendingBestEffort\(existingMovement, traceId, transactionId\)/,
    );
    assert.match(
        cajaSource,
        /Ledger duplicate recovered after atomic claim[\s\S]{0,500}_appendAeatPendingBestEffort\(existingMovement\.items\[0\], traceId, transactionId\)/,
    );
});
