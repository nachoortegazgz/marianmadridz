/*
=============================================================================
MODULE: backend/cajas.web.js
VERSION: v5017-LEGACY-FISCAL-WRITER-RETIRED
REPO: https://github.com/nachoortegazgz/marianmadridz.git
RESPONSIBILITY: CajaActual projection, fiscal recovery queue and read-only
                legacy chain integrity. No legacy fiscal movement writer.
STANDARDS: G10 ASCII Strict. Cero suppressAuth. WIX_PAYMENTS es el metodo online canonico.
=============================================================================
*/

import { webMethod, Permissions } from "wix-web-module";

import {
    query as dalQuery,
    getItem as dalGet,
    insertItem as dalInsert,
    updateItem as dalUpdate,
} from "backend/dataAccess";

import {
    BUSINESS_COLLECTIONS,
    OPERATIONAL_COLLECTIONS,
    SDK_CONFIG,
    MOVEMENT_TYPE,
    PAYMENT_METHOD,
    CHANNEL_TYPE,
    CASH_REGISTER_STATUS,
    TIPO_FACTURA,
    CONTROL_TYPE,
    TPV_LEDGER_SOURCE,
    AEAT_TPV_FISCAL_WRITES_ENABLED,
    LEGACY_CAJAS_FISCAL_WRITES_ENABLED,
    normalizeMovementKeys,
} from "backend/internalConfig";

import {
    readInvoiceNumber,
    readInvoiceIssueDate,
    readMovementField,
    readMovementHash,
    readTotalAmount,
    readInvoiceType,
} from "backend/data";
import { buildEventLogFiscalChainPayload } from "backend/fiscalHashPayload";


import { hashSHA256, hashChain } from "backend/securityEngine";
import { requireStaffCollaboratorAccess } from "backend/security";

import {
    makeTraceId,
    _roundMoney,
    _safeTrim,
    _stableSerialize,
    parseFiniteNumber,
} from "public/mmUtils";

import { logger } from "backend/logger";
import { formatAEATDate } from "backend/fiscalDateUtils";
import { logAuditEvent } from "backend/audit";
import {
    acquireFiscalLedgerLock,
    assertFiscalLedgerLock,
    getCashRegisterSingleton,
    releaseFiscalLedgerLock,
} from "backend/fiscalLedgerLock";

const log = logger;

// ============================================================================
// SHARED PROJECTION AND READ-ONLY LEDGER CONSTANTS
// ============================================================================


function _effectiveSessionClosedAt(cashRegister) {
    if (!cashRegister?.closedAt) return null;
    const closedAt = cashRegister.closedAt instanceof Date
        ? cashRegister.closedAt
        : new Date(cashRegister.closedAt);
    if (Number.isNaN(closedAt.getTime())) {
        throw new Error("CAJA_SESSION_CLOSED_AT_INVALID");
    }
    const openedAt = cashRegister.openedAt instanceof Date
        ? cashRegister.openedAt
        : new Date(cashRegister.openedAt || "");
    if (!Number.isNaN(openedAt.getTime()) && closedAt.getTime() < openedAt.getTime()) {
        return null;
    }
    return closedAt;
}

function _normalizeSequenceCounters(value) {
    if (value == null || value === "") return {};
    let parsed = value;
    if (typeof value === "string") {
        try {
            parsed = JSON.parse(value);
        } catch {
            throw new Error("CASH_REGISTER_COUNTERS_JSON_INVALID");
        }
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("CASH_REGISTER_COUNTERS_JSON_INVALID");
    }
    return { ...parsed };
}


const VAT_ACCRUAL_APLICACION_ANTICIPO = "APLICACION_ANTICIPO";

const MOVIMIENTOS_CAJA_COL = BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA;
const CAJA_ACTUAL_COL = BUSINESS_COLLECTIONS.CAJA_ACTUAL;
const CONTROL_OPERATIVO_COL = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;

const GENESIS_HASH = "0".repeat(64);
const MAX_LEDGER_BATCH_PAGES = 50;
const LEDGER_PAGE_SIZE = 200;




function _readRequiredLedgerAmount(movement, field, raw = movement?.[field], errorCode = "Z_LEDGER_NUMERIC_FIELD_INVALID") {
    const amount = parseFiniteNumber(raw);
    if (amount === null) {
        const error = new Error(`${errorCode}:${field}`);
        error.code = errorCode;
        error.meta = { field, movementId: movement?._id || null };
        throw error;
    }
    return amount;
}

