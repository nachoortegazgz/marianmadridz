/*
=============================================================================
SUITE: crons.jobsConfigParity (Plan de correccion item 1 mandatory test)
Purpose: verify every job declared in backend/jobs.config has a matching
named export in backend/crons.js (and vice versa no orphan exports wired to
nothing), and that the two nightly/weekly additions behave offline:
 - verifyNightlyZClosing is idempotent when the Z record already exists.
 - cleanAuditLogs removes only terminal ALERT/COMPENSATION rows older than
   the retention window; WEBHOOK_EVENT is NEVER purged (absolute append-only
   ledger, ADR-05 enforced by ControlOperativo_beforeRemove hook).
Runs offline via tests/loader.mjs mocks. G10 ASCII strict.
=============================================================================
*/
import test from 'node:test';
import assert from 'node:assert';
import { hashChain } from 'backend/securityEngine';
import { buildEventLogFiscalChainPayload } from 'backend/fiscalHashPayload';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { wixDataMock, mocks } = await import('./loader.mjs');
const CR = await import('backend/crons.js');
const IC = await import('backend/internalConfig');

const here = path.dirname(fileURLToPath(import.meta.url));
const backendPath = (name) => path.resolve(here, '..', name);
const JOBS_CONFIG_PATH = backendPath('jobs.config');

async function makeFiscalHashMovement(overrides = {}) {
  const previousRecordHash = '0'.repeat(64);
  const recordTimestamp = new Date('2026-11-13T11:00:00.000Z');
  const movement = {
    _id: 'verified-live-movement',
    sequenceNumber: 1,
    recordSource: 'LIVE',
    movementType: 'VENTA_ONLINE',
    channelType: 'ONLINE',
    previousRecordHash,
    numSerieFactura: 'QA-INV-001',
    fechaExpedicionFactura: '2026-11-13',
    tipoFactura: 'F1',
    taxBase: 10,
    taxAmount: 2.1,
    totalAmount: 12.1,
    recordTimestamp,
    ...overrides,
  };
  const payload = buildEventLogFiscalChainPayload(movement, recordTimestamp);
  const hash = overrides.hash || await hashChain(movement.previousRecordHash, payload);
  return { ...movement, hash };
}

async function makeEventLogFiscalHashMovement(overrides = {}) {
  const previousRecordHash = '0'.repeat(64);
  const recordTimestamp = new Date('2026-11-13T11:00:00.000Z');
  const movement = {
    _id: 'verified-eventlog-movement',
    sequenceNumber: 1,
    recordSource: 'INTERNAL',
    eventType: 'VENTA_LINEA',
    movementType: 'VENTA_ONLINE',
    channelType: 'ONLINE',
    paymentMethod: 'WIX_PAYMENTS',
    previousRecordHash,
    numSerieFactura: 'QA-EVENT-001',
    fechaExpedicionFactura: '2026-11-13',
    tipoFactura: 'F2',
    nifEmisor: 'B12345674',
    taxAmount: 2.1,
    totalAmount: 12.1,
    recordTimestamp,
    ...overrides,
  };
  const payload = buildEventLogFiscalChainPayload(movement, recordTimestamp);
  movement.hash = await hashChain(previousRecordHash, payload);
  return movement;
}



test('CRON-PARITY-01 all 18 scheduled jobs are exported and the internal inspector stays unscheduled', () => {
  const cfg = JSON.parse(fs.readFileSync(JOBS_CONFIG_PATH, 'utf8'));
  const configured = cfg.jobs.filter((j) => j.functionLocation === '/crons.js');
  const missing = configured
    .map((j) => j.functionName)
    .filter((name) => typeof CR[name] !== 'function');
  assert.equal(configured.length, 18, 'the current jobs.config declares 18 scheduled jobs');
  assert.deepStrictEqual(missing, [], `jobs.config declares functions not exported by crons.js: ${missing.join(', ')}`);
  assert.equal(typeof CR.inspectDualRescheduleJournalsReadOnly, 'function');
  assert.equal(configured.some((job) => job.functionName === 'inspectDualRescheduleJournalsReadOnly'), false,
    'the dual-reschedule inspector is internal and must not be scheduled');
});

test('CRON-HEALTH-01 audits CajaActual and execution traces instead of legacy HistoricoCierresZ', () => {
  const source = fs.readFileSync(backendPath('crons.js'), 'utf8');
  const start = source.indexOf('const criticalCols = [', source.indexOf('export async function systemHealthCheck'));
  const end = source.indexOf('];', start);
  assert.ok(start >= 0 && end > start, 'systemHealthCheck critical collection list must exist');
  const criticalCols = source.slice(start, end);
  assert.match(criticalCols, /BUSINESS_COLLECTIONS\.CAJA_ACTUAL/);
  assert.match(criticalCols, /EXECUTION_TRACE_COLLECTION/);
  assert.doesNotMatch(criticalCols, /HISTORICO_CIERRES_Z/);
});

test('CRON-PARITY-03 hourly jobs use distinct hourly-compatible minutes', () => {
  const cfg = JSON.parse(fs.readFileSync(JOBS_CONFIG_PATH, 'utf8'));
  const hourly = cfg.jobs.filter((job) => job.executionConfig?.cronExpression?.split(' ')[1] === '*');
  const minutes = hourly.map((job) => Number(job.executionConfig.cronExpression.split(' ')[0]));
  assert.equal(hourly.length, 14, 'all currently hourly jobs remain hourly');
  assert.equal(new Set(minutes).size, hourly.length, 'hourly jobs must not collide');
  assert.deepStrictEqual(minutes, [2, 7, 12, 17, 22, 27, 32, 37, 42, 47, 52, 57, 4, 9]);
});

test('CRON-CONFIG-01 compensation retries and physical TPV ledger lock have explicit contracts', async () => {
  assert.equal(IC.CONCURRENCY.MAX_COMPENSATION_RETRIES, 3);
  const validation = await fs.promises.readFile(backendPath('validation.js'), 'utf8');
  assert.ok(validation.includes('TPV_PHYSICAL_LEDGER_LOCK'));
  assert.ok(validation.includes('scopeField: "ledger"'));
  assert.ok(validation.includes('dedupePrefix: "TPV_LEDGER:"'));
  const config = await fs.promises.readFile(backendPath('internalConfig.js'), 'utf8');
  assert.ok(config.includes('TPV V1 enables only EFECTIVO, TARJETA and BIZUM'));
});
test('CRON-PARITY-02 crons.js exports cover the two previously-missing jobs', () => {
  assert.strictEqual(typeof CR.verifyNightlyZClosing, 'function');
  assert.strictEqual(typeof CR.cleanAuditLogs, 'function');
  assert.strictEqual(typeof CR.cleanExpiredBookingControl, 'function');
});

