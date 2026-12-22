const GRAPH_ROOT = "https://graph.microsoft.com/v1.0";
const CANONICAL_SITE_ID = "marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba";
const CANONICAL_DRIVE_ID = "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B";
const TARGET_FOLDER = "08_Auditoria_y_Trazabilidad";
const ALLOWED_PAYLOAD_KEYS = Object.freeze([
    "schemaVersion", "recordType", "dataClassification",
    "artifactPurpose", "traceId", "createdAt",
]);

function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
}

function encodePath(path) {
    return String(path || "").split("/").filter(Boolean).map(encodeURIComponent).join("/");
}

async function responseJson(response, errorCode) {
    try {
        if (typeof response?.json === "function") return await response.json();
        if (typeof response?.text === "function") {
            const body = await response.text();
            return body ? JSON.parse(body) : {};
        }
    } catch (_) {
        throw fail(errorCode);
    }
    throw fail(errorCode);
}

/**
 * Synthetic-only, one-shot upload to an already-existing canonical audit folder.
 * The caller must supply a resolver that performs GET-only folder discovery.
 * This module never creates folders, deletes files, or accepts arbitrary paths.
 */
export async function uploadAndVerifyControlledProbeCore({
    siteId,
    driveId,
    token,
    fileName,
    payload,
    fetchFn,
    resolveFolder,
    hashFn,
} = {}) {
    if (siteId !== CANONICAL_SITE_ID || driveId !== CANONICAL_DRIVE_ID) {
        throw fail("CONTROLLED_PROBE_NONCANONICAL_TARGET");
    }
    if (typeof token !== "string" || !token.trim() ||
        typeof fetchFn !== "function" || typeof resolveFolder !== "function" ||
        typeof hashFn !== "function") {
        throw fail("CONTROLLED_PROBE_DEPENDENCY_INVALID");
    }
    if (typeof fileName !== "string" ||
        !/^PRUEBA_C3_READBACK_[A-Za-z0-9_-]{1,160}\.json$/.test(fileName)) {
        throw fail("CONTROLLED_PROBE_FILENAME_INVALID");
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
        payload.recordType !== "PRUEBA" ||
        payload.dataClassification !== "SYNTHETIC_TEST" ||
        payload.artifactPurpose !== "CONTROLLED_READBACK_PROBE" ||
        typeof payload.traceId !== "string" || !payload.traceId.trim() ||
        typeof payload.createdAt !== "string" || !Number.isFinite(Date.parse(payload.createdAt)) ||
        Object.keys(payload).some((key) => !ALLOWED_PAYLOAD_KEYS.includes(key)) ||
        ALLOWED_PAYLOAD_KEYS.some((key) => !(key in payload))) {
        throw fail("CONTROLLED_PROBE_PAYLOAD_INVALID");
    }

    const folderId = await resolveFolder({
        driveId,
        folderPath: TARGET_FOLDER,
        token,
    });
    if (typeof folderId !== "string" || !folderId.trim()) {
        throw fail("CONTROLLED_PROBE_TARGET_FOLDER_NOT_PROVISIONED");
    }

    const serialized = JSON.stringify(payload);
    const expectedChecksum = await hashFn(serialized);
    if (typeof expectedChecksum !== "string" || !/^[a-f0-9]{64}$/.test(expectedChecksum)) {
        throw fail("CONTROLLED_PROBE_HASH_INVALID");
    }

    const relativePath = TARGET_FOLDER + "/" + fileName;
    const itemUrl = GRAPH_ROOT + "/drives/" + encodeURIComponent(driveId) +
        "/root:/" + encodePath(relativePath);
    const headers = {
        Authorization: "Bearer " + token,
        Accept: "application/json",
    };
    const uploadUrl = itemUrl + ":/content?%40microsoft.graph.conflictBehavior=fail";
    let uploadResponse;
    let item;
    let alreadyExisted = false;

    try {
        uploadResponse = await fetchFn(uploadUrl, {
            method: "PUT",
            headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
            body: serialized,
        });
    } catch (_) {
        throw fail("CONTROLLED_PROBE_UPLOAD_OUTCOME_UNCERTAIN");
    }

    if (uploadResponse?.status === 409 || uploadResponse?.status === 412) {
        alreadyExisted = true;
        let existingResponse;
        try {
            existingResponse = await fetchFn(itemUrl, { method: "GET", headers });
        } catch (_) {
            throw fail("CONTROLLED_PROBE_EXISTING_ITEM_READ_FAILED");
        }
        if (!existingResponse?.ok) throw fail("CONTROLLED_PROBE_EXISTING_ITEM_READ_FAILED");
        item = await responseJson(existingResponse, "CONTROLLED_PROBE_EXISTING_ITEM_RESPONSE_INVALID");
    } else {
        if (!uploadResponse?.ok) throw fail("CONTROLLED_PROBE_UPLOAD_FAILED");
        item = await responseJson(uploadResponse, "CONTROLLED_PROBE_UPLOAD_RESPONSE_INVALID");
    }

    if (!item?.id) throw fail("CONTROLLED_PROBE_ITEM_ID_MISSING");

    let readbackResponse;
    try {
        readbackResponse = await fetchFn(
            GRAPH_ROOT + "/drives/" + encodeURIComponent(driveId) +
                "/items/" + encodeURIComponent(String(item.id)) + "/content",
            { method: "GET", headers }
        );
    } catch (_) {
        throw fail("CONTROLLED_PROBE_READBACK_FAILED");
    }
    if (!readbackResponse?.ok || typeof readbackResponse?.text !== "function") {
        throw fail("CONTROLLED_PROBE_READBACK_FAILED");
    }

    let readback;
    try {
        readback = await readbackResponse.text();
    } catch (_) {
        throw fail("CONTROLLED_PROBE_READBACK_FAILED");
    }
    const actualChecksum = await hashFn(readback);
    if (actualChecksum !== expectedChecksum) {
        throw fail("CONTROLLED_PROBE_READBACK_CHECKSUM_MISMATCH");
    }

    return {
        itemId: String(item.id),
        webUrl: typeof item.webUrl === "string" ? item.webUrl : null,
        fileName,
        targetFolder: TARGET_FOLDER,
        contentChecksum: actualChecksum,
        responseStatus: alreadyExisted ? 200 : Number(uploadResponse.status) || 201,
        alreadyExisted,
        readBackVerified: true,
    };
}
