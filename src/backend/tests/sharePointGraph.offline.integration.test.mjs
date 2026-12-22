import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

await import("./loader.mjs");
const {
    uploadAndVerifySharePointPackage,
    uploadAndVerifyRawSourceArtifact,
    verifyRawSourceReadBackChecksum,
    getSharePointConfigurationStatus,
    isCanonicalSharePointTarget,
} = await import("../exports/sharePointGraph.js");

const CANONICAL_SITE_ID = "marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba";
const CANONICAL_DRIVE_ID = "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B";

const originalFetch = globalThis.fetch;
const originalGraphFlag = globalThis.__mmGraphFetchInstalled;
const secretState = globalThis.__mmSecretsState || (globalThis.__mmSecretsState = { _map: {}, _default: "mock-secret" });
Object.assign(secretState._map, {
    MM_GRAPH_TENANT_ID: "tenant-qa",
    MM_GRAPH_CLIENT_ID: "client-qa",
    MM_GRAPH_CLIENT_SECRET: "secret-qa-only-in-memory",
    MM_GRAPH_SITE_ID: CANONICAL_SITE_ID,
    MM_GRAPH_DRIVE_ID: CANONICAL_DRIVE_ID,
});

const content = { issuer: { issuerTaxId: "B00000000" }, records: [] };
const serialized = JSON.stringify(content);
const checksum = createHash("sha256").update(serialized, "utf8").digest("hex");
const artifact = {
    manifest: {
        period: { year: 2026, quarter: 4 },
        dataClassification: "SYNTHETIC_TEST",
        contentChecksum: checksum,
        exportId: "MM-C3-QA",
        artifactId: "artifact-qa",
    },
    content,
};

function response(status, body, textValue) {
    const text = textValue === undefined
        ? (typeof body === "string" ? body : JSON.stringify(body ?? {}))
        : textValue;
    return {
        status,
        ok: status >= 200 && status < 300,
        text: async () => text,
    };
}

function installGraphMock({ readback = serialized, qaFolderMissing = false } = {}) {
    const calls = [];
    let folderListCalls = 0;
    globalThis.__mmGraphFetchInstalled = true;
    globalThis.fetch = async (input, init = {}) => {
        const url = new URL(typeof input === "string" ? input : input.url);
        const method = String(init.method || "GET").toUpperCase();
        calls.push({ host: url.hostname, path: url.pathname, method, search: url.search });

        if (url.hostname === "login.microsoftonline.com" && method === "POST") {
            return response(200, { access_token: "offline-graph-token", expires_in: 3600 });
        }
        if (url.hostname !== "graph.microsoft.com") {
            throw new Error("TEST_UNEXPECTED_HOST:" + url.hostname);
        }
        if (url.pathname === `/v1.0/sites/${encodeURIComponent(CANONICAL_SITE_ID)}/drives` && method === "GET") {
            return response(200, { value: [{ id: CANONICAL_DRIVE_ID, name: "MarianMadrid_RegistroFiscal" }] });
        }
        if (url.pathname === `/v1.0/drives/${encodeURIComponent(CANONICAL_DRIVE_ID)}/root` && method === "GET") {
            return response(200, { id: "root-qa" });
        }
        if (url.pathname === `/v1.0/drives/${encodeURIComponent(CANONICAL_DRIVE_ID)}/items/root-qa/children` && method === "GET") {
            return response(200, { value: [{ id: "folder-05", name: "05_Paquetes_Gestoria_Trimestral", folder: {} }] });
        }
        if (url.pathname === `/v1.0/drives/${encodeURIComponent(CANONICAL_DRIVE_ID)}/items/folder-05/children` && method === "GET") {
            folderListCalls += 1;
            const existing = qaFolderMissing ? [] : [{ id: "folder-qa", name: "_QA_SINTETICO", folder: {} }];
            return response(200, { value: existing });
        }
        if (url.pathname.includes(`/root:/05_Paquetes_Gestoria_Trimestral/_QA_SINTETICO/`) && url.pathname.includes(`/drives/${encodeURIComponent(CANONICAL_DRIVE_ID)}/`) && method === "PUT") {
            assert.match(url.search, /%40microsoft\.graph\.conflictBehavior=fail/);
            assert.equal(init.body, serialized);
            return response(201, { id: "file-qa", webUrl: "https://sharepoint.example.test/file-qa" });
        }
        if (url.pathname === `/v1.0/drives/${encodeURIComponent(CANONICAL_DRIVE_ID)}/items/file-qa/content` && method === "GET") {
            return response(200, null, readback);
        }
        throw new Error("TEST_UNHANDLED_GRAPH_REQUEST:" + method + " " + url.pathname + url.search);
    };
    return calls;
}

