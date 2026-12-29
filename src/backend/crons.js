/*
=============================================================================
MODULE: backend/crons.js
VERSION: v5012-DUAL-PAIR-STRICT-RECONCILIATION
BASE: v5010-TELEMETRY-ATOMIC + correcciones auditoria P0 (jobs huerfanos)
RESPONSIBILITY: 18 jobs declarados en jobs.config (17 operativos +
1 syncSharePointRegistryJob con gate centralizado en runSharePointSync)
y 1 inspector interno no programado (inspectDualRescheduleJournalsReadOnly).
STANDARDS: G10 ASCII Strict. Cero suppressAuth. Cero COLLECTIONS alias.

CORRECCIONES v5012-DUAL-PAIR-STRICT-RECONCILIATION:
DUAL-RECONCILE-01 (P1): reconcileInconsistentDualPairs solo marca RECONCILED
cuando existen exactamente F1+F2, relacion, mismo pedido/estado/importe,
un unico movimiento ORDER vinculado, ambas reservas nativas existen y el
estado de cancelacion nativo coincide con ambas proyecciones CMS. Un F1
cancelado con F2 activo (o estado no verificable) permanece REPAIR_REQUIRED.

CORRECCIONES v5011-CRON-PARITY:
AUDIT-NZ-01 (P0): verifyNightlyZClosing es observacional. Comprueba Z_<dia>
por lectura fuerte y, si falta, emite ALERT deduplicada para cierre manual
autenticado en TPV v3. No crea cierres ni escribe en CajaActual.
AUDIT-FISCAL-RECOVERY-01 (P1): FISCAL_LEDGER solo se recupera mediante
EventLog con payload fiscal original completo y validado. Los registros
legacy o incompletos quedan en revision manual; el cron nunca invoca un
WebMethod TPV dependiente de sesion humana ni crea movimientos nuevos.
AUDIT-WEBHOOK-01 (P0): cleanAuditLogs esta declarado y exportado, pero es
observacional: cuenta candidatos terminales vencidos sin borrarlos. FAILED y
WEBHOOK_EVENT se conservan; WEBHOOK_EVENT es append-only (ADR-05). La
retencion fisica requiere politica aprobada y revision de hooks.
CRON-P2-01 (P1): systemHealthCheck incluye MapaStaff (directorio de personal y
mapeos operativos/fiscales) y TransaccionesTPV, ademas del ledger y agenda.

CORRECCIONES v5010-TELEMETRY-ATOMIC:
CRON-07 (P0): Reemplazo COLLECTIONS por BUSINESS_COLLECTIONS y
OPERATIONAL_COLLECTIONS (internalConfig v12).
CRON-08 (P0): Migración completa a backend/dataAccess. Cero wixData directo.
Cero suppressAuth. Lecturas con consistencyMode:"strong".
CRON-09 (P2): Contadores precisos: solo incrementan tras éxito confirmado.
CRON-10 (P2): Retorno de removed, failed y muestras de errores.
CRON-11 (P1): Nuevo job reconcileUnknownTransactions para reconciliar
transacciones RESULT_UNKNOWN de bookingSaga.
CRON-12 (P1): Nuevo job reconcileInconsistentDualPairs para reconciliar
pares duales marcados como DUAL_INCONSISTENT.
CRON-13 (P1): Nuevo job retryCompletionRequired para reintentar
_completeTransaction en transacciones COMPLETION_RETRY_REQUIRED.
CRON-14 (P2): Eliminación de referencia a COLLECTIONS.ALERTAS_OPERATIVAS
(no existe en internalConfig v12).
CRON-15 (P1): reconcileAbandonedBookingCheckouts cruza cartId de Wix
Abandoned Checkouts con CitasF2 y emite ALERT deduplicada de revision.
No cancela reservas ni modifica pagos: Orders y Bookings no ofrecen una
transaccion atomica entre ambos dominios; cualquier estado desconocido se retiene.

FIXES HEREDADOS v5009-FISCAL-V20.1: CRON-01..CRON-06.
ESTADO DE VALIDACION:
- CRON-PARITY-01: paridad cubierta por suite offline; conservar como gate CI.
- dataAccess: suite offline PASS; Runtime Wix aislado sigue pendiente.
=============================================================================
*/
import { query as dalQuery, getItem as dalGet, insertItem as dalInsert, updateItem as dalUpdate, bulkPatchItems, removeById as dalRemoveById, purgeExpiredControlOperativoItem as dalPurgeExpiredControlOperativoItem } from "backend/dataAccess";
import { bookings, extendedBookings } from "@wix/bookings";
import { abandonedCheckouts, orders } from "@wix/ecom";
import { auth } from "@wix/essentials";
import { assessDualCancellationState } from "backend/booking/dualCancellationState";
import {
BUSINESS_COLLECTIONS,
OPERATIONAL_COLLECTIONS,
CONTROL_TYPE,
CONTROL_STATUS,
COMPENSATION_STATUS,
BOOKING_STATUS,
PAYMENT_STATUS,
BOOKING_FIELDS,
CONCURRENCY,
SDK_CONFIG,
normalizeBookingType,
BOOKING_TYPE,
} from "backend/internalConfig";
import { makeTraceId, _safeTrim, _looksLikeGuid, withTimeout, getUtcDateFromMadridLocal } from "public/mmUtils";
import { readControlPayload } from "backend/data";
import { logger } from "backend/logger";
import { notifyOperationalAlert } from "backend/audit";
import { verifyFiscalHashChainIntegrity } from "backend/cajas.web";
import { registrarEventoEconomico } from "backend/eventLog";
import { _completeTransaction, claimTransaction, cancelBookingElevated, _updateCitaSafe, _getNativeBookingById, _reconcileBookingCompensationByBookingId } from "backend/booking/bookingCore";
import {
    reconcileUnknownTransaction,
    reconcilePaidCitasFromLedgerInternal,
    reconcilePendingCitasPaymentProjectionInternal,
    reconcileConfirmedNativeBookingProjectionInternal,
} from "backend/events";

import { assessDualRescheduleReadState } from "backend/booking/dualRescheduleReconciliation";
import { isOrderEligibleForOriginalSaleRecovery, filterQaSyntheticDispositions } from "backend/compensation/compensationRecoveryCore";
import { runSharePointSync } from "backend/exports/sharePointSync";
import { getPendingTpvSales, latestTpvSession, queryTpvOperationalLedgerRecords } from "backend/tpv/tpvRepository";
import { reconcilePendingTpvSaleInternal } from "backend/tpv/tpvVentas.web";

const log = logger;
const API_TIMEOUT_MS =
SDK_CONFIG.TIMEOUTS.API_MS;
const MAX_COMPENSATION_ATTEMPTS =
Math.max(1, Number(CONCURRENCY?.MAX_COMPENSATION_RETRIES) || 3);
// CRON-P2-01: systemHealthCheck comprueba las colecciones críticas del ledger
// y la agenda. MapaStaff se mantiene como mapeo de identidad para proyecciones
// nativas cuando el evento Wix no aporta resourceId/scheduleId.
// AUDIT-NZ-01 / AUDIT-WEBHOOK-01: unicos controlTypes purgables por
// cleanAuditLogs. WEBHOOK_EVENT es ledger append-only (ADR-05): NUNCA se
// purgea desde el cron, ni aunque llegue a estado terminal.
// [CRON-AUDIT-01] ALERT nace con status OPEN (estado vivo: crons.inserta
// NIGHTLY_Z_CLOSING_MANUAL_REQUIRED y alertas operativas con OPEN). OPEN es
// estado vivo NO purgable. Formas terminales de alerta tras resolucion:
// CLOSED y RESOLVED (ambas registran cierre explicito) -> elegibles para
// purga por retencion junto a COMPENSATION EXECUTED/FAILED.
const PURGABLE_TERMINAL_ALERT_STATUSES = [CONTROL_STATUS.CLOSED, CONTROL_STATUS.RESOLVED];
const AUDIT_RETENTION_DAYS =
Math.max(30, SDK_CONFIG.JOBS.AUDIT_RETENTION_DAYS);

// Reservation idempotency is retained for one replay window after a terminal
// outcome. Never purge in-flight, retryable, or unknown-result transactions.
const IDEMPOTENCY_RETENTION_MS = 24 * 60 * 60 * 1000;

async function _retireControlRows(collection, rows, expectedControlType) {
    const result = { retired: 0, failed: 0, errors: [] };
    const batchSize = 10;
    for (let offset = 0; offset < (rows || []).length; offset += batchSize) {
        const batch = rows.slice(offset, offset + batchSize);
        const outcomes = await Promise.allSettled(batch.map((item) =>
            dalRemoveById(collection, item._id, { expectedControlType })
        ));
        outcomes.forEach((outcome, index) => {
            if (outcome.status === "fulfilled" && outcome.value?.retired === true) {
                result.retired++;
                return;
            }
            result.failed++;
            if (result.errors.length < 10) {
                result.errors.push({
                    id: batch[index]?._id || null,
                    code: outcome.status === "rejected"
                        ? outcome.reason?.code || outcome.reason?.message || "CONTROL_RETIRE_FAILED"
                        : "CONTROL_RETIRE_NOT_CONFIRMED",
                });
            }
        });
    }
    return result;
}


// CRON-08: elevatedGet para reconciliación
const getOrderElevated = auth.elevate(orders.getOrder);
const queryAbandonedCheckoutsElevated = auth.elevate(abandonedCheckouts.queryAbandonedCheckouts);
const searchOrdersElevated = auth.elevate(orders.searchOrders);
const queryExtendedBookingsElevated = auth.elevate(extendedBookings.queryExtendedBookings);
const getBookingElevated = auth.elevate(bookings.getBooking);
const ORDER_RECONCILIATION_PAGE_LIMIT = 100;
const BOOKING_RECONCILIATION_PAGE_LIMIT = 100;
const BOOKING_RECONCILIATION_MAX_PAGES = 5;
const BOOKING_RECONCILIATION_MARKER_PAGE_LIMIT = 500;
const BOOKING_RECONCILIATION_MARKER_MAX_PAGES = 20;
const ORDER_RECONCILIATION_MAX_PAGES = 20;
const ORDER_MARKER_PAGE_LIMIT = 500;
const ORDER_MARKER_MAX_PAGES = 20;
const ABANDONED_CHECKOUT_PAGE_LIMIT = 100;
const ABANDONED_CHECKOUT_MAX_PAGES = 3;
const ABANDONED_CHECKOUT_MAX_MATCHED_PER_RUN = 3;
const ABANDONED_CHECKOUT_API_TIMEOUT_MS = 5000;
const ABANDONED_BOOKING_TTL_MS = 10 * 60 * 1000;
const ORDER_RECONCILIATION_MARKER_TTL_HOURS = 72;

// =============================================================================
// CRON 1: cleanExpiredLocks - hourly per jobs.config
// =============================================================================
/**
* CRON-09/10: contadores precisos. Solo incrementa tras éxito confirmado.
* Retorna removed, failed y muestras de errores.
*/
export async function cleanExpiredLocks() {
    const traceId = makeTraceId("cron-locks");
    const result = { removed: 0, retired: 0, skipped: 0, failed: 0, errors: [] };
    try {
        const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
        const now = new Date();
        const res = await dalQuery(collection)
            .eq("controlType", CONTROL_TYPE.SLOT_LOCK)
            .gt("expiresAt", new Date(0))
            .lt("expiresAt", now)
            .limit(100)
            .find({ consistencyMode: "strong" });
        const retired = await _retireControlRows(collection, res?.items || [], CONTROL_TYPE.SLOT_LOCK);
        Object.assign(result, retired);
        log.info("cleanExpiredLocks completed", { retired: result.retired, failed: result.failed, traceId });
    } catch (err) {
        result.failed++;
        result.errors.push({ code: err?.code || err?.message || "CRON_LOCK_RETIRE_FAILED" });
        log.error("cleanExpiredLocks failed", { error: err?.message, traceId });
    }
    return result;
}

// =============================================================================
// CRON: cleanExpiredRateLimits - hourly per jobs.config
// =============================================================================
/**
 * Purges only expired RATE_LIMIT rows. The server-side condition is repeated
 * on bulkRemove so a row renewed by a concurrent request is not deleted.
 */
export async function cleanExpiredRateLimits() {
    const traceId = makeTraceId("cron-rate-limits");
    const result = { removed: 0, retired: 0, skipped: 0, failed: 0, errors: [] };
    try {
        const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
        const now = new Date();
        const res = await dalQuery(collection)
            .eq("controlType", CONTROL_TYPE.RATE_LIMIT)
            .gt("expiresAt", new Date(0))
            .lt("expiresAt", now)
            .limit(500)
            .find({ consistencyMode: "strong" });
        const retired = await _retireControlRows(collection, res?.items || [], CONTROL_TYPE.RATE_LIMIT);
        Object.assign(result, retired);
        log.info("cleanExpiredRateLimits completed", { retired: result.retired, failed: result.failed, traceId });
    } catch (err) {
        result.failed++;
        result.errors.push({ code: err?.code || err?.message || "CRON_RATE_LIMIT_RETIRE_FAILED" });
        log.error("cleanExpiredRateLimits failed", { error: err?.message, traceId });
    }
    return result;
}

// =============================================================================
// CRON: cleanExpiredDisplayTokens - hourly per jobs.config
// =============================================================================
/**
 * Removes expired one-time display tokens. Only DISPLAY_TOKEN rows with an
 * expired expiresAt are eligible; reservation transactions and webhook ledger
 * rows are deliberately excluded.
 */
export async function cleanExpiredDisplayTokens() {
    const traceId = makeTraceId("cron-display-tokens");
    const result = { removed: 0, retired: 0, skipped: 0, failed: 0, errors: [] };
    try {
        const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
        const now = new Date();
        const res = await dalQuery(collection)
            .eq("controlType", CONTROL_TYPE.DISPLAY_TOKEN)
            .eq("status", "ACTIVE")
            .gt("expiresAt", new Date(0))
            .lt("expiresAt", now)
            .limit(500)
            .find({ consistencyMode: "strong" });
        const retired = await _retireControlRows(collection, res?.items || [], CONTROL_TYPE.DISPLAY_TOKEN);
        Object.assign(result, retired);
        log.info("cleanExpiredDisplayTokens completed", { retired: result.retired, failed: result.failed, traceId });
    } catch (err) {
        result.failed++;
        result.errors.push({ code: err?.code || err?.message || "CRON_DISPLAY_TOKEN_RETIRE_FAILED" });
        log.error("cleanExpiredDisplayTokens failed", { error: err?.message, traceId });
    }
    return result;
}

// =============================================================================
// CRON 2: cleanupExpiredDualCache - 20 * * * *
// =============================================================================
/**
* CRON-09/10: contadores precisos. Solo incrementa tras éxito confirmado.
*/
export async function cleanupExpiredDualCache() {
    const traceId = makeTraceId("cron-dual-cache");
    const result = { removed: 0, retired: 0, skipped: 0, failed: 0, errors: [] };
    try {
        const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
        const batchSize = Math.max(1, Math.min(SDK_CONFIG.JOBS.DUAL_CACHE_CLEANUP_LIMIT, 500));
        for (let batch = 0; batch < 10; batch++) {
            const res = await dalQuery(collection)
                .eq("controlType", CONTROL_TYPE.DUAL_CACHE)
                .gt("expiresAt", new Date(0))
                .lt("expiresAt", new Date())
                .limit(batchSize)
                .find({ consistencyMode: "strong" });
            const rows = res?.items || [];
            if (!rows.length) break;
            const retired = await _retireControlRows(collection, rows, CONTROL_TYPE.DUAL_CACHE);
            result.retired += retired.retired;
            result.failed += retired.failed;
            if (result.errors.length < 10) {
                result.errors.push(...retired.errors.slice(0, 10 - result.errors.length));
            }
            if (retired.retired === 0) break;
        }
        log.info("cleanupExpiredDualCache completed", { retired: result.retired, failed: result.failed, traceId });
    } catch (err) {
        result.failed++;
        result.errors.push({ code: err?.code || err?.message || "CRON_DUAL_CACHE_RETIRE_FAILED" });
        log.error("cleanupExpiredDualCache failed", { error: err?.message, traceId });
    }
    return result;
}

