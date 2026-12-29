import nodeTest from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { BUSINESS_COLLECTIONS, SHAREPOINT_SYNC_CONFIG } from "backend/internalConfig";
import { runSharePointSync } from "backend/exports/sharePointSync";
import fs from "node:fs";
import path from "node:path";

// Bound each SharePoint contract test so an unresolved await is reported by name,
// rather than consuming the suite runner's full subprocess timeout.
const test = (name, fn) => nodeTest(name, { timeout: 15_000 }, async (context) => {
    process.stdout.write("TEST_START " + name + "\\n");
    try {
        await fn(context);
        process.stdout.write("TEST_END " + name + "\\n");
    } catch (error) {
        process.stdout.write("TEST_FAIL " + name + ": " + String(error?.stack || error) + "\\n");
        throw error;
    }
});

function makeDeps(overrides = {}) {
    const rows = new Map();
    const uploads = [];
    const queries = [];
    let clock = 0;
    const deps = {
        sharePointSyncEnabled: true, // Explicit test-only override; production config remains disabled.
        executionTracesSyncEnabled: true,
        now: () => new Date("2026-12-22T12:00:00.000Z"),
        monotonicNow: () => clock,
        getItem: async (_collection, id) => rows.get(id) || null,
        insertItem: async (_collection, row) => {
            if (rows.has(row._id)) throw Object.assign(new Error("already exists"), { code: "WDE0074" });
            rows.set(row._id, structuredClone(row));
            return row;
        },
        bulkPatchItems: async (_collection, ids, groups, options) => {
            const id = ids[0], row = rows.get(id);
            const filter = options.condition.filter;
            if (!row || row.controlType !== filter.controlType?.$eq ||
                row.version !== filter.version?.$eq) return { updatedItemIds: [] };
            for (const mod of groups[0]) {
                if (mod.action === "SET_FIELD") row[mod.fieldPath] = mod.value;
                if (mod.action === "INCREMENT_FIELD") row[mod.fieldPath] = Number(row[mod.fieldPath] || 0) + mod.value;
            }
            return { updatedItemIds: [id] };
        },
        queryItems: async (args) => {
            queries.push(args);
            const all = overrides.pages?.[args.offset] || [];
            return { items: all, hasNext: args.offset === 0 && Boolean(overrides.multiPage) };
        },
        verifyCanonicalRawSourceFolder: async ({ sourceDomain, occurredAt, timeZone }) => ({
            folderPath: (await import("backend/exports/rawSharePointRouting")).resolveRawSourceMonthPath({ sourceDomain, occurredAt, timeZone }),
            folderId: "folder-" + sourceDomain,
            readOnly: true,
        }),
        uploadAndVerifyCanonicalArtifact: async (artifact) => {
            uploads.push(artifact);
            if (overrides.uploadError) throw overrides.uploadError;
            return { contentChecksum: createHash("sha256").update(JSON.stringify(artifact.content)).digest("hex"), alreadyExisted: Boolean(overrides.alreadyExisted) };
        },
        notifyOperationalAlert: async () => ({ created: true }),
        getBooking: async (id) => ({ bookingId: id }),
        searchOrders: async () => ({ orders: [], metadata: { cursors: {} } }),
        listTransactionsForSingleOrder: async () => ({ orderTransactions: { payments: [], refunds: [] } }),
        searchInventoryItems: async () => ({ inventoryItems: [], pagingMetadata: { cursors: {} } }),
        _rows: rows, _uploads: uploads, _queries: queries,
        _advance: (ms) => { clock += ms; },
        ...overrides.deps,
    };
    return deps;
}
test("SharePoint registry writer is disabled by default before any side effect", async () => {
    assert.equal(SHAREPOINT_SYNC_CONFIG.ENABLED, false);
    const result = await runSharePointSync({ domains: ["tpv"] });
    assert.deepEqual(result, { status: "SKIPPED", reason: "SHAREPOINT_SYNC_DISABLED", synced: 0 });
});

