const ALLOWED_PUBLISHED_HOSTS = new Set([
    "marianmadrid.es",
    "www.marianmadrid.es",
]);

export function validatePublishedSiteUrl(value) {
    const raw = String(value ?? "").trim();
    if (!raw) throw new Error("WIX_RUNTIME_URL_REQUIRED");

    let url;
    try {
        url = new URL(raw);
    } catch {
        throw new Error("WIX_RUNTIME_URL_INVALID");
    }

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
            url.port === "" &&
            !url.username &&
            !url.password;
    } catch {
        return false;
    }
}

export function validateWixPreviewUrl(value) {
    const raw = String(value ?? "").trim();
    if (!raw) throw new Error("WIX_PREVIEW_URL_REQUIRED");

    let url;
    try {
        url = new URL(raw);
    } catch {
        throw new Error("WIX_PREVIEW_URL_INVALID");
    }

    if (url.protocol !== "https:") throw new Error("WIX_PREVIEW_URL_MUST_BE_HTTPS");
    if (url.hostname !== "www.marianmadrid.es") throw new Error("WIX_PREVIEW_URL_HOST_NOT_ALLOWED");
    if (url.port !== "" || url.username || url.password || url.hash) {
        throw new Error("WIX_PREVIEW_URL_AUTH_PORT_OR_FRAGMENT_NOT_ALLOWED");
    }
    if (url.pathname !== "/tpv" || url.searchParams.size !== 1 ||
        url.searchParams.get("rc") !== "test-site" || url.searchParams.getAll("rc").length !== 1) {
        throw new Error("WIX_PREVIEW_URL_MUST_BE_EXACT_TEST_SITE_ROUTE");
    }

    return url;
}
