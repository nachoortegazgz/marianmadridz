import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sourceUrl = new URL("../tpv/tpvReservas.web.js", import.meta.url);
const source = await readFile(sourceUrl, "utf8");

test("TPV-BOOKING-01 booking balances are read from the canonical partial CitasF2 projection", () => {
    assert.match(source, /queryItems\(\{[\s\S]*?dataCollectionId: BUSINESS_COLLECTIONS\.CITAS_F2/);
    assert.match(source, /wql\.eq\(BOOKING_FIELDS\.PAYMENT_STATUS, PAYMENT_STATUS\.PARTIALLY_PAID\)/);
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

test("TPV-BOOKING-03 retries recover the same Wix payment and never create a second order", () => {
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
    assert.doesNotMatch(source, /createTpvNativeOrder|appendAeatFiscalRecord|AEAT|SharePoint/i);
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
    assert.match(backend, /pendingByOrder\.get\(orderId\)/);
    assert.match(backend, /pendingPaymentIntent/);
    assert.match(backend, /TPV_BOOKING_BALANCE_MULTIPLE_OR_INVALID_PENDING_INTENTS/);
    assert.match(repository, /export async function getPendingTpvBookingBalanceIntents\(sessionId\)/);
    assert.match(repository, /paymentIntentId: String\(payload\.paymentIntentId \|\| ""\)/);
    assert.match(repository, /actorId: String\(payload\.actorId \|\| ""\)/);
    assert.match(backend, /safeText\(intent\.actorId, 180\) !== safeText\(operatorId, 180\)/);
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
