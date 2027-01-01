import { hashSHA256 } from "backend/securityEngine";
import { uploadAndVerifyCanonicalArtifact } from "backend/exports/sharePointGraph";
import { resolveRawSourceMonthPath } from "backend/exports/rawSharePointRouting";

const CANARY_TIMESTAMP = "2027-01-15T12:00:00+01:00";
const CANARY_PATH = "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/2027/01";

function fail(code) {
    return Object.assign(new Error(code), { code });
}

/** Builds one synthetic, non-business annotation in the fixed 2027/01 audit partition. */
export function buildSharePointLibraryCanary({ canaryId } = {}) {
    if (typeof canaryId !== "string" || !/^PRUEBA-[A-Za-z0-9-]{8,64}$/.test(canaryId)) {
        throw fail("SHAREPOINT_CANARY_ID_INVALID");
    }
    const occurredAt = CANARY_TIMESTAMP;
    const folderPath = resolveRawSourceMonthPath({
        sourceDomain: "documents",
        occurredAt,
        timeZone: "Europe/Madrid",
    });
    if (folderPath !== CANARY_PATH) throw fail("SHAREPOINT_CANARY_ROUTE_INVALID");
    const content = Object.freeze({
        schema: "MM_SHAREPOINT_LIBRARY_CANARY_V1",
        marker: "PRUEBA",
        canaryId,
        purpose: "Synthetic E2E write/read-back SHA-256 parity check",
        targetLibrary: "MarianMadrid_RegistroFiscal",
        targetPartition: "2027/01",
    });
    return Object.freeze({
        sourceDomain: "documents",
        occurredAt,
        timeZone: "Europe/Madrid",
        fileName: canaryId + ".json",
        content,
    });
}

/**
 * Explicit one-file canary. This bypasses neither the general dispatcher nor
 * the cron gate; it calls only the canonical create-only Graph writer.
 */
export async function runSharePointLibraryCanary(input = {}, deps = {}) {
    const artifact = buildSharePointLibraryCanary(input);
    const upload = deps.uploadAndVerifyCanonicalArtifact || uploadAndVerifyCanonicalArtifact;
    const hash = deps.hashSHA256 || hashSHA256;
    const serialized = JSON.stringify(artifact.content);
    const expectedChecksum = await hash(serialized);
    const result = await upload(artifact, deps.graphDependencies || {});
    if (!result || result.contentChecksum !== expectedChecksum ||
        !/^[a-f0-9]{64}$/i.test(String(result.contentChecksum || ""))) {
        throw fail("C3_GRAPH_READBACK_CHECKSUM_MISMATCH");
    }
    return Object.freeze({
        status: "SUCCESS",
        fileName: artifact.fileName,
        folderPath: CANARY_PATH,
        contentChecksum: expectedChecksum,
        alreadyExisted: result.alreadyExisted === true,
        generalSyncDispatched: false,
        cronDispatchPerformed: false,
    });
}
