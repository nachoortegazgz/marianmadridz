import test from "node:test";
import assert from "node:assert/strict";
import { projectNativeWixSourceRecord } from "../exports/sharePointNativeSourceProjection.js";

test("Bookings V2 projection preserves service, schedule and time facts but excludes visitor PII", () => {
    const source = projectNativeWixSourceRecord("WIX_BOOKINGS_V2", {
        id: "booking-1",
        status: "CONFIRMED",
        paymentStatus: "PAID",
        selectedPaymentOption: "ONLINE",
        createdDate: "2026-12-25T10:00:00.000Z",
        updatedDate: "2026-12-25T10:05:00.000Z",
        revision: "4",
        startDate: "2026-12-26T09:00:00.000Z",
        endDate: "2026-12-26T10:00:00.000Z",
        contactDetails: { firstName: "Private", email: "private@example.invalid", phone: "+34000000000" },
        bookedEntity: {
            title: "Salon service",
            item: { slot: {
                serviceId: "service-1",
                sessionId: "session-1",
                startDate: "2026-12-26T09:00:00.000Z",
                endDate: "2026-12-26T10:00:00.000Z",
                timezone: "Europe/Madrid",
                resource: { id: "staff-resource-1", type: "STAFF", name: "Private Staff", email: "private@example.invalid" },
            } },
        },
    });
    assert.equal(source.sourceSystem, "WIX_BOOKINGS_V2");
    assert.equal(Object.hasOwn(source, "sourceRecordId"), false);
    assert.equal(source.payload.bookedEntity.item.slot.serviceId, "service-1");
    assert.equal(Object.hasOwn(source.payload.bookedEntity.item.slot.resource, "id"), false);
    assert.equal(Object.hasOwn(source.payload, "contactDetails"), false);
    assert.equal(JSON.stringify(source.payload).includes("private@example.invalid"), false);
    assert.equal(source.sourceMetadata.revision, "4");
    assert.equal(source.privacyReview.status, "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL");
    assert.ok(source.privacyReview.excludedFieldNames.includes("contactDetails"));
    assert.ok(source.privacyReview.excludedFieldNames.includes("bookedEntity.item.slot.resource.id"));
});

test("eCommerce order projection preserves invoice-relevant billing, line totals and tax facts", () => {
    const source = projectNativeWixSourceRecord("WIX_ECOM_ORDER", {
        id: "order-1",
        number: 1001,
        createdDate: "2026-12-25T10:00:00.000Z",
        updatedDate: "2026-12-25T10:05:00.000Z",
        purchasedDate: "2026-12-25T10:01:00.000Z",
        status: "APPROVED",
        paymentStatus: "PAID",
        fulfillmentStatus: "FULFILLED",
        currency: "EUR",
        demo: true,
        buyerInfo: { contactId: "contact-1", email: "private@example.invalid" },
        billingInfo: {
            address: { country: "ES", city: "Zaragoza", postalCode: "50001", streetAddress: "Calle Mayor 1" },
            contactDetails: { firstName: "Marian", lastName: "Madrid", company: "Marian Madrid SL", phone: "+34000000000", vatId: { id: "B12345678", type: "VAT" } },
        },
        lineItems: [{
            id: "line-1", quantity: 1, refundQuantity: 0,
            productName: { original: "Service", translated: "Service" },
            catalogReference: { catalogItemId: "service-1", appId: "bookings-app", options: { private: "ignored" } },
            price: { amount: "100.00", formattedAmount: "100,00 €" },
            totalPriceBeforeTax: { amount: "100.00" },
            totalPriceAfterTax: { amount: "121.00" },
            taxInfo: { taxRate: "21%", taxAmount: { amount: "21.00" }, taxableAmount: { amount: "100.00" }, taxIncludedInPrice: false },
            descriptionLines: [{ name: "Private note" }],
        }],
        priceSummary: {
            subtotal: { amount: "100.00" },
            tax: { amount: "21.00" },
            total: { amount: "121.00" },
        },
        balanceSummary: { paid: { amount: "121.00" }, refunded: { amount: "0.00" } },
    });
    assert.equal(source.sourceSystem, "WIX_ECOM_ORDER");
    assert.equal(Object.hasOwn(source, "sourceRecordId"), false);
    assert.equal(Object.hasOwn(source.payload, "billingInfo"), false);
    assert.equal(Object.hasOwn(source.payload, "buyerInfo"), false);
    assert.equal(source.privacyReview.status, "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL");
    assert.ok(source.privacyReview.excludedFieldNames.includes("billingInfo.address"));
    assert.ok(source.privacyReview.excludedFieldNames.includes("billingInfo.contactDetails"));
    assert.equal(source.payload.lineItems[0].totalPriceAfterTax.amount, "121.00");
    assert.equal(source.payload.lineItems[0].taxInfo.taxAmount.amount, "21.00");
    assert.equal(source.payload.priceSummary.total.amount, "121.00");
    assert.equal(source.payload.balanceSummary.paid.amount, "121.00");
    assert.equal(JSON.stringify(source.payload).includes("private@example.invalid"), false);
    assert.equal(JSON.stringify(source.payload).includes("Private note"), false);
});

