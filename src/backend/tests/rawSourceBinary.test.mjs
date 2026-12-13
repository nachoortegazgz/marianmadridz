import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { hashSHA256Bytes } from "../securityEngine.js";
import { uploadAndVerifyRawSourceArtifact, uploadGraphBinaryInChunks } from "../exports/sharePointGraph.js";

test("SHA-256 hashes the original binary bytes without text conversion", async () => {
    const bytes = new Uint8Array([0, 255, 1, 128, 10, 13, 0, 42]);
    const expected = createHash("sha256").update(bytes).digest("hex");
    assert.equal(await hashSHA256Bytes(bytes), expected);
    assert.equal(await hashSHA256Bytes(bytes.buffer), expected);
});

test("binary SHA-256 rejects unsupported and empty inputs", async () => {
    await assert.rejects(hashSHA256Bytes("not-bytes"), /HASH_BYTES_INPUT_REQUIRED/);
    await assert.rejects(hashSHA256Bytes(new Uint8Array(0)), /HASH_INPUT_REQUIRED/);
});

test("raw SharePoint transport rejects a mismatched serialized checksum before network access", async () => {
    await assert.rejects(
        uploadAndVerifyRawSourceArtifact({
            environment: "synthetic-qa",
            serialized: "{\"original\":true}",
            contentChecksum: "0".repeat(64),
            relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12",
            fileName: "orders_CREATED_event-1.json",
        }),
        { code: "RAW_GRAPH_ARTIFACT_CHECKSUM_MISMATCH" },
    );
});

test("raw SharePoint transport rejects path-bearing filenames before network access", async () => {
    await assert.rejects(
        uploadAndVerifyRawSourceArtifact({
            environment: "synthetic-qa",
            serialized: "{}",
            contentChecksum: "a".repeat(64),
            relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12",
            fileName: "../escape.json",
        }),
        { code: "RAW_GRAPH_ARTIFACT_INVALID" },
    );
});

test("Graph upload session sends sequential 320 KiB-aligned chunks and returns the final item", async () => {
    const bytes = new Uint8Array(700 * 1024);
    const calls = [];
    const item = await uploadGraphBinaryInChunks({
        uploadUrl: "https://upload.example.test/session",
        bytes,
        chunkSize: 640 * 1024,
        fetchFn: async (_url, init) => {
            calls.push({
                method: init.method,
                range: init.headers["Content-Range"],
                length: init.headers["Content-Length"],
                bodyLength: init.body.byteLength,
                authorization: init.headers.Authorization,
            });
            if (calls.length === 1) return { status: 202, text: async () => "" };
            return { status: 201, text: async () => JSON.stringify({ id: "large-item-1" }) };
        },
    });
    assert.equal(item.id, "large-item-1");
    assert.deepEqual(calls.map((call) => call.range), [
        "bytes 0-655359/716800",
        "bytes 655360-716799/716800",
    ]);
    assert.deepEqual(calls.map((call) => call.length), ["655360", "61440"]);
    assert.ok(calls.every((call) => call.method === "PUT" && call.authorization === undefined));
});

test("Graph upload session rejects invalid chunk alignment and incomplete final responses", async () => {
    const bytes = new Uint8Array(640 * 1024);
    await assert.rejects(
        uploadGraphBinaryInChunks({
            uploadUrl: "https://upload.example.test/session",
            bytes,
            chunkSize: 500000,
            fetchFn: async () => ({ status: 201, text: async () => JSON.stringify({ id: "unexpected" }) }),
        }),
        { code: "RAW_GRAPH_UPLOAD_SESSION_CHUNK_SIZE_INVALID" },
    );
    await assert.rejects(
        uploadGraphBinaryInChunks({
            uploadUrl: "https://upload.example.test/session",
            bytes,
            chunkSize: 640 * 1024,
            fetchFn: async () => ({ status: 202, text: async () => "" }),
        }),
        { code: "RAW_GRAPH_UPLOAD_SESSION_FINAL_RESPONSE_INVALID" },
    );
});

test("Graph upload session exposes create-only conflicts for checksum reconciliation", async () => {
    const bytes = new Uint8Array(640 * 1024);
    await assert.rejects(
        uploadGraphBinaryInChunks({
            uploadUrl: "https://upload.example.test/session",
            bytes,
            chunkSize: 640 * 1024,
            fetchFn: async () => ({ status: 409, text: async () => "" }),
        }),
        { code: "RAW_GRAPH_UPLOAD_SESSION_CREATE_ONLY_CONFLICT" },
    );
});
