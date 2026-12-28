/**
 * Field-level projections for Wix-owned native application SSOT records.
 * Shapes follow the official Bookings Reader V2, eCommerce Orders and Order
 * Transactions schemas. Contact/payment credentials and free-form notes are
 * intentionally omitted; invoice-relevant billing identity and tax values
 * remain available to the restricted compliance archive.
 */
const NATIVE_SOURCE = Object.freeze({
    BOOKINGS: "WIX_BOOKINGS_V2",
    ORDER: "WIX_ECOM_ORDER",
    PAYMENT: "WIX_ECOM_PAYMENT",
    REFUND: "WIX_ECOM_REFUND",
});

function pick(source, keys) {
    if (!source || typeof source !== "object" || Array.isArray(source)) return undefined;
    const result = {};
    for (const key of keys) {
        if (Object.prototype.hasOwnProperty.call(source, key) &&
            source[key] !== undefined) result[key] = source[key];
    }
    return Object.keys(result).length ? result : undefined;
}

function price(value) {
    return pick(value, ["amount", "formattedAmount"]);
}

function projectPriceGroup(value, keys) {
    if (!value || typeof value !== "object") return undefined;
    const result = {};
    for (const key of keys) {
        const amount = price(value[key]);
        if (amount) result[key] = amount;
    }
    return Object.keys(result).length ? result : undefined;
}

function projectBooking(record) {
    const result = pick(record, [
        "status", "paymentStatus", "selectedPaymentOption",
        "createdDate", "revision", "startDate", "endDate", "updatedDate",
        "doubleBooked", "formId", "appId",
        "createdByAppId", "depositSelected", "bookedForSomeoneElse", "demo",
    ]) || {};
    const bookedEntity = record.bookedEntity;
    if (bookedEntity && typeof bookedEntity === "object") {
        const entity = pick(bookedEntity, ["title"]) || {};
        const slot = bookedEntity.slot || bookedEntity.item?.slot;
        if (slot && typeof slot === "object") {
            const projectedSlot = pick(slot, [
                "sessionId", "serviceId", "scheduleId", "eventId",
                "startDate", "endDate", "timezone", "allDay",
                "durationUnitType", "durationUnitCount",
            ]) || {};
            const resource = pick(slot.resource, ["type"]);
            if (resource) projectedSlot.resource = resource;
            if (bookedEntity.slot) {
                if (Object.keys(projectedSlot).length) entity.slot = projectedSlot;
            } else {
                entity.item = { ...(entity.item || {}), slot: projectedSlot };
            }
        }
        const schedule = pick(bookedEntity.schedule || bookedEntity.item?.schedule, [
            "scheduleId", "serviceId", "timezone", "firstSessionStart", "lastSessionEnd",
        ]);
        if (schedule) {
            if (bookedEntity.item) entity.item = { ...(entity.item || {}), schedule };
            else entity.schedule = schedule;
        }
        result.bookedEntity = entity;
    }
    const excludedFieldNames = [];
    if (record.contactDetails) excludedFieldNames.push("contactDetails");
    if (record.additionalFields) excludedFieldNames.push("additionalFields");
    if (record.formSubmissions) excludedFieldNames.push("formSubmissions");
    if (record.externalUserId) excludedFieldNames.push("externalUserId");
    if (record.formSubmissionId) excludedFieldNames.push("formSubmissionId");
    if (record.bookedEntity?.tags) excludedFieldNames.push("bookedEntity.tags");
    if (record.createdBy) excludedFieldNames.push("createdBy");
    const directSlot = Boolean(record.bookedEntity?.slot?.resource);
    const resource = record.bookedEntity?.slot?.resource || record.bookedEntity?.item?.slot?.resource;
    const resourcePath = directSlot ? "bookedEntity.slot.resource" : "bookedEntity.item.slot.resource";
    if (resource?.id) excludedFieldNames.push(resourcePath + ".id");
    if (resource?.name) excludedFieldNames.push(resourcePath + ".name");
    if (resource?.email) excludedFieldNames.push(resourcePath + ".email");
    return {
        payload: result,
        sourceMetadata: pick(record, ["createdDate", "updatedDate", "_createdDate", "_updatedDate", "revision", "_revision"]) || {},
        privacyReview: {
            status: excludedFieldNames.length ? "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL" : "MAPPED_NONPERSONAL_FIELDS_ONLY",
            excludedFieldNames,
            policyVersion: "mmlast-data-minimization/1",
        },
    };
}

