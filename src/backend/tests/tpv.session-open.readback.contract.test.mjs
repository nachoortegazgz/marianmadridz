import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("SESSION_OPEN confirms session, physical movement and audit by read-back", async () => {
    const source = await readFile(new URL("../tpv/tpvCaja.web.js", import.meta.url), "utf8");
    const start = source.indexOf("export const abrirSesionCaja");
    const end = source.indexOf("\n);", start);
    assert.notEqual(start, -1, "SESSION_OPEN web method must exist");
    assert.notEqual(end, -1, "SESSION_OPEN web method must close");
    const block = source.slice(start, end);

    assert.match(block, /await initializeTpvCaja\(traceId\)/);
    assert.match(block, /await withTpvSessionLock\(sessionId, traceId/);
    assert.match(block, /queryTpvRecords\(TPV_COLLECTIONS\.SESIONES_CAJA, wql\.eq\("sessionId", sessionId\)\)/);
    assert.match(block, /queryTpvRecords\(TPV_COLLECTIONS\.MOVIMIENTOS_CAJA, wql\.eq\("sessionId", sessionId\)\)/);
    assert.match(block, /queryTpvRecords\(TPV_COLLECTIONS\.AUDITORIA, wql\.eq\("entityId", sessionId\)\)/);
    assert.match(block, /readTpvCajaSnapshot\(\)/);
    assert.match(block, /cashierSnapshot\?\.projectionStatus === "CANONICAL"/);
    assert.match(block, /cashierSnapshot\?\.cashRegisterStatus === OPERATIONAL_CASH_STATUS\.OPEN/);
    assert.match(block, /record\?\.status === "ABIERTA"/);
    assert.match(block, /record\?\.idempotencyKey === idempotencyKey \+ ":MOVEMENT"/);
    assert.match(block, /record\?\.dedupeKey === idempotencyKey \+ ":AUDIT"/);
    assert.doesNotMatch(block, /record\?\._id === idempotencyKey/);
    assert.doesNotMatch(block, /record\?\._id === idempotencyKey \+ ":MOVEMENT"/);
    assert.doesNotMatch(block, /record\?\._id === idempotencyKey \+ ":AUDIT"/);
    assert.match(block, /TPV_SESSION_OPEN_READBACK_INCOMPLETE/);
    assert.match(block, /!persistedSession \|\| !persistedMovement \|\| !persistedAudit/);
});
