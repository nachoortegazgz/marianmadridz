import { Permissions, webMethod } from "wix-web-module";
import { enforceTpvRateLimit, getMyCajeroContext } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { TPV_COLLECTIONS, TPV_PAYMENT_METHOD } from "backend/internalConfig";
import {
    appendTpvAudit,
    assertTpvLedgerTypeSupported,
    getPendingTpvRefunds,
    insertTpvEvent,
    latestOpenTpvSession,
    queryTpvRecords,
    withTpvSaleLock,
} from "backend/tpv/tpvRepository";
import {
    calculateTpvNativeCashRefund,
    getTpvNativeOrderRefundability,
    markTpvNativeCashRefundExternally,
} from "backend/tpv/tpvNativeCommerce";
import {
    fromMinorUnits,
    makeRequestFingerprint,
    makeTpvId,
    makeTpvPayload,
} from "backend/tpv/tpvUtils";
import { normalizeTpvError } from "backend/tpv/tpvError";
import { wql } from "backend/dataAccess";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function errorResult(error, fallbackCode, traceId) {
    return {
        status: "ERROR",
        data: null,
        error: normalizeTpvError(error, fallbackCode),
        persisted: error?.persisted === true,
        recoverable: error?.persisted === true,
        ...(traceId ? { traceId } : {}),
    };
}

function pendingResult({ refundId, saleId, sessionId, amountMinor, paymentMethod = "EFECTIVO", externalReference = null, externalRefundConfirmed = null, traceId, outcomeUnknown = true, sourceError = null }) {
    const error = sourceError || new Error("TPV_REFUND_RECONCILIATION_REQUIRED");
    return {
        status: "PENDING",
        data: {
            refundId,
            saleId,
            sessionId,
            amountMinor,
            amount: Number.isSafeInteger(amountMinor) ? fromMinorUnits(amountMinor) : null,
            paymentMethod,
            externalReference,
            externalRefundConfirmed,
            persisted: true,
            requiresReconciliation: true,
            outcomeUnknown,
            traceId,
        },
        error: normalizeTpvError(error, "TPV_REFUND_RECONCILIATION_REQUIRED"),
        persisted: true,
        requiresReconciliation: true,
        outcomeUnknown,
        traceId,
    };
}

function normalizeSaleId(value) {
    const saleId = String(value || "").trim();
    if (!UUID_V4.test(saleId)) throw new Error("TPV_REFUND_SALE_ID_INVALID");
    return saleId;
}

function normalizeSessionId(value) {
    const sessionId = String(value || "").trim();
    if (!/^TPV-SESSION-\d{8}$/.test(sessionId)) throw new Error("TPV_SESSION_ID_INVALID");
    return sessionId;
}

function normalizeRefundLineItems(value) {
    if (!Array.isArray(value) || value.length === 0 || value.length > 300) {
        throw new Error("TPV_REFUND_LINE_ITEMS_INVALID");
    }
    const seen = new Set();
    return value.map((entry) => {
        const lineItemId = String(entry?.lineItemId || "").trim();
        const quantity = Number(entry?.quantity);
        if (!UUID.test(lineItemId) || !Number.isSafeInteger(quantity) || quantity < 1 ||
            seen.has(lineItemId)) {
            throw new Error("TPV_REFUND_LINE_ITEMS_INVALID");
        }
        seen.add(lineItemId);
        return { lineItemId, quantity };
    });
}

function canonicalRefundLineItemsForFingerprint(lineItems) {
    // Sort lineItems by lineItemId to ensure deterministic fingerprint
    const sorted = [...lineItems].sort((a, b) => String(a.lineItemId).localeCompare(String(b.lineItemId)));
    return sorted;
}

async function requireOpenSession(sessionId) {
    const session = await latestOpenTpvSession();
    if (!session || session.status !== "ABIERTA" || session.sessionId !== sessionId) {
        throw new Error("TPV_SESSION_NOT_OPEN");
    }
    return session;
}

