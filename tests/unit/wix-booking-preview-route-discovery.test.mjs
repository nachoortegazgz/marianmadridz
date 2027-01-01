import test from "node:test";
import assert from "node:assert/strict";
import {
    assertPreviewAuthenticationAvailable,
    collectBookingPreviewLinks,
    isPreviewAuthenticationRequired,
    openCatalogNavigation,
    isEditorPreviewUrl,
    resolvePreviewUrl,
} from "../../scripts/wix-booking-preview-route-discovery.mjs";

test("booking route discovery scans every frame and prioritizes catalog, service-page and booking-calendar routes", async () => {
    const page = {
        frames: () => [
            {
                locator: () => ({
                    evaluateAll: async () => [
                        "https://www.marianmadrid.es/booking-calendar/dual?rc=test-site",
                        "https://www.marianmadrid.es/other?rc=test-site",
                        "https://www.marianmadrid.es/reserva-online?rc=test-site",
                    ],
                }),
            },
            {
                locator: () => ({
                    evaluateAll: async () => [
                        "https://www.marianmadrid.es/service-page/simple?rc=test-site",
                        "https://www.marianmadrid.es/catalogo?rc=test-site",
                    ],
                }),
            },
        ],
    };

    assert.deepEqual(await collectBookingPreviewLinks(page), [
        "https://www.marianmadrid.es/catalogo?rc=test-site",
        "https://www.marianmadrid.es/reserva-online?rc=test-site",
        "https://www.marianmadrid.es/service-page/simple?rc=test-site",
        "https://www.marianmadrid.es/booking-calendar/dual?rc=test-site",
        "https://www.marianmadrid.es/other?rc=test-site",
    ]);
});

test("booking route discovery opens visible Catálogo or Reserva online menu item", async () => {
    const calls = [];
    const menuItem = {
        isVisible: async () => true,
        click: async () => { calls.push("clicked"); },
    };
    const page = {
        frames: () => [{
            locator: () => ({ count: async () => 0 }),
            getByRole: (role, options) => {
                calls.push({ role, name: String(options.name) });
                return {
                    count: async () => role === "menuitem" ? 1 : 0,
                    nth: () => menuItem,
                };
            },
        }],
    };

    assert.equal(await openCatalogNavigation(page), true);
    assert.deepEqual(calls, [
        { role: "menuitem", name: "/cat[aá]logo|reserva\\s*online|reservar/i" },
        "clicked",
    ]);
});

test("booking route discovery falls back to the same-origin /reserva-online route", async () => {
    const navigations = [];
    const page = {
        url: () => "https://www.marianmadrid.es/?rc=test-site",
        goto: async (url, options) => {
            navigations.push({ url, options });
            return { status: () => 200 };
        },
        frames: () => [{
            getByRole: () => ({ count: async () => 0 }),
            locator: () => ({ count: async () => 0 }),
        }],
    };
    assert.equal(await openCatalogNavigation(page), true);
    assert.equal(navigations.length, 1);
    assert.equal(new URL(navigations[0].url).pathname, "/reserva-online");
    assert.equal(new URL(navigations[0].url).searchParams.get("rc"), "test-site");
});

test("booking route discovery does not click hidden or ambiguous Catálogo controls", async () => {
    const page = {
        frames: () => [{
            locator: () => ({ count: async () => 0 }),
            getByRole: () => ({
                count: async () => 2,
                nth: () => ({ isVisible: async () => false, click: async () => assert.fail("must not click") }),
            }),
        }],
    };

    assert.equal(await openCatalogNavigation(page), false);
});


