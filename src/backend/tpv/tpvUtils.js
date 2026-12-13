import { createHash } from "node:crypto";
import { toMinorUnitsExact } from "public/mmUtils";
import { TPV_COLLECTIONS, TPV_LEDGER_SOURCE, TPV_PAYMENT_METHOD, TPV_RUNTIME_POLICY } from "backend/internalConfig";

const PAYMENT_METHODS = Object.freeze(Object.values(TPV_PAYMENT_METHOD));

export function getTpvRuntimeState(caja) {
    const current = caja?.conceptOperations?.tpvRuntime;
    return current && typeof current === "object" && !Array.isArray(current) ? current : {};
}
export function assertTpvCajaIntegrity(caja, { allowBootstrap = false } = {}) {
    const state = getTpvRuntimeState(caja);
    const sessionId = String(state?.sessionId || "").trim();
    const snapshotSource = String(caja?.snapshotSource || "");
    const validEventHash = /^[a-f0-9]{64}$/i.test(String(state?.eventHash || ""));
    const validMetadata = state?.sourceType === TPV_RUNTIME_POLICY.SOURCE_TYPE &&
        state?.siteId === TPV_RUNTIME_POLICY.SITE_ID &&
        state?.ledgerVersion === TPV_RUNTIME_POLICY.LEDGER_VERSION &&
        Number(state?.schemaVersion) === TPV_RUNTIME_POLICY.SCHEMA_VERSION;
    const bootstrap = allowBootstrap === true &&
        caja?.cashRegisterStatus === "CERRADA" &&
        snapshotSource === TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE &&
        validMetadata &&
        !sessionId;
    const activeSession = ["ABIERTA", "CERRADA"].includes(caja?.cashRegisterStatus) &&
        snapshotSource === TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE &&
        validMetadata &&
        Boolean(sessionId) &&
        validEventHash;
    if (!bootstrap && !activeSession) {
        throw new Error("TPV_CASH_REGISTER_INTEGRITY_FAILED");
    }
    return true;
}

export function makeTpvTransactionId(collection, idempotencyKey) {
    if (!Object.values(TPV_COLLECTIONS).includes(collection)) {
        throw new Error("TPV_COLLECTION_NOT_ALLOWED");
    }
    const key = normalizeIdempotencyKey(idempotencyKey);
    const digest = createHash("sha256")
        .update(TPV_RUNTIME_POLICY.SITE_ID + ":" + collection + ":" + key, "utf8")
        .digest("hex");
    return "TPV_" + digest;
}


export function normalizeIdempotencyKey(value) {
    const key = String(value || "").trim();
    if (!/^[A-Za-z0-9:_-]{8,100}$/.test(key)) throw new Error("TPV_IDEMPOTENCY_KEY_INVALID");
    return key;
}

export function normalizeClientIdempotencyKey(value) {
    const key = String(value || "").trim();
    if (!/^[A-Za-z0-9_-]{8,72}$/.test(key)) throw new Error("TPV_IDEMPOTENCY_KEY_INVALID");
    return key;
}

/**
 * Parse a monetary value without guessing ambiguous thousands/decimal separators.
 * Accepts numeric values, decimal comma/dot and correctly grouped thousands:
 * 12,50 | 12.50 | 1.234,56 | 1,234.56.
 * A single separator followed by three digits is rejected as ambiguous.
 */
