import wixFetch from "wix-fetch";
// secretAccess centralizes wix-secrets-backend.v2 + wix-auth/elevate access.
import { getSecretValue } from "backend/secretAccess";
import { hashSHA256 } from "backend/securityEngine";
import { serializeQuarterlyRegistryContent } from "backend/exports/exportContract";
import { SECRETS } from "backend/mmSecrets";
import { fetchGraphWithRetry } from "backend/exports/sharePointGraphRetry";
import { resolveRawSourceMonthPath } from "backend/exports/rawSharePointRouting";

const GRAPH_ROOT = "https://graph.microsoft.com/v1.0";
const CANONICAL_SITE_ID = "marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba";
const CANONICAL_DRIVE_ID = "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B";

export function isCanonicalSharePointTarget(siteId, driveId) {
    return typeof siteId === "string" && typeof driveId === "string" &&
        siteId.trim() === CANONICAL_SITE_ID && driveId.trim() === CANONICAL_DRIVE_ID;
}

function assertCanonicalSharePointTarget(siteId, driveId, errorCode) {
    if (!isCanonicalSharePointTarget(siteId, driveId)) throw fail(errorCode);
}

/** Checks secret presence and canonical destination without returning secret values. */
export async function getSharePointConfigurationStatus() {
    const requiredNames = [
        SECRETS.GRAPH_TENANT_ID,
        SECRETS.GRAPH_CLIENT_ID,
        SECRETS.GRAPH_CLIENT_SECRET,
        SECRETS.GRAPH_SITE_ID,
        SECRETS.GRAPH_DRIVE_ID,
    ];
    const secretResults = await Promise.all(requiredNames.map(async (name) => {
        try {
            const value = await getSecretValue(name);
            return {
                present: typeof value === "string" && value.trim().length > 0,
                value: typeof value === "string" ? value.trim() : null,
            };
        } catch (_) {
            return { present: false, value: null };
        }
    }));
    const checks = secretResults.map((result) => result.present);
    const targetMatchesCanonical = isCanonicalSharePointTarget(
        secretResults[3].value,
        secretResults[4].value
    );
    const missingSecrets = requiredNames.filter((name, index) => !checks[index]);
    return {
        configured: checks.every(Boolean) && targetMatchesCanonical,
        targetMatchesCanonical,
        missingSecrets,
    };
}

function fail(code) {
    const error = new Error(code);
    error.code = code;
    return error;
}

async function secret(name) {
    try {
        const value = await getSecretValue(name);
        if (name === SECRETS.GRAPH_SITE_ID || name === SECRETS.GRAPH_DRIVE_ID) {
            return typeof value === "string" ? value.trim() : value;
        }
        return value;
    } catch (_) {
        throw fail("C3_GRAPH_CONFIGURATION_UNAVAILABLE");
    }
}

async function readJson(response, errorCode) {
    let body = null;
    try {
        const text = await response.text();
        body = text ? JSON.parse(text) : {};
    } catch (_) {
        body = {};
    }
    if (!response.ok) throw fail(errorCode);
    return body;
}

async function graphRequest(url, token, options = {}, errorCode = "C3_GRAPH_REQUEST_FAILED") {
    let response;
    try {
        response = await fetchGraphWithRetry(url, {
            ...options,
            headers: {
                Accept: "application/json",
                ...(options.headers || {}),
            },
        }, {
            fetchFn: wixFetch.fetch,
            getToken: async () => token,
            maxAttempts: 4,
            baseDelayMs: 500,
            maxDelayMs: 8000,
        });
    } catch (_) {
        throw fail("C3_GRAPH_DELIVERY_OUTCOME_UNCERTAIN");
    }
    return { response, body: await readJson(response, errorCode) };
}
const GRAPH_APP_TOKEN_CACHE = new Map();
const GRAPH_FOLDER_CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Cache app-only tokens in process memory until 60 seconds before expiry.
 * Cache keys identify the Entra application, never expose credential material.
 */
