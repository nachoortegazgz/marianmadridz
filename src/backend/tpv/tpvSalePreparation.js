import { auth } from "@wix/essentials";
import { services } from "@wix/bookings";
import { productsV3 } from "@wix/stores";
import { taxCalculation } from "@wix/ecom";
import { getWixTaxConfiguration, assertWixTaxCalculation } from "backend/tpv/wixTaxSettings";
import { SDK_CONFIG, TPV_CATALOG_APP_IDS, TPV_RUNTIME_POLICY } from "backend/internalConfig";
import {
    buildTpvTaxCalculationLines,
    collectTpvServicesPaged,
    mapTpvTaxCalculation,
    normalizeTpvSaleLineRequests,
} from "backend/tpv/tpvSalePreparationCore";

const queryServicesElevated = auth.elevate(services.queryServices);
const getProductElevated = auth.elevate(productsV3.getProduct);
const calculateTaxElevated = auth.elevate(taxCalculation.calculateTax);

function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
}

function getEntityId(value) {
    return String(value?._id || value?.id || "").trim();
}

function resolveProductVariant(product, request) {
    const variants = (product?.variantsInfo?.variants || [])
        .filter((variant) => variant?.visible !== false);
    if (variants.length === 0) fail("TPV_PRODUCT_VARIANTS_UNAVAILABLE");

    let variant = null;
    if (request.varianteId) {
        variant = variants.find((candidate) => getEntityId(candidate) === request.varianteId) || null;
        if (!variant) fail("TPV_PRODUCT_VARIANT_NOT_FOUND");
    } else if (variants.length === 1) {
        variant = variants[0];
    } else {
        fail("TPV_PRODUCT_VARIANT_REQUIRED");
    }

    const price = variant?.price?.actualPrice?.amount;
    if (price === null || price === undefined || price === "") {
        fail("TPV_CATALOG_PRICE_UNAVAILABLE");
    }

    const variantLabel = (variant?.choices || [])
        .map((choice) => choice?.optionChoiceNames)
        .filter(Boolean)
        .map((choice) => [choice.optionName, choice.choiceName].filter(Boolean).join(": "))
        .filter(Boolean)
        .join(" · ");

    return {
        itemId: getEntityId(product),
        tipoLinea: "PRODUCTO",
        ...(getEntityId(variant) ? { varianteId: getEntityId(variant) } : {}),
        concepto: [String(product.name || "").trim(), variantLabel].filter(Boolean).join(" · "),
        cantidad: request.cantidad,
        precioUnitario: String(price),
        currency: String(product.currency || "").toUpperCase(),
        appId: TPV_CATALOG_APP_IDS.WIX_STORES,
        ...(product.taxGroupId ? { taxGroupId: product.taxGroupId } : {}),
        profesionalId: null,
        stockAfectado: request.stockAfectado,
    };
}

async function resolveProducts(requests) {
    const ids = [...new Set(requests.map((line) => line.itemId))];
    const products = await Promise.all(ids.map(async (productId) => {
        const product = await getProductElevated(productId, {
            fields: ["CURRENCY", "VARIANT_OPTION_CHOICE_NAMES"],
        });
        if (!product || getEntityId(product) !== productId ||
            product.visible !== true || product.visibleInPos === false) {
            return { productId, product: null };
        }
        return { productId, product };
    }));
    const invalidProductIds = products.filter((entry) => !entry.product).map((entry) => entry.productId);
    if (invalidProductIds.length) {
        const error = new Error("TPV_CATALOG_PRODUCTS_NOT_FOUND");
        error.code = "TPV_CATALOG_PRODUCTS_NOT_FOUND";
        error.invalidProductIds = invalidProductIds;
        throw error;
    }
    const byId = new Map(products.map((entry) => [entry.productId, entry.product]));
    return requests.map((request) => resolveProductVariant(byId.get(request.itemId), request));
}