test("Bookings V2 direct slot shape projects service facts and excludes staff identity", () => {
    const source = projectNativeWixSourceRecord("WIX_BOOKINGS_V2", {
        id: "booking-direct-slot",
        status: "CONFIRMED",
        bookedEntity: {
            title: "Hair service",
            slot: {
                sessionId: "session-01",
                serviceId: "service-01",
                startDate: "2026-12-25T10:00:00.000Z",
                endDate: "2026-12-25T11:00:00.000Z",
                resource: { id: "staff-01", name: "Staff member", email: "staff@example.invalid", type: "STAFF" },
            },
            tags: ["INDIVIDUAL"],
        },
    });
    assert.equal(source.payload.bookedEntity.slot.sessionId, "session-01");
    assert.deepEqual(source.payload.bookedEntity.slot.resource, { type: "STAFF" });
    assert.equal(JSON.stringify(source.payload).includes("staff@example.invalid"), false);
    assert.ok(source.privacyReview.excludedFieldNames.includes("bookedEntity.slot.resource.id"));
    assert.ok(source.privacyReview.excludedFieldNames.includes("bookedEntity.slot.resource.name"));
    assert.ok(source.privacyReview.excludedFieldNames.includes("bookedEntity.slot.resource.email"));
    assert.equal(source.privacyReview.status, "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL");
});

test("Bookings V2 additional fields require privacy approval before export", () => {
    const source = projectNativeWixSourceRecord("WIX_BOOKINGS_V2", {
        id: "booking-with-additional-fields",
        status: "CONFIRMED",
        additionalFields: [{ label: "Customer note", value: "private details" }],
    });
    assert.equal(source.privacyReview.status, "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL");
    assert.ok(source.privacyReview.excludedFieldNames.includes("additionalFields"));
});

test("eCommerce buyer identity of any shape requires privacy approval", () => {
    const source = projectNativeWixSourceRecord("WIX_ECOM_ORDER", {
        id: "order-with-member-id",
        buyerInfo: { memberId: "member-1" },
    });
    assert.equal(source.privacyReview.status, "RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL");
    assert.ok(source.privacyReview.excludedFieldNames.includes("buyerInfo"));
});

test("eCommerce payment and refund projections preserve amounts and item-level refund facts", () => {
    const payment = projectNativeWixSourceRecord("WIX_ECOM_PAYMENT", {
        id: "payment-1", orderId: "order-1",
        createdDate: "2026-12-25T10:00:00.000Z",
        updatedDate: "2026-12-25T10:01:00.000Z",
        status: "APPROVED", amount: { amount: "121.00" },
        chargeCorrelationId: "correlation-1",
    });
    assert.equal(Object.hasOwn(payment, "sourceRecordId"), false);
    assert.equal(Object.hasOwn(payment.payload, "orderId"), false);
    assert.equal(payment.payload.amount.amount, "121.00");
    assert.equal(Object.hasOwn(payment.payload, "chargeCorrelationId"), false);
    assert.equal(Object.hasOwn(payment.payload, "id"), false);

    const refund = projectNativeWixSourceRecord("WIX_ECOM_REFUND", {
        id: "refund-1", orderId: "order-1", createdDate: "2026-12-25T11:00:00.000Z",
        summary: { refunded: { amount: "21.00" }, pending: false },
        details: {
            items: [{ lineItemId: "line-1", quantity: 1 }],
            shippingIncluded: false,
            reason: "free-form customer note",
            transactions: [{ providerRefundId: "private-provider-id" }],
        },
    });
    assert.equal(refund.payload.summary.refunded.amount, "21.00");
    assert.deepEqual(refund.payload.details.items, [{ lineItemId: "line-1", quantity: 1 }]);
    assert.equal(Object.hasOwn(refund.payload.details, "reason"), false);
    assert.equal(Object.hasOwn(refund.payload.details, "transactions"), false);
});

test("native projection fails closed for an unknown source system", () => {
    assert.throws(
        () => projectNativeWixSourceRecord("UNKNOWN_NATIVE_SOURCE", { id: "x" }),
        (error) => error.code === "SHAREPOINT_SYNC_NATIVE_SOURCE_PROJECTION_UNAVAILABLE"
    );
});
