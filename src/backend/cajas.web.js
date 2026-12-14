/*
=============================================================================
MODULE: backend/cajas.web.js
VERSION: v5016-CANONICAL-READ
REPO: https://github.com/nachoortegazgz/marianmadridz.git
RESPONSIBILITY: cashier fiscal ledger, daily Z closures, Veri*factu SHA-256
                chain integrity and fiscal persistence.
STANDARDS: G10 ASCII Strict. Cero suppressAuth. WIX_PAYMENTS es el metodo online canonico.
=============================================================================
*/

import { webMethod, Permissions } from "wix-web-module";
import { getSecretValue } from "backend/secretAccess";
import { fetch } from "wix-fetch";

import {
    query as dalQuery,
    getItem as dalGet,
    insertItem as dalInsert,
    updateItem as dalUpdate,
    saveItem as dalSave,
} from "backend/dataAccess";

import {
    BUSINESS_COLLECTIONS,
    OPERATIONAL_COLLECTIONS,
    SINGLETONS,
    SDK_CONFIG,
    MOVEMENT_TYPE,
    PAYMENT_METHOD,
    CHANNEL_TYPE,
    CASH_REGISTER_STATUS,
    TIPO_FACTURA,
    FISCAL_ROLE,
    CONTROL_TYPE,
    EVENT_TYPE,
    TPV_LEDGER_SOURCE,
    TPV_COLLECTIONS,
    normalizeMovementKeys,
    AEAT_TPV_FISCAL_WRITES_ENABLED,
    LEGACY_CAJAS_FISCAL_WRITES_ENABLED,
    resolveAeatEnvironment,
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
import { queryTpvRecords, latestTpvSession } from "backend/tpv/tpvRepository";
import { buildVerifactuQrUrl } from "backend/aeatQr";


import { SECRETS } from "backend/mmSecrets";
import { getMyStaffContext, requireStaffCollaboratorAccess, rateLimiter } from "backend/security";
import { hashSHA256, hashChain } from "backend/securityEngine";

import {
    makeTraceId,
    _roundMoney,
    _safeTrim,
    _cleanText,
    _stableSerialize,
    _readDate,
    parseFiniteNumber,
    withTimeout,
} from "public/mmUtils";

import { logger } from "backend/logger";
import { formatAEATDate } from "backend/fiscalDateUtils";
import { normalizeError } from "backend/booking/bookingCore";
import { _toPublicError } from "backend/responseUtils";
import { logAuditEvent } from "backend/audit";
import {
    acquireFiscalLedgerLock,
    allocateFiscalSequence,
    assertFiscalLedgerLock,
    getCashRegisterSingleton,
    releaseFiscalLedgerLock,
    rollbackFiscalSequence,
} from "backend/fiscalLedgerLock";

const log = logger;

// ============================================================================
// CONSTANTS (ALN-01..ALN-07)
// ============================================================================

const CASH_REGISTER_ID = SINGLETONS.CAJA_PRINCIPAL;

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

function _hasOpenCashierSession(cashRegister) {
    if (!cashRegister ||
        _safeTrim(cashRegister.cashRegisterStatus).toUpperCase() !== CASH_REGISTER_STATUS.ABIERTA) return false;
    const openedAt = cashRegister.openedAt instanceof Date
        ? cashRegister.openedAt
        : new Date(cashRegister.openedAt || "");
    if (Number.isNaN(openedAt.getTime())) return false;
    try {
        return !_effectiveSessionClosedAt(cashRegister);
    } catch {
        return false;
    }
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


const VAT_ACCRUAL_DEVENGADO = "DEVENGADO";
const VAT_ACCRUAL_ANTICIPADO = "ANTICIPADO";
const VAT_ACCRUAL_APLICACION_ANTICIPO = "APLICACION_ANTICIPO";

const MOVIMIENTOS_CAJA_COL = BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA;
const CAJA_ACTUAL_COL = BUSINESS_COLLECTIONS.CAJA_ACTUAL;
const HISTORICO_CIERRES_Z_COL = BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z;
const CONTROL_OPERATIVO_COL = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;

const LEDGER_SCHEMA_VERSION = "LEDGER_V5_FISCAL";
const GENESIS_HASH = "0".repeat(64);
const MAX_LEDGER_BATCH_PAGES = 50;
const LEDGER_PAGE_SIZE = 200;

const FISCAL_SIGNER_TIMEOUT_MS = 10000;
const SECRET_CACHE_TTL_MS = 300000;
const _secretCache = new Map();

const SIGNER_FAILURE_THRESHOLD = 3;
const SIGNER_OPEN_MS = 60000;
let _signerState = { failures: 0, openUntil: 0 };

const MONTO_OBLIGA_NIF_TERCERO = 300;
const MONEY_EPSILON_FISCAL = 0.02;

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

function _normalizeLinkedBookingIds(value) {
    const values = Array.isArray(value) ? value : String(value || "").split(",");
    return Array.from(new Set(values.map((id) => String(id || "").trim()).filter(Boolean)));
}

function _linkedBookingValue(value) {
    const ids = _normalizeLinkedBookingIds(value);
    return ids.length ? ids : null;
}

async function _rateLimitOrThrow(surface, key, traceId) {
    const rl = await rateLimiter({ surface, key });
    if (!rl.allowed) {
        const e = new Error(`RATE_LIMITED: retryAfter=${rl.retryAfter}`);
        e.code = "RATE_LIMITED";
        e.meta = { retryAfter: rl.retryAfter, surface, traceId };
        throw e;
    }
}

async function _getCachedSecret(name) {
    const now = Date.now();
    const entry = _secretCache.get(name);
    if (entry && (now - entry.at) < SECRET_CACHE_TTL_MS) {
        return entry.value;
    }
    const value = await getSecretValue(name);
    _secretCache.set(name, { value, at: now });
    return value;
}

export function _invalidateSecretCache() {
    _secretCache.clear();
}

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

async function validateFiscalConfig(traceId = "init") {
    const key = await _getCachedSecret(SECRETS.FISCAL_KEY);
    const nif = await _getCachedSecret(SECRETS.FISCAL_NIF_EMISOR);
    if (!key || key.length < 32) {
        log.error("CONFIGURACION_FISCAL_INVALIDA: Clave fiscal ausente o demasiado corta", { traceId });
        throw new Error("CONFIGURACION_FISCAL_INVALIDA");
    }
    if (!nif || nif.length < 9) {
        log.error("CONFIGURACION_FISCAL_INVALIDA: NIF emisor ausente o invalido", { traceId });
        throw new Error("CONFIGURACION_FISCAL_INVALIDA");
    }
    return true;
}

async function _getFiscalKeys() {
    const [key, nif] = await Promise.all([
        _getCachedSecret(SECRETS.FISCAL_KEY),
        _getCachedSecret(SECRETS.FISCAL_NIF_EMISOR),
    ]);
    if (!key || !nif) throw new Error("CONFIGURACION_FISCAL_INVALIDA");
    return { fiscalKey: key, nifEmisor: _safeTrim(nif).toUpperCase() };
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
function _manualTransactionFingerprint(movement) {
    return {
        totalAmount: Number(movement.totalAmount),
        paymentMethod: _safeTrim(movement.paymentMethod).toUpperCase(),
        movementType: _safeTrim(movement.movementType).toUpperCase(),
        channelType: _safeTrim(movement.channelType).toUpperCase(),
        tipoImpositivo: Number(movement.tipoImpositivo),
        lineItems: Array.isArray(movement.lineItems) ? movement.lineItems : [],
        nifDestinatario: _safeTrim(movement.nifDestinatario).toUpperCase(),
        recipientLegalName: _cleanText(movement.recipientLegalName || "", 200),
        isB2B: movement.isB2B === true,
        tipoFactura: _safeTrim(movement.tipoFactura).toUpperCase(),
        operationDescription: _cleanText(movement.operationDescription || "", 500),
    };
}

async function _matchesManualTransactionReplay(existingMovement, transactionId, requestFingerprint) {
    const claimId = `LEDGER_TX_${await hashSHA256(transactionId)}`;
    const existingClaim = await dalGet(CONTROL_OPERATIVO_COL, claimId, "strong");
    const existingFingerprint = existingClaim?.payload?.requestFingerprint ||
        await hashSHA256(_stableSerialize(_manualTransactionFingerprint(existingMovement)));
    return existingFingerprint === requestFingerprint;
}

function validateFiscalMovementContract(movement) {
    const numericFields = ["amount", "totalAmount", "accountingAmount", "taxBase", "taxAmount", "tipoImpositivo"];
    for (const field of numericFields) {
        if (typeof movement?.[field] !== "number" || !Number.isFinite(movement[field])) {
            return { ok: false, code: "FISCAL_MOVEMENT_NUMERIC_FIELD_INVALID", field };
        }
    }
    if (movement.tipoImpositivo < 0 || movement.tipoImpositivo > 1) {
        return { ok: false, code: "FISCAL_MOVEMENT_TAX_RATE_INVALID", field: "tipoImpositivo" };
    }
    const required = [
        "transactionId", "hash", "previousRecordHash", "sequenceNumber",
        "tipoFactura", "fiscalPeriod", "staffResourceId",
    ];
    const missing = required.filter((field) => {
        const value = movement?.[field];
        return value === undefined || value === null ||
            (typeof value === "string" && !value.trim());
    });
    if (!Number.isSafeInteger(Number(movement?.sequenceNumber)) || Number(movement.sequenceNumber) < 1) {
        if (!missing.includes("sequenceNumber")) missing.push("sequenceNumber");
    }
    return missing.length
        ? { ok: false, code: "FISCAL_MOVEMENT_INCOMPLETE", missing }
        : { ok: true };
}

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

async function _computeSignature(currentHash, traceId) {
    if (Date.now() < _signerState.openUntil) {
        log.warn("Fiscal signer circuit OPEN; rejecting fast", { traceId });
        throw new Error("FISCAL_SIGN_FAIL: circuit breaker open");
    }

    try {
        const endpoint = await _getCachedSecret(SECRETS.FISCAL_SIGNER_ENDPOINT);
        const bearer = await _getCachedSecret(SECRETS.FISCAL_SIGNER_BEARER);

        if (!endpoint || !bearer) {
            log.error("FISCAL_SIGNER_NOT_CONFIGURED", { traceId });
            throw new Error("FISCAL_SIGN_FAIL: signer endpoint not configured");
        }

        const response = await withTimeout(
            fetch(endpoint, {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${bearer}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    hash: currentHash,
                    hashAlgorithm: "SHA-256",
                    signatureAlgorithm: "RSASSA-PKCS1-v1_5-SHA-256",
                }),
            }),
            FISCAL_SIGNER_TIMEOUT_MS,
            "fiscal_signer"
        );

        if (!response.ok) {
            const errBody = await response.text().catch(() => "");
            throw new Error(`FISCAL_SIGNER_HTTP_${response.status}: ${errBody.slice(0, 200)}`);
        }

        const data = await response.json();
        if (!data?.signature) throw new Error("FISCAL_SIGNER_INVALID_RESPONSE");

        _signerState.failures = 0;
        _signerState.openUntil = 0;
        return data.signature;
    } catch (err) {
        _signerState.failures++;
        if (_signerState.failures >= SIGNER_FAILURE_THRESHOLD) {
            _signerState.openUntil = Date.now() + SIGNER_OPEN_MS;
            log.error("Fiscal signer circuit OPEN", {
                failures: _signerState.failures,
                openUntilMs: SIGNER_OPEN_MS,
                traceId,
            });
        }
        log.error("_computeSignature failed", { error: err?.message, traceId });
        throw new Error(`FISCAL_SIGN_FAIL: ${err?.message}`);
    }
}

function _generateVerificationQR(numSerieFactura, nifEmisor, fechaExpedicionFactura, totalAmount) {
    return buildVerifactuQrUrl({
        issuerTaxId: nifEmisor,
        invoiceNumber: numSerieFactura,
        issueDate: fechaExpedicionFactura,
        totalAmount,
    });
}

async function _getLastMovement() {
    const res = await dalQuery(MOVIMIENTOS_CAJA_COL)
        .gt("sequenceNumber", 0)
        .ne("recordSource", "SMOKE_TEST")
        .ne("recordSource", TPV_LEDGER_SOURCE)
        .descending("sequenceNumber")
        .limit(20)
        .find(STRONG_READ);
    return (res?.items || [])[0] || null;
}

function _madridDateKey(value) {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString("sv-SE", { timeZone: SDK_CONFIG.TZ });
}

async function _assertPeriodNotClosed(operationDate, traceId) {
    // Canonical source: immutable Ticket Z. operationDate wins; openedAt is
    // the session-day fallback; generatedAt is only the final fallback.
    const tickets = await queryTpvRecords(TPV_COLLECTIONS.TICKET_Z, undefined, {
        limit: 1000,
        maxRecords: 10000,
    });
    let latestSession = null;
    for (const ticket of tickets) {
        if (ticket?.closed !== true) continue;
        let ticketDay = _madridDateKey(ticket.operationDate);
        if (!ticketDay && ticket.openedAt) ticketDay = _madridDateKey(ticket.openedAt);
        if (!ticketDay && ticket.sessionId) {
            if (!latestSession) latestSession = await latestTpvSession();
            if (latestSession?.sessionId === ticket.sessionId) {
                ticketDay = _madridDateKey(latestSession.operationDate) ||
                    _madridDateKey(latestSession.openedAt);
            }
        }
        if (!ticketDay) ticketDay = _madridDateKey(ticket.generatedAt);
        if (ticketDay === operationDate) {
            log.error("PERIOD_CLOSED: Ticket Z canonico encontrado", {
                operationDate, reportId: ticket.reportId || null, traceId,
            });
            throw new Error("PERIOD_CLOSED: No se pueden insertar movimientos en un periodo con cierre Z");
        }
    }

    // Read-only compatibility fallback for periods closed before Ticket Z.
    const existingZ = await dalGet(HISTORICO_CIERRES_Z_COL, `Z_${operationDate}`, "strong");
    if (existingZ) {
        log.error("PERIOD_CLOSED: Cierre histórico encontrado", { operationDate, traceId });
        throw new Error("PERIOD_CLOSED: No se pueden insertar movimientos en un periodo con cierre Z");
    }
}

function _resolveFiscalBase({ amount, taxRate, taxBase, taxAmount, irpfWithholdingAmount, surchargeAmount }) {
    const hasTaxBase = taxBase !== undefined && taxBase !== null;
    const hasTaxAmount = taxAmount !== undefined && taxAmount !== null;
    if (hasTaxBase !== hasTaxAmount) {
        return { ok: false, code: "FISCAL_TAX_BREAKDOWN_INCOMPLETE", message: "Base imponible y cuota deben proporcionarse conjuntamente." };
    }

    let base;
    let resolvedTaxAmount;
    if (hasTaxBase) {
        base = parseFiniteNumber(taxBase) ?? Number.NaN;
        resolvedTaxAmount = parseFiniteNumber(taxAmount) ?? Number.NaN;
        if (!Number.isFinite(base) || base < 0 ||
            !Number.isFinite(resolvedTaxAmount) || resolvedTaxAmount < 0) {
            return { ok: false, code: "FISCAL_TAX_BREAKDOWN_INVALID", message: "Base imponible o cuota inválida." };
        }
        base = _roundMoney(base);
        resolvedTaxAmount = _roundMoney(resolvedTaxAmount);
        if (Math.abs(_roundMoney(base * taxRate) - resolvedTaxAmount) > MONEY_EPSILON_FISCAL) {
            return { ok: false, code: "FISCAL_TAX_RATE_MISMATCH", message: "La base y la cuota no coinciden con el tipo impositivo declarado.", base, taxAmount: resolvedTaxAmount };
        }
    } else {
        base = _roundMoney((amount + irpfWithholdingAmount - surchargeAmount) / (1 + taxRate));
        resolvedTaxAmount = _roundMoney(base * taxRate);
    }

    if (!Number.isFinite(base) || base < 0 ||
        !Number.isFinite(resolvedTaxAmount) || resolvedTaxAmount < 0) {
        return { ok: false, code: "FISCAL_TAX_BREAKDOWN_INVALID", message: "El cálculo fiscal produjo una base o cuota inválida." };
    }
    const expectedTotal = _roundMoney(
        base + resolvedTaxAmount + surchargeAmount - irpfWithholdingAmount
    );
    if (Math.abs(expectedTotal - amount) > MONEY_EPSILON_FISCAL) {
        return {
            ok: false,
            code: "CUADRE_FISCAL_INVALIDO",
            message: `Base ${base} + IVA ${resolvedTaxAmount} + RE ${surchargeAmount} - Ret ${irpfWithholdingAmount} = ${expectedTotal}, importe ${amount}`,
            base,
            taxAmount: resolvedTaxAmount,
        };
    }
    return { ok: true, base, taxAmount: resolvedTaxAmount };
}

// ============================================================================
// REGISTER MANUAL TRANSACTION
// ============================================================================

async function _registerManualTransactionInternal(payload, { requireStaffAccess = true } = {}) {
    const traceId = payload?.traceId || makeTraceId("manual-tx");
    try {
        if (requireStaffAccess) {
            await requireStaffCollaboratorAccess(traceId);
        }
        // This retired writer has an independent permanent-off gate. Enabling
        // the canonical AEAT TPV writer must never reactivate legacy signatures
        // or parallel QR generation in MovimientosCaja.
        if (LEGACY_CAJAS_FISCAL_WRITES_ENABLED !== true) {
            return {
                status: "ERROR",
                data: null,
                error: {
                    code: "LEGACY_FISCAL_WRITES_DISABLED",
                    message: "El writer fiscal legacy de cajas permanece retirado.",
                },
                traceId,
            };
        }
        const transactionId = _safeTrim(payload?.transactionId);
        if (!transactionId || transactionId.length > 128) {
            return {
                status: "ERROR",
                data: null,
                error: {
                    code: "TRANSACTION_ID_REQUIRED",
                    message: "transactionId es obligatorio y debe tener como máximo 128 caracteres.",
                },
                traceId,
            };
        }
        await validateFiscalConfig(traceId);
        const { nifEmisor } = await _getFiscalKeys();

        const amount = parseFiniteNumber(payload?.totalAmount);
        if (amount === null || amount <= 0) {
            return { status: "ERROR", data: null, error: { code: "INVALID_AMOUNT", message: "Importe positivo requerido" } };
        }

        const paymentMethod = _safeTrim(payload?.paymentMethod).toUpperCase();
        if (!Object.values(PAYMENT_METHOD).includes(paymentMethod)) {
            return { status: "ERROR", data: null, error: { code: "INVALID_PAYMENT_METHOD", message: "Forma de pago invalida" } };
        }

        const requestedMovementType = _safeTrim(payload?.movementType || payload?.tipoMovimiento || MOVEMENT_TYPE.VENTA).toUpperCase();
        const requestedChannelType = _safeTrim(payload?.channelType).toUpperCase();
        const channelType = requestedChannelType || (
            requestedMovementType === MOVEMENT_TYPE.VENTA_ONLINE || paymentMethod === PAYMENT_METHOD.WIX_PAYMENTS
                ? CHANNEL_TYPE.ONLINE
                : ""
        );
        if (!channelType) {
            return { status: "ERROR", data: null, error: { code: "CHANNEL_TYPE_REQUIRED", message: "El canal PRESENCIAL u ONLINE debe declararse explícitamente." }, traceId };
        }
        if (!Object.values(CHANNEL_TYPE).includes(channelType)) {
            return { status: "ERROR", data: null, error: { code: "INVALID_CHANNEL_TYPE", message: "Canal de operacion invalido" } };
        }

        // Actor identity is derived from the authenticated member, never from
        // a resourceId supplied by the browser. Non-presential system flows
        // keep a non-personal source label.
        let resourceId = channelType === CHANNEL_TYPE.PRESENCIAL ? "" :
            (channelType === CHANNEL_TYPE.ONLINE ? "ONLINE" : "CAJA_LOCAL");
        if (channelType === CHANNEL_TYPE.PRESENCIAL) {
            const staffContext = await getMyStaffContext(traceId);
            if (!staffContext?.resourceId) {
                return {
                    status: "ERROR",
                    data: null,
                    error: { code: "STAFF_CONTEXT_REQUIRED", message: "No se pudo resolver el operador autenticado." },
                    traceId,
                };
            }
            resourceId = staffContext.resourceId;
        }
        const movementType = requestedMovementType;
        const isRefundMovement = [
            MOVEMENT_TYPE.REEMBOLSO,
            MOVEMENT_TYPE.DEVOLUCION,
            MOVEMENT_TYPE.DEVOLUCION_SERVICIO,
        ].includes(movementType);
        const operationDescription = _cleanText(payload?.operationDescription || payload?.description || "Venta mostrador", 500);

        const inDto = normalizeMovementKeys({ ...(payload || {}) });
        const eventType = _safeTrim(inDto.eventType).toUpperCase() || (
            [MOVEMENT_TYPE.REEMBOLSO, MOVEMENT_TYPE.DEVOLUCION, MOVEMENT_TYPE.DEVOLUCION_SERVICIO].includes(movementType)
                ? EVENT_TYPE.RECTIFICATIVA
                : movementType === MOVEMENT_TYPE.AJUSTE
                    ? EVENT_TYPE.AJUSTE
                    : EVENT_TYPE.VENTA_LINEA
        );

        const nifDestinatario = _safeTrim(inDto.nifDestinatario) || null;
        const recipientLegalName = _cleanText(inDto.recipientLegalName || "", 200) || null;
        const isB2B = inDto.isB2B === true;
        const requiresTaxId = isB2B || amount >= MONTO_OBLIGA_NIF_TERCERO;

        if (requiresTaxId && !nifDestinatario) {
            return {
                status: "ERROR", data: null,
                error: {
                    code: "RECIPIENT_TAX_ID_REQUIRED",
                    message: `Ventas B2B o > ${MONTO_OBLIGA_NIF_TERCERO} EUR requieren NIF del tercero`,
                },
            };
        }

        if (requiresTaxId && !recipientLegalName) {
            return {
                status: "ERROR", data: null,
                error: {
                    code: "RECIPIENT_LEGAL_NAME_REQUIRED",
                    message: `Ventas B2B o > ${MONTO_OBLIGA_NIF_TERCERO} EUR requieren razon social del tercero`,
                },
            };
        }

        const readOptionalFiscalNumber = (value, field, max = null) => {
            if (value === undefined || value === null) return 0;
            const parsed = parseFiniteNumber(value);
            if (parsed === null || parsed < 0 ||
                (max !== null && parsed > max)) {
                const error = new Error("FISCAL_NUMERIC_FIELD_INVALID:" + field);
                error.code = "FISCAL_NUMERIC_FIELD_INVALID";
                error.meta = { field };
                throw error;
            }
            return parsed;
        };
        const rawTaxRate = inDto.tipoImpositivo;
        const taxRate = parseFiniteNumber(rawTaxRate) ?? Number.NaN;
        if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 1) {
            return {
                status: "ERROR",
                data: null,
                error: { code: "FISCAL_TAX_RATE_REQUIRED", message: "tipoImpositivo es obligatorio y debe ser una proporción entre 0 y 1." },
                traceId,
            };
        }
        const irpfWithholdingRate = readOptionalFiscalNumber(inDto.irpfWithholdingRate, "irpfWithholdingRate", 1);
        const withholdingBase = readOptionalFiscalNumber(inDto.withholdingBase, "withholdingBase");
        let irpfWithholdingAmount = readOptionalFiscalNumber(inDto.irpfWithholdingAmount, "irpfWithholdingAmount");

        if (irpfWithholdingRate > 0 && withholdingBase > 0 && irpfWithholdingAmount === 0) {
            irpfWithholdingAmount = _roundMoney(withholdingBase * irpfWithholdingRate);
        }

        const surchargeRate = readOptionalFiscalNumber(inDto.surchargeRate, "surchargeRate", 1);
        let surchargeAmount = readOptionalFiscalNumber(inDto.surchargeAmount, "surchargeAmount");

        if (surchargeRate > 0 && surchargeAmount === 0) {
            const baseForSurcharge = inDto.taxBase === undefined || inDto.taxBase === null
                ? _roundMoney((amount + irpfWithholdingAmount) / (1 + taxRate))
                : _readRequiredLedgerAmount(
                    inDto, "taxBase", inDto.taxBase, "FISCAL_NUMERIC_FIELD_INVALID"
                );
            surchargeAmount = _roundMoney(baseForSurcharge * surchargeRate);
        }

        const rawFiscalRole = _safeTrim(inDto.fiscalRole).toUpperCase();
        const fiscalRole = (rawFiscalRole === FISCAL_ROLE.EMISOR || rawFiscalRole === FISCAL_ROLE.RECEPTOR)
            ? rawFiscalRole
            : FISCAL_ROLE.EMISOR;

        const linkedAdvanceId = _safeTrim(inDto.linkedAdvanceId) || null;
        const vatAccrualStatus = _safeTrim(inDto.vatAccrualStatus)
            || (movementType === MOVEMENT_TYPE.ANTICIPO
                ? VAT_ACCRUAL_ANTICIPADO
                : linkedAdvanceId
                    ? VAT_ACCRUAL_APLICACION_ANTICIPO
                    : VAT_ACCRUAL_DEVENGADO);

        const bankReconciliationReference = _safeTrim(inDto.bankReconciliationReference) || null;
        const tipoFacturaIn = _safeTrim(inDto.tipoFactura) || null;
        const correctionReason = _safeTrim(inDto.correctionReason) || null;
        const previousInvoiceId = _safeTrim(inDto.previousInvoiceId) || null;
        const issuerInvoiceNumber = _safeTrim(inDto.issuerInvoiceNumber) || null;

        const transactionFingerprint = await hashSHA256(_stableSerialize(_manualTransactionFingerprint({
            totalAmount: amount,
            paymentMethod,
            movementType,
            channelType,
            tipoImpositivo: taxRate,
            lineItems: inDto.lineItems || [],
            nifDestinatario,
            recipientLegalName,
            isB2B,
            tipoFactura: tipoFacturaIn || TIPO_FACTURA.F1,
            operationDescription,
        })));

        const existingRes = await dalQuery(MOVIMIENTOS_CAJA_COL)
            .eq("transactionId", transactionId)
            .limit(2)
            .find(STRONG_READ);

        if (existingRes?.items?.length > 1) {
            return {
                status: "ERROR", data: null,
                error: { code: "TRANSACTION_ID_AMBIGUOUS", message: "transactionId identifica varios movimientos; requiere reconciliación." },
                traceId,
            };
        }
        if (existingRes?.items?.length === 1) {
            const existingMovement = existingRes.items[0];
            const replayMatches = await _matchesManualTransactionReplay(
                existingMovement,
                transactionId,
                transactionFingerprint,
            );
            if (!replayMatches) {
                return {
                    status: "ERROR", data: null,
                    error: { code: "TRANSACTION_ID_PAYLOAD_CONFLICT", message: "transactionId ya fue utilizado con datos diferentes." },
                    traceId,
                };
            }
            log.info("Ledger idempotent duplicate detected", { transactionId, traceId });
            const cashProjection = await _updateCajaActual(existingMovement, traceId);
                // Retry projection if the fiscal movement survived a prior partial attempt.
                if (cashProjection?.status !== "SUCCESS") {
                    return {
                        status: "PARTIAL",
                        data: existingMovement,
                        error: { code: "CASH_PROJECTION_PENDING", message: "Movimiento fiscal persistido; CajaActual requiere reconciliacion." },
                        idempotent: true,
                        cashProjectionStatus: cashProjection?.status || "UNKNOWN",
                    };
                }
                return { status: "SUCCESS", data: existingMovement, error: null, idempotent: true, cashProjectionStatus: "SUCCESS" };
        }

        const currentCashRegister = await getCashRegisterSingleton();
        // Idempotent retries return the original movement before consuming the
        // per-operator rate limit; only new operations are rate-limited.
        await _rateLimitOrThrow("cajas.registerManualTransaction", resourceId, traceId);

        const operationDate = new Date().toLocaleDateString("sv-SE", { timeZone: SDK_CONFIG.TZ });
        await _assertPeriodNotClosed(operationDate, traceId);
        if (channelType === CHANNEL_TYPE.PRESENCIAL && !_hasOpenCashierSession(currentCashRegister)) {
            return { status: "ERROR", data: null, error: { code: "CAJA_SESSION_NOT_OPEN", message: "No se pueden registrar cobros presenciales sin una sesión de caja abierta y con hora de apertura válida." }, traceId };
        }

        const fiscalCalc = _resolveFiscalBase({
            amount,
            taxRate,
            taxBase: inDto.taxBase,
            taxAmount: inDto.taxAmount,
            irpfWithholdingAmount,
            surchargeAmount,
        });

        if (!fiscalCalc.ok) {
            log.warn("Fiscal cuadre failed", { traceId, code: fiscalCalc.code });
            return {
                status: "ERROR", data: null,
                error: { code: fiscalCalc.code, message: fiscalCalc.message },
            };
        }

        const taxableBaseOrNonSubjectAmount = fiscalCalc.base;
        const taxAmount = fiscalCalc.taxAmount;

        // The legacy writer must not allocate a fiscal sequence, acquire the
        // ledger lock, sign, create a Veri*Factu QR or persist a parallel record
        // while the canonical AEAT TPV write gate is closed.
        if (AEAT_TPV_FISCAL_WRITES_ENABLED !== true) {
            return {
                status: "ERROR",
                data: null,
                error: {
                    code: "FISCAL_WRITES_DISABLED",
                    message: "El writer fiscal legacy permanece deshabilitado por el gate AEAT.",
                },
                traceId,
            };
        }
        const fiscalEnvironment = resolveAeatEnvironment("TEST_EXTERNAL");
        if (fiscalEnvironment !== "TEST_EXTERNAL") {
            throw new Error("AEAT_ENVIRONMENT_NOT_ENABLED");
        }

        const ledgerLock = await acquireFiscalLedgerLock(traceId);
        let retainLedgerLock = false;
        try {
            // Recheck idempotency inside the global lock. The earlier preflight
            // is only an optimization and cannot prevent a concurrent duplicate.
            if (transactionId) {
                const lockedExisting = await dalQuery(MOVIMIENTOS_CAJA_COL)
                    .eq("transactionId", transactionId)
                    .limit(2)
                    .find(STRONG_READ);
                if (lockedExisting?.items?.length === 1) {
                    const existingMovement = lockedExisting.items[0];
                    const replayMatches = await _matchesManualTransactionReplay(
                        existingMovement,
                        transactionId,
                        transactionFingerprint,
                    );
                    if (!replayMatches) {
                        return {
                            status: "ERROR",
                            data: null,
                            error: {
                                code: "TRANSACTION_ID_PAYLOAD_CONFLICT",
                                message: "transactionId ya fue utilizado con datos diferentes.",
                            },
                            traceId,
                        };
                    }
                    const cashProjection = await _updateCajaActual(existingMovement, traceId, ledgerLock);
                    return {
                        status: cashProjection?.status === "SUCCESS" ? "SUCCESS" : "PARTIAL",
                        data: existingMovement,
                        error: cashProjection?.status === "SUCCESS" ? null : {
                            code: "CASH_PROJECTION_PENDING",
                            message: "Movimiento fiscal persistido; CajaActual requiere reconciliacion.",
                        },
                        idempotent: true,
                        cashProjectionStatus: cashProjection?.status || "UNKNOWN",
                    };
                }
                if (lockedExisting?.items?.length > 1) {
                    retainLedgerLock = true;
                    throw new Error("FISCAL_TRANSACTION_ID_AMBIGUOUS");
                }
            }

        // Revalidate after acquiring the shared lock: a Z close may have
        // completed while this writer was waiting.
        await _assertPeriodNotClosed(operationDate, traceId);
        if (channelType === CHANNEL_TYPE.PRESENCIAL) {
            const lockedCashRegister = await getCashRegisterSingleton();
            if (!_hasOpenCashierSession(lockedCashRegister)) {
                return { status: "ERROR", data: null, error: { code: "CAJA_SESSION_NOT_OPEN", message: "La sesión de caja se cerró o no está abierta; no se ha insertado el movimiento." }, traceId };
            }
        }

        const lastMovement = await _getLastMovement();
        let seq;
        try {
            seq = await allocateFiscalSequence(ledgerLock, lastMovement);
        } catch (sequenceError) {
            if (sequenceError?.code === "SEQUENCE_RESULT_UNKNOWN") retainLedgerLock = true;
            throw sequenceError;
        }
        const previousRecordHash = lastMovement?.hash || GENESIS_HASH;

        const generatedAt = new Date();

        const baseMovement = {
            sequenceNumber: seq.sequenceNumber,
            numSerieFactura: seq.numSerieFactura,
            fechaExpedicionFactura: operationDate,
            // MATRIZ v15 (MovimientosCaja, decision de usuario): amount y
            // totalAmount COEXISTEN como claves canonicas propias hasta cerrar
            // el ADR de la formula fiscal. amount = importe base cobrado;
            // totalAmount = total con impuestos. Cuadre: taxBase + taxAmount
            // == totalAmount.
            fechaOperacion: operationDate,
            fiscalPeriod: operationDate.slice(0, 7),
            movementType,
            eventType,
            paymentMethod,
            channelType: channelType || null,
            amount: taxableBaseOrNonSubjectAmount,
            totalAmount: amount,
            taxBase: taxableBaseOrNonSubjectAmount,
            taxAmount,
            tipoImpositivo: taxRate,
            accountingSign: isRefundMovement ? -1 : 1,
            accountingAmount: isRefundMovement ? -amount : amount,
            operationDescription,
            lineItems: inDto.lineItems || [],
            nifEmisor,
            schemaVersion: LEDGER_SCHEMA_VERSION,
            projectionStatus: "PROYECTADO",
            recordSource: channelType === CHANNEL_TYPE.PRESENCIAL
                ? "MANUAL_PRESENCIAL_AUTHENTICATED"
                : (_safeTrim(inDto.recordSource) || "INTERNAL"),
            staffResourceId: resourceId,
            resourceId,
            linkedBookingIds: _linkedBookingValue(inDto.linkedBookingIds),
            transactionId,
            orderId: inDto.orderId || null,
            refundId: inDto.refundId || null,

            nifDestinatario,
            recipientLegalName,
            isB2B,

            withholdingBase,
            irpfWithholdingRate,
            irpfWithholdingAmount,
            fiscalRole,

            surchargeRate,
            surchargeAmount,

            linkedAdvanceId,
            vatAccrualStatus,

            bankReconciliationReference,

            tipoFactura: tipoFacturaIn || TIPO_FACTURA.F1,
            correctionReason,
            previousInvoiceId,
            issuerInvoiceNumber,
        };

        const fiscalChainPayload = _buildInternalFiscalChainPayload({ ...baseMovement, previousRecordHash }, generatedAt);
        const movementHash = await hashChain(previousRecordHash, fiscalChainPayload);
        const movementContract = validateFiscalMovementContract({
            ...baseMovement,
            previousRecordHash,
            hash: movementHash,
        });
        if (!movementContract.ok) {
            const rolledBack = await rollbackFiscalSequence(ledgerLock, seq);
            if (!rolledBack) {
                retainLedgerLock = true;
                return {
                    status: "ERROR",
                    data: null,
                    error: {
                        code: "LEDGER_REPAIR_REQUIRED",
                        message: "No se pudo liberar la secuencia tras detectar un movimiento fiscal incompleto.",
                        missing: movementContract.missing,
                    },
                    traceId,
                };
            }
            return {
                status: "ERROR",
                data: null,
                error: {
                    code: movementContract.code,
                    message: "Faltan datos obligatorios para registrar el movimiento fiscal.",
                    missing: movementContract.missing,
                },
                traceId,
            };
        }

        let digitalSignature;
        try {
            digitalSignature = await _computeSignature(movementHash, traceId);
        } catch (signErr) {
            const rolledBack = await rollbackFiscalSequence(ledgerLock, seq);
            if (!rolledBack) {
                retainLedgerLock = true;
                log.error("FISCAL_SEQUENCE_ROLLBACK_FAILED", {
                    traceId,
                    transactionId: baseMovement.transactionId,
                    sequenceNumber: seq.sequenceNumber,
                });
                return {
                    status: "ERROR",
                    data: null,
                    error: {
                        code: "LEDGER_REPAIR_REQUIRED",
                        message: "No se pudo revertir la secuencia reservada; el bloqueo fiscal se conserva para revision.",
                    },
                };
            }
            log.warn("Fiscal signer unavailable; queuing movement without consuming a sequence", {
                transactionId: baseMovement.transactionId,
                error: signErr?.message,
                traceId,
            });
            const recovery = await queueFiscalRecovery({
                transactionId: baseMovement.transactionId,
                bookingIds: baseMovement.linkedBookingIds,
                totalAmount: amount,
                paymentMethod,
                operationDescription,
                resourceId,
                movementType,
                phase: "WAIT_FOR_SIGNER",
                origin: "FISCAL_SIGNER_DOWN",
                traceId,
                lastError: signErr?.message || "FISCAL_SIGN_FAIL",
            });
            return {
                status: "PARTIAL",
                data: {
                    ...baseMovement,
                    previousRecordHash,
                    hash: movementHash,
                    pendingSignature: true,
                    queued: recovery.queued,
                },
                error: {
                    code: recovery.queued ? "FISCAL_SIGNATURE_PENDING" : "FISCAL_SIGNATURE_RECOVERY_QUEUE_FAILED",
                    message: recovery.queued
                        ? "La firma fiscal esta pendiente de recuperacion."
                        : "La firma fiscal esta pendiente y no se pudo registrar su recuperacion.",
                },
            };
        }

        const verificationQR = _generateVerificationQR(
            baseMovement.numSerieFactura,
            nifEmisor,
            operationDate,
            amount
        );

        const movement = {
            ...baseMovement,
            previousRecordHash,
            hash: movementHash,
            digitalSignature,
            aeatPayload: fiscalChainPayload,
            verificationQR,
            hashAlgorithm: "SHA-256",
            signatureAlgorithm: "RSASSA-PKCS1-v1_5-SHA-256",
            recordTimestamp: generatedAt,
            traceId,
            _createdDate: new Date(),
        };

        // Atomic idempotency claim: the CMS item ID is deterministic for the
        // caller-supplied transactionId. Wix rejects a second insert with the
        // same _id, unlike save/upsert. Keep the claim as an audit/recovery
        // marker; never delete it automatically after an ambiguous failure.
        if (transactionId) {
            const claimId = `LEDGER_TX_${await hashSHA256(transactionId)}`;
            try {
                await dalInsert(CONTROL_OPERATIVO_COL, {
                    _id: claimId,
                    controlType: CONTROL_TYPE.LEDGER_IDEMPOTENCY,
                    transactionId,
                    dedupeKey: transactionId,
                    status: "RESERVED",
                    payload: {
                        reservedAt: new Date().toISOString(),
                        transactionId,
                        requestFingerprint: transactionFingerprint,
                    },
                    traceId,
                    _createdDate: new Date(),
                });
            } catch (claimError) {
                let existingMovement;
                try {
                    existingMovement = await dalQuery(MOVIMIENTOS_CAJA_COL)
                        .eq("transactionId", transactionId)
                        .limit(2)
                        .find(STRONG_READ);
                } catch (readError) {
                    retainLedgerLock = true;
                    log.error("MANUAL_LEDGER_CLAIM_RECOVERY_UNKNOWN", {
                        traceId,
                        transactionId,
                        claimError: claimError?.message,
                        readError: readError?.message,
                        phase: "MOVEMENT_LOOKUP",
                    });
                    return {
                        status: "ERROR",
                        data: null,
                        error: { code: "LEDGER_RESULT_UNKNOWN", traceId },
                    };
                }
                if (existingMovement?.items?.length > 1) {
                    retainLedgerLock = true;
                    log.error("MANUAL_LEDGER_TRANSACTION_ID_AMBIGUOUS", {
                        traceId,
                        transactionId,
                        matches: existingMovement.items.length,
                    });
                    return {
                        status: "ERROR",
                        data: null,
                        error: { code: "LEDGER_REPAIR_REQUIRED", traceId },
                    };
                }
                if (existingMovement?.items?.length === 1) {
                    let replayMatches;
                    try {
                        replayMatches = await _matchesManualTransactionReplay(
                            existingMovement.items[0],
                            transactionId,
                            transactionFingerprint,
                        );
                    } catch (readError) {
                        const rolledBack = await rollbackFiscalSequence(ledgerLock, seq);
                        if (!rolledBack) retainLedgerLock = true;
                        log.error("MANUAL_LEDGER_REPLAY_CHECK_UNKNOWN", {
                            traceId,
                            transactionId,
                            readError: readError?.message,
                        });
                        return {
                            status: "ERROR",
                            data: null,
                            error: {
                                code: rolledBack ? "LEDGER_RESULT_UNKNOWN" : "LEDGER_REPAIR_REQUIRED",
                                traceId,
                            },
                        };
                    }
                    const rolledBack = await rollbackFiscalSequence(ledgerLock, seq);
                    if (!rolledBack) {
                        retainLedgerLock = true;
                        return {
                            status: "ERROR",
                            data: null,
                            error: { code: "LEDGER_REPAIR_REQUIRED", traceId },
                        };
                    }
                    if (!replayMatches) {
                        return {
                            status: "ERROR",
                            data: null,
                            error: { code: "TRANSACTION_ID_PAYLOAD_CONFLICT", traceId },
                        };
                    }
                    log.info("Ledger duplicate recovered after atomic claim", { transactionId, traceId });
                    return { status: "SUCCESS", data: existingMovement.items[0], error: null, idempotent: true };
                }
                let existingClaim;
                try {
                    existingClaim = await dalGet(CONTROL_OPERATIVO_COL, claimId, "strong");
                } catch (readError) {
                    retainLedgerLock = true;
                    log.error("MANUAL_LEDGER_CLAIM_RECOVERY_UNKNOWN", {
                        traceId,
                        transactionId,
                        claimError: claimError?.message,
                        readError: readError?.message,
                        phase: "CLAIM_LOOKUP",
                    });
                    return {
                        status: "ERROR",
                        data: null,
                        error: { code: "LEDGER_RESULT_UNKNOWN", traceId },
                    };
                }
                if (existingClaim) {
                    const rolledBack = await rollbackFiscalSequence(ledgerLock, seq);
                    if (!rolledBack) retainLedgerLock = true;
                    return {
                        status: "ERROR",
                        data: null,
                        error: {
                            code: rolledBack ? "IDEMPOTENCY_IN_PROGRESS" : "LEDGER_REPAIR_REQUIRED",
                            message: "La transaccion ya esta reservada; requiere reconciliacion antes de reintentar.",
                            traceId,
                        },
                    };
                }
                const rolledBack = await rollbackFiscalSequence(ledgerLock, seq);
                if (!rolledBack) {
                    retainLedgerLock = true;
                    log.error("MANUAL_LEDGER_CLAIM_ROLLBACK_FAILED", {
                        traceId,
                        transactionId,
                        claimError: claimError?.message,
                    });
                    return {
                        status: "ERROR",
                        data: null,
                        error: { code: "LEDGER_REPAIR_REQUIRED", traceId },
                    };
                }
                throw claimError;
            }
        }

        let saved;
        try {
            await assertFiscalLedgerLock(ledgerLock);
            saved = await dalInsert(MOVIMIENTOS_CAJA_COL, movement);
        } catch (insertError) {
            let recovered;
            try {
                recovered = await dalQuery(MOVIMIENTOS_CAJA_COL)
                    .eq(transactionId ? "transactionId" : "traceId",
                        transactionId || baseMovement.transactionId)
                    .limit(2)
                    .find(STRONG_READ);
            } catch (readError) {
                retainLedgerLock = true;
                log.error("MANUAL_LEDGER_RESULT_UNKNOWN", {
                    traceId,
                    transactionId: baseMovement.transactionId,
                    insertError: insertError?.message,
                    readError: readError?.message,
                });
                return {
                    status: "ERROR",
                    data: null,
                    error: {
                        code: "LEDGER_RESULT_UNKNOWN",
                        message: "No se pudo confirmar el resultado del insert. El bloqueo fiscal se conserva para evitar bifurcar la cadena.",
                    },
                };
            }

            if (recovered?.items?.length === 1) {
                saved = recovered.items[0];
            } else {
                const rolledBack = recovered?.items?.length === 0
                    ? await rollbackFiscalSequence(ledgerLock, seq)
                    : false;
                if (!rolledBack) retainLedgerLock = true;
                return {
                    status: "ERROR",
                    data: null,
                    error: {
                        code: rolledBack ? "LEDGER_INSERT_FAIL" : "LEDGER_REPAIR_REQUIRED",
                        message: insertError?.message || "No se pudo confirmar el registro fiscal.",
                    },
                };
            }
        }

        const cashProjection = await _updateCajaActual(saved, traceId, ledgerLock);
        if (cashProjection?.status !== "SUCCESS") {
            return {
                status: "PARTIAL",
                data: saved,
                error: { code: "CASH_PROJECTION_PENDING", message: "Movimiento fiscal persistido; CajaActual requiere reconciliacion." },
                cashProjectionStatus: cashProjection?.status || "UNKNOWN",
            };
        }

        return { status: "SUCCESS", data: saved, error: null, cashProjectionStatus: "SUCCESS" };
        } finally {
            if (!retainLedgerLock) {
                const released = await releaseFiscalLedgerLock(ledgerLock);
                if (!released?.released) {
                    log.error("FISCAL_LEDGER_LOCK_RELEASE_FAILED", {
                        traceId,
                        reason: released?.reason || "UNKNOWN",
                    });
                }
            } else {
                log.error("FISCAL_LEDGER_LOCK_RETAINED_FOR_REPAIR", {
                    traceId,
                    transactionId,
                });
            }
        }
    } catch (err) {
        const norm = normalizeError(err);
        log.error("registerManualTransaction failed", { code: norm.code, error: norm.message, traceId });
        return {
            status: "ERROR",
            data: null,
            error: {
                code: norm.code || "LEDGER_FAIL",
                message: norm.code === "PERIOD_CLOSED"
                    ? "El periodo fiscal esta cerrado."
                    : "No se pudo completar la operacion fiscal.",
                traceId,
            },
            traceId,
        };
    }
}