test("Wix login redirects and access-denied pages fail fast with PREVIEW_AUTH_REQUIRED", () => {
    for (const context of [
        { url: "https://users.wix.com/signin" },
        { url: "https://manage.wix.com/dashboard" },
        { url: "https://www.marianmadrid.es/", frameUrls: ["https://users.wix.com/signin"] },
        { url: "https://www.marianmadrid.es/", status: 403 },
        { url: "https://www.marianmadrid.es/", title: "Access Denied" },
        { url: "https://www.marianmadrid.es/", text: "You do not have permission to access this page." },
        { url: "https://www.marianmadrid.es/", title: "Iniciar sesión" },
    ]) {
        assert.equal(isPreviewAuthenticationRequired(context), true);
        assert.throws(
            () => assertPreviewAuthenticationAvailable(context),
            (error) => error.code === "PREVIEW_AUTH_REQUIRED" && error.message === "PREVIEW_AUTH_REQUIRED"
        );
    }

    assert.equal(isPreviewAuthenticationRequired({
        url: "https://www.marianmadrid.es/?rc=test-site",
        title: "Marian Madrid",
        text: "Catálogo de servicios",
        status: 200,
    }), false);
});

test("read-only battery jobs are independent and Booking write E2E is manually authorized", async () => {
    const { readFile } = await import("node:fs/promises");
    const battery = await readFile(new URL("../../.github/workflows/wix-preview-readonly-battery.yml", import.meta.url), "utf8");
    const manualWorkflow = await readFile(new URL("../../.github/workflows/wix-booking-editor-preview-qa-e2e.yml", import.meta.url), "utf8");
    await assert.rejects(
        async () => readFile(new URL("../../.github/workflows/wix-booking-preview-runtime.yml", import.meta.url), "utf8"),
        (error) => error?.code === "ENOENT",
    );

    assert.match(battery, /name: Wix Preview — parallel read-only release battery/);
    assert.doesNotMatch(battery, /^\s*needs:\s*tpv-authenticated-readonly\s*$/m);
    assert.doesNotMatch(battery, /needs\.tpv-authenticated-readonly/);
    assert.doesNotMatch(battery, /run_bookings_after_tpv_failure/);
    assert.match(manualWorkflow, /^  workflow_dispatch:/m);
    assert.doesNotMatch(manualWorkflow, /^\s+pull_request:/m);
    assert.match(manualWorkflow, /human_annotation:\s*\n\s+description:[^\n]*\n\s+required:\s*true/);
    assert.match(manualWorkflow, /authorize_shared_cms_write:[\s\S]*required:\s*true[\s\S]*default:\s*false/);
    assert.match(manualWorkflow, /if: inputs\.authorize_shared_cms_write == true/);
    assert.match(manualWorkflow, /WIX_BOOKING_QA_HUMAN_ANNOTATION/);
    assert.match(manualWorkflow, /Marcador PRUEBA obligatorio/);
    assert.match(manualWorkflow, /WIX_BOOKING_QA_WRITE_AUTHORIZED/);
});

test("Editor Preview route resolution preserves the document URL and appends the requested Wix page route", () => {
    const root = "https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e&dsOrigin=externalPreview&configName=externalPreview";
    assert.equal(isEditorPreviewUrl(root), true);
    const target = new URL(resolvePreviewUrl(root, "/service-page/balayage-signature-degradado-natural"));
    assert.equal(target.pathname, "/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53/service-page/balayage-signature-degradado-natural");
    assert.equal(target.searchParams.get("metaSiteId"), "188bed94-177c-4bc9-a9f0-35080d874f3e");
    assert.equal(target.searchParams.get("dsOrigin"), "externalPreview");
    assert.equal(resolvePreviewUrl(root, ""), root);
    assert.equal(resolvePreviewUrl("https://www.example.com/", "/service-page/demo"), "https://www.example.com/service-page/demo");
    assert.equal(resolvePreviewUrl("", "/service-page/demo"), null);
});

test("authenticated booking runner waits for the hydrated service title and reservation CTA", async () => {
    const { readFile } = await import("node:fs/promises");
    const runner = await readFile(new URL("../../scripts/wix-booking-editor-preview-qa-e2e.mjs", import.meta.url), "utf8");
    assert.match(runner, /import \{ resolvePreviewUrl \} from "\.\/wix-booking-preview-route-discovery\.mjs"/);
    assert.match(runner, /await waitForServicePageHydration\(page, expectedServiceName, 45000\)/);
    assert.ok(runner.indexOf("waitForServicePageHydration(page, expectedServiceName") < runner.indexOf('clickPreviewText(page, /cat[aá]logo|reserva\\s*online|reservar/i'));
});
