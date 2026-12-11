import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

await import("./loader.mjs");
const { uploadAndVerifySharePointPackage, verifySharePointAppOnlyConnection } = await import("../exports/sharePointGraph.js");

const originalFetch = globalThis.fetch;
const originalGraphFlag = globalThis.__mmGraphFetchInstalled;
const secretState = globalThis.__mmSecretsState || (globalThis.__mmSecretsState = { _map: {}, _default: "mock-secret" });
Object.assign(secretState._map, {
    MM_GRAPH_TENANT_ID: "tenant-qa",
    MM_GRAPH_CLIENT_ID: "client-qa",
    MM_GRAPH_CLIENT_SECRET: "secret-qa-only-in-memory",
    MM_GRAPH_SITE_ID: "site-qa",
    MM_GRAPH_DRIVE_ID: "drive-qa",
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
        artifactPurpose: "ACCOUNTING_REVIEW_DRAFT",
        legalUseStatus: "INTERNAL_DRAFT_ONLY",
    },
    content,
};

function response(status, body, textValue, headers = {}) {
    const text = textValue === undefined
        ? (typeof body === "string" ? body : JSON.stringify(body ?? {}))
        : textValue;
    return {
        status,
        ok: status >= 200 && status < 300,
        headers: { get: (name) => headers[String(name).toLowerCase()] ?? null },
        text: async () => text,
    };
}