export const registerManualTransaction = webMethod(
    Permissions.SiteMember,
    async (payload) => _registerManualTransactionInternal(payload)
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

export async function registerBookingPayment(bookingIds, totalAmount, method, meta = {}) {
    const m = normalizeMovementKeys({ ...(meta || {}) });
    const traceId = m.traceId || makeTraceId("bkg-pay");

    const vatAccrualStatus = m.linkedAdvanceId
        ? VAT_ACCRUAL_APLICACION_ANTICIPO
        : m.vatAccrualStatus || VAT_ACCRUAL_DEVENGADO;

    return await _registerManualTransactionInternal({
        totalAmount,
        paymentMethod: method,
        movementType: m.movementType || "VENTA_ONLINE",
        operationDescription: m.operationDescription || `Cobro reserva ${bookingIds}`,
        resourceId: m.resourceId || "ONLINE",
        linkedBookingIds: _linkedBookingValue(bookingIds),
        transactionId: m.transactionId || null,
        orderId: m.orderId || null,
        refundId: m.refundId || null,
        channelType: m.channelType || null,
        origen: m.origen || null,
        traceId,

        nifDestinatario: m.nifDestinatario || null,
        recipientLegalName: m.recipientLegalName || null,
        isB2B: m.isB2B === true,

        irpfWithholdingRate: m.irpfWithholdingRate ?? 0,
        withholdingBase: m.withholdingBase ?? 0,
        irpfWithholdingAmount: m.irpfWithholdingAmount ?? 0,
        fiscalRole: m.fiscalRole || FISCAL_ROLE.EMISOR,

        surchargeRate: m.surchargeRate ?? 0,
        taxBase: m.taxBase,
        taxAmount: m.taxAmount,
        tipoImpositivo: m.tipoImpositivo,

        linkedAdvanceId: m.linkedAdvanceId || null,
        vatAccrualStatus,

        bankReconciliationReference: m.bankReconciliationReference || null,

        tipoFactura: m.tipoFactura || null,
        correctionReason: m.correctionReason || null,
        previousInvoiceId: m.previousInvoiceId || null,
    }, { requireStaffAccess: false });
}

// ============================================================================
// QUEUE FISCAL RECOVERY
// ============================================================================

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
            .find();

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
                .find();

            let items = canonical.items || [];

            if (items.length === 0) {
                // Read-only compatibility for historical CSV/single-string rows.
                const exact = await dalQuery(MOVIMIENTOS_CAJA_COL)
                    .eq("linkedBookingIds", cleanId)
                    .limit(5)
                    .find();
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