// =============================================================================
// CRON 3: runPendingCompensationsJob - 30 * * * *
// =============================================================================
async function _runOneCompensation(comp, traceId) {
const payload = readControlPayload(comp);
const kind = _safeTrim(payload.compensationKind || payload.kind || comp?.kind).toUpperCase();
const bookingId = _safeTrim(payload.bookingId || comp?.bookingId);

// CajaActual es una proyeccion incremental, no una fuente contable.
// Reaplicar el movimiento podria duplicar el saldo; hasta disponer de una
// reconciliacion canonica con control de concurrencia, se deriva a revision
// manual y se excluye de los reintentos automaticos.
if (kind === "RESYNC_CAJA_BALANCE") {
return {
ok: false,
manualReconciliationRequired: true,
action: kind,
reason: "CajaActual requiere conciliacion contra MovimientosCaja; no aplicar incrementos automaticamente",
};
}

if (kind === "CANCEL_BOOKING") {
 if (!bookingId || !_looksLikeGuid(bookingId)) {
 throw new Error("CANCEL_BOOKING requires a valid bookingId GUID");
 }

 // The queued revision is diagnostic only. Read the current native booking
 // immediately before cancellation to avoid stale-revision INVALID_REVISION.
 const nativeBooking = await _getNativeBookingById(bookingId, traceId, "cron:getBookingForCompensation");
 const nativeBookingId = _safeTrim(nativeBooking?.id || nativeBooking?._id);
 if (nativeBookingId !== bookingId) {
 throw new Error("CANCEL_BOOKING native booking not found or identity mismatch");
 }

 const nativeStatus = _safeTrim(nativeBooking?.status || "").toUpperCase();
 if (nativeStatus !== "CANCELED") {
 const currentRevision = Number(nativeBooking?.revision);
 if (!Number.isInteger(currentRevision) || currentRevision < 1) {
 throw new Error("CANCEL_BOOKING current native revision unavailable; manual reconciliation required");
 }
 let cancellationError = null;
 try {
 await withTimeout(
 () =>
 cancelBookingElevated(bookingId, {
 revision: String(currentRevision),
 // CRON-08: auth.elevate ya eleva; no suppressAuth.
 }),
 API_TIMEOUT_MS,
 "cron:cancelBookingCompensation"
 );
 } catch (error) {
 // Wix may persist the cancellation and then fail while decoding the SDK
 // response (for example an undefined __type). Treat the writer outcome as
 // uncertain until a fresh native Reader V2 read proves the final status.
 cancellationError = error;
 log.warn("runPendingCompensationsJob: cancel writer returned an ambiguous result; verifying native state", {
 bookingId,
 error: error?.message || String(error),
 traceId,
 });
 }
 const verifiedBooking = await _getNativeBookingById(bookingId, traceId, "cron:verifyBookingCompensation");
 if (_safeTrim(verifiedBooking?.status || "").toUpperCase() !== "CANCELED") {
 if (cancellationError) throw cancellationError;
 throw new Error("NATIVE_CANCELLATION_NOT_CONFIRMED: Wix booking status is not CANCELED");
 }
 }

 const projectionUpdate = await _updateCitaSafe(
 bookingId,
 (cita) => {
 let meta = cita?.meta;
 if (typeof meta === "string") {
 try { meta = JSON.parse(meta); } catch (_) { meta = {}; }
 }
 if (!meta || typeof meta !== "object" || Array.isArray(meta)) meta = {};
 return {
 ...cita,
 bookingStatus: BOOKING_STATUS.CANCELED,
 meta: {
 ...meta,
 compensated: true,
 compensatedAt: new Date().toISOString(),
 compensationNativeStatus: "CANCELED",
 },
 };
 },
 traceId,
 "cron_compensate_cita"
 );
 if (!projectionUpdate?.updated && projectionUpdate?.reason !== "NOT_FOUND") {
 throw new Error("CITA_COMPENSATION_PROJECTION_PENDING: native booking canceled but CitasF2 update not confirmed");
 }

 const transactionReconciliation = await _reconcileBookingCompensationByBookingId(
 bookingId,
 traceId,
 { compensationId: String(comp?._id || ""), pairToken: _safeTrim(payload.pairToken || comp?.pairToken), phase: _safeTrim(payload.phase || comp?.phase) || "UNKNOWN" }
 );
 if (!transactionReconciliation?.ok) {
 throw new Error("BOOKING_TRANSACTION_RECONCILIATION_PENDING: " + String(transactionReconciliation?.reason || "UNKNOWN"));
 }

 return {
 ok: true,
 action: "CANCEL_BOOKING",
 bookingId,
 alreadyCanceled: nativeStatus === "CANCELED",
 transactionCompensated: transactionReconciliation.transactionCompensated === true,
 transactionRepairRequired: transactionReconciliation.transactionCompensated !== true,
 };
}

if (kind === "FISCAL_LEDGER" || kind === "RESYNC_LEDGER_ACCOUNTING") {
try {
const transactionId = _safeTrim(payload.transactionId || comp?.transactionId);
const recoveryProcessor = _safeTrim(payload.recoveryProcessor).toUpperCase();
const origin = _safeTrim(payload.origin).toUpperCase();

// Booking-cancellation rectifications must be replayed by the same fiscal
// writer and with the exact immutable request. Old queue rows lack this
// contract and are routed to manual reconciliation, never reinterpreted as
// ordinary positive cashier payments.
if (origin === "WIX_BOOKINGS_CANCEL_WEBHOOK" && recoveryProcessor !== "EVENT_LOG") {
return {
ok: false,
manualReconciliationRequired: true,
action: kind,
reason: "Legacy cancellation recovery lacks the original rectification payload; manual fiscal reconciliation required",
};
}
if (origin === "WIX_ECOM_PAYMENT_WEBHOOK" && recoveryProcessor !== "EVENT_LOG_ORDER") {
return {
ok: false,
manualReconciliationRequired: true,
action: kind,
reason: "Legacy paid-order recovery lacks the original fiscal payload; manual fiscal reconciliation required",
};
}

if (recoveryProcessor === "EVENT_LOG_ORDER") {
const fiscalPayload = payload.fiscalPayload;
const amount = Number(fiscalPayload?.totalAmount);
const taxBase = Number(fiscalPayload?.taxBase);
const taxAmount = Number(fiscalPayload?.taxAmount);
const taxRate = Number(fiscalPayload?.tipoImpositivo);
const issueDate = _safeTrim(fiscalPayload?.fechaExpedicionFactura);
const linkedBookingIds = fiscalPayload?.linkedBookingIds;
const validOrderPayload = fiscalPayload &&
typeof fiscalPayload === "object" &&
!Array.isArray(fiscalPayload) &&
fiscalPayload.eventType === "VENTA_LINEA" &&
fiscalPayload.movementType === "VENTA_ONLINE" &&
fiscalPayload.paymentMethod === "WIX_PAYMENTS" &&
fiscalPayload.sourceChannelType === "WEB" &&
["F1", "F2"].includes(fiscalPayload.tipoFactura) &&
payload.recoveryScope === "BOOKINGS_ONLY" &&
Number.isFinite(amount) && amount > 0 &&
Number.isFinite(taxBase) && taxBase >= 0 &&
Number.isFinite(taxAmount) && taxAmount >= 0 &&
Number.isFinite(taxRate) && taxRate >= 0 &&
/^\d{4}-\d{2}-\d{2}$/.test(issueDate) &&
_safeTrim(fiscalPayload.nifEmisor) &&
_safeTrim(fiscalPayload.issuerLegalName) &&
Array.isArray(fiscalPayload.breakdown) && fiscalPayload.breakdown.length > 0 &&
_safeTrim(fiscalPayload.transactionId) === transactionId &&
_safeTrim(fiscalPayload.orderId) &&
transactionId === `ORDER-${_safeTrim(fiscalPayload.orderId)}` &&
Array.isArray(linkedBookingIds) &&
linkedBookingIds.length > 0 &&
linkedBookingIds.every(_looksLikeGuid);
if (!validOrderPayload) {
return {
ok: false,
manualReconciliationRequired: true,
action: kind,
reason: "Paid-order recovery payload is incomplete or contains unsupported order composition",
};
}

const orderResponse = await withTimeout(
() => getOrderElevated(fiscalPayload.orderId),
API_TIMEOUT_MS,
"cron:getOrderForFiscalRecovery"
);
const currentOrder = orderResponse?.order || orderResponse;
if (_safeTrim(currentOrder?.id || currentOrder?._id) !== _safeTrim(fiscalPayload.orderId)) {
return {
ok: false,
manualReconciliationRequired: true,
action: kind,
reason: "Authoritative Wix order could not be verified before original-sale fiscal recovery",
};
}
const nativeChannelType = _safeTrim(currentOrder?.channelInfo?.type).toUpperCase();
if (nativeChannelType !== "WEB") {
return {
ok: false,
manualReconciliationRequired: true,
action: kind,
reason: `Authoritative Wix order channel is ${nativeChannelType || "UNVERIFIED"}; only WEB orders are eligible for automatic EventLog recovery`,
};
}
if (!isOrderEligibleForOriginalSaleRecovery(currentOrder.paymentStatus)) {
return {
ok: false,
manualReconciliationRequired: true,
action: kind,
reason: "Wix order is no longer in a paid state; original sale and refund rectification require ordered manual reconciliation",
};
}

const result = await withTimeout(
() => registrarEventoEconomico({ ...fiscalPayload, traceId }),
API_TIMEOUT_MS * 2,
"cron:eventLogPaidOrderRecovery"
);
if (result?.status !== "SUCCESS") {
throw new Error(
(result && result.error && result.error.message) ||
"PAID_ORDER_FISCAL_RECOVERY_NOT_CONFIRMED"
);
}
await withTimeout(
() => reconcilePaidCitasFromLedgerInternal({
orderId: fiscalPayload.orderId,
transactionId,
cashMovementId: null,
}, traceId),
API_TIMEOUT_MS * 2,
"cron:paidOrderBookingProjectionRecovery"
);
return { ok: true, action: kind, transactionId, recoveryProcessor };
}

if (recoveryProcessor === "EVENT_LOG") {
const fiscalPayload = payload.fiscalPayload;
const amount = Number(fiscalPayload?.totalAmount);
const validRectification = fiscalPayload &&
typeof fiscalPayload === "object" &&
!Array.isArray(fiscalPayload) &&
fiscalPayload.eventType === "RECTIFICATIVA" &&
fiscalPayload.movementType === "REEMBOLSO" &&
fiscalPayload.tipoFactura === "R1" &&
_safeTrim(fiscalPayload.previousInvoiceId) &&
Number.isFinite(amount) && amount < 0 &&
_safeTrim(fiscalPayload.transactionId) === transactionId &&
Array.isArray(fiscalPayload.linkedBookingIds) &&
fiscalPayload.linkedBookingIds.length > 0;
if (!validRectification) {
return {
ok: false,
manualReconciliationRequired: true,
action: kind,
reason: "Fiscal rectification recovery payload is incomplete or inconsistent; automatic replay blocked",
};
}
const result = await withTimeout(
() => registrarEventoEconomico({ ...fiscalPayload, traceId }),
API_TIMEOUT_MS * 2,
"cron:eventLogFiscalRectificationRecovery"
);
if (result?.status === "SUCCESS") {
return { ok: true, action: kind, transactionId, recoveryProcessor };
}
throw new Error(
(result && result.error && result.error.message) ||
"FISCAL_RECTIFICATION_RECOVERY_NOT_CONFIRMED"
);
}

// No cron path may impersonate a human cashier. Generic legacy rows do not
// carry the immutable fiscal request required by EventLog, so they are
// terminally routed to manual review without creating a new fiscal movement.
return {
ok: false,
status: "MANUAL_RECONCILIATION_REQUIRED",
manualReconciliationRequired: true,
action: kind,
reason: "FISCAL_RECOVERY_PROCESSOR_UNSUPPORTED_OR_PAYLOAD_INCOMPLETE",
};
} catch (err) {
throw err;
}
}

throw new Error(`Unsupported compensation kind: ${kind || "UNKNOWN"}`);
}

/**
* CRON-09/10: contadores precisos. Solo incrementa tras éxito confirmado.
* CRON-14: eliminada referencia a COLLECTIONS.ALERTAS_OPERATIVAS.
*/
async function _recoverPendingCitasPaymentProjections(batchSize, traceId) {
    const summary = { recovered: 0, failed: 0, manualRequired: 0, skipped: 0, errors: [] };
    const pending = await dalQuery(BUSINESS_COLLECTIONS.CITAS_F2)
        .eq(BOOKING_FIELDS.PAYMENT_STATUS, PAYMENT_STATUS.PENDING_LEDGER)
        .ascending("_createdDate")
        .limit(batchSize)
        .find({ consistencyMode: "strong" });
    const rows = Array.isArray(pending?.items) ? pending.items : [];
    const orderIds = new Set();
    for (const row of rows) {
        const orderId = _safeTrim(row?.[BOOKING_FIELDS.ORDER_ID]);
        if (!orderId) {
            summary.manualRequired++;
            if (summary.errors.length < 10) {
                summary.errors.push({ bookingId: row?.[BOOKING_FIELDS.BOOKING_ID] || null, error: "CITAS_PENDING_LEDGER_ORDER_ID_MISSING" });
            }
            continue;
        }
        orderIds.add(orderId);
    }

    for (const orderId of orderIds) {
        try {
            const outcome = await withTimeout(
                () => reconcilePendingCitasPaymentProjectionInternal(orderId, traceId),
                API_TIMEOUT_MS * 2,
                "cron:citasPaymentProjectionRecovery"
            );
            if (outcome?.skipped) {
                summary.skipped++;
            } else if (outcome?.fiscalLedgerStatus === "MANUAL_REVIEW_REQUIRED") {
                summary.manualRequired++;
                summary.recovered++;
            } else {
                summary.recovered++;
            }
        } catch (error) {
            summary.failed++;
            if (summary.errors.length < 10) {
                summary.errors.push({
                    orderId,
                    error: String(error?.message || "CITAS_PAYMENT_PROJECTION_RECOVERY_FAILED").slice(0, 240),
                });
            }
        }
    }
    return summary;
}

async function _recoverPendingPaymentStateAlerts(batchSize, traceId) {
    const summary = { recovered: 0, failed: 0, manualRequired: 0, errors: [] };
    const alerts = await dalQuery(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO)
        .eq("controlType", CONTROL_TYPE.ALERT)
        .eq("eventType", "PAYMENT_STATE_UPDATE_REQUIRED")
        .eq("status", CONTROL_STATUS.OPEN)
        .ascending("_createdDate")
        .limit(batchSize)
        .find({ consistencyMode: "strong" });

    for (const alert of alerts?.items || []) {
        const payload = readControlPayload(alert);
        const data = payload?.data || {};
        const attempts = Number(payload?.recoveryAttempts) || 0;
        try {
            const recovered = await withTimeout(
                () => reconcilePaidCitasFromLedgerInternal(data, traceId),
                API_TIMEOUT_MS * 2,
                "cron:paymentStateRecovery"
            );
            const resolvedPayload = {
                ...payload,
                recoveryAttempts: attempts + 1,
                resolvedAt: new Date().toISOString(),
                recoveryResult: {
                    transactionId: recovered.transactionId,
                    cashMovementId: recovered.cashMovementId,
                    updatedCount: recovered.updatedCount,
                },
                lastRecoveryError: null,
            };
            await dalUpdate(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, {
                ...alert,
                status: CONTROL_STATUS.RESOLVED,
                payload: resolvedPayload,
            });
            summary.recovered++;
        } catch (error) {
            const nextAttempts = attempts + 1;
            const manualRequired = nextAttempts >= 5;
            const failedPayload = {
                ...payload,
                recoveryAttempts: nextAttempts,
                lastRecoveryAt: new Date().toISOString(),
                lastRecoveryError: String(error?.message || "UNKNOWN").slice(0, 240),
                ...(manualRequired ? { manualReconciliationRequired: true } : {}),
            };
            await dalUpdate(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, {
                ...alert,
                status: manualRequired ? CONTROL_STATUS.FAILED : CONTROL_STATUS.OPEN,
                payload: failedPayload,
            }).catch((updateError) => {
                log.error("payment state recovery alert update failed", {
                    alertId: alert?._id,
                    error: updateError?.message,
                    traceId,
                });
            });
            if (manualRequired) summary.manualRequired++;
            else summary.failed++;
            if (summary.errors.length < 10) {
                summary.errors.push({ alertId: alert?._id, error: error?.message || "UNKNOWN" });
            }
        }
    }
    return summary;
}

