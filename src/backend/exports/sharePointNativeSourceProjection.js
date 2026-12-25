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
        "id", "status", "paymentStatus", "selectedPaymentOption",
        "createdDate", "revision", "startDate", "endDate", "updatedDate",
        "doubleBooked", "formSubmissionId", "formId", "appId",
        "createdByAppId", "depositSelected", "bookedForSomeoneElse", "demo",
    ]) || {};
    const bookedEntity = record.bookedEntity;
    if (bookedEntity && typeof bookedEntity === "object") {
        const entity = pick(bookedEntity, ["title", "tags"]) || {};
        const item = bookedEntity.item;
        if (item && typeof item === "object") {
            const itemResult = {};
            const slot = item.slot;
            if (slot && typeof slot === "object") {
                const projectedSlot = pick(slot, [
                    "sessionId", "serviceId", "scheduleId", "eventId",
                    "startDate", "endDate", "timezone", "allDay",
                    "durationUnitType", "durationUnitCount",
                ]) || {};
                const resource = pick(slot.resource, ["type"]);
                if (resource) projectedSlot.resource = resource;
                if (Object.keys(projectedSlot).length) itemResult.slot = projectedSlot;
            }
            const schedule = pick(item.schedule, [
                "scheduleId", "serviceId", "timezone", "firstSessionStart", "lastSessionEnd",
            ]);
            if (schedule) itemResult.schedule = schedule;
            if (Object.keys(itemResult).length) entity.item = itemResult;
        }
        result.bookedEntity = entity;
    }
    const excludedFieldNames = [];
    if (record.contactDetails) excludedFieldNames.push("contactDetails");
    if (record.externalUserId) excludedFieldNames.push("externalUserId");
    if (record.createdBy) excludedFieldNames.push("createdBy");
    if (record.bookedEntity?.item?.slot?.resource?.id) {
        excludedFieldNames.push("bookedEntity.item.slot.resource.id");
    }
    if (record.bookedEntity?.item?.slot?.resource?.name) {
        excludedFieldNames.push("bookedEntity.item.slot.resource.name");
    }
    if (record.bookedEntity?.item?.slot?.resource?.email) {
        excludedFieldNames.push("bookedEntity.item.slot.resource.email");
    }
    return {
        payload: result,
        sourceMetadata: pick(record, ["createdDate", "updatedDate", "revision"]) || {},
        privacyReview: {
            status: excludedFieldNames.length ? "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL" : "MAPPED_NONPERSONAL_FIELDS_ONLY",
            excludedFieldNames,
            policyVersion: "mmlast-data-minimization/1",
        },
    };
}

function projectAddress(value) {
    return pick(value, [
        "country", "subdivision", "city", "postalCode",
        "streetAddress", "addressLine", "addressLine2",
        "countryFullname", "subdivisionFullname",
    ]);
}

function projectBillingInfo(value) {
    if (!value || typeof value !== "object") return undefined;
    const result = {};
    const address = projectAddress(value.address);
    if (address) result.address = address;
    const details = value.contactDetails;
    if (details && typeof details === "object") {
        const contact = pick(details, ["firstName", "lastName", "company"]) || {};
        const vatId = pick(details.vatId, ["id", "type"]);
        if (vatId) contact.vatId = vatId;
        if (Object.keys(contact).length) result.contactDetails = contact;
    }
    return Object.keys(result).length ? result : undefined;
}

function projectLineItem(value) {
    const result = pick(value, [
        "id", "quantity", "refundQuantity", "restockQuantity",
        "paymentOption", "itemType", "priceUndetermined", "fixedQuantity",
    ]) || {};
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
        "id", "number", "createdDate", "updatedDate", "paymentStatus",
        "fulfillmentStatus", "currency", "taxIncludedInPrices", "status",
        "purchasedDate", "imported", "demo", "tags",
    ]) || {};
    const excludedFieldNames = [];
    if (record.buyerInfo?.contactId) excludedFieldNames.push("buyerInfo.contactId");
    if (record.buyerInfo?.email) excludedFieldNames.push("buyerInfo.email");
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
        sourceMetadata: pick(record, ["createdDate", "updatedDate"]) || {},
        privacyReview: {
            status: excludedFieldNames.length ? "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL" : "MAPPED_NONPERSONAL_FIELDS_ONLY",
            excludedFieldNames,
            policyVersion: "mmlast-data-minimization/1",
        },
    };
}

function projectPayment(record) {
    const result = pick(record, [
        "id", "orderId", "createdDate", "updatedDate", "status",
        "refundDisabled", "supportReceiptGeneration",
    ]) || {};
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
        sourceMetadata: pick(record, ["createdDate", "updatedDate"]) || {},
        privacyReview: {
            status: "MAPPED_NONPERSONAL_FIELDS_ONLY",
            excludedFieldNames: [],
            policyVersion: "mmlast-data-minimization/1",
        },
    };
}

function projectRefund(record) {
    const result = pick(record, ["id", "orderId", "createdDate"]) || {};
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
        sourceMetadata: pick(record, ["createdDate"]) || {},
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
        default: {
            const error = new Error("SHAREPOINT_SYNC_NATIVE_SOURCE_PROJECTION_UNAVAILABLE");
            error.code = "SHAREPOINT_SYNC_NATIVE_SOURCE_PROJECTION_UNAVAILABLE";
            throw error;
        }
    }
    return {
        sourceSystem: source,
        sourceRecordId: String(record.id || record._id || ""),
        ...projected,
    };
}

export const WIX_NATIVE_SOURCE = NATIVE_SOURCE;
