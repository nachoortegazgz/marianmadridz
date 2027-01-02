const ALLOWED_PUBLISHED_HOSTS = new Set([
    "marianmadrid.es",
    "www.marianmadrid.es",
]);
const WIX_PREVIEW_HOST = "nachoortegazgz-marianmadrid.editor.wix.com";
const WIX_PREVIEW_PATH = "/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53";
const WIX_META_SITE_ID = "188bed94-177c-4bc9-a9f0-35080d874f3e";

export function validatePublishedSiteUrl(value) {
    const raw = String(value ?? "").trim();
    if (!raw) throw new Error("WIX_RUNTIME_URL_REQUIRED");
    let url;
    try { url = new URL(raw); } catch { throw new Error("WIX_RUNTIME_URL_INVALID"); }
    if (url.protocol !== "https:") throw new Error("WIX_RUNTIME_URL_MUST_BE_HTTPS");
    if (!ALLOWED_PUBLISHED_HOSTS.has(url.hostname)) throw new Error("WIX_RUNTIME_URL_HOST_NOT_ALLOWED");
    if (url.port !== "") throw new Error("WIX_RUNTIME_URL_PORT_NOT_ALLOWED");
    if (url.pathname !== "/") throw new Error("WIX_RUNTIME_URL_MUST_BE_ROOT");
    if (url.username || url.password || url.search || url.hash) {
        throw new Error("WIX_RUNTIME_URL_MUST_NOT_CONTAIN_QUERY_OR_CREDENTIALS");
    }
    return url;
}

export function isAllowedPublishedSiteOrigin(value) {
    try {
        const url = new URL(value);
        return url.protocol === "https:" &&
            ALLOWED_PUBLISHED_HOSTS.has(url.hostname) &&
            url.port === "" && !url.username && !url.password;
    } catch { return false; }
}

export function isWixEditorPreviewUrl(value) {
    try {
        return new URL(value).hostname === WIX_PREVIEW_HOST;
    } catch {
        return false;
    }
}

export function validateWixPreviewUrl(value) {
    const raw = String(value ?? "").trim();
    if (!raw) throw new Error("WIX_PREVIEW_URL_REQUIRED");
    let url;
    try { url = new URL(raw); } catch { throw new Error("WIX_PREVIEW_URL_INVALID"); }
    if (url.protocol !== "https:") throw new Error("WIX_PREVIEW_URL_MUST_BE_HTTPS");
    if (url.port || url.username || url.password || url.hash) {
        throw new Error("WIX_PREVIEW_URL_AUTH_PORT_OR_FRAGMENT_NOT_ALLOWED");
    }

    if (url.hostname === "www.marianmadrid.es") {
        if (url.searchParams.getAll("rc").length !== 1 || url.searchParams.get("rc") !== "test-site") {
            throw new Error("WIX_PREVIEW_URL_MUST_IDENTIFY_TEST_SITE");
        }
        return url;
    }

    if (url.hostname !== WIX_PREVIEW_HOST) throw new Error("WIX_PREVIEW_URL_HOST_NOT_ALLOWED");
    const required = new Map([
        ["metaSiteId", WIX_META_SITE_ID],
        ["dsOrigin", "externalPreview"],
        ["configName", "externalPreview"],
    ]);
    if (url.pathname !== WIX_PREVIEW_PATH || url.searchParams.size !== required.size) {
        throw new Error("WIX_PREVIEW_URL_MUST_BE_EXACT_EXTERNAL_PREVIEW");
    }
    for (const [key, expected] of required) {
        if (url.searchParams.getAll(key).length !== 1 || url.searchParams.get(key) !== expected) {
            throw new Error("WIX_PREVIEW_URL_PARAMETER_INVALID_" + key);
        }
    }
    return url;
}

export function isAllowedTpvParentOrigin(value, runtimeTarget) {
    if (runtimeTarget === "published" || runtimeTarget === "test-site") {
        return isAllowedPublishedSiteOrigin(value);
    }
    if (runtimeTarget !== "preview") return false;
    try {
        const url = new URL(value);
        return url.protocol === "https:" &&
            url.hostname === WIX_PREVIEW_HOST &&
            url.port === "" && !url.username && !url.password &&
            url.origin === "https://" + WIX_PREVIEW_HOST;
    } catch { return false; }
}