async function loadRefundableSale(saleId) {
    const matches = await queryTpvRecords(
        TPV_COLLECTIONS.VENTAS,
        wql.eq("_id", saleId)
    );
    const sale = matches.find((item) => String(item?._id || item?.saleId || "") === saleId);
    if (!sale) throw new Error("TPV_REFUND_SALE_NOT_FOUND");
    if (sale.requiresReconciliation === true) {
        throw new Error("TPV_REFUND_SALE_RECONCILIATION_REQUIRED");
    }
    if (sale.status !== "CONFIRMADA") throw new Error("TPV_REFUND_SALE_NOT_PAID");
    if (!UUID.test(String(sale.orderId || ""))) {
        throw new Error("TPV_REFUND_ORDER_REFERENCE_MISSING");
    }
    const payments = Array.isArray(sale.paymentSelection) ? sale.paymentSelection : [];
    if (payments.length !== 1) throw new Error("TPV_REFUND_PAYMENT_METHOD_UNSUPPORTED");
    const payment = payments[0];
    const paymentMethod = String(payment.medioPago || payment.paymentMethod || sale.medioPago || "").trim().toUpperCase();
    if (paymentMethod !== "EFECTIVO" ||
        payment.confirmed !== true || !UUID.test(String(payment.paymentId || ""))) {
        throw new Error("TPV_REFUND_PAYMENT_METHOD_UNSUPPORTED");
    }
    return { sale, payment, paymentMethod };
}

async function loadRefundOptions(sale, payment) {
    const refundability = await getTpvNativeOrderRefundability(sale.orderId);
    const lineItems = (Array.isArray(refundability?.lineItems) ? refundability.lineItems : [])
        .map((item) => ({
            lineItemId: String(item?.lineItemId || ""),
            name: (typeof item?.name === "string" ? item.name :
                typeof item?.description === "string" ? item.description : "Línea de pedido").slice(0, 160),
            availableRefundQuantity: Number(item?.availableRefundQuantity),
        }))
        .filter((item) => UUID.test(item.lineItemId) &&
            Number.isSafeInteger(item.availableRefundQuantity) &&
            item.availableRefundQuantity > 0);
    if (lineItems.length === 0) throw new Error("TPV_WIX_REFUNDABLE_AMOUNT_UNAVAILABLE");

    // Verifies the original offline payment and Wix's current refundable balance.
    const allAvailable = lineItems.map((item) => ({
        lineItemId: item.lineItemId,
        quantity: item.availableRefundQuantity,
    }));
    const maximum = await calculateTpvNativeCashRefund({
        orderId: sale.orderId,
        paymentId: payment.paymentId,
        lineItems: allAvailable,
    });
    return {
        lineItems,
        paymentMethod: maximum.paymentMethod,
        maxRefundMinor: maximum.amountMinor,
        currency: maximum.currency,
    };
}

async function calculateRefund(sale, payment, lineItems) {
    const calculated = await calculateTpvNativeCashRefund({
        orderId: sale.orderId,
        paymentId: payment.paymentId,
        lineItems,
    });
    return {
        orderId: calculated.orderId,
        paymentId: calculated.paymentId,
        paymentMethod: calculated.paymentMethod,
        currency: calculated.currency,
        amountMinor: calculated.amountMinor,
        amount: fromMinorUnits(calculated.amountMinor),
        lineItems: calculated.lineItems,
        summary: calculated.summary,
    };
}

export const obtenerOpcionesDevolucionTPV = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-refund-options");
        try {
            const operator = await getMyCajeroContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            const saleId = normalizeSaleId(input.saleId);
            const sessionId = normalizeSessionId(input.sessionId);
            await requireOpenSession(sessionId);
            const { sale, payment, paymentMethod } = await loadRefundableSale(saleId);
            const options = await loadRefundOptions(sale, payment);
            return {
                status: "SUCCESS",
                data: {
                    saleId,
                    sourceSessionId: sale.sessionId,
                    sessionId,
                    paymentMethod,
                    currency: options.currency,
                    maxRefundMinor: options.maxRefundMinor,
                    maxRefund: fromMinorUnits(options.maxRefundMinor),
                    lineItems: options.lineItems,
                },
                error: null,
                traceId,
            };
        } catch (error) {
            return errorResult(error, "TPV_REFUND_OPTIONS_FAILED", traceId);
        }
    }
);