test('CRON-DUAL-CACHE-01 cleanupExpiredDualCache retires expired rows and preserves evidence', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const now = new Date();
  const base = (id, expiresAt) => ({
    _id: id, controlType: IC.CONTROL_TYPE.DUAL_CACHE,
    dedupeKey: `dual:${id}`, traceId: `trace:${id}`, payload: {},
    expiresAt,
  });
  wixDataMock._seed(C, [
    base('dual-expired-1', new Date(now.getTime() - 2000)),
    base('dual-expired-2', new Date(now.getTime() - 1000)),
    base('dual-active', new Date(now.getTime() + 60000)),
    { _id: 'tx-preserve', controlType: IC.CONTROL_TYPE.IDEMPOTENCY, dedupeKey: 'tx-preserve', traceId: 'trace:tx', payload: {}, expiresAt: new Date(now.getTime() - 60000) },
    { _id: 'webhook-preserve', controlType: IC.CONTROL_TYPE.WEBHOOK_EVENT, dedupeKey: 'webhook-preserve', traceId: 'trace:webhook', payload: {}, eventId: 'event-1', eventType: 'BOOKING_CONFIRMED', processedAt: now, expiresAt: new Date(now.getTime() - 60000) },
  ]);
  const result = await CR.cleanupExpiredDualCache();
  assert.equal(result.removed, 0);
  assert.equal(result.retired, 2);
  assert.equal(result.failed, 0);
  const rows = wixDataMock._store.get(C) || [];
  assert.equal(rows.length, 5, 'no CMS record is physically deleted');
  for (const id of ['dual-expired-1', 'dual-expired-2']) {
    const row = rows.find((item) => item._id === id);
    assert.equal(row.status, 'INVALIDATED');
    assert.equal(new Date(row.expiresAt).getTime(), 0);
  }
  assert.ok(new Date(rows.find((item) => item._id === 'dual-active').expiresAt).getTime() > Date.now());
});
test('CRON-DUAL-RESCHEDULE-01 legacy reconciler must not rewrite dual-reschedule journals', async () => {
  wixDataMock._reset();
  let nativeReads = 0;
  mocks.sdk['bookings::getBooking'] = async (bookingId) => {
    nativeReads++;
    return { booking: { id: bookingId } };
  };

  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const journalId = `DR_${'a'.repeat(64)}`;
  wixDataMock._seed(C, [{
    _id: journalId,
    controlType: IC.CONTROL_TYPE.SYSTEM_FLAG,
    pairToken: 'pair-reschedule-guard',
    version: 3,
    payload: {
      operationType: 'DUAL_RESCHEDULE',
      status: 'REPAIR_REQUIRED',
      reason: 'DUAL_RESCHEDULE_F2_RESULT_UNCERTAIN_NO_AUTOMATIC_ROLLBACK',
    },
  }]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.CITAS_F2, [
    { _id: 'f1-cita', pairToken: 'pair-reschedule-guard', bookingType: IC.BOOKING_TYPE.DUAL_F1, bookingId: '11111111-1111-4111-8111-111111111111' },
    { _id: 'f2-cita', pairToken: 'pair-reschedule-guard', bookingType: IC.BOOKING_TYPE.DUAL_F2, bookingId: '22222222-2222-4222-8222-222222222222' },
  ]);

  const result = await CR.reconcileInconsistentDualPairs();
  const journal = (wixDataMock._store.get(C) || []).find((row) => row._id === journalId);

  assert.equal(result.processed, 0, 'the legacy reconciler must skip operationType DUAL_RESCHEDULE');
  assert.equal(result.reconciled, 0);
  assert.equal(nativeReads, 0, 'must not treat mere booking existence as reschedule recovery');
  assert.equal(journal.payload.status, 'REPAIR_REQUIRED');
  assert.equal(journal.payload.reason, 'DUAL_RESCHEDULE_F2_RESULT_UNCERTAIN_NO_AUTOMATIC_ROLLBACK');

  delete mocks.sdk['bookings::getBooking'];
});


test('CRON-FISCAL-RECOVERY-01 replays cancellation rectifications through EventLog and blocks incomplete legacy refunds', () => {
  const cron = fs.readFileSync(backendPath('crons.js'), 'utf8');
  const events = fs.readFileSync(backendPath('events.js'), 'utf8');
  const cajas = fs.readFileSync(backendPath('cajas.web.js'), 'utf8');
  assert.match(events, /rectificationPayload\s*=\s*\{/);
  assert.match(events, /recoveryProcessor:\s*rectificationPayload\s*\?\s*"EVENT_LOG"\s*:\s*"MANUAL"/);
  assert.match(events, /fiscalPayload:\s*rectificationPayload/);
  assert.match(cajas, /recoveryProcessor:\s*p\.recoveryProcessor\s*\|\|\s*null/);
  assert.match(cajas, /fiscalPayload:\s*p\.fiscalPayload/);
  assert.match(cron, /registrarEventoEconomico\(\{\s*\.\.\.fiscalPayload,\s*traceId\s*\}\)/);
  assert.match(cron, /Legacy cancellation recovery lacks the original rectification payload/);
  assert.match(cron, /FISCAL_RECOVERY_PROCESSOR_UNSUPPORTED_OR_PAYLOAD_INCOMPLETE/);
  assert.doesNotMatch(cron, /import\(["']backend\/cajas\.web["']\)/);
  assert.doesNotMatch(cron, /registerBookingPayment/);
});

test('CRON-FISCAL-RECOVERY-02 reads compensation kind from the ControlOperativo root record', () => {
  const cron = fs.readFileSync(backendPath('crons.js'), 'utf8');
  assert.match(cron, /payload\.compensationKind\s*\|\|\s*payload\.kind\s*\|\|\s*comp\?\.kind/);
});

test('CRON-FISCAL-RECOVERY-03 paid-order recovery requires the original EventLog payload and BOOKINGS_ONLY scope', () => {
  const cron = fs.readFileSync(backendPath('crons.js'), 'utf8');
  const events = fs.readFileSync(backendPath('events.js'), 'utf8');
  const cajas = fs.readFileSync(backendPath('cajas.web.js'), 'utf8');
  assert.match(events, /fiscalPayload\s*=\s*\{/);
  assert.match(events, /recoveryProcessor:\s*fiscalPayload\s*&&\s*bookingOnlyOrder\s*\?\s*"EVENT_LOG_ORDER"\s*:\s*"MANUAL"/);
  assert.match(events, /recoveryScope:\s*bookingOnlyOrder\s*\?\s*"BOOKINGS_ONLY"/);
  assert.match(cajas, /recoveryScope:\s*p\.recoveryScope\s*\|\|\s*null/);
  assert.match(cron, /recoveryProcessor === "EVENT_LOG_ORDER"/);
  assert.match(cron, /payload\.recoveryScope === "BOOKINGS_ONLY"/);
  assert.match(cron, /fiscalPayload\.sourceChannelType === "WEB"/);
  assert.match(cron, /fiscalPayload\.tipoFactura/);
  assert.match(cron, /Array\.isArray\(fiscalPayload\.breakdown\)/);
  assert.match(cron, /\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$/);
  assert.match(cron, /reconcilePaidCitasFromLedgerInternal/);
  assert.match(cron, /Legacy paid-order recovery lacks the original fiscal payload/);
});

test('CRON-FISCAL-RECOVERY-04 routes a legacy paid-order queue with root kind to manual reconciliation', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const orderId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const recordId = 'legacy-paid-order-recovery';
  wixDataMock._seed(C, [{
    _id: recordId,
    controlType: IC.CONTROL_TYPE.COMPENSATION,
    dedupeKey: 'test:legacy-paid-order-recovery',
    traceId: 'trace-legacy-paid-order-recovery',
    kind: 'FISCAL_LEDGER',
    transactionId: 'ORDER-' + orderId,
    orderId,
    totalAmount: 18.15,
    attempts: 0,
    status: 'PENDING_RECOVERY',
    payload: {
      origin: 'WIX_ECOM_PAYMENT_WEBHOOK',
      movementType: 'VENTA_ONLINE',
      transactionId: 'ORDER-' + orderId,
      bookingIds: ['11111111-1111-4111-8111-111111111111'],
    },
  }]);

  const result = await CR.runPendingCompensationsJob();
  assert.equal(result.manualRequired, 1);
  assert.equal(result.failed, 0);
  const record = (wixDataMock._store.get(C) || []).find(row => row._id === recordId);
  assert.equal(record.status, 'MANUAL_RECONCILIATION_REQUIRED');
  assert.match(record.payload.lastError, /Legacy paid-order recovery lacks the original fiscal payload/);
  assert.equal(record.attempts, 0, 'manual review is not counted as an automatic retry');
  const rerun = await CR.runPendingCompensationsJob();
  assert.equal(rerun.manualRequired, 0, 'manual-review records are excluded from subsequent cron batches');
  assert.equal(rerun.failed, 0);
  assert.equal(record.status, 'MANUAL_RECONCILIATION_REQUIRED');
});

test('CRON-FISCAL-RECOVERY-05 revalidates the native Wix channel and blocks POS orders even when a legacy payload claims WEB', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const orderId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const bookingId = '11111111-1111-4111-8111-111111111111';
  const recordId = 'pos-channel-recovery';
  const transactionId = 'ORDER-' + orderId;

  wixDataMock._seed(C, [{
    _id: recordId,
    controlType: IC.CONTROL_TYPE.COMPENSATION,
    dedupeKey: 'test:pos-channel-recovery',
    traceId: 'trace-pos-channel-recovery',
    kind: 'FISCAL_LEDGER',
    transactionId,
    orderId,
    totalAmount: 18.15,
    attempts: 0,
    status: 'PENDING_RECOVERY',
    payload: {
      origin: 'WIX_ECOM_PAYMENT_WEBHOOK',
      recoveryProcessor: 'EVENT_LOG_ORDER',
      recoveryScope: 'BOOKINGS_ONLY',
      transactionId,
      fiscalPayload: {
        eventType: 'VENTA_LINEA',
        movementType: 'VENTA_ONLINE',
        paymentMethod: 'WIX_PAYMENTS',
        sourceChannelType: 'WEB',
        tipoFactura: 'F2',
        totalAmount: 18.15,
        taxBase: 15,
        taxAmount: 3.15,
        tipoImpositivo: 21,
        fechaExpedicionFactura: '2026-11-14',
        nifEmisor: 'B12345678',
        issuerLegalName: 'QA TEST',
        breakdown: [{ taxBase: 15, taxAmount: 3.15, taxRate: 21 }],
        transactionId,
        orderId,
        linkedBookingIds: [bookingId],
      },
    },
  }]);

  mocks.sdk['@wix/ecom::orders'] = {
    getOrder: async (id) => ({
      id,
      paymentStatus: 'PAID',
      channelInfo: { type: 'POS' },
    }),
  };

  const result = await CR.runPendingCompensationsJob();
  assert.equal(result.manualRequired, 1);
  assert.equal(result.failed, 0);
  const record = (wixDataMock._store.get(C) || []).find(row => row._id === recordId);
  assert.equal(record.status, 'MANUAL_RECONCILIATION_REQUIRED');
  assert.match(record.payload.lastError, /Authoritative Wix order channel is POS/);
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0);
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.LIBRO_ASIENTOS_CONTABLES_DETALLE) || []).length, 0);
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.CITAS_F2) || []).length, 0);
  delete mocks.sdk['@wix/ecom::orders'];
});

