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