export const calcularDevolucionTPV = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-refund-calculate");
        try {
            const operator = await getMyCajeroContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            const saleId = normalizeSaleId(input.saleId);
            const sessionId = normalizeSessionId(input.sessionId);
            await requireOpenSession(sessionId);
            const { sale, payment, paymentMethod } = await loadRefundableSale(saleId);
            const lineItems = normalizeRefundLineItems(input.lineItems);
            const calculated = await calculateRefund(sale, payment, lineItems);
            return {
                status: "SUCCESS",
                data: {
                    saleId,
                    sessionId,
                    paymentMethod: calculated.paymentMethod || paymentMethod,
                    currency: calculated.currency,
                    amountMinor: calculated.amountMinor,
                    amount: calculated.amount,
                    lineItems: calculated.lineItems,
                    summary: calculated.summary,
                },
                error: null,
                traceId,
            };
        } catch (error) {
            return errorResult(error, "TPV_REFUND_CALCULATION_FAILED", traceId);
        }
    }
);

export const solicitarDevolucionTPV = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-refund-register");
        let persisted = false;
        let saleId = "";
        let sessionId = "";
        let refundId = "";
        let amountMinor = null;
        let paymentMethod = "EFECTIVO";
        let externalRefundReference = null;
        let externalRefundConfirmed = false;
        let outcomeUnknown = false;
        try {
            assertTpvLedgerTypeSupported("physical");
            const operator = await getMyCajeroContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId);
            saleId = normalizeSaleId(input.saleId);
            sessionId = normalizeSessionId(input.sessionId);
            const idempotencyKey = String(input.idempotencyKey || "").trim();
            if (!UUID_V4.test(idempotencyKey)) throw new Error("TPV_INVALID_IDEMPOTENCY_KEY");
            const reason = String(input.reason || "").trim();
            if (reason.length < 3) throw new Error("TPV_REFUND_REASON_REQUIRED");
            if (reason.length > 200) throw new Error("TPV_REFUND_REASON_INVALID");
            const lineItems = normalizeRefundLineItems(input.lineItems);
            const expectedAmountMinor = Number(input.expectedAmountMinor);
            if (!Number.isSafeInteger(expectedAmountMinor) || expectedAmountMinor <= 0) {
                throw new Error("TPV_REFUND_AMOUNT_INVALID");
            }
            refundId = makeTpvId("REFUND", idempotencyKey);

            return await withTpvSaleLock(saleId, traceId, async () => {
                await requireOpenSession(sessionId);
                const saleContext = await loadRefundableSale(saleId);
                const { sale, payment } = saleContext;
                paymentMethod = saleContext.paymentMethod;
                externalRefundReference = String(input.externalRefundReference || "").trim();
                externalRefundConfirmed = input.externalRefundConfirmed === true;
                if (input.cashReturnedConfirmed !== true) throw new Error("TPV_REFUND_CASH_CONFIRMATION_REQUIRED");
                const records = await queryTpvRecords(
                    TPV_COLLECTIONS.REEMBOLSOS,
                    wql.eq("sessionId", sessionId)
                );
                const related = records.filter((record) => String(record?.refundId || "") === refundId);
                const existingIntent = related.find((record) =>
                    record.status === "PENDIENTE" &&
                    String(record.payload?.idempotencyKey || "") === idempotencyKey
                );
                const wixStarting = related.some((record) => record.status === "WIX_REFUND_STARTING");
                const wixConfirmed = related.find((record) => record.status === "WIX_REFUND_CONFIRMED");
                const existingFinal = related.find((record) => record.status === "CONFIRMADO");

                let calculated;
                let requestFingerprint;
                if (existingIntent) {
                    persisted = true;
                    requestFingerprint = makeRequestFingerprint({
                        saleId,
                        sessionId,
                        lineItems: canonicalRefundLineItemsForFingerprint(lineItems),
                        expectedAmountMinor,
                        reason,
                        cashReturnedConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO,
                        externalRefundConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundConfirmed,
                        externalRefundReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                    });
                    if (existingIntent.payload?.requestFingerprint !== requestFingerprint) {
                        throw new Error("TPV_IDEMPOTENCY_CONFLICT");
                    }
                    calculated = {
                        amountMinor: Number(existingIntent.amountMinor),
                        lineItems: existingIntent.payload?.lineItems || lineItems,
                        currency: existingIntent.payload?.currency || "EUR",
                    };
                    if (!wixConfirmed && !existingFinal && wixStarting) {
                        return pendingResult({
                            refundId,
                            saleId,
                            sessionId,
                            amountMinor: calculated.amountMinor,
                            paymentMethod,
                            traceId,
                            outcomeUnknown: true,
                            sourceError: new Error("TPV_REFUND_RECONCILIATION_REQUIRED"),
                        });
                    }
                } else {
                    calculated = await calculateRefund(sale, payment, lineItems);
                    if (calculated.amountMinor !== expectedAmountMinor) {
                        throw new Error("TPV_REFUND_AMOUNT_MISMATCH");
                    }
                    amountMinor = calculated.amountMinor;
                    requestFingerprint = makeRequestFingerprint({
                        saleId,
                        sessionId,
                        lineItems: canonicalRefundLineItemsForFingerprint(calculated.lineItems),
                        expectedAmountMinor,
                        reason,
                        cashReturnedConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO,
                        externalRefundConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundConfirmed,
                        externalRefundReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                    });
                    try {
                        await insertTpvEvent(
                            TPV_COLLECTIONS.REEMBOLSOS,
                            idempotencyKey + ":INTENT",
                            {
                                sessionId,
                                saleId,
                                orderId: sale.orderId,
                                refundId,
                                amountMinor,
                                paymentMethod,
                                externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                                externalRefundConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundConfirmed,
                                status: "PENDIENTE",
                                reason,
                                operatorId: operator.operatorId,
                                actorId: operator.actorId,
                                traceId,
                                payload: makeTpvPayload({
                                    sessionId,
                                    sourceSessionId: sale.sessionId,
                                    saleId,
                                    orderId: sale.orderId,
                                    originalPaymentId: payment.paymentId,
                                    refundId,
                                    idempotencyKey,
                                    requestFingerprint,
                                    amountMinor,
                                    paymentMethod,
                                    externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                                    externalRefundConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundConfirmed,
                                    lineItems: calculated.lineItems,
                                    reason,
                                    traceId,
                                    stage: "INTENT",
                                }),
                            }
                        );
                        persisted = true;
                    } catch (error) {
                        persisted = error?.persisted === true;
                        throw error;
                    }
                }

                amountMinor = calculated.amountMinor;
                let wixRefundId = String(
                    wixConfirmed?.payload?.wixRefundId ||
                    existingFinal?.payload?.wixRefundId ||
                    ""
                );
                if (!wixRefundId) {
                    if (wixStarting) {
                        return pendingResult({
                            refundId,
                            saleId,
                            sessionId,
                            amountMinor,
                            paymentMethod,
                            externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                            traceId,
                            outcomeUnknown: true,
                            sourceError: new Error("TPV_REFUND_RECONCILIATION_REQUIRED"),
                        });
                    }
                    try {
                        const startEvent = await insertTpvEvent(
                            TPV_COLLECTIONS.REEMBOLSOS,
                            idempotencyKey + ":WIX_STARTING",
                            {
                                sessionId,
                                saleId,
                                orderId: sale.orderId,
                                refundId,
                                amountMinor,
                                paymentMethod,
                                externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                                externalRefundConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundConfirmed,
                                status: "WIX_REFUND_STARTING",
                                operatorId: operator.operatorId,
                                actorId: operator.actorId,
                                traceId,
                                payload: makeTpvPayload({
                                    sessionId,
                                    sourceSessionId: sale.sessionId,
                                    saleId,
                                    orderId: sale.orderId,
                                    originalPaymentId: payment.paymentId,
                                    refundId,
                                    idempotencyKey,
                                    amountMinor,
                                    paymentMethod,
                                    externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                                    externalRefundConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundConfirmed,
                                    lineItems: calculated.lineItems,
                                    reason,
                                    traceId,
                                    stage: "WIX_REFUND_STARTING",
                                }),
                            }
                        );
                        persisted = true;
                        if (startEvent.replayed) {
                            return pendingResult({
                                refundId,
                                saleId,
                                sessionId,
                                amountMinor,
                                paymentMethod,
                                traceId,
                                outcomeUnknown: true,
                                sourceError: new Error("TPV_REFUND_RECONCILIATION_REQUIRED"),
                            });
                        }
                    } catch (error) {
                        persisted = persisted || error?.persisted === true;
                        throw error;
                    }

                    outcomeUnknown = true;
                    const wixRefund = await markTpvNativeCashRefundExternally({
                        orderId: sale.orderId,
                        paymentId: payment.paymentId,
                        amountMinor,
                        lineItems: calculated.lineItems,
                        customerReason: reason,
                    });
                    wixRefundId = wixRefund.refundId;
                    if (!UUID.test(wixRefundId) || wixRefund.paymentMethod !== paymentMethod) throw new Error("TPV_WIX_REFUND_READBACK_PENDING");
                    outcomeUnknown = false;
                    await insertTpvEvent(
                        TPV_COLLECTIONS.REEMBOLSOS,
                        idempotencyKey + ":WIX_CONFIRMED",
                        {
                            sessionId,
                            saleId,
                            orderId: sale.orderId,
                            refundId,
                            wixRefundId,
                            amountMinor,
                            paymentMethod,
                            externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                            externalRefundConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundConfirmed,
                            status: "WIX_REFUND_CONFIRMED",
                            operatorId: operator.operatorId,
                            actorId: operator.actorId,
                            traceId,
                            payload: makeTpvPayload({
                                sessionId,
                                sourceSessionId: sale.sessionId,
                                saleId,
                                orderId: sale.orderId,
                                originalPaymentId: payment.paymentId,
                                refundId,
                                wixRefundId,
                                idempotencyKey,
                                amountMinor,
                                paymentMethod,
                                externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                                externalRefundConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundConfirmed,
                                lineItems: calculated.lineItems,
                                reason,
                                traceId,
                                stage: "WIX_REFUND_CONFIRMED",
                            }),
                        }
                    );
                    persisted = true;
                }

                const refundPayload = {
                    sessionId,
                    sourceSessionId: sale.sessionId,
                    saleId,
                    orderId: sale.orderId,
                    originalPaymentId: payment.paymentId,
                    wixRefundId,
                    refundId,
                    idempotencyKey,
                    amountMinor,
                    paymentMethod,
                    externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                    externalRefundConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundConfirmed,
                    lineItems: calculated.lineItems,
                    reason,
                    traceId,
                };
                await insertTpvEvent(
                    TPV_COLLECTIONS.PAGOS,
                    idempotencyKey + ":PAYMENT",
                    {
                        sessionId,
                        saleId,
                        orderId: sale.orderId,
                        paymentId: wixRefundId,
                        originalPaymentId: payment.paymentId,
                        refundId,
                        paymentMethod,
                        externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                        externalPaymentConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundConfirmed,
                        amountMinor: -amountMinor,
                        status: "REEMBOLSO_CONFIRMADO",
                        concept: "Devolución TPV " + saleId,
                        operatorId: operator.operatorId,
                        actorId: operator.actorId,
                        traceId,
                        payload: makeTpvPayload(refundPayload),
                    }
                );
                persisted = true;

                if (paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO) {
                    await insertTpvEvent(
                        TPV_COLLECTIONS.MOVIMIENTOS_CAJA,
                        idempotencyKey + ":CASH_MOVEMENT",
                        {
                            sessionId,
                            saleId,
                            orderId: sale.orderId,
                            refundId,
                            movementType: "DEVOLUCION_EFECTIVO",
                            amountMinor,
                            paymentMethod,
                            reason,
                            status: "CONFIRMADO",
                            operatorId: operator.operatorId,
                            actorId: operator.actorId,
                            operatorDisplayName: operator.operatorDisplayName,
                            operatorResourceId: operator.operatorResourceId,
                            traceId,
                            payload: makeTpvPayload(refundPayload),
                        }
                    );
                }
                persisted = true;

                await appendTpvAudit({
                    idempotencyKey: idempotencyKey + ":AUDIT",
                    action: "DEVOLUCION_TPV_REGISTRADA",
                    actorId: operator.actorId || operator.operatorId,
                    entityType: "DEVOLUCION_TPV",
                    entityId: refundId,
                    traceId,
                    payload: {
                        ...refundPayload,
                        paymentMethod,
                        externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                        lineCount: calculated.lineItems.length,
                    },
                });

                const finalRefundEvent = await insertTpvEvent(
                    TPV_COLLECTIONS.REEMBOLSOS,
                    idempotencyKey + ":CONFIRMED",
                    {
                        sessionId,
                        saleId,
                        orderId: sale.orderId,
                        refundId,
                        wixRefundId,
                        amountMinor,
                        paymentMethod,
                        externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                        externalRefundConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundConfirmed,
                        status: "CONFIRMADO",
                        reason,
                        operatorId: operator.operatorId,
                        actorId: operator.actorId,
                        traceId,
                        payload: makeTpvPayload({
                            ...refundPayload,
                            allocations: [{ paymentMethod, amountMinor }],
                            externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                            externalRefundConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundConfirmed,
                            stage: "CONFIRMADO",
                        }),
                    }
                );
                persisted = true;

                const pending = await getPendingTpvRefunds(sessionId);
                if (pending.some((record) => String(record?.refundId || "") === refundId)) {
                    return pendingResult({
                        refundId,
                        saleId,
                        sessionId,
                        amountMinor,
                        traceId,
                        outcomeUnknown: false,
                    });
                }

                return {
                    status: "SUCCESS",
                    data: {
                        refundId,
                        wixRefundId,
                        saleId,
                        sourceSessionId: sale.sessionId,
                        sessionId,
                        orderId: sale.orderId,
                        amountMinor,
                        amount: fromMinorUnits(amountMinor),
                        paymentMethod,
                        externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                        currency: calculated.currency || "EUR",
                        reason,
                        lineItems: calculated.lineItems,
                        createdAt: finalRefundEvent.item?.createdAt || finalRefundEvent.item?._createdDate || new Date().toISOString(),
                        persisted: true,
                        requiresReconciliation: false,
                        replayed: Boolean(existingIntent || existingFinal),
                        traceId,
                    },
                    error: null,
                    persisted: true,
                    traceId,
                };
            }, sessionId);
        } catch (error) {
            if (persisted || error?.persisted === true) {
                return pendingResult({
                    refundId: refundId || null,
                    saleId: saleId || null,
                    sessionId: sessionId || null,
                    amountMinor,
                    paymentMethod,
                    externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundReference,
                    externalRefundConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalRefundConfirmed,
                    traceId,
                    outcomeUnknown,
                    sourceError: error,
                });
            }
            return errorResult(error, "TPV_REFUND_FAILED", traceId);
        }
    }
);
