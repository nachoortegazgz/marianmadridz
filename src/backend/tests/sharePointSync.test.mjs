import nodeTest from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { BUSINESS_COLLECTIONS } from "backend/internalConfig";
import { runSharePointSync } from "backend/exports/sharePointSync";
import { SHAREPOINT_SYNC_CONFIG } from "backend/internalConfig";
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
        forceEnabled: true,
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
        searchOrders: async (args) => {
            assert.deepEqual(Object.keys(args).sort(), ["search"]);
            assert.equal(args.search.cursorPaging.limit, SHAREPOINT_SYNC_CONFIG.BATCH_LIMIT);
            return { orders: [], metadata: { cursors: {} } };
        },
        listTransactionsForSingleOrder: async () => ({ orderTransactions: { payments: [], refunds: [] } }),
        _rows: rows, _uploads: uploads, _queries: queries,
        _advance: (ms) => { clock += ms; },
        ...overrides.deps,
    };
    return deps;
}
test("F1-T5 disabled sync fails closed without I/O", async () => {
    const result = await runSharePointSync({ deps: { forceEnabled: false } });
    assert.deepEqual(result, { status: "SKIPPED", reason: "SHAREPOINT_SYNC_DISABLED", synced: 0 });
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
});
test("F1-T5 replay is create-only idempotent and reports alreadyExisted", async () => {
    const deps = makeDeps({ alreadyExisted: true, pages: { 0: [{ _id: "late", _updatedDate: "2026-12-22T11:00:00.000Z" }] } });
    const result = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(result.status, "SUCCESS");
    assert.equal(result.synced, 0);
    assert.equal(deps._uploads[0].content.schemaVersion, "mm-sp-sync/v4");
    assert.equal(deps._uploads[0].content.mappingVersion, "wix-cms-ssot/1");
    assert.equal(deps._uploads[0].content.sourceCollection, "TransaccionesTPV");
    assert.equal(Object.hasOwn(deps._uploads[0].content, "sourceRecordId"), false);
    assert.match(deps._uploads[0].content.sourceRecordRef, /^[a-f0-9]{64}$/);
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
test("F1-T5 eCommerce SDK call uses CursorSearch argument, not REST search wrapper", async () => {
    const deps = makeDeps();
    let called;
    deps.searchOrders = async (argument) => { called = argument; return { orders: [], metadata: { cursors: {} } }; };
    await runSharePointSync({ domains: ["orders"], deps });
    assert.deepEqual(Object.keys(called).sort(), ["search"]);
    assert.deepEqual(called.search.sort, [{ fieldName: "updatedDate", order: "ASC" }]);
    assert.equal(called.search.cursorPaging.limit, 25);
    assert.equal(typeof called.search.filter.$and[0].updatedDate.$gte, "string");
    assert.equal(typeof called.search.filter.$and[1].updatedDate.$lte, "string");
    assert.deepEqual(called.search.filter.$and[2].status.$in, ["APPROVED", "PENDING", "REJECTED", "CANCELED"]);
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
    const packageRoot = path.resolve(process.cwd(), "node_modules/@wix/ecom");
    const packageJsonPath = path.join(packageRoot, "package.json");
    assert.equal(fs.existsSync(packageJsonPath), true, "@wix/ecom must be installed");
    const pkg = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
    assert.equal(pkg.version, "1.0.2539");

    const sdk = await import("@wix/ecom");
    assert.equal(typeof sdk.orders?.searchOrders, "function");
    assert.equal(typeof sdk.orderTransactions?.listTransactionsForSingleOrder, "function");
});

test("C3 cash sources keep independent cursors across a later Z close", async () => {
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
                const source = args.dataCollectionId === BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA ? movements : [close];
                const items = source.slice(args.offset, args.offset + 25);
                return { items, hasNext: args.offset + items.length < source.length };
            },
        },
    });
    const result = await runSharePointSync({ domains: ["cash"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(deps._uploads.length, 31);
    assert.ok(deps._uploads.every((artifact) => artifact.sourceDomain === "cash"));
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_cash_movimientos").payload.id, "cash-30");
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_cash_cierres").payload.id, "z-close-2330");
    assert.equal(queries.filter((query) => query.dataCollectionId === BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA).length, 2);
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
    const first = { _id: "staff:clock/in", _updatedDate: "2026-12-22T11:00:00.000Z", clockInAt: "2026-12-22T08:00:00.000Z" };
    const deps = makeDeps({ pages: { 0: [first] } });
    const firstResult = await runSharePointSync({ domains: ["labor"], deps });
    assert.equal(firstResult.status, "SUCCESS", JSON.stringify(firstResult));
    const firstArtifact = deps._uploads[0];
    deps.now = () => new Date(Date.now() + 1000);

    deps.queryItems = async () => ({
        items: [{ ...first, _updatedDate: "2026-12-22T11:05:00.000Z", clockInAt: "2026-12-22T08:05:00.000Z" }],
        hasNext: false,
    });
    const secondResult = await runSharePointSync({ domains: ["labor"], deps });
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
            paymentStatus: "PAID",
            startDate: "2026-12-26T09:00:00.000Z",
            endDate: "2026-12-26T10:00:00.000Z",
            bookedEntity: { title: "Salon service", item: { slot: {
                serviceId: "service-1", sessionId: "session-1",
                startDate: "2026-12-26T09:00:00.000Z", endDate: "2026-12-26T10:00:00.000Z",
                timezone: "Europe/Madrid", resource: { type: "STAFF" },
            } } },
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
    assert.equal(deps._uploads[0].content.projectionStatus, "NATIVE_SOURCE_FIELDS_PROJECTED");
    assert.equal(deps._uploads[29].content.projectionStatus, "NATIVE_SOURCE_FIELDS_PROJECTED");
    assert.equal(deps._uploads[0].content.sourceSystem, "WIX_BOOKINGS_V2");
    assert.equal(Object.hasOwn(deps._uploads[0].content, "sourceRecordId"), false);
    assert.equal(deps._uploads[0].content.payload.bookedEntity.item.slot.serviceId, "service-1");
    assert.equal(deps._uploads[0].content.projectionStatus, "NATIVE_SOURCE_FIELDS_PROJECTED");
    assert.equal(deps._uploads[0].content.payload.paymentStatus, "PAID");
    assert.equal(Object.hasOwn(deps._uploads[0].content.payload, "contactDetails"), false);
    assert.equal(JSON.stringify(deps._uploads[0].content).includes("private@example.invalid"), false);
    assert.match(deps._uploads[0].content.sourceRecordRef, /^[a-f0-9]{64}$/);
    assert.match(deps._uploads[29].content.sourceRecordRef, /^[a-f0-9]{64}$/);
    assert.equal(Object.hasOwn(deps._uploads[0].content, "rawPayload"), false);
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_bookings_native").payload.id, "native-booking-30");
    assert.equal(calls.length, 2);
    assert.equal(calls[0].query.filter.$and[0]["booking.updatedDate"].$gte, "1969-12-31T23:45:00.000Z"); // 15-minute overlap window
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
            _createdDate: "2026-01-01T10:00:00.000Z",
            _updatedDate: new Date(Date.parse("2026-12-22T11:00:00.000Z") + index * 1000).toISOString(),
            number: index + 1,
            status: "APPROVED",
            paymentStatus: "PAID",
            currency: "EUR",
            priceSummary: { total: { amount: "121.00" } },
        }));
        const searchCalls = [];
        const deps = makeDeps({
            deps: {
                searchOrders: async (args) => {
                    searchCalls.push(args);
                    const offset = args.search.cursorPaging.cursor === "page-2" ? 25 : 0;
                    const pageOrders = orders.slice(offset, offset + 25);
                    return {
                        orders: pageOrders,
                        metadata: { cursors: { next: offset === 0 ? "page-2" : null } },
                    };
                },
                listTransactionsForSingleOrder: async (orderId) => ({
                    orderTransactions: {
                        payments: [{ _id: "payment-" + orderId, _createdDate: orders.find((row) => row._id === orderId)._updatedDate, _updatedDate: orders.find((row) => row._id === orderId)._updatedDate, status: "APPROVED", amount: { amount: "121.00" } }],
                        refunds: [{ _id: "refund-" + orderId, _createdDate: orders.find((row) => row._id === orderId)._updatedDate }],
                    },
                }),
            },
        });
        const result = await runSharePointSync({ domains: [domain], deps });
        assert.equal(result.status, "SUCCESS", domain + ": " + JSON.stringify(result));
        assert.equal(deps._uploads.length, 30, domain);
        assert.equal(searchCalls.length, 2, domain);
        assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_" + domain).payload.id, "order-30", domain);
        assert.equal(deps._uploads[0].content.projectionStatus, "NATIVE_SOURCE_FIELDS_PROJECTED", domain);
        assert.equal(Object.hasOwn(deps._uploads[0].content, "sourceRecordId"), false, domain);
        assert.equal(Object.hasOwn(deps._uploads[0].content.payload, "id"), false, domain);
        assert.equal(Object.hasOwn(deps._uploads[0].content.payload, "orderId"), false, domain);
        if (domain === "orders") {
            assert.equal(deps._uploads[0].content.sourceRecordRef, createHash("sha256").update("WIX_ECOM_ORDER:order-01").digest("hex"));
        } else {
            assert.equal(deps._uploads[0].content.relatedOrderRecordRef, createHash("sha256").update("WIX_ECOM_ORDER:order-01").digest("hex"));
        }
    }
});

