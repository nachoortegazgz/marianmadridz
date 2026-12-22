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
        await clickPreviewText(targetPage, /^Más(?:\\.\\.\\.|…)?$/i, "Más...");
        await clickPreviewText(targetPage, /^TPV$/i, "TPV");
    }
    return waitForTpvFrame(targetPage, frameTimeoutMs);
}