export function parseTpvAmount(value) {
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    if (typeof value !== "string") return null;
    let raw = value.trim().replace(/\s+/g, "").replace(/€$/i, "");
    if (!raw) return null;
    const sign = /^[+-]/.test(raw) ? raw[0] : "";
    if (sign) raw = raw.slice(1);
    if (!/^\d+(?:[.,]\d+)*$/.test(raw)) return null;

    const comma = raw.lastIndexOf(",");
    const dot = raw.lastIndexOf(".");
    let integerPart = raw;
    let fractionPart = "";
    if (comma >= 0 && dot >= 0) {
        const decimalSeparator = comma > dot ? "," : ".";
        const groupSeparator = decimalSeparator === "," ? "." : ",";
        const parts = raw.split(decimalSeparator);
        if (parts.length !== 2 || !/^\d{1,2}$/.test(parts[1])) return null;
        const groups = parts[0].split(groupSeparator);
        if (!/^\d{1,3}$/.test(groups[0]) || !groups.slice(1).every((part) => /^\d{3}$/.test(part))) return null;
        integerPart = groups.join("");
        fractionPart = parts[1];
    } else if (comma >= 0 || dot >= 0) {
        const separator = comma >= 0 ? "," : ".";
        const parts = raw.split(separator);
        if (parts.length === 1) return null;
        if (parts.length === 2 && parts[1].length >= 1 && parts[1].length <= 2) {
            integerPart = parts[0];
            fractionPart = parts[1];
        } else if (parts.length > 2 && /^\d{1,3}$/.test(parts[0]) && parts.slice(1).every((part) => /^\d{3}$/.test(part))) {
            integerPart = parts.join("");
        } else {
            return null;
        }
    }
    const normalized = sign + integerPart + (fractionPart ? "." + fractionPart : "");
    const amount = Number(normalized);
    return Number.isFinite(amount) ? amount : null;
}

export function toMinorUnits(value, field = "AMOUNT") {
    const amount = parseTpvAmount(value);
    if (amount === null) throw new Error("TPV_INVALID_FORMAT_" + field);
    if (amount < 0) throw new Error("TPV_INVALID_" + field);
    const minor = toMinorUnitsExact(amount, 2, true);
    if (minor === null) {
        throw new Error(Math.abs(amount) > Number.MAX_SAFE_INTEGER / 100
            ? "TPV_MINOR_UNITS_OUT_OF_RANGE_" + field
            : "TPV_INVALID_PRECISION_" + field);
    }
    return minor;
}

export function fromMinorUnits(value) {
    if (!Number.isSafeInteger(value)) throw new Error("TPV_MINOR_UNITS_INVALID");
    return value / 100;
}

export function addMinorUnitDelta(currentAmount, deltaMinor, field = "AMOUNT") {
    const currentMinor = toMinorUnits(currentAmount ?? 0, field);
    const delta = Number(deltaMinor);
    if (!Number.isSafeInteger(delta)) throw new Error("TPV_MINOR_UNITS_INVALID_" + field);
    const nextMinor = currentMinor + delta;
    if (!Number.isSafeInteger(nextMinor) || nextMinor < 0) throw new Error("TPV_MINOR_UNITS_NEGATIVE_" + field);
    return fromMinorUnits(nextMinor);
}

export function normalizePaymentMethod(value) {
    const method = String(value || "").trim().toUpperCase();
    if (!PAYMENT_METHODS.includes(method)) {
        throw new Error("TPV_PAYMENT_METHOD_UNSUPPORTED");
    }
    return method;
}

export function makeRequestFingerprint(value) {
    return createHash("sha256").update(stableSerialize(value), "utf8").digest("hex");
}

export function stableSerialize(value) {
    const ancestors = new Set();

    function serialize(current, path) {
        if (current === null) return "null";

        if (typeof current === "string" || typeof current === "boolean") {
            return JSON.stringify(current);
        }

        if (typeof current === "number") {
            if (!Number.isFinite(current)) {
                throw new TypeError("TPV_FINGERPRINT_NON_FINITE_NUMBER:" + path);
            }
            return JSON.stringify(current);
        }

        if (typeof current === "undefined" || typeof current === "function" ||
            typeof current === "symbol" || typeof current === "bigint") {
            throw new TypeError("TPV_FINGERPRINT_UNSUPPORTED_VALUE:" + path);
        }

        if (current instanceof Date) {
            if (Number.isNaN(current.getTime())) {
                throw new TypeError("TPV_FINGERPRINT_INVALID_DATE:" + path);
            }
            return JSON.stringify(current.toISOString());
        }

        if (typeof current !== "object") {
            throw new TypeError("TPV_FINGERPRINT_UNSUPPORTED_VALUE:" + path);
        }

        if (ancestors.has(current)) {
            throw new TypeError("TPV_FINGERPRINT_CIRCULAR_REFERENCE:" + path);
        }

        ancestors.add(current);
        try {
            if (Array.isArray(current)) {
                const values = [];
                for (let index = 0; index < current.length; index += 1) {
                    if (!Object.prototype.hasOwnProperty.call(current, index)) {
                        throw new TypeError("TPV_FINGERPRINT_SPARSE_ARRAY:" + path + "[" + index + "]");
                    }
                    values.push(serialize(current[index], path + "[" + index + "]"));
                }
                return "[" + values.join(",") + "]";
            }

            const prototype = Object.getPrototypeOf(current);
            if (prototype !== Object.prototype && prototype !== null) {
                throw new TypeError("TPV_FINGERPRINT_UNSUPPORTED_OBJECT:" + path);
            }

            if (Object.getOwnPropertySymbols(current).length > 0) {
                throw new TypeError("TPV_FINGERPRINT_SYMBOL_KEY:" + path);
            }

            const keys = Object.keys(current).sort();
            return "{" + keys.map((key) => {
                const descriptor = Object.getOwnPropertyDescriptor(current, key);
                if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
                    throw new TypeError("TPV_FINGERPRINT_ACCESSOR_PROPERTY:" + path + "." + key);
                }
                return JSON.stringify(key) + ":" + serialize(descriptor.value, path + "." + key);
            }).join(",") + "}";
        } finally {
            ancestors.delete(current);
        }
    }

    return serialize(value, "$");
}