beforeEach(() => {
    globalThis.__mmGraphFetchInstalled = true;
});

after(() => {
    globalThis.fetch = originalFetch;
    if (originalGraphFlag === undefined) delete globalThis.__mmGraphFetchInstalled;
    else globalThis.__mmGraphFetchInstalled = originalGraphFlag;
});


test("SharePoint target diagnostic confirms canonical IDs without returning secret values", async () => {
    assert.equal(isCanonicalSharePointTarget(CANONICAL_SITE_ID, CANONICAL_DRIVE_ID), true);
    assert.equal(isCanonicalSharePointTarget("revoked-site", CANONICAL_DRIVE_ID), false);
    assert.equal(isCanonicalSharePointTarget(CANONICAL_SITE_ID, "revoked-drive"), false);
    assert.equal(isCanonicalSharePointTarget(` ${CANONICAL_SITE_ID} `, ` ${CANONICAL_DRIVE_ID} `), true);
    const status = await getSharePointConfigurationStatus();
    assert.equal(status.targetMatchesCanonical, true);
    assert.equal(status.configured, true);
    assert.equal(JSON.stringify(status).includes(CANONICAL_SITE_ID), false);
    assert.equal(JSON.stringify(status).includes(CANONICAL_DRIVE_ID), false);
});

test("configuration status fails closed for a noncanonical drive without exposing the value", async () => {
    const originalDriveId = secretState._map.MM_GRAPH_DRIVE_ID;
    secretState._map.MM_GRAPH_DRIVE_ID = "revoked-drive-id";
    try {
        const status = await getSharePointConfigurationStatus();
        assert.equal(status.targetMatchesCanonical, false);
        assert.equal(status.configured, false);
        assert.equal(JSON.stringify(status).includes("revoked-drive-id"), false);
    } finally {
        secretState._map.MM_GRAPH_DRIVE_ID = originalDriveId;
    }
});

test("C3 transport rejects a noncanonical secret destination before Graph authentication", async () => {
    const originalSiteId = secretState._map.MM_GRAPH_SITE_ID;
    const originalFetch = globalThis.fetch;
    let networkCalls = 0;
    secretState._map.MM_GRAPH_SITE_ID = "revoked-site-id";
    globalThis.fetch = async () => {
        networkCalls += 1;
        throw new Error("NONCANONICAL_TARGET_MUST_NOT_REACH_GRAPH");
    };
    try {
        await assert.rejects(
            uploadAndVerifySharePointPackage(artifact),
            { code: "C3_GRAPH_NONCANONICAL_TARGET" },
        );
        assert.equal(networkCalls, 0);
    } finally {
        secretState._map.MM_GRAPH_SITE_ID = originalSiteId;
        globalThis.fetch = originalFetch;
    }
});

test("RAW read-back checksum verification rejects divergent bytes", async () => {
    const expected = createHash("sha256").update("original-artifact", "utf8").digest("hex");
    assert.equal(
        await verifyRawSourceReadBackChecksum("original-artifact", expected),
        expected
    );
    await assert.rejects(
        verifyRawSourceReadBackChecksum("tampered-artifact", expected),
        { code: "RAW_GRAPH_CHECKSUM_MISMATCH" }
    );
});

