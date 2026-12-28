import { Permissions, webMethod } from "wix-web-module";
import {
    BOOKING_FIELDS,
    BOOKING_TYPE,
    BUSINESS_COLLECTIONS,
    CONSISTENCY,
    PAYMENT_STATUS,
    SDK_CONFIG,
    TPV_COLLECTIONS,
    TPV_PAYMENT_METHOD,
    WIX_CATALOG_APP_IDS,
} from "../internalConfig";
import { queryFirstItem, queryItems, wql } from "../dataAccess";
import {
    enforceTpvRateLimit,
    requireTpvStaffCollaboratorAccess,
} from "../security";
import {
    addTpvNativeOfflinePayment,
    listTpvNativeOrderPayments,
    readTpvNativeOrder,
    summarizeTpvNativeOrderPayments,
} from "./tpvNativeCommerce";
import {
    appendTpvAudit,
    getPendingTpvBookingBalanceIntents,
    insertTpvEvent,
    latestOpenTpvSession,
    withTpvSessionLock,
} from "./tpvRepository";
import { isValidTpvSessionId, toMinorUnits } from "./tpvUtils";
import { makeTraceId } from "../../public/mmUtils";
import { tpvError, tpvOk } from "./tpvEnvelope";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_PENDING_BOOKINGS = 100;
const OFFLINE_WIX_METHOD = Object.freeze({
    [TPV_PAYMENT_METHOD.EFECTIVO]: "CASH",
    [TPV_PAYMENT_METHOD.TARJETA]: "TARJETA · TPV EXTERNO",
    [TPV_PAYMENT_METHOD.BIZUM]: "BIZUM · EXTERNO",
});

function fail(code) {
    const error = new Error(code);
    error.code = code;
    throw error;
}

function safeText(value, maxLength = 180) {
    return String(value == null ? "" : value).trim().slice(0, maxLength);
}

function readObject(value) {
    if (value && typeof value === "object" && !Array.isArray(value)) return value;
    if (typeof value === "string" && value.trim()) {
        try {
            const parsed = JSON.parse(value);
            return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
        } catch (_) {
            return {};
        }
    }
    return {};
}

function bookingIdOf(cita) {
    return safeText(cita?.[BOOKING_FIELDS.BOOKING_ID] || cita?.bookingId, 80);
}

function orderIdOf(cita) {
    const meta = readObject(cita?.[BOOKING_FIELDS.META] || cita?.meta);
    return safeText(cita?.[BOOKING_FIELDS.ORDER_ID] || meta.orderId, 80);
}

function paymentStatusOf(cita) {
    const meta = readObject(cita?.[BOOKING_FIELDS.META] || cita?.meta);
    return safeText(cita?.[BOOKING_FIELDS.PAYMENT_STATUS] || meta.paymentStatus, 60).toUpperCase();
}

function isF2(cita) {
    return safeText(cita?.[BOOKING_FIELDS.BOOKING_TYPE] || cita?.bookingType, 60).toUpperCase() === BOOKING_TYPE.DUAL_F2;
}

function displayNameOf(cita) {
    const contact = readObject(cita?.[BOOKING_FIELDS.CONTACT_DETAILS] || cita?.contactDetails);
    const name = [contact.firstName, contact.lastName].map((part) => safeText(part, 80)).filter(Boolean).join(" ");
    return name || safeText(contact.name, 120) || "Cliente";
}

