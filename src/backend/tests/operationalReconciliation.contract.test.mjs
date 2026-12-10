import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
    buildOperationalReconciliationReport,
} from "../operationalReconciliationCore.js";

const approvedFiscalConfig = [{
    _id: "CONFIG_SISTEMA_FISCAL",
    recordType: "CONFIG_SISTEMA",
    taxId: "TEST-NIF",
    legalName: "EMISOR SINTETICO",
    sistemaInformaticoNombre: "SIF TEST",
    idSistemaInformatico: "SIF-TEST",
    numeroInstalacion: "1",
    tipoUsoPosibleSoloVerifactu: true,
    tipoUsoPosibleMultiOT: false,
    indicadorMultiplesOT: false,
}];

test("OPS-REC-01 matches custom booking mirrors by native Wix booking ID", () => {
    const report = buildOperationalReconciliationReport({
        bookings: [
            { id: "booking-1", status: "CONFIRMED", paymentStatus: "NOT_PAID" },
            { id: "booking-app-only", status: "CANCELED", paymentStatus: "NOT_PAID" },
        ],
        bookingMirrors: [
            { _id: "cita-1", bookingId: "booking-1", bookingStatus: "CONFIRMED", paymentStatus: "NOT_PAID" },
        ],
        fiscalConfig: approvedFiscalConfig,
    });
    assert.equal(report.counts.bookingMirrorMatches, 1);
    assert.equal(report.counts.bookingsNotMirrored, 1);
    assert.equal(report.issues.some((issue) => issue.code === "CITAS_F2_BOOKING_NOT_FOUND_IN_WIX_BOOKINGS"), false);
    assert.equal(report.operationalStatus, "CONSISTENT");
});

test("OPS-REC-02 flags a broken CitasF2 to Bookings reference without copying PII", () => {
    const report = buildOperationalReconciliationReport({
        bookings: [],
        bookingMirrors: [
            { _id: "cita-2", bookingId: "missing-booking", customerName: "PRIVATE CUSTOMER" },
        ],
    });
    assert.ok(report.issues.some((issue) => issue.code === "CITAS_F2_BOOKING_NOT_FOUND_IN_WIX_BOOKINGS"));
    assert.equal(JSON.stringify(report).includes("PRIVATE CUSTOMER"), false);
});

test("OPS-REC-03 validates eCommerce order references and TPV amounts in minor units", () => {
    const report = buildOperationalReconciliationReport({
        orders: [{ id: "order-1", totalAmount: "121.00" }],
        tpvTransactions: [
            { _id: "tpv-1", orderId: "order-1", totalVenta: 120.98 },
            { _id: "tpv-2", orderId: "missing-order", totalVenta: 10, sourceType: "LIVE" },
            { _id: "tpv-qa", orderId: "SIMULACRO-SIN-DRAFT-ORDER", totalVenta: 10, sourceType: "SANDBOX", recordNature: "PRUEBA" },
        ],
    });
    assert.ok(report.issues.some((issue) => issue.code === "TPV_ECOM_ORDER_AMOUNT_MISMATCH"));
    assert.ok(report.issues.some((issue) => issue.code === "TPV_ORDER_NOT_FOUND_IN_ECOMMERCE" && issue.severity === "WARNING"));
    assert.ok(report.issues.some((issue) => issue.code === "TPV_ORDER_NOT_FOUND_IN_ECOMMERCE" && issue.severity === "INFO"));
});

test("OPS-REC-04 keeps accounting and fiscal snapshot gaps visible without auto-posting", () => {
    const report = buildOperationalReconciliationReport({
        movements: [{ _id: "move-1", transactionId: "tx-missing", amount: 25, recordNature: "LIVE" }],
        accountingEntries: [{ _id: "entry-1", amount: 25 }],
        fiscalConfig: [],
    });
    assert.ok(report.issues.some((issue) => issue.code === "CASH_MOVEMENT_TPV_TRANSACTION_NOT_FOUND"));
    assert.ok(report.issues.some((issue) => issue.code === "FISCAL_SNAPSHOT_MISSING" && issue.severity === "BLOCKING"));
    assert.ok(report.issues.some((issue) => issue.code === "ACCOUNTING_SOURCE_LINK_MISSING"));
    assert.ok(report.issues.some((issue) => issue.code === "FISCAL_CONFIG_MISSING"));
    assert.equal(report.fiscalStatus, "BLOCKED");
    assert.equal(report.productionEligible, false);
});