export async function reconcileCompletedBookingCompensations() {
    const traceId = makeTraceId("cron-completed-comp-reconcile");
    const result = { scanned: 0, reconciled: 0, repairRequired: 0, failed: 0, skipped: 0, errors: [] };
    try {
        const batchSize = Math.max(
            1,
            Math.min(Number(SDK_CONFIG.JOBS.FISCAL_RECOVERY_BATCH_SIZE) || 50, 100)
        );
        const completedStatuses = ["COMPLETED", COMPENSATION_STATUS.EXECUTED];
        const queryResults = await Promise.all(completedStatuses.map((status) =>
            dalQuery(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO)
                .eq("controlType", CONTROL_TYPE.COMPENSATION)
                .eq("status", status)
                .ascending("_updatedDate")
                .limit(batchSize)
                .find({ consistencyMode: "strong" })
        ));
        const seenIds = new Set();
        const rows = queryResults
            .flatMap((queryResult) => queryResult?.items || [])
            .filter((item) => {
                if (!item?._id || seenIds.has(item._id)) return false;
                seenIds.add(item._id);
                return true;
            })
            .sort((left, right) =>
                new Date(left?._updatedDate || 0).getTime() -
                new Date(right?._updatedDate || 0).getTime()
            )
            .slice(0, batchSize);
        result.scanned = rows.length;

        for (const comp of rows) {
            const payload = readControlPayload(comp);
            const kind = _safeTrim(payload.compensationKind || payload.kind || comp?.kind).toUpperCase();
            const bookingId = _safeTrim(payload.bookingId || comp?.bookingId);
            if (
                kind !== "CANCEL_BOOKING" ||
                !["COMPLETED", COMPENSATION_STATUS.EXECUTED].includes(payload.compensationStatus) ||
                payload.transactionReconciledAt
            ) {
                result.skipped++;
                continue;
            }
            if (!_looksLikeGuid(bookingId)) {
                result.failed++;
                if (result.errors.length < 10) result.errors.push({ compensationId: comp._id, reason: "INVALID_BOOKING_ID" });
                continue;
            }

            try {
                const outcome = await _reconcileBookingCompensationByBookingId(
                    bookingId,
                    traceId,
                    {
                        compensationId: String(comp._id || ""),
                        pairToken: _safeTrim(payload.pairToken || comp?.pairToken),
                        phase: _safeTrim(payload.phase || comp?.phase),
                    }
                );
                if (!outcome?.ok) {
                    throw new Error(outcome?.reason || "BOOKING_TRANSACTION_RECONCILIATION_FAILED");
                }

                const terminalStatus = outcome.transactionCompensated === true
                    ? "COMPENSATED"
                    : outcome.repairStatePersisted === true
                        ? "REPAIR_REQUIRED"
                        : "";
                if (!terminalStatus) {
                    throw new Error("BOOKING_TRANSACTION_RECONCILIATION_NOT_TERMINAL");
                }

                const updatedPayload = {
                    ...payload,
                    transactionReconciliationStatus: terminalStatus,
                    transactionReconciledAt: new Date().toISOString(),
                    transactionReconciliationReason: outcome.reason || null,
                };
                await dalUpdate(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, {
                    ...comp,
                    payload: updatedPayload,
                    _updatedDate: new Date(),
                });
                if (terminalStatus === "COMPENSATED") result.reconciled++;
                else result.repairRequired++;
            } catch (error) {
                result.failed++;
                if (result.errors.length < 10) {
                    result.errors.push({
                        compensationId: comp._id,
                        bookingId,
                        reason: error?.message || "UNKNOWN",
                    });
                }
            }
        }
    } catch (error) {
        result.failed++;
        result.errors.push({ query: "completed-booking-compensations", reason: error?.message || "UNKNOWN" });
    }

    log.info("reconcileCompletedBookingCompensations completed", { ...result, traceId });
    return result;
}

export async function runPendingCompensationsJob() {
const traceId = makeTraceId("cron-comp");
const result = {
paymentStatesRecovered: 0,
paymentStatesFailed: 0,
paymentStatesManualRequired: 0,
citasPaymentProjectionsRecovered: 0,
citasPaymentProjectionsFailed: 0,
citasPaymentProjectionsManualRequired: 0,
processed: 0,
failed: 0,
manualRequired: 0,
qaSyntheticDispositionsSkipped: 0,
errors: [],
};

try {
const batchSize =
SDK_CONFIG.JOBS.FISCAL_RECOVERY_BATCH_SIZE;
const statuses = ["PENDING", "RETRYING", "PENDING_RECOVERY"];

const paymentStateRecovery = await _recoverPendingPaymentStateAlerts(batchSize, traceId);
result.paymentStatesRecovered = paymentStateRecovery.recovered;
result.paymentStatesFailed = paymentStateRecovery.failed;
result.paymentStatesManualRequired = paymentStateRecovery.manualRequired;
if (paymentStateRecovery.errors.length) {
result.errors.push(...paymentStateRecovery.errors.slice(0, 10));
}

const citasProjectionRecovery = await _recoverPendingCitasPaymentProjections(batchSize, traceId);
result.citasPaymentProjectionsRecovered = citasProjectionRecovery.recovered;
result.citasPaymentProjectionsFailed = citasProjectionRecovery.failed;
result.citasPaymentProjectionsManualRequired = citasProjectionRecovery.manualRequired;
if (citasProjectionRecovery.errors.length) {
result.errors.push(...citasProjectionRecovery.errors.slice(0, 10));
}

const queryResults = await Promise.all(
statuses.map((status) =>
dalQuery(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO)
.eq("controlType", CONTROL_TYPE.COMPENSATION)
.eq("status", status)
.lt("attempts", MAX_COMPENSATION_ATTEMPTS)
.limit(batchSize)
.find({ consistencyMode: "strong" })
)
);

const seenIds = new Set();
const compensationItems = queryResults
.flatMap((res) => res?.items || [])
.filter((item) => {
if (!item?._id || seenIds.has(item._id)) return false;
seenIds.add(item._id);
return true;
})
.sort((a, b) =>
new Date(a?._createdDate || 0).getTime() -
new Date(b?._createdDate || 0).getTime()
)
.slice(0, batchSize);

const dispositionQuery = await dalQuery(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO)
.eq("controlType", CONTROL_TYPE.TPV_AUDIT_EVENT)
.eq("eventType", "QA_SYNTHETIC_DISPOSITION")
.limit(1000)
.find({ consistencyMode: "strong" });
if (typeof dispositionQuery?.hasNext === "function" && dispositionQuery.hasNext()) {
    throw new Error("QA_SYNTHETIC_DISPOSITION_SCAN_INCOMPLETE");
}
const dispositionRows = Array.isArray(dispositionQuery?.items) ? dispositionQuery.items : [];
const dispositionFilter = filterQaSyntheticDispositions(compensationItems, dispositionRows);
result.qaSyntheticDispositionsSkipped = dispositionFilter.excluded.length;
const replayableCompensations = dispositionFilter.eligible;

for (const comp of replayableCompensations) {
try {
const payload = readControlPayload(comp);
const outcome = await _runOneCompensation(comp, traceId);
if (outcome?.manualReconciliationRequired === true || outcome?.status === "MANUAL_RECONCILIATION_REQUIRED") {
payload.status = "MANUAL_RECONCILIATION_REQUIRED";
payload.compensationStatus = "MANUAL_RECONCILIATION_REQUIRED";
payload.lastError = outcome.reason || "Manual reconciliation required";
payload._updatedDate = new Date();
await dalUpdate(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, {
...comp,
status: "MANUAL_RECONCILIATION_REQUIRED",
attempts: Number(payload.attempts || comp.attempts || 0),
payload,
});
let alert = null;
try {
    alert = await notifyOperationalAlert({
    alertType: "FISCAL_COMPENSATION_MANUAL_REVIEW_REQUIRED",
    severity: "CRITICAL",
    message: "La compensacion fiscal requiere conciliacion manual; no se ha creado ningun movimiento nuevo.",
    data: {
    compensationId: String(comp?._id || ""),
    compensationKind: String(payload.compensationKind || payload.kind || ""),
    recoveryProcessor: String(payload.recoveryProcessor || "UNSPECIFIED"),
    origin: String(payload.origin || "UNSPECIFIED"),
    outcome: "MANUAL_RECONCILIATION_REQUIRED",
    },
    traceId,
    entityId: String(comp?._id || "fiscal-compensation"),
    source: "backend/crons.js",
    dedupeKey: "FISCAL_COMPENSATION_MANUAL_REVIEW_" + String(comp?._id || traceId),
    });
} catch (alertError) {
    log.error("runPendingCompensationsJob: manual review alert persistence failed", {
        compId: comp._id,
        code: alertError?.code || "MANUAL_REVIEW_ALERT_FAILED",
        traceId,
    });
}
if (alert?.failed) {
log.error("runPendingCompensationsJob: manual review alert persistence failed", {
compId: comp._id,
traceId,
});
}
result.manualRequired++;
log.error("runPendingCompensationsJob: manual reconciliation required", {
compId: comp._id,
kind: payload.compensationKind || payload.kind,
reason: payload.lastError,
traceId,
alertId: alert?.id || null,
});
continue;
}
payload.status = COMPENSATION_STATUS.EXECUTED;
payload.compensationStatus = COMPENSATION_STATUS.EXECUTED;
payload.lastError = null;
payload._updatedDate = new Date();
await dalUpdate(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, {
...comp,
status: COMPENSATION_STATUS.EXECUTED,
attempts: Number(payload.attempts || comp.attempts || 0),
payload,
});
result.processed++;
} catch (compErr) {
const payload = readControlPayload(comp);
const attempts = Number(payload.attempts ?? comp.attempts ?? 0) + 1;
payload.attempts = attempts;
payload.lastError = compErr?.message || "UNKNOWN";
payload.status =
attempts >= MAX_COMPENSATION_ATTEMPTS ? "FAILED" : "RETRYING";
payload.compensationStatus = payload.status;
payload._updatedDate = new Date();

try {
await dalUpdate(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, {
...comp,
status: payload.status,
attempts,
payload,
});
} catch (updateError) {
log.error("runPendingCompensationsJob: update failed", {
compId: comp._id,
error: updateError?.message,
traceId,
});
}

result.failed++;
if (result.errors.length < 10) {
result.errors.push({
compId: comp._id,
error: compErr?.message || "UNKNOWN",
});
}

// CRON-14: eliminada inserción en COLLECTIONS.ALERTAS_OPERATIVAS
// (no existe en internalConfig v12). Solo log.
if (payload.status === "FAILED") {
log.error("CRON-14: compensation failed permanently", {
compId: comp._id,
kind: payload.compensationKind || payload.kind,
error: payload.lastError,
traceId,
});
}
}
}

log.info("runPendingCompensationsJob completed", {
paymentStatesRecovered: result.paymentStatesRecovered,
paymentStatesFailed: result.paymentStatesFailed,
paymentStatesManualRequired: result.paymentStatesManualRequired,
processed: result.processed,
failed: result.failed,
manualRequired: result.manualRequired,
qaSyntheticDispositionsSkipped: result.qaSyntheticDispositionsSkipped,
traceId,
});
} catch (err) {
log.error("runPendingCompensationsJob failed", {
error: err?.message,
traceId,
});
result.errors.push({ query: "main", error: err?.message });
}

return result;
}

// =============================================================================
// CRON 4: cleanExpiredDaysCache - 0 1 * * *
// =============================================================================
/**
* CRON-09/10: contadores precisos. Solo incrementa tras éxito confirmado.
*/
export async function cleanExpiredDaysCache() {
    const traceId = makeTraceId("cron-days-cache");
    const result = { removed: 0, retired: 0, skipped: 0, failed: 0, errors: [] };
    try {
        const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
        const batchSize = Math.max(1, Math.min(SDK_CONFIG.JOBS.DAYS_CACHE_CLEANUP_LIMIT, 500));
        for (let batch = 0; batch < 10; batch++) {
            const res = await dalQuery(collection)
                .eq("controlType", CONTROL_TYPE.DAYS_CACHE)
                .gt("expiresAt", new Date(0))
                .lt("expiresAt", new Date())
                .ascending("expiresAt")
                .limit(batchSize)
                .find({ consistencyMode: "strong" });
            const rows = res?.items || [];
            if (!rows.length) break;
            const retired = await _retireControlRows(collection, rows, CONTROL_TYPE.DAYS_CACHE);
            result.retired += retired.retired;
            result.failed += retired.failed;
            if (result.errors.length < 10) {
                result.errors.push(...retired.errors.slice(0, 10 - result.errors.length));
            }
            if (retired.retired === 0) break;
        }
        log.info("cleanExpiredDaysCache completed", {
            retired: result.retired, failed: result.failed, traceId,
        });
    } catch (err) {
        result.failed++;
        result.errors.push({ code: err?.code || err?.message || "CRON_DAYS_CACHE_RETIRE_FAILED" });
        log.error("cleanExpiredDaysCache failed", { error: err?.message, traceId });
    }
    return result;
}

// Resolve only stale fiscal-chain alerts after a complete, successful re-audit.
// A partial scan, error, or any reproduced break must leave every alert OPEN.
async function _resolveVerifiedFiscalChainAlerts(chainResult, traceId) {
    const audit = chainResult?.data;
    if (
        chainResult?.status !== "SUCCESS" ||
        audit?.complete !== true ||
        audit?.hasMore !== false ||
        audit?.breaksCount !== 0 ||
        audit?.hashContentComplete !== true ||
        !Number.isFinite(Number(audit?.checked)) ||
        Number(audit.checked) < 1 ||
        Number(audit.hashesVerified) !== Number(audit.checked)
    ) {
        return { resolved: 0, failed: 0, skipped: true, reason: "FISCAL_AUDIT_NOT_COMPLETE_CLEAN_AND_NONEMPTY" };
    }

    const response = await dalQuery(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO)
        .eq("controlType", CONTROL_TYPE.ALERT)
        .eq("eventType", "FISCAL_CHAIN_CORRUPTED")
        .eq("status", CONTROL_STATUS.OPEN)
        .limit(100)
        .find({ consistencyMode: "strong" });
    const alerts = response?.items || [];
    const totalCount = Number(response?.totalCount ?? alerts.length);
    if (totalCount > alerts.length) {
        return { resolved: 0, failed: 0, skipped: true, reason: "FISCAL_ALERT_SCAN_LIMIT_REACHED" };
    }

    const resolvedAt = new Date().toISOString();
    let resolved = 0;
    let failed = 0;
    for (const alert of alerts) {
        if (
            alert?.controlType !== CONTROL_TYPE.ALERT ||
            alert?.eventType !== "FISCAL_CHAIN_CORRUPTED" ||
            alert?.status !== CONTROL_STATUS.OPEN ||
            !alert?._id
        ) continue;

        try {
            const payload = readControlPayload(alert);
            await dalUpdate(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, {
                ...alert,
                status: CONTROL_STATUS.RESOLVED,
                payload: {
                    ...payload,
                    resolvedAt,
                    resolution: {
                        eventType: "FISCAL_CHAIN_VERIFIED",
                        traceId,
                        checked: Number(audit.checked) || 0,
                        breaksCount: 0,
                        complete: true,
                    },
                },
            });
            resolved++;
        } catch (error) {
            failed++;
            log.error("systemHealthCheck fiscal alert resolution failed", {
                alertId: alert._id,
                traceId,
                error: error?.message || "UNKNOWN",
            });
        }
    }
    return { resolved, failed, skipped: false };
}

// =============================================================================
// CRON 6: systemHealthCheck - 0 7 * * *
// =============================================================================
/**
* CRON-14: no usa colecciones legacy de alertas.
* Registra issues y resuelve alertas fiscales historicas solo tras una
* auditoria completa, limpia y con al menos un movimiento genuino verificado.
*/
export async function systemHealthCheck() {
const traceId = makeTraceId("cron-health");
const result = {
timestamp: new Date().toISOString(),
collections: {},
fiscalChain: null,
secrets: {},
issues: [],
};

try {
// MapaStaff conserva datos fiscales/negocio y mapeos opcionales de personal;
// ya no participa en la autorización del TPV, que aplica Wix Permissions.SiteMember.
const criticalCols = [
BUSINESS_COLLECTIONS.MAPA_STAFF,
BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
BUSINESS_COLLECTIONS.CITAS_F2,
BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z,
OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
];

for (const col of criticalCols) {
try {
const count = await dalQuery(col).limit(1).count({ consistencyMode: "strong" });
result.collections[col] = { accessible: true, count };
} catch (err) {
result.collections[col] = { accessible: false, count: 0 };
result.issues.push({
type: "COLLECTION_INACCESSIBLE",
collection: col,
error: err?.message,
});
}
}

try {
const chainResult = await verifyFiscalHashChainIntegrity({
traceId,
limit: 100,
});
result.fiscalChain = chainResult.status;
if (chainResult.status === "SUCCESS") {
    try {
        result.fiscalAlertResolution = await _resolveVerifiedFiscalChainAlerts(chainResult, traceId);
        if (result.fiscalAlertResolution.failed > 0) {
            result.issues.push({
                type: "FISCAL_ALERT_RESOLUTION_FAILED",
                failed: result.fiscalAlertResolution.failed,
            });
        }
    } catch (resolutionError) {
        result.fiscalAlertResolution = {
            resolved: 0,
            failed: 1,
            skipped: true,
            reason: "FISCAL_ALERT_RESOLUTION_FAILED",
        };
        result.issues.push({
            type: "FISCAL_ALERT_RESOLUTION_FAILED",
            error: resolutionError?.message || "UNKNOWN",
        });
    }
} else {
    result.fiscalAlertResolution = {
        resolved: 0,
        failed: 0,
        skipped: true,
        reason: "FISCAL_AUDIT_NOT_COMPLETE_AND_CLEAN",
    };
    result.issues.push({
        type: "FISCAL_CHAIN_BROKEN",
        status: chainResult.status,
    });
}
} catch (err) {
result.fiscalChain = "ERROR";
result.fiscalAlertResolution = {
    resolved: 0,
    failed: 0,
    skipped: true,
    reason: "FISCAL_AUDIT_FAILED",
};
result.issues.push({
type: "FISCAL_CHAIN_CHECK_FAILED",
error: err?.message,
});
}

log.info("systemHealthCheck completed", { result, traceId });

// CRON-14: eliminada inserción en COLLECTIONS.ALERTAS_OPERATIVAS
if (result.issues.length > 0) {
log.error("CRON-14: systemHealthCheck detected issues", {
issues: result.issues,
traceId,
});
}
} catch (err) {
log.error("systemHealthCheck failed", { error: err?.message, traceId });
result.issues.push({
type: "HEALTH_CHECK_FAILED",
error: err?.message,
});
}

return result;
}

