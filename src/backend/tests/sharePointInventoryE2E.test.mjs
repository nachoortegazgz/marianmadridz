import assert from "node:assert/strict";
import test from "node:test";
import { runSharePointInventoryE2E } from "../exports/sharePointInventoryE2E.js";

const fixedNow = () => new Date("2026-12-28T10:30:00.000Z");
const validDependencies = (overrides = {}) => ({
    getSecret: async () => "synthetic-secret",
    fetchFn: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    preflight: async () => ({ status: "OK" }),
    searchInventoryItems: async () => ({
        inventoryItems: [{
            _id: "live-inventory-id",
            updatedDate: "2026-11-09T05:38:45.542Z",
            product: { variantSku: "LIVE-SKU-DO-NOT-EXPORT" },
        }],
        pagingMetadata: { total: 30, cursors: { next: "next-cursor" } },
    }),
    uploadArtifact: async (artifact) => ({
        itemId: "sharepoint-item-id",
        fileName: artifact.fileName,
        folderPath: "06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/2026/11",
        contentChecksum: "a".repeat(64),
        webUrl: "https://sharepoint.invalid/qa-e2e.json",
        alreadyExisted: false,
    }),
    now: fixedNow,
    ...overrides,
});

test("SharePoint inventory E2E preflights app-only, probes Wix Catalog V3, and writes only a synthetic annotation", async () => {
    let sourceQuery;
    let uploadedArtifact;
    const deps = validDependencies({
        searchInventoryItems: async (query) => {
            sourceQuery = query;
            return {
                inventoryItems: [{
                    _id: "live-inventory-id",
                    updatedDate: "2026-11-09T05:38:45.542Z",
                    product: { variantSku: "LIVE-SKU-DO-NOT-EXPORT" },
                }],
                pagingMetadata: { total: 30, cursors: { next: "next-cursor" } },
            };
        },
        uploadArtifact: async (artifact) => {
            uploadedArtifact = artifact;
            return validDependencies().uploadArtifact(artifact);
        },
    });
    const result = await runSharePointInventoryE2E(deps);

    assert.equal(result.status, "PASS");
    assert.equal(result.appOnlyPreflight, "PASS");
    assert.deepEqual(sourceQuery, { cursorPaging: { limit: 1 } });
    assert.equal(result.wixInventoryRead.recordsObserved, 1);
    assert.equal(result.wixInventoryRead.totalAvailable, 30);
    assert.equal(result.wixInventoryRead.sourceTimestampUsedForRouting, true);
    assert.equal(result.wixInventoryRead.occurredAt, "2026-11-09T05:38:45.542Z");
    assert.equal(result.sharePoint.readBackSha256Verified, true);
    assert.match(result.sharePoint.folderPath, /2026\/11$/);
    assert.equal(uploadedArtifact.occurredAt, "2026-11-09T05:38:45.542Z");
    assert.equal(uploadedArtifact.sourceDomain, "inventory");
    assert.match(uploadedArtifact.fileName, /^QA-E2E-INVENTORY-[0-9TZ]+\.json$/);
    assert.equal(uploadedArtifact.content.dataClassification, "SYNTHETIC_TEST");
    assert.equal(uploadedArtifact.content.sourceRead.businessRecordsExported, 0);
    assert.equal(uploadedArtifact.content.cursorAdvanced, false);
    assert.equal(JSON.stringify(uploadedArtifact.content).includes("LIVE-SKU-DO-NOT-EXPORT"), false);
    assert.equal(JSON.stringify(uploadedArtifact.content).includes("live-inventory-id"), false);
    assert.deepEqual(result.mutations, {
        wixBusinessRecords: 0,
        cmsRecords: 0,
        syncCursors: 0,
        aeatRecords: 0,
    });
});

test("SharePoint inventory E2E stops before Wix reads or SharePoint writes when app-only preflight is blocked", async () => {
    let reads = 0;
    let writes = 0;
    const result = await runSharePointInventoryE2E(validDependencies({
        preflight: async () => ({ status: "BLOCKED", error: { code: "GRAPH_APP_ROLE_MISSING_SITES_SELECTED" } }),
        searchInventoryItems: async () => { reads += 1; return { inventoryItems: [{}] }; },
        uploadArtifact: async () => { writes += 1; return {}; },
    }));
    assert.equal(result.status, "BLOCKED");
    assert.equal(result.stage, "APP_ONLY_PREFLIGHT");
    assert.equal(result.code, "GRAPH_APP_ROLE_MISSING_SITES_SELECTED");
    assert.equal(reads, 0);
    assert.equal(writes, 0);
});

test("SharePoint inventory E2E fails closed on empty or invalid Wix inventory response", async () => {
    for (const response of [{ inventoryItems: [] }, { products: [] }]) {
        let writes = 0;
        const result = await runSharePointInventoryE2E(validDependencies({
            searchInventoryItems: async () => response,
            uploadArtifact: async () => { writes += 1; return {}; },
        }));
        assert.equal(result.status, "BLOCKED");
        assert.equal(result.stage, "WIX_INVENTORY_READ");
        assert.equal(writes, 0);
    }
});

test("SharePoint inventory E2E reports a safe writer failure without exposing provider messages", async () => {
    const result = await runSharePointInventoryE2E(validDependencies({
        uploadArtifact: async () => {
            const error = new Error("secret-bearing provider response");
            error.code = "C3_GRAPH_READBACK_CHECKSUM_MISMATCH";
            throw error;
        },
    }));
    assert.equal(result.status, "FAILED");
    assert.equal(result.stage, "SHAREPOINT_CANONICAL_WRITE");
    assert.equal(result.code, "C3_GRAPH_READBACK_CHECKSUM_MISMATCH");
    assert.equal(JSON.stringify(result).includes("secret-bearing"), false);
});