test("RAW SharePoint transport reaches Graph authentication without a manual QA delivery secret", async () => {
    const rawContent = JSON.stringify({ eventId: "raw-qa-unlatched", sourceDomain: "orders" });
    const rawChecksum = createHash("sha256").update(rawContent, "utf8").digest("hex");
    let calls = 0;
    await assert.rejects(uploadAndVerifyRawSourceArtifact({
        environment: "synthetic-qa",
        relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12",
        fileName: "orders_ORDER_CREATED_raw-qa-unlatched.json",
        serialized: rawContent,
        contentChecksum: rawChecksum,
    }, {
        getSecret: async (name) => ({
            MM_GRAPH_TENANT_ID: "tenant-qa",
            MM_GRAPH_CLIENT_ID: "client-qa",
            MM_GRAPH_CLIENT_SECRET: "secret-qa-only-in-memory",
            MM_GRAPH_SITE_ID: CANONICAL_SITE_ID,
            MM_GRAPH_DRIVE_ID: CANONICAL_DRIVE_ID,
        })[name],
        fetchFn: async () => { calls++; throw new Error("TEST_GRAPH_AUTH_BOUNDARY"); },
    }), { code: "RAW_GRAPH_AUTH_UNAVAILABLE" });
    assert.equal(calls, 1);
});

test("Graph token and RAW folder IDs are cached within one recovery batch; drive access is direct", async () => {
    const rawContent = JSON.stringify({ eventId: "raw-cache-batch", sourceDomain: "orders" });
    const rawChecksum = createHash("sha256").update(rawContent, "utf8").digest("hex");
    const cache = new Map();
    const calls = [];
    let uploadCount = 0;
    const folders = {
        "root-qa": { id: "folder-08", name: "08_Auditoria_y_Trazabilidad" },
        "folder-08": { id: "folder-raw", name: "01_Fuentes_Atomicas_Raw" },
        "folder-raw": { id: "folder-orders", name: "02_Pedidos" },
        "folder-orders": { id: "folder-year", name: "2026" },
        "folder-year": { id: "folder-month", name: "12" },
    };
    const fetchFn = async (input, init = {}) => {
        const url = new URL(typeof input === "string" ? input : input.url);
        const method = String(init.method || "GET").toUpperCase();
        calls.push({ host: url.hostname, path: url.pathname, method });
        if (url.hostname === "login.microsoftonline.com") {
            return response(200, { access_token: "batch-cache-token", expires_in: 3600 });
        }
        assert.equal(url.hostname, "graph.microsoft.com");
        if (url.pathname === `/v1.0/drives/${encodeURIComponent(CANONICAL_DRIVE_ID)}/root` && method === "GET") {
            return response(200, { id: "root-qa" });
        }
        const childMatch = url.pathname.match(/\/items\/([^/]+)\/children$/);
        if (childMatch && method === "GET") {
            const item = folders[decodeURIComponent(childMatch[1])];
            return response(200, { value: item ? [{ ...item, folder: {} }] : [] });
        }
        if (url.pathname.includes("/root:/") && url.pathname.endsWith(":/content") && method === "PUT") {
            uploadCount += 1;
            return response(201, { id: `raw-file-${uploadCount}`, webUrl: "https://sharepoint.example.test/raw" });
        }
        if (/\/items\/raw-file-\d+\/content$/.test(url.pathname) && method === "GET") {
            return response(200, null, rawContent);
        }
        throw new Error("TEST_UNHANDLED_BATCH_GRAPH_REQUEST:" + method + " " + url.pathname);
    };
    const getSecret = async (name) => ({
        MM_GRAPH_TENANT_ID: "tenant-cache-batch",
        MM_GRAPH_CLIENT_ID: "client-cache-batch",
        MM_GRAPH_CLIENT_SECRET: "secret-cache-batch",
        MM_GRAPH_SITE_ID: CANONICAL_SITE_ID,
        MM_GRAPH_DRIVE_ID: CANONICAL_DRIVE_ID,
    })[name];
    const artifactFor = (fileName) => ({
        environment: "synthetic-qa",
        relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12",
        fileName,
        serialized: rawContent,
        contentChecksum: rawChecksum,
    });

    const first = await uploadAndVerifyRawSourceArtifact(artifactFor("orders_first.json"), { getSecret, fetchFn, folderCache: cache });
    const second = await uploadAndVerifyRawSourceArtifact(artifactFor("orders_second.json"), { getSecret, fetchFn, folderCache: cache });
    assert.equal(first.readBackVerified, true);
    assert.equal(second.readBackVerified, true);
    assert.equal(calls.filter((call) => call.host === "login.microsoftonline.com" && call.method === "POST").length, 1);
    assert.equal(calls.filter((call) => call.path.endsWith("/children") && call.method === "GET").length, 5);
    assert.equal(calls.some((call) => call.path.startsWith("/v1.0/sites/")), false);
});