test('CRON-PAYMENT-RECOVERY-01 repairs CitasF2 from the existing paid ORDER movement without creating another movement', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const orderId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const f1Id = '11111111-1111-4111-8111-111111111111';
  const f2Id = '22222222-2222-4222-8222-222222222222';
  const movementId = 'cash-movement-recovery';
  const pairToken = 'pair-payment-recovery';

  wixDataMock._seed(C, [{
    _id: 'payment-recovery-alert',
    controlType: IC.CONTROL_TYPE.ALERT,
    dedupeKey: 'test:payment-recovery-alert',
    traceId: 'trace-payment-recovery-alert',
    eventType: 'PAYMENT_STATE_UPDATE_REQUIRED',
    status: IC.CONTROL_STATUS.OPEN,
    payload: {
      eventType: 'PAYMENT_STATE_UPDATE_REQUIRED',
      data: { orderId, transactionId: 'ORDER-' + orderId, cashMovementId: movementId },
    },
  }]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.CITAS_F2, [
    { _id: 'cita-f1-recovery', bookingId: f1Id, scheduleId: '33333333-3333-4333-8333-333333333333', traceId: 'trace-cron-recovery-f1', bookingType: IC.BOOKING_TYPE.DUAL_F1,
      pairToken, bookingStatus: 'PENDING', paymentStatus: 'PENDING_PAYMENT', orderId,
      totalAmount: 45.5, meta: { pairToken, orderId } },
    { _id: 'cita-f2-recovery', bookingId: f2Id, scheduleId: '44444444-4444-4444-8444-444444444444', traceId: 'trace-cron-recovery-f2', bookingType: IC.BOOKING_TYPE.DUAL_F2,
      pairToken, bookingStatus: 'PENDING', paymentStatus: 'PENDING_PAYMENT', orderId,
      totalAmount: 0, meta: { pairToken, orderId, linkedF1BookingId: f1Id, noFee: true } },
  ]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [{
    _id: movementId,
    transactionId: 'ORDER-' + orderId,
    orderId,
    totalAmount: 45.5,
    paymentMethod: IC.PAYMENT_METHOD.WIX_PAYMENTS,
    linkedBookingIds: [f1Id],
  }]);
  mocks.sdk['@wix/ecom::orders'] = {
    getOrder: async (id) => ({
      id,
      paymentStatus: 'PAID',
      priceSummary: { total: { amount: '45.50' } },
      lineItems: [{
        catalogReference: {
          appId: IC.WIX_CATALOG_APP_IDS.BOOKINGS,
          catalogItemId: f1Id,
        },
      }],
    }),
  };
  const nativeStatuses = new Map([[f1Id, 'CREATED'], [f2Id, 'CREATED']]);
  const confirmationCalls = [];
  mocks.sdk['bookings::getBooking'] = async (id) => ({
    booking: { id, revision: 3, status: nativeStatuses.get(id) },
  });
  mocks.sdk['@wix/bookings::bookings'] = {
    confirmOrDeclineBooking: async (id, options) => {
      confirmationCalls.push({ id, options });
      nativeStatuses.set(id, 'CONFIRMED');
      return { booking: { id, status: 'CONFIRMED' } };
    },
  };

  const result = await CR.runPendingCompensationsJob();
  assert.equal(result.paymentStatesRecovered, 1);
  assert.equal(result.paymentStatesFailed, 0);
  assert.equal(result.paymentStatesManualRequired, 0);
  const rows = wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.CITAS_F2) || [];
  assert.equal(rows.find(row => row.bookingId === f1Id).paymentStatus, IC.PAYMENT_STATUS.PAID);
  assert.equal(rows.find(row => row.bookingId === f2Id).paymentStatus, IC.PAYMENT_STATUS.EXEMPT);
  assert.equal(rows.find(row => row.bookingId === f1Id).bookingStatus, 'PENDING');
  assert.equal(rows.find(row => row.bookingId === f2Id).bookingStatus, 'PENDING');
  assert.equal(confirmationCalls.length, 0, 'payment recovery must not call a Bookings confirmation API from the eCommerce flow');
  const lifecycleAlert = (wixDataMock._store.get(C) || []).find(row =>
    row.eventType === 'DUAL_F2_NATIVE_LIFECYCLE_REVIEW_REQUIRED'
  );
  assert.ok(lifecycleAlert);
  assert.equal(lifecycleAlert.status, IC.CONTROL_STATUS.OPEN);
  assert.equal(lifecycleAlert.payload.data.reasonCode, 'ECOMMERCE_CHECKOUT_CONFIRMATION_API_RESTRICTED');
  const alert = (wixDataMock._store.get(C) || []).find(row => row._id === 'payment-recovery-alert');
  assert.equal(alert.status, IC.CONTROL_STATUS.RESOLVED);
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 1);
  delete mocks.sdk['@wix/ecom::orders'];
  delete mocks.sdk['bookings::getBooking'];
  delete mocks.sdk['@wix/bookings::bookings'];
});