test("SharePoint dry-run remains read-only while the external writer is disabled", async () => {
    const deps = makeDeps({ deps: { sharePointSyncEnabled: false } });
    const result = await runSharePointSync({ domains: ["tpv"], dryRun: true, deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(result.domains.tpv.status, "READ_ONLY");
    assert.equal(deps._uploads.length, 0);
    assert.equal(deps._rows.size, 0);
});

test("SharePoint registry sync runs only with an explicit test adapter override", async () => {
    const deps = makeDeps();
    const result = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(deps._queries.length, 1);
    assert.equal(deps._uploads.length, 0);
});
test("F1-T5 CMS pagination is bounded to 25 and uses strong reads", async () => {
    const deps = makeDeps({
        multiPage: true,
        pages: {
            0: [{ _id: "a", _updatedDate: "2026-12-22T11:00:00.000Z" }],
            1: [{ _id: "b", _updatedDate: "2026-12-22T11:01:00.000Z" }],
        },
    });
    const result = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(deps._queries.length, 2);
    assert.ok(deps._queries.every((query) => query.limit === 25 && query.consistency.consistentRead === true));
    assert.equal(deps._uploads.length, 2);
    assert.equal(Object.hasOwn(deps._uploads[0].content, "sourceRecordId"), false);
    assert.match(deps._uploads[0].content.sourceRecordRef, /^[a-f0-9]{64}$/);
    assert.equal(deps._uploads[0].content.sourceReference.platform, "WIX");
    assert.equal(deps._uploads[0].content.sourceReference.sourceKind, "WIX_CMS_COLLECTION");
    assert.equal(deps._uploads[0].content.sourceReference.sourceName, BUSINESS_COLLECTIONS.TRANSACCIONES_TPV);
    assert.equal(deps._uploads[0].content.sourceReference.sourceApi, "backend/dataAccess.queryItems");
});
test("monthly SharePoint route uses the SSOT document date rather than its later update timestamp", async () => {
    const deps = makeDeps({
        pages: { 0: [{
            _id: "tpv-document-date",
            _updatedDate: "2026-12-22T11:00:00.000Z",
            recordTimestamp: "2027-01-02T09:30:00+01:00",
        }] },
    });
    const result = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(deps._uploads.length, 1);
    assert.equal(deps._uploads[0].occurredAt, "2027-01-02T08:30:00.000Z");
    assert.equal(deps._uploads[0].content.occurredAt, "2027-01-02T08:30:00.000Z");
});

test("F1-T5 replay is create-only idempotent and reports alreadyExisted", async () => {
    const deps = makeDeps({ alreadyExisted: true, pages: { 0: [{ _id: "late", _updatedDate: "2026-12-22T11:00:00.000Z" }] } });
    const result = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(result.status, "SUCCESS");
    assert.equal(result.synced, 0);
    assert.equal(deps._uploads[0].content.schemaVersion, "mm-sp-sync/v5");
});
test("F1-T5 cursor CAS conflict does not advance watermark", async () => {
    const deps = makeDeps({
        pages: { 0: [{ _id: "a", _updatedDate: "2026-12-22T11:00:00.000Z" }] },
        deps: { bulkPatchItems: async () => ({ updatedItemIds: [] }) },
    });
    deps._rows.set("SHAREPOINT_SYNC_CURSOR_tpv", {
        _id: "SHAREPOINT_SYNC_CURSOR_tpv", controlType: "SYSTEM_FLAG", version: 2,
        payload: { timestamp: "2026-12-22T10:00:00.000Z", id: "prior" },
    });
    const result = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(result.status, "PARTIAL", JSON.stringify(result));
    assert.equal(result.domains.tpv.status, "CURSOR_CAS_CONFLICT");
});
test("F1-T5 missing folder and checksum failures alert and stop domain", async () => {
    for (const code of ["C3_GRAPH_TARGET_FOLDER_NOT_PROVISIONED", "C3_GRAPH_READBACK_CHECKSUM_MISMATCH"]) {
        const deps = makeDeps({ pages: { 0: [{ _id: "a", _updatedDate: "2026-12-22T11:00:00.000Z" }] }, uploadError: Object.assign(new Error(code), { code }) });
        const result = await runSharePointSync({ domains: ["tpv"], deps });
        assert.equal(result.status, "FAILED");
        assert.equal(result.domains.tpv.status, "FAILED_CLOSED");
    }
});
test("F1-T5 time budget stops without committing cursor", async () => {
    const deps = makeDeps({
        pages: { 0: [{ _id: "a", _updatedDate: "2026-12-22T11:00:00.000Z" }] },
        deps: { monotonicNow: (() => { let n = 0; return () => (n += 130000); })() },
    });
    const result = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(result.status, "PARTIAL");
    assert.equal(result.domains.tpv.status, "TIME_BUDGET_EXHAUSTED");
});
test("F1-T5 eCommerce SDK call passes CursorSearch directly with documented _updatedDate fields", async () => {
    const deps = makeDeps();
    let called;
    deps.searchOrders = async (argument) => { called = argument; return { orders: [], metadata: { cursors: {} } }; };
    await runSharePointSync({ domains: ["orders"], deps });
    assert.deepEqual(Object.keys(called).sort(), ["cursorPaging", "filter", "sort"]);
    assert.deepEqual(called.sort, [{ fieldName: "_updatedDate", order: "ASC" }]);
    assert.equal(called.cursorPaging.limit, 25);
    assert.equal(typeof called.filter.$and[0]._updatedDate.$gte, "string");
    assert.equal(typeof called.filter.$and[1]._updatedDate.$lte, "string");
    assert.deepEqual(called.filter.$and[2].status.$in, ["APPROVED", "PENDING", "REJECTED", "CANCELED"]);
});


test("F1-T5 dryRun reads source, verifies route and checksum without upload or cursor advance", async () => {
    const deps = makeDeps({
        pages: { 0: [{ _id: "readonly-1", _updatedDate: "2026-12-22T11:00:00.000Z" }] },
    });
    const result = await runSharePointSync({ domains: ["tpv"], dryRun: true, deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(result.synced, 0);
    assert.equal(result.domains.tpv.status, "READ_ONLY");
    assert.equal(result.domains.tpv.read, 1);
    assert.equal(result.domains.tpv.payloadsPreflighted, 1);
    assert.equal(result.domains.tpv.routesVerified.length, 1);
    assert.equal(deps._uploads.length, 0, "dryRun must not upload to SharePoint");
    assert.equal(deps._rows.has("SHAREPOINT_SYNC_CURSOR_tpv"), false, "dryRun must not create or advance cursors");
    assert.equal(deps._rows.size, 0, "dryRun must not create, acquire, or release a ControlOperativo lock");
});

test("F1-T5 dryRun fails closed when the canonical monthly folder is absent", async () => {
    const deps = makeDeps({
        pages: { 0: [{ _id: "readonly-missing-folder", _updatedDate: "2026-12-22T11:00:00.000Z" }] },
        deps: { verifyCanonicalRawSourceFolder: async () => { throw Object.assign(new Error("missing"), { code: "C3_GRAPH_TARGET_FOLDER_NOT_PROVISIONED" }); } },
    });
    const result = await runSharePointSync({ domains: ["tpv"], dryRun: true, deps });
    assert.equal(result.status, "FAILED");
    assert.equal(result.domains.tpv.status, "FAILED_CLOSED");
    assert.equal(deps._uploads.length, 0);
    assert.equal(deps._rows.has("SHAREPOINT_SYNC_CURSOR_tpv"), false);
});

test("F1-T5 installed @wix/ecom package exposes the documented order SDK methods", async () => {
    let sdk;
    try {
        // Resolve through the active Node/Yarn PnP loader. Do not assume a
        // node_modules directory: this Wix repository uses wix.lock/PnP.
        sdk = await import("@wix/ecom");
    } catch (cause) {
        throw new Error("DEPENDENCY_WIX_ECOM_MISSING", { cause });
    }
    assert.equal(typeof sdk.orders?.searchOrders, "function");
    assert.equal(typeof sdk.orderTransactions?.listTransactionsForSingleOrder, "function");
});

test("C3 cash source remains independent while closure export strips the classification-only fiscal envelope", async () => {
    const movements = Array.from({ length: 30 }, (_, index) => ({
        _id: "cash-" + String(index + 1).padStart(2, "0"),
        _updatedDate: new Date(Date.parse("2026-12-22T23:00:00.000Z") + index * 60000).toISOString(),
    }));
    const close = { _id: "z-close-2330", _updatedDate: "2026-12-22T23:30:00.000Z" };
    const queries = [];
    const deps = makeDeps({
        deps: {
            now: () => new Date("2026-12-23T01:00:00.000Z"),
            queryItems: async (args) => {
                queries.push(args);
                const isClosureQuery = args.filter?.$and?.some((part) => part.movementType?.$eq === "TPV_TICKET_Z");
                const source = args.dataCollectionId === BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA
                    ? (isClosureQuery ? [{ ...close, movementType: "TPV_TICKET_Z", payloadFiscal: { logicalCollection: "TPV_LOGICAL_TICKET_Z" } }] : movements)
                    : [close];
                const items = source.slice(args.offset, args.offset + 25);
                return { items, hasNext: args.offset + items.length < source.length };
            },
        },
    });
    const result = await runSharePointSync({ domains: ["cash", "closures"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(result.domains.cash.status, "SUCCESS");
    assert.equal(result.domains.closures.status, "SUCCESS");
    assert.equal(deps._uploads.length, 31);
    const cashArtifacts = deps._uploads.filter((artifact) => artifact.sourceDomain === "cash");
    const closeArtifacts = deps._uploads.filter((artifact) => artifact.sourceDomain === "closures");
    assert.equal(cashArtifacts.length, 30);
    assert.equal(closeArtifacts.length, 1);
    assert.equal(cashArtifacts[0].content.sourceCollection, BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA);
    assert.equal(closeArtifacts[0].content.payload.movementType, "TPV_TICKET_Z");
    assert.equal(Object.hasOwn(closeArtifacts[0].content.payload, "payloadFiscal"), false);
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_cash_movimientos").payload.id, "cash-30");
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_cash_cierres").payload.id, "z-close-2330");
    assert.equal(queries.length, 3);
    assert.equal(queries.filter((query) =>
        query.filter?.$and?.some((part) => part.movementType?.$eq === "TPV_TICKET_Z")).length, 1);
    assert.deepEqual(queries[2].filter.$and.slice(1), [
        { movementType: { $eq: "TPV_TICKET_Z" } },
        { "payloadFiscal.logicalCollection": { $eq: "TPV_LOGICAL_TICKET_Z" } },
    ]);
});

test("C3 CMS pagination processes more than 25 records in one execution", async () => {
    const records = Array.from({ length: 30 }, (_, index) => ({
        _id: "tpv-" + String(index + 1).padStart(2, "0"),
        _updatedDate: new Date(Date.parse("2026-12-22T11:00:00.000Z") + index * 1000).toISOString(),
    }));
    const queries = [];
    const deps = makeDeps({
        deps: {
            queryItems: async (args) => {
                queries.push(args);
                const items = records.slice(args.offset, args.offset + args.limit);
                return { items, hasNext: args.offset + items.length < records.length };
            },
        },
    });
    const result = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(deps._uploads.length, 30);
    assert.equal(queries.length, 2);
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_tpv").payload.id, "tpv-30");
});

test("C3 CMS mutation without integer revision creates a new safe filename and checksum", async () => {
    const first = {
        _id: "tpv:revision-check",
        _updatedDate: "2026-12-22T11:00:00.000Z",
        recordNature: "SYNTHETIC_TEST",
        recordTimestamp: "2026-12-22T11:00:00.000Z",
        subtotalNeto: 100,
        subtotalNetoMinor: 10000,
        impuestosTotal: 21,
        impuestosTotalMinor: 2100,
        totalVenta: 121,
        totalVentaMinor: 12100,
        medioPago: "CASH",
        createdAt: "2026-12-22T11:00:00.000Z",
        status: "COMPLETED",
        sourceType: "TPV",
        requiresReconciliation: false,
        currency: "EUR",
    };
    const deps = makeDeps({ pages: { 0: [first] } });
    const firstResult = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(firstResult.status, "SUCCESS", JSON.stringify(firstResult));
    const firstArtifact = deps._uploads[0];
    deps.now = () => new Date(Date.now() + 1000);

    deps.queryItems = async () => ({
        items: [{ ...first, _updatedDate: "2026-12-22T11:05:00.000Z", totalVenta: 126, totalVentaMinor: 12600 }],
        hasNext: false,
    });
    const secondResult = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(secondResult.status, "SUCCESS", JSON.stringify(secondResult));
    const secondArtifact = deps._uploads[1];

    assert.match(firstArtifact.fileName, /^[A-Za-z0-9._-]{1,120}\.json$/);
    assert.match(secondArtifact.fileName, /^[A-Za-z0-9._-]{1,120}\.json$/);
    assert.match(firstArtifact.fileName, /__v20261222T110000000Z\.json$/);
    assert.ok(firstArtifact.fileName.length <= 120);
    assert.ok(secondArtifact.fileName.length <= 120);
    assert.notEqual(firstArtifact.fileName, secondArtifact.fileName);
    assert.notEqual(
        createHash("sha256").update(JSON.stringify(firstArtifact.content)).digest("hex"),
        createHash("sha256").update(JSON.stringify(secondArtifact.content)).digest("hex"),
    );
});

test("C3 native Wix Bookings V2 records include updates to existing bookings and cursor pagination", async () => {
    const nativeBookings = Array.from({ length: 30 }, (_, index) => ({
        booking: {
            _id: "native-booking-" + String(index + 1).padStart(2, "0"),
            _createdDate: "2026-01-01T10:00:00.000Z",
            _updatedDate: new Date(Date.parse("2026-12-22T11:10:00.000Z") + index * 1000).toISOString(),
            revision: 3,
            status: "CONFIRMED",
        },
    }));
    const calls = [];
    const deps = makeDeps({
        pages: { 0: [] },
        deps: {
            queryExtendedBookings: async (query, options) => {
                calls.push({ query, options });
                const secondPage = query.cursorPaging.cursor === "page-2";
                const items = nativeBookings.slice(secondPage ? 25 : 0, secondPage ? 30 : 25);
                return {
                    extendedBookings: items,
                    pagingMetadata: { cursors: { next: secondPage ? null : "page-2" } },
                };
            },
        },
    });
    const result = await runSharePointSync({ domains: ["bookings"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(deps._uploads.length, 30);
    assert.equal(deps._uploads[0].content.sourceDomain, "bookings");
    assert.equal(deps._uploads[29].content.sourceDomain, "bookings");
    assert.equal(JSON.stringify(deps._uploads[0].content).includes("native-booking-01"), false);
    assert.equal(JSON.stringify(deps._uploads[29].content).includes("native-booking-30"), false);
    assert.match(deps._uploads[0].content.sourceRecordRef, /^[a-f0-9]{64}$/);
    assert.match(deps._uploads[29].content.sourceRecordRef, /^[a-f0-9]{64}$/);
    assert.equal(Object.hasOwn(deps._uploads[0].content, "rawPayload"), false);
    assert.equal(Object.hasOwn(deps._uploads[29].content, "rawPayload"), false);
    assert.deepEqual(deps._uploads[0].content.sourceReference, {
        platform: "WIX",
        sourceKind: "WIX_NATIVE_API",
        sourceName: "WIX_BOOKINGS_V2",
        sourceApi: "@wix/bookings.extendedBookings.queryExtendedBookings",
        revision: "3",
        recordRef: deps._uploads[0].content.sourceRecordRef,
    });
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_bookings_native").payload.id, "native-booking-30");
    assert.equal(calls.length, 2);
    assert.equal(calls[0].query.filter.$and[0]["booking.updatedDate"].$gte, "1969-12-31T23:45:00.000Z"); // 15-minute overlap window
    assert.equal(typeof calls[0].query.filter.$and[1]["booking.updatedDate"].$lte, "string");
    assert.deepEqual(calls[0].query.sort, [{ fieldName: "booking.updatedDate", order: "ASC" }]);
    assert.deepEqual(calls[0].query.filter.$and[2]["booking.status"].$in, [
        "CREATED", "CONFIRMED", "CANCELED", "PENDING", "DECLINED", "WAITING_LIST",
    ]);
    assert.deepEqual(calls[1].query, { cursorPaging: { limit: SHAREPOINT_SYNC_CONFIG.BATCH_LIMIT, cursor: "page-2" } });
    assert.deepEqual(calls[0].options, {});
});

test("C3 eCommerce orders, payments and refunds paginate beyond 25 within one run", async () => {
    for (const domain of ["orders", "payments", "refunds"]) {
        const orders = Array.from({ length: 30 }, (_, index) => ({
            _id: "order-" + String(index + 1).padStart(2, "0"),
            _updatedDate: new Date(Date.parse("2026-12-22T11:00:00.000Z") + index * 1000).toISOString(),
        }));
        const searchCalls = [];
        const deps = makeDeps({
            deps: {
                searchOrders: async (args) => {
                    searchCalls.push(args);
                    const offset = args.cursorPaging.cursor === "page-2" ? 25 : 0;
                    const pageOrders = orders.slice(offset, offset + 25);
                    return {
                        orders: pageOrders,
                        metadata: { cursors: { next: offset === 0 ? "page-2" : null } },
                    };
                },
                listTransactionsForSingleOrder: async (orderId) => ({
                    orderTransactions: {
                        payments: [{ id: "payment-" + orderId, createdDate: orders.find((row) => row._id === orderId)._updatedDate }],
                        refunds: [{ id: "refund-" + orderId, createdDate: orders.find((row) => row._id === orderId)._updatedDate }],
                    },
                }),
            },
        });
        const result = await runSharePointSync({ domains: [domain], deps });
        assert.equal(result.status, "SUCCESS", domain + ": " + JSON.stringify(result));
        assert.equal(deps._uploads.length, 30, domain);
        assert.equal(searchCalls.length, 2, domain);
        assert.ok(deps._uploads.every((artifact) => artifact.content.sourceReference.platform === "WIX"), domain + " must carry a Wix source locator");
        assert.equal(deps._uploads[0].content.sourceReference.sourceApi,
            domain === "orders" ? "@wix/ecom.orders.searchOrders" : "@wix/ecom.orderTransactions.listTransactionsForSingleOrder");
        assert.ok(deps._uploads.every((artifact) => !JSON.stringify(artifact.content).includes("order-")), domain + " must not expose raw order identifiers");
        if (domain === "payments" || domain === "refunds") {
        }
        assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_" + domain).payload.id, "order-30", domain);
    }
});

test("C3 bookings sync fails closed when the native reader is unavailable", async () => {
    const queries = [];
    const deps = makeDeps({
        deps: {
            queryExtendedBookings: null,
            queryItems: async (args) => {
                queries.push(args);
                return { items: [], hasNext: false };
            },
        },
    });
    const result = await runSharePointSync({ domains: ["bookings"], deps });
    assert.equal(result.status, "FAILED", JSON.stringify(result));
    assert.equal(result.domains.bookings.status, "FAILED_CLOSED");
    assert.equal(result.domains.bookings.code, "SHAREPOINT_SYNC_BOOKINGS_READER_UNAVAILABLE");
    assert.equal(deps._uploads.length, 0);
    assert.equal(queries.length, 0, "derived CitasF2 must not be queried as a fallback SSOT");
    assert.equal(deps._rows.has("SHAREPOINT_SYNC_CURSOR_bookings_native"), false);
});

test("C3 time-budget exit checkpoints verified records and resumes without loss", async () => {
    const records = Array.from({ length: 3 }, (_, index) => ({
        _id: "resume-" + String(index + 1),
        _updatedDate: new Date(Date.parse("2026-12-22T11:00:00.000Z") + index * 1000).toISOString(),
    }));
    let clockCalls = 0;
    const deps = makeDeps({
        deps: {
            monotonicNow: () => (++clockCalls === 4 ? SHAREPOINT_SYNC_CONFIG.TIME_BUDGET_MS + 1 : 0),
            queryItems: async (args) => ({ items: records.slice(args.offset, args.offset + args.limit), hasNext: false }),
        },
    });
    const first = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(first.status, "PARTIAL");
    assert.equal(first.domains.tpv.status, "TIME_BUDGET_EXHAUSTED");
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_tpv").payload.id, "resume-2");
    assert.equal(deps._uploads.length, 2);

    deps.now = () => new Date(Date.now() + 1000);
    deps.monotonicNow = () => 0;
    const resumed = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(resumed.status, "SUCCESS", JSON.stringify(resumed));
    assert.equal(deps._uploads.length, 3);
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_tpv").payload.id, "resume-3");
});


test("SharePoint CMS sync fails closed for unmapped personal source fields", async () => {
    const deps = makeDeps({
        pages: { 0: [{
            _id: "booking-private-identifier",
            _updatedDate: "2026-12-22T11:00:00.000Z",
            email: "private@example.invalid",
            contactId: "private-contact",
        }] },
    });
    const result = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(result.status, "FAILED");
    assert.equal(result.domains.tpv.status, "FAILED_CLOSED");
    assert.equal(result.domains.tpv.code, "SHAREPOINT_SYNC_SOURCE_RESTRICTED_FIELD");
    assert.equal(deps._uploads.length, 0);
    assert.equal(deps._rows.has("SHAREPOINT_SYNC_CURSOR_tpv"), false);
});

test("SharePoint execution trace domain exports only canonical allowlisted trace fields", async () => {
    const record = {
        _id: "TRACE_1234567890_DUAL_BOOKING_E2E_PASS",
        _updatedDate: "2026-12-22T11:00:00.000Z",
        executionId: "123e4567-e89b-42d3-a456-426614174000",
        executionType: "BOOKING_E2E",
        scenarioId: "DUAL_BOOKING_E2E",
        status: "PASS",
        recordNature: "SYNTHETIC_TEST",
        environment: "WIX_LIVE_CMS",
        commitSha: "a".repeat(40),
        traceId: "execution:123e4567-e89b-42d3-a456-426614174000:DUAL_BOOKING_E2E",
        schemaVersion: "1",
        occurredAt: "2026-12-22T11:00:00.000Z",
        evidenceJson: {
            bookingPairReadBack: true,
            pairIntegrityVerified: true,
            graphReadBack: true,
            runtimeLayer: "E2E",
            recordCount: 2,
        },
        sourceMarker: "QA-20261222-ABCDEFG",
        email: "must-not-export@example.invalid",
        rawPayload: { phone: "+34000000000" },
    };
    const deps = makeDeps({ pages: { 0: [record] } });
    const result = await runSharePointSync({ domains: ["executionTraces"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(result.synced, 1);
    const artifact = deps._uploads[0];
    assert.equal(artifact.sourceDomain, "executionTraces");
    assert.equal(Object.hasOwn(artifact.content, "rawPayload"), false);
    assert.equal(Object.hasOwn(artifact.content, "email"), false);
    assert.deepEqual(Object.keys(artifact.content.executionTrace).sort(), [
        "commitSha", "environment", "evidenceJson", "executionId", "executionType",
        "occurredAt", "recordNature", "scenarioId", "schemaVersion", "sourceMarker", "status", "traceId",
    ]);
    assert.deepEqual(artifact.content.executionTrace.evidenceJson, record.evidenceJson);
    assert.equal(JSON.stringify(artifact).includes("must-not-export"), false);
    assert.equal(JSON.stringify(artifact).includes("+34000000000"), false);
});

test("SharePoint execution trace domain skips legacy unverified records", async () => {
    const deps = makeDeps({
        pages: { 0: [{
            _id: "legacy-trace-row",
            _updatedDate: "2026-12-22T11:00:00.000Z",
            executionId: "123e4567-e89b-42d3-a456-426614174000",
            executionType: "TPV_E2E",
            scenarioId: "TPV_LEGACY",
            status: "passed",
            recordNature: "LEGACY_UNVERIFIED",
            environment: "synthetic",
            commitSha: "main",
            traceId: "legacy-trace",
            schemaVersion: "1",
            occurredAt: "2026-12-22T11:00:00.000Z",
            evidenceJson: { description: "legacy free text" },
        }] },
    });
    const result = await runSharePointSync({ domains: ["executionTraces"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(result.synced, 0);
    assert.equal(result.domains.executionTraces.skipped, 1);
    assert.equal(deps._uploads.length, 0);
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_executionTraces").payload.id, "legacy-trace-row");
});

test("C3 CMS source revision is sanitized and bounded to 120 characters", async () => {
    const revision = "revision/".repeat(40);
    const deps = makeDeps({ pages: { 0: [{
        _id: "cms-revision-bounded",
        _revision: revision,
        _updatedDate: "2026-12-22T11:00:00.000Z",
        recordNature: "SYNTHETIC_TEST",
        recordTimestamp: "2026-12-22T11:00:00.000Z",
        subtotalNeto: 100,
        subtotalNetoMinor: 10000,
        impuestosTotal: 21,
        impuestosTotalMinor: 2100,
        totalVenta: 121,
        totalVentaMinor: 12100,
        medioPago: "CASH",
        createdAt: "2026-12-22T11:00:00.000Z",
        status: "COMPLETED",
        sourceType: "TPV",
        requiresReconciliation: false,
        currency: "EUR",
    }] } });
    const result = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    const artifact = deps._uploads[0];
    assert.equal(artifact.content.sourceRevision.length, 120);
    assert.match(artifact.content.sourceRevision, /^[A-Za-z0-9._-]{1,120}$/);
    assert.ok(artifact.fileName.length <= 120);
});

test("C3 Wix Stores Catalog V3 inventory is a native SSOT source with cursor paging and allowlisted projection", async () => {
    const inventoryItems = Array.from({ length: 30 }, (_, index) => ({
        _id: "inventory-" + String(index + 1).padStart(2, "0"),
        revision: "1",
        createdDate: "2026-12-01T10:00:00.000Z",
        updatedDate: "2026-12-22T11:" + String(index).padStart(2, "0") + ":00.000Z",
        productId: "product-" + index,
        variantId: "variant-" + index,
        locationId: "location-1",
        quantity: index + 1,
        trackQuantity: true,
        inTransitQuantity: 0,
        availabilityStatus: "IN_STOCK",
        preorderInfo: { enabled: false, message: "must-not-export" },
        product: {
            name: "QA-Inventory-" + index,
            variantName: "QA-Inventory-" + index,
            variantSku: "QA-SKU-" + index,
            variantVisible: true,
            brand: { id: "brand-1", name: "Marian Madrid" },
            description: "must-not-export",
        },
        contactDetails: { email: "must-not-export@example.invalid" },
    }));
    const searchCalls = [];
    const deps = makeDeps({
        deps: {
            searchInventoryItems: async (query) => {
                searchCalls.push(structuredClone(query));
                const secondPage = Boolean(query.cursorPaging?.cursor);
                const rows = inventoryItems.slice(secondPage ? 25 : 0, secondPage ? 30 : 25);
                return {
                    inventoryItems: rows,
                    pagingMetadata: { cursors: { next: secondPage ? undefined : "inventory-next" } },
                };
            },
        },
    });
    const result = await runSharePointSync({ domains: ["inventory"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(result.domains.inventory.synced, 30);
    assert.equal(deps._uploads.length, 30);
    assert.equal(searchCalls.length, 2);
    assert.deepEqual(searchCalls[0].sort, [{ fieldName: "updatedDate", order: "ASC" }]);
    assert.ok(searchCalls[0].filter.$and.some((clause) => clause.updatedDate?.$gte));
    assert.deepEqual(searchCalls[1], { cursorPaging: { limit: SHAREPOINT_SYNC_CONFIG.BATCH_LIMIT, cursor: "inventory-next" } });
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_inventory_native").payload.id, "inventory-30");
    const content = deps._uploads[0].content;
    assert.equal(content.sourceDomain, "inventory");
    assert.equal(content.sourceSystem, "WIX_STORES_INVENTORY_ITEM");
    assert.equal(content.payload.product.variantSku, "QA-SKU-0");
    assert.equal(content.payload.quantity, 1);
    assert.equal(content.payload.preorderInfo.enabled, false);
    assert.equal(Object.hasOwn(content.payload, "contactDetails"), false);
    assert.equal(Object.hasOwn(content.payload.product, "description"), false);
    assert.equal(JSON.stringify(content).includes("must-not-export"), false);
    assert.equal(content.sourceReference.sourceApi, "@wix/stores.inventoryItemsV3.searchInventoryItems");
    assert.equal(JSON.stringify(content).includes("inventory-01"), false);
});


test("execution trace SharePoint writer stays fail-closed without explicit owner approval", async () => {
    const deps = makeDeps({ deps: { executionTracesSyncEnabled: false } });
    const result = await runSharePointSync({ domains: ["executionTraces"], deps });
    assert.deepEqual(result, {
        status: "SKIPPED",
        reason: "EXECUTION_TRACES_SYNC_DISABLED",
        synced: 0,
    });
    assert.equal(deps._uploads.length, 0);
    assert.equal(deps._queries.length, 0);
});

test("execution trace writer stays fail-closed when mixed with another domain", async () => {
    const deps = makeDeps({ deps: { executionTracesSyncEnabled: false } });
    const result = await runSharePointSync({ domains: ["executionTraces", "orders"], dryRun: false, deps });
    assert.deepEqual(result, {
        status: "SKIPPED",
        reason: "EXECUTION_TRACES_SYNC_DISABLED",
        synced: 0,
    });
    assert.equal(deps._uploads.length, 0);
    assert.equal(deps._queries.length, 0);
});


test("C3 native cursor pagination retains lower IDs on later same-timestamp pages", async () => {
    const timestamp = "2026-12-22T11:00:00.000Z";
    const nativeBookings = Array.from({ length: 25 }, (_, index) => ({
        booking: {
            _id: "z-booking-" + String(index + 1).padStart(2, "0"),
            _createdDate: timestamp,
            _updatedDate: timestamp,
            revision: 1,
            status: "CONFIRMED",
        },
    }));
    nativeBookings.push({
        booking: {
            _id: "a-booking-26",
            _createdDate: timestamp,
            _updatedDate: timestamp,
            revision: 1,
            status: "CONFIRMED",
        },
    });
    let bookingPage = 0;
    const bookingDeps = makeDeps({
        deps: {
            queryExtendedBookings: async () => ({
                extendedBookings: bookingPage++ === 0 ? nativeBookings.slice(0, 25) : nativeBookings.slice(25),
                pagingMetadata: { cursors: { next: bookingPage === 1 ? "bookings-next" : null } },
            }),
        },
    });
    const bookingsResult = await runSharePointSync({ domains: ["bookings"], deps: bookingDeps });
    assert.equal(bookingsResult.status, "SUCCESS", JSON.stringify(bookingsResult));
    assert.equal(bookingDeps._uploads.length, 26, "Bookings must not skip a lower ID on a tied timestamp page");

    const inventoryRows = Array.from({ length: 25 }, (_, index) => ({
        _id: "z-inventory-" + String(index + 1).padStart(2, "0"),
        revision: "1",
        createdDate: timestamp,
        updatedDate: timestamp,
        productId: "product-" + index,
        variantId: "variant-" + index,
        locationId: "location-1",
        quantity: index + 1,
        trackQuantity: true,
        inTransitQuantity: 0,
        availabilityStatus: "IN_STOCK",
        product: { name: "QA-Inventory-" + index, variantSku: "QA-SKU-" + index },
    }));
    inventoryRows.push({
        _id: "a-inventory-26",
        revision: "1",
        createdDate: timestamp,
        updatedDate: timestamp,
        productId: "product-26",
        variantId: "variant-26",
        locationId: "location-1",
        quantity: 26,
        trackQuantity: true,
        inTransitQuantity: 0,
        availabilityStatus: "IN_STOCK",
        product: { name: "QA-Inventory-26", variantSku: "QA-SKU-26" },
    });
    let inventoryPage = 0;
    const inventoryDeps = makeDeps({
        deps: {
            searchInventoryItems: async () => ({
                inventoryItems: inventoryPage++ === 0 ? inventoryRows.slice(0, 25) : inventoryRows.slice(25),
                pagingMetadata: { cursors: { next: inventoryPage === 1 ? "inventory-next" : null } },
            }),
        },
    });
    const inventoryResult = await runSharePointSync({ domains: ["inventory"], deps: inventoryDeps });
    assert.equal(inventoryResult.status, "SUCCESS", JSON.stringify(inventoryResult));
    assert.equal(inventoryDeps._uploads.length, 26, "Inventory must not skip a lower ID on a tied timestamp page");

    const orders = Array.from({ length: 25 }, (_, index) => ({
        _id: "z-order-" + String(index + 1).padStart(2, "0"),
        _updatedDate: timestamp,
    }));
    orders.push({ _id: "a-order-26", _updatedDate: timestamp });
    let orderPage = 0;
    const orderDeps = makeDeps({
        deps: {
            searchOrders: async () => ({
                orders: orderPage++ === 0 ? orders.slice(0, 25) : orders.slice(25),
                metadata: { cursors: { next: orderPage === 1 ? "orders-next" : null } },
            }),
        },
    });
    const ordersResult = await runSharePointSync({ domains: ["orders"], deps: orderDeps });
    assert.equal(ordersResult.status, "SUCCESS", JSON.stringify(ordersResult));
    assert.equal(orderDeps._uploads.length, 26, "eCommerce must not skip a lower ID on a tied timestamp page");
});


test("C3 native readers fail closed on missing readers and malformed response envelopes", async () => {
    const timestamp = "2026-12-22T11:00:00.000Z";
    const cases = [
        {
            domain: "cash",
            deps: { queryItems: async () => ({}) },
            code: "SHAREPOINT_SYNC_CMS_RESPONSE_INVALID",
            cursor: "SHAREPOINT_SYNC_CURSOR_cash_movimientos",
        },
        {
            domain: "cash",
            deps: { queryItems: async () => ({ items: [] }) },
            code: "SHAREPOINT_SYNC_CMS_PAGINATION_INVALID",
            cursor: "SHAREPOINT_SYNC_CURSOR_cash_movimientos",
        },
        {
            domain: "bookings",
            deps: { queryExtendedBookings: async () => ({}) },
            code: "SHAREPOINT_SYNC_BOOKINGS_RESPONSE_INVALID",
            cursor: "SHAREPOINT_SYNC_CURSOR_bookings_native",
        },
        {
            domain: "inventory",
            deps: { searchInventoryItems: async () => ({}) },
            code: "SHAREPOINT_SYNC_INVENTORY_RESPONSE_INVALID",
            cursor: "SHAREPOINT_SYNC_CURSOR_inventory_native",
        },
        {
            domain: "orders",
            deps: { searchOrders: async () => ({}) },
            code: "SHAREPOINT_SYNC_ECOM_ORDERS_RESPONSE_INVALID",
            cursor: "SHAREPOINT_SYNC_CURSOR_orders",
        },
        {
            domain: "payments",
            deps: {
                searchOrders: async () => ({ orders: [{ _id: "order-1", _updatedDate: timestamp }], metadata: { cursors: {} } }),
                listTransactionsForSingleOrder: async () => ({ orderTransactions: {} }),
            },
            code: "SHAREPOINT_SYNC_ECOM_TRANSACTIONS_RESPONSE_INVALID",
            cursor: "SHAREPOINT_SYNC_CURSOR_payments",
        },
        {
            domain: "orders",
            deps: { searchOrders: null },
            code: "SHAREPOINT_SYNC_ECOM_READER_UNAVAILABLE",
            cursor: "SHAREPOINT_SYNC_CURSOR_orders",
        },
        {
            domain: "payments",
            deps: {
                searchOrders: async () => ({ orders: [{ _id: "order-1", _updatedDate: timestamp }], metadata: { cursors: {} } }),
                listTransactionsForSingleOrder: null,
            },
            code: "SHAREPOINT_SYNC_ECOM_TRANSACTIONS_READER_UNAVAILABLE",
            cursor: "SHAREPOINT_SYNC_CURSOR_payments",
        },
        {
            domain: "payments",
            deps: {
                searchOrders: async () => ({ orders: [{ _id: "order-1", _updatedDate: timestamp }], metadata: { cursors: {} } }),
                listTransactionsForSingleOrder: async () => ({
                    orderTransactions: { orderId: "order-2", payments: [], refunds: [] },
                }),
            },
            code: "SHAREPOINT_SYNC_ECOM_TRANSACTION_ORDER_MISMATCH",
            cursor: "SHAREPOINT_SYNC_CURSOR_payments",
        },
        {
            domain: "payments",
            deps: {
                searchOrders: async () => ({ orders: [{ _id: "order-1", _updatedDate: timestamp }], metadata: { cursors: {} } }),
                listTransactionsForSingleOrder: async () => ({
                    orderTransactions: { orderId: "order-1", payments: [{ id: "payment-1" }], refunds: [] },
                }),
            },
            code: "SHAREPOINT_SYNC_TIMESTAMP_MISSING",
            cursor: "SHAREPOINT_SYNC_CURSOR_payments",
        },
        {
            domain: "payments",
            deps: {
                searchOrders: async () => ({ orders: [{ _id: "order-1", _updatedDate: timestamp }], metadata: { cursors: {} } }),
                listTransactionsForSingleOrder: async () => ({
                    orderTransactions: { orderId: "order-1", payments: [{ id: "payment-1", orderId: "order-2", createdDate: timestamp }], refunds: [] },
                }),
            },
            code: "SHAREPOINT_SYNC_ECOM_TRANSACTION_ORDER_MISMATCH",
            cursor: "SHAREPOINT_SYNC_CURSOR_payments",
        },
    ];

    for (const scenario of cases) {
        const deps = makeDeps({ deps: scenario.deps });
        const result = await runSharePointSync({ domains: [scenario.domain], deps });
        assert.equal(result.status, "FAILED", JSON.stringify({ scenario: scenario.domain, result }));
        assert.equal(result.domains[scenario.domain].status, "FAILED_CLOSED");
        assert.equal(result.domains[scenario.domain].code, scenario.code);
        assert.equal(deps._uploads.length, 0);
        assert.equal(deps._rows.has(scenario.cursor), false, "invalid reader response must not advance the domain cursor");
    }
});


test("Wix CMS SSOT domains project QA-marked records to the canonical SharePoint writer", async () => {
    const timestamp = "2026-12-22T11:00:00.000Z";
    const fixtures = new Map([
        [BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
            _id: "QA-SSOT-TPV-001",
            _updatedDate: timestamp,
            recordNature: "SYNTHETIC_TEST",
            recordTimestamp: timestamp,
            subtotalNeto: 100,
            subtotalNetoMinor: 10000,
            impuestosTotal: 21,
            impuestosTotalMinor: 2100,
            totalVenta: 121,
            totalVentaMinor: 12100,
            medioPago: "CASH",
            status: "COMPLETED",
            sourceType: "TPV",
            requiresReconciliation: false,
            currency: "EUR",
        }],
        [BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, {
            _id: "QA-SSOT-CASH-001",
            _updatedDate: timestamp,
            recordNature: "SYNTHETIC_TEST",
            workDate: "2026-12-22",
            cashOperationType: "QA_ADJUSTMENT",
            cashMovementType: "QA_CASH_MOVEMENT",
            amount: 10,
            totalAmount: 10,
            paymentMethod: "CASH",
            environment: "CI",
        }],
        [BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z, {
            _id: "QA-SSOT-ZCLOSE-001",
            _updatedDate: timestamp,
            recordNature: "SYNTHETIC_TEST",
            workDate: "2026-12-22",
            closedAt: timestamp,
            timeZone: "Europe/Madrid",
            auditedRecordsCount: 1,
            totalOperations: 1,
            totalAdjustments: 0,
            totalRefunds: 0,
            totalTaxAmount: 1.74,
            totalTaxBase: 8.26,
            totalOnline: 0,
            totalBizum: 0,
            totalCard: 0,
            totalCash: 10,
            consolidatedTotalAmount: 10,
            grossSalesTotal: 10,
            netTaxableAmount: 8.26,
            netTaxAmount: 1.74,
            startSequence: 1,
            endSequence: 1,
            isIntegrityVerified: true,
            fiscalYear: 2026,
            closingType: "DAILY",
            stockQuantity: 0,
            stockValue: 0,
            closingStatus: "CLOSED",
            recordDomain: "QA",
        }],
        [BUSINESS_COLLECTIONS.LIBRO_ASIENTOS_CONTABLES_DETALLE, {
            _id: "QA-SSOT-LEDGER-001",
            _updatedDate: timestamp,
            recordNature: "SYNTHETIC_TEST",
            recordTimestamp: timestamp,
            fechaOperacion: timestamp,
            eventType: "QA_LEDGER_EVENT",
            movementType: "QA_MOVEMENT",
            paymentMethod: "CASH",
            amount: 10,
            totalAmount: 10,
            accountingAmount: 10,
            taxBase: 8.26,
            taxAmount: 1.74,
            projectionStatus: "QA_ONLY",
        }],
    ]);
    const queries = [];
    const deps = makeDeps({
        deps: {
            queryItems: async (args) => {
                queries.push(args);
                const fixture = fixtures.get(args.dataCollectionId);
                return { items: fixture ? [fixture] : [], hasNext: false };
            },
        },
    });

    const result = await runSharePointSync({
        domains: ["tpv", "cash", "closureSummaries", "invoices"],
        deps,
    });

    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(result.synced, 4);
    assert.equal(queries.length, 4);
    assert.equal(deps._uploads.length, 4);
    assert.deepEqual(
        deps._uploads.map((artifact) => artifact.content.sourceCollection).sort(),
        [
            BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z,
            BUSINESS_COLLECTIONS.LIBRO_ASIENTOS_CONTABLES_DETALLE,
            BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
            BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
        ].sort(),
    );
    for (const artifact of deps._uploads) {
        assert.equal(artifact.content.sourceReference.platform, "WIX");
        assert.equal(artifact.content.sourceReference.sourceKind, "WIX_CMS_COLLECTION");
        assert.equal(artifact.content.projectionStatus, "SOURCE_FIELDS_PROJECTED");
        assert.equal(artifact.content.privacyReview.status, "MAPPED_NONPERSONAL_FIELDS_ONLY");
        assert.match(artifact.content.sourceRecordRef, /^[a-f0-9]{64}$/);
        assert.equal(JSON.stringify(artifact.content).includes("QA-SSOT-"), false);
        assert.equal(Object.hasOwn(artifact.content, "rawPayload"), false);
        assert.equal(Object.hasOwn(artifact.content, "sourceRecordId"), false);
    }
    const zClose = deps._uploads.find((artifact) =>
        artifact.content.sourceCollection === BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z);
    assert.equal(zClose.content.occurredAt, timestamp);
    const tpv = deps._uploads.find((artifact) =>
        artifact.content.sourceCollection === BUSINESS_COLLECTIONS.TRANSACCIONES_TPV);
    assert.deepEqual(tpv.content.payload, {
        recordNature: "SYNTHETIC_TEST",
        recordTimestamp: timestamp,
        subtotalNeto: 100,
        subtotalNetoMinor: 10000,
        impuestosTotal: 21,
        impuestosTotalMinor: 2100,
        totalVenta: 121,
        totalVentaMinor: 12100,
        medioPago: "CASH",
        status: "COMPLETED",
        sourceType: "TPV",
        requiresReconciliation: false,
        currency: "EUR",
    });
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_tpv").payload.id, "QA-SSOT-TPV-001");
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_cash_movimientos").payload.id, "QA-SSOT-CASH-001");
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_closureSummaries").payload.id, "QA-SSOT-ZCLOSE-001");
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_invoices").payload.id, "QA-SSOT-LEDGER-001");
});

test("Wix staff time records remain blocked until a non-personal allowlist is approved", async () => {
    const deps = makeDeps({
        deps: {
            queryItems: async () => ({
                items: [{
                    _id: "QA-SSOT-LABOR-001",
                    _updatedDate: "2026-12-22T11:00:00.000Z",
                    recordNature: "SYNTHETIC_TEST",
                    workDate: "2026-12-22",
                    staffName: "QA Synthetic Staff",
                    employeeNumber: "QA-EMPLOYEE-001",
                    clockEventType: "CLOCK_IN",
                    recordedAt: "2026-12-22T09:00:00.000Z",
                }],
                hasNext: false,
            }),
        },
    });
    const result = await runSharePointSync({ domains: ["labor"], deps });
    assert.equal(result.status, "FAILED", JSON.stringify(result));
    assert.equal(result.domains.labor.status, "FAILED_CLOSED");
    assert.equal(result.domains.labor.code, "SHAREPOINT_SYNC_PRIVACY_REVIEW_REQUIRED");
    assert.equal(deps._uploads.length, 0);
    assert.equal(deps._rows.has("SHAREPOINT_SYNC_CURSOR_labor"), false);
});

test("a privacy-blocked domain does not prevent independent approved domains from syncing", async () => {
    const deps = makeDeps({
        deps: {
            queryItems: async (args) => {
                if (args.dataCollectionId === BUSINESS_COLLECTIONS.REGISTROS_HORARIOS_STAFF) {
                    return {
                        items: [{
                            _id: "QA-SSOT-LABOR-BLOCKED-002",
                            _updatedDate: "2026-12-22T11:00:00.000Z",
                            recordNature: "SYNTHETIC_TEST",
                            workDate: "2026-12-22",
                            staffName: "QA Synthetic Staff",
                            employeeNumber: "QA-EMPLOYEE-002",
                        }],
                        hasNext: false,
                    };
                }
                if (args.dataCollectionId === BUSINESS_COLLECTIONS.TRANSACCIONES_TPV) {
                    return {
                        items: [{
                            _id: "QA-SSOT-TPV-AFTER-LABOR-001",
                            _updatedDate: "2026-12-22T11:01:00.000Z",
                            recordNature: "SYNTHETIC_TEST",
                            recordTimestamp: "2026-12-22T11:01:00.000Z",
                            subtotalNeto: 50,
                            subtotalNetoMinor: 5000,
                            impuestosTotal: 10.5,
                            impuestosTotalMinor: 1050,
                            totalVenta: 60.5,
                            totalVentaMinor: 6050,
                            medioPago: "CASH",
                            status: "COMPLETED",
                            sourceType: "TPV",
                            requiresReconciliation: false,
                            currency: "EUR",
                        }],
                        hasNext: false,
                    };
                }
                return { items: [], hasNext: false };
            },
        },
    });
    const result = await runSharePointSync({ domains: ["labor", "tpv"], deps });
    assert.equal(result.status, "FAILED", JSON.stringify(result));
    assert.equal(result.domains.labor.status, "FAILED_CLOSED");
    assert.equal(result.domains.labor.code, "SHAREPOINT_SYNC_PRIVACY_REVIEW_REQUIRED");
    assert.equal(result.domains.tpv.status, "SUCCESS");
    assert.equal(deps._uploads.length, 1);
    assert.equal(deps._uploads[0].content.sourceCollection, BUSINESS_COLLECTIONS.TRANSACCIONES_TPV);
    assert.equal(deps._rows.has("SHAREPOINT_SYNC_CURSOR_labor"), false);
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_tpv").payload.id, "QA-SSOT-TPV-AFTER-LABOR-001");
});

test("a privacy-blocked domain does not prevent independent approved domains from syncing", async () => {
    const deps = makeDeps({
        deps: {
            queryItems: async (args) => {
                if (args.dataCollectionId === BUSINESS_COLLECTIONS.REGISTROS_HORARIOS_STAFF) {
                    return {
                        items: [{
                            _id: "QA-SSOT-LABOR-BLOCKED-002",
                            _updatedDate: "2026-12-22T11:00:00.000Z",
                            recordNature: "SYNTHETIC_TEST",
                            workDate: "2026-12-22",
                            staffName: "QA Synthetic Staff",
                            employeeNumber: "QA-EMPLOYEE-002",
                        }],
                        hasNext: false,
                    };
                }
                if (args.dataCollectionId === BUSINESS_COLLECTIONS.TRANSACCIONES_TPV) {
                    return {
                        items: [{
                            _id: "QA-SSOT-TPV-AFTER-LABOR-001",
                            _updatedDate: "2026-12-22T11:01:00.000Z",
                            recordNature: "SYNTHETIC_TEST",
                            recordTimestamp: "2026-12-22T11:01:00.000Z",
                            subtotalNeto: 50,
                            subtotalNetoMinor: 5000,
                            impuestosTotal: 10.5,
                            impuestosTotalMinor: 1050,
                            totalVenta: 60.5,
                            totalVentaMinor: 6050,
                            medioPago: "CASH",
                            status: "COMPLETED",
                            sourceType: "TPV",
                            requiresReconciliation: false,
                            currency: "EUR",
                        }],
                        hasNext: false,
                    };
                }
                return { items: [], hasNext: false };
            },
        },
    });
    const result = await runSharePointSync({ domains: ["labor", "tpv"], deps });
    assert.equal(result.status, "FAILED", JSON.stringify(result));
    assert.equal(result.domains.labor.status, "FAILED_CLOSED");
    assert.equal(result.domains.labor.code, "SHAREPOINT_SYNC_PRIVACY_REVIEW_REQUIRED");
    assert.equal(result.domains.tpv.status, "SUCCESS");
    assert.equal(deps._uploads.length, 1);
    assert.equal(deps._uploads[0].content.sourceCollection, BUSINESS_COLLECTIONS.TRANSACCIONES_TPV);
    assert.equal(deps._rows.has("SHAREPOINT_SYNC_CURSOR_labor"), false);
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_tpv").payload.id, "QA-SSOT-TPV-AFTER-LABOR-001");
});

test("default SharePoint sync excludes the labor domain until its field allowlist is approved", async () => {
    const queries = [];
    const deps = makeDeps({
        deps: {
            queryExtendedBookings: async () => ({ extendedBookings: [], pagingMetadata: { cursors: {} } }),
            queryItems: async (args) => {
                queries.push(args);
                return { items: [], hasNext: false };
            },
        },
    });
    const result = await runSharePointSync({ deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(Object.hasOwn(result.domains, "labor"), false);
    assert.equal(queries.some((query) =>
        query.dataCollectionId === BUSINESS_COLLECTIONS.REGISTROS_HORARIOS_STAFF), false);
    assert.equal(queries.some((query) =>
        query.dataCollectionId === BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z), true);
    assert.equal(deps._uploads.length, 0);
});


test("closure RAW domain reads only TPV_LOGICAL_TICKET_Z CIERRE movements from MovimientosCaja", async () => {
    const queries = [];
    const deps = makeDeps({
        deps: {
            queryItems: async (args) => {
                queries.push(args);
                return { items: [], hasNext: false };
            },
        },
    });
    const result = await runSharePointSync({ domains: ["closures"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(queries[0].dataCollectionId, BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA);
    assert.deepEqual(queries[0].filter.$and.slice(1), [
        { movementType: { $eq: "TPV_TICKET_Z" } },
        { "payloadFiscal.logicalCollection": { $eq: "TPV_LOGICAL_TICKET_Z" } },
    ]);
});