test("OPS-REC-05 detects conflicting Outbox idempotency keys and source orphans", () => {
    const report = buildOperationalReconciliationReport({
        movements: [{ _id: "move-1" }],
        integrationEvents: [
            { _id: "event-1", eventType: "X", sourceCollection: "MovimientosCaja", sourceItemId: "missing", idempotencyKey: "same", payloadHash: "a" },
            { _id: "event-2", eventType: "X", sourceCollection: "MovimientosCaja", sourceItemId: "move-1", idempotencyKey: "same", payloadHash: "b" },
        ],
    });
    assert.ok(report.issues.some((issue) => issue.code === "OUTBOX_IDEMPOTENCY_CONFLICT" && issue.severity === "BLOCKING"));
    assert.ok(report.issues.some((issue) => issue.code === "OUTBOX_SOURCE_ITEM_NOT_FOUND"));
});

test("OPS-REC-06 classifies explicit synthetic records as QA and never as production", () => {
    const report = buildOperationalReconciliationReport({
        tpvTransactions: [{ _id: "tpv-qa", orderId: "SIMULACRO-1", sourceType: "SANDBOX", recordNature: "PRUEBA" }],
        movements: [{ _id: "move-qa", transactionId: "SIM-transaction", hash: "SIM-hash", movementType: "ENTRADA_SIMULADA" }],
        accountingEntries: [{ _id: "entry-qa", projectionStatus: "SIMULATED_ONLY" }],
        cashRegisters: [{ _id: "cash-qa", recordNature: "PRUEBA" }],
        closures: [{ _id: "close-qa", recordDomain: "TPV_CUSTOM_QA" }],
    });
    assert.equal(report.qa.tpvTransactions, 1);
    assert.equal(report.qa.cashMovements, 1);
    assert.equal(report.qa.cashRegisters, 1);
    assert.equal(report.qa.closures, 1);
    assert.equal(report.fiscalStatus, "BLOCKED");
    assert.equal(report.productionEligible, false);
});

test("OPS-REC-07 does not treat unmirrored Wix app bookings as failures", () => {
    const report = buildOperationalReconciliationReport({
        bookings: [{ id: "app-booking-1" }, { id: "app-booking-2" }],
        bookingMirrors: [],
        fiscalConfig: approvedFiscalConfig,
    });
    assert.equal(report.counts.bookingsNotMirrored, 2);
    assert.equal(report.issues.length, 0);
});

test("OPS-REC-08 rejects duplicate native booking mirror IDs and duplicate order IDs", () => {
    const report = buildOperationalReconciliationReport({
        bookings: [{ id: "booking-1" }],
        bookingMirrors: [
            { _id: "cita-1", bookingId: "booking-1" },
            { _id: "cita-2", bookingId: "booking-1" },
        ],
        orders: [{ id: "order-1" }, { id: "order-1" }],
    });
    assert.ok(report.issues.some((issue) => issue.code === "CITAS_F2_DUPLICATE_BOOKING_LINK"));
    assert.ok(report.issues.some((issue) => issue.code === "WIX_ECOM_DUPLICATE_ORDER_ID"));
});

