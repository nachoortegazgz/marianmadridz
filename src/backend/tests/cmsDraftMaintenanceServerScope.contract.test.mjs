import test from "node:test";
import assert from "node:assert/strict";
import {
    authorizeCmsDraftHook,
    withDraftServerMaintenanceScope,
    resolveCmsDraftMaintenanceMode,
    CMS_MAINTENANCE_MODE,
} from "../cmsDraftMaintenancePolicy.js";

const collectionName = "MovimientosCaja";
const itemId = "draft-test-item-1403";

test("CMS-DRAFT-SERVER-SCOPE-01 consumes one exact elevated hook scope", async () => {
    assert.equal(resolveCmsDraftMaintenanceMode(), CMS_MAINTENANCE_MODE.DRAFT);
    await withDraftServerMaintenanceScope({
        collectionName, operation: "UPDATE", itemId,
        traceId: "trace-cms-scope-01", authorizedBy: "MarianManager",
    }, async () => {
        await assert.rejects(() => withDraftServerMaintenanceScope({
            collectionName, operation: "UPDATE", itemId,
            traceId: "trace-cms-scope-concurrent", authorizedBy: "MarianManager",
        }, async () => true), /CMS_DRAFT_SERVER_SCOPE_BUSY/);
        assert.equal((await authorizeCmsDraftHook({
            collectionName, operation: "UPDATE", itemId, context: {},
        })).allowed, true);
        assert.equal((await authorizeCmsDraftHook({
            collectionName, operation: "UPDATE", itemId: "other-id", context: {},
        })).allowed, false);
        assert.equal((await authorizeCmsDraftHook({
            collectionName, operation: "REMOVE", itemId, context: {},
        })).allowed, false);
        assert.equal((await authorizeCmsDraftHook({
            collectionName, operation: "UPDATE", itemId, context: {},
        })).allowed, true, "the same operation scope remains visible across hook execution");
    });
    assert.equal((await authorizeCmsDraftHook({
        collectionName, operation: "UPDATE", itemId, context: {},
    })).allowed, false, "scope is removed after callback");
});

test("CMS-DRAFT-SERVER-SCOPE-02 clears scope on failure and refuses Wix App collections", async () => {
    await assert.rejects(() => withDraftServerMaintenanceScope({
        collectionName, operation: "REMOVE", itemId,
        traceId: "trace-cms-scope-02", authorizedBy: "MarianManager",
    }, async () => {
        assert.equal((await authorizeCmsDraftHook({
            collectionName, operation: "REMOVE", itemId, context: {},
        })).allowed, true);
        throw new Error("expected test failure");
    }), /expected test failure/);
    assert.equal((await authorizeCmsDraftHook({
        collectionName, operation: "REMOVE", itemId, context: {},
    })).allowed, false);
    await assert.rejects(() => withDraftServerMaintenanceScope({
        collectionName: "Bookings/Bookings", operation: "REMOVE", itemId,
        traceId: "trace-cms-scope-03", authorizedBy: "MarianManager",
    }, async () => true), /CMS_DRAFT_SERVER_SCOPE_LOCKED/);
});

test("CMS-DRAFT-SERVER-SCOPE-03 never grants a scope to a non-manager or invalid operation", async () => {
    await assert.rejects(() => withDraftServerMaintenanceScope({
        collectionName, operation: "REMOVE", itemId,
        traceId: "trace-cms-scope-04", authorizedBy: "Staff",
    }, async () => true), /CMS_DRAFT_SERVER_SCOPE_DENIED/);
    await assert.rejects(() => withDraftServerMaintenanceScope({
        collectionName, operation: "BULK_REMOVE", itemId,
        traceId: "trace-cms-scope-05", authorizedBy: "MarianManager",
    }, async () => true), /CMS_DRAFT_SERVER_SCOPE_OPERATION_INVALID/);
});
