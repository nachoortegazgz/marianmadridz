import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { buildSharePointLibraryCanary, runSharePointLibraryCanary } from "../exports/sharePointCanaryCore.js";

test("canary is immutable synthetic metadata fixed to the approved 2027/01 audit route", () => {
    const artifact = buildSharePointLibraryCanary({ canaryId: "PRUEBA-E2E-202701-001" });
    assert.equal(artifact.sourceDomain, "documents");
    assert.equal(artifact.occurredAt, "2027-01-15T12:00:00+01:00");
    assert.equal(artifact.timeZone, "Europe/Madrid");
    assert.equal(artifact.fileName, "PRUEBA-E2E-202701-001.json");
    assert.deepEqual(artifact.content, {
        schema: "MM_SHAREPOINT_LIBRARY_CANARY_V1",
        marker: "PRUEBA",
        canaryId: "PRUEBA-E2E-202701-001",
        purpose: "Synthetic E2E write/read-back SHA-256 parity check",
        targetLibrary: "MarianMadrid_RegistroFiscal",
        targetPartition: "2027/01",
    });
    assert.throws(() => buildSharePointLibraryCanary({ canaryId: "../business-data" }),
        (error) => error.code === "SHAREPOINT_CANARY_ID_INVALID");
});

test("canary requires a matching SHA-256 read-back from the isolated upload adapter", async () => {
    let uploaded;
    const uploadAndVerifyCanonicalArtifact = async (artifact) => {
        uploaded = artifact;
        const bytes = JSON.stringify(artifact.content);
        return { contentChecksum: createHash("sha256").update(bytes).digest("hex"), alreadyExisted: false };
    };
    const result = await runSharePointLibraryCanary(
        { canaryId: "PRUEBA-E2E-202701-002" },
        { uploadAndVerifyCanonicalArtifact },
    );
    assert.equal(uploaded.fileName, "PRUEBA-E2E-202701-002.json");
    assert.equal(result.status, "SUCCESS");
    assert.equal(result.folderPath, "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/2027/01");
    assert.match(result.contentChecksum, /^[a-f0-9]{64}$/);
    assert.equal(result.generalSyncDispatched, false);
    assert.equal(result.cronDispatchPerformed, false);
});

test("canary rejects missing or mismatched Graph read-back checksum", async () => {
    await assert.rejects(runSharePointLibraryCanary(
        { canaryId: "PRUEBA-E2E-202701-003" },
        { uploadAndVerifyCanonicalArtifact: async () => ({ contentChecksum: "0".repeat(64) }) },
    ), { code: "C3_GRAPH_READBACK_CHECKSUM_MISMATCH" });
});