test('CRON-DISPLAY-01 cleanExpiredDisplayTokens retires only expired display tokens', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const now = new Date();
  const token = (id, expiresAt) => ({
    _id: id, controlType: IC.CONTROL_TYPE.DISPLAY_TOKEN,
    dedupeKey: `display:${id}`, traceId: `trace:${id}`,
    status: 'ACTIVE', version: 0, bookingId: '11111111-1111-4111-8111-111111111111',
    attempts: 0, payload: { maxAttempts: 3 }, expiresAt,
  });
  wixDataMock._seed(C, [
    token('display-expired', new Date(now.getTime() - 1000)),
    token('display-active', new Date(now.getTime() + 60000)),
    { _id: 'webhook-preserve', controlType: IC.CONTROL_TYPE.WEBHOOK_EVENT, dedupeKey: 'webhook', traceId: 'trace:webhook', payload: {}, eventId: 'event-1', eventType: 'BOOKING_CONFIRMED', processedAt: now, expiresAt: new Date(now.getTime() - 60000) },
  ]);
  const result = await CR.cleanExpiredDisplayTokens();
  assert.equal(result.removed, 0);
  assert.equal(result.retired, 1);
  assert.equal(result.failed, 0);
  const rows = wixDataMock._store.get(C) || [];
  assert.equal(rows.length, 3);
  assert.equal(rows.find((row) => row._id === 'display-expired').status, 'CONSUMED');
  assert.equal(new Date(rows.find((row) => row._id === 'display-expired').expiresAt).getTime(), 0);
  assert.equal(rows.find((row) => row._id === 'display-active').status, 'ACTIVE');
});
test('CRON-LOCK-01 cleanExpiredLocks retires only still-expired SLOT_LOCK rows', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const now = new Date();
  const lock = (id, expiresAt, version) => ({
    _id: id, controlType: IC.CONTROL_TYPE.SLOT_LOCK,
    dedupeKey: `lock:${id}`, traceId: `trace:${id}`,
    payload: {}, resourceId: '11111111-1111-4111-8111-111111111111',
    status: 'ACTIVE', expiresAt, version,
  });
  wixDataMock._seed(C, [
    lock('lock-expired', new Date(now.getTime() - 1000), 2),
    lock('lock-active', new Date(now.getTime() + 60000), 4),
    { _id: 'dual-expired', controlType: IC.CONTROL_TYPE.DUAL_CACHE, dedupeKey: 'dual', traceId: 'trace:dual', payload: {}, expiresAt: new Date(now.getTime() - 1000) },
    { _id: 'webhook-expired', controlType: IC.CONTROL_TYPE.WEBHOOK_EVENT, dedupeKey: 'webhook', traceId: 'trace:webhook', payload: {}, eventId: 'event-1', eventType: 'BOOKING_CONFIRMED', processedAt: now, expiresAt: new Date(now.getTime() - 1000) },
  ]);
  const result = await CR.cleanExpiredLocks();
  assert.equal(result.removed, 0);
  assert.equal(result.retired, 1);
  assert.equal(result.skipped, 0);
  assert.equal(result.failed, 0);
  const rows = wixDataMock._store.get(C) || [];
  assert.equal(rows.length, 4);
  assert.equal(rows.find((row) => row._id === 'lock-expired').status, 'RELEASED');
  assert.equal(new Date(rows.find((row) => row._id === 'lock-expired').expiresAt).getTime(), 0);
  assert.equal(rows.find((row) => row._id === 'lock-active').status, 'ACTIVE');
});
test('CRON-RL-01 cleanExpiredRateLimits retires only expired RATE_LIMIT rows with version CAS', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const now = new Date();
  const rate = (id, expiresAt, version) => ({
    _id: id, controlType: IC.CONTROL_TYPE.RATE_LIMIT,
    dedupeKey: `rate:${id}`, traceId: `trace:${id}`,
    status: IC.CONTROL_STATUS.ACTIVE, payload: {}, requestCount: 1, expiresAt, version,
  });
  wixDataMock._seed(C, [
    rate('rl-expired', new Date(now.getTime() - 1000), 2),
    rate('rl-active', new Date(now.getTime() + 60000), 4),
    { _id: 'webhook-old', controlType: IC.CONTROL_TYPE.WEBHOOK_EVENT, dedupeKey: 'webhook', traceId: 'trace:webhook', payload: {}, eventId: 'event-1', eventType: 'BOOKING_CONFIRMED', processedAt: now, status: 'CLOSED', expiresAt: new Date(now.getTime() - 60000), version: 1 },
  ]);
  const result = await CR.cleanExpiredRateLimits();
  assert.equal(result.removed, 0);
  assert.equal(result.retired, 1);
  assert.equal(result.failed, 0);
  const rows = wixDataMock._store.get(C) || [];
  assert.equal(rows.length, 3);
  assert.equal(new Date(rows.find((row) => row._id === 'rl-expired').expiresAt).getTime(), 0);
  assert.equal(rows.find((row) => row._id === 'rl-active').status, 'ACTIVE');
});
test('CRON-DAYS-CACHE-01 cleanExpiredDaysCache retires expired rows and preserves evidence', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const now = new Date();
  const cache = (id, expiresAt, type = IC.CONTROL_TYPE.DAYS_CACHE) => ({
    _id: id, controlType: type, dedupeKey: `cache:${id}`,
    traceId: `trace:${id}`, payload: {}, expiresAt,
  });
  wixDataMock._seed(C, [
    cache('days-expired-1', new Date(now.getTime() - 2000)),
    cache('days-expired-2', new Date(now.getTime() - 1000)),
    cache('days-active', new Date(now.getTime() + 60000)),
    cache('rate-expired', new Date(now.getTime() - 60000), IC.CONTROL_TYPE.RATE_LIMIT),
  ]);
  const result = await CR.cleanExpiredDaysCache();
  assert.equal(result.removed, 0);
  assert.equal(result.retired, 2);
  assert.equal(result.skipped, 0);
  assert.equal(result.failed, 0);
  const rows = wixDataMock._store.get(C) || [];
  assert.equal(rows.length, 4);
  for (const id of ['days-expired-1', 'days-expired-2']) {
    const row = rows.find((item) => item._id === id);
    assert.equal(row.status, 'INVALIDATED');
    assert.equal(new Date(row.expiresAt).getTime(), 0);
  }
  assert.ok(new Date(rows.find((row) => row._id === 'days-active').expiresAt).getTime() > Date.now());
});
test('CRON-Z-ENTRY-01 nightly cron verifies only; it never creates a fiscal close without an approved system identity', () => {
  const cronSource = fs.readFileSync(backendPath('crons.js'), 'utf8').replace(/\r\n/g, '\n');
  const cashSource = fs.readFileSync(backendPath('cajas.web.js'), 'utf8').replace(/\r\n/g, '\n');
  assert.doesNotMatch(cashSource, /getCashierState|registerZClosingInternal|registerZClosing|_registerZClosing|_assertPeriodNotClosed|_registerManualTransactionInternal/);
  assert.doesNotMatch(cronSource, /registerZClosingInternal|registerZClosing/);
});

test('CRON-Z-01 verifyNightlyZClosing reads canonical TPV_LOGICAL_TICKET_Z from MovimientosCaja', async () => {
  wixDataMock._reset();
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' })
    .format(new Date(Date.now() - 24 * 60 * 60 * 1000));
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [{
    _id: 'TPV-Z-QA-001',
    transactionId: 'TPV-Z-QA-001',
    movementType: 'TPV_TICKET_Z',
    recordSource: 'TPV_LEDGER',
    traceId: 'trace-tpv-z-qa-001',
    sequenceNumber: 1,
    previousRecordHash: '0'.repeat(64),
    hash: 'a'.repeat(64),
    recordTimestamp: new Date(),
    payloadFiscal: {
      logicalCollection: IC.TPV_COLLECTIONS.TICKET_Z,
      sourceType: 'TPV',
      siteId: IC.TPV_RUNTIME_POLICY.SITE_ID,
      ledgerVersion: IC.TPV_RUNTIME_POLICY.LEDGER_VERSION,
      schemaVersion: IC.TPV_RUNTIME_POLICY.SCHEMA_VERSION,
      requestFingerprint: 'b'.repeat(64),
      sessionId: 'TPV-SESSION-QA-001',
      ledgerRecord: { operationDate: ymd, status: 'CERRADO', reportId: 'Z-TPV-SESSION-QA-001' },
    },
  }]);
  const result = await CR.verifyNightlyZClosing();
  assert.equal(result.closed, true);
  assert.equal(result.alerted, false);
  assert.deepStrictEqual(result.errors, []);
  const alerts = (wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [])
    .filter((r) => r.eventType);
  assert.deepStrictEqual(alerts, []);
});

test('CRON-Z-SCALE-01 accepts a matching canonical Z inside the bounded result even when older Z records remain', async () => {
  wixDataMock._reset();
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' })
    .format(new Date(Date.now() - 24 * 60 * 60 * 1000));
  const records = Array.from({ length: 1001 }, (_, index) => {
    const id = 'TPV-Z-QA-SCALE-' + String(index + 1).padStart(4, '0');
    return {
      _id: id,
      transactionId: id,
      movementType: 'TPV_TICKET_Z',
      recordSource: 'TPV_LEDGER',
      traceId: 'trace-' + id,
      sequenceNumber: index + 1,
      previousRecordHash: '0'.repeat(64),
      hash: (index + 1).toString(16).padStart(64, '0'),
      recordTimestamp: new Date(Date.now() - index * 1000),
      payloadFiscal: {
        logicalCollection: IC.TPV_COLLECTIONS.TICKET_Z,
        sourceType: 'TPV',
        siteId: IC.TPV_RUNTIME_POLICY.SITE_ID,
        ledgerVersion: IC.TPV_RUNTIME_POLICY.LEDGER_VERSION,
        schemaVersion: IC.TPV_RUNTIME_POLICY.SCHEMA_VERSION,
        requestFingerprint: 'b'.repeat(64),
        sessionId: 'session-' + id,
        ledgerRecord: {
          operationDate: index === 0 ? ymd : '2026-01-01',
          status: 'CERRADO',
          reportId: 'Z-' + id,
        },
      },
    };
  });
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, records);

  const result = await CR.verifyNightlyZClosing();
  assert.equal(result.closed, true);
  assert.equal(result.alerted, false);
  assert.deepStrictEqual(result.errors, []);
});

