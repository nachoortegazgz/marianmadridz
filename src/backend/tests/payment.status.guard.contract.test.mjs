import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(join(here, '..', 'citasManager.web.js'), 'utf8').replace(/\r\n/g, '\n');
const eventsSource = readFileSync(join(here, '..', 'events.js'), 'utf8').replace(/\r\n/g, '\n');
const eventLogSource = readFileSync(join(here, '..', 'eventLog.js'), 'utf8').replace(/\r\n/g, '\n');

function confirmationFlow() {
  const start = source.indexOf('export const confirmPayment = webMethod(');
  const end = source.indexOf('// =============================================================================\n// ORDER VALIDATION', start);
  assert.ok(start >= 0 && end > start, 'confirmPayment must be a complete, bounded WebMethod');
  return source.slice(start, end);
}

test('PAY-GUARD-01 rejects noncanonical booking states before payment reconciliation', () => {
  const validateStart = source.indexOf('async function _validatePaymentCitaSet(');
  const validateEnd = source.indexOf('async function _validatePaymentIdempotency(', validateStart);
  assert.ok(validateStart >= 0 && validateEnd > validateStart);
  const validator = source.slice(validateStart, validateEnd);
  assert.match(validator, /BLOCKED_PAYMENT_STATES\.has\(bookingStatus\)\s*\|\|\s*\(bookingStatus\s*&&\s*!ALLOWED_PAYMENT_CONFIRMATION_STATES\.has\(bookingStatus\)\)/);

  const flow = confirmationFlow();
  const validationIndex = flow.indexOf('await _validatePaymentCitaSet(citas, orderId, traceId)');
  const orderIndex = flow.indexOf('await _getValidatedPaidOrder(');
  const reconcileIndex = flow.indexOf('await reconcilePendingCitasPaymentProjectionInternal(');
  assert.ok(validationIndex >= 0);
  assert.ok(orderIndex > validationIndex);
  assert.ok(reconcileIndex > orderIndex);
  assert.doesNotMatch(flow, /registerBookingPayment|registrarEventoEconomico|dalInsert\(/);
});

test('PAY-GUARD-02 confirmation validates member ownership, dual pair and native order booking IDs', () => {
  const flow = confirmationFlow();
  assert.match(flow, /Permissions\.SiteMember/);
  assert.match(flow, /_getCurrentMemberInfo\(\)/);
  assert.match(flow, /_assertBookingOwner\(cita, traceId, sessionMember\)/);
  assert.match(flow, /_findCitasByPairToken\(pairToken\)/);
  assert.match(source, /WIX_CATALOG_APP_IDS\.BOOKINGS/);
  assert.match(flow, /reconcilePendingCitasPaymentProjectionInternal\(/);
  assert.doesNotMatch(flow, /cashMovementId|linkedBookingIds|taxBase:|taxAmount:/);
  assert.match(source, /resolveOrderLedgerAmount\(order\)/);
});

test('PAY-GUARD-03 canonical reconciler repairs partial CitasF2 projections without a second fiscal writer', () => {
  const flow = confirmationFlow();
  assert.match(flow, /PAYMENT_PROJECTION_NOT_PENDING/);
  assert.match(flow, /fiscalLedgerStatus/);
  const reconcileIndex = flow.indexOf('await reconcilePendingCitasPaymentProjectionInternal(');
  const auditIndex = flow.indexOf('await logAuditEvent(');
  assert.ok(reconcileIndex >= 0 && auditIndex > reconcileIndex, 'successful projection reconciliation must be persistently audited');
  assert.match(flow, /"PAYMENT_CONFIRMED"/);
  assert.match(flow, /fiscalLedgerStatus,/);
  assert.match(source, /reconcilePendingCitasPaymentProjectionInternal/);
  assert.doesNotMatch(source, /_setCitasPaymentState|registerBookingPayment/);

  const recoveryStart = eventsSource.indexOf('export async function reconcilePendingCitasPaymentProjectionInternal(');
  const recoveryEnd = eventsSource.indexOf('// ============================================================================\n// WEBHOOK: BOOKING CONFIRMED', recoveryStart);
  assert.ok(recoveryStart >= 0 && recoveryEnd > recoveryStart);
  const recovery = eventsSource.slice(recoveryStart, recoveryEnd);
  assert.match(recovery, /PAYMENT_STATUS\.PENDING_LEDGER/);
  assert.match(recovery, /reconcilePaidCitasFromLedgerInternal\(/);
  assert.match(recovery, /fiscalLedgerStatus = "PENDING_RECOVERY"/);
  assert.match(recovery, /fiscalLedgerStatus = "MANUAL_REVIEW_REQUIRED"/);
  assert.match(recovery, /_markCitasPaidByBookingIds\(/);
  assert.match(eventLogSource, /\.eq\("transactionId", transactionId\)/);
});

test('PAY-GUARD-04 confirmPayment rejects missing or malformed requested amounts before order lookup', () => {
  const flow = confirmationFlow();
  assert.match(flow, /const requestedAmount = parseFiniteNumber\(payload\?\.amount\)/);
  assert.match(flow, /requestedAmount === null \|\| requestedAmount <= 0/);
  assert.match(flow, /code: "INVALID_AMOUNT"/);
  assert.doesNotMatch(source, /_readPositiveAmount/);
});

test('PAY-REFUND-01 refunds are idempotent, bounded by the original amount and prorate VAT', () => {
  assert.match(eventsSource, /REFUND_TRANSACTION_DUPLICATE_LEDGER_ROWS/);
  assert.match(eventsSource, /REFUND_ID_REUSED_ACROSS_ORDERS/);
  assert.match(eventsSource, /REFUND_EXCEEDS_ORIGINAL_ORDER_AMOUNT/);
  assert.match(eventsSource, /existingRefundMovement/);
  assert.match(eventsSource, /refundTaxBase/);
  assert.match(eventsSource, /refundTaxAmount/);
  assert.match(eventsSource, /REFUND_REJECTED_INTEGRITY/);
  assert.match(eventsSource, /\.limit\(1000\)/);
});

test('PAY-REFUND-02 cumulative refund cap is revalidated under the shared fiscal ledger lock', () => {
  const lockIndex = eventLogSource.indexOf('const ledgerLock = await acquireFiscalLedgerLock(traceId)');
  const refundGuardIndex = eventLogSource.indexOf('REFUND_EXCEEDS_ORIGINAL_ORDER_AMOUNT');
  const headIndex = eventLogSource.indexOf('const previous = await _getLastCashEvent()', lockIndex);
  assert.ok(lockIndex >= 0 && refundGuardIndex > lockIndex);
  assert.ok(headIndex > refundGuardIndex);
  assert.match(eventLogSource, /REFUND_ID_REUSED_ACROSS_ORDERS/);
  assert.match(eventLogSource, /REFUND_ORIGINAL_LEDGER_AMBIGUOUS/);
});