function dateValue(value) {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function paymentCreatedAt(payment) {
    const value = payment?.createdDate || payment?._createdDate || null;
    const timestamp = value ? new Date(value).getTime() : NaN;
    return Number.isFinite(timestamp) ? timestamp : null;
}

function verifyBookingOrder(cita, order) {
    const bookingId = bookingIdOf(cita);
    const orderId = orderIdOf(cita);
    if (!UUID.test(bookingId) || !UUID.test(orderId)) fail("TPV_BOOKING_BALANCE_REFERENCE_INVALID");
    if (isF2(cita)) fail("TPV_BOOKING_BALANCE_F2_NOT_PAYABLE");
    if (order.orderId !== orderId || order.status !== "APPROVED") fail("TPV_BOOKING_BALANCE_ORDER_NOT_APPROVED");
    if (order.currency !== SDK_CONFIG.CURRENCY_CODE) fail("TPV_BOOKING_BALANCE_CURRENCY_MISMATCH");
    if (!Number.isSafeInteger(order.totalMinor) || order.totalMinor <= 0) fail("TPV_BOOKING_BALANCE_ORDER_TOTAL_INVALID");

    const lineItems = Array.isArray(order.raw?.lineItems) ? order.raw.lineItems : [];
    const bookingItems = lineItems.filter((item) =>
        item?.catalogReference?.appId === WIX_CATALOG_APP_IDS.BOOKINGS
    );
    const matchingItems = bookingItems.filter((item) =>
        String(item?.catalogReference?.catalogItemId || "") === bookingId
    );
    if (lineItems.length !== 1 || bookingItems.length !== 1 || matchingItems.length !== 1) {
        fail("TPV_BOOKING_BALANCE_ORDER_LINE_MISMATCH");
    }
    return { bookingId, orderId };
}

export function buildVerifiedBookingBalance(paymentStatus, orderTotalMinor, summary) {
    const status = safeText(paymentStatus, 60).toUpperCase();
    const count = Number(summary?.count);
    const paidAmountMinor = Number(summary?.totalMinor);
    if (!Number.isSafeInteger(orderTotalMinor) || orderTotalMinor <= 0) {
        fail("TPV_BOOKING_BALANCE_ORDER_TOTAL_INVALID");
    }
    if (!Number.isSafeInteger(count) || count < 0 ||
        !Number.isSafeInteger(paidAmountMinor) || paidAmountMinor < 0 ||
        paidAmountMinor > orderTotalMinor) {
        fail("TPV_BOOKING_BALANCE_PAYMENT_TOTAL_INVALID");
    }
    if (status === PAYMENT_STATUS.NOT_PAID) {
        if (count !== 0 || paidAmountMinor !== 0) {
            fail("TPV_BOOKING_BALANCE_NOT_PAID_STATE_MISMATCH");
        }
        return { paidAmountMinor: 0, pendingBalanceMinor: orderTotalMinor, status: "READY" };
    }
    if (status === PAYMENT_STATUS.PARTIALLY_PAID) {
        if (count <= 0 || paidAmountMinor <= 0 || paidAmountMinor >= orderTotalMinor) {
            fail("TPV_BOOKING_BALANCE_PARTIAL_STATE_MISMATCH");
        }
        return {
            paidAmountMinor,
            pendingBalanceMinor: orderTotalMinor - paidAmountMinor,
            status: "READY",
        };
    }
    if (status === PAYMENT_STATUS.PAID) {
        if (count <= 0 || paidAmountMinor !== orderTotalMinor) {
            fail("TPV_BOOKING_BALANCE_PAID_STATE_MISMATCH");
        }
        return { paidAmountMinor, pendingBalanceMinor: 0, status: "PAID_AWAITING_SYNC" };
    }
    fail("TPV_BOOKING_BALANCE_ORDER_PAYMENT_STATE_INVALID");
}

async function loadVerifiedBalance(cita) {
    const bookingId = bookingIdOf(cita);
    const orderId = orderIdOf(cita);
    if (!UUID.test(bookingId) || !UUID.test(orderId)) fail("TPV_BOOKING_BALANCE_REFERENCE_INVALID");
    const order = await readTpvNativeOrder(orderId);
    if (!order) fail("TPV_BOOKING_BALANCE_ORDER_NOT_FOUND");
    verifyBookingOrder(cita, order);

    const paymentStatus = safeText(order.paymentStatus, 60).toUpperCase();
    const payments = await listTpvNativeOrderPayments(orderId);
    const summary = summarizeTpvNativeOrderPayments(payments);
    const verifiedBalance = buildVerifiedBookingBalance(paymentStatus, order.totalMinor, summary);
    return {
        bookingId,
        orderId,
        order,
        payments,
        summary,
        paymentStatus,
        ...verifiedBalance,
    };
}

function isRecoverablePendingBalanceIntent(intent, orderTotalMinor, operatorId) {
    if (!intent || !UUID_V4.test(safeText(intent.paymentIntentId, 80))) return false;
    if (safeText(intent.actorId, 180) !== safeText(operatorId, 180)) return false;
    const method = safeText(intent.method, 40).toUpperCase();
    const amountMinor = Number(intent.amountMinor);
    if (![TPV_PAYMENT_METHOD.EFECTIVO, TPV_PAYMENT_METHOD.TARJETA, TPV_PAYMENT_METHOD.BIZUM].includes(method)) {
        return false;
    }
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0 || amountMinor > orderTotalMinor) return false;
    if (method === TPV_PAYMENT_METHOD.EFECTIVO) return intent.cashReceivedConfirmed === true;
    const reference = safeText(intent.externalReference, 100);
    return intent.externalPaymentConfirmed === true && reference.length >= 4;
}

