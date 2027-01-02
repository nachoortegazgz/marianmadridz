import test from "node:test";
import assert from "node:assert/strict";
import { navigateExternalPreviewToTpv, buildTpvPageUrl, assertPreviewContainerUrl, hasPreviewCandidateLabel, collectVisiblePreviewCandidateLabels } from "../../scripts/wix-preview-tpv-navigation.mjs";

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
            calls.push({ page, label, timeout, pattern });
            if (calls.length === 1) throw missingItem("TPV");
        },
        waitForTpvFrame: async () => expectedFrame,
        onDirectLookupFailure: (error) => { directFailure = error; },
    });

    assert.deepEqual(calls.map(({ label }) => label), ["TPV", "Más...", "TPV"]);
    assert.equal(calls[1].pattern.test("Más..."), true);
    assert.equal(calls[1].pattern.test("Más…"), true);
    assert.equal(calls[1].pattern.test("Más"), true); // Bare “Más” remains an accepted Wix label.
    assert.equal(calls[0].timeout, 2500);
    assert.equal(directFailure.code, "WIX_PREVIEW_MENU_ITEM_NOT_FOUND");
    assert.equal(directFailure.label, "TPV");
    assert.equal(result, expectedFrame);
});

test("Wix Preview retries direct TPV after Más is missing during late iframe hydration", async () => {
    const calls = [];
    let directAttempts = 0;
    const expectedFrame = {};
    const result = await navigateExternalPreviewToTpv({
        targetPage: {},
        clickPreviewText: async (_page, _pattern, label) => {
            calls.push(label);
            if (label === "TPV") {
                directAttempts += 1;
                if (directAttempts === 1) throw missingItem("TPV");
                return;
            }
            throw missingItem("Más...");
        },
        waitForTpvFrame: async () => expectedFrame,
        onDirectLookupFailure: async () => {},
    });

    assert.deepEqual(calls, ["TPV", "Más...", "TPV"]);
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


test("TPV URL builder preserves the Test Site marker when replacing the path", () => {
    const startUrl = new URL("https://www.marianmadrid.es/?rc=test-site");
    const result = buildTpvPageUrl({ tpvPagePath: "/tpv", startUrl, runtimeTarget: "test-site" });
    assert.equal(result.href, "https://www.marianmadrid.es/tpv?rc=test-site");
    assert.equal(result.searchParams.getAll("rc").length, 1);
});

test("TPV URL builder adds the Test Site marker for non-editor Preview navigation", () => {
    const startUrl = new URL("https://www.marianmadrid.es/?rc=test-site");
    const result = buildTpvPageUrl({ tpvPagePath: "/tpv", startUrl, runtimeTarget: "preview" });
    assert.equal(result.href, "https://www.marianmadrid.es/tpv?rc=test-site");
});

test("TPV URL builder does not add Test Site markers to Published navigation", () => {
    const startUrl = new URL("https://www.marianmadrid.es/");
    const result = buildTpvPageUrl({ tpvPagePath: "/tpv", startUrl, runtimeTarget: "published" });
    assert.equal(result.href, "https://www.marianmadrid.es/tpv");
    assert.equal(result.search, "");
});

test("Editor Preview authentication redirects to Wix sign-in with a specific actionable error", () => {
    assert.throws(
        () => assertPreviewContainerUrl(
            "https://users.wix.com/signin?redirectTo=https%3A%2F%2Fexample.test%2Fpreview&token=secret",
            "https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/id"
        ),
        (error) => {
            assert.equal(error.code, "WIX_PREVIEW_AUTH_REQUIRED");
            assert.match(error.message, /WIX_TPV_STORAGE_STATE_JSON/);
            assert.doesNotMatch(error.message, /secret|redirectTo/);
            return true;
        }
    );
});

test("Editor Preview container URL is preserved when Wix does not redirect", () => {
    const originalUrl = "https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/id?metaSiteId=site";
    assert.equal(assertPreviewContainerUrl(originalUrl, originalUrl), true);
    assert.equal(originalUrl, "https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/id?metaSiteId=site");
});

test("Editor Preview navigation errors remain distinct from authentication redirects", () => {
    assert.throws(
        () => assertPreviewContainerUrl(
            "https://unexpected.example/path?token=secret",
            "https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/id"
        ),
        (error) => {
            assert.equal(error.code, "WIX_PREVIEW_CONTAINER_URL_CHANGED");
            assert.ok(error.message.includes("unexpected.example"));
            assert.doesNotMatch(error.message, /secret/);
            return true;
        }
    );
});



test("Preview candidate diagnostics ignore body text that is not a visible actionable navigation control", async () => {
    const visibleItem = { isVisible: async () => true };
    const actionableFrame = {
        name: () => "editor-navigation",
        url: () => "https://editor.wix.com/preview",
        getByRole: (role, { name }) => ({
            count: async () => role === "menuitem" && name.test("TPV") ? 1 : 0,
            nth: () => visibleItem,
        }),
    };
    const textOnlyFrame = {
        name: () => "editor-document",
        url: () => "https://editor.wix.com/preview/document",
        getByRole: () => ({ count: async () => 0 }),
        getByText: () => ({ count: async () => 1, nth: () => visibleItem }),
    };

    assert.deepEqual(await collectVisiblePreviewCandidateLabels({
        frames: () => [actionableFrame],
    }), ["TPV"]);
    assert.deepEqual(await collectVisiblePreviewCandidateLabels({
        frames: () => [textOnlyFrame],
    }), []);
});

test("Wix Preview locates menuitem controls in addition to links and buttons", async () => {
    const { clickPreviewTextInFrames } = await import("../../scripts/wix-preview-tpv-navigation.mjs");
    const calls = [];
    const item = { isVisible: async () => true, click: async () => calls.push("clicked") };
    const frame = {
        getByRole: (role) => ({ count: async () => role === "menuitem" ? 1 : 0, nth: () => item }),
        getByText: () => ({ count: async () => 0 }),
    };
    await clickPreviewTextInFrames({ targetPage: { frames: () => [frame] }, pattern: /^TPV$/i, label: "TPV", timeoutMs: 20 });
    assert.deepEqual(calls, ["clicked"]);
});

test("Wix Preview preserves click interception as a distinct failure", async () => {
    const { clickPreviewTextInFrames } = await import("../../scripts/wix-preview-tpv-navigation.mjs");
    const frame = {
        getByRole: (role) => ({ count: async () => role === "menuitem" ? 1 : 0, nth: () => ({
            isVisible: async () => true,
            click: async () => { throw new Error("intercepted by overlay"); },
        }) }),
        getByText: () => ({ count: async () => 0 }),
    };
    await assert.rejects(() => clickPreviewTextInFrames({
        targetPage: { frames: () => [frame] }, pattern: /^TPV$/i, label: "TPV", timeoutMs: 20,
    }), { code: "WIX_PREVIEW_MENU_ITEM_CLICK_FAILED" });
});

test("Wix Preview does not fall back to Más when TPV is rendered but not actionable", async () => {
    const calls = [];
    await assert.rejects(() => navigateExternalPreviewToTpv({
        targetPage: {},
        clickPreviewText: async (_page, _pattern, label) => { calls.push(label); throw missingItem("TPV"); },
        isDirectItemVisible: async () => true,
        waitForTpvFrame: async () => ({}),
    }), { code: "WIX_PREVIEW_MENU_ITEM_VISIBLE_NOT_ACTIONABLE" });
    assert.deepEqual(calls, ["TPV", "TPV"]);
});


test("Preview navigation keeps the TPV candidate from the failed lookup snapshot across iframe hydration races", () => {
    const failureSnapshot = {
        frames: [
            { candidateLabels: ["TPV"] },
            { candidateLabels: ["Más..."] },
        ],
    };
    assert.equal(hasPreviewCandidateLabel(failureSnapshot, "TPV"), true);
    assert.equal(hasPreviewCandidateLabel({ frames: [{ candidateLabels: ["Más..."] }] }, "TPV"), false);
    assert.equal(hasPreviewCandidateLabel(failureSnapshot, "Más..."), true);
    assert.equal(hasPreviewCandidateLabel({ frames: [] }, "TPV"), false);
});


test("Wix Preview retries a visible TPV candidate before considering Más", async () => {
    const calls = [];
    const expectedFrame = {};
    let visibleChecks = 0;
    const result = await navigateExternalPreviewToTpv({
        targetPage: {},
        clickPreviewText: async (_page, _pattern, label, timeout) => {
            calls.push({ label, timeout });
            if (calls.length === 1) throw missingItem("TPV");
            assert.equal(label, "TPV");
        },
        isDirectItemVisible: async () => { visibleChecks += 1; return true; },
        waitForTpvFrame: async () => expectedFrame,
    });
    assert.deepEqual(calls, [
        { label: "TPV", timeout: 2500 },
        { label: "TPV", timeout: 10000 },
    ]);
    assert.equal(visibleChecks, 1);
    assert.equal(result, expectedFrame);
});

test("Wix Preview keeps authentication failures strict and never falls back to Más", async () => {
    const authError = Object.assign(new Error("WIX_PREVIEW_AUTH_REQUIRED"), {
        code: "WIX_PREVIEW_AUTH_REQUIRED",
        label: "TPV",
    });
    const calls = [];
    await assert.rejects(() => navigateExternalPreviewToTpv({
        targetPage: {},
        clickPreviewText: async (_page, _pattern, label) => { calls.push(label); throw authError; },
        isDirectItemVisible: async () => true,
        waitForTpvFrame: async () => ({}),
    }), (error) => error === authError);
    assert.deepEqual(calls, ["TPV"]);
});
