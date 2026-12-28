import test from "node:test";
import assert from "node:assert/strict";
import { removeById, purgeExpiredControlOperativoItem } from "backend/dataAccess";
import { BUSINESS_COLLECTIONS, CONTROL_TYPE } from "backend/internalConfig";
import { wixDataMock } from "./loader.mjs";

const COLLECTION = BUSINESS_COLLECTIONS.CONTROL_OPERATIVO;

function seedControl(controlType, id = "control-target") {
    wixDataMock._seed(COLLECTION, [{
        _id: id,
        controlType,
        dedupeKey: "operational-key",
        traceId: "trace-operational",
        status: "ACTIVE",
        ...(controlType === CONTROL_TYPE.DISPLAY_TOKEN ? {
            bookingId: "11111111-1111-4111-8111-111111111111",
            attempts: 0,
        } : {}),
        expiresAt: new Date(Date.now() + 60000),
        payload: controlType === CONTROL_TYPE.DISPLAY_TOKEN ? { maxAttempts: 3 } : {},
    }]);
}

test.beforeEach(() => wixDataMock._reset());

test("retiring a dual cache changes state and never deletes the record", async () => {
    seedControl(CONTROL_TYPE.DUAL_CACHE);
    const result = await removeById(COLLECTION, "control-target", {
        expectedControlType: CONTROL_TYPE.DUAL_CACHE,
    });
    assert.equal(result.deleted, false);
    assert.equal(result.retired, true);
    assert.equal(result.status, "INVALIDATED");
    const rows = wixDataMock._store.get(COLLECTION);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].status, "INVALIDATED");
    assert.equal(new Date(rows[0].expiresAt).getTime(), 0);
});

test("conditional retirement blocks a persisted controlType change between strong read and patch", async () => {
    seedControl(CONTROL_TYPE.DUAL_CACHE);
    wixDataMock._beforeBulkPatch = async ({ collection, ids }) => {
        const row = wixDataMock._store.get(collection).find((item) => item._id === ids[0]);
        row.controlType = CONTROL_TYPE.WEBHOOK_EVENT;
    };

    await assert.rejects(
        removeById(COLLECTION, "control-target", { expectedControlType: CONTROL_TYPE.DUAL_CACHE }),
        { code: "CMS_RETIREMENT_CONFLICT" }
    );
    const row = wixDataMock._store.get(COLLECTION)[0];
    assert.equal(row.controlType, CONTROL_TYPE.WEBHOOK_EVENT);
    assert.equal(row.status, "ACTIVE");
    assert.notEqual(new Date(row.expiresAt).getTime(), 0);
});

test("retirement verifies persisted state with a strong read-back", async () => {
    seedControl(CONTROL_TYPE.DUAL_CACHE);
    wixDataMock._afterBulkPatch = async ({ collection, ids }) => {
        const row = wixDataMock._store.get(collection).find((item) => item._id === ids[0]);
        row.status = "ACTIVE";
        row.expiresAt = null;
    };

    await assert.rejects(
        removeById(COLLECTION, "control-target", { expectedControlType: CONTROL_TYPE.DUAL_CACHE }),
        { code: "CMS_RETIREMENT_READBACK_FAILED" }
    );
});

test("retirement rejects a null expiry before issuing the conditional patch", async () => {
    seedControl(CONTROL_TYPE.DUAL_CACHE);
    wixDataMock._store.get(COLLECTION)[0].expiresAt = null;
    await assert.rejects(
        removeById(COLLECTION, "control-target", { expectedControlType: CONTROL_TYPE.DUAL_CACHE }),
        { code: "CMS_RETIREMENT_EXPIRY_REQUIRED" }
    );
    assert.equal(wixDataMock._store.get(COLLECTION)[0].status, "ACTIVE");
});


test("retiring a display token marks it consumed and never deletes it", async () => {
    seedControl(CONTROL_TYPE.DISPLAY_TOKEN);
    const result = await removeById(COLLECTION, "control-target", {
        expectedControlType: CONTROL_TYPE.DISPLAY_TOKEN,
    });
    assert.equal(result.deleted, false);
    assert.equal(result.status, "CONSUMED");
    assert.equal(wixDataMock._store.get(COLLECTION).length, 1);
});