async function acquireSharePointAppToken(credentials, {
    fetchFn = wixFetch.fetch,
    forceRefresh = false,
    unavailableCode = "C3_GRAPH_AUTH_UNAVAILABLE",
    failedCode = "C3_GRAPH_AUTH_FAILED",
} = {}) {
    const cacheKey = String(credentials.tenantId) + ":" + String(credentials.clientId);
    const cached = GRAPH_APP_TOKEN_CACHE.get(cacheKey);
    const now = Date.now();
    if (!forceRefresh && cached?.expiresAt > now) return cached.token;

    const response = await fetchFn(
        "https://login.microsoftonline.com/" + encodeURIComponent(credentials.tenantId) + "/oauth2/v2.0/token",
        {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                client_id: credentials.clientId,
                client_secret: credentials.clientSecret,
                scope: "https://graph.microsoft.com/.default",
                grant_type: "client_credentials",
            }).toString(),
        }
    ).catch(() => { throw fail(unavailableCode); });
    const body = await readJson(response, failedCode);
    if (typeof body.access_token !== "string" || !body.access_token) {
        throw fail(failedCode);
    }

    const expiresInSeconds = Number(body.expires_in);
    if (Number.isFinite(expiresInSeconds) && expiresInSeconds > 60) {
        GRAPH_APP_TOKEN_CACHE.set(cacheKey, {
            token: body.access_token,
            expiresAt: now + ((expiresInSeconds - 60) * 1000),
        });
    } else {
        GRAPH_APP_TOKEN_CACHE.delete(cacheKey);
    }
    return body.access_token;
}

function encodePath(path) {
    return String(path || "").split("/").filter(Boolean).map(encodeURIComponent).join("/");
}

function assertC3DataClassification(manifest) {
    if (manifest?.dataClassification === "SYNTHETIC_TEST") return;
    if (manifest?.dataClassification === "BUSINESS_ARCHIVE" &&
        manifest.artifactPurpose === "ACCOUNTING_REVIEW_DRAFT" &&
        manifest.legalUseStatus === "INTERNAL_DRAFT_ONLY") return;
    throw fail("C3_GRAPH_DATA_CLASSIFICATION_UNSUPPORTED");
}

function targetFolderPath(manifest) {
    const year = Number(manifest?.period?.year);
    const quarter = Number(manifest?.period?.quarter);
    if (!Number.isInteger(year) || !Number.isInteger(quarter) || quarter < 1 || quarter > 4) {
        throw fail("C3_GRAPH_ARTIFACT_PERIOD_INVALID");
    }
    assertC3DataClassification(manifest);
    return "05_Paquetes_Gestoria_Trimestral/" + String(year) + "-T" + String(quarter);
}

async function listFolderChildren(driveId, parentId, token, requestFn = graphRequest) {
    let url = `${GRAPH_ROOT}/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(parentId)}/children?$select=id,name,folder`;
    const all = [];
    let pages = 0;
    while (url && pages < 5) {
        const result = await requestFn(url, token, { method: "GET" }, "C3_GRAPH_TARGET_FOLDER_READ_FAILED");
        all.push(...(Array.isArray(result.body?.value) ? result.body.value : []));
        url = typeof result.body?.["@odata.nextLink"] === "string" ? result.body["@odata.nextLink"] : "";
        pages++;
    }
    if (url) throw fail("C3_GRAPH_TARGET_FOLDER_PAGINATION_LIMIT");
    return all;
}