test('CRON-Z-03 legacy HistoricoCierresZ row does not satisfy the canonical TPV close check', async () => {
  wixDataMock._reset();
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' })
    .format(new Date(Date.now() - 24 * 60 * 60 * 1000));
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z, [
    { _id: `Z_${ymd}`, operationDate: ymd, closingStatus: 'CERRADO', closingSignatureStatus: 'SIGNED' },
  ]);
  const result = await CR.verifyNightlyZClosing();
  assert.equal(result.closed, false);
  assert.equal(result.alerted, true);
  assert.deepStrictEqual(result.errors, []);
  const alerts = (wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [])
    .filter((r) => r.eventType === 'NIGHTLY_Z_CLOSING_MANUAL_REQUIRED');
  assert.strictEqual(alerts.length, 1);
});

test('CRON-Z-04 nightly Z verification remains observational and never writes a TPV ledger event', () => {
  const cronSource = fs.readFileSync(backendPath('crons.js'), 'utf8');
  assert.match(cronSource, /queryTpvOperationalLedgerRecords/);
  assert.match(cronSource, /movementTypes: \["TPV_TICKET_Z"\]/);
  assert.doesNotMatch(cronSource, /insertTpvEvent|registerZClosing/);
});

test('CRON-Z-05 verifyNightlyZClosing raises MANUAL_REQUIRED alert when no close can be created', async () => {
  wixDataMock._reset();
  // No Z row is seeded. The observational cron records a deduplicated WARN alert.
  // It does not attempt a fiscal write without an approved system identity/domain.
  await CR.verifyNightlyZClosing();
  const alerts = (wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [])
    .filter((r) => r.eventType === 'NIGHTLY_Z_CLOSING_MANUAL_REQUIRED');
  assert.strictEqual(alerts.length, 1, 'exactly one deduped manual-required alert expected');
});

test('CRON-CONTROL-01 retains terminal idempotency and system-flag evidence after 24 hours', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const old = new Date(Date.now() - 25 * 60 * 60 * 1000);
  const recent = new Date(Date.now() - 23 * 60 * 60 * 1000);
  wixDataMock._seed(C, [
    { _id: 'tx-completed-old', controlType: IC.CONTROL_TYPE.IDEMPOTENCY, status: 'COMPLETED', _updatedDate: old },
    { _id: 'tx-failed-final-old', controlType: IC.CONTROL_TYPE.IDEMPOTENCY, status: 'FAILED_FINAL', payload: { status: 'FAILED_FINAL' }, _updatedDate: old },
    { _id: 'tx-payload-only-old', controlType: IC.CONTROL_TYPE.IDEMPOTENCY, payload: { status: 'FAILED_FINAL' }, _updatedDate: old },
    { _id: 'tx-completed-recent', controlType: IC.CONTROL_TYPE.IDEMPOTENCY, status: 'COMPLETED', _updatedDate: recent },
    { _id: 'tx-in-progress-old', controlType: IC.CONTROL_TYPE.IDEMPOTENCY, status: 'IN_PROGRESS', _updatedDate: old },
    { _id: 'tx-retryable-old', controlType: IC.CONTROL_TYPE.IDEMPOTENCY, status: 'FAILED_RETRYABLE', _updatedDate: old },
    { _id: 'tx-unknown-old', controlType: IC.CONTROL_TYPE.IDEMPOTENCY, status: 'RESULT_UNKNOWN', _updatedDate: old },
    { _id: 'webhook-old', controlType: IC.CONTROL_TYPE.WEBHOOK_EVENT, status: 'CLOSED', _updatedDate: old },
    { _id: 'dedupe-claim-old', controlType: IC.CONTROL_TYPE.DEDUPE_KEY, status: 'COMPLETED', _updatedDate: old },
    { _id: 'ledger-idempotency-old', controlType: IC.CONTROL_TYPE.LEDGER_IDEMPOTENCY, status: 'COMPLETED', _updatedDate: old },
    { _id: 'flag-completed-old', controlType: IC.CONTROL_TYPE.SYSTEM_FLAG, status: 'COMPLETED', payload: { status: 'COMPLETED' }, _updatedDate: old },
    { _id: 'flag-reconciled-old', controlType: IC.CONTROL_TYPE.SYSTEM_FLAG, status: 'RECONCILED', payload: { status: 'RECONCILED' }, _updatedDate: old },
    { _id: 'flag-resolved-old', controlType: IC.CONTROL_TYPE.SYSTEM_FLAG, status: 'RESOLVED', payload: { status: 'RESOLVED' }, _updatedDate: old },
    { _id: 'flag-status-conflict', controlType: IC.CONTROL_TYPE.SYSTEM_FLAG, status: 'IN_PROGRESS', payload: { status: 'RESOLVED' }, _updatedDate: old },
    { _id: 'flag-repair-old', controlType: IC.CONTROL_TYPE.SYSTEM_FLAG, payload: { status: 'REPAIR_REQUIRED' }, _updatedDate: old },
    { _id: 'flag-completion-retry-old', controlType: IC.CONTROL_TYPE.SYSTEM_FLAG, payload: { status: 'COMPLETION_RETRY_REQUIRED' }, _updatedDate: old },
    { _id: 'compensation-old', controlType: IC.CONTROL_TYPE.COMPENSATION, status: 'EXECUTED', _updatedDate: old },
  ]);
  const result = await CR.cleanExpiredBookingControl();
  assert.equal(result.removed, 0);
  assert.equal(result.retained, 5);
  assert.equal(result.failed, 0);
  const remaining = (wixDataMock._store.get(C) || []).map((row) => row._id);
  assert.equal(remaining.length, 17);
  assert.ok(remaining.includes('tx-completed-old'));
  assert.ok(remaining.includes('flag-resolved-old'));
});
test('CRON-AUDIT-01 cleanAuditLogs retains terminal audit evidence past retention', async () => {
  wixDataMock._reset();
  const old = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000);
  const recent = new Date();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  wixDataMock._seed(C, [
    { _id: 'a1', controlType: IC.CONTROL_TYPE.ALERT, status: IC.CONTROL_STATUS.CLOSED, expiresAt: old, _createdDate: old },
    { _id: 'a3', controlType: IC.CONTROL_TYPE.ALERT, status: IC.CONTROL_STATUS.RESOLVED, expiresAt: old, _createdDate: old },
    { _id: 'a5', controlType: IC.CONTROL_TYPE.ALERT, status: IC.CONTROL_STATUS.COMPLETED, expiresAt: old, _createdDate: old },
    { _id: 'c1', controlType: IC.CONTROL_TYPE.COMPENSATION, status: IC.CONTROL_STATUS.EXECUTED, _createdDate: old },
    { _id: 'c2', controlType: IC.CONTROL_TYPE.COMPENSATION, status: IC.CONTROL_STATUS.PENDING, _createdDate: old },
    { _id: 'c3', controlType: IC.CONTROL_TYPE.COMPENSATION, status: IC.CONTROL_STATUS.FAILED, _createdDate: old },
    { _id: 'w1', controlType: IC.CONTROL_TYPE.WEBHOOK_EVENT, status: IC.CONTROL_STATUS.CLOSED, _createdDate: old },
    { _id: 'l1', controlType: IC.CONTROL_TYPE.SLOT_LOCK, status: IC.CONTROL_STATUS.ACTIVE, _createdDate: old },
    { _id: 'a2', controlType: IC.CONTROL_TYPE.ALERT, status: IC.CONTROL_STATUS.OPEN, _createdDate: recent },
    { _id: 'a4', controlType: IC.CONTROL_TYPE.ALERT, status: IC.CONTROL_STATUS.CLOSED, _createdDate: recent },
  ]);
  const result = await CR.cleanAuditLogs();
  assert.equal(result.removed, 3);
  assert.equal(result.retained, 0);
  assert.equal(result.failed, 0);
  const remaining = (wixDataMock._store.get(C) || []).map((row) => row._id).sort();
  assert.deepStrictEqual(remaining, ['a2', 'a4', 'c1', 'c2', 'c3', 'l1', 'w1']);
});
test('CRON-AUDIT-02 honors expiresAt as the full 90-day deadline and purges legacy terminal alerts by creation date', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const now = new Date();
  const oldCreated = new Date(now.getTime() - 91 * 24 * 60 * 60 * 1000);
  wixDataMock._seed(C, [
    { _id: 'expired-after-90d', controlType: IC.CONTROL_TYPE.ALERT, status: IC.CONTROL_STATUS.CLOSED,
      expiresAt: new Date(now.getTime() - 1000), _createdDate: oldCreated },
    { _id: 'legacy-terminal-no-expiry', controlType: IC.CONTROL_TYPE.ALERT, status: IC.CONTROL_STATUS.RESOLVED,
      _createdDate: oldCreated },
    { _id: 'legacy-open-no-expiry', controlType: IC.CONTROL_TYPE.ALERT, status: IC.CONTROL_STATUS.OPEN,
      _createdDate: oldCreated },
    { _id: 'not-yet-expired', controlType: IC.CONTROL_TYPE.ALERT, status: IC.CONTROL_STATUS.CLOSED,
      expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000), _createdDate: oldCreated },
  ]);
  const result = await CR.cleanAuditLogs();
  assert.equal(result.removed, 2);
  assert.equal(result.failed, 0);
  const remaining = (wixDataMock._store.get(C) || []).map((row) => row._id).sort();
  assert.deepStrictEqual(remaining, ['legacy-open-no-expiry', 'not-yet-expired']);
});