function publicBalance(cita, balance, pendingIntent = null) {
    const result = {
        bookingId: balance.bookingId,
        displayName: displayNameOf(cita),
        serviceId: safeText(cita?.[BOOKING_FIELDS.SERVICE_ID] || cita?.serviceId, 100),
        slotStart: dateValue(cita?.[BOOKING_FIELDS.SLOT_START] || cita?.slotStart),
        totalAmountMinor: balance.order.totalMinor,
        paidAmountMinor: balance.paidAmountMinor,
        pendingBalanceMinor: balance.pendingBalanceMinor,
        status: balance.status,
    };
    if (pendingIntent) {
        result.pendingPaymentIntent = {
            paymentIntentId: safeText(pendingIntent.paymentIntentId, 80),
            amountMinor: Number(pendingIntent.amountMinor),
            method: safeText(pendingIntent.method, 40).toUpperCase(),
            externalReference: safeText(pendingIntent.externalReference, 100),
            cashReceivedConfirmed: pendingIntent.cashReceivedConfirmed === true,
            externalPaymentConfirmed: pendingIntent.externalPaymentConfirmed === true,
        };
    }
    return result;
}

function errorCode(error) {
    return safeText(error?.code || error?.message || "TPV_BOOKING_BALANCE_FAILED", 100).toUpperCase();
}

function paymentIntentPayload(paymentIntentId, bookingId, orderId, sessionId, amountMinor, method, externalReference) {
    return {
        paymentIntentId,
        bookingId,
        orderId,
        sessionId,
        amountMinor,
        method,
        externalReference: externalReference || null,
        externalPaymentConfirmed: method === TPV_PAYMENT_METHOD.EFECTIVO ? null : true,
        cashReceivedConfirmed: method === TPV_PAYMENT_METHOD.EFECTIVO,
    };
}

function findExistingIntentPayment(payments, summary, amountMinor, method, createdDate) {
    const expectedMethod = OFFLINE_WIX_METHOD[method];
    const expectedTimestamp = new Date(createdDate).getTime();
    const summaryById = new Map(summary.payments.map((payment) => [payment.paymentId, payment]));
    return payments.filter((payment) => {
        const id = String(payment?.id || payment?._id || "");
        const normalized = summaryById.get(id);
        return payment?.regularPaymentDetails?.offlinePayment === true &&
            normalized?.amountMinor === amountMinor &&
            normalized?.paymentMethod === expectedMethod &&
            paymentCreatedAt(payment) === expectedTimestamp;
    });
}

async function getCitaByBookingId(bookingId) {
    return queryFirstItem({
        dataCollectionId: BUSINESS_COLLECTIONS.CITAS_F2,
        filter: wql.eq(BOOKING_FIELDS.BOOKING_ID, bookingId),
        consistency: CONSISTENCY.STRONG,
    });
}