// Reconciliation jobs must scan every page. ControlOperativo contains both
// active and historical terminal records; a fixed first-page limit can starve
// newer RESULT_UNKNOWN / SYSTEM_FLAG records indefinitely.
const CONTROL_RECONCILIATION_PAGE_SIZE = 100;
const CONTROL_RECONCILIATION_MAX_PAGES = 1000;

async function _queryAllControlItems(controlType, traceId) {
    const items = [];
    const seenIds = new Set();
    let offset = 0;

    for (let pageNumber = 0; pageNumber < CONTROL_RECONCILIATION_MAX_PAGES; pageNumber++) {
        const page = await dalQuery(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO)
            .eq("controlType", controlType)
            .ascending("_createdDate")
            .limit(CONTROL_RECONCILIATION_PAGE_SIZE)
            .skip(offset)
            .find({ consistencyMode: "strong" });
        const rows = Array.isArray(page?.items) ? page.items : [];

        if (!rows.length) return items;
        for (const row of rows) {
            const id = _safeTrim(row?._id);
            if (id && seenIds.has(id)) {
                throw new Error("CRON_CONTROL_PAGINATION_STALLED");
            }
            if (id) seenIds.add(id);
            items.push(row);
        }

        offset += rows.length;
        if (rows.length < CONTROL_RECONCILIATION_PAGE_SIZE) return items;
    }

    log.error("ControlOperativo reconciliation scan reached page ceiling", {
        controlType,
        scanned: items.length,
        traceId,
    });
    throw new Error("CRON_CONTROL_SCAN_LIMIT_REACHED");
}

// =============================================================================
// CRON 11: reconcileUnknownTransactions - 45 * * * * (NUEVO)
// =============================================================================
/**
* CRON-11: reconcilia transacciones RESULT_UNKNOWN de bookingSaga.
* Busca transacciones RESULT_UNKNOWN y valida la proyeccion CitasF2.
* Solo cierra una SIMPLE completa o un par DUAL_F1/DUAL_F2 completo;
* estados ambiguos pasan a REPAIR_REQUIRED y requieren revision manual.
*/
export async function reconcileUnknownTransactions() {
const traceId = makeTraceId("cron-reconcile-unknown");
const result = { scanned: 0, processed: 0, reconciled: 0, failed: 0, errors: [] };

try {
const controlItems = await _queryAllControlItems(CONTROL_TYPE.IDEMPOTENCY, traceId);
result.scanned = controlItems.length;

for (const tx of controlItems) {
try {
const payload = readControlPayload(tx);
if (payload.status !== "RESULT_UNKNOWN") continue;

result.processed++;
const reconciliation = await reconcileUnknownTransaction(tx._id, traceId);

if (reconciliation.ok) {
if (reconciliation.reconciled) {
result.reconciled++;
} else {
result.failed++;
if (result.errors.length < 10) {
result.errors.push({
pairToken: tx._id,
reason: reconciliation.reason || "UNKNOWN",
});
}
}
} else {
result.failed++;
if (result.errors.length < 10) {
result.errors.push({
pairToken: tx._id,
reason: reconciliation.reason || "RECONCILIATION_FAILED",
});
}
}
} catch (txError) {
result.failed++;
if (result.errors.length < 10) {
result.errors.push({
pairToken: tx._id,
error: txError?.message || "UNKNOWN",
});
}
log.warn("reconcileUnknownTransactions: tx failed", {
pairToken: tx._id,
error: txError?.message,
traceId,
});
}
}

log.info("reconcileUnknownTransactions completed", {
processed: result.processed,
reconciled: result.reconciled,
failed: result.failed,
traceId,
});
} catch (err) {
log.error("reconcileUnknownTransactions failed", {
error: err?.message,
traceId,
});
result.errors.push({ query: "main", error: err?.message });
}

return result;
}

// =============================================================================
// READ-ONLY DIAGNOSTIC: inspectDualRescheduleJournalsReadOnly
// =============================================================================
/**
 * Inspects DUAL_RESCHEDULE journals against Wix Bookings Reader V2 and the
 * CitasF2 projection. This function is intentionally NOT scheduled.
 * It performs reads only: no booking writer, CMS update, alert or rollback.
 */
export async function inspectDualRescheduleJournalsReadOnly(options = {}) {
    const traceId = makeTraceId("cron-dual-reschedule-readonly");
    const batchSize = Math.max(1, Math.min(Number(options.batchSize) || 100, 100));
    const maxPages = Math.max(1, Math.min(Number(options.maxPages) || 10, 10));
    const result = {
        inspected: 0,
        targetStateConfirmed: 0,
        repairRequired: 0,
        skippedCompleted: 0,
        failed: 0,
        truncated: false,
        records: [],
        errors: [],
    };
    const bookingIdField = BOOKING_FIELDS?.BOOKING_ID || "bookingId";
    const serviceIdField = BOOKING_FIELDS?.SERVICE_ID || "serviceId";
    const resourceIdField = BOOKING_FIELDS?.RESOURCE_ID || "resourceId";
    const slotStartField = BOOKING_FIELDS?.SLOT_START || "slotStart";
    const slotEndField = BOOKING_FIELDS?.SLOT_END || "slotEnd";
    const statusField = BOOKING_FIELDS?.STATUS || "bookingStatus";

    async function readNativeBooking(bookingId) {
        const response = await withTimeout(
            queryExtendedBookingsElevated({
                filter: { "booking.id": bookingId },
                cursorPaging: { limit: 2 },
            }),
            API_TIMEOUT_MS,
            "queryExtendedBookingsDualReschedule"
        );
        const rows = Array.isArray(response?.extendedBookings) ? response.extendedBookings : [];
        if (rows.length !== 1) {
            return { booking: null, reason: rows.length ? "NATIVE_BOOKING_AMBIGUOUS" : "NATIVE_BOOKING_NOT_FOUND" };
        }
        const booking = rows[0]?.booking;
        const returnedId = _safeTrim(booking?.id || booking?._id);
        if (!booking || returnedId !== bookingId) {
            return { booking: null, reason: "NATIVE_BOOKING_ID_MISMATCH" };
        }
        return rows[0];
    }

    try {
        let page = 0;
        for (; page < maxPages; page++) {
            const journalsResult = await dalQuery(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO)
                .eq("controlType", CONTROL_TYPE.SYSTEM_FLAG)
                .startsWith("dedupeKey", "DUAL_RESCHEDULE_")
                .ascending("_createdDate")
                .limit(batchSize)
                .skip(page * batchSize)
                .find({ consistencyMode: "strong" });
            const journals = Array.isArray(journalsResult?.items) ? journalsResult.items : [];
            if (!journals.length) break;

            for (const journal of journals) {
                const payload = readControlPayload(journal);
                if (payload?.operationType !== "DUAL_RESCHEDULE") continue;
                const journalStatus = _safeTrim(payload.status).toUpperCase();
                if (journalStatus === "COMPLETED") {
                    result.skippedCompleted++;
                    continue;
                }
                result.inspected++;

                const pairToken = _safeTrim(payload.pairToken || journal?.pairToken);
                const f1BookingId = _safeTrim(payload.f1BookingId);
                const f2BookingId = _safeTrim(payload.f2BookingId);
                if (!pairToken || !f1BookingId || !f2BookingId || f1BookingId === f2BookingId) {
                    result.failed++;
                    result.records.push({
                        journalId: journal?._id || null,
                        journalStatus,
                        assessment: { status: "REPAIR_REQUIRED", mismatches: ["JOURNAL_IDENTITY_INCOMPLETE"] },
                    });
                    continue;
                }

                try {
                    const [pairResult, f1Outcome, f2Outcome] = await Promise.allSettled([
                        dalQuery(BUSINESS_COLLECTIONS.CITAS_F2)
                            .eq("pairToken", pairToken)
                            .limit(10)
                            .find({ consistencyMode: "strong" }),
                        readNativeBooking(f1BookingId),
                        readNativeBooking(f2BookingId),
                    ]);
                    if (pairResult.status !== "fulfilled") throw pairResult.reason;
                    const pairRows = Array.isArray(pairResult.value?.items) ? pairResult.value.items : [];
                    const f1Rows = pairRows.filter(row => _safeTrim(row?.[bookingIdField]) === f1BookingId);
                    const f2Rows = pairRows.filter(row => _safeTrim(row?.[bookingIdField]) === f2BookingId);
                    const f1Cita = f1Rows.length === 1 ? f1Rows[0] : null;
                    const f2Cita = f2Rows.length === 1 ? f2Rows[0] : null;

                    const targetF1Start = getUtcDateFromMadridLocal(payload?.targetF1?.localStartDate);
                    const targetF1End = getUtcDateFromMadridLocal(payload?.targetF1?.localEndDate);
                    const targetF2Start = getUtcDateFromMadridLocal(payload?.targetF2?.localStartDate);
                    const targetF2End = getUtcDateFromMadridLocal(payload?.targetF2?.localEndDate);
                    const targetF1 = {
                        serviceId: _safeTrim(payload?.targetF1?.serviceId),
                        startUtc: targetF1Start,
                        endUtc: targetF1End,
                    };
                    const targetF2 = {
                        serviceId: _safeTrim(payload?.targetF2?.serviceId),
                        startUtc: targetF2Start,
                        endUtc: targetF2End,
                    };
                    const normalizeCita = (row) => row ? ({
                        slotStart: row[slotStartField],
                        slotEnd: row[slotEndField],
                        serviceId: row[serviceIdField],
                        resourceId: row[resourceIdField],
                        status: row[statusField],
                    }) : null;
                    const assessment = assessDualRescheduleReadState({
                        f1Booking: f1Outcome.status === "fulfilled" ? f1Outcome.value : null,
                        f2Booking: f2Outcome.status === "fulfilled" ? f2Outcome.value : null,
                        f1Cita: normalizeCita(f1Cita),
                        f2Cita: normalizeCita(f2Cita),
                        targetF1,
                        targetF2,
                        resourceId: payload.selectedResourceId,
                    });
                    const mismatches = [...assessment.mismatches];
                    if (pairRows.length !== 2 || f1Rows.length !== 1 || f2Rows.length !== 1) {
                        mismatches.push("CMS_DUAL_PAIR_CARDINALITY_MISMATCH");
                    }
                    if (f1Outcome.status === "rejected") mismatches.push("F1_NATIVE_READ_FAILED");
                    if (f2Outcome.status === "rejected") mismatches.push("F2_NATIVE_READ_FAILED");
                    const finalAssessment = mismatches.length
                        ? { status: "REPAIR_REQUIRED", mismatches: Array.from(new Set(mismatches)) }
                        : assessment;
                    if (finalAssessment.status === "TARGET_STATE_CONFIRMED_READ_ONLY") {
                        result.targetStateConfirmed++;
                    } else {
                        result.repairRequired++;
                    }
                    result.records.push({
                        journalId: journal?._id || null,
                        journalStatus,
                        pairToken,
                        f1BookingId,
                        f2BookingId,
                        assessment: finalAssessment,
                    });
                } catch (error) {
                    result.failed++;
                    if (result.errors.length < 10) {
                        result.errors.push({ journalId: journal?._id || null, error: error?.message || "UNKNOWN" });
                    }
                }
            }
            if (journals.length < batchSize) break;
        }
        result.truncated = page >= maxPages;
        log.info("inspectDualRescheduleJournalsReadOnly completed", {
            inspected: result.inspected,
            targetStateConfirmed: result.targetStateConfirmed,
            repairRequired: result.repairRequired,
            skippedCompleted: result.skippedCompleted,
            failed: result.failed,
            truncated: result.truncated,
            traceId,
        });
    } catch (error) {
        result.failed++;
        result.errors.push({ query: "main", error: error?.message || "UNKNOWN" });
        log.error("inspectDualRescheduleJournalsReadOnly failed", {
            error: error?.message || "UNKNOWN",
            traceId,
        });
    }
    return result;
}

