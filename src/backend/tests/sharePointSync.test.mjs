import test from "node:test";
import assert from "node:assert/strict";
import { runSharePointSync } from "backend/exports/sharePointSync";
import { SHAREPOINT_SYNC_CONFIG } from "backend/internalConfig";
import fs from "node:fs";
import path from "node:path";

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
            if (!row || row.controlType !== options.condition.filter.controlType ||
                row.version !== options.condition.filter.version) return { updatedItemIds: [] };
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
            return { contentChecksum: "a".repeat(64), alreadyExisted: Boolean(overrides.alreadyExisted) };
        },
        notifyOperationalAlert: async () => ({ created: true }),
        getBooking: async (id) => ({ bookingId: id }),
        searchOrders: async (args) => {
            assert.deepEqual(Object.keys(args).sort(), ["cursorPaging", "filter", "sort"]);
            assert.equal(args.cursorPaging.limit, SHAREPOINT_SYNC_CONFIG.BATCH_LIMIT);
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
    assert.equal(deps._uploads[0].content.schemaVersion, "mm-sp-sync/v1");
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
    assert.deepEqual(Object.keys(called).sort(), ["cursorPaging", "filter", "sort"]);
    assert.deepEqual(called.sort, [{ fieldName: "_updatedDate", order: "ASC" }]);
    assert.equal(called.cursorPaging.limit, 25);
    assert.equal(typeof called.filter._updatedDate.$gte, "string");
    assert.equal(typeof called.filter._updatedDate.$lte, "string");
    assert.equal(called.search, undefined);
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

test("F1-T5 installed @wix/ecom declarations expose the SDK methods and CursorSearch contract when present", () => {
    const packageRoot = path.resolve(process.cwd(), "node_modules/@wix/ecom");
    const pkg = JSON.parse(fs.readFileSync(path.join(packageRoot, "package.json"), "utf8"));
    assert.equal(pkg.version, "1.0.2539");
    const declarationRoots = [
        path.resolve(process.cwd(), "node_modules/@wix/auto_sdk_ecom_orders"),
        path.resolve(process.cwd(), "node_modules/@wix/auto_sdk_ecom_order-transactions"),
    ];
    const readDeclarations = (root) => {
        if (!fs.existsSync(root)) return "";
        const files = [];
        const walk = (directory) => {
            for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
                if (entry.name === "node_modules") continue;
                const fullPath = path.join(directory, entry.name);
                if (entry.isDirectory()) walk(fullPath);
                else if (/\\.d\\.(?:ts|mts|cts)$/.test(entry.name)) files.push(fullPath);
            }
        };
        walk(root);
        return files.map((file) => fs.readFileSync(file, "utf8")).join("\\n");
    };
    const [ordersTypes, transactionTypes] = declarationRoots.map(readDeclarations);
    if (!ordersTypes || !transactionTypes) {
        console.log("@wix/ecom SDK declaration subpackages unavailable; official Wix SDK contract remains the source of truth.");
        return;
    }
    assert.match(ordersTypes, /searchOrders/);
    assert.match(ordersTypes, /CursorSearch/);
    assert.match(transactionTypes, /listTransactionsForSingleOrder/);
    assert.match(transactionTypes, /orderId:\\s*string/);
    console.log("@wix/ecom@1.0.2539 installed declarations confirm searchOrders(CursorSearch) and listTransactionsForSingleOrder(orderId: string).");
});
