import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { hashSHA256Bytes } from "../securityEngine.js";
import { uploadAndVerifyRawSourceArtifact } from "../exports/sharePointGraph.js";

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
