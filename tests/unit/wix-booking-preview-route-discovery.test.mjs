import test from "node:test";
import assert from "node:assert/strict";
import {
    collectBookingPreviewLinks,
    openCatalogNavigation,
} from "../../scripts/wix-booking-preview-route-discovery.mjs";

test("booking route discovery collects links from the document and embedded frames", async () => {
    const page = {
        frames: () => [
            {
                locator: () => ({
                    evaluateAll: async () => [
                        "https://www.marianmadrid.es/catalogo?rc=test-site",
                    ],
                }),
            },
            {
                locator: () => ({
                    evaluateAll: async () => [
                        "https://www.marianmadrid.es/servicio-simple?rc=test-site",
                    ],
                }),
            },
        ],
    };

    assert.deepEqual(await collectBookingPreviewLinks(page), [
        "https://www.marianmadrid.es/catalogo?rc=test-site",
        "https://www.marianmadrid.es/servicio-simple?rc=test-site",
    ]);
});

test("booking route discovery opens the visible Catálogo menu item", async () => {
    const calls = [];
    const menuItem = {
        isVisible: async () => true,
        click: async () => { calls.push("clicked"); },
    };
    const page = {
        frames: () => [{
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
        { role: "menuitem", name: "/^cat[aá]logo$/i" },
        "clicked",
    ]);
});

test("booking route discovery does not click hidden or ambiguous Catálogo controls", async () => {
    const page = {
        frames: () => [{
            getByRole: () => ({
                count: async () => 2,
                nth: () => ({ isVisible: async () => false, click: async () => assert.fail("must not click") }),
            }),
        }],
    };

    assert.equal(await openCatalogNavigation(page), false);
});