function projectLineItem(value) {
    const result = pick(value, [
        "id", "quantity", "refundQuantity", "restockQuantity",
        "paymentOption", "priceUndetermined", "fixedQuantity",
    ]) || {};
    const itemType = pick(value.itemType, ["preset"]);
    if (itemType) result.itemType = itemType;
    const name = pick(value.productName, ["original", "translated"]);
    if (name) result.productName = name;
    const catalog = pick(value.catalogReference, ["catalogItemId", "appId"]);
    if (catalog) result.catalogReference = catalog;
    for (const key of ["totalDiscount", "price", "priceBeforeDiscounts", "fullPrice",
        "totalPriceBeforeTax", "totalPriceAfterTax", "depositAmount", "lineItemPrice"]) {
        const amount = price(value[key]);
        if (amount) result[key] = amount;
    }
    const tax = pick(value.taxInfo, [
        "taxRate", "taxGroupId", "taxIncludedInPrice",
    ]) || {};
    const taxAmount = price(value.taxInfo?.taxAmount);
    const taxableAmount = price(value.taxInfo?.taxableAmount);
    const exemptAmount = price(value.taxInfo?.exemptAmount);
    if (taxAmount) tax.taxAmount = taxAmount;
    if (taxableAmount) tax.taxableAmount = taxableAmount;
    if (exemptAmount) tax.exemptAmount = exemptAmount;
    if (Object.keys(tax).length) result.taxInfo = tax;
    return result;
}

function projectOrder(record) {
    const result = pick(record, [
        "number", "paymentStatus",
        "fulfillmentStatus", "currency", "taxIncludedInPrices", "status",
        "purchasedDate", "imported", "demo",
    ]) || {};
    const excludedFieldNames = [];
    if (record.buyerInfo) excludedFieldNames.push("buyerInfo");
    if (record.tags) excludedFieldNames.push("tags");
    if (record.buyerNote) excludedFieldNames.push("buyerNote");
    if (record.customFields) excludedFieldNames.push("customFields");
    if (record.shippingInfo) excludedFieldNames.push("shippingInfo");
    if (record.recipientInfo) excludedFieldNames.push("recipientInfo");
    if (record.activities) excludedFieldNames.push("activities");
    if (record.createdBy) excludedFieldNames.push("createdBy");
    if (record.billingInfo?.contactDetails) excludedFieldNames.push("billingInfo.contactDetails");
    if (record.billingInfo?.address) excludedFieldNames.push("billingInfo.address");
    if (Array.isArray(record.lineItems)) result.lineItems = record.lineItems.map(projectLineItem);
    const summary = projectPriceGroup(record.priceSummary, [
        "subtotal", "shipping", "tax", "discount", "total", "totalAdditionalFees",
    ]);
    if (summary) result.priceSummary = summary;
    const balance = projectPriceGroup(record.balanceSummary, [
        "balance", "paid", "refunded", "authorized", "pendingRefund", "pending",
        "chargeback", "chargebackReversal", "platformFees", "totalMinusPlatformFees",
    ]);
    if (balance) result.balanceSummary = balance;
    const location = pick(record.businessLocation, ["id"]);
    if (location) result.businessLocation = location;
    return {
        payload: result,
        sourceMetadata: pick(record, ["_createdDate", "_updatedDate"]) || {},
        privacyReview: {
            status: excludedFieldNames.length ? "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL" : "MAPPED_NONPERSONAL_FIELDS_ONLY",
            excludedFieldNames,
            policyVersion: "mmlast-data-minimization/1",
        },
    };
}