/** Resolve an already-provisioned folder tree without creating SharePoint folders. */
async function resolveExistingFolder(driveId, folderPath, token, requestFn = graphRequest, folderCache = null) {
    const segments = String(folderPath || "").split("/").filter(Boolean);
    if (!segments.length) throw fail("C3_GRAPH_FOLDER_PATH_INVALID");
    const cacheKey = String(driveId) + ":" + segments.join("/");
    const cached = folderCache instanceof Map ? folderCache.get(cacheKey) : null;
    if (cached?.expiresAt > Date.now() && typeof cached.folderId === "string") {
        return cached.folderId;
    }
    if (folderCache instanceof Map) folderCache.delete(cacheKey);

    const root = await requestFn(
        `${GRAPH_ROOT}/drives/${encodeURIComponent(driveId)}/root?$select=id`,
        token,
        { method: "GET" },
        "C3_GRAPH_DRIVE_ROOT_READ_FAILED"
    );
    if (!root.body?.id) throw fail("C3_GRAPH_DRIVE_ROOT_ID_MISSING");
    let parentId = String(root.body.id);
    for (const segment of segments) {
        const children = await listFolderChildren(driveId, parentId, token, requestFn);
        const existing = children.find((item) => item?.name === segment);
        if (!existing) throw fail("C3_GRAPH_TARGET_FOLDER_NOT_PROVISIONED");
        if (!existing.folder || !existing.id) throw fail("C3_GRAPH_TARGET_FOLDER_TYPE_INVALID");
        parentId = String(existing.id);
    }
    if (folderCache instanceof Map) {
        folderCache.set(cacheKey, {
            folderId: parentId,
            expiresAt: Date.now() + GRAPH_FOLDER_CACHE_TTL_MS,
        });
    }
    return parentId;
}

/**
 * Create only missing segments of a resolver-approved monthly path in the pinned
 * canonical drive. A 409 race is reconciled by listing the parent again; an
 * existing non-folder item or an unresolved create failure stops the delivery.
 */
async function ensureMonthlyFolderPath(driveId, folderPath, token, requestFn = graphRequest, folderCache = null) {
    const segments = String(folderPath || "").split("/").filter(Boolean);
    if (!segments.length || segments.some((part) => part === "." || part === ".." || part.includes("\\") || part.includes(":"))) {
        throw fail("C3_GRAPH_FOLDER_PATH_INVALID");
    }
    const cacheKey = String(driveId) + ":" + segments.join("/");
    const cached = folderCache instanceof Map ? folderCache.get(cacheKey) : null;
    if (cached?.expiresAt > Date.now() && typeof cached.folderId === "string") {
        return { folderId: cached.folderId, createdFolders: [] };
    }
    if (folderCache instanceof Map) folderCache.delete(cacheKey);

    const root = await requestFn(
        `${GRAPH_ROOT}/drives/${encodeURIComponent(driveId)}/root?$select=id`,
        token,
        { method: "GET" },
        "C3_GRAPH_DRIVE_ROOT_READ_FAILED"
    );
    if (!root.body?.id) throw fail("C3_GRAPH_DRIVE_ROOT_ID_MISSING");
    let parentId = String(root.body.id);
    const createdFolders = [];
    for (const segment of segments) {
        let children = await listFolderChildren(driveId, parentId, token, requestFn);
        let existing = children.find((item) => item?.name === segment);
        if (!existing) {
            const childrenUrl = `${GRAPH_ROOT}/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(parentId)}/children`;
            try {
                const created = await requestFn(childrenUrl, token, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        name: segment,
                        folder: {},
                        "@microsoft.graph.conflictBehavior": "fail",
                    }),
                }, "C3_GRAPH_FOLDER_CREATE_FAILED");
                existing = created.body;
                if (existing?.id && existing?.folder) createdFolders.push(segment);
            } catch (error) {
                // A concurrent writer may have created the same folder after our listing.
                children = await listFolderChildren(driveId, parentId, token, requestFn);
                existing = children.find((item) => item?.name === segment);
                if (!existing) throw error;
            }
        }
        if (!existing?.folder || !existing?.id) throw fail("C3_GRAPH_TARGET_FOLDER_TYPE_INVALID");
        parentId = String(existing.id);
    }
    if (folderCache instanceof Map) {
        folderCache.set(cacheKey, {
            folderId: parentId,
            expiresAt: Date.now() + GRAPH_FOLDER_CACHE_TTL_MS,
        });
    }
    return { folderId: parentId, createdFolders };
}

