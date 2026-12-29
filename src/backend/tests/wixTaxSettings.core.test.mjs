import test from "node:test";
import assert from "node:assert/strict";
import {
    buildWixTaxConfiguration,
    assertWixTaxCalculationMatchesConfiguration,
} from "backend/wixTaxSettingsCore";

const REGION_ID = "d716ae9e-e01b-4fca-959e-19e45d3d1e08";
const CALCULATOR_ID = "57d13128-4a4c-494b-80b3-a6fb2e28018d";
const STORES_APP_ID = "215238eb-22a5-4c36-9e7b-e7c08025e04e";
const BOOKINGS_APP_ID = "13d21c63-b5ec-5912-8397-c3a5ddb27a97";
const PRODUCTS_GROUP_ID = "215238eb-22a5-4c36-9e7b-e7c08025e04e";
const SERVICES_GROUP_ID = "13d21c63-b5ec-5912-8397-c3a5ddb27a97";
const ZERO_RATE_GROUP_ID = "2cd4485f-bd99-4f52-bb88-0a0449e78820";

const catalogLines = [
    { itemId: "a0a75e2a-e194-437b-b8b3-64225a29b6c3", appId: STORES_APP_ID },
    { itemId: "b0a75e2a-e194-437b-b8b3-64225a29b6c3", appId: BOOKINGS_APP_ID },
];

function source(overrides = {}) {
    return {
        country: "ES",
        appIds: [STORES_APP_ID, BOOKINGS_APP_ID],
        catalogLines,
        regions: [{
            id: REGION_ID,
            country: "ES",
            subdivision: "*",
            appId: CALCULATOR_ID,
            taxIncludedInPrice: true,
        }],
        calculators: [{ appId: CALCULATOR_ID, displayName: "Wix Manual Tax Calculator" }],
        defaultTaxGroups: [
            {
                taxGroupMetadata: { id: STORES_APP_ID, originalIndex: 0, success: true },
                taxGroup: { id: PRODUCTS_GROUP_ID, name: "Productos" },
            },
            {
                taxGroupMetadata: { id: BOOKINGS_APP_ID, originalIndex: 1, success: true },
                taxGroup: { id: SERVICES_GROUP_ID, name: "Servicios" },
            },
        ],
        manualTaxMappings: [
            { taxRegionId: REGION_ID, taxGroupId: PRODUCTS_GROUP_ID, taxRate: "0.21" },
            { taxRegionId: REGION_ID, taxGroupId: SERVICES_GROUP_ID, taxRate: "0.210000" },
            { taxRegionId: REGION_ID, taxGroupId: ZERO_RATE_GROUP_ID, taxRate: "0" },
        ],
        ...overrides,
    };
}

function validTaxResult(overrides = {}) {
    return {
        currency: "EUR",
        taxSummary: {
            totalTax: "25.81",
            totalTaxableAmount: "122.90",
            totalTaxIncludedInPrice: "25.81",
        },
        lineItemTaxDetails: [
            {
                id: "TPV_LINE_1",
                taxGroupId: PRODUCTS_GROUP_ID,
                taxIncludedInPrice: true,
                taxBreakdown: [{ rate: "0.210000", taxAmount: "4.81" }],
            },
            {
                id: "TPV_LINE_2",
                taxGroupId: SERVICES_GROUP_ID,
                taxIncludedInPrice: true,
                taxBreakdown: [{ rate: "0.210000", taxAmount: "21.00" }],
            },
        ],
        ...overrides,
    };
}

test("resolves Spain region, Wix calculator, default groups and live manual mappings", () => {
    const result = buildWixTaxConfiguration(source());
    assert.equal(result.regionId, REGION_ID);
    assert.equal(result.calculatorAppId, CALCULATOR_ID);
    assert.equal(result.taxIncludedInPrice, true);
    assert.deepEqual(result.lines, [
        { appId: STORES_APP_ID, taxGroupId: PRODUCTS_GROUP_ID, taxRate: 0.21 },
        { appId: BOOKINGS_APP_ID, taxGroupId: SERVICES_GROUP_ID, taxRate: 0.21 },
    ]);
});

