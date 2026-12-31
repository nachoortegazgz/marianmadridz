import test from "node:test";
import assert from "node:assert/strict";
import { resolveServicePageLookup } from "../../public/servicePageLookupCore.js";

const GUID = "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc";
const GUID_OTHER = "b4fc42f3-1013-4ad6-bdda-8e66ce1b62dc";
const excludedPaths = new Set(["service-page", "servicios"]);
const normalize = (value) => String(value ?? "").trim().toLowerCase();
const isGuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value || ""));

test("dynamic service path wins over stale explicit and Wix query serviceId", () => {
    assert.equal(resolveServicePageLookup({
        pathSegments: ["service-page", "alisado-espejo-premium"],
        explicitServiceId: GUID,
        queryServiceId: GUID_OTHER,
        normalize,
        isGuid,
        excludedPaths,
    }), "alisado-espejo-premium");
});

test("explicit serviceId remains the fallback when no dynamic slug exists", () => {
    assert.equal(resolveServicePageLookup({
        pathSegments: ["service-page"],
        explicitServiceId: GUID,
        queryServiceId: GUID_OTHER,
        normalize,
        isGuid,
        excludedPaths,
    }), GUID);
});

test("explicit slug wins over stale Wix query values when no dynamic path exists", () => {
    assert.equal(resolveServicePageLookup({
        pathSegments: [],
        explicitSlug: "servicio-canonico",
        queryServiceId: GUID_OTHER,
        normalize,
        isGuid,
        excludedPaths,
    }), "servicio-canonico");
});

test("Wix query values remain a Preview/editor fallback", () => {
    assert.equal(resolveServicePageLookup({
        pathSegments: ["service-page"],
        queryServiceId: GUID,
        querySlug: "servicio-preview",
        normalize,
        isGuid,
        excludedPaths,
    }), GUID);
});
