import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const widget = await readFile(new URL("../../%23htmlTPV.txt", import.meta.url), "utf8");

test("TPV removes the manual catalog refresh control and keeps bootstrap-driven catalog loading", () => {
    assert.doesNotMatch(widget, /id="refreshCatalog"|refreshCatalog/);
    assert.match(widget, /applyCatalogBootstrap\(bootstrap\)/);
    assert.match(widget, /CATALOG_SERVICES/);
    assert.match(widget, /CATALOG_PRODUCTS/);
});

test("TPV refreshes the Wix cashier and catalog bootstrap automatically on return", () => {
    assert.match(widget, /function refreshContextOnReturn\(\)/);
    assert.match(widget, /refresh: true/);
    assert.match(widget, /window\.addEventListener\("focus", refreshContextOnReturn\)/);
    assert.match(widget, /document\.addEventListener\("visibilitychange"/);
});

test("TPV catalog choices are keyboard-operable native buttons", () => {
    assert.match(widget, /const element = document\.createElement\("button"\)/);
    assert.match(widget, /element\.type = "button"/);
    assert.match(widget, /element\.setAttribute\("aria-label"/);
    assert.match(widget, /aria-label="Artículos del catálogo"/);
    assert.match(widget, /setAttribute\("aria-pressed", String\(!isProducts\)\)/);
});

test("TPV presentation uses Avenir Light, uppercase and a 2pt font increase", () => {
    assert.match(widget, /font-family: "Avenir Light", Avenir/);
    assert.match(widget, /text-transform: uppercase/);
    assert.match(widget, /font-size: 16\.667px/);
});

test("TPV connection and cash status are announced to assistive technology", () => {
    assert.match(widget, /aria-label="Conexión con Wix"/);
    assert.match(widget, /aria-label="Estado de caja"/);
    assert.match(widget, /aria-live="polite"/);
    assert.match(widget, /focus-visible/);
});

test("TPV buttons declare non-submit behavior explicitly", () => {
    assert.doesNotMatch(widget, /<button(?![^>]*\btype=)[^>]*>/);
});

test("TPV dynamically rendered modal controls expose programmatic accessible names", () => {
    for (const id of [
        "customerSearch",
        "variantChoice",
        "movementAmount",
        "movementConcept",
        "refundSaleId",
        "refundReason",
    ]) {
        const control = new RegExp(
            `<(?:input|select)\\b(?=[^>]*\\bid="${id}")(?=[^>]*\\baria-label="[^"]+")`,
            "s"
        );
        assert.match(widget, control, `Expected an accessible name for ${id}`);
    }
});

test("TPV modal declares dialog semantics and keeps keyboard focus inside", () => {
    assert.match(widget, /role="dialog" aria-modal="true" aria-labelledby="modalTitle"/);
    assert.match(widget, /function getModalFocusableElements\(\)/);
    assert.match(widget, /function handleModalKeydown\(event\)/);
    assert.match(widget, /event\.key !== "Tab"/);
    assert.match(widget, /modalReturnFocus/);
});

test("TPV Z-count inputs remain associated with their visible payment-method labels", () => {
    assert.match(
        widget,
        /<label class="status">\$\{esc\(method\.label\)\}[\s\S]*?<input id="zCount_\$\{method\.key\}"/
    );
});

test("TPV final visual system CSS uses real rule boundaries, not escaped newline text", () => {
    const start = widget.indexOf('<style id="mm-tpv-final-visual-system">');
    const end = widget.indexOf("</style>", start);
    assert.ok(start >= 0 && end > start, "final visual system style block must exist");
    const css = widget.slice(start, end);
    assert.equal(css.includes("\\n"), false, "CSS must not contain literal backslash-n text between selectors");
    assert.ok(css.includes("#tpvApp{text-transform:uppercase}\n#tpvApp h1"), "the global uppercase rule and heading rule must be separate CSS rules");
    assert.ok(css.includes("#tpvApp .category-filter.active{background:#b08d57;border-color:#967344;color:#fff}\n#tpvApp .category-filter[data-depth=\"1\"]"), "category depth rules must be separate CSS rules");
});
