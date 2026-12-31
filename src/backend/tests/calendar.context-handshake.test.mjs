import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mergeLocationQuery } from "../../public/mmUtils.js";

const repositoryRoot = resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const sourceUrl = resolve(repositoryRoot, "src/pages/Calendario de reservas 2.q39h6.js");
const source = await readFile(sourceUrl, "utf8");
const onReadyIndex = source.indexOf("$w.onReady(() => {");
const bridgeIndex = source.indexOf("bridge = createWidgetBridge(widget", onReadyIndex);
const parseIndex = source.indexOf("const params = await parseUrlParams();", bridgeIndex);

test("calendar bridge listener is attached before asynchronous service lookup", () => {
    assert.ok(onReadyIndex >= 0, "calendar onReady handler must exist");
    assert.ok(bridgeIndex > onReadyIndex, "widget bridge must be initialized inside onReady");
    assert.ok(parseIndex > bridgeIndex, "URL parsing must happen only after bridge initialization");
});

test("calendar context resolves the explicit service identifier before publishing context", () => {
    assert.ok(source.includes("onContextReady: async (readyMessage) => {"));
    assert.ok(source.includes("serviceId: resolved.serviceId || params.serviceId || \"\""));
    assert.ok(source.includes("slug: resolved.slug || params.slug || \"\""));
    assert.ok(source.includes("const serviceContext = await loadServiceContext(contextParams, traceId);"));
    assert.ok(source.includes('nonce: typeof readyMessage?.payload?.nonce === "string"'));
    assert.ok(source.includes("readyMessage.payload.nonce"));
});

test("Preview route query cannot shadow canonical service URL parameters", () => {
    const serviceId = "11111111-1111-4111-8111-111111111111";
    const merged = mergeLocationQuery(
        { slug: "booking-calendar", referral: "preview" },
        "https://preview.wixsite.com/booking-calendar?serviceId=" + serviceId + "&slug=alisado-espejo-premium&referral=service_list_widget&addOnIds=addon-a%2Caddon-b"
    );

    assert.equal(merged.serviceId, serviceId);
    assert.equal(merged.slug, "alisado-espejo-premium");
    assert.equal(merged.referral, "service_list_widget");
    assert.equal(merged.addOnIds, "addon-a,addon-b");
});

test("calendar preserves Wix location query when URL has no booking parameters", () => {
    const serviceId = "22222222-2222-4222-8222-222222222222";
    const merged = mergeLocationQuery(
        { serviceId, slug: "servicio-prueba" },
        "https://preview.wixsite.com/booking-calendar"
    );

    assert.equal(merged.serviceId, serviceId);
    assert.equal(merged.slug, "servicio-prueba");
});

test("availability requests fail closed until the service context is ready", () => {
    assert.ok(source.includes("if (!currentServiceId || !currentService)"));
    assert.ok(source.includes('resultError("SERVICE_NOT_READY")'));
});

test("valid serviceId is authoritative and a failed ID lookup cannot fall back to a stale slug", () => {
    const candidateBlock = source.slice(
        source.indexOf("async function loadServiceContext"),
        source.indexOf("const uniqueCandidates", source.indexOf("async function loadServiceContext"))
    );
    assert.match(candidateBlock, /if \(_looksLikeGuid\(params\?\.serviceId\)\)[\s\S]*?else if \(params\?\.slug\)/);
});

test("calendar widget ignores a repeated context for the same service and resets state on service change", async () => {
    const widget = await readFile(resolve(repositoryRoot, "#html1.txt"), "utf8");
    assert.match(widget, /contextServiceId:""/);
    assert.match(widget, /state\.connected&&incomingServiceId&&incomingServiceId===state\.contextServiceId/);
    assert.match(widget, /MM_CONTEXT duplicado ignorado/);
    assert.match(widget, /state\.addons\.clear\(\)/);
    assert.match(widget, /state\.selectedDay="";state\.selectedSlot=null/);
});

