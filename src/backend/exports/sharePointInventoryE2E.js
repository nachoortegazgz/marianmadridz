import { runSharePointPreflight } from "./sharePointPreflightCore.js";

const QA_ARTIFACT_PREFIX = "QA-E2E-INVENTORY-";

function safeErrorCode(error, fallback) {
    return typeof error?.code === "string" && /^[A-Z0-9_]{1,100}$/.test(error.code)
        ? error.code
        : fallback;
}

/**
 * Runs a non-mutating Wix inventory source probe followed by a synthetic
 * create-only SharePoint artifact write. The writer resolves success only
 * after reading the bytes back and matching SHA-256.
 */
export async function runSharePointInventoryE2E({
    getSecret,
    fetchFn,
    searchInventoryItems,
    uploadArtifact,
    preflight = runSharePointPreflight,
    now = () => new Date(),
} = {}) {
    if (typeof getSecret !== "function" || typeof fetchFn !== "function" ||
        typeof searchInventoryItems !== "function" || typeof uploadArtifact !== "function") {
        return { status: "ERROR", stage: "DEPENDENCIES", code: "SHAREPOINT_E2E_DEPENDENCY_INVALID" };
    }

    const runAt = new Date(now());
    if (!Number.isFinite(runAt.getTime())) {
        return { status: "ERROR", stage: "CLOCK", code: "SHAREPOINT_E2E_CLOCK_INVALID" };
    }
    const runTimestamp = runAt.toISOString();
    const preflightResult = await preflight({
        getSecret,
        fetchFn,
        now: () => runTimestamp,
    });
    if (preflightResult?.status !== "OK") {
        return {
            status: "BLOCKED",
            stage: "APP_ONLY_PREFLIGHT",
            code: safeErrorCode(preflightResult?.error, "SHAREPOINT_APP_ONLY_PREFLIGHT_NOT_OK"),
        };
    }

    let sourceResponse;
    try {
        sourceResponse = await searchInventoryItems({ cursorPaging: { limit: 1 } });
    } catch (error) {
        return {
            status: "FAILED",
            stage: "WIX_INVENTORY_READ",
            code: safeErrorCode(error, "WIX_INVENTORY_READ_FAILED"),
        };
    }
    const rows = Array.isArray(sourceResponse?.inventoryItems) ? sourceResponse.inventoryItems : null;
    if (!rows || rows.length === 0) {
        return {
            status: "BLOCKED",
            stage: "WIX_INVENTORY_READ",
            code: rows ? "WIX_INVENTORY_SOURCE_EMPTY" : "WIX_INVENTORY_RESPONSE_INVALID",
        };
    }

    const sourceDate = [
        rows[0]?.updatedDate,
        rows[0]?._updatedDate,
        rows[0]?.createdDate,
        rows[0]?._createdDate,
    ].map((value) => value ? new Date(value) : null)
        .find((date) => date && Number.isFinite(date.getTime()));
    // Route the synthetic marker into the same source month as a real inventory
    // item, without exporting any fields from that item.
    const occurredAt = sourceDate ? sourceDate.toISOString() : runTimestamp;
    const testRunId = QA_ARTIFACT_PREFIX + runTimestamp.replace(/[-:.]/g, "");
    const artifact = {
        sourceDomain: "inventory",
        occurredAt,
        timeZone: "Europe/Madrid",
        fileName: testRunId + ".json",
        content: {
            artifactId: testRunId,
            dataClassification: "SYNTHETIC_TEST",
            testType: "WIX_SOURCE_READ_AND_SHAREPOINT_WRITER_E2E",
            sourceSystem: "WIX_STORES_CATALOG_V3",
            sourceRead: {
                status: "PASS",
                recordsObserved: rows.length,
                totalAvailable: Number.isFinite(sourceResponse?.pagingMetadata?.total)
                    ? sourceResponse.pagingMetadata.total
                    : null,
                hasNextCursor: Boolean(sourceResponse?.pagingMetadata?.cursors?.next),
                sourceTimestampUsedForRouting: Boolean(sourceDate),
                businessRecordsExported: 0,
            },
            sharePointWrite: {
                target: "CANONICAL_MARIANMADRID_REGISTRO_FISCAL",
                mode: "CREATE_ONLY",
                conflictBehavior: "fail",
                sha256ReadBackRequired: true,
            },
            cursorAdvanced: false,
            cmsMutations: 0,
            aeatIsolation: {
                preserved: true,
                aeatModulesChanged: false,
                aeatExternalCommunicationsEnabled: false,
                fiscalWritesEnabled: false,
            },
        },
    };

    let uploaded;
    try {
        uploaded = await uploadArtifact(artifact);
    } catch (error) {
        return {
            status: "FAILED",
            stage: "SHAREPOINT_CANONICAL_WRITE",
            code: safeErrorCode(error, "SHAREPOINT_CANONICAL_WRITE_FAILED"),
            testRunId,
        };
    }
    if (!uploaded?.itemId || uploaded?.contentChecksum?.length !== 64 || uploaded?.fileName !== artifact.fileName) {
        return {
            status: "FAILED",
            stage: "SHAREPOINT_READ_BACK",
            code: "SHAREPOINT_E2E_READ_BACK_RESULT_INVALID",
            testRunId,
        };
    }

    return {
        status: "PASS",
        testRunId,
        appOnlyPreflight: "PASS",
        wixInventoryRead: {
            status: "PASS",
            recordsObserved: rows.length,
            totalAvailable: artifact.content.sourceRead.totalAvailable,
            hasNextCursor: artifact.content.sourceRead.hasNextCursor,
            sourceTimestampUsedForRouting: artifact.content.sourceRead.sourceTimestampUsedForRouting,
            occurredAt,
        },
        sharePoint: {
            status: "PASS",
            itemId: uploaded.itemId,
            fileName: uploaded.fileName,
            folderPath: uploaded.folderPath,
            webUrl: uploaded.webUrl || null,
            contentChecksum: uploaded.contentChecksum,
            readBackSha256Verified: true,
            alreadyExisted: uploaded.alreadyExisted === true,
        },
        mutations: {
            wixBusinessRecords: 0,
            cmsRecords: 0,
            syncCursors: 0,
            aeatRecords: 0,
        },
    };
}