function projectPayment(record) {
    const result = pick(record, [
        "status", "refundDisabled", "supportReceiptGeneration",
    ]) || {};
    const offlinePayment = record.regularPaymentDetails?.offlinePayment;
    if (typeof offlinePayment === "boolean") result.offlinePayment = offlinePayment;
    const amount = price(record.amount);
    if (amount) result.amount = amount;
    const rounding = record.cashRounding;
    if (rounding && typeof rounding === "object") {
        const projected = {};
        const unrounded = price(rounding.unroundedAmount);
        const adjustment = price(rounding.roundingAdjustment);
        if (unrounded) projected.unroundedAmount = unrounded;
        if (adjustment) projected.roundingAdjustment = adjustment;
        if (Object.keys(projected).length) result.cashRounding = projected;
    }
    return {
        payload: result,
        sourceMetadata: pick(record, ["createdDate", "updatedDate", "_createdDate", "_updatedDate"]) || {},
        privacyReview: {
            status: "MAPPED_NONPERSONAL_FIELDS_ONLY",
            excludedFieldNames: [],
            policyVersion: "mmlast-data-minimization/1",
        },
    };
}

function projectInventoryItem(record) {
    const result = pick(record, [
        "variantId", "productId", "locationId", "quantity", "trackQuantity",
        "inTransitQuantity", "availabilityStatus", "createdDate", "updatedDate", "revision",
    ]) || {};
    const preorderInfo = pick(record.preorderInfo, ["enabled"]);
    if (preorderInfo) result.preorderInfo = preorderInfo;
    const product = record.product;
    if (product && typeof product === "object") {
        const projectedProduct = pick(product, [
            "name", "directCategoryIds", "variantName", "variantSku", "variantVisible",
        ]) || {};
        const brand = pick(product.brand, ["id", "name"]);
        if (brand) projectedProduct.brand = brand;
        if (Object.keys(projectedProduct).length) result.product = projectedProduct;
    }
    return {
        payload: result,
        sourceMetadata: pick(record, ["createdDate", "updatedDate", "_createdDate", "_updatedDate", "revision", "_revision"]) || {},
        privacyReview: {
            status: "MAPPED_NONPERSONAL_FIELDS_ONLY",
            excludedFieldNames: [],
            policyVersion: "mmlast-data-minimization/1",
        },
    };
}

function projectRefund(record) {
    const result = {};
    const summary = projectPriceGroup(record.summary, [
        "requestedRefund", "pendingRefund", "refunded", "failedRefundAmount",
    ]);
    if (summary) {
        summary.pending = record.summary?.pending === true;
        result.summary = summary;
    }
    const details = record.details;
    if (details && typeof details === "object") {
        const projected = {};
        if (Array.isArray(details.items)) {
            projected.items = details.items.map((item) => pick(item, ["lineItemId", "quantity"]) || {});
        }
        if (typeof details.shippingIncluded === "boolean") {
            projected.shippingIncluded = details.shippingIncluded;
        }
        const shippingAmount = price(details.shipping?.amount);
        if (shippingAmount) projected.shipping = { amount: shippingAmount };
        if (Object.keys(projected).length) result.details = projected;
    }
    return {
        payload: result,
        sourceMetadata: pick(record, ["_createdDate"]) || {},
        privacyReview: {
            status: "MAPPED_NONPERSONAL_FIELDS_ONLY",
            excludedFieldNames: [],
            policyVersion: "mmlast-data-minimization/1",
        },
    };
}

export function projectNativeWixSourceRecord(source, record) {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
        const error = new Error("SHAREPOINT_SYNC_NATIVE_SOURCE_SHAPE_INVALID");
        error.code = "SHAREPOINT_SYNC_NATIVE_SOURCE_SHAPE_INVALID";
        throw error;
    }
    let projected;
    switch (source) {
        case NATIVE_SOURCE.BOOKINGS:
            projected = projectBooking(record);
            break;
        case NATIVE_SOURCE.ORDER:
            projected = projectOrder(record);
            break;
        case NATIVE_SOURCE.PAYMENT:
            projected = projectPayment(record);
            break;
        case NATIVE_SOURCE.REFUND:
            projected = projectRefund(record);
            break;
        case "WIX_STORES_INVENTORY_ITEM":
            projected = projectInventoryItem(record);
            break;
        default: {
            const error = new Error("SHAREPOINT_SYNC_NATIVE_SOURCE_PROJECTION_UNAVAILABLE");
            error.code = "SHAREPOINT_SYNC_NATIVE_SOURCE_PROJECTION_UNAVAILABLE";
            throw error;
        }
    }
    return {
        sourceSystem: source,
        ...projected,
    };
}

export const WIX_NATIVE_SOURCE = NATIVE_SOURCE;
