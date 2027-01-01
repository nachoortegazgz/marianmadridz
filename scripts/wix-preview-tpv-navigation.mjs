export async function navigateExternalPreviewToTpv({
    targetPage,
    clickPreviewText,
    waitForTpvFrame,
    onDirectLookupFailure = () => {},
    directLookupTimeoutMs = 2500,
    frameTimeoutMs = 90000,
}) {
    try {
        await clickPreviewText(targetPage, /^TPV$/i, "TPV", directLookupTimeoutMs);
    } catch (error) {
        if (error?.code !== "WIX_PREVIEW_MENU_ITEM_NOT_FOUND" || error?.label !== "TPV") {
            throw error;
        }
        await onDirectLookupFailure(error);
        await clickPreviewText(targetPage, /^Más(?:\.\.\.|…)?$/i, "Más...");
        await clickPreviewText(targetPage, /^TPV$/i, "TPV");
    }
    return waitForTpvFrame(targetPage, frameTimeoutMs);
}

/**
 * Build the site-relative TPV URL without losing the Wix Test Site marker.
 * Published URLs intentionally receive no preview query parameters.
 */
export function buildTpvPageUrl({ tpvPagePath, startUrl, runtimeTarget }) {
    const url = new URL(tpvPagePath, startUrl);
    if (runtimeTarget === "preview" || runtimeTarget === "test-site") {
        url.searchParams.set("rc", "test-site");
    }
    return url;
}

/**
 * Reject an Editor Preview navigation that Wix redirects to sign-in.
 * URLs in diagnostics are reduced to origin + pathname to avoid leaking query tokens.
 */
export function assertPreviewContainerUrl(actualUrl, expectedUrl) {
    let actual;
    try {
        actual = new URL(actualUrl);
    } catch (_) {
        const error = new Error("WIX_PREVIEW_CONTAINER_URL_INVALID");
        error.code = "WIX_PREVIEW_CONTAINER_URL_INVALID";
        throw error;
    }

    if (actual.hostname.toLowerCase() === "users.wix.com" &&
        (actual.pathname === "/signin" || actual.pathname.startsWith("/signin/"))) {
        const error = new Error(
            "WIX_PREVIEW_AUTH_REQUIRED: Wix redirected the Editor Preview session to sign-in. " +
            "Refresh WIX_TPV_STORAGE_STATE_JSON with an authenticated Wix Editor session."
        );
        error.code = "WIX_PREVIEW_AUTH_REQUIRED";
        throw error;
    }

    if (actual.href !== expectedUrl) {
        const error = new Error(
            "WIX_PREVIEW_CONTAINER_URL_CHANGED: expected " +
            safePreviewUrl(expectedUrl) + ", received " + safePreviewUrl(actual.href)
        );
        error.code = "WIX_PREVIEW_CONTAINER_URL_CHANGED";
        throw error;
    }
    return true;
}

function safePreviewUrl(value) {
    try {
        const url = new URL(value);
        return url.origin + url.pathname;
    } catch (_) {
        return "INVALID_URL";
    }
}