test("uses a product's explicit Wix taxGroupId before its app default", () => {
    const customGroup = "225dd912-7dea-4738-8688-4b8c6955ffc2";
    const result = buildWixTaxConfiguration(source({
        catalogLines: [{ ...catalogLines[0], taxGroupId: customGroup }],
        manualTaxMappings: [
            { taxRegionId: REGION_ID, taxGroupId: customGroup, taxRate: "0.10" },
        ],
    }));
    assert.equal(result.lines[0].taxGroupId, customGroup);
    assert.equal(result.lines[0].taxRate, 0.1);
});

test("fails closed when Spain has no country-level tax region or has ambiguous regions", () => {
    assert.throws(
        () => buildWixTaxConfiguration(source({ regions: [] })),
        { code: "WIX_TAX_CONFIG_MISSING" },
    );
    assert.throws(
        () => buildWixTaxConfiguration(source({
            regions: [
                ...source().regions,
                { ...source().regions[0], id: "d716ae9e-e01b-4fca-959e-19e45d3d1e09" },
            ],
        })),
        { code: "WIX_TAX_CONFIG_MISSING" },
    );
});

test("fails closed when the region calculator or included-price flag is missing", () => {
    assert.throws(
        () => buildWixTaxConfiguration(source({ calculators: [] })),
        { code: "WIX_TAX_CONFIG_MISSING" },
    );
    assert.throws(
        () => buildWixTaxConfiguration(source({
            regions: [{ ...source().regions[0], taxIncludedInPrice: null }],
        })),
        { code: "WIX_TAX_CONFIG_MISSING" },
    );
});

test("fails closed for missing, zero, invalid or unmapped group rates", () => {
    assert.throws(
        () => buildWixTaxConfiguration(source({
            manualTaxMappings: source().manualTaxMappings.filter((mapping) =>
                mapping.taxGroupId !== PRODUCTS_GROUP_ID
            ),
        })),
        { code: "WIX_TAX_CONFIG_MISSING" },
    );
    assert.throws(
        () => buildWixTaxConfiguration(source({
            catalogLines: [{ ...catalogLines[0], taxGroupId: ZERO_RATE_GROUP_ID }],
        })),
        { code: "WIX_TAX_CONFIG_MISSING" },
    );
    assert.throws(
        () => buildWixTaxConfiguration(source({
            manualTaxMappings: [{ taxRegionId: REGION_ID, taxGroupId: PRODUCTS_GROUP_ID, taxRate: "not-a-rate" }],
        })),
        { code: "WIX_TAX_CONFIG_MISSING" },
    );
});

test("requires Wix calculation details to match the configured tax group, rate and price mode", () => {
    const configuration = buildWixTaxConfiguration(source());
    assert.equal(assertWixTaxCalculationMatchesConfiguration(configuration, validTaxResult()), true);

    assert.throws(
        () => assertWixTaxCalculationMatchesConfiguration(configuration, validTaxResult({
            errors: [{ code: "CALCULATION_ERROR" }],
        })),
        { code: "WIX_TAX_CALCULATION_FAILED" },
    );
    assert.throws(
        () => assertWixTaxCalculationMatchesConfiguration(configuration, validTaxResult({
            lineItemTaxDetails: [
                { ...validTaxResult().lineItemTaxDetails[0], taxGroupId: ZERO_RATE_GROUP_ID },
                validTaxResult().lineItemTaxDetails[1],
            ],
        })),
        { code: "WIX_TAX_CALCULATION_FAILED" },
    );
    assert.throws(
        () => assertWixTaxCalculationMatchesConfiguration(configuration, validTaxResult({
            lineItemTaxDetails: [
                { ...validTaxResult().lineItemTaxDetails[0], taxIncludedInPrice: false },
                validTaxResult().lineItemTaxDetails[1],
            ],
        })),
        { code: "WIX_TAX_CALCULATION_FAILED" },
    );
    assert.throws(
        () => assertWixTaxCalculationMatchesConfiguration(configuration, validTaxResult({
            lineItemTaxDetails: [
                { ...validTaxResult().lineItemTaxDetails[0], taxBreakdown: [{ rate: "0.10" }] },
                validTaxResult().lineItemTaxDetails[1],
            ],
        })),
        { code: "WIX_TAX_CALCULATION_FAILED" },
    );
});