export function makeTpvId(prefix, idempotencyKey) {
    const safe = normalizeIdempotencyKey(idempotencyKey).replace(/[^A-Za-z0-9_-]/g, "-");
    return "TPV-" + String(prefix || "EVENT").toUpperCase() + "-" + safe;
}

export function makeTpvRefundLockId(saleId) {
    const value = String(saleId || "").trim();
    if (!value) throw new Error("TPV_REFUND_LOCK_INVALID");
    const digest = createHash("sha256").update(value, "utf8").digest("hex").slice(0, 32);
    return "TPVQ" + digest;
}

const TPV_SESSION_GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAILY_TPV_SESSION_ID = /^TPV-SESSION-(\d{4})(\d{2})(\d{2})$/;

export function isValidTpvSessionId(value) {
    const candidate = String(value || "").trim();
    if (TPV_SESSION_GUID.test(candidate)) return true;
    const match = DAILY_TPV_SESSION_ID.exec(candidate);
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day;
}

export function makeTpvSessionLockId(sessionId) {
    const value = String(sessionId || "").trim();
    if (!value) throw new Error("TPV_SESSION_LOCK_INVALID");
    const digest = createHash("sha256").update(value, "utf8").digest("hex").slice(0, 32);
    return "TPVS" + digest;
}

export function makeTpvPayload(payload = {}) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new Error("TPV_INVALID_PAYLOAD");
    }

    const {
        isSynthetic: _ignoredIsSynthetic,
        realPayment: _ignoredRealPayment,
        realPayments: _ignoredRealPayments,
        processingMode: _ignoredProcessingMode,
        reconciliationStatus: _ignoredReconciliationStatus,
        sandboxRunId: _ignoredSandboxRunId,
        legacyRunId: _ignoredLegacyRunId,
        ...businessPayload
    } = payload;
    const forbiddenFields = ["sourceType", "ledgerVersion", "schemaVersion", "recordSource"];
    if (forbiddenFields.some((field) => Object.prototype.hasOwnProperty.call(businessPayload, field))) {
        throw new Error("TPV_BACKEND_METADATA_FORBIDDEN");
    }

    return {
        ...businessPayload,
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
        siteId: TPV_RUNTIME_POLICY.SITE_ID,
        ledgerVersion: TPV_RUNTIME_POLICY.LEDGER_VERSION,
        schemaVersion: TPV_RUNTIME_POLICY.SCHEMA_VERSION,
        recordSource: TPV_LEDGER_SOURCE,
    };
}


export function resolveTpvSalePaymentStatus(paymentSelection) {
    if (!Array.isArray(paymentSelection) || paymentSelection.length === 0) return "NOT_PAID";
    return paymentSelection.every((payment) =>
        String(payment?.paymentStatus || "").trim().toUpperCase() === "PAID"
    ) ? "PAID" : "NOT_PAID";
}

export function makeTpvPhysicalLedgerLockId() {
    const digest = createHash("sha256")
        .update("TPV_PHYSICAL_LEDGER_SEQUENCE", "utf8")
        .digest("hex")
        .slice(0, 32);
    return "TPVL" + digest;
}