/** Read-only Graph preflight for an existing canonical monthly RAW folder. */
export async function verifyCanonicalRawSourceFolder({ sourceDomain, occurredAt, timeZone } = {}) {
    if (timeZone !== "Europe/Madrid") throw fail("C3_GRAPH_TIME_ZONE_INVALID");
    const folderPath = resolveRawSourceMonthPath({ sourceDomain, occurredAt, timeZone });
    const [tenantId, clientId, clientSecret, siteId, driveId] = await Promise.all([
        secret(SECRETS.GRAPH_TENANT_ID), secret(SECRETS.GRAPH_CLIENT_ID),
        secret(SECRETS.GRAPH_CLIENT_SECRET), secret(SECRETS.GRAPH_SITE_ID), secret(SECRETS.GRAPH_DRIVE_ID),
    ]);
    assertCanonicalSharePointTarget(siteId, driveId, "C3_GRAPH_NONCANONICAL_TARGET");
    const token = await acquireSharePointAppToken({ tenantId, clientId, clientSecret });
    const folderId = await resolveExistingFolder(driveId, folderPath, token);
    return { folderPath, folderId, readOnly: true };
}


/**
 * Shared immutable Graph upload + read-back verifier. The callers retain control
 * over authentication, conflict lookup, and SDK-specific upload response parsing.
 */
async function _putAndVerifyGraphFile({
    fetchFn,
    token,
    itemUrl,
    uploadUrl,
    serialized,
    expectedChecksum,
    fileName,
    hash,
    readUploadItem,
    readExistingItem,
    buildReadbackUrl,
}) {
    let item;
    let alreadyExisted = false;
    let uploadResponse;
    try {
        uploadResponse = await fetchFn(uploadUrl, {
            method: "PUT",
            headers: {
                Authorization: "Bearer " + token,
                "Content-Type": "application/json; charset=utf-8",
                Accept: "application/json",
            },
            body: serialized,
        });
        if (uploadResponse.status === 409 || uploadResponse.status === 412) {
            alreadyExisted = true;
        } else {
            item = await readUploadItem(uploadResponse);
        }
    } catch (error) {
        if (error?.code) throw error;
        throw fail("C3_GRAPH_DELIVERY_OUTCOME_UNCERTAIN");
    }

    if (alreadyExisted) item = await readExistingItem();
    if (!item?.id) throw fail("C3_GRAPH_ITEM_ID_MISSING");

    let readback;
    try {
        const response = await fetchFn(buildReadbackUrl(item), {
            method: "GET",
            headers: { Authorization: "Bearer " + token, Accept: "application/json" },
        });
        if (!response.ok) throw fail("C3_GRAPH_READBACK_FAILED");
        readback = await response.text();
    } catch (error) {
        if (error?.code) throw error;
        throw fail("C3_GRAPH_READBACK_FAILED");
    }

    if (await hash(readback) !== expectedChecksum) {
        throw fail("C3_GRAPH_READBACK_CHECKSUM_MISMATCH");
    }

    return {
        itemId: String(item.id),
        webUrl: typeof item.webUrl === "string" ? item.webUrl : null,
        fileName,
        contentChecksum: expectedChecksum,
        responseStatus: alreadyExisted ? 200 : uploadResponse.status,
        alreadyExisted,
    };
}