export const obtenerReservasConSaldoTPV = webMethod(
    Permissions.Anyone,
    async () => {
        const traceId = makeTraceId("TPV_BOOKING_BALANCES");
        try {
            const staff = await requireTpvStaffCollaboratorAccess(traceId);
            const operatorId = safeText(staff.identityType + ":" + staff.subjectId, 180);
            await enforceTpvRateLimit(operatorId, traceId);

            const page = await queryItems({
                dataCollectionId: BUSINESS_COLLECTIONS.CITAS_F2,
                filter: wql.or(
                    wql.eq(BOOKING_FIELDS.PAYMENT_STATUS, PAYMENT_STATUS.NOT_PAID),
                    wql.eq(BOOKING_FIELDS.PAYMENT_STATUS, PAYMENT_STATUS.PARTIALLY_PAID)
                ),
                limit: MAX_PENDING_BOOKINGS,
                consistency: CONSISTENCY.STRONG,
            });
            if (page.hasNext === true) fail("TPV_BOOKING_BALANCE_LIST_LIMIT");

            const rows = Array.isArray(page.items) ? page.items : [];
            const openSession = await latestOpenTpvSession();
            const pendingIntents = openSession
                ? await getPendingTpvBookingBalanceIntents(openSession.sessionId)
                : [];
            const pendingByOrder = new Map();
            for (const pendingIntent of pendingIntents) {
                const orderKey = safeText(pendingIntent.orderId, 80);
                if (!orderKey) continue;
                const current = pendingByOrder.get(orderKey) || [];
                current.push(pendingIntent);
                pendingByOrder.set(orderKey, current);
            }
            const seenOrders = new Set();
            const items = [];
            for (const cita of rows) {
                if (isF2(cita)) continue;
                const bookingId = bookingIdOf(cita);
                const orderId = orderIdOf(cita);
                if (orderId && seenOrders.has(orderId)) continue;
                if (orderId) seenOrders.add(orderId);
                try {
                    const balance = await loadVerifiedBalance(cita);
                    if (balance.status === "READY" && balance.pendingBalanceMinor > 0) {
                        const unresolvedIntents = pendingByOrder.get(orderId) || [];
                        if (unresolvedIntents.length > 1 ||
                            (unresolvedIntents.length === 1 &&
                                !isRecoverablePendingBalanceIntent(unresolvedIntents[0], balance.order.totalMinor, operatorId))) {
                            items.push({
                                bookingId,
                                displayName: displayNameOf(cita),
                                serviceId: safeText(cita?.[BOOKING_FIELDS.SERVICE_ID] || cita?.serviceId, 100),
                                slotStart: dateValue(cita?.[BOOKING_FIELDS.SLOT_START] || cita?.slotStart),
                                pendingBalanceMinor: balance.pendingBalanceMinor,
                                status: "REQUIRES_RECONCILIATION",
                                reasonCode: "TPV_BOOKING_BALANCE_MULTIPLE_OR_INVALID_PENDING_INTENTS",
                            });
                            continue;
                        }
                        items.push(publicBalance(cita, balance, unresolvedIntents[0] || null));
                    } else if (balance.status === "PAID_AWAITING_SYNC") {
                        items.push({
                            bookingId,
                            displayName: displayNameOf(cita),
                            serviceId: safeText(cita?.[BOOKING_FIELDS.SERVICE_ID] || cita?.serviceId, 100),
                            slotStart: dateValue(cita?.[BOOKING_FIELDS.SLOT_START] || cita?.slotStart),
                            totalAmountMinor: balance.order.totalMinor,
                            paidAmountMinor: balance.paidAmountMinor,
                            pendingBalanceMinor: 0,
                            status: "PAID_AWAITING_SYNC",
                        });
                    }
                } catch (error) {
                    items.push({
                        bookingId,
                        displayName: displayNameOf(cita),
                        serviceId: safeText(cita?.[BOOKING_FIELDS.SERVICE_ID] || cita?.serviceId, 100),
                        slotStart: dateValue(cita?.[BOOKING_FIELDS.SLOT_START] || cita?.slotStart),
                        pendingBalanceMinor: null,
                        status: "REQUIRES_RECONCILIATION",
                        reasonCode: errorCode(error),
                    });
                }
            }
            items.sort((a, b) => String(a.slotStart || "").localeCompare(String(b.slotStart || "")));
            return tpvOk({ items, count: items.length, traceId });
        } catch (error) {
            return tpvError(
                "TPV_BOOKING_BALANCE_LIST_FAILED",
                "No se han podido consultar las reservas con saldo pendiente.",
                "Actualiza la lista. Si el problema continúa, revisa la reserva en Wix antes de cobrar.",
                { traceId, technicalCode: errorCode(error) }
            );
        }
    }
);