test('CRON-DUAL-RECONCILE-02 only reconciles a fully consistent dual pair and unique ledger movement', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const pairToken = 'pair-strict-reconcile';
  const orderId = 'order-strict-reconcile';
  const f1Id = '11111111-1111-4111-8111-111111111111';
  const f2Id = '22222222-2222-4222-8222-222222222222';
  const movementId = 'cash-movement-strict';
  const flagId = 'dual-flag-strict';
  wixDataMock._seed(C, [{
    _id: flagId,
    controlType: IC.CONTROL_TYPE.SYSTEM_FLAG,
    dedupeKey: 'test:dual-flag-strict',
    traceId: 'trace-dual-flag-strict',
    payload: { reason: 'DUAL_INCONSISTENT', status: 'REPAIR_REQUIRED', pairToken },
  }]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.CITAS_F2, [
    { _id: 'f1-row', pairToken, bookingType: IC.BOOKING_TYPE.DUAL_F1, bookingId: f1Id,
      orderId, bookingStatus: 'CONFIRMED', paymentStatus: 'PAID', totalAmount: 45.5, cashMovementId: movementId },
    { _id: 'f2-row', pairToken, bookingType: IC.BOOKING_TYPE.DUAL_F2, bookingId: f2Id,
      orderId, bookingStatus: 'CONFIRMED', paymentStatus: 'PAID', totalAmount: 0, cashMovementId: movementId,
      meta: { linkedF1BookingId: f1Id } },
  ]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [{
    _id: movementId, transactionId: 'ORDER-' + orderId, orderId,
    totalAmount: 45.5, linkedBookingIds: [f1Id, f2Id],
  }]);
  mocks.sdk['bookings::getBooking'] = async id => ({ booking: { id, status: 'CONFIRMED' } });

  const result = await CR.reconcileInconsistentDualPairs();
  const flag = (wixDataMock._store.get(C) || []).find(row => row._id === flagId);
  assert.equal(result.reconciled, 1);
  assert.equal(flag.payload.status, 'RECONCILED');
  assert.equal(flag.payload.verified.movementId, movementId);
  delete mocks.sdk['bookings::getBooking'];
});


test('CRON-DUAL-RECONCILE-04 refuses a non-zero F2 even when the ledger matches F1', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const pairToken = 'pair-nonzero-f2';
  const orderId = 'order-nonzero-f2';
  const f1Id = '11111111-1111-4111-8111-111111111111';
  const f2Id = '22222222-2222-4222-8222-222222222222';
  const movementId = 'cash-movement-nonzero-f2';
  const flagId = 'dual-flag-nonzero-f2';
  wixDataMock._seed(C, [{
    _id: flagId, controlType: IC.CONTROL_TYPE.SYSTEM_FLAG,
    payload: { reason: 'DUAL_INCONSISTENT', status: 'REPAIR_REQUIRED', pairToken },
  }]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.CITAS_F2, [
    { _id: 'f1-row', pairToken, bookingType: IC.BOOKING_TYPE.DUAL_F1, bookingId: f1Id,
      orderId, paymentStatus: 'PAID', totalAmount: 45.5 },
    { _id: 'f2-row', pairToken, bookingType: IC.BOOKING_TYPE.DUAL_F2, bookingId: f2Id,
      orderId, paymentStatus: 'PAID', totalAmount: 45.5, meta: { linkedF1BookingId: f1Id } },
  ]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [{
    _id: movementId, transactionId: 'ORDER-' + orderId, orderId,
    totalAmount: 45.5, linkedBookingIds: [f1Id, f2Id],
  }]);
  mocks.sdk['bookings::getBooking'] = async id => ({ booking: { id } });

  const result = await CR.reconcileInconsistentDualPairs();
  const flag = (wixDataMock._store.get(C) || []).find(row => row._id === flagId);
  assert.equal(result.reconciled, 0);
  assert.equal(result.failed, 1);
  assert.equal(flag.payload.status, 'REPAIR_REQUIRED');
  delete mocks.sdk['bookings::getBooking'];
});

test('CRON-DUAL-RECONCILE-03 does not reconcile pairs with mismatched payment state', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const pairToken = 'pair-payment-mismatch';
  const flagId = 'dual-flag-payment-mismatch';
  wixDataMock._seed(C, [{
    _id: flagId, controlType: IC.CONTROL_TYPE.SYSTEM_FLAG,
    payload: { reason: 'DUAL_INCONSISTENT', status: 'REPAIR_REQUIRED', pairToken },
  }]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.CITAS_F2, [
    { _id: 'f1-row', pairToken, bookingType: IC.BOOKING_TYPE.DUAL_F1, bookingId: '11111111-1111-4111-8111-111111111111',
      orderId: 'order-mismatch', paymentStatus: 'PAID', totalAmount: 45.5 },
    { _id: 'f2-row', pairToken, bookingType: IC.BOOKING_TYPE.DUAL_F2, bookingId: '22222222-2222-4222-8222-222222222222',
      orderId: 'order-mismatch', paymentStatus: 'PENDING_PAYMENT', totalAmount: 45.5,
      meta: { linkedF1BookingId: '11111111-1111-4111-8111-111111111111' } },
  ]);
  const result = await CR.reconcileInconsistentDualPairs();
  const flag = (wixDataMock._store.get(C) || []).find(row => row._id === flagId);
  assert.equal(result.reconciled, 0);
  assert.equal(result.failed, 1);
  assert.equal(flag.payload.status, 'REPAIR_REQUIRED');
});