function installGraphMock({ readback = serialized, conflictFolder = false, uploadStatus = 201, malformedUpload = false, siteAccessStatus = 200, siteDrive429Once = false, paginatedFolderList = false } = {}) {
    const calls = [];
    let folderListCalls = 0;
    let siteDriveCalls = 0;
    globalThis.__mmGraphFetchInstalled = true;
    globalThis.fetch = async (input, init = {}) => {
        const url = new URL(typeof input === "string" ? input : input.url);
        const method = String(init.method || "GET").toUpperCase();
        calls.push({ host: url.hostname, path: url.pathname, method, search: url.search });

        if (url.hostname === "login.microsoftonline.com" && method === "POST") {
            return response(200, { access_token: "offline-graph-token" });
        }
        if (url.hostname !== "graph.microsoft.com") {
            throw new Error("TEST_UNEXPECTED_HOST:" + url.hostname);
        }
        if (url.pathname === "/v1.0/sites/site-qa/drives" && method === "GET") {
            siteDriveCalls += 1;
            if (siteDrive429Once && siteDriveCalls === 1) return response(429, { error: { code: "throttled" } }, undefined, { "retry-after": "0" });
            if (siteAccessStatus !== 200) return response(siteAccessStatus, { error: { code: "accessDenied" } });
            return response(200, { value: [{ id: "drive-qa", name: "MarianMadrid_RegistroFiscal" }] });
        }
        if (url.pathname === "/v1.0/drives/drive-qa/root" && method === "GET") {
            return response(200, { id: "root-qa" });
        }
        if (url.pathname === "/v1.0/drives/drive-qa/items/root-qa/children" && method === "GET") {
            folderListCalls += 1;
            if (paginatedFolderList && !url.searchParams.has("page")) {
                return response(200, { value: [], "@odata.nextLink": "https://graph.microsoft.com/v1.0/drives/drive-qa/items/root-qa/children?page=2" });
            }
            const existing = (conflictFolder && folderListCalls > 1) ||
                (paginatedFolderList && url.searchParams.get("page") === "2")
                ? [{ id: "folder-existing", name: "_QA_SINTETICO", folder: {} }]
                : [];
            return response(200, { value: existing });
        }
        if (url.pathname === "/v1.0/drives/drive-qa/items/root-qa/children" && method === "POST") {
            assert.match(url.search, /%40microsoft\.graph\.conflictBehavior=fail/);
            if (conflictFolder) return response(409, { error: { code: "nameAlreadyExists" } });
            return response(201, { id: "folder-created", folder: {} });
        }
        if (url.pathname.includes("/root:/_QA_SINTETICO/") && method === "PUT") {
            assert.match(url.search, /%40microsoft\.graph\.conflictBehavior=fail/);
            if (typeof init.body === "string" && init.body.length < 100000) assert.equal(init.body, serialized);
            if (uploadStatus !== 201) return response(uploadStatus, { error: { code: "uploadRejected" } });
            return response(201, malformedUpload ? {} : { id: "file-qa", webUrl: "https://sharepoint.example.test/file-qa" });
        }
        if (url.pathname === "/v1.0/drives/drive-qa/items/file-qa/content" && method === "GET") {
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

test("SharePoint upload creates the approved synthetic folder, uploads once and verifies bytes by SHA-256", async () => {
    const calls = installGraphMock();
    const result = await uploadAndVerifySharePointPackage(artifact);

    assert.equal(result.itemId, "file-qa");
    assert.equal(result.contentChecksum, checksum);
    assert.equal(result.alreadyExisted, false);
    assert.equal(calls.filter((call) => call.method === "PUT").length, 1);
    assert.ok(calls.some((call) => call.method === "POST" && call.search.includes("conflictBehavior=fail")));
    assert.ok(calls.some((call) => call.method === "GET" && call.path.endsWith("/items/file-qa/content")));
});

test("SharePoint folder-create conflict is reconciled by read-back without a second create", async () => {
    const calls = installGraphMock({ conflictFolder: true });
    const result = await uploadAndVerifySharePointPackage(artifact);

    assert.equal(result.itemId, "file-qa");
    assert.equal(calls.filter((call) => call.host === "graph.microsoft.com" && call.method === "POST").length, 1);
    assert.ok(calls.filter((call) => call.method === "GET" && call.path.endsWith("/items/root-qa/children")).length >= 2);
});

test("SharePoint upload fails closed when downloaded bytes do not match the prepared checksum", async () => {
    installGraphMock({ readback: "tampered-content" });
    await assert.rejects(
        uploadAndVerifySharePointPackage(artifact),
        { code: "C3_GRAPH_READBACK_CHECKSUM_MISMATCH" },
    );
});


test("app-only diagnostic preserves token acquisition when Graph denies the site with 403", async () => {
    const calls = installGraphMock({ siteAccessStatus: 403 });
    const result = await verifySharePointAppOnlyConnection();
    assert.equal(result.status, "ERROR");
    assert.equal(result.tokenAcquired, true);
    assert.equal(result.siteAccessible, false);
    assert.equal(result.targetLibraryVerified, false);
    assert.equal(result.errorCode, "C3_GRAPH_SITE_ACCESS_DENIED");
    assert.equal(calls.filter((call) => call.host === "login.microsoftonline.com").length, 1);
    assert.equal(calls.filter((call) => call.host === "graph.microsoft.com").length, 1);
});

test("Graph GET retries a throttled response once using Retry-After", async () => {
    const calls = installGraphMock({ siteDrive429Once: true });
    const result = await uploadAndVerifySharePointPackage(artifact);
    assert.equal(result.itemId, "file-qa");
    assert.equal(calls.filter((call) => call.path === "/v1.0/sites/site-qa/drives").length, 2);
});

test("Graph folder listing follows nextLink and discovers the QA folder on page two", async () => {
    const calls = installGraphMock({ paginatedFolderList: true });
    const result = await uploadAndVerifySharePointPackage(artifact);
    assert.equal(result.itemId, "file-qa");
    assert.ok(calls.some((call) => call.search.includes("page=2")));
    assert.equal(calls.filter((call) => call.host === "graph.microsoft.com" && call.method === "POST").length, 0);
});

test("Graph upload maps an HTTP 413 response to a stable failure without read-back", async () => {
    const calls = installGraphMock({ uploadStatus: 413 });
    await assert.rejects(uploadAndVerifySharePointPackage(artifact), { code: "C3_GRAPH_UPLOAD_FAILED" });
    assert.equal(calls.filter((call) => call.method === "PUT").length, 1);
    assert.equal(calls.filter((call) => call.path.endsWith("/content") && call.method === "GET").length, 0);
});

test("Graph upload rejects a successful response without an item id", async () => {
    installGraphMock({ malformedUpload: true });
    await assert.rejects(uploadAndVerifySharePointPackage(artifact), { code: "C3_GRAPH_ITEM_ID_MISSING" });
});

test("C3 package size limit is enforced before credentials or Graph are accessed", async () => {
    const oversizedContent = { issuer: { issuerTaxId: "B00000000" }, records: [], note: "x".repeat(4 * 1024 * 1024 + 1) };
    const oversizedSerialized = JSON.stringify(oversizedContent);
    const oversizedArtifact = {
        manifest: { ...artifact.manifest, contentChecksum: createHash("sha256").update(oversizedSerialized, "utf8").digest("hex") },
        content: oversizedContent,
    };
    const calls = installGraphMock();
    await assert.rejects(uploadAndVerifySharePointPackage(oversizedArtifact), { code: "C3_GRAPH_UPLOAD_SIZE_LIMIT_EXCEEDED" });
    assert.equal(calls.length, 0);
});
