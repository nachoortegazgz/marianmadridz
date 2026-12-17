import wixFetch from "wix-fetch";
import { getSecretValue } from "backend/secretAccess";
import { hashSHA256, hashSHA256Bytes } from "backend/securityEngine";
import { serializeQuarterlyRegistryContent } from "backend/exports/exportContract";
import { SECRETS } from "backend/mmSecrets";
import { fetchGraphWithRetry } from "backend/exports/rawGraphRetry";

const GRAPH_ROOT = "https://graph.microsoft.com/v1.0";
const TARGET_LIBRARY_NAME = "MarianMadrid_RegistroFiscal";
const CANONICAL_SITE_ID = "marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba";
const CANONICAL_DRIVE_ID = "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B";
const SYNTHETIC_QA_ROOT = "_QA_SINTETICO"; // C3-only legacy path; RAW never uses this root.
const RAW_LIBRARY_NAME = TARGET_LIBRARY_NAME;
const RAW_CANONICAL_ALLOWED_PATHS = Object.freeze([
    "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/",
    "06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/",
    "07_Laboral_RD8_2019/",
]);

export function isCanonicalSharePointTarget(siteId, driveId) {
    return typeof siteId === "string" && typeof driveId === "string" &&
        siteId.trim() === CANONICAL_SITE_ID && driveId.trim() === CANONICAL_DRIVE_ID;
}

function assertCanonicalSharePointTarget(siteId, driveId, errorCode) {
    if (!isCanonicalSharePointTarget(siteId, driveId)) throw fail(errorCode);
}

function canonicalRawPath(relativePath) {
    const segments = String(relativePath || "").split("/").filter(Boolean);
    if (segments.length < 2 || segments.some((part) =>
        part === "." || part === ".." || part.includes("\\") ||
        part.includes(":") || /[\u0000-\u001f]/.test(part)
    )) throw fail("RAW_GRAPH_PATH_INVALID");
    return segments.join("/");
}

function isAllowedRawFolderPath(folderPath) {
    return /^08_Auditoria_y_Trazabilidad\/01_Fuentes_Atomicas_Raw\/(?:01_Reservas|02_Pedidos|03_Pagos_Transacciones|04_TPV|05_Caja_Movimientos|06_Devoluciones_Reembolsos|07_Facturas|08_Documentos)\/\d{4}\/(?:0[1-9]|1[0-2])$/.test(folderPath) ||
        /^06_Inventario_y_Stock\/03_Fuentes_Atomicas_Raw\/Movimientos_Fuente\/\d{4}\/(?:0[1-9]|1[0-2])$/.test(folderPath) ||
        /^07_Laboral_RD8_2019\/\d{4}\/Registros_Horarios_Mensuales\/(?:0[1-9]|1[0-2])$/.test(folderPath);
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
    const [secretResults, qaDeliveryFlag] = await Promise.all([
        Promise.all(requiredNames.map(async (name) => {
            try {
                const value = await getSecretValue(name);
                return {
                    present: typeof value === "string" && value.trim().length > 0,
                    value: typeof value === "string" ? value.trim() : null,
                };
            } catch (_) {
                return { present: false, value: null };
            }
        })),
        getSecretValue(SECRETS.GRAPH_QA_DELIVERY_ENABLED).catch(() => null),
    ]);
    const checks = secretResults.map((result) => result.present);
    const qaDeliveryEnabled = qaDeliveryFlag === "true";
    const targetMatchesCanonical = isCanonicalSharePointTarget(
        secretResults[3].value,
        secretResults[4].value
    );
    const missingSecrets = requiredNames.filter((name, index) => !checks[index]);
    if (!qaDeliveryEnabled) missingSecrets.push(SECRETS.GRAPH_QA_DELIVERY_ENABLED);
    return {
        configured: checks.every(Boolean) && qaDeliveryEnabled && targetMatchesCanonical,
        qaDeliveryEnabled,
        targetMatchesCanonical,
        missingSecrets,
    };
}

function fail(code) {
    const error = new Error(code);
    error.code = code;
    return error;
}

