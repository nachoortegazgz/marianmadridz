import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { mergeLocationQuery } from "../../public/mmUtils.js";

const sourceUrl = new URL("../../pages/Calendario%20de%20reservas%202.q39h6.js", import.meta.url);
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