test('CRON-ORDER-CREATED-01 reconciles Bookings, Stores and mixed catalog orders without custom stock or cash writes', async () => {
  wixDataMock._reset();
  const bookingsAppId = IC.WIX_CATALOG_APP_IDS.BOOKINGS;
  const storesAppId = IC.WIX_CATALOG_APP_IDS.STORES;
  const bookingOrderA = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    number: 20001,
    status: 'APPROVED',
    paymentStatus: 'NOT_PAID',
    lineItems: [{ catalogReference: { appId: bookingsAppId, catalogItemId: '11111111-1111-4111-8111-111111111111' } }],
  };
  const bookingOrderB = {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
    number: 20002,
    status: 'CANCELED',
    paymentStatus: 'NOT_PAID',
    lineItems: [{ catalogReference: { appId: bookingsAppId, catalogItemId: '44444444-4444-4444-8444-444444444444' } }],
  };
  const mixedOrder = {
    id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3',
    number: 20003,
    status: 'APPROVED',
    paymentStatus: 'PAID',
    lineItems: [
      { catalogReference: { appId: bookingsAppId, catalogItemId: '22222222-2222-4222-8222-222222222222' } },
      { catalogReference: { appId: storesAppId, catalogItemId: '33333333-3333-4333-8333-333333333333' } },
      { customLineItem: true, itemType: { custom: 'CUSTOM_AMOUNT_ITEM' }, productName: { original: 'EXTRA' } },
    ],
  };
  const incompleteOrder = {
    id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    number: 20004,
    status: 'APPROVED',
    paymentStatus: 'NOT_PAID',
    lineItems: [{ catalogReference: { appId: storesAppId } }],
  };
  const customPartialReferenceOrder = {
    id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    number: 20005,
    status: 'APPROVED',
    paymentStatus: 'NOT_PAID',
    lineItems: [{ customLineItem: true, catalogReference: { appId: storesAppId } }],
  };
  const orderAlertId = `ALERT_ORDER_CREATED_RECONCILIATION_${mixedOrder.id}`;
  wixDataMock._seed(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, [{
    _id: orderAlertId,
    dedupeKey: orderAlertId,
    controlType: IC.CONTROL_TYPE.ALERT,
    eventType: 'ORDER_CREATED_RECONCILIATION_REQUIRED',
    status: IC.CONTROL_STATUS.OPEN,
    payload: {
      eventType: 'ORDER_CREATED_RECONCILIATION_REQUIRED',
      data: { orderId: mixedOrder.id },
    },
  }]);
  const searches = [];
  mocks.sdk['@wix/ecom::orders'] = {
    searchOrders: async (search) => {
      searches.push(search);
      if (search.filter?.status === 'PENDING' || search.filter?.status === 'REJECTED') {
        return { orders: [], metadata: { hasNext: false, cursors: {} } };
      }
      if (!search.cursorPaging?.cursor) {
        return {
          orders: [bookingOrderA, mixedOrder],
          metadata: { hasNext: true, cursors: { next: 'orders-page-2' } },
        };
      }
      return {
        orders: [bookingOrderB, incompleteOrder, customPartialReferenceOrder],
        metadata: { hasNext: false, cursors: {} },
      };
    },
  };

  const result = await CR.reconcileUnmarkedOrderCreatedEvents();
  assert.equal(result.ordersRead, 5);
  assert.equal(result.reconciled, 3);
  assert.equal(result.reviewRequired, 2);
  assert.equal(result.alertsResolved, 1);
  assert.equal(result.failed, 0);
  assert.ok(searches.length >= 4, 'default orders and explicit PENDING/REJECTED searches must run');

  const rows = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  const markers = rows.filter(row =>
    row.controlType === IC.CONTROL_TYPE.WEBHOOK_EVENT &&
    row.payload?.eventType === 'ORDER_CREATED_RECONCILED'
  );
  const alerts = rows.filter(row =>
    row.controlType === IC.CONTROL_TYPE.ALERT &&
    row.eventType === 'ORDER_CREATED_RECONCILIATION_REQUIRED'
  );
  assert.equal(markers.length, 3);
  assert.equal(alerts.length, 3);
  const resolvedOrderAlert = alerts.find(row => row._id === orderAlertId);
  assert.equal(resolvedOrderAlert?.status, IC.CONTROL_STATUS.RESOLVED);
  assert.equal(resolvedOrderAlert?.payload?.resolution?.markerId, `ORDER_CREATED_RECONCILED_${mixedOrder.id}`);
  assert.equal(alerts.filter(row => row.status === IC.CONTROL_STATUS.OPEN).length, 2);
  assert.ok(markers.every(row => row.traceId && row.eventId && row.orderId));
  assert.ok(markers.every(row => row.eventType === "ORDER_CREATED_RECONCILED"));
  assert.ok(markers.every(row => Number.isFinite(new Date(row.processedAt).getTime())));
  assert.ok(markers.every(row => row.payload?.metadata?.inventoryAction === 'NO_CUSTOM_STOCK_WRITE'));
  assert.ok(markers.every(row => row.payload?.metadata?.inventoryAuthority === 'WIX_CATALOG_OWNER'));
  assert.equal(rows.some(row => row.orderId === mixedOrder.id && row.payload?.eventType === 'ORDER_CREATED_RECONCILED'), true);
  assert.equal(rows.some(row => row.orderId === incompleteOrder.id && row.payload?.eventType === 'ORDER_CREATED_RECONCILED'), false);
  assert.equal(rows.some(row => row.orderId === customPartialReferenceOrder.id && row.payload?.eventType === 'ORDER_CREATED_RECONCILED'), false,
    'custom items with a partial catalog reference must remain under manual review');
  assert.equal((wixDataMock._store.get(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || []).length, 0);

  const alertForReplay = (wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [])
    .find(row => row._id === orderAlertId);
  alertForReplay.status = IC.CONTROL_STATUS.OPEN;
  delete alertForReplay.payload.resolvedAt;
  delete alertForReplay.payload.resolution;

  const replay = await CR.reconcileUnmarkedOrderCreatedEvents();
  assert.equal(replay.reconciled, 0);
  assert.equal(replay.alertsResolved, 1);
  assert.equal(replay.skipped, 3);
  const rowsAfterReplay = wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || [];
  assert.equal(rowsAfterReplay.filter(row => row.payload?.eventType === 'ORDER_CREATED_RECONCILED').length, 3);
  assert.equal(rowsAfterReplay.filter(row => row.eventType === 'ORDER_CREATED_RECONCILIATION_REQUIRED').length, 3);
  assert.equal(rowsAfterReplay.find(row => row._id === orderAlertId)?.status, IC.CONTROL_STATUS.RESOLVED);

  delete mocks.sdk['@wix/ecom::orders'];
});

test('CRON-ORDER-CREATED-02 fails closed when native order pagination cannot continue', async () => {
  wixDataMock._reset();
  mocks.sdk['@wix/ecom::orders'] = {
    searchOrders: async () => ({
      orders: [],
      metadata: { hasNext: true, cursors: {} },
    }),
  };
  await assert.rejects(
    CR.reconcileUnmarkedOrderCreatedEvents(),
    /ORDER_SEARCH_NEXT_CURSOR_MISSING/
  );
  delete mocks.sdk['@wix/ecom::orders'];
});


test('CRON-ORDER-CREATED-03 rejects native order rows without a valid GUID', async () => {
  wixDataMock._reset();
  mocks.sdk['@wix/ecom::orders'] = {
    searchOrders: async (search) => {
      if (search.filter?.status) return { orders: [], metadata: { hasNext: false, cursors: {} } };
      return {
        orders: [{
          id: 'not-a-guid',
          lineItems: [{ catalogReference: { appId: IC.WIX_CATALOG_APP_IDS.BOOKINGS } }],
        }],
        metadata: { hasNext: false, cursors: {} },
      };
    },
  };
  await assert.rejects(
    CR.reconcileUnmarkedOrderCreatedEvents(),
    /ORDER_ID_INVALID_IN_NATIVE_SEARCH/
  );
  assert.equal((wixDataMock._store.get(IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO) || []).length, 0);
  delete mocks.sdk['@wix/ecom::orders'];
});