/** Verify the downloaded RAW artifact bytes against the outbox checksum. */
export async function verifyRawSourceReadBackChecksum(readback, expectedChecksum, mismatchCode = "RAW_GRAPH_CHECKSUM_MISMATCH") {
    if (typeof readback !== "string" || typeof expectedChecksum !== "string" ||
        !/^[a-f0-9]{64}$/.test(expectedChecksum)) {
        throw fail("RAW_GRAPH_READBACK_CHECKSUM_INPUT_INVALID");
    }
    const actualChecksum = await hashSHA256(readback);
    if (actualChecksum !== expectedChecksum) throw fail(mismatchCode);
    return actualChecksum;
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
/** Credentials are resolved server-side and pinned to the one approved site/drive. */
async function getRawSharePointCredentials() {
    const [tenantId, clientId, clientSecret, siteId, driveId] = await Promise.all([
        secret(SECRETS.GRAPH_TENANT_ID),
        secret(SECRETS.GRAPH_CLIENT_ID),
        secret(SECRETS.GRAPH_CLIENT_SECRET),
        secret(SECRETS.GRAPH_SITE_ID),
        secret(SECRETS.GRAPH_DRIVE_ID),
    ]);
    return { tenantId, clientId, clientSecret, siteId, driveId };
}

async function acquireRawSharePointToken(credentials) {
    const response = await wixFetch.fetch(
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
    ).catch(() => { throw fail("RAW_GRAPH_AUTH_UNAVAILABLE"); });
    const body = await readJson(response, "RAW_GRAPH_AUTH_FAILED");
    if (typeof body.access_token !== "string" || !body.access_token) {
        throw fail("RAW_GRAPH_AUTH_FAILED");
    }
    return body.access_token;
}

/** Graph resource requests made by the parity verifier are GET-only. */
async function rawGraphFetch(url, token, options = {}) {
    if (String(options.method || "GET").toUpperCase() !== "GET") {
        throw fail("RAW_GRAPH_PARITY_READ_ONLY");
    }
    return fetchGraphWithRetry(url, {
        ...options,
        method: "GET",
        headers: { Accept: "application/json", ...(options.headers || {}) },
    }, {
        fetchFn: wixFetch.fetch,
        getToken: async () => token,
        maxAttempts: 4,
        baseDelayMs: 500,
        maxDelayMs: 8000,
    });
}

/** Graph may omit sha256Hash; only accept an explicit 64-hex digest. */
export function parseSharePointItemHash(item) {
    const value = item?.file?.hashes?.sha256Hash;
    return typeof value === "string" && /^[a-f0-9]{64}$/i.test(value)
        ? value.toLowerCase()
        : null;
}

function validateRawParityPath(relativePath) {
    if (typeof relativePath !== "string" || !relativePath.trim()) {
        throw fail("RAW_GRAPH_PARITY_PATH_INVALID");
    }
    const parts = relativePath.split("/");
    if (parts.some((part) => !part || part === "." || part === ".." ||
        part.includes("\\") || part.includes(":") || /[\u0000-\u001f]/.test(part))) {
        throw fail("RAW_GRAPH_PARITY_PATH_INVALID");
    }
    if (parts.length < 2 || !isAllowedRawFolderPath(parts.slice(0, -1).join("/"))) {
        throw fail("RAW_GRAPH_PATH_OUTSIDE_RAW_ALLOWLIST");
    }
    return { folderPath: parts.slice(0, -1).join("/"), fileName: parts[parts.length - 1] };
}

/** Resolve an existing canonical RAW folder using GET-only Graph calls. A 404 at any path
 * segment means the artifact is not present yet, not an exceptional failure.
 */
async function resolveExistingRawFolderForParity(driveId, folderPath, request) {
    const rootResponse = await request(
        `${GRAPH_ROOT}/drives/${encodeURIComponent(driveId)}/root?$select=id`,
        { method: "GET" }
    );
    if (rootResponse.status === 404) return null;
    const root = await readJson(rootResponse, "RAW_GRAPH_PARITY_FOLDER_READ_FAILED");
    if (!root?.id) throw fail("RAW_GRAPH_DRIVE_ROOT_ID_MISSING");

    const segments = String(folderPath || "").split("/").filter(Boolean);
    if (!segments.length) throw fail("RAW_GRAPH_FOLDER_PATH_INVALID");
    let parentId = String(root.id);
    for (const segment of segments) {
        let url = `${GRAPH_ROOT}/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(parentId)}/children?$select=id,name,folder`;
        let children = [];
        let pages = 0;
        while (url && pages < 5) {
            const response = await request(url, { method: "GET" });
            if (response.status === 404) return null;
            const body = await readJson(response, "RAW_GRAPH_PARITY_FOLDER_READ_FAILED");
            children.push(...(Array.isArray(body?.value) ? body.value : []));
            url = typeof body?.["@odata.nextLink"] === "string" ? body["@odata.nextLink"] : "";
            pages += 1;
        }
        if (url) throw fail("RAW_GRAPH_PARITY_FOLDER_PAGINATION_LIMIT");
        const existing = children.find((item) => item?.name === segment);
        if (!existing) return null;
        if (!existing.folder || !existing.id) throw fail("RAW_GRAPH_TARGET_FOLDER_TYPE_INVALID");
        parentId = String(existing.id);
    }
    return parentId;
}

/**
 * Read-only parity check for a single already-delivered RAW artifact.
 * No SharePoint resource is created, updated, moved or deleted.
 */
export async function verifySharePointDriveItemParity(
    { itemId, relativePath, expectedSha256 } = {},
    deps = {}
) {
    if (typeof itemId !== "string" || !itemId.trim() || itemId.length > 255 ||
        typeof expectedSha256 !== "string" || !/^[a-f0-9]{64}$/.test(expectedSha256)) {
        throw fail("RAW_GRAPH_PARITY_INPUT_INVALID");
    }
    const path = validateRawParityPath(relativePath);
    const credentials = await (deps.getCredentials || getRawSharePointCredentials)();
    assertCanonicalSharePointTarget(credentials.siteId, credentials.driveId, "RAW_GRAPH_NONCANONICAL_TARGET");
    const token = deps.token || await (deps.acquireToken || acquireRawSharePointToken)(credentials);
    const request = deps.request || ((url, options) => rawGraphFetch(url, token, options));
    const resolveFolder = deps.resolveFolder || ((driveId, folderPath) =>
        resolveExistingRawFolderForParity(driveId, folderPath, request));
    const getItem = deps.getItem || (async (id) => {
        const response = await request(
            `${GRAPH_ROOT}/drives/${encodeURIComponent(credentials.driveId)}/items/${encodeURIComponent(id)}?$select=id,name,file,parentReference`,
            { method: "GET" }
        );
        if (response.status === 404) return null;
        return readJson(response, "RAW_GRAPH_PARITY_ITEM_READ_FAILED");
    });
    const downloadBytes = deps.downloadBytes || (async (id) => {
        const response = await request(
            `${GRAPH_ROOT}/drives/${encodeURIComponent(credentials.driveId)}/items/${encodeURIComponent(id)}/content`,
            { method: "GET" }
        );
        if (response.status === 404) return null;
        if (!response.ok) throw fail("RAW_GRAPH_PARITY_CONTENT_READ_FAILED");
        return new Uint8Array(await response.arrayBuffer());
    });
    const hashBytes = deps.hashBytes || hashSHA256Bytes;

    let folderId;
    try {
        folderId = await resolveFolder(
            credentials.driveId,
            canonicalRawPath(path.folderPath),
            token
        );
        if (!folderId) {
            return {
                ok: true, matched: false, reason: "MISSING_IN_SHAREPOINT",
                itemId, actualSha256: null, expectedSha256,
            };
        }
    } catch (error) {
        if (error?.code === "RAW_GRAPH_TARGET_FOLDER_NOT_PROVISIONED" ||
            error?.code === "RAW_GRAPH_TARGET_FOLDER_READ_FAILED") {
            return {
                ok: true, matched: false, reason: "MISSING_IN_SHAREPOINT",
                itemId, actualSha256: null, expectedSha256,
            };
        }
        throw error;
    }

    const item = await getItem(itemId);
    if (!item || item.id !== itemId || item.name !== path.fileName ||
        item.parentReference?.driveId !== credentials.driveId ||
        item.parentReference?.id !== folderId) {
        return {
            ok: true, matched: false, reason: "MISSING_IN_SHAREPOINT",
            itemId, actualSha256: null, expectedSha256,
        };
    }

    let actualSha256 = parseSharePointItemHash(item);
    if (!actualSha256) {
        const bytes = await downloadBytes(itemId);
        if (!bytes) {
            return {
                ok: true, matched: false, reason: "MISSING_IN_SHAREPOINT",
                itemId, actualSha256: null, expectedSha256,
            };
        }
        actualSha256 = await hashBytes(bytes);
    }
    const matched = actualSha256 === expectedSha256;
    return {
        ok: true,
        matched,
        reason: matched ? "MATCHED" : "SHA256_MISMATCH",
        itemId,
        actualSha256,
        expectedSha256,
    };
}


function encodePath(path) {
    return String(path || "").split("/").filter(Boolean).map(encodeURIComponent).join("/");
}

function targetFolderPath(manifest) {
    const year = Number(manifest?.period?.year);
    const quarter = Number(manifest?.period?.quarter);
    if (!Number.isInteger(year) || !Number.isInteger(quarter) || quarter < 1 || quarter > 4) {
        throw fail("C3_GRAPH_ARTIFACT_PERIOD_INVALID");
    }
    if (manifest.dataClassification !== "SYNTHETIC_TEST") {
        throw fail("C3_GRAPH_PRODUCTION_DELIVERY_DISABLED");
    }
    return "05_Paquetes_Gestoria_Trimestral/" + SYNTHETIC_QA_ROOT;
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
async function resolveExistingFolder(driveId, folderPath, token, requestFn = graphRequest) {
    const root = await requestFn(
        `${GRAPH_ROOT}/drives/${encodeURIComponent(driveId)}/root?$select=id`,
        token,
        { method: "GET" },
        "RAW_GRAPH_DRIVE_ROOT_READ_FAILED"
    );
    if (!root.body?.id) throw fail("RAW_GRAPH_DRIVE_ROOT_ID_MISSING");
    const segments = String(folderPath || "").split("/").filter(Boolean);
    if (!segments.length) throw fail("RAW_GRAPH_FOLDER_PATH_INVALID");
    let parentId = String(root.body.id);
    for (const segment of segments) {
        const children = await listFolderChildren(driveId, parentId, token, requestFn);
        const existing = children.find((item) => item?.name === segment);
        if (!existing) throw fail("RAW_GRAPH_TARGET_FOLDER_NOT_PROVISIONED");
        if (!existing.folder || !existing.id) throw fail("RAW_GRAPH_TARGET_FOLDER_TYPE_INVALID");
        parentId = String(existing.id);
    }
    return parentId;
}

export async function uploadAndVerifySharePointPackage(artifact) {
    if (!artifact?.manifest || !artifact?.content) throw fail("C3_GRAPH_ARTIFACT_INVALID");
    if (artifact.manifest.dataClassification !== "SYNTHETIC_TEST") {
        throw fail("C3_GRAPH_PRODUCTION_DELIVERY_DISABLED");
    }
    const qaDeliveryFlag = await secret(SECRETS.GRAPH_QA_DELIVERY_ENABLED);
    if (qaDeliveryFlag !== "true") throw fail("C3_GRAPH_QA_DELIVERY_DISABLED");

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

    const tokenResponse = await wixFetch.fetch(
        "https://login.microsoftonline.com/" + encodeURIComponent(tenantId) + "/oauth2/v2.0/token",
        {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                client_id: clientId,
                client_secret: clientSecret,
                scope: "https://graph.microsoft.com/.default",
                grant_type: "client_credentials",
            }).toString(),
        }
    ).catch(() => { throw fail("C3_GRAPH_AUTH_UNAVAILABLE"); });
    const tokenData = await readJson(tokenResponse, "C3_GRAPH_AUTH_FAILED");
    const token = typeof tokenData.access_token === "string" ? tokenData.access_token : "";
    if (!token) throw fail("C3_GRAPH_AUTH_FAILED");

    const siteDrives = await graphRequest(
        `${GRAPH_ROOT}/sites/${encodeURIComponent(siteId)}/drives?$select=id,name,webUrl`,
        token,
        { method: "GET" },
        "C3_GRAPH_SITE_ACCESS_DENIED"
    );
    const selectedDrive = (Array.isArray(siteDrives.body?.value) ? siteDrives.body.value : [])
        .find((drive) => drive?.id === driveId);
    if (!selectedDrive || selectedDrive.name !== TARGET_LIBRARY_NAME) {
        throw fail("C3_GRAPH_DRIVE_SITE_MISMATCH");
    }

    await resolveExistingFolder(driveId, normalizedFolderPath, token);
    const fileName = artifact.manifest.exportId + "-" + artifact.manifest.artifactId + ".json";
    const relativePath = [normalizedFolderPath, fileName].join("/");
    const encodedPath = encodePath(relativePath);
    const itemUrl = GRAPH_ROOT + "/drives/" + encodeURIComponent(driveId) + "/root:/" + encodedPath;
    const uploadUrl = itemUrl + ":/content?%40microsoft.graph.conflictBehavior=fail";

    let item;
    let alreadyExisted = false;
    let uploadResponse;
    try {
        uploadResponse = await wixFetch.fetch(uploadUrl, {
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
            item = await readJson(uploadResponse, "C3_GRAPH_UPLOAD_FAILED");
        }
    } catch (error) {
        if (error?.code) throw error;
        throw fail("C3_GRAPH_DELIVERY_OUTCOME_UNCERTAIN");
    }

    if (alreadyExisted) {
        const existing = await graphRequest(itemUrl, token, { method: "GET" }, "C3_GRAPH_EXISTING_ITEM_READ_FAILED");
        item = existing.body;
    }
    if (!item?.id) throw fail("C3_GRAPH_ITEM_ID_MISSING");

    let readback;
    try {
        const response = await wixFetch.fetch(
            GRAPH_ROOT + "/drives/" + encodeURIComponent(driveId) + "/items/" + encodeURIComponent(item.id) + "/content",
            { method: "GET", headers: { Authorization: "Bearer " + token, Accept: "application/json" } }
        );
        if (!response.ok) throw fail("C3_GRAPH_READBACK_FAILED");
        readback = await response.text();
    } catch (error) {
        if (error?.code) throw error;
        throw fail("C3_GRAPH_READBACK_FAILED");
    }

    const readbackChecksum = await hashSHA256(readback);
    if (readbackChecksum !== expectedChecksum) throw fail("C3_GRAPH_READBACK_CHECKSUM_MISMATCH");

    return {
        itemId: String(item.id),
        webUrl: typeof item.webUrl === "string" ? item.webUrl : null,
        fileName,
        contentChecksum: expectedChecksum,
        responseStatus: alreadyExisted ? 200 : uploadResponse.status,
        alreadyExisted,
    };
}

/** Raw-source transport isolated from C3 and pinned to the dedicated QA site/drive. */
export async function uploadAndVerifyRawSourceArtifact(artifact, deps = {}) {
    const fetchFn = deps.fetchFn || wixFetch.fetch;
    const getSecret = deps.getSecret || secret;
    const hashFn = deps.hashFn || hashSHA256;
    const isReadOnly = deps.isReadOnly || (async () => {
        const config = await import("backend/internalConfig");
        return config.EXTERNAL_INTEGRATION_READ_ONLY;
    });
    if (!artifact || artifact.environment !== "synthetic-qa" ||
        typeof artifact.serialized !== "string" || !artifact.serialized ||
        typeof artifact.contentChecksum !== "string" || !/^[a-f0-9]{64}$/.test(artifact.contentChecksum) ||
        typeof artifact.relativePath !== "string" ||
        typeof artifact.fileName !== "string" || !/^[A-Za-z0-9._-]+\.json$/.test(artifact.fileName)) {
        throw fail("RAW_GRAPH_ARTIFACT_INVALID");
    }
    const expectedChecksum = await hashFn(artifact.serialized);
    if (expectedChecksum !== artifact.contentChecksum) {
        throw fail("RAW_GRAPH_ARTIFACT_CHECKSUM_MISMATCH");
    }
    if (await isReadOnly()) throw fail("RAW_GRAPH_EXTERNAL_READ_ONLY");
    if (await getSecret(SECRETS.GRAPH_QA_DELIVERY_ENABLED) !== "true") {
        throw fail("RAW_GRAPH_QA_DELIVERY_DISABLED");
    }

    const segments = artifact.relativePath.split("/");
    if (!segments.length || segments.some((part) =>
        !part || part === "." || part === ".." || part.includes("\\") ||
        part.includes(":") || /[\u0000-\u001f]/.test(part)
    )) throw fail("RAW_GRAPH_PATH_INVALID");
    const normalizedPath = segments.join("/");
    if (!RAW_CANONICAL_ALLOWED_PATHS.some((prefix) => normalizedPath.startsWith(prefix))) {
        throw fail("RAW_GRAPH_PATH_OUTSIDE_RAW_ALLOWLIST");
    }
    const canonicalRelativePath = canonicalRawPath(normalizedPath);
    if (!isAllowedRawFolderPath(canonicalRelativePath)) throw fail("RAW_GRAPH_PATH_OUTSIDE_RAW_ALLOWLIST");
    const relativePath = [canonicalRelativePath, artifact.fileName].join("/");

    const [tenantId, clientId, clientSecret, siteId, driveId] = await Promise.all([
        getSecret(SECRETS.GRAPH_TENANT_ID),
        getSecret(SECRETS.GRAPH_CLIENT_ID),
        getSecret(SECRETS.GRAPH_CLIENT_SECRET),
        getSecret(SECRETS.GRAPH_SITE_ID),
        getSecret(SECRETS.GRAPH_DRIVE_ID),
    ]);
    assertCanonicalSharePointTarget(siteId, driveId, "RAW_GRAPH_NONCANONICAL_TARGET");
    const acquireRawGraphToken = async () => {
        const tokenResponse = await fetchFn(
            "https://login.microsoftonline.com/" + encodeURIComponent(tenantId) + "/oauth2/v2.0/token",
            {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({
                    client_id: clientId,
                    client_secret: clientSecret,
                    scope: "https://graph.microsoft.com/.default",
                    grant_type: "client_credentials",
                }).toString(),
            }
        ).catch(() => { throw fail("RAW_GRAPH_AUTH_UNAVAILABLE"); });
        const tokenData = await readJson(tokenResponse, "RAW_GRAPH_AUTH_FAILED");
        const freshToken = typeof tokenData.access_token === "string" ? tokenData.access_token : "";
        if (!freshToken) throw fail("RAW_GRAPH_AUTH_FAILED");
        return freshToken;
    };
    let token = await acquireRawGraphToken();
    const getRawGraphToken = async () => token;
    const refreshRawGraphToken = async () => { token = await acquireRawGraphToken(); };
    const rawGraphFetch = (url, options) => fetchGraphWithRetry(url, options, {
        fetchFn,
        getToken: getRawGraphToken,
        refreshToken: refreshRawGraphToken,
        maxAttempts: 4,
        baseDelayMs: 500,
        maxDelayMs: 8000,
    });
    const rawGraphRequest = async (url, _token, options = {}, errorCode = "RAW_GRAPH_REQUEST_FAILED") => {
        let response;
        try {
            response = await rawGraphFetch(url, {
                ...options,
                headers: { Accept: "application/json", ...(options.headers || {}) },
            });
        } catch (error) {
            if (error?.code) throw error;
            throw fail("RAW_GRAPH_REQUEST_OUTCOME_UNCERTAIN");
        }
        return { response, body: await readJson(response, errorCode) };
    };

    const drives = await rawGraphRequest(
        GRAPH_ROOT + "/sites/" + encodeURIComponent(siteId) + "/drives?$select=id,name,webUrl",
        token,
        { method: "GET" },
        "RAW_GRAPH_SITE_ACCESS_DENIED"
    );
    const selected = (Array.isArray(drives.body?.value) ? drives.body.value : [])
        .find((drive) => drive?.id === driveId && drive?.name === RAW_LIBRARY_NAME);
    if (!selected) throw fail("RAW_GRAPH_DRIVE_SITE_MISMATCH");

    await resolveExistingFolder(driveId, canonicalRelativePath, token, rawGraphRequest);
    const itemUrl = GRAPH_ROOT + "/drives/" + encodeURIComponent(driveId) + "/root:/" + encodePath(relativePath);
    let upload;
    let item;
    let alreadyExisted = false;
    try {
        upload = await rawGraphFetch(itemUrl + ":/content?%40microsoft.graph.conflictBehavior=fail", {
            method: "PUT",
            headers: {
                "Content-Type": "application/json; charset=utf-8",
                Accept: "application/json",
            },
            body: artifact.serialized,
        });
        if (upload.status === 409 || upload.status === 412) {
            alreadyExisted = true;
            const existing = await rawGraphRequest(
                itemUrl, token, { method: "GET" }, "RAW_GRAPH_EXISTING_ITEM_READ_FAILED"
            );
            item = existing.body;
        } else {
            item = await readJson(upload, "RAW_GRAPH_UPLOAD_FAILED");
        }
    } catch (error) {
        if (error?.code) throw error;
        throw fail("RAW_GRAPH_DELIVERY_OUTCOME_UNCERTAIN");
    }
    if (!item?.id) throw fail("RAW_GRAPH_ITEM_ID_MISSING");

    let readback;
    try {
        const response = await rawGraphFetch(
            GRAPH_ROOT + "/drives/" + encodeURIComponent(driveId) + "/items/" + encodeURIComponent(item.id) + "/content",
            { method: "GET", headers: { Accept: "application/json" } }
        );
        if (!response.ok) throw fail("RAW_GRAPH_READBACK_FAILED");
        readback = await response.text();
    } catch (error) {
        if (error?.code) throw error;
        throw fail("RAW_GRAPH_READBACK_FAILED");
    }
    const actualChecksum = await verifyRawSourceReadBackChecksum(
        readback,
        artifact.contentChecksum,
        alreadyExisted ? "RAW_GRAPH_EXISTING_ITEM_CHECKSUM_MISMATCH" : "RAW_GRAPH_CHECKSUM_MISMATCH"
    );
    return {
        itemId: String(item.id),
        webUrl: typeof item.webUrl === "string" ? item.webUrl : null,
        fileName: artifact.fileName,
        contentChecksum: actualChecksum,
        readBackVerified: true,
        alreadyExisted,
    };
}

/**
 * Upload a binary payload through a pre-authorized Graph upload session.
 * Chunk size follows Graph's 320 KiB alignment and 60 MiB upper bound.
 */
export async function uploadGraphBinaryInChunks({
    uploadUrl,
    bytes,
    fetchFn = wixFetch.fetch,
    chunkSize = 10 * 1024 * 1024,
} = {}) {
    if (typeof uploadUrl !== "string" || !/^https:\/\/[^\s]+$/.test(uploadUrl) ||
        !(bytes instanceof Uint8Array) || bytes.byteLength === 0 ||
        typeof fetchFn !== "function") {
        throw fail("RAW_GRAPH_UPLOAD_SESSION_INPUT_INVALID");
    }
    const alignment = 320 * 1024;
    if (!Number.isSafeInteger(chunkSize) || chunkSize < alignment ||
        chunkSize > 60 * 1024 * 1024 || chunkSize % alignment !== 0) {
        throw fail("RAW_GRAPH_UPLOAD_SESSION_CHUNK_SIZE_INVALID");
    }

    for (let start = 0; start < bytes.byteLength; start += chunkSize) {
        const endExclusive = Math.min(start + chunkSize, bytes.byteLength);
        const chunk = bytes.slice(start, endExclusive);
        const isFinal = endExclusive === bytes.byteLength;
        let response;
        try {
            response = await fetchFn(uploadUrl, {
                method: "PUT",
                headers: {
                    "Content-Length": String(chunk.byteLength),
                    "Content-Range": `bytes ${start}-${endExclusive - 1}/${bytes.byteLength}`,
                    "Content-Type": "application/octet-stream",
                },
                body: chunk,
            });
        } catch (_) {
            throw fail("RAW_GRAPH_UPLOAD_SESSION_OUTCOME_UNCERTAIN");
        }

        if (response.status === 409 || response.status === 412) {
            throw fail("RAW_GRAPH_UPLOAD_SESSION_CREATE_ONLY_CONFLICT");
        }
        if (response.status === 202 && !isFinal) continue;
        if ((response.status === 200 || response.status === 201) && isFinal) {
            let item;
            try {
                const text = await response.text();
                item = text ? JSON.parse(text) : {};
            } catch (_) {
                throw fail("RAW_GRAPH_UPLOAD_SESSION_FINAL_RESPONSE_INVALID");
            }
            if (!item?.id) throw fail("RAW_GRAPH_UPLOAD_SESSION_ITEM_ID_MISSING");
            return item;
        }
        throw fail(isFinal
            ? "RAW_GRAPH_UPLOAD_SESSION_FINAL_RESPONSE_INVALID"
            : "RAW_GRAPH_UPLOAD_SESSION_CHUNK_RESPONSE_INVALID");
    }
    throw fail("RAW_GRAPH_UPLOAD_SESSION_ITEM_UNCONFIRMED");
}

/** Binary-safe RAW transport. The supplied bytes are uploaded and hashed unchanged. */
export async function uploadAndVerifyRawSourceBinaryArtifact(artifact) {
    if (!artifact || artifact.environment !== "synthetic-qa" ||
        (!(artifact.bytes instanceof Uint8Array) && !(artifact.bytes instanceof ArrayBuffer)) ||
        typeof artifact.contentChecksum !== "string" || !/^[a-f0-9]{64}$/.test(artifact.contentChecksum) ||
        typeof artifact.relativePath !== "string" ||
        typeof artifact.fileName !== "string" || !/^[A-Za-z0-9._-]+$/.test(artifact.fileName)) {
        throw fail("RAW_GRAPH_BINARY_ARTIFACT_INVALID");
    }
    const bytes = artifact.bytes instanceof Uint8Array ? artifact.bytes : new Uint8Array(artifact.bytes);
    if (!bytes.byteLength) throw fail("RAW_GRAPH_BINARY_SIZE_UNSUPPORTED");
    const { EXTERNAL_INTEGRATION_READ_ONLY } = await import("backend/internalConfig");
    if (EXTERNAL_INTEGRATION_READ_ONLY) throw fail("RAW_GRAPH_EXTERNAL_READ_ONLY");
    if (await secret(SECRETS.GRAPH_QA_DELIVERY_ENABLED) !== "true") throw fail("RAW_GRAPH_QA_DELIVERY_DISABLED");
    const segments = artifact.relativePath.split("/");
    if (!segments.length || segments.some((part) =>
        !part || part === "." || part === ".." || part.includes("\\") ||
        part.includes(":") || /[\u0000-\u001f]/.test(part)
    )) throw fail("RAW_GRAPH_PATH_INVALID");
    const normalizedPath = segments.join("/");
    if (!isAllowedRawFolderPath(normalizedPath)) {
        throw fail("RAW_GRAPH_PATH_OUTSIDE_RAW_ALLOWLIST");
    }
    const expectedChecksum = await hashSHA256Bytes(bytes);
    if (expectedChecksum !== artifact.contentChecksum) throw fail("RAW_GRAPH_BINARY_CHECKSUM_MISMATCH");
    const canonicalRelativePath = canonicalRawPath(normalizedPath);
    if (!isAllowedRawFolderPath(canonicalRelativePath)) throw fail("RAW_GRAPH_PATH_OUTSIDE_RAW_ALLOWLIST");
    const relativePath = [canonicalRelativePath, artifact.fileName].join("/");
    const [tenantId, clientId, clientSecret, siteId, driveId] = await Promise.all([
        secret(SECRETS.GRAPH_TENANT_ID),
        secret(SECRETS.GRAPH_CLIENT_ID),
        secret(SECRETS.GRAPH_CLIENT_SECRET),
        secret(SECRETS.GRAPH_SITE_ID),
        secret(SECRETS.GRAPH_DRIVE_ID),
    ]);
    assertCanonicalSharePointTarget(siteId, driveId, "RAW_GRAPH_NONCANONICAL_TARGET");
    const tokenResponse = await wixFetch.fetch(
        "https://login.microsoftonline.com/" + encodeURIComponent(tenantId) + "/oauth2/v2.0/token",
        { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret,
            scope: "https://graph.microsoft.com/.default", grant_type: "client_credentials" }).toString() }
    ).catch(() => { throw fail("RAW_GRAPH_AUTH_UNAVAILABLE"); });
    const tokenData = await readJson(tokenResponse, "RAW_GRAPH_AUTH_FAILED");
    const token = typeof tokenData.access_token === "string" ? tokenData.access_token : "";
    if (!token) throw fail("RAW_GRAPH_AUTH_FAILED");
    const drives = await graphRequest(`${GRAPH_ROOT}/sites/${encodeURIComponent(siteId)}/drives?$select=id,name`,
        token, { method: "GET" }, "RAW_GRAPH_SITE_ACCESS_DENIED");
    const selected = (Array.isArray(drives.body?.value) ? drives.body.value : []).find((drive) => drive?.id === driveId && drive?.name === RAW_LIBRARY_NAME);
    if (!selected) throw fail("RAW_GRAPH_DRIVE_SITE_MISMATCH");
    await resolveExistingFolder(driveId, canonicalRelativePath, token);
    const itemUrl = `${GRAPH_ROOT}/drives/${encodeURIComponent(driveId)}/root:/${encodePath(relativePath)}`;
    let item;
    let alreadyExisted = false;
    try {
        if (bytes.byteLength <= 4 * 1024 * 1024) {
            const upload = await wixFetch.fetch(itemUrl + ":/content?%40microsoft.graph.conflictBehavior=fail", {
                method: "PUT",
                headers: { Authorization: "Bearer " + token,
                    "Content-Type": artifact.contentType || "application/octet-stream", Accept: "application/json" },
                body: bytes,
            });
            if (upload.status === 409 || upload.status === 412) {
                alreadyExisted = true;
                const existing = await graphRequest(itemUrl, token, { method: "GET" }, "RAW_GRAPH_EXISTING_ITEM_READ_FAILED");
                item = existing.body;
            } else {
                item = await readJson(upload, "RAW_GRAPH_BINARY_UPLOAD_FAILED");
            }
        } else {
            const sessionResponse = await wixFetch.fetch(itemUrl + ":/createUploadSession", {
                method: "POST",
                headers: { Authorization: "Bearer " + token,
                    "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify({
                    item: {
                        name: artifact.fileName,
                        "@microsoft.graph.conflictBehavior": "fail",
                    },
                }),
            });
            if (sessionResponse.status === 409 || sessionResponse.status === 412) {
                alreadyExisted = true;
                const existing = await graphRequest(itemUrl, token, { method: "GET" }, "RAW_GRAPH_EXISTING_ITEM_READ_FAILED");
                item = existing.body;
            } else {
                const session = await readJson(sessionResponse, "RAW_GRAPH_UPLOAD_SESSION_CREATE_FAILED");
                if (typeof session.uploadUrl !== "string" || !session.uploadUrl.startsWith("https://")) {
                    throw fail("RAW_GRAPH_UPLOAD_SESSION_URL_INVALID");
                }
                try {
                    item = await uploadGraphBinaryInChunks({
                        uploadUrl: session.uploadUrl,
                        bytes,
                        fetchFn: wixFetch.fetch,
                    });
                } catch (error) {
                    if (error?.code !== "RAW_GRAPH_UPLOAD_SESSION_CREATE_ONLY_CONFLICT") throw error;
                    alreadyExisted = true;
                    const existing = await graphRequest(itemUrl, token, { method: "GET" }, "RAW_GRAPH_EXISTING_ITEM_READ_FAILED");
                    item = existing.body;
                }
            }
        }
    } catch (error) {
        if (error?.code) throw error;
        throw fail("RAW_GRAPH_DELIVERY_OUTCOME_UNCERTAIN");
    }
    if (!item?.id) throw fail("RAW_GRAPH_ITEM_ID_MISSING");
    let readback;
    try {
        const response = await wixFetch.fetch(
            `${GRAPH_ROOT}/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(item.id)}/content`,
            { method: "GET", headers: { Authorization: "Bearer " + token } }
        );
        if (!response.ok) throw fail("RAW_GRAPH_READBACK_FAILED");
        readback = new Uint8Array(await response.arrayBuffer());
    } catch (error) {
        if (error?.code) throw error;
        throw fail("RAW_GRAPH_READBACK_FAILED");
    }
    const actualChecksum = await hashSHA256Bytes(readback);
    if (actualChecksum !== expectedChecksum) throw fail(alreadyExisted
        ? "RAW_GRAPH_EXISTING_BINARY_CHECKSUM_MISMATCH"
        : "RAW_GRAPH_BINARY_READBACK_CHECKSUM_MISMATCH");
    return { itemId: String(item.id), webUrl: typeof item.webUrl === "string" ? item.webUrl : null,
        fileName: artifact.fileName, contentChecksum: actualChecksum, readBackVerified: true, alreadyExisted };
}
