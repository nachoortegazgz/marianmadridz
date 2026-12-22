import test from "node:test";
import assert from "node:assert/strict";
import { navigateExternalPreviewToTpv } from "../../scripts/wix-preview-tpv-navigation.mjs";

function missingItem(label) {
    return Object.assign(new Error("WIX_PREVIEW_MENU_ITEM_NOT_FOUND: " + label), {
        code: "WIX_PREVIEW_MENU_ITEM_NOT_FOUND",
        label,
    });
}

test("Wix Preview TPV navigation clicks a directly visible TPV item before opening Más", async () => {
    const calls = [];
    const targetPage = {};
    const expectedFrame = {};
    const result = await navigateExternalPreviewToTpv({
        targetPage,
        clickPreviewText: async (page, pattern, label, timeout) => {
            calls.push({ page, label, timeout, pattern: String(pattern) });
            if (label !== "TPV") throw new Error("Más must not be opened when TPV is directly visible");
        },
        waitForTpvFrame: async (page, timeout) => {
            assert.equal(page, targetPage);
            assert.equal(timeout, 90000);
            return expectedFrame;
        },
    });

    assert.deepEqual(calls.map(({ label }) => label), ["TPV"]);
    assert.equal(calls[0].timeout, 2500);
    assert.equal(result, expectedFrame);
});

test("Wix Preview TPV navigation falls back to Más only when direct TPV is not found", async () => {
    const calls = [];
    const targetPage = {};
    const expectedFrame = {};
    let directFailure;

    const result = await navigateExternalPreviewToTpv({
        targetPage,
        clickPreviewText: async (page, pattern, label, timeout) => {
            calls.push({ page, label, timeout, pattern: String(pattern) });
            if (calls.length === 1) throw missingItem("TPV");
        },
        waitForTpvFrame: async () => expectedFrame,
        onDirectLookupFailure: (error) => { directFailure = error; },
    });

    assert.deepEqual(calls.map(({ label }) => label), ["TPV", "Más...", "TPV"]);
    assert.equal(calls[0].timeout, 2500);
    assert.equal(directFailure.code, "WIX_PREVIEW_MENU_ITEM_NOT_FOUND");
    assert.equal(directFailure.label, "TPV");
    assert.equal(result, expectedFrame);
});

test("Wix Preview TPV navigation does not hide ambiguous or unrelated navigation failures", async () => {
    const unexpected = Object.assign(new Error("WIX_PREVIEW_MENU_ITEM_AMBIGUOUS: TPV"), {
        code: "WIX_PREVIEW_MENU_ITEM_AMBIGUOUS",
        label: "TPV",
    });
    const calls = [];

    await assert.rejects(() => navigateExternalPreviewToTpv({
        targetPage: {},
        clickPreviewText: async (_page, _pattern, label) => {
            calls.push(label);
            throw unexpected;
        },
        waitForTpvFrame: async () => ({}),
    }), (error) => error === unexpected);

    assert.deepEqual(calls, ["TPV"]);
});