export async function uploadAndVerifySharePointPackage(artifact) {
    if (!artifact?.manifest || !artifact?.content) throw fail("C3_GRAPH_ARTIFACT_INVALID");
    assertC3DataClassification(artifact.manifest);
    const [tenantId, clientId, clientSecret, siteId, driveId] = await Promise.all([
        secret(SECRETS.GRAPH_TENANT_ID),
        secret(SECRETS.GRAPH_CLIENT_ID),
        secret(SECRETS.GRAPH_CLIENT_SECRET),
        secret(SECRETS.GRAPH_SITE_ID),
        secret(SECRETS.GRAPH_DRIVE_ID),
    ]);
    assertCanonicalSharePointTarget(siteId, driveId, "C3_GRAPH_NONCANONICAL_TARGET");
    const folderPath = targetFolderPath(artifact.manifest);
    const normalizedFolderPath = String(folderPath).trim().replace(/^\/+|\/+$/g, "");
    if (!normalizedFolderPath || normalizedFolderPath.split("/").some((part) =>
        !part || part === "." || part === ".." || part.includes("\\") || part.includes(":")
    )) throw fail("C3_GRAPH_FOLDER_PATH_INVALID");

    const serialized = serializeQuarterlyRegistryContent(artifact.content);
    const expectedChecksum = await hashSHA256(serialized);
    if (expectedChecksum !== artifact.manifest.contentChecksum) throw fail("C3_GRAPH_ARTIFACT_CHECKSUM_MISMATCH");

    const token = await acquireSharePointAppToken(
        { tenantId, clientId, clientSecret },
        {
            unavailableCode: "C3_GRAPH_AUTH_UNAVAILABLE",
            failedCode: "C3_GRAPH_AUTH_FAILED",
        }
    );

    // Sites.Selected can authorize the selected drive without granting site-wide
    // drive enumeration. Resolve the canonical drive root directly by driveId.
    await resolveExistingFolder(driveId, normalizedFolderPath, token);
    const fileName = artifact.manifest.exportId + "-" + artifact.manifest.artifactId + ".json";
    const relativePath = [normalizedFolderPath, fileName].join("/");
    const encodedPath = encodePath(relativePath);
    const itemUrl = GRAPH_ROOT + "/drives/" + encodeURIComponent(driveId) + "/root:/" + encodedPath;
    const uploadUrl = itemUrl + ":/content?%40microsoft.graph.conflictBehavior=fail";

    return _putAndVerifyGraphFile({
        fetchFn: (...args) => wixFetch.fetch(...args),
        token,
        itemUrl,
        uploadUrl,
        serialized,
        expectedChecksum,
        fileName,
        hash: hashSHA256,
        readUploadItem: (response) => readJson(response, "C3_GRAPH_UPLOAD_FAILED"),
        readExistingItem: async () => {
            const existing = await graphRequest(
                itemUrl,
                token,
                { method: "GET" },
                "C3_GRAPH_EXISTING_ITEM_READ_FAILED"
            );
            return existing.body;
        },
        buildReadbackUrl: (item) => GRAPH_ROOT + "/drives/" + encodeURIComponent(driveId) +
            "/items/" + encodeURIComponent(item.id) + "/content",
    });
}