test("retirement fails closed when persisted controlType differs", async () => {
    seedControl(CONTROL_TYPE.DISPLAY_TOKEN);
    await assert.rejects(
        removeById(COLLECTION, "control-target", { expectedControlType: CONTROL_TYPE.DUAL_CACHE }),
        { code: "CONTROL_TYPE_MISMATCH" }
    );
});

test("non-retirable records are never deleted", async () => {
    seedControl(CONTROL_TYPE.WEBHOOK_EVENT);
    await assert.rejects(
        removeById(COLLECTION, "control-target", { expectedControlType: CONTROL_TYPE.WEBHOOK_EVENT }),
        { code: "CMS_DELETE_PROHIBITED" }
    );
    assert.equal(wixDataMock._store.get(COLLECTION).length, 1);
});

test("missing records are reported explicitly", async () => {
    wixDataMock._seed(COLLECTION, []);
    await assert.rejects(
        removeById(COLLECTION, "missing-control", { expectedControlType: CONTROL_TYPE.DUAL_CACHE }),
        { code: "REMOVE_TARGET_NOT_FOUND" }
    );
});


test("physical purge removes only expired allowed ControlOperativo rows", async () => {
    const cutoff = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000);
    const old = new Date(cutoff.getTime() - 1000);
    wixDataMock._seed(COLLECTION, [{
        _id: "expired-rate-limit",
        controlType: CONTROL_TYPE.RATE_LIMIT,
        status: "ACTIVE",
        expiresAt: old,
        _updatedDate: old,
    }]);
    const result = await purgeExpiredControlOperativoItem("expired-rate-limit", CONTROL_TYPE.RATE_LIMIT, cutoff);
    assert.deepEqual(result, { _id: "expired-rate-limit", deleted: true });
    assert.equal(wixDataMock._store.get(COLLECTION).length, 0);
});

test("physical purge rejects protected ledgers, active claims, open compensations and unrelated collections", async () => {
    const cutoff = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000);
    const old = new Date(cutoff.getTime() - 1000);
    const protectedTypes = ["WEBHOOK_EVENT", "LEDGER_IDEMPOTENCY", "DEDUPE_KEY", "WEBHOOK_CLAIM", "COMPENSATION"];
    wixDataMock._seed(COLLECTION, protectedTypes.map((controlType) => ({
        _id: "protected-" + controlType,
        controlType,
        status: controlType === "COMPENSATION" ? "OPEN" : "ACTIVE",
        expiresAt: old,
        _updatedDate: old,
    })));
    for (const controlType of protectedTypes) {
        await assert.rejects(
            purgeExpiredControlOperativoItem("protected-" + controlType, controlType, cutoff),
            { code: "CONTROL_OPERATIVO_PURGE_SCOPE_INVALID" }
        );
    }
    await assert.rejects(
        purgeExpiredControlOperativoItem("protected-WEBHOOK_EVENT", "WEBHOOK_EVENT", cutoff),
        { code: "CONTROL_OPERATIVO_PURGE_SCOPE_INVALID" }
    );
    assert.equal(wixDataMock._store.get(COLLECTION).length, protectedTypes.length);
});

test("ALERT physical purge requires a terminal status and retirement age", async () => {
    const cutoff = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000);
    const old = new Date(cutoff.getTime() - 1000);
    wixDataMock._seed(COLLECTION, [{
        _id: "alert-open",
        controlType: CONTROL_TYPE.ALERT,
        status: "OPEN",
        expiresAt: old,
        _updatedDate: old,
    }]);
    await assert.rejects(
        purgeExpiredControlOperativoItem("alert-open", CONTROL_TYPE.ALERT, cutoff),
        { code: "CONTROL_OPERATIVO_PURGE_ALERT_NOT_TERMINAL" }
    );
    assert.equal(wixDataMock._store.get(COLLECTION).length, 1);
});