// =============================================================================
// CRON 12: reconcileInconsistentDualPairs - 50 * * * * (NUEVO)
// =============================================================================
/**
* CRON-12: reconcilia pares duales marcados como DUAL_INCONSISTENT.
* Busca en ControlOperativo flags con reason DUAL_INCONSISTENT
* y verifica el estado real de F1/F2 en Bookings y CMS.
*/
export async function reconcileInconsistentDualPairs() {
const traceId = makeTraceId("cron-reconcile-dual");
const result = { scanned: 0, processed: 0, reconciled: 0, failed: 0, errors: [] };

try {
const controlItems = await _queryAllControlItems(CONTROL_TYPE.SYSTEM_FLAG, traceId);
result.scanned = controlItems.length;

for (const flag of controlItems) {
try {
const payload = readControlPayload(flag);
// Dual-reschedule journals have their own operation identity and recovery
// contract. This pair reconciler checks booking existence; it
// must never rewrite a journal to RECONCILED without verifying target slots
// and the CMS projection.
if (payload.operationType === "DUAL_RESCHEDULE") continue;
if (payload.reason !== "DUAL_INCONSISTENT" &&
payload.status !== "REPAIR_REQUIRED") continue;

result.processed++;
const pairToken = _safeTrim(payload.pairToken || flag?.pairToken);

if (!pairToken) {
result.failed++;
continue;
}

// Reconcile only a complete, internally consistent dual pair.
const citasRes = await dalQuery(BUSINESS_COLLECTIONS.CITAS_F2)
.eq("pairToken", pairToken)
.limit(10)
.find({ consistencyMode: "strong" });
const pairRows = Array.isArray(citasRes?.items) ? citasRes.items : [];
const f1Rows = pairRows.filter(c => normalizeBookingType(c.bookingType) === BOOKING_TYPE.DUAL_F1);
const f2Rows = pairRows.filter(c => normalizeBookingType(c.bookingType) === BOOKING_TYPE.DUAL_F2);
const f1Cita = f1Rows[0];
const f2Cita = f2Rows[0];
const f1BookingId = _safeTrim(f1Cita?.bookingId || "");
const f2BookingId = _safeTrim(f2Cita?.bookingId || "");
const f1Meta = f1Cita?.meta && typeof f1Cita.meta === "object" ? f1Cita.meta : {};
const f2Meta = f2Cita?.meta && typeof f2Cita.meta === "object" ? f2Cita.meta : {};
const f1OrderId = _safeTrim(f1Cita?.orderId || f1Meta.orderId || "");
const f2OrderId = _safeTrim(f2Cita?.orderId || f2Meta.orderId || "");
const f1PaymentStatus = _safeTrim(f1Cita?.paymentStatus || f1Meta.paymentStatus || "").toUpperCase();
const f2PaymentStatus = _safeTrim(f2Cita?.paymentStatus || f2Meta.paymentStatus || "").toUpperCase();
const f1Amount = Number(f1Cita?.totalAmount);
const f2Amount = Number(f2Cita?.totalAmount);
const pairValid =
pairRows.length === 2 &&
f1Rows.length === 1 &&
f2Rows.length === 1 &&
Boolean(f1BookingId && f2BookingId && f1BookingId !== f2BookingId) &&
_safeTrim(f2Meta.linkedF1BookingId) === f1BookingId &&
Boolean(f1OrderId && f1OrderId === f2OrderId) &&
Boolean(f1PaymentStatus && f1PaymentStatus === f2PaymentStatus) &&
Number.isFinite(f1Amount) &&
Number.isFinite(f2Amount) &&
f1Amount >= 0 &&
Math.round(f2Amount * 100) === 0;

if (!pairValid) {
result.failed++;
if (result.errors.length < 10) result.errors.push({
pairToken, reason: "DUAL_PAIR_INTEGRITY_MISMATCH", rowCount: pairRows.length,
f1Count: f1Rows.length, f2Count: f2Rows.length,
sameOrder: Boolean(f1OrderId && f1OrderId === f2OrderId),
samePaymentStatus: Boolean(f1PaymentStatus && f1PaymentStatus === f2PaymentStatus),
f2IsZero: Number.isFinite(f2Amount) && Math.round(f2Amount * 100) === 0,
});
continue;
}

const ledgerRes = await dalQuery(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA)
.eq("transactionId", `ORDER-${f1OrderId}`)
.limit(2)
.find({ consistencyMode: "strong" });
const ledgerRows = Array.isArray(ledgerRes?.items) ? ledgerRes.items : [];
const movement = ledgerRows[0];
const movementAmount = Number(movement?.totalAmount ?? movement?.accountingAmount);
const linkedIds = Array.isArray(movement?.linkedBookingIds)
? movement.linkedBookingIds.map(value => _safeTrim(value))
: _safeTrim(movement?.linkedBookingIds).split(",").map(value => _safeTrim(value)).filter(Boolean);
const movementLinked = linkedIds.includes(f1BookingId) || linkedIds.includes(f2BookingId);
const movementMatches = ledgerRows.length === 1 &&
_safeTrim(movement?.orderId) === f1OrderId &&
Number.isFinite(movementAmount) &&
Math.round(movementAmount * 100) === Math.round(f1Amount * 100) &&
movementLinked;

if (!movementMatches) {
result.failed++;
if (result.errors.length < 10) result.errors.push({
pairToken, reason: "DUAL_PAIR_LEDGER_MISMATCH", ledgerMovementCount: ledgerRows.length,
movementAmount: Number.isFinite(movementAmount) ? movementAmount : null,
expectedAmount: f1Amount, movementLinked,
});
continue;
}

const storedMovementIds = [
f1Cita.cashMovementId || f1Meta.cashMovementId,
f2Cita.cashMovementId || f2Meta.cashMovementId,
].map(value => _safeTrim(value)).filter(Boolean);
if (storedMovementIds.some(id => id !== _safeTrim(movement._id))) {
result.failed++;
if (result.errors.length < 10) result.errors.push({
pairToken, reason: "DUAL_PAIR_CASH_MOVEMENT_REFERENCE_MISMATCH",
});
continue;
}

let f1Exists = false;
let f2Exists = false;
let f1NativeStatus = "";
let f2NativeStatus = "";
try {
const f1Response = await withTimeout(getBookingElevated(f1BookingId), API_TIMEOUT_MS, "getBookingF1");
const f1Booking = f1Response?.booking || f1Response?.data?.booking || f1Response?.data || null;
f1Exists = Boolean(f1Booking?.id || f1Booking?._id);
f1NativeStatus = _safeTrim(f1Booking?.status || f1Booking?.bookingStatus || "").toUpperCase();
} catch (_) {}
try {
const f2Response = await withTimeout(getBookingElevated(f2BookingId), API_TIMEOUT_MS, "getBookingF2");
const f2Booking = f2Response?.booking || f2Response?.data?.booking || f2Response?.data || null;
f2Exists = Boolean(f2Booking?.id || f2Booking?._id);
f2NativeStatus = _safeTrim(f2Booking?.status || f2Booking?.bookingStatus || "").toUpperCase();
} catch (_) {}

const cancellationState = assessDualCancellationState({
f1NativeStatus,
f2NativeStatus,
f1ProjectionStatus: f1Cita?.bookingStatus,
f2ProjectionStatus: f2Cita?.bookingStatus,
});
if (!cancellationState.verified || !cancellationState.consistent) {
result.failed++;
if (result.errors.length < 10) result.errors.push({
pairToken,
reason: cancellationState.verified
? "DUAL_CANCELLATION_STATUS_MISMATCH"
: "DUAL_CANCELLATION_STATUS_UNVERIFIED",
f1NativeStatus: cancellationState.f1NativeStatus,
f2NativeStatus: cancellationState.f2NativeStatus,
f1ProjectionStatus: cancellationState.f1ProjectionStatus,
f2ProjectionStatus: cancellationState.f2ProjectionStatus,
});
log.warn("reconcileInconsistentDualPairs: cancellation state not consistent", {
pairToken,
f1NativeStatus: cancellationState.f1NativeStatus,
f2NativeStatus: cancellationState.f2NativeStatus,
traceId,
});
continue;
}

if (f1Exists && f2Exists) {
const updatedPayload = {
...payload, status: "RECONCILED", reconciledAt: new Date().toISOString(),
f1Exists, f2Exists,
verified: {
pairRows: pairRows.length, f1BookingId, f2BookingId, orderId: f1OrderId,
paymentStatus: f1PaymentStatus, amount: f1Amount,
cancellationState,
movementId: movement._id, transactionId: movement.transactionId,
},
};
await dalUpdate(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, { ...flag, payload: updatedPayload });
result.reconciled++;
log.info("reconcileInconsistentDualPairs: reconciled", { pairToken, traceId });
} else {
result.failed++;
if (result.errors.length < 10) result.errors.push({ pairToken, f1Exists, f2Exists, reason: "BOOKING_MISSING" });
log.warn("reconcileInconsistentDualPairs: booking missing", { pairToken, f1Exists, f2Exists, traceId });
}
} catch (flagError) {
result.failed++;
if (result.errors.length < 10) {
result.errors.push({
flagId: flag._id,
error: flagError?.message || "UNKNOWN",
});
}
log.warn("reconcileInconsistentDualPairs: flag failed", {
flagId: flag._id,
error: flagError?.message,
traceId,
});
}
}

log.info("reconcileInconsistentDualPairs completed", {
processed: result.processed,
reconciled: result.reconciled,
failed: result.failed,
traceId,
});
} catch (err) {
log.error("reconcileInconsistentDualPairs failed", {
error: err?.message,
traceId,
});
result.errors.push({ query: "main", error: err?.message });
}

return result;
}

// =============================================================================
// CRON 7: verifyNightlyZClosing - 30 2 * * * (AUDIT-NZ-01, P0 parity)
// =============================================================================
/**
 * AUDIT-NZ-01: tarea implementada y observacional respecto al cierre Z.
 * Checks the previous local day (Europe/Madrid) with a strong read; if the
 * closing is missing, it records a deduplicated ALERT for manual intervention.
 * It does not create/sign Z closings or modify CajaActual.
 */
export async function reconcilePendingTpvSales() {
    const traceId = makeTraceId("cron-tpv-sale-recovery");
    const result = {
        sessionId: null,
        scanned: 0,
        reconciled: 0,
        pending: 0,
        failed: 0,
        deferred: 0,
        errors: [],
    };

    try {
        const session = await latestTpvSession();
        if (session?.status !== "ABIERTA" || !session?.sessionId) {
            result.deferred = 1;
            return result;
        }
        result.sessionId = session.sessionId;

        const pending = await getPendingTpvSales(session.sessionId);
        const candidates = pending.filter((sale) =>
            sale?.sourceType === "TPV" &&
            sale?.requiresReconciliation === true &&
            Array.isArray(sale.paymentSelection) &&
            sale.paymentSelection.length > 0
        );
        const batch = candidates.slice(0, 25);
        result.scanned = batch.length;
        result.deferred = Math.max(0, candidates.length - batch.length);

        for (const sale of batch) {
            try {
                const outcome = await reconcilePendingTpvSaleInternal({
                    saleId: sale._id || sale.saleId,
                    sessionId: session.sessionId,
                });
                if (outcome?.requiresReconciliation === false && outcome?.persisted === true) {
                    result.reconciled += 1;
                } else {
                    result.pending += 1;
                }
            } catch (_error) {
                result.failed += 1;
                result.errors.push({ code: "TPV_SALE_RECOVERY_FAILED" });
            }
        }

        log.info("reconcilePendingTpvSales completed", {
            sessionId: result.sessionId,
            scanned: result.scanned,
            reconciled: result.reconciled,
            pending: result.pending,
            failed: result.failed,
            deferred: result.deferred,
            traceId,
        });
    } catch (_error) {
        result.failed += 1;
        result.errors.push({ code: "TPV_SALE_RECOVERY_SCAN_FAILED" });
        log.error("reconcilePendingTpvSales failed", { traceId });
    }

    return result;
}

export async function verifyNightlyZClosing() {
    const traceId = makeTraceId("cron-nightly-z");
    const result = { checkedDate: null, closed: false, alerted: false, errors: [] };

    try {
        const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: SDK_CONFIG.TZ })
            .format(new Date(Date.now() - 24 * 60 * 60 * 1000));
        result.checkedDate = ymd;

        // TPV V3 owns Z in the append-only physical ledger. HistoricoCierresZ
        // is a read-only legacy projection and must never be the existence gate.
        const ledger = await queryTpvOperationalLedgerRecords({
            movementTypes: ["TPV_TICKET_Z"],
            limit: 1000,
            maxScanRecords: 100000,
        });
        const existingZ = ledger.records.find((record) =>
            record.payloadFiscal?.logicalCollection === "TPV_LOGICAL_TICKET_Z" &&
            String(record.operationDate || "") === ymd &&
            String(record.status || "").toUpperCase() === "CERRADO"
        );

        if (existingZ) {
            result.closed = true;
            log.info("verifyNightlyZClosing: canonical TPV Z found", {
                checkedDate: ymd,
                traceId,
            });
            return result;
        }
        if (ledger.hasMore) {
            throw new Error("TPV_Z_LEDGER_SCAN_INCOMPLETE");
        }

        // Observational only: never create/sign Z or mutate CajaActual.
        const alert = await notifyOperationalAlert({
            alertType: "NIGHTLY_Z_CLOSING_MANUAL_REQUIRED",
            severity: "WARN",
            message: "Cierre diario pendiente de revisión manual.",
            data: { operationDate: ymd, actionRequired: "CREATE_OR_REVIEW_Z_CLOSING" },
            traceId,
            entityId: ymd,
            source: "backend/crons.js",
            dedupeKey: `NIGHTLY_Z_CLOSING_${ymd}`,
            operationDate: ymd,
        });
        result.alerted = Boolean(alert?.created);

        log.warn("verifyNightlyZClosing: manual Z required", {
            checkedDate: ymd,
            alerted: result.alerted,
            traceId,
        });
    } catch (err) {
        log.error("verifyNightlyZClosing failed", { error: err?.message, traceId });
        result.errors.push({ query: "canonicalTpvLedger", error: err?.message || "UNKNOWN" });
    }

    return result;
}

// =============================================================================
// CRON: cleanExpiredBookingControl - every 15 minutes
// =============================================================================
/**
 * Scans terminal booking idempotency records and resolved recovery flags older
 * than 24 hours. CMS _updatedDate is the terminal timestamp because the terminal
 * state transition updates the row. This job retains/counts evidence; it does not
 * remove or modify records.
 *
 * Strict allow-list for the 24h retention scan:
 * - IDEMPOTENCY: COMPLETED, FAILED_FINAL.
 * - SYSTEM_FLAG: COMPLETED, RECONCILED, RESOLVED.
 * IN_PROGRESS, FAILED_RETRYABLE, RESULT_UNKNOWN, COMPLETION_RETRY_REQUIRED,
 * REPAIR_REQUIRED and all other states remain available to recovery.
 * DEDUPE_KEY and LEDGER_IDEMPOTENCY are durable claims and are deliberately
 * excluded from this observational scan. WEBHOOK_EVENT is a separate immutable ledger.
 */
/** Scans expired terminal controls; preserves evidence and does not delete rows. */
export async function cleanExpiredBookingControl() {
    const traceId = makeTraceId("cron-booking-control-retention");
    const result = { removed: 0, retained: 0, skipped: 0, failed: 0, errors: [] };
    try {
        const cutoff = new Date(Date.now() - IDEMPOTENCY_RETENTION_MS);
        const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
        const candidates = [];
        const seenIds = new Set();
        for (const type of [CONTROL_TYPE.IDEMPOTENCY, CONTROL_TYPE.SYSTEM_FLAG]) {
            for (let page = 0; page < 10; page++) {
                const res = await dalQuery(collection)
                    .eq("controlType", type)
                    .lt("_updatedDate", cutoff)
                    .ascending("_updatedDate")
                    .limit(500)
                    .skip(page * 500)
                    .find({ consistencyMode: "strong" });
                const rows = res?.items || [];
                for (const item of rows) {
                    if (item?._id && !seenIds.has(item._id)) {
                        seenIds.add(item._id);
                        candidates.push(item);
                    }
                }
                if (rows.length < 500) break;
            }
        }
        const eligibleStatuses = {
            [CONTROL_TYPE.IDEMPOTENCY]: new Set(["COMPLETED", "FAILED_FINAL"]),
            [CONTROL_TYPE.SYSTEM_FLAG]: new Set(["COMPLETED", "RECONCILED", "RESOLVED"]),
        };
        for (const item of candidates) {
            const payload = readControlPayload(item);
            const payloadStatus = _safeTrim(payload.status).toUpperCase();
            const rootStatus = _safeTrim(item.status).toUpperCase();
            const terminalAt = new Date(
                payload.terminalAt || payload.completedAt || payload.reconciledAt ||
                payload.resolvedAt || item?._updatedDate || ""
            );
            if (
                !rootStatus ||
                (payloadStatus && rootStatus !== payloadStatus) ||
                !eligibleStatuses[item.controlType]?.has(rootStatus) ||
                !Number.isFinite(terminalAt.getTime()) ||
                terminalAt.getTime() > cutoff.getTime()
            ) {
                result.skipped++;
                continue;
            }
            // Retention never authorizes deletion: keep terminal control evidence.
            result.retained++;
        }
        log.info("cleanExpiredBookingControl completed", {
            retained: result.retained, skipped: result.skipped, failed: result.failed,
            retentionHours: 24, traceId,
        });
    } catch (err) {
        result.failed++;
        result.errors.push({ code: err?.code || err?.message || "CRON_BOOKING_CONTROL_RETENTION_FAILED" });
        log.error("cleanExpiredBookingControl failed", { error: err?.message, traceId });
    }
    return result;
}

// =============================================================================
// CRON 8: cleanAuditLogs - 0 3 * * 0 (AUDIT-WEBHOOK-01, P0 parity)
// =============================================================================
/**
 * AUDIT-WEBHOOK-01: observational retention job. Counts terminal ALERT rows
 * and EXECUTED COMPENSATION rows older than the threshold; it does not delete
 * or modify rows. FAILED and WEBHOOK_EVENT are retained; WEBHOOK_EVENT is
 * append-only (ADR-05). SLOT_LOCK and caches have independent lifecycles.
 */
