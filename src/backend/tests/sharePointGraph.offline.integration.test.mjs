import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

await import("./loader.mjs");
const { uploadAndVerifySharePointPackage, uploadAndVerifyRawSourceArtifact, verifyRawSourceReadBackChecksum, syntheticQaPath } = await import("../exports/sharePointGraph.js");

const originalFetch = globalThis.fetch;
const originalGraphFlag = globalThis.__mmGraphFetchInstalled;
const secretState = globalThis.__mmSecretsState || (globalThis.__mmSecretsState = { _map: {}, _default: "mock-secret" });
Object.assign(secretState._map, {
    MM_GRAPH_TENANT_ID: "tenant-qa",
    MM_GRAPH_CLIENT_ID: "client-qa",
    MM_GRAPH_CLIENT_SECRET: "secret-qa-only-in-memory",
    MM_GRAPH_SITE_ID: "site-qa",
    MM_GRAPH_DRIVE_ID: "drive-qa",
    MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY: "true",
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
            return response(200, { access_token: "offline-graph-token" });
        }
        if (url.hostname !== "graph.microsoft.com") {
            throw new Error("TEST_UNEXPECTED_HOST:" + url.hostname);
        }
        if (url.pathname === "/v1.0/sites/site-qa/drives" && method === "GET") {
            return response(200, { value: [{ id: "drive-qa", name: "MarianMadrid_RegistroFiscal" }] });
        }
        if (url.pathname === "/v1.0/drives/drive-qa/root" && method === "GET") {
            return response(200, { id: "root-qa" });
        }
        if (url.pathname === "/v1.0/drives/drive-qa/items/root-qa/children" && method === "GET") {
            return response(200, { value: [{ id: "folder-05", name: "05_Paquetes_Gestoria_Trimestral", folder: {} }] });
        }
        if (url.pathname === "/v1.0/drives/drive-qa/items/folder-05/children" && method === "GET") {
            folderListCalls += 1;
            const existing = qaFolderMissing ? [] : [{ id: "folder-qa", name: "_QA_SINTETICO", folder: {} }];
            return response(200, { value: existing });
        }
        if (url.pathname.includes("/root:/05_Paquetes_Gestoria_Trimestral/_QA_SINTETICO/") && method === "PUT") {
            assert.match(url.search, /%40microsoft\.graph\.conflictBehavior=fail/);
            assert.equal(init.body, serialized);
            return response(201, { id: "file-qa", webUrl: "https://sharepoint.example.test/file-qa" });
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

test("raw SharePoint transport stays blocked by the global read-only latch before Graph authentication", async () => {
    const rawContent = JSON.stringify({ eventId: "raw-qa-blocked", sourceDomain: "orders" });
    const rawChecksum = createHash("sha256").update(rawContent, "utf8").digest("hex");
    let calls = 0;
    const previousFetch = globalThis.fetch;
    globalThis.fetch = async () => {
        calls += 1;
        throw new Error("RAW_QA_TRANSPORT_MUST_NOT_REACH_NETWORK");
    };
    try {
        await assert.rejects(
            uploadAndVerifyRawSourceArtifact({
                environment: "synthetic-qa",
                relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12",
                fileName: "orders_ORDER_CREATED_raw-qa-blocked.json",
                serialized: rawContent,
                contentChecksum: rawChecksum,
            }),
            { code: "RAW_GRAPH_EXTERNAL_READ_ONLY" },
        );
        assert.equal(calls, 0);
    } finally {
        globalThis.fetch = previousFetch;
    }
});

test("SharePoint upload creates the approved synthetic folder, uploads once and verifies bytes by SHA-256", async () => {
    const calls = installGraphMock();
    const result = await uploadAndVerifySharePointPackage(artifact);

    assert.equal(result.itemId, "file-qa");
    assert.equal(result.contentChecksum, checksum);
    assert.equal(result.alreadyExisted, false);
    assert.equal(calls.filter((call) => call.method === "PUT").length, 1);
    assert.equal(calls.some((call) => call.host === "graph.microsoft.com" && call.method === "POST"), false);
    assert.ok(calls.some((call) => call.method === "GET" && call.path.endsWith("/items/file-qa/content")));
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

test("SharePoint upload requires the explicit synthetic QA secret flag", async () => {
    const previous = secretState._map.MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY;
    delete secretState._map.MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY;
    try {
        await assert.rejects(
            uploadAndVerifySharePointPackage(artifact),
            { code: "C3_GRAPH_QA_DELIVERY_DISABLED" },
        );
    } finally {
        secretState._map.MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY = previous;
    }
});


test("syntheticQaPath inserts the QA boundary after the canonical RAW root for all three RAW domains", () => {
    assert.equal(
        syntheticQaPath("06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/2026/12"),
        "06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/_QA_SINTETICO/Movimientos_Fuente/2026/12",
    );
    assert.equal(
        syntheticQaPath("07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/2026/Registros_Horarios_Mensuales/12"),
        "07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/_QA_SINTETICO/2026/Registros_Horarios_Mensuales/12",
    );
    assert.equal(
        syntheticQaPath("08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/2026/12"),
        "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/_QA_SINTETICO/01_Reservas/2026/12",
    );
    assert.throws(
        () => syntheticQaPath("01_Facturacion_Emitida/2026/12"),
        { code: "RAW_GRAPH_PATH_INVALID" },
    );
});
