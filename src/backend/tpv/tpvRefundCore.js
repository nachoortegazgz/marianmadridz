import { TPV_PAYMENT_METHOD } from "backend/internalConfig";

const TERMINAL_REFUND_STATES = new Set(["CANCELADO", "RECHAZADO"]);

export function canonicalizeTpvRefundLineItems(lineItems) {
    if (!Array.isArray(lineItems) || lineItems.length === 0 || lineItems.length > 300) {
        throw new Error("TPV_REFUND_LINE_ITEMS_INVALID");
    }
    const seen = new Set();
    return lineItems.map((item) => {
        const lineItemId = String(item?.lineItemId || "").trim();
        const quantity = Number(item?.quantity);
        if (!lineItemId || !Number.isSafeInteger(quantity) || quantity < 1 || seen.has(lineItemId)) {
            throw new Error("TPV_REFUND_LINE_ITEMS_INVALID");
        }
        seen.add(lineItemId);
        return { lineItemId, quantity };
    }).sort((left, right) => left.lineItemId < right.lineItemId ? -1 :
        left.lineItemId > right.lineItemId ? 1 : 0);
}
const CONFIRMED_REFUND_STATE = "CONFIRMADO";

function sessionOf(record) {
    return String(record?.sessionId || record?.payload?.sessionId || "").trim();
}

function timestampOf(record) {
    const value = record?.recordTimestamp || record?.createdAt || record?._createdDate;
    if (value === undefined || value === null || value === "") return null;
    const timestamp = value instanceof Date ? value.getTime() : new Date(value).getTime();
    return Number.isFinite(timestamp) ? timestamp : null;
}

function latestRecord(records) {
    if (records.length === 0) return null;
    if (records.every((record) => Number.isSafeInteger(record?.sequenceNumber) &&
        record.sequenceNumber > 0)) {
        let latest = null;
        let highestSequence = -1;
        for (const record of records) {
            if (record.sequenceNumber === highestSequence) return null;
            if (record.sequenceNumber > highestSequence) {
                latest = record;
                highestSequence = record.sequenceNumber;
            }
        }
        return latest;
    }

    let latest = null;
    let latestTimestamp = null;
    for (const record of records) {
        const timestamp = timestampOf(record);
        if (timestamp === null) return null;
        if (timestamp === latestTimestamp) return null;
        if (latest === null || timestamp > latestTimestamp) {
            latest = record;
            latestTimestamp = timestamp;
        }
    }
    return latest;
}

export function findPendingTpvRefunds({
    refundRecords = [],
    payments = [],
    movements = [],
    sessionId,
} = {}) {
    const session = String(sessionId || "").trim();
    if (!session || !Array.isArray(refundRecords) ||
        !Array.isArray(payments) || !Array.isArray(movements)) {
        throw new Error("TPV_REFUND_RECONCILIATION_INPUT_INVALID");
    }

    const groups = new Map();
    for (const record of refundRecords) {
        if (sessionOf(record) !== session) continue;
        const refundId = String(record?.refundId || "").trim();
        if (!refundId) {
            groups.set("MISSING:" + String(record?._id || groups.size), [record]);
            continue;
        }
        const group = groups.get(refundId) || [];
        group.push(record);
        groups.set(refundId, group);
    }

    const allowedMethods = new Set([TPV_PAYMENT_METHOD.EFECTIVO]);
    const pending = [];
    for (const [refundId, records] of groups) {
        const confirmed = records.filter((record) => record?.status === CONFIRMED_REFUND_STATE);
        if (confirmed.length === 0) {
            const latest = latestRecord(records);
            if (!latest || !TERMINAL_REFUND_STATES.has(String(latest.status || ""))) {
                pending.push(latest || records[0]);
            }
            continue;
        }
        if (confirmed.length !== 1) {
            pending.push(confirmed[0]);
            continue;
        }
        const latest = latestRecord(records);
        if (!latest || latest !== confirmed[0]) {
            pending.push(confirmed[0]);
            continue;
        }

        const refund = confirmed[0];
        const allocations = Array.isArray(refund.payload?.allocations)
            ? refund.payload.allocations
            : [];
        if (allocations.length === 0) {
            pending.push(refund);
            continue;
        }

        const expectedByMethod = new Map();
        let invalid = false;
        for (const allocation of allocations) {
            const method = allocation?.paymentMethod;
            const amountMinor = Number(allocation?.amountMinor);
            if (!allowedMethods.has(method) || !Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
                invalid = true;
                break;
            }
            const current = expectedByMethod.get(method) || { count: 0, amountMinor: 0 };
            current.count += 1;
            current.amountMinor += amountMinor;
            expectedByMethod.set(method, current);
        }
        if (invalid) {
            pending.push(refund);
            continue;
        }

        const refundPayments = payments.filter((payment) =>
            payment.status === "REEMBOLSO_CONFIRMADO" &&
            payment.payload?.refundId === refundId &&
            sessionOf(payment) === session
        );
        const refundCashMovements = movements.filter((movement) =>
            movement.status === "CONFIRMADO" &&
            movement.movementType === "DEVOLUCION_EFECTIVO" &&
            movement.payload?.refundId === refundId &&
            sessionOf(movement) === session
        );
        const actualByMethod = new Map();
        for (const payment of refundPayments) {
            const method = payment.paymentMethod;
            const amountMinor = Number(payment.amountMinor);
            if (!allowedMethods.has(method) || !Number.isSafeInteger(amountMinor) || amountMinor >= 0) {
                invalid = true;
                break;
            }
            const current = actualByMethod.get(method) || { count: 0, amountMinor: 0 };
            current.count += 1;
            current.amountMinor += Math.abs(amountMinor);
            actualByMethod.set(method, current);
        }
        if (invalid || actualByMethod.size !== expectedByMethod.size) {
            pending.push(refund);
            continue;
        }
        for (const [method, expected] of expectedByMethod) {
            const actual = actualByMethod.get(method);
            if (!actual || actual.count !== expected.count ||
                actual.amountMinor !== expected.amountMinor) {
                invalid = true;
                break;
            }
        }

        const expectedCash = expectedByMethod.get("EFECTIVO") || { count: 0, amountMinor: 0 };
        const actualCashAmount = refundCashMovements.reduce((sum, movement) => {
            const amountMinor = Number(movement.amountMinor);
            return Number.isSafeInteger(amountMinor) && amountMinor > 0
                ? sum + amountMinor
                : Number.NaN;
        }, 0);
        const refundTotal = allocations.reduce((sum, allocation) => sum + Number(allocation.amountMinor), 0);
        if (invalid ||
            refundPayments.length !== allocations.length ||
            refundCashMovements.length !== expectedCash.count ||
            actualCashAmount !== expectedCash.amountMinor ||
            refundTotal !== Number(refund.amountMinor)) {
            pending.push(refund);
        }
    }
    return pending;
}