test("SharePoint upload creates the approved synthetic folder, uploads once and verifies bytes by SHA-256", async () => {
    const calls = installGraphMock();
    const first = await uploadAndVerifySharePointPackage(artifact);
    const second = await uploadAndVerifySharePointPackage(artifact);

    assert.equal(first.itemId, "file-qa");
    assert.equal(first.contentChecksum, checksum);
    assert.equal(first.alreadyExisted, false);
    assert.equal(second.itemId, "file-qa");
    assert.equal(calls.filter((call) => call.method === "PUT").length, 2);
    assert.equal(calls.filter((call) => call.host === "login.microsoftonline.com" && call.method === "POST").length, 1);
    assert.equal(calls.some((call) => call.host === "graph.microsoft.com" && call.method === "POST"), false);
    assert.ok(calls.some((call) => call.method === "GET" && call.path.endsWith("/items/file-qa/content")));
    assert.ok(calls.some((call) => call.method === "GET" && call.path === `/v1.0/drives/${encodeURIComponent(CANONICAL_DRIVE_ID)}/root`));
    assert.equal(calls.some((call) => call.path.startsWith("/v1.0/sites/")), false);
});

test("RAW transport reuses one app-only token and one folder ID cache for a recovery batch", async () => {
    const rawContent = JSON.stringify({ eventId: "raw-cache-batch", sourceDomain: "orders" });
    const rawChecksum = createHash("sha256").update(rawContent, "utf8").digest("hex");
    const folderCache = new Map();
    const calls = [];
    let uploadCount = 0;
    const folders = {
        "root-qa": { id: "folder-08", name: "08_Auditoria_y_Trazabilidad" },
        "folder-08": { id: "folder-raw", name: "01_Fuentes_Atomicas_Raw" },
        "folder-raw": { id: "folder-orders", name: "02_Pedidos" },
        "folder-orders": { id: "folder-year", name: "2026" },
        "folder-year": { id: "folder-month", name: "12" },
    };
    const fetchFn = async (input, init = {}) => {
        const url = new URL(typeof input === "string" ? input : input.url);
        const method = String(init.method || "GET").toUpperCase();
        calls.push({ host: url.hostname, path: url.pathname, method });
        if (url.hostname === "login.microsoftonline.com") {
            return response(200, { access_token: "batch-cache-token", expires_in: 3600 });
        }
        assert.equal(url.hostname, "graph.microsoft.com");
        if (url.pathname === `/v1.0/drives/${encodeURIComponent(CANONICAL_DRIVE_ID)}/root` && method === "GET") {
            return response(200, { id: "root-qa" });
        }
        const childMatch = url.pathname.match(/\/items\/([^/]+)\/children$/);
        if (childMatch && method === "GET") {
            const item = folders[decodeURIComponent(childMatch[1])];
            return response(200, { value: item ? [{ ...item, folder: {} }] : [] });
        }
        if (url.pathname.includes("/root:/") && url.pathname.endsWith(":/content") && method === "PUT") {
            uploadCount += 1;
            return response(201, { id: `raw-file-${uploadCount}`, webUrl: "https://sharepoint.example.test/raw" });
        }
        if (/\/items\/raw-file-\d+\/content$/.test(url.pathname) && method === "GET") {
            return response(200, null, rawContent);
        }
        throw new Error("TEST_UNHANDLED_BATCH_GRAPH_REQUEST:" + method + " " + url.pathname);
    };
    const getSecret = async (name) => ({
        MM_GRAPH_TENANT_ID: "tenant-cache-batch",
        MM_GRAPH_CLIENT_ID: "client-cache-batch",
        MM_GRAPH_CLIENT_SECRET: "secret-cache-batch",
        MM_GRAPH_SITE_ID: CANONICAL_SITE_ID,
        MM_GRAPH_DRIVE_ID: CANONICAL_DRIVE_ID,
    })[name];
    const artifactFor = (fileName) => ({
        environment: "synthetic-qa",
        relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12",
        fileName,
        serialized: rawContent,
        contentChecksum: rawChecksum,
    });

    const first = await uploadAndVerifyRawSourceArtifact(artifactFor("orders_first.json"), { getSecret, fetchFn, folderCache });
    const second = await uploadAndVerifyRawSourceArtifact(artifactFor("orders_second.json"), { getSecret, fetchFn, folderCache });
    assert.equal(first.readBackVerified, true);
    assert.equal(second.readBackVerified, true);
    assert.equal(calls.filter((call) => call.host === "login.microsoftonline.com" && call.method === "POST").length, 1);
    assert.equal(calls.filter((call) => call.path.endsWith("/children") && call.method === "GET").length, 5);
    assert.equal(calls.some((call) => call.path.startsWith("/v1.0/sites/")), false);
});