/** Counts retention candidates; does not purge or modify persisted evidence. */
export async function cleanAuditLogs() {
    const traceId = makeTraceId("cron-audit-retention");
    const result = { removed: 0, retained: 0, skipped: 0, failed: 0, errors: [] };
    try {
        const cutoff = new Date(Date.now() - AUDIT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
        const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
        const purgeTypes = [
            CONTROL_TYPE.SLOT_LOCK,
            CONTROL_TYPE.RATE_LIMIT,
            CONTROL_TYPE.DISPLAY_TOKEN,
            CONTROL_TYPE.DUAL_CACHE,
            CONTROL_TYPE.DAYS_CACHE,
            CONTROL_TYPE.ALERT,
        ];
        let remaining = 100;
        for (const controlType of purgeTypes) {
            if (remaining <= 0) break;
            const statuses = controlType === CONTROL_TYPE.ALERT
                ? ["COMPLETED", "CLOSED", "RESOLVED"]
                : [null];
            for (const status of statuses) {
                if (remaining <= 0) break;
                const request = dalQuery(collection).eq("controlType", controlType);
                const filtered = status ? request.eq("status", status) : request;
                const response = await filtered
                    .lt("expiresAt", cutoff)
                    .ascending("_createdDate")
                    .limit(Math.min(remaining, 100))
                    .find({ consistencyMode: "strong" });
                const rows = response?.items || [];
                for (const item of rows) {
                    if (remaining <= 0) break;
                    remaining--;
                    try {
                        const removed = await dalPurgeExpiredControlOperativoItem(item._id, controlType, cutoff);
                        if (removed?.deleted === true) result.removed++;
                        else result.retained++;
                    } catch (error) {
                        result.failed++;
                        if (result.errors.length < 10) {
                            result.errors.push({ code: error?.code || "CONTROL_OPERATIVO_PURGE_FAILED" });
                        }
                    }
                }
            }
        }
        log.info("cleanAuditLogs completed", {
            removed: result.removed, retained: result.retained, skipped: result.skipped,
            failed: result.failed, errors: result.errors, retentionDays: AUDIT_RETENTION_DAYS, traceId,
        });
    } catch (err) {
        result.failed++;
        log.error("cleanAuditLogs failed", { error: err?.message, traceId });
        result.errors.push({ code: err?.code || err?.message || "CRON_AUDIT_RETENTION_FAILED" });
    }
    return result;
}
// =============================================================================
// CRON 13: retryCompletionRequired - 55 * * * * (NUEVO)
// =============================================================================
/**
* CRON-13: reintenta completar transacciones marcadas como COMPLETION_RETRY_REQUIRED.
* Esto ocurre cuando la saga crea reservas y checkout correctamente pero falla
* al registrar el estado final en la transacción idempotente.
*/
export async function retryCompletionRequired() {
const traceId = makeTraceId("cron-retry-completion");
const result = { scanned: 0, processed: 0, succeeded: 0, failed: 0, errors: [] };

try {
// bookingSaga persists COMPLETION_RETRY as SYSTEM_FLAG. Query the producer's
// canonical type; querying IDEMPOTENCY made every completion retry invisible.
const controlItems = await _queryAllControlItems(CONTROL_TYPE.SYSTEM_FLAG, traceId);
result.scanned = controlItems.length;

for (const tx of controlItems) {
try {
const payload = readControlPayload(tx);
if (payload.status !== "COMPLETION_RETRY_REQUIRED") continue;

result.processed++;

// Reintentar la finalizacion real de la transaccion idempotente.
const pairToken = _safeTrim(payload.pairToken);
if (!pairToken || !payload.result || typeof payload.result !== "object") {
result.failed++;
if (result.errors.length < 10) {
result.errors.push({
recordId: tx._id,
reason: !pairToken ? "NO_PAIR_TOKEN" : "NO_VALID_RESULT_STORED",
});
}
continue;
}

const claim = await withTimeout(
() => claimTransaction(pairToken, traceId, traceId),
API_TIMEOUT_MS,
"cron:claimBookingTransactionCompletion"
);
let completion;
if (claim?.ok === true && claim.transaction?.ownerLeaseId) {
completion = await withTimeout(
() => _completeTransaction(
pairToken,
payload.result,
traceId,
claim.transaction.ownerLeaseId,
traceId
),
API_TIMEOUT_MS,
"cron:completeBookingTransaction"
);
} else if (claim?.reason === "ALREADY_COMPLETED") {
completion = await _completeTransaction(pairToken, payload.result, traceId, null, null);
} else {
throw new Error(claim?.reason || "COMPLETION_RETRY_CLAIM_FAILED");
}
if (!completion || !completion.ok) {
throw new Error(completion?.error || "COMPLETION_RETRY_FAILED");
}

// Marcar la incidencia auxiliar como resuelta SOLO despues de que el SSOT
// transaccional confirme la finalizacion (incluye el caso idempotente).
await dalUpdate(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, {
...tx,
payload: {
...payload,
status: "COMPLETED",
completedAt: new Date().toISOString(),
completionResult: {
alreadyCompleted: Boolean(completion.alreadyCompleted),
},
},
});
result.succeeded++;
log.info("retryCompletionRequired: succeeded", {
pairToken,
alreadyCompleted: Boolean(completion.alreadyCompleted),
traceId,
});
} catch (txError) {
result.failed++;
if (result.errors.length < 10) {
result.errors.push({
pairToken: tx._id,
error: txError?.message || "UNKNOWN",
});
}
log.warn("retryCompletionRequired: tx failed", {
pairToken: tx._id,
error: txError?.message,
traceId,
});
}
}

log.info("retryCompletionRequired completed", {
processed: result.processed,
succeeded: result.succeeded,
failed: result.failed,
traceId,
});
} catch (err) {
log.error("retryCompletionRequired failed", {
error: err?.message,
traceId,
});
result.errors.push({ query: "main", error: err?.message });
}

return result;
}


/**
 * Resolves a stale order-identity alert only after a strong read confirms the
 * matching append-only ORDER_CREATED_RECONCILED marker. The alert transition
 * is a status-CAS and is verified with a strong read-back.
 */
async function _resolveOrderCreatedReconciliationAlert(orderId, markerId, traceId) {
    const alertId = `ALERT_ORDER_CREATED_RECONCILIATION_${orderId}`;
    const alert = await dalGet(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, alertId, "strong");
    if (!alert) return false;
    const payload = readControlPayload(alert);
    if (
        alert.controlType !== CONTROL_TYPE.ALERT ||
        alert.eventType !== "ORDER_CREATED_RECONCILIATION_REQUIRED" ||
        _safeTrim(payload?.data?.orderId) !== orderId
    ) throw new Error("ORDER_CREATED_RECONCILIATION_ALERT_IDENTITY_MISMATCH");
    if (alert.status !== CONTROL_STATUS.OPEN) return false;

    const resolvedPayload = {
        ...payload,
        resolvedAt: new Date().toISOString(),
        resolution: {
            reason: "NATIVE_ORDER_RECONCILIATION_MARKER_CONFIRMED",
            markerId,
            traceId,
        },
    };
    const patch = await bulkPatchItems(
        OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
        [alertId],
        [[
            { fieldPath: "status", action: "SET_FIELD", value: CONTROL_STATUS.RESOLVED },
            { fieldPath: "payload", action: "SET_FIELD", value: resolvedPayload },
            { fieldPath: "traceId", action: "SET_FIELD", value: traceId },
        ]],
        { condition: { filter: {
            controlType: { $eq: CONTROL_TYPE.ALERT },
            status: { $eq: CONTROL_STATUS.OPEN },
        } } }
    );
    const updated = Array.isArray(patch?.updatedItemIds) && patch.updatedItemIds.includes(alertId);
    const readBack = await dalGet(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, alertId, "strong");
    const readBackPayload = readControlPayload(readBack);
    if (readBack?.status === CONTROL_STATUS.RESOLVED &&
        readBackPayload?.resolution?.markerId === markerId) return updated;
    throw new Error(updated
        ? "ORDER_CREATED_RECONCILIATION_ALERT_READBACK_MISMATCH"
        : "ORDER_CREATED_RECONCILIATION_ALERT_CAS_CONFLICT");
}

// =============================================================================
// CRON: reconcileUnmarkedOrderCreatedEvents - every 30 minutes
// =============================================================================
/**
 * Reconciles native Wix Orders whose ORDER_CREATED event marker is absent.
 *
 * Any native order with complete catalog references is auto-marked, including
 * Bookings, Stores, and mixed orders. Wix and each catalog owner manage stock;
 * this cron only records an idempotency marker and never writes stock.
 */
export async function reconcileUnmarkedOrderCreatedEvents() {
    const traceId = makeTraceId("cron-order-created-reconcile");
    const result = {
        ordersRead: 0,
        markersFound: 0,
        reconciled: 0,
        reviewRequired: 0,
        alertsResolved: 0,
        skipped: 0,
        failed: 0,
        errors: [],
    };

    const ordersById = new Map();
    // Search Orders omits PENDING/REJECTED by default; INITIALIZED is never
    // returned by Search Orders and must be handled by its originating event.
    const filters = [null, { status: "PENDING" }, { status: "REJECTED" }];

    try {
        for (const filter of filters) {
            let cursor = null;
            let hasNext = true;
            let page = 0;

            while (hasNext && page < ORDER_RECONCILIATION_MAX_PAGES) {
                const search = {
                    ...(filter ? { filter } : {}),
                    cursorPaging: {
                        limit: ORDER_RECONCILIATION_PAGE_LIMIT,
                        ...(cursor ? { cursor } : {}),
                    },
                };
                const response = await withTimeout(
                    () => searchOrdersElevated(search),
                    API_TIMEOUT_MS,
                    "cron:searchOrdersForOrderCreatedReconciliation"
                );
                const pageOrders = response?.orders || [];
                for (const order of pageOrders) {
                    const orderId = _safeTrim(order?._id || order?.id);
                    if (!orderId) continue;
                    if (!_looksLikeGuid(orderId)) {
                        throw new Error("ORDER_ID_INVALID_IN_NATIVE_SEARCH");
                    }
                    ordersById.set(orderId, order);
                }
                hasNext = Boolean(response?.metadata?.hasNext);
                cursor = response?.metadata?.cursors?.next || null;
                page++;
                if (hasNext && !cursor) {
                    throw new Error("ORDER_SEARCH_NEXT_CURSOR_MISSING");
                }
            }

            if (hasNext) {
                throw new Error("ORDER_SEARCH_PAGE_LIMIT_REACHED");
            }
        }

        result.ordersRead = ordersById.size;

        const markerRows = [];
        let markerPage = 0;
        while (markerPage < ORDER_MARKER_MAX_PAGES) {
            const markerResponse = await dalQuery(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO)
                .eq("controlType", CONTROL_TYPE.WEBHOOK_EVENT)
                .ascending("_createdDate")
                .limit(ORDER_MARKER_PAGE_LIMIT)
                .skip(markerPage * ORDER_MARKER_PAGE_LIMIT)
                .find({ consistencyMode: "strong" });
            const rows = markerResponse?.items || [];
            markerRows.push(...rows);
            if (rows.length < ORDER_MARKER_PAGE_LIMIT) break;
            markerPage++;
        }
        if (markerPage >= ORDER_MARKER_MAX_PAGES &&
            markerRows.length === ORDER_MARKER_PAGE_LIMIT * ORDER_MARKER_MAX_PAGES) {
            throw new Error("ORDER_EVENT_MARKER_SCAN_LIMIT_REACHED");
        }

        const markedOrderIds = new Set();
        const reconciledOrderIds = new Set();
        for (const row of markerRows) {
            const payload = readControlPayload(row);
            const eventType = _safeTrim(payload?.eventType).toUpperCase();
            if (eventType !== "ORDER_CREATED" && eventType !== "ORDER_CREATED_RECONCILED") {
                continue;
            }
            const orderId = _safeTrim(
                row?.orderId || payload?.metadata?.orderId || payload?.orderId
            );
            if (orderId) {
                markedOrderIds.add(orderId);
                if (eventType === "ORDER_CREATED_RECONCILED") reconciledOrderIds.add(orderId);
            }
        }
        result.markersFound = markedOrderIds.size;

        for (const [orderId, order] of ordersById.entries()) {
            if (markedOrderIds.has(orderId)) {
                if (reconciledOrderIds.has(orderId)) {
                    const resolved = await _resolveOrderCreatedReconciliationAlert(
                        orderId, `ORDER_CREATED_RECONCILED_${orderId}`, traceId
                    );
                    if (resolved) result.alertsResolved++;
                }
                result.skipped++;
                continue;
            }

            const lineItems = Array.isArray(order?.lineItems) ? order.lineItems : [];
            // Wix eCommerce custom items without a catalog reference are valid
            // order lines (customLineItem === true). They have no catalog stock
            // identity by design; catalog-backed lines must still be complete.
            const isCustomItemWithoutCatalogReference = (line) =>
                line?.customLineItem === true && !line?.catalogReference;
            const catalogReferencesComplete = lineItems.length > 0 && lineItems.every((line) =>
                isCustomItemWithoutCatalogReference(line) ||
                (
                    _safeTrim(line?.catalogReference?.appId) &&
                    _safeTrim(line?.catalogReference?.catalogItemId)
                )
            );
            const catalogAppIds = Array.from(new Set(lineItems
                .filter((line) => !isCustomItemWithoutCatalogReference(line))
                .map((line) => _safeTrim(line?.catalogReference?.appId))
                .filter(Boolean)
            ));

            if (catalogReferencesComplete) {
                const eventId = `ORDER_CREATED_RECONCILED_${orderId}`;
                const recordId = `ORDER_CREATED_RECONCILED_${orderId}`;
                const now = new Date();
                const record = {
                    _id: recordId,
                    controlType: CONTROL_TYPE.WEBHOOK_EVENT,
                    dedupeKey: `WEBHOOK_${eventId}`,
                    eventId,
                    eventType: "ORDER_CREATED_RECONCILED",
                    orderId,
                    status: CONTROL_STATUS.COMPLETED,
                    processedAt: now,
                    expiresAt: new Date(now.getTime() +
                        ORDER_RECONCILIATION_MARKER_TTL_HOURS * 60 * 60 * 1000),
                    payload: {
                        eventType: "ORDER_CREATED_RECONCILED",
                        traceId,
                        processedAt: now.toISOString(),
                        metadata: {
                            orderId,
                            orderNumber: order?.number ?? null,
                            orderStatus: _safeTrim(order?.status) || "UNKNOWN",
                            paymentStatus: _safeTrim(order?.paymentStatus) || "UNKNOWN",
                            lineItemCount: lineItems.length,
                            inventoryAuthority: "WIX_CATALOG_OWNER",
                            inventoryAction: "NO_CUSTOM_STOCK_WRITE",
                            catalogAppIds,
                            reconciliationSource: "WIX_ORDERS_NATIVE",
                            originalEventMarkerMissing: true,
                        },
                    },
                    traceId,
                    _createdDate: now,
                    _updatedDate: now,
                };

                try {
                    await dalInsert(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO, record);
                    markedOrderIds.add(orderId);
                    reconciledOrderIds.add(orderId);
                    result.reconciled++;
                } catch (insertError) {
                    const existing = await dalGet(
                        OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
                        recordId,
                        "strong"
                    );
                    if (existing?.payload?.eventType === "ORDER_CREATED_RECONCILED" &&
                        existing?.orderId === orderId) {
                        markedOrderIds.add(orderId);
                        reconciledOrderIds.add(orderId);
                        result.skipped++;
                    } else {
                        throw insertError;
                    }
                }
                if (reconciledOrderIds.has(orderId)) {
                    const resolved = await _resolveOrderCreatedReconciliationAlert(orderId, recordId, traceId);
                    if (resolved) result.alertsResolved++;
                }
                continue;
            }

            const appIds = Array.from(new Set(lineItems.map((line) =>
                _safeTrim(line?.catalogReference?.appId) || "MISSING_APP_ID"
            )));
            const alert = await notifyOperationalAlert({
                alertType: "ORDER_CREATED_RECONCILIATION_REQUIRED",
                severity: "ERROR",
                message: "Pedido nativo sin marcador ORDER_CREATED y con referencias de catalogo incompletas; requiere revisar la identidad del pedido. No se modifica stock.",
                data: {
                    orderId,
                    orderNumber: order?.number ?? null,
                    orderStatus: _safeTrim(order?.status) || "UNKNOWN",
                    paymentStatus: _safeTrim(order?.paymentStatus) || "UNKNOWN",
                    lineItemCount: lineItems.length,
                    catalogAppIds: appIds,
                },
                traceId,
                entityId: orderId,
                source: "backend/crons.js",
                dedupeKey: `ORDER_CREATED_RECONCILIATION_${orderId}`,
            });
            if (alert?.failed) {
                result.failed++;
                if (result.errors.length < 10) {
                    result.errors.push({ orderId, reason: "RECONCILIATION_ALERT_PERSISTENCE_FAILED" });
                }
                continue;
            }
            result.reviewRequired++;
        }

        log.info("reconcileUnmarkedOrderCreatedEvents completed", {
            ordersRead: result.ordersRead,
            markersFound: result.markersFound,
            reconciled: result.reconciled,
            reviewRequired: result.reviewRequired,
            alertsResolved: result.alertsResolved,
            skipped: result.skipped,
            failed: result.failed,
            traceId,
        });
        if (result.failed > 0) {
            throw new Error("ORDER_CREATED_RECONCILIATION_PARTIAL_FAILURE");
        }
        return result;
    } catch (error) {
        log.error("reconcileUnmarkedOrderCreatedEvents failed", {
            error: error?.message || "UNKNOWN",
            ordersRead: result.ordersRead,
            reconciled: result.reconciled,
            reviewRequired: result.reviewRequired,
            failed: result.failed,
            traceId,
        });
        throw error;
    }
}


// =============================================================================
// CRON: reconcileMissingConfirmedBookingProjections - every 30 minutes
// =============================================================================
/**
 * Reconciles confirmed native Bookings V2 that lack a CitasF2 projection.
 * Unpaid/exempt bookings with complete service, schedule and resource data
 * are projected using the canonical events.js writer. Paid bookings and
 * bookings without a selected resource are never guessed or financially
 * posted; they receive deduplicated operational alerts.
 *
 * Canceled unpaid bookings remain in Wix Bookings SSOT and are not copied
 * into the active operational projection. Canceled PAID bookings without a
 * CitasF2 projection are flagged for financial review.
 */
export async function reconcileMissingConfirmedBookingProjections() {
    const traceId = makeTraceId("cron-booking-projection-reconcile");
    const result = {
        nativeConfirmedRead: 0,
        canceledPaidRead: 0,
        canceledNativeRead: 0,
        canceledProjectionReconciled: 0,
        canceledProjectionAlreadySynced: 0,
        amountReconciliationRequired: 0,
        reconciled: 0,
        alreadyProjected: 0,
        reviewRequired: 0,
        skipped: 0,
        failed: 0,
        errors: [],
    };

    const _queryNativeBookings = async (filter) => {
        const nativeBookings = new Map();
        let cursor = null;
        let page = 0;
        let hasNext = true;
        while (hasNext && page < BOOKING_RECONCILIATION_MAX_PAGES) {
            const query = page === 0
                ? { filter, cursorPaging: { limit: BOOKING_RECONCILIATION_PAGE_LIMIT } }
                : { cursorPaging: { limit: BOOKING_RECONCILIATION_PAGE_LIMIT, cursor } };
            const response = await withTimeout(
                () => queryExtendedBookingsElevated(query, {
                    withBookingAllowedActions: false,
                    withBookingAttendanceInfo: false,
                    withBookingConferencingDetails: false,
                    withBookingPolicySettings: false,
                    withBookingFeeDetails: false,
                    withEcomOrder: false,
                    withEcomTransactions: false,
                }),
                API_TIMEOUT_MS,
                "cron:queryExtendedBookingsForProjectionReconciliation"
            );
            for (const item of response?.extendedBookings || []) {
                const booking = item?.booking || item;
                const bookingId = _safeTrim(booking?.id || booking?._id);
                if (!bookingId) continue;
                if (!_looksLikeGuid(bookingId)) {
                    throw new Error("NATIVE_BOOKING_ID_INVALID_IN_READER");
                }
                nativeBookings.set(bookingId, booking);
            }
            cursor = response?.pagingMetadata?.cursors?.next || null;
            hasNext = Boolean(cursor);
            page++;
        }
        if (hasNext) throw new Error("NATIVE_BOOKING_QUERY_PAGE_LIMIT_REACHED");
        return [...nativeBookings.values()];
    };

    const _loadCitasByBookingId = async () => {
        const rows = [];
        let page = 0;
        while (page < BOOKING_RECONCILIATION_MAX_PAGES) {
            const response = await dalQuery(BUSINESS_COLLECTIONS.CITAS_F2)
                .limit(BOOKING_RECONCILIATION_MARKER_PAGE_LIMIT)
                .skip(page * BOOKING_RECONCILIATION_MARKER_PAGE_LIMIT)
                .find({ consistencyMode: "strong" });
            const items = response?.items || [];
            rows.push(...items);
            if (items.length < BOOKING_RECONCILIATION_MARKER_PAGE_LIMIT) break;
            page++;
        }
        if (page >= BOOKING_RECONCILIATION_MAX_PAGES) {
            throw new Error("CITASF2_RECONCILIATION_SCAN_LIMIT_REACHED");
        }
        return new Map(rows.map((row) => [
            _safeTrim(row?.[BOOKING_FIELDS.BOOKING_ID]),
            row,
        ]).filter(([bookingId]) => bookingId));
    };

    const _loadBookingEventMarkerIds = async () => {
        const rows = [];
        let page = 0;
        while (page < BOOKING_RECONCILIATION_MARKER_MAX_PAGES) {
            const response = await dalQuery(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO)
                .eq("controlType", CONTROL_TYPE.WEBHOOK_EVENT)
                .ascending("_createdDate")
                .limit(BOOKING_RECONCILIATION_MARKER_PAGE_LIMIT)
                .skip(page * BOOKING_RECONCILIATION_MARKER_PAGE_LIMIT)
                .find({ consistencyMode: "strong" });
            const items = response?.items || [];
            rows.push(...items);
            if (items.length < BOOKING_RECONCILIATION_MARKER_PAGE_LIMIT) break;
            page++;
        }
        if (page >= BOOKING_RECONCILIATION_MARKER_MAX_PAGES) {
            throw new Error("BOOKING_EVENT_MARKER_SCAN_LIMIT_REACHED");
        }
        const ids = new Set();
        for (const row of rows) {
            const payload = readControlPayload(row);
            const eventType = _safeTrim(payload?.eventType).toUpperCase();
            if (eventType !== "BOOKING_CONFIRMED" &&
                eventType !== "BOOKING_CONFIRMED_RECONCILED") continue;
            const bookingId = _safeTrim(
                payload?.metadata?.bookingId || payload?.bookingId || row?.bookingId
            );
            if (bookingId) ids.add(bookingId);
        }
        return ids;
    };

    const _queueBookingReview = async (booking, reason, alertType, extraData = {}) => {
        const bookingId = _safeTrim(booking?.id || booking?._id);
        const alert = await notifyOperationalAlert({
            alertType,
            severity: "ERROR",
            message: "Reserva nativa sin proyeccion CitasF2 automatizable; requiere revision controlada.",
            data: {
                bookingId,
                bookingStatus: _safeTrim(booking?.status) || "UNKNOWN",
                paymentStatus: _safeTrim(booking?.paymentStatus) || "UNKNOWN",
                selectedPaymentOption: _safeTrim(booking?.selectedPaymentOption) || "UNKNOWN",
                reason,
                serviceId: _safeTrim(booking?.bookedEntity?.slot?.serviceId) || null,
                scheduleId: _safeTrim(booking?.bookedEntity?.slot?.scheduleId) || null,
                resourceId: _safeTrim(
                    booking?.bookedEntity?.slot?.resource?._id ||
                    booking?.bookedEntity?.slot?.resource?.id
                ) || null,
                ...extraData,
            },
            traceId,
            entityId: bookingId,
            source: "backend/crons.js",
            dedupeKey: `${alertType}_${bookingId}`,
        });
        if (alert?.failed) {
            result.failed++;
            if (result.errors.length < 10) result.errors.push({ bookingId, reason: "ALERT_PERSISTENCE_FAILED" });
            return false;
        }
        result.reviewRequired++;
        return true;
    };

    try {
        const [confirmedBookings, canceledBookings] = await Promise.all([
            _queryNativeBookings({
                status: BOOKING_STATUS.CONFIRMED,
                startDate: { "$gte": "2020-01-01T00:00:00.000Z" },
            }),
            _queryNativeBookings({
                status: BOOKING_STATUS.CANCELED,
                startDate: { "$gte": "2020-01-01T00:00:00.000Z" },
            }),
        ]);
        result.nativeConfirmedRead = confirmedBookings.length;
        result.canceledNativeRead = canceledBookings.length;
        result.canceledPaidRead = canceledBookings.filter((booking) =>
            [PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_PAID, PAYMENT_STATUS.REFUNDED, PAYMENT_STATUS.PARTIALLY_REFUNDED]
                .includes(_safeTrim(booking?.paymentStatus).toUpperCase())
        ).length;

        const [citasByBookingId, markerIds] = await Promise.all([
            _loadCitasByBookingId(),
            _loadBookingEventMarkerIds(),
        ]);

        for (const booking of confirmedBookings) {
            const bookingId = _safeTrim(booking?.id || booking?._id);
            if (!_looksLikeGuid(bookingId)) {
                await _queueBookingReview(booking, "NATIVE_BOOKING_ID_INVALID", "BOOKING_PROJECTION_RECONCILIATION_REQUIRED");
                continue;
            }

            const paymentStatus = _safeTrim(booking?.paymentStatus).toUpperCase();
            if ([PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_PAID, PAYMENT_STATUS.REFUNDED, PAYMENT_STATUS.PARTIALLY_REFUNDED].includes(paymentStatus)) {
                await _queueBookingReview(booking, "PAYMENT_REQUIRES_LEDGER_RECONCILIATION", "BOOKING_PAID_PROJECTION_REVIEW_REQUIRED");
                continue;
            }

            const hasProjection = citasByBookingId.has(bookingId);
            const hasMarker = markerIds.has(bookingId);
            if (hasProjection && hasMarker) {
                result.skipped++;
                continue;
            }

            const syncResult = await reconcileConfirmedNativeBookingProjectionInternal(booking, traceId);
            if (!syncResult?.ok) {
                await _queueBookingReview(
                    booking,
                    syncResult?.reason || "NATIVE_BOOKING_PROJECTION_FAILED",
                    "BOOKING_PROJECTION_RECONCILIATION_REQUIRED"
                );
                continue;
            }
            if (syncResult.created) result.reconciled++;
            else result.alreadyProjected++;
            if (syncResult.amountReconciliationRequired) result.amountReconciliationRequired++;
            citasByBookingId.set(bookingId, { bookingId });
            markerIds.add(bookingId);
        }

        const canceledNativeIds = new Set(canceledBookings.map((booking) =>
            _safeTrim(booking?.id || booking?._id)
        ).filter(Boolean));
        const nativeStatusById = new Map([
            ...confirmedBookings.map((booking) => [
                _safeTrim(booking?.id || booking?._id),
                BOOKING_STATUS.CONFIRMED,
            ]),
            ...canceledBookings.map((booking) => [
                _safeTrim(booking?.id || booking?._id),
                BOOKING_STATUS.CANCELED,
            ]),
        ]);

        for (const booking of canceledBookings) {
            const bookingId = _safeTrim(booking?.id || booking?._id);
            if (!_looksLikeGuid(bookingId)) {
                await _queueBookingReview(
                    booking,
                    "NATIVE_CANCELED_BOOKING_ID_INVALID",
                    "BOOKING_PROJECTION_RECONCILIATION_REQUIRED"
                );
                continue;
            }

            const projection = citasByBookingId.get(bookingId);
            if (!projection) {
                const paymentStatus = _safeTrim(booking?.paymentStatus).toUpperCase();
                if ([PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_PAID, PAYMENT_STATUS.REFUNDED, PAYMENT_STATUS.PARTIALLY_REFUNDED].includes(paymentStatus)) {
                    await _queueBookingReview(
                        booking,
                        "CANCELED_BOOKING_STILL_MARKED_PAID_WITHOUT_CITASF2",
                        "CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED"
                    );
                } else {
                    result.skipped++;
                }
                continue;
            }

            if (_safeTrim(projection?.[BOOKING_FIELDS.STATUS]).toUpperCase() !== BOOKING_STATUS.CANCELED) {
                const projectionUpdate = await _updateCitaSafe(
                    bookingId,
                    (cita) => {
                        let meta = cita?.meta;
                        if (typeof meta === "string") {
                            try { meta = JSON.parse(meta); } catch (_) { meta = {}; }
                        }
                        if (!meta || typeof meta !== "object" || Array.isArray(meta)) meta = {};
                        return {
                            ...cita,
                            [BOOKING_FIELDS.STATUS]: BOOKING_STATUS.CANCELED,
                            meta: {
                                ...meta,
                                nativeStatusReconciliation: {
                                    source: "BOOKINGS_READER_V2",
                                    nativeStatus: BOOKING_STATUS.CANCELED,
                                    reconciledAt: new Date().toISOString(),
                                    traceId,
                                },
                            },
                        };
                    },
                    traceId,
                    "cron_reconcile_canceled_booking_projection"
                );
                if (!projectionUpdate?.updated && projectionUpdate?.reason !== "NO_CHANGE") {
                    result.failed++;
                    if (result.errors.length < 10) {
                        result.errors.push({
                            bookingId,
                            reason: "CANCELED_BOOKING_PROJECTION_UPDATE_FAILED",
                        });
                    }
                    continue;
                }
                if (projectionUpdate?.updated) result.canceledProjectionReconciled++;
                else result.canceledProjectionAlreadySynced++;
                citasByBookingId.set(bookingId, {
                    ...projection,
                    [BOOKING_FIELDS.STATUS]: BOOKING_STATUS.CANCELED,
                });
            } else {
                result.canceledProjectionAlreadySynced++;
            }

            const paymentStatus = _safeTrim(booking?.paymentStatus).toUpperCase();
            if ([PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_PAID, PAYMENT_STATUS.REFUNDED, PAYMENT_STATUS.PARTIALLY_REFUNDED].includes(paymentStatus)) {
                await _queueBookingReview(
                    booking,
                    "CANCELED_PAID_BOOKING_REQUIRES_FINANCIAL_RECONCILIATION",
                    "CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED"
                );
            }

            const currentType = normalizeBookingType(projection?.[BOOKING_FIELDS.BOOKING_TYPE] || booking?.bookingType);
            if ([BOOKING_TYPE.DUAL_F1, BOOKING_TYPE.DUAL_F2].includes(currentType)) {
                const pairToken = _safeTrim(projection?.pairToken);
                const siblings = pairToken
                    ? [...citasByBookingId.values()].filter((row) =>
                        _safeTrim(row?.pairToken) === pairToken &&
                        _safeTrim(row?.[BOOKING_FIELDS.BOOKING_ID]) !== bookingId
                    )
                    : [];
                const siblingIds = siblings.map((row) => _safeTrim(row?.[BOOKING_FIELDS.BOOKING_ID])).filter(Boolean);
                const siblingNotCanceled = !pairToken || siblings.length !== 1 ||
                    siblingIds.some((siblingId) => !canceledNativeIds.has(siblingId));
                if (siblingNotCanceled) {
                    await _queueBookingReview(
                        booking,
                        pairToken ? "DUAL_CANCELLATION_SIBLING_NOT_CANCELED_OR_MISSING" : "DUAL_CANCELLATION_PAIR_TOKEN_MISSING",
                        "DUAL_BOOKING_CANCELLATION_SIBLING_REVIEW_REQUIRED",
                        {
                            pairToken: pairToken || null,
                            siblingBookingIds: siblingIds,
                            siblingNativeStatuses: siblingIds.map((siblingId) => ({
                                bookingId: siblingId,
                                status: nativeStatusById.get(siblingId) || "NOT_FOUND",
                            })),
                        }
                    );
                }
            }
        }

        log.info("reconcileMissingConfirmedBookingProjections completed", {
            nativeConfirmedRead: result.nativeConfirmedRead,
            canceledPaidRead: result.canceledPaidRead,
            canceledNativeRead: result.canceledNativeRead,
            canceledProjectionReconciled: result.canceledProjectionReconciled,
            canceledProjectionAlreadySynced: result.canceledProjectionAlreadySynced,
            amountReconciliationRequired: result.amountReconciliationRequired,
            reconciled: result.reconciled,
            alreadyProjected: result.alreadyProjected,
            reviewRequired: result.reviewRequired,
            skipped: result.skipped,
            failed: result.failed,
            traceId,
        });
        if (result.failed > 0) throw new Error("BOOKING_PROJECTION_RECONCILIATION_PARTIAL_FAILURE");
        return result;
    } catch (error) {
        log.error("reconcileMissingConfirmedBookingProjections failed", {
            error: error?.message || "UNKNOWN",
            nativeConfirmedRead: result.nativeConfirmedRead,
            reconciled: result.reconciled,
            reviewRequired: result.reviewRequired,
            failed: result.failed,
            traceId,
        });
        throw error;
    }
}

// =============================================================================
// CRON: reconcileAbandonedBookingCheckouts - hourly, read-only reconciliation
// =============================================================================
/**
 * Correlates Wix abandoned-checkout records with the original CitasF2 cartId.
 * Cancels only expired abandoned bookings after rechecking the order and every
 * native booking as unpaid/CREATED. Unknown or paid states remain manual review.
 */
export async function reconcileAbandonedBookingCheckouts() {
    const traceId = makeTraceId("cron-abandoned-checkout");
    const result = {
        abandonedScanned: 0,
        citasScanned: 0,
        matched: 0,
        ttlExpired: 0,
        reviewRequired: 0,
        alreadyFlagged: 0,
        alreadyCancelled: 0,
        cancelled: 0,
        protectedPaid: 0,
        unknownPayment: 0,
        notExpired: 0,
        unmatched: 0,
        failed: 0,
        truncated: false,
        errors: [],
    };
    const paidStatuses = new Set([
        PAYMENT_STATUS.PAID,
        PAYMENT_STATUS.PARTIALLY_PAID,
        PAYMENT_STATUS.REFUNDED,
        PAYMENT_STATUS.PARTIALLY_REFUNDED,
    ]);
    const readMeta = (row) => {
        let meta = row?.meta;
        if (typeof meta === "string") {
            try { meta = JSON.parse(meta); } catch (_) { meta = {}; }
        }
        return meta && typeof meta === "object" && !Array.isArray(meta) ? meta : {};
    };
    const queueReview = async ({ checkout, cartId, f1Row, bookingRows, reason, orderId, orderPaymentStatus, nativeStatuses = [] }) => {
        const bookingIds = (bookingRows || []).map((row) => _safeTrim(row?.bookingId)).filter(Boolean);
        const alert = await notifyOperationalAlert({
            alertType: "BOOKING_ABANDONED_CHECKOUT_REVIEW_REQUIRED",
            severity: "ERROR",
            message: "Checkout de reserva abandonado; requiere revision manual por estado no cancelable o cancelacion parcial.",
            data: {
                abandonedCheckoutId: _safeTrim(checkout?._id || checkout?.id) || null,
                cartId: _safeTrim(cartId) || null,
                bookingIds,
                pairToken: _safeTrim(f1Row?.pairToken) || null,
                checkoutStartedAt: readMeta(f1Row).checkoutStartedAt || null,
                abandonedCreatedDate: checkout?.createdDate || checkout?._createdDate || null,
                orderId: _safeTrim(orderId) || null,
                orderPaymentStatus: _safeTrim(orderPaymentStatus).toUpperCase() || "UNKNOWN",
                nativeStatuses,
                reason,
                automaticCancellation: reason === "EXPIRED_ABANDONED_UNPAID_CANCELLATION_REQUIRES_RETRY",
            },
            traceId,
            entityId: bookingIds[0] || _safeTrim(checkout?._id || checkout?.id) || cartId,
            source: "backend/crons.js",
            dedupeKey: "ABANDONED_CHECKOUT_REVIEW_" + cartId + "_" + reason,
        });
        if (alert?.failed) {
            result.failed++;
            if (result.errors.length < 10) result.errors.push({ cartId, reason: "ALERT_PERSISTENCE_FAILED" });
            return false;
        }
        result.reviewRequired++;
        if (alert?.duplicate) result.alreadyFlagged++;
        return true;
    };

    try {
        const abandonedRows = [];
        let cursor = null;
        for (let page = 0; page < ABANDONED_CHECKOUT_MAX_PAGES; page++) {
            const query = cursor
                ? { cursorPaging: { limit: ABANDONED_CHECKOUT_PAGE_LIMIT, cursor } }
                : {
                    filter: { status: "ABANDONED" },
                    sort: [{ fieldName: "_createdDate", order: "DESC" }],
                    cursorPaging: { limit: ABANDONED_CHECKOUT_PAGE_LIMIT },
                };
            const response = await withTimeout(
                () => queryAbandonedCheckoutsElevated(query),
                ABANDONED_CHECKOUT_API_TIMEOUT_MS,
                "cron:queryAbandonedCheckouts"
            );
            const pageRows = Array.isArray(response?.abandonedCheckouts) ? response.abandonedCheckouts : [];
            abandonedRows.push(...pageRows.filter((row) => _safeTrim(row?.status).toUpperCase() === "ABANDONED"));
            cursor = _safeTrim(response?.metadata?.cursors?.next) || null;
            if (!cursor) break;
            if (page === ABANDONED_CHECKOUT_MAX_PAGES - 1) result.truncated = true;
        }
        result.abandonedScanned = abandonedRows.length;
        if (!abandonedRows.length) return result;

        const citasResponse = await dalQuery(BUSINESS_COLLECTIONS.CITAS_F2)
            .limit(1000)
            .find({ consistencyMode: "strong" });
        const citasRows = Array.isArray(citasResponse?.items) ? citasResponse.items : [];
        result.citasScanned = citasRows.length;
        if (typeof citasResponse?.hasNext === "function" && citasResponse.hasNext()) {
            result.truncated = true;
            throw new Error("ABANDONED_CHECKOUT_CITAS_SCAN_INCOMPLETE");
        }

        const abandonedByCartId = new Map();
        for (const checkout of abandonedRows) {
            const cartId = _safeTrim(checkout?.cartId);
            if (!cartId) {
                result.unmatched++;
                continue;
            }
            if (!abandonedByCartId.has(cartId)) abandonedByCartId.set(cartId, checkout);
        }
        const f1RowsByCartId = new Map();
        for (const row of citasRows) {
            const bookingType = normalizeBookingType(row?.bookingType);
            if (bookingType !== BOOKING_TYPE.SIMPLE && bookingType !== BOOKING_TYPE.DUAL_F1) continue;
            const cartId = _safeTrim(readMeta(row).cartId);
            if (!cartId || !abandonedByCartId.has(cartId)) continue;
            if (!f1RowsByCartId.has(cartId)) f1RowsByCartId.set(cartId, []);
            f1RowsByCartId.get(cartId).push(row);
        }

        for (const [cartId, checkout] of abandonedByCartId.entries()) {
            const matches = f1RowsByCartId.get(cartId) || [];
            if (!matches.length) {
                result.unmatched++;
                continue;
            }
            if (result.matched >= ABANDONED_CHECKOUT_MAX_MATCHED_PER_RUN) {
                result.truncated = true;
                break;
            }
            result.matched++;
            if (matches.length !== 1) {
                await queueReview({ checkout, cartId, bookingRows: matches, reason: "CART_ID_PROJECTION_AMBIGUOUS" });
                continue;
            }

            const f1Row = matches[0];
            const f1Meta = readMeta(f1Row);
            const checkoutStartedAtMs = new Date(f1Meta.checkoutStartedAt || "").getTime();
            if (!Number.isFinite(checkoutStartedAtMs)) {
                await queueReview({ checkout, cartId, f1Row, bookingRows: [f1Row], reason: "CHECKOUT_STARTED_AT_INVALID" });
                continue;
            }
            if (Date.now() - checkoutStartedAtMs < ABANDONED_BOOKING_TTL_MS) {
                result.notExpired++;
                continue;
            }
            result.ttlExpired++;

            const bookingType = normalizeBookingType(f1Row?.bookingType);
            let bookingRows = [f1Row];
            const pairToken = _safeTrim(f1Row?.pairToken || f1Meta.pairToken);
            if (bookingType === BOOKING_TYPE.DUAL_F1) {
                const pairRows = citasRows.filter((row) => _safeTrim(row?.pairToken) === pairToken);
                const f2Rows = pairRows.filter((row) => normalizeBookingType(row?.bookingType) === BOOKING_TYPE.DUAL_F2);
                const f1BookingId = _safeTrim(f1Row?.bookingId);
                if (!pairToken || pairRows.length !== 2 || f2Rows.length !== 1 ||
                    _safeTrim(readMeta(f2Rows[0]).linkedF1BookingId) !== f1BookingId) {
                    await queueReview({ checkout, cartId, f1Row, bookingRows: pairRows, reason: "DUAL_PAIR_INTEGRITY_MISMATCH" });
                    continue;
                }
                bookingRows = [f1Row, f2Rows[0]];
            } else if (bookingType === BOOKING_TYPE.SIMPLE) {
                const pairRows = pairToken
                    ? citasRows.filter((row) => _safeTrim(row?.pairToken) === pairToken)
                    : [f1Row];
                if (pairRows.length !== 1) {
                    await queueReview({ checkout, cartId, f1Row, bookingRows: pairRows, reason: "SIMPLE_BOOKING_PAIR_INTEGRITY_MISMATCH" });
                    continue;
                }
            } else {
                await queueReview({ checkout, cartId, f1Row, bookingRows: [f1Row], reason: "BOOKING_TYPE_UNSUPPORTED" });
                continue;
            }

            const orderId = _safeTrim(f1Row?.orderId || f1Meta.orderId || bookingRows.find((row) => _safeTrim(row?.orderId))?.orderId || bookingRows.map(readMeta).find((meta) => _safeTrim(meta.orderId))?.orderId);
            if (!orderId || !_looksLikeGuid(orderId)) {
                result.unknownPayment++;
                await queueReview({ checkout, cartId, f1Row, bookingRows, reason: "ORDER_ID_NOT_LINKED" });
                continue;
            }

            let order = null;
            try {
                const orderResponse = await withTimeout(
                    () => getOrderElevated(orderId),
                    ABANDONED_CHECKOUT_API_TIMEOUT_MS,
                    "cron:getAbandonedCheckoutOrder"
                );
                order = orderResponse?.order || orderResponse?.data?.order || orderResponse?.data || orderResponse;
                if (_safeTrim(order?.id || order?._id) !== orderId) throw new Error("ABANDONED_CHECKOUT_ORDER_IDENTITY_MISMATCH");
            } catch (orderError) {
                result.unknownPayment++;
                await queueReview({ checkout, cartId, f1Row, bookingRows, reason: "ORDER_READ_FAILED", orderId });
                if (result.errors.length < 10) result.errors.push({ cartId, code: orderError?.code || orderError?.message || "ORDER_READ_FAILED" });
                continue;
            }

            const orderPaymentStatus = _safeTrim(order?.paymentStatus).toUpperCase();
            if (paidStatuses.has(orderPaymentStatus)) {
                result.protectedPaid++;
                await queueReview({ checkout, cartId, f1Row, bookingRows, reason: "ORDER_PAYMENT_STATE_PROTECTED", orderId, orderPaymentStatus });
                continue;
            }
            if (orderPaymentStatus !== PAYMENT_STATUS.NOT_PAID) {
                result.unknownPayment++;
                await queueReview({ checkout, cartId, f1Row, bookingRows, reason: "ORDER_PAYMENT_STATE_UNKNOWN", orderId, orderPaymentStatus });
                continue;
            }

            const cmsPaymentStatuses = bookingRows.map((row) =>
                _safeTrim(row?.paymentStatus || readMeta(row).paymentStatus).toUpperCase()
            );
            if (cmsPaymentStatuses.some((status) => paidStatuses.has(status))) {
                result.protectedPaid++;
                await queueReview({ checkout, cartId, f1Row, bookingRows, reason: "CITAS_PAYMENT_STATE_PROTECTED", orderId, orderPaymentStatus });
                continue;
            }
            const allowedCmsPaymentStatuses = [
                PAYMENT_STATUS.NOT_PAID,
                PAYMENT_STATUS.PENDING_PAYMENT,
                PAYMENT_STATUS.EXEMPT,
            ].filter(Boolean);
            if (cmsPaymentStatuses.some((status) => !allowedCmsPaymentStatuses.includes(status))) {
                result.unknownPayment++;
                await queueReview({ checkout, cartId, f1Row, bookingRows, reason: "CITAS_PAYMENT_STATE_UNKNOWN", orderId, orderPaymentStatus });
                continue;
            }

            const nativeStatuses = [];
            let nativeStateSafeForReview = true;
            for (const row of bookingRows) {
                const bookingId = _safeTrim(row?.bookingId);
                try {
                    if (!_looksLikeGuid(bookingId)) throw new Error("ABANDONED_CHECKOUT_BOOKING_ID_INVALID");
                    const nativeResponse = await withTimeout(
                        () => getBookingElevated(bookingId),
                        ABANDONED_CHECKOUT_API_TIMEOUT_MS,
                        "cron:getAbandonedCheckoutBooking"
                    );
                    const nativeBooking = nativeResponse?.booking || nativeResponse?.data?.booking || nativeResponse?.data || nativeResponse;
                    if (_safeTrim(nativeBooking?.id || nativeBooking?._id) !== bookingId) {
                        throw new Error("ABANDONED_CHECKOUT_BOOKING_IDENTITY_MISMATCH");
                    }
                    const status = _safeTrim(nativeBooking?.status).toUpperCase() || "UNKNOWN";
                    const paymentStatus = _safeTrim(nativeBooking?.paymentStatus).toUpperCase() || "UNKNOWN";
                    nativeStatuses.push({ bookingId, status, paymentStatus });
                    if (!(
                        status === BOOKING_STATUS.CANCELED ||
                        (status === BOOKING_STATUS.CREATED && paymentStatus === PAYMENT_STATUS.NOT_PAID)
                    )) {
                        nativeStateSafeForReview = false;
                    }
                } catch (nativeError) {
                    nativeStatuses.push({ bookingId, status: "UNKNOWN", paymentStatus: "UNKNOWN" });
                    nativeStateSafeForReview = false;
                    if (result.errors.length < 10) result.errors.push({ bookingId, code: nativeError?.code || nativeError?.message || "NATIVE_BOOKING_READ_FAILED" });
                }
            }

            if (nativeStateSafeForReview &&
                nativeStatuses.every((state) => state.status === BOOKING_STATUS.CANCELED)) {
                for (const row of bookingRows) {
                    const projection = await _updateCitaSafe(
                        _safeTrim(row?.bookingId),
                        (cita) => ({
                            ...cita,
                            [BOOKING_FIELDS.STATUS]: BOOKING_STATUS.CANCELED,
                        }),
                        traceId,
                        "cron_reconcileAbandonedAlreadyCanceled"
                    );
                    if (!projection?.updated && projection?.reason !== "NO_CHANGE") {
                        throw new Error("ABANDONED_CHECKOUT_CITASF2_CANCEL_SYNC_FAILED");
                    }
                }
                result.alreadyCancelled++;
                continue;
            }

            if (!nativeStateSafeForReview) {
                const nativePaid = nativeStatuses.some((state) => paidStatuses.has(state.paymentStatus));
                if (nativePaid) result.protectedPaid++;
                else result.unknownPayment++;
                await queueReview({ checkout, cartId, f1Row, bookingRows, reason: "NATIVE_BOOKING_STATE_REQUIRES_REVIEW", orderId, orderPaymentStatus, nativeStatuses });
                continue;
            }

            try {
                const finalOrderResponse = await withTimeout(
                    () => getOrderElevated(orderId),
                    ABANDONED_CHECKOUT_API_TIMEOUT_MS,
                    "cron:recheckAbandonedCheckoutOrder"
                );
                const finalOrder = finalOrderResponse?.order || finalOrderResponse?.data?.order || finalOrderResponse?.data || finalOrderResponse;
                if (_safeTrim(finalOrder?.id || finalOrder?._id) !== orderId ||
                    _safeTrim(finalOrder?.paymentStatus).toUpperCase() !== PAYMENT_STATUS.NOT_PAID) {
                    throw new Error("ABANDONED_CHECKOUT_ORDER_NO_LONGER_UNPAID");
                }

                for (const row of bookingRows) {
                    const bookingId = _safeTrim(row?.bookingId);
                    const currentResponse = await withTimeout(
                        () => getBookingElevated(bookingId),
                        ABANDONED_CHECKOUT_API_TIMEOUT_MS,
                        "cron:recheckAbandonedCheckoutBooking"
                    );
                    const current = currentResponse?.booking || currentResponse?.data?.booking || currentResponse?.data || currentResponse;
                    if (_safeTrim(current?.id || current?._id) !== bookingId) {
                        throw new Error("ABANDONED_CHECKOUT_BOOKING_IDENTITY_MISMATCH");
                    }
                    const status = _safeTrim(current?.status).toUpperCase();
                    const paymentStatus = _safeTrim(current?.paymentStatus).toUpperCase();
                    if (status === BOOKING_STATUS.CANCELED) {
                        // A prior attempt or the native cancellation event already released this phase.
                    } else if (status === BOOKING_STATUS.CREATED && paymentStatus === PAYMENT_STATUS.NOT_PAID) {
                        const revision = _safeTrim(current?.revision);
                        if (!revision) throw new Error("ABANDONED_CHECKOUT_BOOKING_REVISION_MISSING");
                        await withTimeout(
                            () => cancelBookingElevated(bookingId, {
                                revision,
                                participantNotification: { notifyParticipants: false },
                                flowControlSettings: { ignoreCancellationPolicy: true },
                            }),
                            ABANDONED_CHECKOUT_API_TIMEOUT_MS,
                            "cron:cancelAbandonedCheckoutBooking"
                        );
                    } else {
                        throw new Error("ABANDONED_CHECKOUT_BOOKING_NO_LONGER_CREATED_UNPAID");
                    }

                    const verifyResponse = await withTimeout(
                        () => getBookingElevated(bookingId),
                        ABANDONED_CHECKOUT_API_TIMEOUT_MS,
                        "cron:verifyAbandonedCheckoutCancellation"
                    );
                    const verified = verifyResponse?.booking || verifyResponse?.data?.booking || verifyResponse?.data || verifyResponse;
                    if (_safeTrim(verified?.id || verified?._id) !== bookingId ||
                        _safeTrim(verified?.status).toUpperCase() !== BOOKING_STATUS.CANCELED) {
                        throw new Error("ABANDONED_CHECKOUT_CANCELLATION_UNVERIFIED");
                    }
                    const projection = await _updateCitaSafe(
                        bookingId,
                        (cita) => ({
                            ...cita,
                            [BOOKING_FIELDS.STATUS]: BOOKING_STATUS.CANCELED,
                        }),
                        traceId,
                        "cron_cancelAbandonedCheckout"
                    );
                    if (!projection?.updated && projection?.reason !== "NO_CHANGE") {
                        throw new Error("ABANDONED_CHECKOUT_CITASF2_CANCEL_SYNC_FAILED");
                    }
                    result.cancelled++;
                }
            } catch (cancelError) {
                await queueReview({
                    checkout, cartId, f1Row, bookingRows,
                    reason: "EXPIRED_ABANDONED_UNPAID_CANCELLATION_REQUIRES_RETRY",
                    orderId, orderPaymentStatus, nativeStatuses,
                });
                if (result.errors.length < 10) result.errors.push({
                    cartId,
                    code: cancelError?.code || cancelError?.message || "ABANDONED_CHECKOUT_CANCELLATION_FAILED",
                });
            }
        }

        log.info("reconcileAbandonedBookingCheckouts completed", {
            abandonedScanned: result.abandonedScanned,
            citasScanned: result.citasScanned,
            matched: result.matched,
            ttlExpired: result.ttlExpired,
            reviewRequired: result.reviewRequired,
            protectedPaid: result.protectedPaid,
            unknownPayment: result.unknownPayment,
            unmatched: result.unmatched,
            truncated: result.truncated,
            failed: result.failed,
            traceId,
        });
    } catch (error) {
        result.failed++;
        result.errors.push({ query: "main", code: error?.code || error?.message || "ABANDONED_CHECKOUT_RECONCILIATION_FAILED" });
        log.error("reconcileAbandonedBookingCheckouts failed", { error: error?.message, traceId });
    }
    return result;
}



export async function syncSharePointRegistryJob() {
    // runSharePointSync owns the single authoritative enable/disable gate.
    return runSharePointSync();
}
