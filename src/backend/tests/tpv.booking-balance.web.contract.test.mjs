import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildVerifiedBookingBalance } from "../tpv/tpvBookingBalanceCore.js";

const sourceUrl = new URL("../tpv/tpvReservas.web.js", import.meta.url);
const source = await readFile(sourceUrl, "utf8");

test("TPV-BOOKING-01 booking balances include unpaid and partially-paid canonical CitasF2 records", () => {
    assert.match(source, /queryItems\(\{[\s\S]*?dataCollectionId: BUSINESS_COLLECTIONS\.CITAS_F2/);
    assert.match(source, /wql\.or\([\s\S]*?PAYMENT_STATUS\.NOT_PAID[\s\S]*?PAYMENT_STATUS\.PARTIALLY_PAID/);
    assert.match(source, /if \(isF2\(cita\)\) continue/);
    assert.match(source, /readTpvNativeOrder\(orderId\)/);
    assert.match(source, /summarizeTpvNativeOrderPayments\(payments\)/);
    assert.match(source, /WIX_CATALOG_APP_IDS\.BOOKINGS/);
    assert.match(source, /lineItems\.length !== 1/);
});

test("TPV-BOOKING-02 settlement requires staff, an open session and explicit external payment confirmation", () => {
    assert.match(source, /requireTpvStaffCollaboratorAccess\(traceId\)/);
    assert.match(source, /enforceTpvRateLimit\(operatorId, traceId\)/);
    assert.match(source, /latestOpenTpvSession\(\)/);
    assert.match(source, /withTpvSessionLock\(sessionId, traceId/);
    assert.match(source, /const lockedOpenSession = await latestOpenTpvSession\(\)/);
    assert.match(source, /isValidTpvSessionId\(sessionId\)/);
    assert.match(source, /cashReceivedConfirmed !== true/);
    assert.match(source, /externalPaymentConfirmed !== true/);
    assert.match(source, /TPV_PAYMENT_METHOD\.EFECTIVO/);
    assert.match(source, /TPV_PAYMENT_METHOD\.TARJETA/);
    assert.match(source, /TPV_PAYMENT_METHOD\.BIZUM/);
});

test("TPV-BOOKING-03 retries recover the same Wix payment and create an order only for verified offline bookings without one", () => {
    const start = source.indexOf("export const registrarCobroSaldoReservaTPV");
    assert.ok(start >= 0);
    const settlement = source.slice(start);
    const intentIndex = settlement.indexOf("appendTpvAudit(");
    const paymentIndex = settlement.indexOf("addTpvNativeOfflinePayment(");
    const ledgerIndex = settlement.indexOf("insertTpvEvent(");
    assert.ok(intentIndex >= 0 && paymentIndex > intentIndex && ledgerIndex > paymentIndex);
    assert.match(settlement, /TPV_BOOKING_BALANCE_INTENT_/);
    assert.match(source, /function paymentIntentPayload\(paymentIntentId, bookingId, orderId/);
    assert.match(source, /paymentIntentPayload\(paymentIntentId, bookingId, orderId, sessionId/);
    assert.match(settlement, /paymentIntentId/);
    assert.match(settlement, /intent\?\.item\?\._createdDate/);
    assert.match(settlement, /findExistingIntentPayment\(/);
    assert.match(settlement, /expectedPriorPaymentCount: priorSummary\.count/);
    assert.match(settlement, /expectedPriorAmountMinor: priorSummary\.totalMinor/);
    assert.match(settlement, /TPV_COLLECTIONS\.PAGOS/);
    assert.match(settlement, /saleId: bookingId/);
    assert.match(source, /if \(balance\.offlineBooking\) \{[\s\S]*?ensureOfflineBookingOrder\(/);
    assert.doesNotMatch(source, /appendAeatFiscalRecord|AEAT|SharePoint/i);
});

test("TPV-BOOKING-04 the balance payment cannot exceed the native Wix order remainder", () => {
    assert.match(source, /const availableBalanceMinor = balance\.order\.totalMinor - priorSummary\.totalMinor/);
    assert.match(source, /if \(amountMinor > availableBalanceMinor\) \{[\s\S]*?fail\("TPV_OVERPAYMENT"\)/);
    assert.match(source, /paymentStatus === PAYMENT_STATUS\.PAID/);
    assert.match(source, /status: "PAID_AWAITING_SYNC"/);
});

test("TPV-BOOKING-05 unresolved balance intents are returned from the current session for deterministic retry", async () => {
    const [backend, repository] = await Promise.all([
        readFile(new URL("../tpv/tpvReservas.web.js", import.meta.url), "utf8"),
        readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8"),
    ]);
    assert.match(backend, /getPendingTpvBookingBalanceIntents\(openSession\.sessionId\)/);
    assert.match(backend, /pendingByBooking\.get\(bookingId\)/);
    assert.match(backend, /pendingPaymentIntent/);
    assert.match(backend, /TPV_BOOKING_BALANCE_MULTIPLE_OR_INVALID_PENDING_INTENTS/);
    assert.match(repository, /export async function getPendingTpvBookingBalanceIntents\(sessionId\)/);
    assert.match(repository, /paymentIntentId: String\(payload\.paymentIntentId \|\| ""\)/);
    assert.match(repository, /actorId: String\(payload\.actorId \|\| ""\)/);
    assert.match(backend, /safeText\(pendingIntent\.actorId, 180\) !== operatorId/);
    assert.match(repository, /externalReference: String\(payload\.externalReference \|\| ""\)/);
    assert.match(repository, /!completed\.has\(key\)/);
});

test("TPV-BOOKING-06 unresolved balance intents block Z close and completed results release the pending gate", async () => {
    const [repository, closeWeb, closeCore] = await Promise.all([
        readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8"),
        readFile(new URL("../tpv/tpvCierres.web.js", import.meta.url), "utf8"),
        readFile(new URL("../tpv/tpvCierresCore.js", import.meta.url), "utf8"),
    ]);
    assert.match(repository, /queryTpvBookingBalanceAuditEvents\(sessionId, "TPV_BOOKING_BALANCE_INTENT"\)/);
    assert.match(repository, /queryTpvBookingBalanceAuditEvents\(sessionId, "TPV_BOOKING_BALANCE_RESULT"\)/);
    assert.match(repository, /const completed = new Set\(results\.map/);
    assert.match(repository, /return !completed\.has\(key\)/);
    assert.match(repository, /requiresReconciliation: true/);
    assert.match(repository, /return pendingSales\.concat\(pendingBookingBalances\)/);
    assert.match(closeWeb, /assertNoPendingTpvSales\(totals\)/);
    assert.match(closeCore, /pendingSalesCount > 0/);
    assert.match(closeCore, /TPV_PENDING_SALES_PREVENT_CLOSE/);
});


test("TPV-BOOKING-07 full in-person payment and 70 percent online-deposit balance are both reconciled", () => {
    const paymentStatuses = { NOT_PAID: "NOT_PAID", PARTIALLY_PAID: "PARTIALLY_PAID", PAID: "PAID" };
    assert.deepEqual(buildVerifiedBookingBalance({
        paymentStatus: "NOT_PAID",
        orderTotalMinor: 10000,
        summary: { count: 0, totalMinor: 0 },
        paymentStatuses,
    }), {
        paidAmountMinor: 0,
        pendingBalanceMinor: 10000,
        status: "READY",
    });
    assert.deepEqual(buildVerifiedBookingBalance({
        paymentStatus: "PARTIALLY_PAID",
        orderTotalMinor: 10000,
        summary: { count: 1, totalMinor: 3000 },
        paymentStatuses,
    }), {
        paidAmountMinor: 3000,
        pendingBalanceMinor: 7000,
        status: "READY",
    });
    assert.deepEqual(buildVerifiedBookingBalance({
        paymentStatus: "PARTIALLY_PAID",
        orderTotalMinor: 20000,
        summary: { count: 1, totalMinor: 6000 },
        paymentStatuses,
    }), {
        paidAmountMinor: 6000,
        pendingBalanceMinor: 14000,
        status: "READY",
    });
    assert.deepEqual(buildVerifiedBookingBalance({
        paymentStatus: "PAID",
        orderTotalMinor: 10000,
        summary: { count: 2, totalMinor: 10000 },
        paymentStatuses,
    }), {
        paidAmountMinor: 10000,
        pendingBalanceMinor: 0,
        status: "PAID_AWAITING_SYNC",
    });
    assert.throws(() => buildVerifiedBookingBalance({
        paymentStatus: "NOT_PAID",
        orderTotalMinor: 10000,
        summary: { count: 1, totalMinor: 3000 },
        paymentStatuses,
    }), { message: "TPV_BOOKING_BALANCE_NOT_PAID_STATE_MISMATCH" });
});

test("TPV-BOOKING-08 confirmed offline F1 bookings without an eCommerce order are payable only through a verified POS order", () => {
    assert.match(source, /extendedBookings\.queryExtendedBookings/);
    assert.match(source, /withEcomOrder:\s*true/);
    assert.match(source, /withEcomTransactions:\s*true/);
    assert.match(source, /selectedPaymentOption[\s\S]{0,80}OFFLINE/);
    assert.match(source, /TPV_BOOKING_BALANCE_OFFLINE_FULL_PAYMENT_ONLY/);
    assert.match(source, /TPV_BOOKING_BALANCE_OFFLINE_LIMIT_EXCEEDED/);
    assert.match(source, /prepareTpvSaleCatalog/);
    assert.match(source, /createTpvNativeOrder/);
    assert.ok(source.includes("findTpvNativeOrderByExternalId({\n        externalOrderId: paymentIntentId"));
    assert.match(source, /TPV_BOOKING_BALANCE_CATALOG_PRICE_MISMATCH/);
});

test("TPV-BOOKING-09 offline booking order creation is idempotent and its CitasF2 link is read back", () => {
    assert.match(source, /createTpvNativeOrder\(prepared, \{\}, paymentIntentId/);
    assert.ok(source.includes("findTpvNativeOrderByExternalId({\n        externalOrderId: paymentIntentId"));
    assert.match(source, /tpvOrderExternalId/);
    assert.match(source, /tpvBookingBalanceIntentKey/);
    assert.match(source, /tpvBookingBalanceSessionId/);
    assert.match(source, /getItem\(BUSINESS_COLLECTIONS\.CITAS_F2/);
    assert.match(source, /updateItem\(BUSINESS_COLLECTIONS\.CITAS_F2/);
    assert.match(source, /TPV_BOOKING_BALANCE_ORDER_REFERENCE_READBACK_FAILED/);
    assert.match(source, /paymentIntentId/);
});

test("TPV-BOOKING-10 custom offline checkout marks the native booking paid and synchronizes CitasF2", () => {
    assert.match(source, /bookings\.confirmOrDeclineBooking/);
    assert.match(source, /paymentStatus:\s*PAYMENT_STATUS\.PAID/);
    assert.match(source, /TPV_BOOKING_BALANCE_BOOKING_PAYMENT_READBACK_MISMATCH/);
    assert.match(source, /paymentStatus:\s*PAYMENT_STATUS\.PAID/);
    assert.match(source, /TPV_BOOKING_BALANCE_CITA_PAYMENT_READBACK_FAILED/);
    assert.match(source, /orderReference\.tpvOfflineBookingOrder === true && paymentStatus === PAYMENT_STATUS\.PAID/);
    assert.match(source, /finalStatus = "PAID"/);
    assert.match(source, /finalStatus = "PAID_AWAITING_SYNC"/);
    assert.match(source, /finalizeOfflineBookingBalanceIntent\(cita, orderId/);
});

test("TPV-BOOKING-11 unresolved intents remain keyed by booking and payment intent across order creation", async () => {
    const repository = await readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8");
    assert.match(source, /pendingByBooking/);
    assert.match(repository, /String\(payload\.bookingId \|\| ""\) \+ ":" \+ String\(payload\.paymentIntentId/);
    assert.match(repository, /dedupeKey: String\(item\.dedupeKey/);
    assert.match(repository, /createdAt: item\._createdDate/);
});

test("TPV-BOOKING-12 online deposits reuse the existing booking order and no-order fallback is capped at 100 EUR", () => {
    assert.match(source, /if \(balance\.offlineBooking\) \{[\s\S]*?ensureOfflineBookingOrder/);
    assert.match(source, /MAX_OFFLINE_BOOKING_TOTAL_MINOR = 10000/);
    assert.match(source, /selectedPaymentOption, 40\)\.toUpperCase\(\) !== "OFFLINE"/);
    assert.match(source, /paymentStatusOf\(cita\) !== PAYMENT_STATUS\.NOT_PAID/);
    assert.match(source, /if \(!orderId\) \{[\s\S]*?nativeBookingOrderIdOf/);
});


test("TPV-BOOKING-13 a new payment intent cannot replace an unresolved intent for the same booking", () => {
    assert.match(source, /const unresolvedBookingIntents = pendingIntents\.filter/);
    assert.match(source, /unresolvedBookingIntents\.length > 1/);
    assert.match(source, /pendingIntent\.paymentIntentId, 80\) !== paymentIntentId/);
    assert.match(source, /TPV_BOOKING_BALANCE_PENDING_INTENT_MISMATCH/);
});


test("TPV-BOOKING-14 automatic recovery closes the original intent and repairs a missing physical ledger entry", () => {
    assert.match(source, /async function finalizeOfflineBookingBalanceIntent/);
    assert.match(source, /getPendingTpvBookingBalanceIntents\(sessionId\)/);
    assert.match(source, /queryFirstItem\(\s*TPV_COLLECTIONS\.PAGOS/);
    assert.match(source, /insertTpvEvent\(\s*TPV_COLLECTIONS\.PAGOS/);
    assert.match(source, /idempotencyKey: intentKey \+ "_RESULT"/);
    assert.match(source, /updateCitaPaidProjection\(cita, orderId\)/);
});

test("TPV-BOOKING-15 automatic booking reconciliation is limited to TPV-created offline orders", () => {
    assert.match(source, /orderReference\.tpvOfflineBookingOrder === true && paymentStatus === PAYMENT_STATUS\.PAID/);
    assert.match(source, /tpvOfflineBookingOrder: orderReference\.tpvOfflineBookingOrder === true/);
    assert.match(source, /confirmNativeBookingPaid\(bookingId\)/);
});

