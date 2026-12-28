import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const readBackend = (name) => readFileSync(path.join(here, "..", name), "utf8");

test("COMPENSATION-01 RESYNC_CAJA_BALANCE is explicitly fail-closed", () => {
  const crons = readBackend("crons.js");
  const caja = readBackend("cajas.web.js");

  assert.match(caja, /kind:\s*"RESYNC_CAJA_BALANCE"/,
    "CajaActual recovery producer must be visible to the contract test");
  assert.match(crons, /kind === "RESYNC_CAJA_BALANCE"/,
    "central compensation processor must explicitly handle the emitted kind");
  assert.match(crons, /manualReconciliationRequired:\s*true/,
    "unsafe balance projection recovery must route to manual reconciliation");
  assert.match(crons, /status = "MANUAL_RECONCILIATION_REQUIRED"/,
    "manual reconciliation must be persisted as a non-retryable state");
  assert.match(crons, /status:\s*"MANUAL_RECONCILIATION_REQUIRED"/,
    "top-level status must match payload status for queue filtering");
});

test("COMPENSATION-02 manual reconciliation is not reported as executed", () => {
  const crons = readBackend("crons.js");
  const start = crons.indexOf('if (outcome?.manualReconciliationRequired === true || outcome?.status === "MANUAL_RECONCILIATION_REQUIRED") {');
  const end = crons.indexOf("payload.status = COMPENSATION_STATUS.EXECUTED", start);

  assert.notEqual(start, -1, "manual route must exist");
  assert.notEqual(end, -1, "normal success route must exist");
  assert.ok(start < end, "manual route must branch before the EXECUTED transition");
  assert.match(crons.slice(start, end), /result\.manualRequired\+\+/,
    "manual cases must be counted separately from successful compensation");
});


test("COMPENSATION-03 original sale replay checks current Wix payment status before fiscal write", () => {
  const crons = readBackend("crons.js");
  const start = crons.indexOf('if (recoveryProcessor === "EVENT_LOG_ORDER")');
  const end = crons.indexOf('if (recoveryProcessor === "EVENT_LOG")', start);
  const block = crons.slice(start, end);
  const orderRead = block.indexOf("getOrderElevated(fiscalPayload.orderId)");
  const paidGuard = block.indexOf("isOrderEligibleForOriginalSaleRecovery(currentOrder.paymentStatus)");
  const fiscalWrite = block.indexOf("registrarEventoEconomico({ ...fiscalPayload, traceId })");
  assert.ok(orderRead >= 0 && paidGuard > orderRead);
  assert.ok(fiscalWrite > paidGuard,
    "a refunded or otherwise unpaid order must be routed to manual reconciliation before writing its original sale");
  assert.match(block, /Wix order is no longer in a paid state/);
  assert.match(crons, /if \(origin === "WIX_ECOM_PAYMENT_WEBHOOK" && recoveryProcessor !== "EVENT_LOG_ORDER"\)/);
  const rectificationStart = crons.indexOf('if (recoveryProcessor === "EVENT_LOG")', start);
  const rectificationEnd = crons.indexOf("FISCAL_RECOVERY_PROCESSOR_UNSUPPORTED_OR_PAYLOAD_INCOMPLETE", rectificationStart);
  const rectificationBlock = crons.slice(rectificationStart, rectificationEnd);
  assert.match(rectificationBlock, /fiscalPayload\.eventType === "RECTIFICATIVA"/);
  assert.match(rectificationBlock, /fiscalPayload\.movementType === "REEMBOLSO"/);
  assert.match(rectificationBlock, /fiscalPayload\.tipoFactura === "R1"/);
  assert.ok(rectificationBlock.indexOf("registrarEventoEconomico") > rectificationBlock.indexOf("if (!validRectification)"));
  assert.match(crons, /MANUAL_RECONCILIATION_REQUIRED/);
});

test("COMPENSATION-05 sibling phase is NOT_CREATED only after expired writer lease and exact native Reader V2 absence", () => {
  const core = readBackend("booking/bookingCore.js");
  const start = core.indexOf("async function _reconcileSiblingPhaseAfterCompensation(");
  const end = core.indexOf("export async function _reconcileBookingCompensationByBookingId(", start);
  const block = core.slice(start, end);

  assert.ok(start >= 0 && end > start, "sibling phase reconciler must exist");
  assert.match(block, /expiresAt\s*<=\s*0\s*\|\|\s*expiresAt\s*>\s*now/);
  assert.match(block, /writerStartedAt\.getTime\(\)\s*<\s*SDK_CONFIG\.TIMEOUTS\.API_MS\s*\*\s*2/);
  assert.match(block, /"booking\.bookedEntity\.slot\.serviceId"/);
  assert.match(block, /"booking\.startDate"/);
  assert.match(block, /"booking\.endDate"/);
  assert.match(block, /"booking\.contactDetails\.contactId"/);
  assert.match(block, /if\s*\(candidates\.length\s*===\s*0\)/);
  assert.match(block, /"NOT_CREATED"/);
  assert.match(block, /SIBLING_NATIVE_BOOKING_ACTIVE_REQUIRES_MANUAL_REPAIR/);
  assert.match(block, /SIBLING_NATIVE_QUERY_INCOMPLETE/);
});

test("COMPENSATION-06 completed native cancellations reconcile their idempotency transaction on a scheduled job", () => {
  const crons = readBackend("crons.js");
  const jobs = JSON.parse(readBackend("jobs.config"));
  const start = crons.indexOf("export async function reconcileCompletedBookingCompensations()");
  const end = crons.indexOf("export async function runPendingCompensationsJob()", start);
  const block = crons.slice(start, end);
  const job = jobs.jobs.find((entry) => entry.functionName === "reconcileCompletedBookingCompensations");

  assert.ok(start >= 0 && end > start, "completed compensation reconciler must exist");
  assert.match(block, /\.eq\("controlType",\s*CONTROL_TYPE\.COMPENSATION\)/);
  assert.match(block, /"COMPLETED",\s*COMPENSATION_STATUS\.EXECUTED/);
  assert.match(block, /\.eq\("status",\s*status\)/);
  assert.match(block, /_reconcileBookingCompensationByBookingId\(/);
  assert.match(block, /transactionReconciliationStatus/);
  assert.match(block, /transactionReconciledAt/);
  assert.ok(job, "scheduled Wix job must be declared");
  assert.equal(job.executionConfig.cronExpression, "40 * * * *");
});

test("COMPENSATION-04 retry and terminal failure keep nested and queue statuses in parity", () => {
  const crons = readBackend("crons.js");
  const start = crons.indexOf("const attempts = Number(payload.attempts ?? comp.attempts ?? 0) + 1;");
  const end = crons.indexOf("payload._updatedDate = new Date();", start);
  const retryTransition = crons.slice(start, end);

  assert.ok(start >= 0 && end > start, "compensation retry transition must exist");
  assert.match(retryTransition, /payload\.status\s*=\s*\n?attempts >= MAX_COMPENSATION_ATTEMPTS \? "FAILED" : "RETRYING";/);
  assert.match(retryTransition, /payload\.compensationStatus\s*=\s*payload\.status;/,
    "nested compensation status must match the canonical queue transition");
  assert.match(crons.slice(end, end + 500), /status: payload\.status/,
    "top-level queue status must match the nested operation status");
});