function _readOptionalLedgerAmount(movement, field, errorCode = "FISCAL_NUMERIC_FIELD_INVALID") {
    const raw = movement?.[field];
    return raw === undefined || raw === null
        ? 0
        : _readRequiredLedgerAmount(movement, field, raw, errorCode);
}

const STRONG_READ = Object.freeze({ consistencyMode: "strong" });

// CajaActual keys are canonical and shared by sequence and register projections.
const CAJA_KEYS = Object.freeze({
    SINGLETON_KEY: "singletonKey",
    STATUS: "cashRegisterStatus",
    TOTAL: "netAmount",
    CASH: "cashAmount",
    CARD: "cardAmount",
    OTHER: "otherAmount",
    OPERATIONS: "salesCount",
    OPENED_AT: "openedAt",
    CLOSED_AT: "closedAt",
    LAST_MOVEMENT_AT: "lastMovementAt",
    OPENING_CASH: "openingCashAmount",
});

// ============================================================================
// HELPERS
// ============================================================================

async function _queueCompensation(params) {
    const p = params || {};
    const kind = p.kind || "FISCAL_LEDGER";
    const traceId = _safeTrim(p.traceId) || makeTraceId("comp");
    const origin = p.origin || "FISCAL_RECOVERY";
    const phase = p.phase || null;
    const rawBookingIds = Array.isArray(p.bookingIds)
        ? p.bookingIds
        : typeof p.bookingIds === "string"
            ? p.bookingIds.split(",")
            : [];
    const bookingIds = [...new Set(rawBookingIds.map((id) => _safeTrim(id)).filter(Boolean))].sort();
    const hasStableEntity = Boolean(p.transactionId || p.orderId || p.refundId || bookingIds.length > 0);
    const totalAmount = p.totalAmount === undefined || p.totalAmount === null
        ? null
        : _readRequiredLedgerAmount(p, "totalAmount", p.totalAmount, "COMPENSATION_AMOUNT_INVALID");
    const attempts = p.attempts === undefined || p.attempts === null
        ? 0
        : _readRequiredLedgerAmount(p, "attempts", p.attempts, "COMPENSATION_ATTEMPTS_INVALID");
    if (!Number.isSafeInteger(attempts) || attempts < 0) {
        const error = new Error("COMPENSATION_ATTEMPTS_INVALID");
        error.code = "COMPENSATION_ATTEMPTS_INVALID";
        throw error;
    }
    const identity = {
        kind,
        transactionId: p.transactionId || null,
        orderId: p.orderId || null,
        refundId: p.refundId || null,
        bookingIds,
        phase,
        origin,
        totalAmount,
        paymentMethod: p.paymentMethod || null,
        movementType: p.movementType || null,
        recoveryProcessor: p.recoveryProcessor || null,
        recoveryScope: p.recoveryScope || null,
        fallbackTraceId: hasStableEntity ? null : traceId,
    };
    const identityHash = await hashSHA256(_stableSerialize(identity));
    const record = {
        _id: `REC_${identityHash}`,
        controlType: CONTROL_TYPE.COMPENSATION,
        dedupeKey: `COMP_${identityHash}`,
        kind,
        transactionId: p.transactionId || null,
        orderId: p.orderId || null,
        refundId: p.refundId || null,
        ...(totalAmount === null ? {} : { totalAmount }),
        operationDescription: p.operationDescription || null,
        status: "PENDING_RECOVERY",
        attempts,
        lastError: p.lastError || null,
        traceId,
        payload: {
            bookingIds: p.bookingIds || null,
            paymentMethod: p.paymentMethod || null,
            movementType: p.movementType || null,
            phase,
            origin,
            alertRequired: Boolean(p.alertRequired),
            recoveryProcessor: p.recoveryProcessor || null,
            recoveryScope: p.recoveryScope || null,
            fiscalPayload: p.fiscalPayload && typeof p.fiscalPayload === "object" &&
                !Array.isArray(p.fiscalPayload) ? p.fiscalPayload : null,
        },
        _createdDate: new Date(),
        _updatedDate: new Date(),
    };
    try {
        const saved = await dalInsert(CONTROL_OPERATIVO_COL, record);
        return { created: true, duplicate: false, id: saved?._id || record._id };
    } catch (insertError) {
        let existing;
        try {
            existing = await dalGet(CONTROL_OPERATIVO_COL, record._id, "strong");
        } catch (readError) {
            const error = new Error("COMPENSATION_RESULT_UNKNOWN");
            error.code = "COMPENSATION_RESULT_UNKNOWN";
            error.traceId = traceId;
            log.error("COMPENSATION_INSERT_RESULT_UNKNOWN", {
                traceId,
                compensationId: record._id,
                insertError: insertError?.message,
                readError: readError?.message,
            });
            throw error;
        }
        if (existing?.dedupeKey === record.dedupeKey) {
            return { created: false, duplicate: true, id: record._id };
        }
        throw insertError;
    }
}

