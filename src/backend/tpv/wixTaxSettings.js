import { auth } from "@wix/essentials";
import { manualTaxMappings, taxCalculation, taxGroups, taxRegions } from "@wix/ecom";
import { buildWixTaxConfiguration, assertWixTaxCalculationMatchesConfiguration } from "backend/wixTaxSettingsCore";

const CACHE_TTL_MS = 30_000;
const configurationCache = new Map();

const queryTaxRegionsElevated = auth.elevate(taxRegions.queryTaxRegions);
const listTaxCalculatorsElevated = auth.elevate(taxCalculation.listTaxCalculators);
const listDefaultTaxGroupsElevated = auth.elevate(taxGroups.listDefaultTaxGroupsByAppIds);
const listManualTaxMappingsElevated = auth.elevate(manualTaxMappings.listManualTaxMappings);

function fail(code, cause) {
    const error = new Error(code);
    error.code = code;
    if (cause) error.cause = cause;
    throw error;
}

export async function getWixTaxConfiguration(catalogLines, country = "ES") {
    if (!Array.isArray(catalogLines) || catalogLines.length === 0) {
        fail("WIX_TAX_CONFIG_MISSING");
    }

    const appIds = [...new Set(catalogLines.map((line) => String(line?.appId || "").trim()))]
        .filter(Boolean)
        .sort();
    if (appIds.length === 0) fail("WIX_TAX_CONFIG_MISSING");

    const normalizedCountry = String(country || "").trim().toUpperCase();
    const cacheKey = normalizedCountry + ":" + appIds.join(",");
    let source = configurationCache.get(cacheKey)?.source;
    const cached = configurationCache.get(cacheKey);
    if (!cached || cached.expiresAt <= Date.now()) {
        try {
            const [regionResult, calculatorResult, groupResult, mappingResult] = await Promise.all([
                queryTaxRegionsElevated({
                    filter: { country: normalizedCountry },
                    cursorPaging: { limit: 100 },
                }),
                listTaxCalculatorsElevated(),
                listDefaultTaxGroupsElevated(appIds),
                listManualTaxMappingsElevated(),
            ]);
            source = {
                regions: regionResult?.taxRegions || [],
                calculators: calculatorResult?.taxCalculatorDetails || [],
                defaultTaxGroups: groupResult?.results || [],
                manualTaxMappings: mappingResult?.manualTaxMappings || [],
            };
            configurationCache.set(cacheKey, {
                source,
                expiresAt: Date.now() + CACHE_TTL_MS,
            });
        } catch (error) {
            if (error?.code === "WIX_TAX_CONFIG_MISSING") throw error;
            fail("WIX_TAX_CONFIG_MISSING", error);
        }
    }

    try {
        return buildWixTaxConfiguration({
            country: normalizedCountry,
            appIds,
            catalogLines,
            ...source,
        });
    } catch (error) {
        if (error?.code === "WIX_TAX_CONFIG_MISSING") throw error;
        fail("WIX_TAX_CONFIG_MISSING", error);
    }
}

export function assertWixTaxCalculation(configuration, taxResult) {
    try {
        return assertWixTaxCalculationMatchesConfiguration(configuration, taxResult);
    } catch (error) {
        if (error?.code === "WIX_TAX_CALCULATION_FAILED") throw error;
        fail("WIX_TAX_CALCULATION_FAILED", error);
    }
}
