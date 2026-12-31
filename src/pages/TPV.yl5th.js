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

$w.onReady(async () => {
    let widget;
    try {
        widget = $w("#htmlTPV");
    } catch (error) {
        console.error("[TPV] HTML Component lookup failed", {
            code: String(error?.code || "TPV_WIDGET_LOOKUP_FAILED"),
            traceId: String(error?.traceId || error?.details?.traceId || ""),
        });
        return;
    }

    if (!widget) {
        console.error("[TPV] Missing HTML Component #htmlTPV", {
            code: "TPV_WIDGET_NOT_FOUND",
            traceId: "",
        });
        return;
    }

    try {
        await initializeTpvPage(widget);
    } catch (error) {
        console.error("[TPV] HTML bridge initialization failed", {
            code: String(error?.code || "TPV_BRIDGE_INIT_FAILED"),
            traceId: String(error?.traceId || error?.details?.traceId || ""),
        });
    }
});