test("booking widgets retain responsive single-column layouts on narrow viewports", async () => {
    const calendarWidget = await readFile(resolve(repositoryRoot, "#html1.txt"), "utf8");
    const serviceWidget = await readFile(resolve(repositoryRoot, "#htmlWidgetCustomService.txt"), "utf8");
    assert.match(calendarWidget, /@media \(max-width:768px\)/);
    assert.match(calendarWidget, /@media \(max-width:480px\)/);
    assert.match(calendarWidget, /\.booking-hero, \.layout \{ grid-template-columns:1fr; \}/);
    assert.match(calendarWidget, /#root\.widget-container \{ width:100%; max-width:1440px; min-height:100dvh; height:auto; max-height:none; overflow:visible/);
    assert.match(calendarWidget, /body \{ min-height:100dvh; height:auto; overflow:visible; \}/);
    assert.doesNotMatch(calendarWidget, /body \{ height:100dvh; overflow:hidden; \}/);
    assert.match(serviceWidget, /@media \(max-width:900px\)/);
    assert.match(serviceWidget, /@media \(max-width:600px\)/);
    assert.match(serviceWidget, /\.hero, \.service-grid \{ grid-template-columns:1fr; \}/);
    assert.match(serviceWidget, /\.widget \{ width:100%; max-width:1440px; min-height:100dvh; height:auto; max-height:none; overflow:visible/);
    assert.match(serviceWidget, /body \{ min-height:100dvh; height:auto; overflow:visible; \}/);
    assert.doesNotMatch(serviceWidget, /body \{ height:100dvh; overflow:hidden; \}/);
});

test("changing calendar service invalidates outstanding availability responses without resetting sequence IDs", async () => {
    const widget = await readFile(resolve(repositoryRoot, "#html1.txt"), "utf8");
    assert.match(widget, /state\.requestSequence\+=1;state\.latestAvailability=state\.requestSequence/);
    assert.doesNotMatch(widget, /state\.requestSequence=0;state\.latestAvailability=0/);
    assert.match(widget, /Number\(p\.requestSequence\)!==state\.latestAvailability/);
});

test("calendar time slots do not create a nested scroll area", async () => {
    const widget = await readFile(resolve(repositoryRoot, "#html1.txt"), "utf8");
    const viewportCss = widget.slice(
        widget.indexOf('<style id="mm-viewport-layout">'),
        widget.indexOf("</style>", widget.indexOf('<style id="mm-viewport-layout">'))
    );
    assert.match(viewportCss, /\.slots-grid \{ max-height:none; overflow:visible; \}/);
});

test("booking widgets use natural document height and do not nest scroll containers", async () => {
    const [serviceWidget, calendarWidget] = await Promise.all([
        readFile(resolve(repositoryRoot, "#htmlWidgetCustomService.txt"), "utf8"),
        readFile(resolve(repositoryRoot, "#html1.txt"), "utf8")
    ]);
    for (const [label, widget, rootSelector] of [
        ["service", serviceWidget, "\\.widget"],
        ["calendar", calendarWidget, "#root\\.widget-container"]
    ]) {
        const viewportCss = widget.slice(
            widget.indexOf('<style id="mm-viewport-layout">'),
            widget.indexOf("</style>", widget.indexOf('<style id="mm-viewport-layout">'))
        );
        assert.match(viewportCss, new RegExp(rootSelector + " \\{[^}]*height:auto; max-height:none; overflow:visible"));
        assert.ok(viewportCss.includes("body { min-height:100dvh; height:auto; overflow:visible; }"));
        assert.ok(!viewportCss.includes("body { height:100dvh; overflow:hidden; }"));
    }
    const calendarBase = calendarWidget.slice(0, calendarWidget.indexOf('<style id="mm-viewport-layout">'));
    assert.doesNotMatch(calendarBase, /\\.slots-grid[^}]*max-height|\\.slots-grid[^}]*overflow:auto/);
    assert.ok(calendarWidget.includes(".slots-grid { max-height:none; overflow:visible; }"));
});