test("OPS-REC-09 exposes an administrator-only read-only Wix endpoint", () => {
    const endpoint = readFileSync(
        fileURLToPath(new URL("../operationalReconciliation.web.js", import.meta.url)),
        "utf8",
    );
    assert.match(endpoint, /webMethod\(\s*Permissions\.SiteMember/);
    assert.match(endpoint, /requireMarianManager\(traceId\)/);
    assert.match(endpoint, /rateLimiter\(/);
    assert.match(endpoint, /queryItems\(/);
    assert.match(endpoint, /queryBookingsElevated\(/);
    assert.match(endpoint, /searchOrdersElevated\(/);
    assert.doesNotMatch(endpoint, /\b(insertItem|updateItem|saveItem|removeById|bulkPatchItems|deliverExternalRegistryPackageInternal)\b/);
});

test("OPS-REC-10 reports invoice associations without assuming every order must be invoiced", () => {
    const report = buildOperationalReconciliationReport({
        orders: [{ id: "order-1" }, { id: "order-2" }],
        orderInvoices: [
            { orderId: "order-1", invoiceCount: 1 },
            { orderId: "order-2", invoiceCount: 0 },
        ],
        fiscalConfig: approvedFiscalConfig,
        orderInvoiceSourceStatus: "AVAILABLE",
    });
    assert.equal(report.counts.orderInvoiceRecords, 2);
    assert.equal(report.counts.orderInvoiceAssociations, 1);
    assert.equal(report.counts.ordersWithInvoices, 1);
    assert.equal(report.issues.length, 0);
});

// OPS-REC-2026-12-10: final branch-head CI coverage marker.

test("OPS-REC-11 keeps the reconciliation CMS reads on an explicit field projection", () => {
    const dataAccess = readFileSync(
        fileURLToPath(new URL("../dataAccess.js", import.meta.url)),
        "utf8",
    );
    const endpoint = readFileSync(
        fileURLToPath(new URL("../operationalReconciliation.web.js", import.meta.url)),
        "utf8",
    );
    assert.match(dataAccess, /queryRequest\.fields = \[\.\.\.new Set\(fields\.map/);
    assert.match(dataAccess, /fields,\s*\}\)/);
    assert.match(endpoint, /NATIVE_FIELDS = Object\.freeze/);
    assert.match(endpoint, /fields: NATIVE_FIELDS\[collection\]/);
});

test("OPS-REC-12 reconciles accounting entries through the actual transactionId field", () => {
    const report = buildOperationalReconciliationReport({
        movements: [{ _id: "move-1", transactionId: "native-tx-1", amount: 20 }],
        accountingEntries: [{ _id: "entry-1", transactionId: "native-tx-1", amount: 20 }],
        fiscalConfig: approvedFiscalConfig,
    });
    assert.equal(report.counts.accountingSourceMatches, 1);
    assert.equal(report.issues.some((issue) => issue.code === "ACCOUNTING_TRANSACTION_SOURCE_NOT_FOUND"), false);
});

test("OPS-REC-13 reconciles movement links to native Bookings and eCommerce IDs", () => {
    const report = buildOperationalReconciliationReport({
        bookings: [{ id: "booking-1" }],
        orders: [{ id: "order-1" }],
        movements: [
            { _id: "move-1", bookingId: "booking-1", orderId: "order-1", payloadFiscalPresent: true },
            { _id: "move-2", bookingId: "missing-booking", orderId: "missing-order", recordNature: "LIVE" },
        ],
        fiscalConfig: approvedFiscalConfig,
    });
    assert.equal(report.counts.movementBookingLinks, 2);
    assert.equal(report.counts.movementBookingMatches, 1);
    assert.equal(report.counts.movementOrderLinks, 2);
    assert.equal(report.counts.movementOrderMatches, 1);
    assert.ok(report.issues.some((issue) => issue.code === "CASH_MOVEMENT_BOOKING_NOT_FOUND"));
    assert.ok(report.issues.some((issue) => issue.code === "CASH_MOVEMENT_ORDER_NOT_FOUND"));
});

test("OPS-REC-14 checks production POS and Z-close integrity but exempts explicit QA records", () => {
    const report = buildOperationalReconciliationReport({
        cashRegisters: [
            { _id: "cash-live", recordNature: "LIVE", posIntegrationStatus: "NOT_CONFIGURED" },
            { _id: "cash-qa", recordNature: "PRUEBA", posIntegrationStatus: "NOT_CONFIGURED" },
        ],
        closures: [
            { _id: "close-live", recordDomain: "PRODUCTION", isIntegrityVerified: false },
            { _id: "close-qa", recordDomain: "TPV_CUSTOM_QA", isIntegrityVerified: false },
        ],
        fiscalConfig: approvedFiscalConfig,
    });
    assert.ok(report.issues.some((issue) => issue.code === "POS_INTEGRATION_NOT_CONFIGURED" && issue.sourceId === "cash-live"));
    assert.ok(report.issues.some((issue) => issue.code === "CLOSURE_INTEGRITY_NOT_VERIFIED" && issue.sourceId === "close-live"));
    assert.equal(report.issues.some((issue) => issue.sourceId === "cash-qa" || issue.sourceId === "close-qa"), false);
});

// Final reconciliation suite marker for the branch-head CI run.

// CI validation branch marker; do not merge this marker independently.