function _formatAEATDateTimeMadrid(date) {
    const dt = date instanceof Date ? date : new Date();
    const parts = new Intl.DateTimeFormat("sv-SE", {
        timeZone: SDK_CONFIG.TZ,
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
        hour12: false,
    }).formatToParts(dt).reduce((acc, p) => { acc[p.type] = p.value; return acc; }, {});

    const madridOffset = (() => {
        const madridStr = dt.toLocaleString("en-US", { timeZone: "Europe/Madrid", timeZoneName: "longOffset" });
        const m = /GMT([+-])(\d{2}):?(\d{2})/.exec(madridStr);
        if (m) return `${m[1]}${m[2]}:${m[3]}`;
        const localMadrid = new Date(dt.toLocaleString("en-US", { timeZone: "Europe/Madrid" }));
        const diffMinutes = Math.round((localMadrid - dt) / 60000);
        const sign = diffMinutes >= 0 ? "+" : "-";
        const abs = Math.abs(diffMinutes);
        return `${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
    })();

    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${madridOffset}`;
}

// This is the project's internal fiscal-ledger chain payload, not the AEAT v0.1.2
// hash input. Preserve its exact output to avoid changing existing chain semantics.
// The official pure AEAT builder remains isolated in backend/aeatHash.js.
function _buildInternalFiscalChainPayload(movement, generatedAt) {
    const fields = [
        ["IDEmisorFactura", movement.nifEmisor || ""],
        ["NumSerieFactura", movement.numSerieFactura || ""],
        ["FechaExpedicionFactura", formatAEATDate(movement.fechaExpedicionFactura)],
        ["TipoFactura", movement.tipoFactura || TIPO_FACTURA.F1],
        ["BaseImponibleOImporteNoSujeto", String(_readRequiredLedgerAmount(movement, "taxBase", movement.taxBase, "FISCAL_NUMERIC_FIELD_INVALID").toFixed(2))],
        ["CuotaRepercutida", String(_readRequiredLedgerAmount(movement, "taxAmount", movement.taxAmount, "FISCAL_NUMERIC_FIELD_INVALID").toFixed(2))],
        ["ImporteTotal", String(_readRequiredLedgerAmount(movement, "totalAmount", movement.totalAmount, "FISCAL_NUMERIC_FIELD_INVALID").toFixed(2))],
        ["Huella", movement.previousRecordHash || ""],
        ["FechaHoraHusoGenRegistro", _formatAEATDateTimeMadrid(generatedAt)],
    ];

    if (movement.nifDestinatario) fields.push(["NIFDestinatario", String(movement.nifDestinatario).slice(0, 20)]);
    if (movement.recipientLegalName) fields.push(["NombreRazonDestinatario", String(movement.recipientLegalName).slice(0, 200)]);
    if (movement.bankReconciliationReference) fields.push(["ReferenciaBancaria", String(movement.bankReconciliationReference).slice(0, 60)]);

    if (movement.vatAccrualStatus === VAT_ACCRUAL_APLICACION_ANTICIPO) {
        fields.push(["TipoRectificativa", "I"]);
        if (movement.linkedAdvanceId) {
            fields.push(["IdAnticipoVinculado", String(movement.linkedAdvanceId).slice(0, 120)]);
        }
    }

    const irpfWithholdingAmount = _readOptionalLedgerAmount(movement, "irpfWithholdingAmount");
    const withholdingBase = _readOptionalLedgerAmount(movement, "withholdingBase");
    if (irpfWithholdingAmount > 0) {
        fields.push(["ImporteRetencionIRPF", String(irpfWithholdingAmount.toFixed(2))]);
        if (withholdingBase > 0) {
            fields.push(["BaseImponibleRetencion", String(withholdingBase.toFixed(2))]);
        }
        if (movement.fiscalRole) {
            fields.push(["RolFiscal", String(movement.fiscalRole).slice(0, 10)]);
        }
    }

    const surchargeAmount = _readOptionalLedgerAmount(movement, "surchargeAmount");
    if (surchargeAmount > 0) {
        fields.push(["ImporteRecargoEquivalencia", String(surchargeAmount.toFixed(2))]);
    }

    if (movement.correctionReason) fields.push(["MotivoRectificacion", String(movement.correctionReason).slice(0, 4)]);
    if (movement.previousInvoiceId) fields.push(["IdFacturaRectificada", String(movement.previousInvoiceId).slice(0, 120)]);

    return fields.map(([key, value]) => `${key}=${value}`).join("&");
}

function _legacyFiscalWriterDisabled(traceId) {
    // Defense in depth: legacy writes require their dedicated opt-in first,
    // then the canonical AEAT fiscal-write gate. The implementation remains
    // retired even if both flags are ever changed; these endpoints are tombstones.
    const code = LEGACY_CAJAS_FISCAL_WRITES_ENABLED !== true
        ? "LEGACY_FISCAL_WRITES_DISABLED"
        : (AEAT_TPV_FISCAL_WRITES_ENABLED !== true
            ? "AEAT_TPV_FISCAL_WRITES_DISABLED"
            : "LEGACY_FISCAL_WRITER_RETIRED");
    return {
        status: "ERROR",
        data: null,
        error: {
            code,
            message: "El escritor fiscal legacy de cajas fue retirado; requiere migración al contrato fiscal canónico.",
            traceId: traceId || null,
        },
        traceId: traceId || null,
    };
}

export const registerManualTransaction = webMethod(
    Permissions.SiteMember,
    async (payload = {}) => {
        const traceId = _safeTrim(payload?.traceId) || makeTraceId("manual-tx");
        try {
            await requireStaffCollaboratorAccess(traceId);
        } catch (error) {
            return {
                status: "ERROR",
                data: null,
                error: {
                    code: error?.code || "ACCESS_DENIED",
                    message: error?.message || "Acceso denegado.",
                    traceId: error?.traceId || traceId,
                },
                traceId,
            };
        }
        return _legacyFiscalWriterDisabled(traceId);
    }
);

// ============================================================================
// UPDATE CAJA ACTUAL
// ============================================================================

// SSOT Apartado 4 (CajaActual): claves canonicas cashAmount/cardAmount/...;
// los campos de saldo usan la semantica "acumulado del periodo abierto", no
// "saldo contable". Claves historical (cashBalance, cardBalance...) eliminadas:
// Wix hooks normalizan fechas y sequenceCounters, no aliases de saldos; los
// lectores y escritores de esta proyección usan exclusivamente estas claves.

// CajaActual's singletonKey is the logical identity. Wix may assign a
// different physical _id to the collection's singleton item, so never use
// CAJA_PRINCIPAL as a getItem(_id) argument. Fail closed on duplicates.
async function _updateCajaActual(movement, traceId, sharedLock = null) {
    let ownedLock = null;
    try {
        if (_safeTrim(movement?.recordSource).toUpperCase() === TPV_LEDGER_SOURCE) {
            return {
                status: "SUCCESS",
                skipped: true,
                reason: "TPV_LEDGER_OWNED_BY_TPV_REPOSITORY",
                movementId: _safeTrim(movement?._id || movement?.transactionId) || null,
            };
        }
        const method = _safeTrim(movement?.paymentMethod).toUpperCase();
        const channelType = _safeTrim(movement?.channelType).toUpperCase();
        const supportedMethods = [
            PAYMENT_METHOD.EFECTIVO,
            PAYMENT_METHOD.TARJETA,
            PAYMENT_METHOD.BIZUM,
        ];
        if (channelType !== CHANNEL_TYPE.PRESENCIAL || !supportedMethods.includes(method)) {
            return {
                status: "SUCCESS",
                skipped: true,
                reason: "OUTSIDE_PHYSICAL_SESSION_SCOPE",
                movementId: _safeTrim(movement?._id || movement?.transactionId) || null,
            };
        }

        const movementKey = _safeTrim(movement?._id);
        if (!movementKey) throw new Error("CAJA_MOVEMENT_ID_REQUIRED");
        const sourceTimestamp = movement?.recordTimestamp
            ? new Date(movement.recordTimestamp)
            : null;
        if (!sourceTimestamp || Number.isNaN(sourceTimestamp.getTime())) {
            throw new Error("CAJA_MOVEMENT_TIMESTAMP_REQUIRED");
        }

        // CajaActual is a shared projection: all fiscal, webhook and TPV
        // writers must serialize through the same ControlOperativo lock.
        if (!sharedLock) ownedLock = await acquireFiscalLedgerLock(traceId);
        const projectionLock = sharedLock || ownedLock;
        await assertFiscalLedgerLock(projectionLock);

        // A movement may contribute to a session only after an explicit
        // opening. Never create or reopen CajaActual as a side effect of a sale.
        for (let attempt = 0; attempt < 4; attempt += 1) {
            await assertFiscalLedgerLock(projectionLock);
            const cashRegister = await getCashRegisterSingleton();
            if (!cashRegister ||
                _safeTrim(cashRegister.cashRegisterStatus).toUpperCase() !== CASH_REGISTER_STATUS.ABIERTA) {
                throw new Error("CAJA_SESSION_NOT_OPEN");
            }
            const openedAt = cashRegister.openedAt instanceof Date
                ? cashRegister.openedAt
                : new Date(cashRegister.openedAt || "");
            if (Number.isNaN(openedAt.getTime())) {
                throw new Error("CAJA_SESSION_OPENED_AT_REQUIRED");
            }

            const sequenceCounters = _normalizeSequenceCounters(cashRegister.sequenceCounters);
            cashRegister.sequenceCounters = sequenceCounters;
            const effectiveClosedAt = _effectiveSessionClosedAt(cashRegister);
            if (cashRegister.closedAt && !effectiveClosedAt) cashRegister.closedAt = null;
            const appliedMovementIds = Array.isArray(sequenceCounters.appliedMovementIds)
                ? sequenceCounters.appliedMovementIds.map(String)
                : [];
            if (appliedMovementIds.includes(movementKey)) {
                return { status: "SUCCESS", idempotent: true, movementId: movementKey };
            }

            const amount = _roundMoney(_readRequiredLedgerAmount(
                movement, "accountingAmount", movement?.accountingAmount, "CAJA_PROJECTION_AMOUNT_INVALID"
            ));
            const amountField = method === PAYMENT_METHOD.EFECTIVO
                ? CAJA_KEYS.CASH
                : method === PAYMENT_METHOD.TARJETA
                    ? CAJA_KEYS.CARD
                    : CAJA_KEYS.OTHER;

            const currentBalance = _readRequiredLedgerAmount(
                cashRegister, amountField, cashRegister?.[amountField], "CAJA_PROJECTION_BALANCE_INVALID"
            );
            cashRegister[amountField] = _roundMoney(currentBalance + amount);
            // Only cash changes the expected physical drawer balance. Card
            // and Bizum never change physical cash. This cashier projection
            // deliberately aggregates Bizum into otherAmount; the physical CMS
            // schema also declares bizumAmount, but this writer does not use it.
            // Method detail remains in MovimientosCaja.
            if (method === PAYMENT_METHOD.EFECTIVO) {
                cashRegister.expectedCash = _roundMoney(_readRequiredLedgerAmount(
                    cashRegister, CAJA_KEYS.CASH, cashRegister?.[CAJA_KEYS.CASH], "CAJA_PROJECTION_BALANCE_INVALID"
                ));
            }
            // netAmount is the physical cash balance, never the sum of all
            // payment methods.
            cashRegister[CAJA_KEYS.TOTAL] = _roundMoney(_readRequiredLedgerAmount(
                cashRegister, CAJA_KEYS.CASH, cashRegister?.[CAJA_KEYS.CASH], "CAJA_PROJECTION_BALANCE_INVALID"
            ));
            sequenceCounters.appliedMovementIds = [...appliedMovementIds, movementKey];
            cashRegister.sequenceCounters = sequenceCounters;
            if (_safeTrim(movement.movementType).toUpperCase() === MOVEMENT_TYPE.VENTA) {
                const operations = Number(cashRegister[CAJA_KEYS.OPERATIONS]);
                if (!Number.isSafeInteger(operations) || operations < 0) {
                    throw new Error("CAJA_PROJECTION_OPERATIONS_INVALID");
                }
                cashRegister[CAJA_KEYS.OPERATIONS] = operations + 1;
            }
            cashRegister[CAJA_KEYS.LAST_MOVEMENT_AT] = sourceTimestamp;
            cashRegister.traceId = _safeTrim(movement.traceId) || traceId;
            cashRegister.staffResourceId = _safeTrim(movement.staffResourceId) || null;
            cashRegister._updatedDate = new Date();

            try {
                await assertFiscalLedgerLock(projectionLock);
                await dalUpdate(CAJA_ACTUAL_COL, cashRegister);
                return { status: "SUCCESS", idempotent: false, movementId: movementKey, paymentMethod: method };
            } catch (writeError) {
                if (attempt === 3) throw writeError;
                await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
            }
        }
        throw new Error("CAJA_ACTUAL_CONCURRENCY_RETRIES_EXHAUSTED");
    } catch (err) {
        log.error("_updateCajaActual failed; queuing resync", { traceId, error: err?.message });
        try {
            const rawRecoveryAmount = movement?.accountingAmount;
            const recoveryAmount = parseFiniteNumber(rawRecoveryAmount);
            await _queueCompensation({
                kind: "RESYNC_CAJA_BALANCE",
                transactionId: movement?.transactionId || null,
                totalAmount: recoveryAmount,
                paymentMethod: movement?.paymentMethod || null,
                operationDescription: "Sincronizacion de sesion tras fallo en proyeccion CajaActual",
                phase: "WAIT_FOR_CAJA_RESYNC",
                origin: "UPDATE_CAJA_FAILED",
                traceId,
                lastError: err?.message || "UNKNOWN",
            });
        } catch (queueErr) {
            log.error("_updateCajaActual: failed to queue resync", { traceId, error: queueErr?.message });
        }
        return { status: "PENDING_RECONCILIATION", error: err?.message || "UNKNOWN" };
    } finally {
        if (ownedLock) {
            const released = await releaseFiscalLedgerLock(ownedLock);
            if (!released?.released) {
                log.error("CAJA_ACTUAL_PROJECTION_LOCK_RELEASE_FAILED", {
                    traceId,
                    reason: released?.reason || "UNKNOWN",
                });
            }
        }
    }
}
export async function updateCajaActualFromMovement(movement, traceId, sharedLock = null) {
    return _updateCajaActual(
        movement,
        traceId || movement?.traceId || makeTraceId("caja-projection"),
        sharedLock
    );
}

// ============================================================================
// REGISTER BOOKING PAYMENT
// ============================================================================

/**
 * Compatibility tombstone. Online booking payments must migrate to the
 * canonical fiscal event writer before this API can be re-enabled.
 */
export async function registerBookingPayment(...args) {
    const meta = args[3] && typeof args[3] === "object" ? args[3] : {};
    const traceId = _safeTrim(meta.traceId) || makeTraceId("bkg-pay");
    return _legacyFiscalWriterDisabled(traceId);
}

export async function queueFiscalRecovery(recoveryData = {}) {
    const traceId = _safeTrim(recoveryData.traceId) || makeTraceId("fiscal-rec");
    const transactionId = _safeTrim(recoveryData.transactionId);
    if (!transactionId || transactionId.length > 128) {
        return {
            queued: false,
            error: "TRANSACTION_ID_REQUIRED",
            traceId,
        };
    }
    try {
        const queued = await _queueCompensation({
            kind: recoveryData.kind || "FISCAL_LEDGER",
            transactionId,
            bookingIds: recoveryData.bookingIds,
            orderId: recoveryData.orderId,
            refundId: recoveryData.refundId,
            totalAmount: recoveryData.totalAmount === undefined || recoveryData.totalAmount === null
                ? null
                : _readRequiredLedgerAmount(recoveryData, "totalAmount", recoveryData.totalAmount, "FISCAL_RECOVERY_AMOUNT_INVALID"),
            paymentMethod: recoveryData.paymentMethod,
            operationDescription: recoveryData.operationDescription || "Fiscal recovery",
            movementType: recoveryData.movementType || recoveryData.tipoMovimiento,
            phase: recoveryData.phase,
            origin: recoveryData.origin || "FISCAL_RECOVERY",
            traceId,
            lastError: recoveryData.lastError,
            alertRequired: false,
            recoveryProcessor: recoveryData.recoveryProcessor || null,
            recoveryScope: recoveryData.recoveryScope || null,
            fiscalPayload: recoveryData.fiscalPayload || null,
        });
        return {
            queued: Boolean(queued?.created || queued?.duplicate),
            created: Boolean(queued?.created),
            duplicate: Boolean(queued?.duplicate),
            traceId,
        };
    } catch (err) {
        log.error("queueFiscalRecovery failed", { traceId, error: err?.message });
        return { queued: false, traceId, error: "QUEUE_FAILED" };
    }
}

// ============================================================================
// VERIFY FISCAL HASH CHAIN INTEGRITY
// ============================================================================

export async function verifyFiscalHashChainIntegrity(options = {}) {
    const traceId = options.traceId || makeTraceId("hash-audit");
    const batchSize = Number(options.limit) || LEDGER_PAGE_SIZE;
    const breaks = [];
    const unverifiable = [];
    try {
        let movements = await dalQuery(MOVIMIENTOS_CAJA_COL)
            .gt("sequenceNumber", 0)
            .ne("recordSource", "SMOKE_TEST")
        .ne("recordSource", TPV_LEDGER_SOURCE)
            .ascending("sequenceNumber")
            .limit(batchSize)
            .find({ consistencyMode: "strong" });

        let checked = 0;
        let hashesVerified = 0;
        let expectedPreviousHash = GENESIS_HASH;
        let hasMore = false;
        let page = 1;
        const firstPageItems = (movements.items || []);
        const firstSequence = Number(firstPageItems[0]?.sequenceNumber);
        if (Number.isFinite(firstSequence) && firstSequence > 1) {
            breaks.push({
                movementId: firstPageItems[0]?._id || null,
                numSerieFactura: readInvoiceNumber(firstPageItems[0] || {}),
                reason: "GLOBAL_PREDECESSOR_MISSING",
                firstSequence,
            });
        }
        while (true) {
            for (const mov of (movements.items || [])) {
                checked += 1;
                const movementId = mov?._id || null;
                const invoiceNumber = readInvoiceNumber(mov);
                const hash = _safeTrim(mov?.hash).toLowerCase();
                const previousRecordHash = _safeTrim(mov?.previousRecordHash).toLowerCase();

                const hashFieldsMissing = !hash || !previousRecordHash;
                const hashFieldsInvalid = !/^[a-f0-9]{64}$/.test(hash) || !/^[a-f0-9]{64}$/.test(previousRecordHash);
                if (hashFieldsMissing || hashFieldsInvalid) {
                    breaks.push({
                        movementId,
                        numSerieFactura: invoiceNumber,
                        reason: hashFieldsMissing ? "HASH_FIELDS_MISSING" : "HASH_FIELDS_INVALID",
                        hasHash: Boolean(hash),
                        hasPreviousRecordHash: Boolean(previousRecordHash),
                    });
                    expectedPreviousHash = hash || expectedPreviousHash;
                    continue;
                }

                if (previousRecordHash !== expectedPreviousHash) {
                    breaks.push({
                        movementId,
                        numSerieFactura: invoiceNumber,
                        reason: "PREDECESSOR_HASH_MISMATCH",
                        expected: expectedPreviousHash,
                        actual: previousRecordHash,
                    });
                }

                const rawTimestamp = readMovementField(mov, "recordTimestamp");
                const generatedAt = rawTimestamp instanceof Date
                    ? rawTimestamp
                    : new Date(rawTimestamp || "");
                if (!rawTimestamp || Number.isNaN(generatedAt.getTime())) {
                    unverifiable.push({
                        movementId,
                        numSerieFactura: invoiceNumber,
                        reason: "HASH_TIMESTAMP_UNAVAILABLE",
                    });
                    expectedPreviousHash = hash;
                    continue;
                }

                // Rebuild the exact internal fiscal payload from canonical fields.
                // The CMS hook may store physical field names (e.g. NIFEmisor);
                // normalizeMovementKeys handles historical aliases and
                // readMovementField resolves the physical SSOT fields.
                const normalizedMovement = normalizeMovementKeys({ ...mov });
                for (const field of ["nifEmisor", "nifDestinatario", "irpfWithholdingAmount"]) {
                    const value = readMovementField(mov, field);
                    if (value !== undefined && value !== null) normalizedMovement[field] = value;
                }
                const isOnlineEventLogMovement =
                    _safeTrim(mov?.channelType).toUpperCase() === CHANNEL_TYPE.ONLINE;
                const hashPayload = isOnlineEventLogMovement
                    ? buildEventLogFiscalChainPayload(normalizedMovement, generatedAt)
                    : _buildInternalFiscalChainPayload(normalizedMovement, generatedAt);
                const computedHash = (await hashChain(previousRecordHash, hashPayload)).toLowerCase();
                if (computedHash !== hash) {
                    breaks.push({
                        movementId,
                        numSerieFactura: invoiceNumber,
                        reason: "HASH_CONTENT_MISMATCH",
                    });
                } else {
                    hashesVerified++;
                }

                expectedPreviousHash = hash;
            }
            if (!movements.hasNext()) break;
            if (page >= MAX_LEDGER_BATCH_PAGES) {
                hasMore = true;
                break;
            }
            movements = await movements.next();
            page += 1;
        }

        if (breaks.length > 0) {
            await logAuditEvent("FISCAL_CHAIN_CORRUPTED", "CRITICAL", `Detectadas ${breaks.length} rupturas en la cadena de facturas`, { breaksCount: breaks.length, details: breaks.slice(0, 5) }, traceId, "system", "backend/cajas.web.js");
        }

        const hashContentComplete = unverifiable.length === 0 && hashesVerified === checked;
        const complete = !hasMore && hashContentComplete;
        return {
            status: breaks.length > 0
                ? "INTEGRITY_COMPROMISED"
                : !complete ? "PARTIAL" : "SUCCESS",
            data: {
                checked,
                hashesVerified,
                hashContentComplete,
                unverifiableCount: unverifiable.length,
                unverifiable: unverifiable.slice(0, 10),
                breaksCount: breaks.length,
                breaks,
                complete,
                hasMore,
            },
            error: hasMore
                ? { code: "AUDIT_PAGE_LIMIT", message: "Auditoria parcial: quedan movimientos por comprobar." }
                : unverifiable.length > 0
                    ? { code: "AUDIT_HASH_CONTENT_UNVERIFIABLE", message: "No se pudo reconstruir el contenido firmado de todos los movimientos." }
                    : null,
        };
    } catch (err) {
        log.error("verifyFiscalHashChainIntegrity failed", { traceId, error: err?.message });
        return { status: "ERROR", data: null, error: { code: "AUDIT_FAIL", message: "No se pudo completar la auditoria fiscal." } };
    }
}

// ============================================================================
// getMovimientoByBooking
// ============================================================================

export const getMovimientoByBooking = webMethod(
    Permissions.SiteMember,
    async ({ bookingId } = {}) => {
        const traceId = makeTraceId("mov-by-bkg");
        const cleanId = _safeTrim(bookingId);

        if (!cleanId) {
            return {
                status: "ERROR",
                meta: { traceId },
                data: null,
                error: { code: "INVALID_PAYLOAD", message: "bookingId is required" },
            };
        }

        try {
            await requireStaffCollaboratorAccess(traceId);

            const canonical = await dalQuery(MOVIMIENTOS_CAJA_COL)
                .hasSome("linkedBookingIds", [cleanId])
                .limit(5)
                .find({ consistencyMode: "strong" });

            let items = canonical.items || [];

            if (items.length === 0) {
                // Read-only compatibility for historical CSV/single-string rows.
                const exact = await dalQuery(MOVIMIENTOS_CAJA_COL)
                    .eq("linkedBookingIds", cleanId)
                    .limit(5)
                    .find({ consistencyMode: "strong" });
                items = exact.items || [];
            }

            // The CMS field is ARRAY_STRING. hasSome handles canonical arrays;
            // eq retains exact-match compatibility for historical scalar rows.
            // Do not use contains(): Wix Data contains() is for String/Reference,
            // not array fields, and substring matching could return false positives.

            if (items.length === 0) {
                return {
                    status: "ERROR",
                    meta: { traceId },
                    data: null,
                    error: { code: "MOVEMENT_NOT_FOUND", message: "No fiscal movement linked to booking" },
                };
            }

            const readMovementTimestamp = (movement) => {
                const rawTimestamp = movement?.recordTimestamp ?? movement?._createdDate;
                if (rawTimestamp === undefined || rawTimestamp === null || rawTimestamp === "") {
                    throw new Error("MOVEMENT_TIMESTAMP_MISSING");
                }
                const timestamp = rawTimestamp instanceof Date
                    ? rawTimestamp
                    : new Date(rawTimestamp);
                if (Number.isNaN(timestamp.getTime())) {
                    throw new Error("MOVEMENT_TIMESTAMP_INVALID");
                }
                return timestamp.getTime();
            };
            const mov = items.sort(
                (a, b) => readMovementTimestamp(b) - readMovementTimestamp(a)
            )[0];

            return {
                status: "SUCCESS",
                meta: { traceId },
                data: {
                    _id: mov._id,
                    numSerieFactura: readInvoiceNumber(mov),
                    fechaExpedicionFactura: readInvoiceIssueDate(mov),
                    totalAmount: readTotalAmount(mov),
                    nifEmisor: readMovementField(mov, "nifEmisor") || null,
                    // Internal ledger uses canonical "hash". The public receipt
                    // DTO names the proof "recordHash" for its QR contract only.
                    // previousRecordHash and digitalSignature stay private.
                    recordHash: readMovementHash(mov) || null,
                    verificationQR: mov.verificationQR || null,
                    recordTimestamp: readMovementField(mov, "recordTimestamp") || null,
                    operationDescription: readMovementField(mov, "operationDescription") || null,
                    tipoFactura: readInvoiceType(mov) || null,
                },
                error: null,
            };
        } catch (err) {
            log.error("getMovimientoByBooking failed", {
                traceId,
                bookingId: cleanId,
                error: err?.message,
            });
            const accessDenied = err?.code === "FORBIDDEN" || err?.code === "UNAUTHORIZED";
            return {
                status: "ERROR",
                meta: { traceId },
                data: null,
                error: {
                    code: accessDenied ? err.code : "LEDGER_LOOKUP_FAILED",
                    message: accessDenied ? err.message : "Ledger lookup failed",
                    traceId,
                },
            };
        }
    }
);
