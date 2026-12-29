import test from "node:test";
import assert from "node:assert/strict";
import {
    isWixEditorPreviewUrl,
    validatePublishedSiteUrl,
    validateWixPreviewUrl,
} from "../../scripts/published-site-url-guard.mjs";

test("Preview accepts www.marianmadrid.es routes only with exactly one rc=test-site marker", () => {
    const accepted = validateWixPreviewUrl("https://www.marianmadrid.es/catalogo?rc=test-site");
    assert.equal(accepted.hostname, "www.marianmadrid.es");
    assert.equal(accepted.pathname, "/catalogo");
    assert.equal(accepted.searchParams.get("rc"), "test-site");

    const withRouteParameters = validateWixPreviewUrl(
        "https://www.marianmadrid.es/tpv?serviceId=svc-qa&rc=test-site"
    );
    assert.equal(withRouteParameters.searchParams.get("rc"), "test-site");
});

test("Preview rejects unmarked live URLs and unsafe Test Site URL variants", () => {
    const rejected = [
        "https://www.marianmadrid.es/",
        "https://www.marianmadrid.es/tpv",
        "https://www.marianmadrid.es/?rc=live",
        "https://www.marianmadrid.es/?rc=test-site&rc=live",
        "http://www.marianmadrid.es/?rc=test-site",
        "https://www.marianmadrid.es:8443/?rc=test-site",
        "https://user:pass@www.marianmadrid.es/?rc=test-site",
        "https://evil.example/?rc=test-site",
    ];
    for (const value of rejected) {
        assert.throws(() => validateWixPreviewUrl(value), undefined, "must reject " + value);
    }
});

test("Test Site remains rejected by the published-site validator and cannot be treated as Editor Preview", () => {
    const testSiteUrl = "https://www.marianmadrid.es/?rc=test-site";
    assert.throws(() => validatePublishedSiteUrl(testSiteUrl));
    assert.equal(isWixEditorPreviewUrl(testSiteUrl), false);
    assert.equal(isWixEditorPreviewUrl(
        "https://editor.wix.com/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e"
    ), true);
    const redirectedPreview = "https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e";
    assert.equal(isWixEditorPreviewUrl(redirectedPreview), true);
    assert.equal(validateWixPreviewUrl(redirectedPreview).hostname, "nachoortegazgz-marianmadrid.editor.wix.com");
});
