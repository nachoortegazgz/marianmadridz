/**
 * Velo page code for the TPV HTML Component (#htmlTPV).
 *
 * The HTML iframe uses the MM_READY/MM_CONTEXT protocol.
 * Wix Members native page ACL is the only page-entry and UI-visibility gate.
 * The public controller routes the iframe protocol; backend WebMethods retain
 * operation-specific authorization and integrity guards. This page only attaches
 * the controller to the Wix HTML Component.
 */
import { initializeTpvPage } from "public/tpvPageController";

$w.onReady(() => {
    const widget = $w("#htmlTPV");
    if (!widget) {
        console.error("[TPV] Missing HTML Component #htmlTPV");
        return;
    }

    try {
        initializeTpvPage(widget);
    } catch (error) {
        console.error("[TPV] HTML bridge initialization failed", {
            code: String(error?.code || error?.message || "TPV_BRIDGE_INIT_FAILED"),
        });
    }
});