async function resolveServices(requests) {
    const servicesList = await collectTpvServicesPaged(queryServicesElevated, {
        filter: { hidden: { $eq: false } },
    });
    const byId = new Map(servicesList.map((service) => [getEntityId(service), service]));
    return requests.map((request) => {
        const service = byId.get(request.itemId);
        if (!service || service.hidden === true) fail("TPV_SERVICE_NOT_AVAILABLE");

        if (String(service.type || "").toUpperCase() !== "APPOINTMENT") {
            fail("TPV_SERVICE_TYPE_NOT_SUPPORTED");
        }
        if (String(service.payment?.rateType || "").toUpperCase() !== "FIXED") {
            fail("TPV_SERVICE_PRICE_NOT_FIXED");
        }

        const price = service.payment?.fixed?.price?.value;
        const currency = String(service.payment?.fixed?.price?.currency || "").toUpperCase();
        if (price === null || price === undefined || price === "") {
            fail("TPV_CATALOG_PRICE_UNAVAILABLE");
        }
        if (currency !== "EUR") fail("TPV_CATALOG_CURRENCY_MISMATCH");

        return {
            itemId: getEntityId(service),
            tipoLinea: "SERVICIO",
            concepto: String(service.name || "").trim(),
            cantidad: request.cantidad,
            precioUnitario: String(price),
            currency,
            appId: TPV_CATALOG_APP_IDS.WIX_BOOKINGS,
            ...(service.taxGroupId ? { taxGroupId: service.taxGroupId } : {}),
            profesionalId: null,
            stockAfectado: false,
        };
    });
}

/**
 * Prepares a read-only TPV sale using Wix-owned catalog prices and Wix tax
 * calculation. It never creates orders, payments, CMS records or ledger events.
 */
export async function prepareTpvSaleCatalog(inputLines) {
    const rawRequests = normalizeTpvSaleLineRequests(inputLines);
    // TPV sale lines are not assigned to a selected Bookings professional.
    // Wix Bookings remains the source of the service catalog; resourceId stays null.
    const requests = rawRequests.map((line) => ({ ...line, profesionalId: null }));

    const productRequests = requests.filter((line) => line.tipoLinea === "PRODUCTO");
    const serviceRequests = requests.filter((line) => line.tipoLinea === "SERVICIO");

    const [products, serviceLines] = await Promise.all([
        productRequests.length > 0 ? resolveProducts(productRequests) : Promise.resolve([]),
        serviceRequests.length > 0 ? resolveServices(serviceRequests) : Promise.resolve([]),
    ]);

    let productIndex = 0;
    let serviceIndex = 0;
    const catalogLines = requests.map((request) => {
        const resolved = request.tipoLinea === "PRODUCTO"
            ? products[productIndex++]
            : serviceLines[serviceIndex++];
        if (!resolved) fail("TPV_CATALOG_ITEM_NOT_FOUND");
        return resolved;
    });

    const taxConfiguration = await getWixTaxConfiguration(
        catalogLines,
        TPV_RUNTIME_POLICY.TAX_COUNTRY,
    );
    const taxIncludedInPrice = taxConfiguration.taxIncludedInPrice;
    const taxLineItems = buildTpvTaxCalculationLines(catalogLines, taxIncludedInPrice);
    let taxResult;
    try {
        taxResult = await calculateTaxElevated({
            currency: SDK_CONFIG.CURRENCY_CODE,
            addresses: [{ country: TPV_RUNTIME_POLICY.TAX_COUNTRY }],
            lineItems: taxLineItems,
        });
    } catch (error) {
        const taxError = new Error("WIX_TAX_CALCULATION_FAILED");
        taxError.code = "WIX_TAX_CALCULATION_FAILED";
        taxError.cause = error;
        throw taxError;
    }
    assertWixTaxCalculation(taxConfiguration, taxResult);

    const prepared = mapTpvTaxCalculation({
        catalogLines,
        taxResult,
        taxIncludedInPrice,
    });
    return Object.freeze({
        ...prepared,
        taxCurrency: String(taxResult.currency || ""),
        taxIncludedInPrice: prepared.taxIncludedInPrice,
        taxIncludedInPriceAmount: prepared.taxIncludedInPriceAmount,
        taxCalculatorIds: prepared.taxCalculatorIds,
        taxSummary: {
            totalTax: String(taxResult.taxSummary?.totalTax || "0"),
            totalTaxableAmount: String(taxResult.taxSummary?.totalTaxableAmount || "0"),
            totalTaxIncludedInPrice: String(taxResult.taxSummary?.totalTaxIncludedInPrice || "0"),
        },
        paymentVerified: false,
        persisted: false,
    });
}
