import test from "node:test";
import assert from "node:assert/strict";
import { createRawSourceReconcileHandler } from "../exports/rawSourceReconcile.js";

const SECRET = "a-long-server-side-test-token";
const row = {
    recordType: "RAW_SOURCE_EVENT",
    eventId: "event-001",
    eventKey: "6:WIX_V2|8:bookings|9:event-001|1:7",
    sourceDomain: "bookings",
    deliveryStatus: "DELIVERED",
    contentChecksum: "a".repeat(64),
    relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/2026/12",
    fileName: "booking_CANCELLED_event-001.json",
    occurredAt: new Date("2026-12-17T10:00:00.000Z"),
    deliveredAt: null,
    serialized: "{\"contactDetails\":{\"email\":\"private@example.invalid\"}}",
    contactDetails: { email: "private@example.invalid" },
    payload: { email: "private@example.invalid" },
};

function request({ headers = {}, query = { version: "1" }, method = "GET", path = [] } = {}) {
    return { headers, query, method, path };
}

function handler({ rows = [row], compare } = {}) {
    const calls = [];
    const instance = createRawSourceReconcileHandler({
        readSecret: async (name) => {
            assert.equal(name, "MM_RAW_RECONCILE_API_TOKEN");
            return SECRET;
        },
        compare: compare || ((provided, expected) => provided === expected),
        query: async (args) => {
            calls.push(args);
            if (calls.length === 1) {
                return {
                    items: rows,
                    totalCount: rows.length,
                    hasNext: false,
                };
            }
            return {
                items: rows.map((item) => ({
                    recordType: "RAW_SOURCE_DELIVERY_RECEIPT",
                    eventKey: item.eventKey,
                    deliveredAt: new Date("2026-12-17T10:01:00.000Z"),
                    deliveryStatus: "DELIVERED",
                    transportItemId: "sharepoint-item-id",
                })),
                totalCount: rows.length,
                hasNext: false,
            };
        },
    });
    return { instance, calls };
}

test("PA-02 returns 401 when no reconciliation token is supplied", async () => {
    const { instance, calls } = handler();
    const result = await instance(request());
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: "UNAUTHORIZED" });
    assert.equal(calls.length, 0);
});

test("PA-02 returns 403 for malformed or invalid bearer credentials", async () => {
    const { instance, calls } = handler();
    const malformed = await instance(request({ headers: { authorization: "Basic invalid" } }));
    const invalid = await instance(request({ headers: { authorization: "Bearer wrong-token" } }));
    assert.equal(malformed.status, 403);
    assert.equal(invalid.status, 403);
    assert.equal(calls.length, 0);
});

test("PA-02 supports x-mm-reconcile-token and a versioned path", async () => {
    const { instance, calls } = handler();
    const result = await instance(request({
        headers: { "x-mm-reconcile-token": SECRET },
        query: { limit: "25" },
        path: ["v1"],
    }));
    assert.equal(result.status, 200);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].consistency.consistentRead, true);
    assert.equal(calls[1].consistency.consistentRead, true);
});

test("PA-02 rejects pagination limits above 100 before querying", async () => {
    const { instance, calls } = handler();
    const result = await instance(request({
        headers: { "x-mm-reconcile-token": SECRET },
        query: { version: "1", limit: "101" },
    }));
    assert.equal(result.status, 400);
    assert.equal(calls.length, 0);
});

test("PA-02 bounds accepted page size and applies eventKey, domain and after filters", async () => {
    const { instance, calls } = handler();
    const result = await instance(request({
        headers: { authorization: "Bearer " + SECRET },
        query: {
            version: "v1",
            limit: "100",
            offset: "20",
            eventKey: row.eventKey,
            domain: "bookings",
            after: "2026-12-01T00:00:00.000Z",
        },
    }));
    assert.equal(result.status, 200);
    assert.equal(calls[0].limit, 100);
    assert.equal(calls[0].offset, 20);
    assert.equal(calls[0].consistency.consistentRead, true);
    assert.equal(calls[1].limit, 1);
});

test("PA-02 response is strictly minimized and excludes serialized and PII fields", async () => {
    const { instance } = handler();
    const result = await instance(request({
        headers: { "x-mm-reconcile-token": SECRET },
    }));
    assert.equal(result.status, 200);
    assert.deepEqual(Object.keys(result.body.items[0]).sort(), [
        "contentChecksum", "deliveredAt", "deliveryStatus", "eventId",
        "eventKey", "fileName", "occurredAt", "relativePath", "sourceDomain",
    ].sort());
    const body = JSON.stringify(result.body);
    assert.equal(body.includes("serialized"), false);
    assert.equal(body.includes("contactDetails"), false);
    assert.equal(body.includes("private@example.invalid"), false);
    assert.equal(result.body.items[0].deliveryStatus, "DELIVERED");
    assert.equal(result.body.items[0].deliveredAt, "2026-12-17T10:01:00.000Z");
});

test("PA-02 exposes only GET and requires an explicit API version", async () => {
    const { instance, calls } = handler();
    const nonGet = await instance(request({
        method: "POST",
        headers: { "x-mm-reconcile-token": SECRET },
    }));
    const noVersion = await instance(request({
        query: {},
        headers: { "x-mm-reconcile-token": SECRET },
    }));
    assert.equal(nonGet.status, 405);
    assert.equal(noVersion.status, 400);
    assert.equal(calls.length, 0);
});
