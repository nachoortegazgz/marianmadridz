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