test("C3 restricted native fields fail closed before upload or cursor advance", async () => {
    const deps = makeDeps({
        deps: {
            queryExtendedBookings: async () => ({
                extendedBookings: [{
                    booking: {
                        id: "restricted-booking",
                        createdDate: "2026-12-22T11:00:00.000Z",
                        updatedDate: "2026-12-22T11:05:00.000Z",
                        status: "CONFIRMED",
                        contactDetails: { email: "private@example.invalid" },
                    },
                }],
                pagingMetadata: { cursors: {} },
            }),
        },
    });
    const result = await runSharePointSync({ domains: ["bookings"], deps });
    assert.equal(result.status, "FAILED", JSON.stringify(result));
    assert.equal(result.domains.bookings.status, "FAILED_CLOSED");
    assert.equal(deps._uploads.length, 0);
    assert.equal(deps._rows.has("SHAREPOINT_SYNC_CURSOR_bookings_native"), false);
});

test("C3 derived CitasF2 projection is not exported as a second booking SSOT", async () => {
    let cmsReads = 0;
    const deps = makeDeps({
        deps: {
            queryExtendedBookings: async () => ({ extendedBookings: [], pagingMetadata: {} }),
            queryItems: async () => { cmsReads += 1; return { items: [], hasNext: false }; },
        },
    });
    const result = await runSharePointSync({ domains: ["bookings"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(deps._uploads.length, 0);
    assert.equal(cmsReads, 0);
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


test("C3 labor domain stays fail-closed until SharePoint employee ACL is approved", async () => {
    const deps = makeDeps({
        pages: { 0: [{
            _id: "labor-restricted-source",
            _updatedDate: "2026-12-22T11:00:00.000Z",
            clockInAt: "2026-12-22T08:00:00.000Z",
            workedMinutes: 480,
        }] },
    });
    const result = await runSharePointSync({ domains: ["labor"], deps });
    assert.equal(result.status, "FAILED", JSON.stringify(result));
    assert.equal(result.domains.labor.status, "FAILED_CLOSED");
    assert.equal(result.domains.labor.code, "SHAREPOINT_SYNC_PRIVACY_REVIEW_REQUIRED");
    assert.equal(deps._uploads.length, 0);
    assert.equal(deps._rows.has("SHAREPOINT_SYNC_CURSOR_labor"), false);
});

test("C3 CMS privacy omissions fail closed before upload and cursor advance", async () => {
    const deps = makeDeps({
        pages: { 0: [{
            _id: "tpv-restricted-source",
            _updatedDate: "2026-12-22T11:00:00.000Z",
            totalVenta: 125,
            operatorId: "staff-private-id",
        }] },
    });
    const result = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(result.status, "FAILED", JSON.stringify(result));
    assert.equal(result.domains.tpv.status, "FAILED_CLOSED");
    assert.equal(result.domains.tpv.code, "SHAREPOINT_SYNC_PRIVACY_REVIEW_REQUIRED");
    assert.equal(deps._uploads.length, 0);
    assert.equal(deps._rows.has("SHAREPOINT_SYNC_CURSOR_tpv"), false);
});

test("SharePoint CMS source exports allowlisted Wix payload and keeps source identity separate", async () => {
    const deps = makeDeps({
        pages: { 0: [{
            _id: "tpv-source-01",
            _updatedDate: "2026-12-22T11:00:00.000Z",
            totalVenta: 125.5,
            totalVentaMinor: 12550,
            medioPago: "CARD",
            lineas: [{ sku: "SERVICE-1", quantity: 1 }],
        }] },
    });
    const result = await runSharePointSync({ domains: ["tpv"], deps });
    assert.equal(result.status, "SUCCESS");
    const artifact = deps._uploads[0];
    assert.equal(Object.hasOwn(artifact.content, "rawPayload"), false);
    assert.equal(artifact.content.sourceCollection, "TransaccionesTPV");
    assert.equal(Object.hasOwn(artifact.content, "sourceRecordId"), false);
    assert.equal(artifact.content.projectionStatus, "SOURCE_FIELDS_PROJECTED");
    assert.equal(artifact.content.payload.totalVenta, 125.5);
    assert.equal(artifact.content.payload.totalVentaMinor, 12550);
    assert.deepEqual(artifact.content.payload.lineas, [{ sku: "SERVICE-1", quantity: 1 }]);
    assert.match(artifact.content.sourceRecordRef, /^[a-f0-9]{64}$/);
    assert.equal(artifact.fileName.includes("tpv-source-01"), false);
    assert.equal(artifact.content.schemaVersion, "mm-sp-sync/v4");
});

test("SharePoint QA domain exports only canonical allowlisted synthetic annotation fields", async () => {
    const record = {
        _id: "QA_1234567890_ABCD_PASS",
        _updatedDate: "2026-12-22T11:00:00.000Z",
        testRunId: "123e4567-e89b-42d3-a456-426614174000",
        qaMarker: "QA-20261222-ABCDEFG",
        scenarioId: "DUAL_BOOKING_E2E",
        status: "PASS",
        recordNature: "SYNTHETIC_TEST",
        environment: "WIX_LIVE_CMS",
        commitSha: "a".repeat(40),
        traceId: "qa-e2e:123e4567-e89b-42d3-a456-426614174000:DUAL_BOOKING_E2E",
        schemaVersion: "1",
        createdAt: "2026-12-22T11:00:00.000Z",
        evidenceJson: {
            bookingPairReadBack: true,
            pairIntegrityVerified: true,
            graphReadBack: true,
            runtimeLayer: "E2E",
            recordCount: 2,
        },
        email: "must-not-export@example.invalid",
        rawPayload: { phone: "+34000000000" },
    };
    const deps = makeDeps({ pages: { 0: [record] } });
    const result = await runSharePointSync({ domains: ["qaAnnotations"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(result.synced, 1);
    const artifact = deps._uploads[0];
    assert.equal(artifact.sourceDomain, "qaAnnotations");
    assert.equal(Object.hasOwn(artifact.content, "rawPayload"), false);
    assert.equal(Object.hasOwn(artifact.content, "email"), false);
    assert.deepEqual(Object.keys(artifact.content.annotation).sort(), [
        "commitSha", "createdAt", "environment", "evidenceJson", "qaMarker",
        "recordNature", "scenarioId", "schemaVersion", "status", "testRunId", "traceId",
    ]);
    assert.deepEqual(artifact.content.annotation.evidenceJson, record.evidenceJson);
    assert.equal(JSON.stringify(artifact).includes("must-not-export"), false);
    assert.equal(JSON.stringify(artifact).includes("+34000000000"), false);
});

test("SharePoint QA domain skips noncanonical legacy annotations without exporting them", async () => {
    const deps = makeDeps({
        pages: { 0: [{
            _id: "legacy-qa-row",
            _updatedDate: "2026-12-22T11:00:00.000Z",
            testRunId: "TPV-OLD",
            status: "passed",
            recordNature: "qa-evidence",
            environment: "synthetic",
            commitSha: "main",
            evidenceJson: { description: "legacy free text" },
        }] },
    });
    const result = await runSharePointSync({ domains: ["qaAnnotations"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    assert.equal(result.synced, 0);
    assert.equal(result.domains.qaAnnotations.skipped, 1);
    assert.equal(deps._uploads.length, 0);
    assert.equal(deps._rows.get("SHAREPOINT_SYNC_CURSOR_qaAnnotations").payload.id, "legacy-qa-row");
});

test("C3 CMS source revision is sanitized and bounded to 120 characters", async () => {
    const revision = "revision/".repeat(40);
    const deps = makeDeps({ pages: { 0: [{
        _id: "cms-revision-bounded",
        _revision: revision,
        _updatedDate: "2026-12-22T11:00:00.000Z",
        clockInAt: "2026-12-22T08:00:00.000Z",
    }] } });
    const result = await runSharePointSync({ domains: ["labor"], deps });
    assert.equal(result.status, "SUCCESS", JSON.stringify(result));
    const artifact = deps._uploads[0];
    assert.equal(artifact.content.sourceRevision.length, 120);
    assert.match(artifact.content.sourceRevision, /^[A-Za-z0-9._-]{1,120}$/);
    assert.ok(artifact.fileName.length <= 120);
});
