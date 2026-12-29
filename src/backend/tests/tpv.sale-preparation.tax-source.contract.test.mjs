import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

async function source(path) {
    return readFile(resolve(here, path), "utf8");
}

test("TPV preparation reads the native ES tax region and validates native mappings before calculation", async () => {
    const [preparation, adapter] = await Promise.all([
        source("../tpv/tpvSalePreparation.js"),
        source("../tpv/wixTaxSettings.js"),
    ]);

    assert.match(preparation, /getWixTaxConfiguration/);
    assert.match(preparation, /assertWixTaxCalculation/);
    assert.doesNotMatch(preparation, /\btaxSettings\b|getTaxSettingsElevated|getTaxSettings/);

    assert.match(adapter, /taxRegions\.queryTaxRegions/);
    assert.match(adapter, /taxCalculation\.listTaxCalculators/);
    assert.match(adapter, /taxGroups\.listDefaultTaxGroupsByAppIds/);
    assert.match(adapter, /manualTaxMappings\.listManualTaxMappings/);
    assert.match(adapter, /CACHE_TTL_MS\s*=\s*30_000/);
});

test("Wix Orders remains the source of truth for persisted fiscal amounts and rates", async () => {
    const resolver = await source("../fiscalOrderData.js");
    assert.match(resolver, /order\?\.taxInfo/);
    assert.match(resolver, /item\?\.taxInfo/);
    assert.match(resolver, /order\?\.priceSummary\?\.tax/);
    assert.match(resolver, /taxInfo\.taxRate\s*\?\?/);
});

test("audited production tax modules contain no hardcoded VAT rate table or fixed Spanish rates", async () => {
    const paths = [
        "../internalConfig.js",
        "../tpv/tpvSalePreparation.js",
        "../tpv/tpvNativeCommerce.js",
        "../tpv/tpvNativeOrderPayload.js",
        "../fiscalOrderData.js",
        "../eventLog.js",
        "../fiscalAggregator.web.js",
        "../cajas.web.js",
        "../../public/mmUtils.js",
    ];
    const entries = await Promise.all(paths.map(async (path) => ({
        path,
        content: await source(path),
    })));

    for (const entry of entries) {
        assert.doesNotMatch(entry.content, /\bIVA_RATES\b/, entry.path);
        assert.doesNotMatch(
            entry.content,
            /\b(?:0\.21|0\.10|0\.04)\b/,
            entry.path + " must not define fixed Spanish VAT rates",
        );
    }
});