export const registrarCobroSaldoReservaTPV = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("TPV_BOOKING_BALANCE_PAYMENT");
        try {
            const staff = await requireTpvStaffCollaboratorAccess(traceId);
            const operatorId = safeText(staff.identityType + ":" + staff.subjectId, 180);
            await enforceTpvRateLimit(operatorId, traceId);

            const bookingId = safeText(input.bookingId, 80);
            const sessionId = safeText(input.sessionId, 100);
            const paymentIntentId = safeText(input.paymentIntentId, 80);
            const method = safeText(input.method, 40).toUpperCase();
            const amountMinor = toMinorUnits(input.amount, "TPV_BOOKING_BALANCE_AMOUNT");
            const externalReference = safeText(input.externalReference, 100);

            if (!UUID.test(bookingId)) fail("TPV_BOOKING_BALANCE_BOOKING_ID_INVALID");
            if (!UUID_V4.test(paymentIntentId)) fail("TPV_BOOKING_BALANCE_INTENT_ID_INVALID");
            if (!isValidTpvSessionId(sessionId)) fail("TPV_SESSION_ID_INVALID");
            if (![TPV_PAYMENT_METHOD.EFECTIVO, TPV_PAYMENT_METHOD.TARJETA, TPV_PAYMENT_METHOD.BIZUM].includes(method)) {
                fail("TPV_PAYMENT_METHOD_UNSUPPORTED");
            }
            if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) fail("TPV_BOOKING_BALANCE_AMOUNT_INVALID");
            if (method === TPV_PAYMENT_METHOD.EFECTIVO && input.cashReceivedConfirmed !== true) {
                fail("TPV_CASH_RECEIPT_CONFIRMATION_REQUIRED");
            }
            if (method !== TPV_PAYMENT_METHOD.EFECTIVO &&
                (input.externalPaymentConfirmed !== true || externalReference.length < 4)) {
                fail("TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED");
            }

            const openSession = await latestOpenTpvSession();
            if (!openSession || openSession.sessionId !== sessionId) fail("TPV_SESSION_NOT_OPEN");

            return await withTpvSessionLock(sessionId, traceId, async () => {
                const lockedOpenSession = await latestOpenTpvSession();
                if (!lockedOpenSession || lockedOpenSession.sessionId !== sessionId) fail("TPV_SESSION_NOT_OPEN");
                const cita = await getCitaByBookingId(bookingId);
                if (!cita) fail("TPV_BOOKING_BALANCE_BOOKING_NOT_FOUND");
                if (isF2(cita)) fail("TPV_BOOKING_BALANCE_F2_NOT_PAYABLE");
                const citaPaymentStatus = paymentStatusOf(cita);
                if (![PAYMENT_STATUS.NOT_PAID, PAYMENT_STATUS.PARTIALLY_PAID, PAYMENT_STATUS.PAID].includes(citaPaymentStatus)) {
                    fail("TPV_BOOKING_BALANCE_NOT_READY");
                }
                const orderId = orderIdOf(cita);
                if (!UUID.test(orderId)) fail("TPV_BOOKING_BALANCE_ORDER_ID_MISSING");

                const balance = await loadVerifiedBalance(cita);
                if (balance.status !== "READY" && balance.status !== "PAID_AWAITING_SYNC") {
                    fail("TPV_BOOKING_BALANCE_PROJECTION_MISMATCH");
                }
                if (citaPaymentStatus === PAYMENT_STATUS.PAID && balance.status !== "PAID_AWAITING_SYNC") {
                    fail("TPV_BOOKING_BALANCE_PROJECTION_MISMATCH");
                }

                const intentKey = "TPV_BOOKING_BALANCE_INTENT_" + orderId + "_" + paymentIntentId;
                const intent = await appendTpvAudit({
                    idempotencyKey: intentKey,
                    action: "BOOKING_BALANCE_PAYMENT_INTENT",
                    actorId: operatorId,
                    entityType: "BOOKING_ORDER",
                    entityId: orderId,
                    traceId,
                    eventType: "TPV_BOOKING_BALANCE_INTENT",
                    payload: paymentIntentPayload(paymentIntentId, bookingId, orderId, sessionId, amountMinor, method, externalReference),
                });
                const intentCreatedAt = intent?.item?._createdDate || intent?.item?.createdAt;
                const paymentCreatedDate = dateValue(intentCreatedAt);
                if (!paymentCreatedDate) fail("TPV_BOOKING_BALANCE_INTENT_TIMESTAMP_INVALID");

                const matching = findExistingIntentPayment(
                    balance.payments,
                    balance.summary,
                    amountMinor,
                    method,
                    paymentCreatedDate
                );
                if (matching.length > 1) fail("TPV_BOOKING_BALANCE_DUPLICATE_INTENT_PAYMENT");
                const currentPayment = matching[0] || null;
                if (balance.status === "PAID_AWAITING_SYNC" && !currentPayment) {
                    if (intent.replayed) fail("TPV_BOOKING_BALANCE_PAYMENT_READBACK_MISMATCH");
                    await appendTpvAudit({
                        idempotencyKey: intentKey + "_RESULT",
                        action: "BOOKING_BALANCE_PAYMENT_ALREADY_PAID",
                        actorId: operatorId,
                        entityType: "BOOKING_ORDER",
                        entityId: orderId,
                        traceId,
                        eventType: "TPV_BOOKING_BALANCE_RESULT",
                        payload: { bookingId, orderId, sessionId, paymentIntentId, outcome: "ALREADY_PAID" },
                    });
                    fail("TPV_BOOKING_BALANCE_ALREADY_PAID");
                }

                const priorPayments = currentPayment
                    ? balance.payments.filter((payment) => payment !== currentPayment)
                    : balance.payments;
                const priorSummary = summarizeTpvNativeOrderPayments(priorPayments);
                const availableBalanceMinor = balance.order.totalMinor - priorSummary.totalMinor;
                if (amountMinor > availableBalanceMinor) {
                    await appendTpvAudit({
                        idempotencyKey: intentKey + "_RESULT",
                        action: "BOOKING_BALANCE_PAYMENT_ABORTED",
                        actorId: operatorId,
                        entityType: "BOOKING_ORDER",
                        entityId: orderId,
                        traceId,
                        eventType: "TPV_BOOKING_BALANCE_RESULT",
                        payload: { bookingId, orderId, sessionId, paymentIntentId, outcome: "AMOUNT_EXCEEDS_BALANCE" },
                    });
                    fail("TPV_OVERPAYMENT");
                }

                const payment = await addTpvNativeOfflinePayment(orderId, amountMinor, {
                    paymentMethod: method,
                    externalReference: method === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalReference,
                    createdDate: paymentCreatedDate,
                    expectedPriorPaymentCount: priorSummary.count,
                    expectedPriorAmountMinor: priorSummary.totalMinor,
                });

                const ledger = await insertTpvEvent(
                    TPV_COLLECTIONS.PAGOS,
                    "TPV_BOOKING_BALANCE_" + orderId + "_" + paymentIntentId,
                    {
                        sessionId,
                        saleId: bookingId,
                        orderId,
                        paymentId: payment.paymentId,
                        paymentIntentId,
                        paymentMethod: method,
                        externalReference: method === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalReference,
                        externalPaymentConfirmed: method === TPV_PAYMENT_METHOD.EFECTIVO ? null : true,
                        amountMinor,
                        saleCompleted: payment.paymentStatus === PAYMENT_STATUS.PAID,
                        orderPaymentStatus: payment.paymentStatus,
                        concept: "Cobro saldo reserva " + bookingId,
                        operatorId,
                        operatorResourceId: staff.resourceId || null,
                        traceId,
                    }
                );
                const ledgerMovementId = safeText(ledger?.item?._id || ledger?.transactionId, 120);
                if (!/^TPV_[a-f0-9]{64}$/i.test(ledgerMovementId)) {
                    fail("TPV_BOOKING_BALANCE_LEDGER_READBACK_INVALID");
                }

                await appendTpvAudit({
                    idempotencyKey: intentKey + "_RESULT",
                    action: "BOOKING_BALANCE_PAYMENT_RECORDED",
                    actorId: operatorId,
                    entityType: "BOOKING_ORDER",
                    entityId: orderId,
                    traceId,
                    eventType: "TPV_BOOKING_BALANCE_RESULT",
                    payload: {
                        bookingId,
                        sessionId,
                        orderId,
                        paymentIntentId,
                        paymentId: payment.paymentId,
                        ledgerMovementId,
                        amountMinor,
                        amountPaidMinor: payment.amountPaidMinor,
                        pendingBalanceMinor: payment.pendingBalanceMinor,
                        paymentStatus: payment.paymentStatus,
                    },
                });

                return tpvOk({
                    bookingId,
                    orderId,
                    paymentId: payment.paymentId,
                    ledgerMovementId,
                    amountMinor,
                    amountPaidMinor: payment.amountPaidMinor,
                    pendingBalanceMinor: payment.pendingBalanceMinor,
                    paymentStatus: payment.paymentStatus,
                    traceId,
                });
            });
        } catch (error) {
            const code = errorCode(error);
            const retryable = /WRITE_UNKNOWN|READBACK_PENDING|READBACK_MISMATCH|STATUS_PENDING|LEDGER_READBACK_INVALID/.test(code);
            return tpvError(
                "TPV_BOOKING_BALANCE_PAYMENT_FAILED",
                retryable
                    ? "El resultado del cobro requiere conciliación. No repitas el cobro con otro importe o medio; reintenta la misma operación."
                    : "No se ha podido registrar el cobro del saldo de la reserva.",
                retryable
                    ? "Reintenta con la misma referencia e importe para recuperar el resultado del pedido Wix."
                    : "Actualiza las reservas y verifica el pedido original en Wix antes de volver a intentarlo.",
                { traceId, retryable, technicalCode: code }
            );
        }
    }
);