/** Upload an immutable RAW artifact, provisioning its canonical year/month folder when needed. */
export async function uploadAndVerifyCanonicalArtifact(artifact, deps = {}) {
    const sourceDomain = artifact?.sourceDomain;
    const occurredAt = artifact?.occurredAt;
    const timeZone = artifact?.timeZone;
    const fileName = artifact?.fileName;
    if (timeZone !== "Europe/Madrid") throw fail("C3_GRAPH_TIME_ZONE_INVALID");
    if (typeof fileName !== "string" ||
        !/^[A-Za-z0-9._-]{1,120}\.json$/.test(fileName) ||
        fileName.includes("..") || /[/:]/.test(fileName)) {
        throw fail("C3_GRAPH_FILE_NAME_INVALID");
    }
    if (artifact?.content === undefined || artifact?.content === null) {
        throw fail("C3_GRAPH_CONTENT_INVALID");
    }
    const serialized = typeof artifact.content === "string"
        ? artifact.content
        : JSON.stringify(artifact.content);
    if (typeof serialized !== "string" || !serialized.trim() ||
        new TextEncoder().encode(serialized).length > 4 * 1024 * 1024) {
        throw fail("C3_GRAPH_CONTENT_INVALID");
    }

    const folderPath = resolveRawSourceMonthPath({ sourceDomain, occurredAt, timeZone });
    const readSecret = typeof deps.getSecretValue === "function" ? deps.getSecretValue : getSecretValue;
    const readRequiredSecret = async (name) => {
        try {
            const value = await readSecret(name);
            if (typeof value !== "string" || !value.trim()) throw new Error("missing");
            return name === SECRETS.GRAPH_SITE_ID || name === SECRETS.GRAPH_DRIVE_ID
                ? value.trim()
                : value;
        } catch (_) {
            throw fail("C3_GRAPH_CONFIGURATION_UNAVAILABLE");
        }
    };
    const [tenantId, clientId, clientSecret, siteId, driveId] = await Promise.all([
        readRequiredSecret(SECRETS.GRAPH_TENANT_ID),
        readRequiredSecret(SECRETS.GRAPH_CLIENT_ID),
        readRequiredSecret(SECRETS.GRAPH_CLIENT_SECRET),
        readRequiredSecret(SECRETS.GRAPH_SITE_ID),
        readRequiredSecret(SECRETS.GRAPH_DRIVE_ID),
    ]);
    assertCanonicalSharePointTarget(siteId, driveId, "C3_GRAPH_NONCANONICAL_TARGET");

    const hash = deps.hashSHA256 || hashSHA256;
    const expectedChecksum = await hash(serialized);
    if (artifact.expectedChecksum !== undefined && artifact.expectedChecksum !== expectedChecksum) {
        throw fail("C3_GRAPH_ARTIFACT_CHECKSUM_MISMATCH");
    }
    const fetchFn = deps.fetchFn || wixFetch.fetch;
    const token = await acquireSharePointAppToken(
        { tenantId, clientId, clientSecret },
        {
            fetchFn,
            unavailableCode: "C3_GRAPH_AUTH_UNAVAILABLE",
            failedCode: "C3_GRAPH_AUTH_FAILED",
        }
    );
    const request = async (url, options = {}, errorCode = "C3_GRAPH_REQUEST_FAILED") => {
        let response;
        try {
            response = await fetchFn(url, {
                ...options,
                headers: {
                    Authorization: "Bearer " + token,
                    Accept: "application/json",
                    ...(options.headers || {}),
                },
            });
        } catch (_) {
            throw fail("C3_GRAPH_DELIVERY_OUTCOME_UNCERTAIN");
        }
        let body = {};
        try {
            const text = await response.text();
            body = text ? JSON.parse(text) : {};
        } catch (_) {
            body = {};
        }
        if (!response.ok) throw fail(errorCode);
        return { response, body };
    };

    const folderRequest = (url, _accessToken, options, errorCode) => request(url, options, errorCode);
    const folderResult = await ensureMonthlyFolderPath(driveId, folderPath, token, folderRequest);
    const relativePath = folderPath + "/" + fileName;
    const encodedPath = encodePath(relativePath);
    const itemUrl = GRAPH_ROOT + "/drives/" + encodeURIComponent(driveId) + "/root:/" + encodedPath;
    const uploadUrl = itemUrl + ":/content?%40microsoft.graph.conflictBehavior=fail";
    const verified = await _putAndVerifyGraphFile({
        fetchFn,
        token,
        itemUrl,
        uploadUrl,
        serialized,
        expectedChecksum,
        fileName,
        hash,
        readUploadItem: async (response) => {
            const text = await response.text();
            const item = text ? JSON.parse(text) : {};
            if (!response.ok) throw fail("C3_GRAPH_UPLOAD_FAILED");
            return item;
        },
        readExistingItem: async () => {
            const existing = await request(itemUrl, { method: "GET" }, "C3_GRAPH_EXISTING_ITEM_READ_FAILED");
            return existing.body;
        },
        buildReadbackUrl: (item) => GRAPH_ROOT + "/drives/" + encodeURIComponent(driveId) +
            "/items/" + encodeURIComponent(item.id) + "/content",
    });
    return { ...verified, folderPath, createdFolders: folderResult.createdFolders };
}