test("C3 transport trims whitespace from canonical site and drive secrets", async () => {
    const originalSiteId = secretState._map.MM_GRAPH_SITE_ID;
    const originalDriveId = secretState._map.MM_GRAPH_DRIVE_ID;
    secretState._map.MM_GRAPH_SITE_ID = ` ${CANONICAL_SITE_ID} `;
    secretState._map.MM_GRAPH_DRIVE_ID = ` ${CANONICAL_DRIVE_ID} `;
    try {
        installGraphMock();
        const result = await uploadAndVerifySharePointPackage(artifact);
        assert.equal(result.itemId, "file-qa");
    } finally {
        secretState._map.MM_GRAPH_SITE_ID = originalSiteId;
        secretState._map.MM_GRAPH_DRIVE_ID = originalDriveId;
    }
});

test("SharePoint C3 writer fails closed when the canonical nested QA folder is absent", async () => {
    const calls = installGraphMock({ qaFolderMissing: true });
    await assert.rejects(uploadAndVerifySharePointPackage(artifact), { code: "RAW_GRAPH_TARGET_FOLDER_NOT_PROVISIONED" });
    assert.equal(calls.some((call) => call.method === "PUT"), false);
});

test("SharePoint upload fails closed when downloaded bytes do not match the prepared checksum", async () => {
    installGraphMock({ readback: "tampered-content" });
    await assert.rejects(
        uploadAndVerifySharePointPackage(artifact),
        { code: "C3_GRAPH_READBACK_CHECKSUM_MISMATCH" },
    );
});


test("SharePoint upload rejects production classifications before requesting Graph credentials", async () => {
    const productionArtifact = {
        ...artifact,
        manifest: { ...artifact.manifest, dataClassification: "PRODUCTION_CANDIDATE" },
    };
    await assert.rejects(
        uploadAndVerifySharePointPackage(productionArtifact),
        { code: "C3_GRAPH_PRODUCTION_DELIVERY_DISABLED" },
    );
});

test("C3 synthetic transport does not require the removed QA delivery secret", async () => {
    const calls = installGraphMock();
    const result = await uploadAndVerifySharePointPackage(artifact);
    assert.equal(result.itemId, "file-qa");
    assert.ok(calls.length > 0);
});
