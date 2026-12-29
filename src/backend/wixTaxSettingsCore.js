const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
}

function entityId(value) {
    return String(value?._id || value?.id || "").trim();
}

function taxRate(value) {
    if (value === undefined || value === null || String(value).trim() === "") {
        fail("WIX_TAX_CONFIG_MISSING");
    }
    const rate = Number(value);
    if (!Number.isFinite(rate) || rate <= 0 || rate > 1) {
        fail("WIX_TAX_CONFIG_MISSING");
    }
    return rate;
}

export function buildWixTaxConfiguration({
    country,
    appIds,
    catalogLines,
    regions,
    calculators,
    defaultTaxGroups,
    manualTaxMappings,
}) {
    const normalizedCountry = String(country || "").trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(normalizedCountry) ||
        !Array.isArray(appIds) || appIds.length === 0 ||
        !Array.isArray(catalogLines) || catalogLines.length === 0 ||
        !Array.isArray(regions) || !Array.isArray(calculators) ||
        !Array.isArray(defaultTaxGroups) || !Array.isArray(manualTaxMappings)) {
        fail("WIX_TAX_CONFIG_MISSING");
    }

    const matchingRegions = regions.filter((region) =>
        String(region?.country || "").toUpperCase() === normalizedCountry
    );
    const countryRegions = matchingRegions.filter((region) =>
        !String(region?.subdivision || "").trim() ||
        String(region.subdivision).trim() === "*"
    );
    if (countryRegions.length !== 1) fail("WIX_TAX_CONFIG_MISSING");

    const region = countryRegions[0];
    const regionId = entityId(region);
    const calculatorAppId = String(region?.appId || "").trim();
    if (!GUID_RE.test(regionId) || !GUID_RE.test(calculatorAppId) ||
        typeof region.taxIncludedInPrice !== "boolean") {
        fail("WIX_TAX_CONFIG_MISSING");
    }

    const calculator = calculators.find((entry) =>
        String(entry?.appId || "").trim() === calculatorAppId
    );
    if (!calculator) fail("WIX_TAX_CONFIG_MISSING");

    const normalizedAppIds = [...new Set(appIds.map((value) => String(value || "").trim()))];
    if (normalizedAppIds.some((id) => !GUID_RE.test(id))) fail("WIX_TAX_CONFIG_MISSING");

    const defaultTaxGroupIds = Object.create(null);
    for (const result of defaultTaxGroups) {
        const metadata = result?.taxGroupMetadata || {};
        if (metadata.success === false) continue;
        const index = Number(metadata.originalIndex);
        const appId = Number.isSafeInteger(index) && index >= 0
            ? normalizedAppIds[index]
            : String(metadata.id || metadata._id || "").trim();
        const groupId = entityId(result?.taxGroup);
        if (appId && normalizedAppIds.includes(appId) && GUID_RE.test(groupId)) {
            defaultTaxGroupIds[appId] = groupId;
        }
    }

    const mappings = manualTaxMappings.filter((mapping) =>
        String(mapping?.taxRegionId || "").trim() === regionId
    );
    const lines = catalogLines.map((line) => {
        const appId = String(line?.appId || "").trim();
        if (!normalizedAppIds.includes(appId)) fail("WIX_TAX_CONFIG_MISSING");

        const requestedGroupId = String(line?.taxGroupId || "").trim();
        const groupId = requestedGroupId || defaultTaxGroupIds[appId];
        if (!GUID_RE.test(String(groupId || ""))) fail("WIX_TAX_CONFIG_MISSING");

        const mapping = mappings.find((entry) =>
            String(entry?.taxGroupId || "").trim() === groupId
        );
        if (!mapping) fail("WIX_TAX_CONFIG_MISSING");

        return Object.freeze({
            appId,
            taxGroupId: groupId,
            taxRate: taxRate(mapping.taxRate),
        });
    });

    return Object.freeze({
        country: normalizedCountry,
        regionId,
        calculatorAppId,
        taxIncludedInPrice: region.taxIncludedInPrice,
        defaultTaxGroupIds: Object.freeze({ ...defaultTaxGroupIds }),
        lines: Object.freeze(lines),
    });
}

export function assertWixTaxCalculationMatchesConfiguration(configuration, taxResult) {
    if (!configuration || !Array.isArray(configuration.lines) ||
        !taxResult || typeof taxResult !== "object" ||
        String(taxResult.currency || "").toUpperCase() !== "EUR" ||
        !taxResult.taxSummary ||
        !Array.isArray(taxResult.lineItemTaxDetails) ||
        taxResult.lineItemTaxDetails.length !== configuration.lines.length ||
        (Array.isArray(taxResult.errors) && taxResult.errors.length > 0)) {
        fail("WIX_TAX_CALCULATION_FAILED");
    }

    const details = new Map();
    for (const detail of taxResult.lineItemTaxDetails) {
        const id = String(detail?._id || detail?.id || "").trim();
        if (!id || details.has(id)) fail("WIX_TAX_CALCULATION_FAILED");
        details.set(id, detail);
    }

    configuration.lines.forEach((expected, index) => {
        const detail = details.get("TPV_LINE_" + String(index + 1));
        const breakdown = Array.isArray(detail?.taxBreakdown) ? detail.taxBreakdown : [];
        if (!detail ||
            String(detail.taxGroupId || "").trim() !== expected.taxGroupId ||
            detail.taxIncludedInPrice !== configuration.taxIncludedInPrice ||
            breakdown.length === 0) {
            fail("WIX_TAX_CALCULATION_FAILED");
        }

        const calculatedRate = breakdown.reduce((total, item) => {
            const rate = Number(item?.rate);
            if (!Number.isFinite(rate) || rate < 0 || rate > 1) {
                fail("WIX_TAX_CALCULATION_FAILED");
            }
            return total + rate;
        }, 0);
        if (Math.abs(calculatedRate - expected.taxRate) > 0.000001) {
            fail("WIX_TAX_CALCULATION_FAILED");
        }
    });

    return true;
}