test('CRON-FISCAL-ALERT-01 resolves an old fiscal alert only after a complete clean chain audit', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  wixDataMock._seed(C, [{
    _id: 'legacy-fiscal-chain-alert',
    controlType: IC.CONTROL_TYPE.ALERT,
    eventType: 'FISCAL_CHAIN_CORRUPTED',
    status: IC.CONTROL_STATUS.OPEN,
    dedupeKey: 'legacy-fiscal-chain-alert',
    traceId: 'trace-original-fiscal-alert',
    payload: {
      eventType: 'FISCAL_CHAIN_CORRUPTED',
      data: { breaksCount: 6 },
    },
  }]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [
    await makeFiscalHashMovement(),
  ]);

  const result = await CR.systemHealthCheck();
  assert.equal(result.fiscalChain, 'SUCCESS');
  assert.equal(result.fiscalAlertResolution.resolved, 1);
  assert.equal(result.fiscalAlertResolution.failed, 0);

  const alert = (wixDataMock._store.get(C) || [])
    .find(row => row._id === 'legacy-fiscal-chain-alert');
  assert.equal(alert.status, IC.CONTROL_STATUS.RESOLVED);
  assert.equal(alert.payload.data.breaksCount, 6, 'historical alert evidence must remain intact');
  assert.equal(alert.payload.resolution.eventType, 'FISCAL_CHAIN_VERIFIED');
  assert.equal(alert.payload.resolution.breaksCount, 0);
  assert.equal(alert.payload.resolution.complete, true);
  assert.ok(alert.payload.resolvedAt);
});

test('CRON-FISCAL-ALERT-02 keeps fiscal alerts OPEN when the chain audit reproduces a break', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  wixDataMock._seed(C, [{
    _id: 'legacy-fiscal-chain-alert',
    controlType: IC.CONTROL_TYPE.ALERT,
    eventType: 'FISCAL_CHAIN_CORRUPTED',
    status: IC.CONTROL_STATUS.OPEN,
    dedupeKey: 'legacy-fiscal-chain-alert',
    traceId: 'trace-original-fiscal-alert',
    payload: { eventType: 'FISCAL_CHAIN_CORRUPTED', data: { breaksCount: 6 } },
  }]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [
    await makeFiscalHashMovement({
      _id: 'broken-live-movement',
      sequenceNumber: 2,
      previousRecordHash: 'c'.repeat(64),
      hash: 'b'.repeat(64),
    }),
  ]);

  const result = await CR.systemHealthCheck();
  assert.equal(result.fiscalChain, 'INTEGRITY_COMPROMISED');
  assert.equal(result.fiscalAlertResolution.resolved, 0);
  assert.equal(result.fiscalAlertResolution.skipped, true);

  const alert = (wixDataMock._store.get(C) || [])
    .find(row => row._id === 'legacy-fiscal-chain-alert');
  assert.equal(alert.status, IC.CONTROL_STATUS.OPEN);
});


test('CRON-FISCAL-ALERT-03 does not resolve a historical fiscal alert from an empty ledger scan', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  wixDataMock._seed(C, [{
    _id: 'legacy-fiscal-chain-alert',
    controlType: IC.CONTROL_TYPE.ALERT,
    eventType: 'FISCAL_CHAIN_CORRUPTED',
    status: IC.CONTROL_STATUS.OPEN,
    dedupeKey: 'legacy-fiscal-chain-alert',
    traceId: 'trace-original-fiscal-alert',
    payload: { eventType: 'FISCAL_CHAIN_CORRUPTED', data: { breaksCount: 6 } },
  }]);

  const result = await CR.systemHealthCheck();
  assert.equal(result.fiscalChain, 'SUCCESS');
  assert.equal(result.fiscalAlertResolution.resolved, 0);
  assert.equal(result.fiscalAlertResolution.skipped, true);

  const alert = (wixDataMock._store.get(C) || [])
    .find(row => row._id === 'legacy-fiscal-chain-alert');
  assert.equal(alert.status, IC.CONTROL_STATUS.OPEN);
});


test('CRON-FISCAL-ALERT-04 keeps fiscal alerts OPEN when stored movement content does not match its SHA-256 hash', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  wixDataMock._seed(C, [{
    _id: 'legacy-fiscal-chain-alert',
    controlType: IC.CONTROL_TYPE.ALERT,
    eventType: 'FISCAL_CHAIN_CORRUPTED',
    status: IC.CONTROL_STATUS.OPEN,
    dedupeKey: 'legacy-fiscal-chain-alert',
    traceId: 'trace-original-fiscal-alert',
    payload: { eventType: 'FISCAL_CHAIN_CORRUPTED', data: { breaksCount: 6 } },
  }]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [
    await makeFiscalHashMovement({ hash: 'b'.repeat(64) }),
  ]);

  const result = await CR.systemHealthCheck();
  assert.equal(result.fiscalChain, 'INTEGRITY_COMPROMISED');
  assert.equal(result.fiscalAlertResolution.resolved, 0);

  const alert = (wixDataMock._store.get(C) || [])
    .find(row => row._id === 'legacy-fiscal-chain-alert');
  assert.equal(alert.status, IC.CONTROL_STATUS.OPEN);
  const newFiscalAlert = (wixDataMock._store.get(C) || [])
    .find(row => row._id !== 'legacy-fiscal-chain-alert' && row.eventType === 'FISCAL_CHAIN_CORRUPTED');
  assert.ok(newFiscalAlert, 'a content hash mismatch must emit a fiscal integrity alert');
});


test('CRON-FISCAL-ALERT-05 verifies ONLINE EventLog movements with the EventLog payload contract', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  wixDataMock._seed(C, [{
    _id: 'legacy-fiscal-chain-alert',
    controlType: IC.CONTROL_TYPE.ALERT,
    eventType: 'FISCAL_CHAIN_CORRUPTED',
    status: IC.CONTROL_STATUS.OPEN,
    dedupeKey: 'legacy-fiscal-chain-alert',
    traceId: 'trace-original-fiscal-alert',
    payload: { eventType: 'FISCAL_CHAIN_CORRUPTED', data: { breaksCount: 6 } },
  }]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [
    await makeEventLogFiscalHashMovement(),
  ]);

  const result = await CR.systemHealthCheck();
  assert.equal(result.fiscalChain, 'SUCCESS');
  assert.equal(result.fiscalAlertResolution.resolved, 1);

  const alert = (wixDataMock._store.get(C) || [])
    .find(row => row._id === 'legacy-fiscal-chain-alert');
  assert.equal(alert.status, IC.CONTROL_STATUS.RESOLVED);
});


test('CRON-DUAL-RECONCILE-03 keeps a partially canceled dual pair in REPAIR_REQUIRED', async () => {
  wixDataMock._reset();
  const C = IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
  const pairToken = 'pair-partial-cancel';
  const orderId = 'order-partial-cancel';
  const f1Id = '33333333-3333-4333-8333-333333333333';
  const f2Id = '44444444-4444-4444-8444-444444444444';
  const movementId = 'cash-movement-partial-cancel';
  const flagId = 'dual-flag-partial-cancel';
  wixDataMock._seed(C, [{
    _id: flagId,
    controlType: IC.CONTROL_TYPE.SYSTEM_FLAG,
    dedupeKey: 'test:dual-flag-partial-cancel',
    traceId: 'trace-dual-flag-partial-cancel',
    payload: { reason: 'DUAL_BOOKING_CANCELLATION_MISMATCH', status: 'REPAIR_REQUIRED', pairToken },
  }]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.CITAS_F2, [
    { _id: 'f1-canceled', pairToken, bookingType: IC.BOOKING_TYPE.DUAL_F1, bookingId: f1Id,
      orderId, bookingStatus: 'CANCELED', paymentStatus: 'PAID', totalAmount: 45.5, cashMovementId: movementId },
    { _id: 'f2-active', pairToken, bookingType: IC.BOOKING_TYPE.DUAL_F2, bookingId: f2Id,
      orderId, bookingStatus: 'CONFIRMED', paymentStatus: 'PAID', totalAmount: 0, cashMovementId: movementId,
      meta: { linkedF1BookingId: f1Id } },
  ]);
  wixDataMock._seed(IC.BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA, [{
    _id: movementId, transactionId: 'ORDER-' + orderId, orderId,
    totalAmount: 45.5, linkedBookingIds: [f1Id, f2Id],
  }]);
  mocks.sdk['bookings::getBooking'] = async id => ({
    booking: { id, status: id === f1Id ? 'CANCELED' : 'CONFIRMED' },
  });

  const result = await CR.reconcileInconsistentDualPairs();
  const flag = (wixDataMock._store.get(C) || []).find(row => row._id === flagId);
  assert.equal(result.reconciled, 0);
  assert.equal(result.failed, 1);
  assert.equal(flag.payload.status, 'REPAIR_REQUIRED');
  assert.equal(flag.payload.verified, undefined);
  delete mocks.sdk['bookings::getBooking'];
});
