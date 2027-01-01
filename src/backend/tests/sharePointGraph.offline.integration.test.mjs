import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

await import("./loader.mjs");
const { runSharePointLibraryCanary } = await import("../exports/sharePointCanaryCore.js");
const {
    uploadAndVerifySharePointPackage,
    getSharePointConfigurationStatus,
    isCanonicalSharePointTarget,
    uploadAndVerifyCanonicalArtifact,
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
            const existing = qaFolderMissing ? [] : [{ id: "folder-quarter", name: "2026-T4", folder: {} }];
            return response(200, { value: existing });
        }
        if (url.pathname.includes(`/root:/05_Paquetes_Gestoria_Trimestral/2026-T4/`) && url.pathname.includes(`/drives/${encodeURIComponent(CANONICAL_DRIVE_ID)}/`) && method === "PUT") {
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

test("SharePoint upload resolves the provisioned quarterly folder, uploads once and verifies bytes by SHA-256", async () => {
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
    assert.ok(calls.some((call) => call.method === "GET" && call.path.endsWith("/items/folder-05/children")));
    const uploadCall = calls.find((call) => call.method === "PUT");
    assert.ok(uploadCall?.path.includes("/root:/05_Paquetes_Gestoria_Trimestral/2026-T4/"));
    assert.equal(uploadCall?.path.includes("/2026/T4/"), false);
    assert.ok(calls.some((call) => call.method === "GET" && call.path === `/v1.0/drives/${encodeURIComponent(CANONICAL_DRIVE_ID)}/root`));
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

test("SharePoint C3 writer fails closed when the canonical quarterly folder is absent", async () => {
    const calls = installGraphMock({ qaFolderMissing: true });
    await assert.rejects(uploadAndVerifySharePointPackage(artifact), { code: "C3_GRAPH_TARGET_FOLDER_NOT_PROVISIONED" });
    assert.equal(calls.some((call) => call.method === "PUT"), false);
});

test("SharePoint upload fails closed when downloaded bytes do not match the prepared checksum", async () => {
    installGraphMock({ readback: "tampered-content" });
    await assert.rejects(
        uploadAndVerifySharePointPackage(artifact),
        { code: "C3_GRAPH_READBACK_CHECKSUM_MISMATCH" },
    );
});


test("SharePoint upload rejects unsupported classifications before requesting Graph credentials", async () => {
    const unsupportedArtifact = {
        ...artifact,
        manifest: { ...artifact.manifest, dataClassification: "PRODUCTION_FISCAL" },
    };
    await assert.rejects(
        uploadAndVerifySharePointPackage(unsupportedArtifact),
        { code: "C3_GRAPH_DATA_CLASSIFICATION_UNSUPPORTED" },
    );
});

test("SharePoint transport accepts the BUSINESS_ARCHIVE manifest while legal status stays internal draft", async () => {
    const calls = installGraphMock();
    const businessArtifact = {
        ...artifact,
        manifest: {
            ...artifact.manifest,
            dataClassification: "BUSINESS_ARCHIVE",
            artifactPurpose: "ACCOUNTING_REVIEW_DRAFT",
            legalUseStatus: "INTERNAL_DRAFT_ONLY",
        },
    };
    const result = await uploadAndVerifySharePointPackage(businessArtifact);
    assert.equal(result.itemId, "file-qa");
    assert.ok(calls.some((call) => call.method === "PUT"));
});

test("C3 synthetic transport does not require the removed QA delivery secret", async () => {
    const calls = installGraphMock();
    const result = await uploadAndVerifySharePointPackage(artifact);
    assert.equal(result.itemId, "file-qa");
    assert.ok(calls.length > 0);
});

function canonicalArtifact(sourceDomain, content = { atomic: true }) {
    return {
        sourceDomain,
        occurredAt: "2026-12-22T10:15:00+01:00",
        timeZone: "Europe/Madrid",
        fileName: sourceDomain + "__source-1__v1.json",
        content,
    };
}

function canonicalDeps({ domain = "bookings", conflict = false, missingFolder = false, readbackOverride = null, siteId = CANONICAL_SITE_ID } = {}) {
    const roots = {
        documents: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/2027/01",
        bookings: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/2026/12",
        cash: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/2026/12",
        labor: "07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales/12",
    };
    const segments = roots[domain].split("/");
    const folders = new Map([["root-raw", ""]]);
    let folderSequence = 0;
    const calls = [];
    const files = new Map();
    const secrets = {
        MM_GRAPH_TENANT_ID: "tenant-offline",
        MM_GRAPH_CLIENT_ID: "client-offline",
        MM_GRAPH_CLIENT_SECRET: "offline-secret",
        MM_GRAPH_SITE_ID: siteId,
        MM_GRAPH_DRIVE_ID: CANONICAL_DRIVE_ID,
    };
    const fetchFn = async (input, init = {}) => {
        const url = new URL(typeof input === "string" ? input : input.url);
        const method = String(init.method || "GET").toUpperCase();
        calls.push({ method, path: url.pathname, search: url.search });
        if (url.hostname === "login.microsoftonline.com") {
            return response(200, { access_token: "offline-token", expires_in: 3600 });
        }
        const prefix = "/v1.0/drives/" + encodeURIComponent(CANONICAL_DRIVE_ID);
        if (url.pathname === prefix + "/root" && method === "GET") return response(200, { id: "root-raw" });
        if (url.pathname.startsWith(prefix + "/items/") && url.pathname.endsWith("/children") && method === "POST") {
            const parentId = decodeURIComponent(url.pathname.slice((prefix + "/items/").length, -"/children".length));
            const parentPath = folders.get(parentId);
            if (parentPath === undefined) return response(404, {});
            const payload = JSON.parse(init.body);
            const childPath = parentPath ? parentPath + "/" + payload.name : payload.name;
            const childId = "raw-folder-" + (++folderSequence);
            folders.set(childId, childPath);
            return response(201, { id: childId, name: payload.name, folder: {} });
        }
        if (url.pathname.startsWith(prefix + "/items/") && url.pathname.endsWith("/children") && method === "GET") {
            const parentId = decodeURIComponent(url.pathname.slice((prefix + "/items/").length, -"/children".length));
            const parentPath = folders.get(parentId);
            if (parentPath === undefined) return response(404, {});
            const nextIndex = parentPath ? parentPath.split("/").length : 0;
            const nextSegment = segments[nextIndex];
            if (!nextSegment) return response(200, { value: [] });
            const childPath = parentPath ? parentPath + "/" + nextSegment : nextSegment;
            let childId = [...folders.entries()].find((entry) => entry[1] === childPath)?.[0];
            if (!childId && missingFolder && nextIndex === segments.length - 1) return response(200, { value: [] });
            if (!childId) {
                childId = "raw-folder-" + (++folderSequence);
                folders.set(childId, childPath);
            }
            return response(200, { value: [{ id: childId, name: nextSegment, folder: {} }] });
        }
        if (url.pathname.includes("/root:/") && url.pathname.endsWith(":/content") && method === "PUT") {
            assert.match(url.search, /%40microsoft\.graph\.conflictBehavior=fail/);
            const path = decodeURIComponent(url.pathname.split("/root:/")[1].slice(0, -":/content".length));
            if (files.has(path) || conflict) return response(409, {});
            files.set(path, String(init.body));
            return response(201, { id: "raw-file-1", webUrl: "https://example.test/raw-file-1" });
        }
        if (url.pathname.includes("/root:/") && method === "GET") return response(200, { id: "raw-file-1" });
        if (url.pathname.endsWith("/items/raw-file-1/content") && method === "GET") {
            const value = readbackOverride === null ? [...files.values()][0] : readbackOverride;
            return response(200, null, value);
        }
        throw new Error("UNEXPECTED_CANONICAL_GRAPH_CALL:" + method + " " + url.pathname);
    };
    return {
        calls,
        deps: {
            getSecretValue: async (name) => secrets[name],
            fetchFn,
        },
    };
}

test("canonical RAW artifacts upload and verify monthly paths for bookings, cash and labor", async () => {
    for (const domain of ["bookings", "cash", "labor"]) {
        const mock = canonicalDeps({ domain });
        const result = await uploadAndVerifyCanonicalArtifact(canonicalArtifact(domain), mock.deps);
        assert.equal(result.alreadyExisted, false);
        assert.equal(result.contentChecksum, createHash("sha256").update(JSON.stringify({ atomic: true }), "utf8").digest("hex"));
        assert.ok(mock.calls.some((call) => call.method === "PUT" && call.search.includes("conflictBehavior=fail")));
    }
});

test("canonical RAW upload treats 409 and 412 as idempotent only after matching SHA-256 read-back", async () => {
    for (const status of [409, 412]) {
        const artifact = canonicalArtifact("bookings");
        const serialized = JSON.stringify(artifact.content);
        const mock = canonicalDeps({ conflict: true });
        const result = await uploadAndVerifyCanonicalArtifact(artifact, {
            ...mock.deps,
            fetchFn: async (input, init = {}) => {
                const url = new URL(typeof input === "string" ? input : input.url);
                if (url.hostname === "graph.microsoft.com" && init.method === "PUT") return response(status, {});
                if (url.pathname.endsWith("/items/raw-file-1/content")) return response(200, null, serialized);
                if (url.pathname.includes("/root:/") && init.method === "GET") return response(200, { id: "raw-file-1" });
                return mock.deps.fetchFn(input, init);
            },
        });
        assert.equal(result.alreadyExisted, true);
        assert.equal(result.contentChecksum, createHash("sha256").update(serialized, "utf8").digest("hex"));
    }
});

test("canonical RAW upload creates a missing monthly folder once and then reuses it", async () => {
    const mock = canonicalDeps({ missingFolder: true });
    const artifact = canonicalArtifact("bookings");
    const first = await uploadAndVerifyCanonicalArtifact(artifact, mock.deps);
    const second = await uploadAndVerifyCanonicalArtifact(artifact, mock.deps);
    assert.equal(first.alreadyExisted, false);
    assert.equal(first.folderPath, "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/2026/12");
    assert.deepEqual(first.createdFolders, ["12"]);
    assert.deepEqual(second.createdFolders, []);
    assert.equal(mock.calls.filter((call) => call.method === "POST").length, 1);
    assert.equal(mock.calls.filter((call) => call.method === "PUT").length, 2);
    const createCall = mock.calls.find((call) => call.method === "POST");
    assert.ok(createCall);
});

test("canonical RAW upload fails closed on checksum mismatch, invalid filename, oversized content and noncanonical target", async () => {
    const artifact = canonicalArtifact("bookings");
    const mismatch = canonicalDeps({ conflict: true, readbackOverride: "tampered" });
    await assert.rejects(uploadAndVerifyCanonicalArtifact(artifact, mismatch.deps), {
        code: "C3_GRAPH_READBACK_CHECKSUM_MISMATCH",
    });
    const invalid = canonicalDeps();
    await assert.rejects(uploadAndVerifyCanonicalArtifact({ ...artifact, fileName: "../bad.json" }, invalid.deps), {
        code: "C3_GRAPH_FILE_NAME_INVALID",
    });
    await assert.rejects(uploadAndVerifyCanonicalArtifact(canonicalArtifact("cash", "x".repeat(4 * 1024 * 1024 + 1)), invalid.deps), {
        code: "C3_GRAPH_CONTENT_INVALID",
    });
    const noncanonical = canonicalDeps({ siteId: "other-site" });
    await assert.rejects(uploadAndVerifyCanonicalArtifact(canonicalArtifact("labor"), noncanonical.deps), {
        code: "C3_GRAPH_NONCANONICAL_TARGET",
    });
});



test("both SharePoint upload entrypoints use one shared PUT and read-back verifier", () => {
    const source = readFileSync(resolve(process.cwd(), "src/backend/exports/sharePointGraph.js"), "utf8");
    const helperStart = source.indexOf("async function _putAndVerifyGraphFile(");
    const packageStart = source.indexOf("export async function uploadAndVerifySharePointPackage(");
    const canonicalStart = source.indexOf("export async function uploadAndVerifyCanonicalArtifact(");
    assert.notEqual(helperStart, -1, "shared verifier must exist");
    assert.ok(packageStart > helperStart && canonicalStart > packageStart, "public upload entrypoints retain their order");
    assert.match(source.slice(packageStart, canonicalStart), /return _putAndVerifyGraphFile\(/);
    assert.match(source.slice(canonicalStart), /const verified = await _putAndVerifyGraphFile\(/);
    assert.equal((source.match(/async function _putAndVerifyGraphFile\(/g) || []).length, 1);
});


test("2027/01 SharePoint canary uses the real canonical Graph writer with create-only upload and SHA-256 read-back", async () => {
    const mock = canonicalDeps({ domain: "documents" });
    const result = await runSharePointLibraryCanary(
        { canaryId: "PRUEBA-E2E-202701-CI01" },
        {
            graphDependencies: mock.deps,
        },
    );
    const expectedContent = JSON.stringify({
        schema: "MM_SHAREPOINT_LIBRARY_CANARY_V1",
        marker: "PRUEBA",
        canaryId: "PRUEBA-E2E-202701-CI01",
        purpose: "Synthetic E2E write/read-back SHA-256 parity check",
        targetLibrary: "MarianMadrid_RegistroFiscal",
        targetPartition: "2027/01",
    });
    const expectedChecksum = createHash("sha256").update(expectedContent, "utf8").digest("hex");
    assert.equal(result.status, "SUCCESS");
    assert.equal(result.fileName, "PRUEBA-E2E-202701-CI01.json");
    assert.equal(result.folderPath, "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/2027/01");
    assert.equal(result.contentChecksum, expectedChecksum);
    assert.equal(result.generalSyncDispatched, false);
    assert.equal(result.cronDispatchPerformed, false);
    assert.equal(mock.calls.filter((call) => call.method === "PUT").length, 1);
    assert.ok(mock.calls.some((call) => call.method === "GET" && call.path.endsWith("/items/raw-file-1/content")));
    const uploadCall = mock.calls.find((call) => call.method === "PUT");
    assert.ok(uploadCall);
    assert.ok(decodeURIComponent(uploadCall.path).includes("/08_Documentos/2027/01/PRUEBA-E2E-202701-CI01.json:/content"));
    assert.match(uploadCall.search, /conflictBehavior=fail/);
    assert.equal(mock.calls.some((call) => call.method === "DELETE" || call.method === "PATCH"), false);
});

test("2027/01 SharePoint canary rejects tampered Graph read-back and does not report success", async () => {
    const mock = canonicalDeps({ domain: "documents", readbackOverride: "tampered-canary-bytes" });
    await assert.rejects(
        runSharePointLibraryCanary(
            { canaryId: "PRUEBA-E2E-202701-CI02" },
            { graphDependencies: mock.deps },
        ),
        { code: "C3_GRAPH_READBACK_CHECKSUM_MISMATCH" },
    );
});
