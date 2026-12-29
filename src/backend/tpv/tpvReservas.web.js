import { Permissions, webMethod } from "wix-web-module";
import { auth } from "@wix/essentials";
import { bookings, extendedBookings } from "@wix/bookings";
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
import { getItem, queryFirstItem, queryItems, updateItem, wql } from "../dataAccess";
import {
    enforceTpvRateLimit,
    requireTpvStaffCollaboratorAccess,
} from "../security";
import {
    addTpvNativeOfflinePayment,
    createTpvNativeOrder,
    findTpvNativeOrderByExternalId,
    listTpvNativeOrderPayments,
    readTpvNativeOrder,
    summarizeTpvNativeOrderPayments,
} from "./tpvNativeCommerce";
import { prepareTpvSaleCatalog } from "./tpvSalePreparation";
import {
    appendTpvAudit,
    getPendingTpvBookingBalanceIntents,
    insertTpvEvent,
    latestOpenTpvSession,
    withTpvSessionLock,
} from "./tpvRepository";
import { isValidTpvSessionId, toMinorUnits } from "./tpvUtils";
import { buildVerifiedBookingBalance } from "./tpvBookingBalanceCore";
import { makeTraceId } from "../../public/mmUtils";
import { tpvError, tpvOk } from "./tpvEnvelope";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_PENDING_BOOKINGS = 100;
const MAX_OFFLINE_BOOKING_TOTAL_MINOR = 10000;
const queryExtendedBookingsElevated = auth.elevate(extendedBookings.queryExtendedBookings);
const confirmOrDeclineBookingElevated = auth.elevate(bookings.confirmOrDeclineBooking);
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

function nativeBookingIdOf(booking) {
    return safeText(booking?.id || booking?._id, 80);
}

async function readNativeBookingPaymentContext(bookingId) {
    const response = await queryExtendedBookingsElevated(
        {
            filter: { "booking.id": bookingId },
            cursorPaging: { limit: 1 },
        },
        {
            withEcomOrder: true,
            withEcomTransactions: true,
        }
    );
    const items = Array.isArray(response?.extendedBookings) ? response.extendedBookings : [];
    if (items.length !== 1 || nativeBookingIdOf(items[0]?.booking) !== bookingId) {
        fail("TPV_BOOKING_BALANCE_NATIVE_BOOKING_NOT_FOUND");
    }
    return {
        booking: items[0].booking,
        order: items[0].order || null,
        transactions: Array.isArray(items[0].transactions) ? items[0].transactions : [],
    };
}

function nativeBookingOrderIdOf(context) {
    return safeText(context?.order?.id || context?.order?._id, 80);
}

async function persistBookingOrderReference(cita, orderId, options = {}) {
    const bookingId = bookingIdOf(cita);
    const recordId = safeText(cita?._id, 120);
    if (!UUID.test(bookingId) || !UUID.test(orderId) || !recordId) {
        fail("TPV_BOOKING_BALANCE_ORDER_REFERENCE_INVALID");
    }
    const current = await getItem(BUSINESS_COLLECTIONS.CITAS_F2, recordId, CONSISTENCY.STRONG);
    if (!current || bookingIdOf(current) !== bookingId) {
        fail("TPV_BOOKING_BALANCE_ORDER_REFERENCE_TARGET_MISSING");
    }
    const currentOrderId = orderIdOf(current);
    if (currentOrderId && currentOrderId !== orderId) {
        fail("TPV_BOOKING_BALANCE_ORDER_REFERENCE_CONFLICT");
    }
    const currentMeta = readObject(current.meta);
    const paymentIntentId = safeText(options.paymentIntentId, 80);
    const intentKey = safeText(options.intentKey, 180);
    const sessionId = safeText(options.sessionId, 100);
    if (paymentIntentId &&
        currentMeta.tpvBookingBalancePaymentIntentId &&
        safeText(currentMeta.tpvBookingBalancePaymentIntentId, 80) !== paymentIntentId) {
        fail("TPV_BOOKING_BALANCE_PENDING_INTENT_MISMATCH");
    }
    const nextMeta = options.externalOrderId
        ? {
            ...currentMeta,
            tpvOrderExternalId: safeText(options.externalOrderId, 80),
            tpvBookingBalancePaymentIntentId: paymentIntentId,
            tpvBookingBalanceIntentKey: intentKey,
            tpvBookingBalanceSessionId: sessionId,
        }
        : currentMeta;
    await updateItem(BUSINESS_COLLECTIONS.CITAS_F2, {
        _id: recordId,
        orderId,
        ...(options.externalOrderId ? { meta: nextMeta } : {}),
    });
    const readback = await getItem(BUSINESS_COLLECTIONS.CITAS_F2, recordId, CONSISTENCY.STRONG);
    if (!readback || orderIdOf(readback) !== orderId) {
        fail("TPV_BOOKING_BALANCE_ORDER_REFERENCE_READBACK_FAILED");
    }
    if (options.externalOrderId) {
        const savedMeta = readObject(readback.meta);
        if (safeText(savedMeta.tpvOrderExternalId, 80) !== safeText(options.externalOrderId, 80) ||
            safeText(savedMeta.tpvBookingBalancePaymentIntentId, 80) !== paymentIntentId ||
            safeText(savedMeta.tpvBookingBalanceIntentKey, 180) !== intentKey ||
            safeText(savedMeta.tpvBookingBalanceSessionId, 100) !== sessionId) {
            fail("TPV_BOOKING_BALANCE_ORDER_REFERENCE_READBACK_FAILED");
        }
    }
    return readback;
}

function verifyTpvOfflineBookingOrder(cita, order, externalOrderId) {
    const serviceId = safeText(cita?.[BOOKING_FIELDS.SERVICE_ID] || cita?.serviceId, 80);
    const lineItems = Array.isArray(order?.raw?.lineItems) ? order.raw.lineItems : [];
    const matchingItems = lineItems.filter((item) =>
        item?.catalogReference?.appId === WIX_CATALOG_APP_IDS.BOOKINGS &&
        safeText(item?.catalogReference?.catalogItemId, 80) === serviceId
    );
    if (!UUID.test(serviceId) || lineItems.length !== 1 || matchingItems.length !== 1) {
        fail("TPV_BOOKING_BALANCE_ORDER_LINE_MISMATCH");
    }
    if (order.externalOrderId !== externalOrderId ||
        order.status !== "APPROVED" ||
        !["NOT_PAID", "PAID"].includes(safeText(order.paymentStatus, 60).toUpperCase()) ||
        order.currency !== SDK_CONFIG.CURRENCY_CODE) {
        fail("TPV_BOOKING_BALANCE_ORDER_NOT_APPROVED");
    }
    const expectedTotalMinor = toMinorUnits(cita?.totalAmount, "TPV_BOOKING_BALANCE_BOOKING_TOTAL");
    if (order.totalMinor !== expectedTotalMinor) {
        fail("TPV_BOOKING_BALANCE_CATALOG_PRICE_MISMATCH");
    }
    return true;
}

function verifyBookingOrder(cita, order) {
    const bookingId = bookingIdOf(cita);
    const orderId = orderIdOf(cita);
    if (!UUID.test(bookingId) || !UUID.test(orderId)) fail("TPV_BOOKING_BALANCE_REFERENCE_INVALID");
    if (isF2(cita)) fail("TPV_BOOKING_BALANCE_F2_NOT_PAYABLE");
    if (order.orderId !== orderId || order.status !== "APPROVED") fail("TPV_BOOKING_BALANCE_ORDER_NOT_APPROVED");
    if (order.currency !== SDK_CONFIG.CURRENCY_CODE) fail("TPV_BOOKING_BALANCE_CURRENCY_MISMATCH");
    if (!Number.isSafeInteger(order.totalMinor) || order.totalMinor <= 0) fail("TPV_BOOKING_BALANCE_ORDER_TOTAL_INVALID");

    const meta = readObject(cita?.[BOOKING_FIELDS.META] || cita?.meta);
    const tpvExternalOrderId = safeText(meta.tpvOrderExternalId, 80);
    if (tpvExternalOrderId && order.externalOrderId === tpvExternalOrderId) {
        verifyTpvOfflineBookingOrder(cita, order, tpvExternalOrderId);
        return { bookingId, orderId, tpvOfflineBookingOrder: true };
    }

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
    return { bookingId, orderId, tpvOfflineBookingOrder: false };
}

function isEligibleOfflineBooking(cita, context) {
    const booking = context?.booking || {};
    const bookingType = safeText(cita?.[BOOKING_FIELDS.BOOKING_TYPE] || cita?.bookingType, 60).toUpperCase();
    const serviceId = safeText(cita?.[BOOKING_FIELDS.SERVICE_ID] || cita?.serviceId, 80);
    if (![BOOKING_TYPE.SIMPLE, BOOKING_TYPE.DUAL_F1].includes(bookingType)) {
        fail("TPV_BOOKING_BALANCE_BOOKING_TYPE_NOT_PAYABLE");
    }
    if (safeText(booking.status, 40).toUpperCase() !== "CONFIRMED" ||
        safeText(booking.paymentStatus, 40).toUpperCase() !== PAYMENT_STATUS.NOT_PAID ||
        safeText(booking.selectedPaymentOption, 40).toUpperCase() !== "OFFLINE" ||
        paymentStatusOf(cita) !== PAYMENT_STATUS.NOT_PAID) {
        fail("TPV_BOOKING_BALANCE_OFFLINE_BOOKING_NOT_READY");
    }
    if (!UUID.test(serviceId)) fail("TPV_BOOKING_BALANCE_SERVICE_ID_INVALID");
    const nativeServiceId = safeText(
        booking?.bookedEntity?.slot?.serviceId || booking?.bookedEntity?.schedule?.serviceId,
        80
    );
    if (nativeServiceId && nativeServiceId !== serviceId) {
        fail("TPV_BOOKING_BALANCE_NATIVE_SERVICE_MISMATCH");
    }
    const totalMinor = toMinorUnits(cita?.totalAmount, "TPV_BOOKING_BALANCE_BOOKING_TOTAL");
    if (totalMinor <= 0) fail("TPV_BOOKING_BALANCE_ORDER_TOTAL_INVALID");
    if (totalMinor > MAX_OFFLINE_BOOKING_TOTAL_MINOR) {
        fail("TPV_BOOKING_BALANCE_OFFLINE_LIMIT_EXCEEDED");
    }
    if (context?.order || (Array.isArray(context?.transactions) && context.transactions.length > 0)) {
        fail("TPV_BOOKING_BALANCE_NATIVE_ORDER_LINK_MISMATCH");
    }
    return totalMinor;
}

async function loadVerifiedBalance(cita) {
    const bookingId = bookingIdOf(cita);
    let orderId = orderIdOf(cita);
    if (!UUID.test(bookingId)) fail("TPV_BOOKING_BALANCE_REFERENCE_INVALID");
    if (isF2(cita)) fail("TPV_BOOKING_BALANCE_F2_NOT_PAYABLE");

    if (!orderId) {
        const nativeContext = await readNativeBookingPaymentContext(bookingId);
        const nativeOrderId = nativeBookingOrderIdOf(nativeContext);
        if (nativeOrderId) {
            const linkedCita = await persistBookingOrderReference(cita, nativeOrderId);
            return loadVerifiedBalance(linkedCita);
        }
        const totalMinor = isEligibleOfflineBooking(cita, nativeContext);
        const verifiedBalance = buildVerifiedBookingBalance({
            paymentStatus: PAYMENT_STATUS.NOT_PAID,
            orderTotalMinor: totalMinor,
            summary: { count: 0, totalMinor: 0 },
            paymentStatuses: PAYMENT_STATUS,
        });
        return {
            bookingId,
            orderId: null,
            order: {
                orderId: null,
                externalOrderId: null,
                status: "APPROVED",
                paymentStatus: PAYMENT_STATUS.NOT_PAID,
                currency: SDK_CONFIG.CURRENCY_CODE,
                totalMinor,
                raw: { lineItems: [] },
            },
            payments: [],
            summary: { count: 0, totalMinor: 0, payments: [] },
            paymentStatus: PAYMENT_STATUS.NOT_PAID,
            offlineBooking: true,
            nativeBookingContext: nativeContext,
            ...verifiedBalance,
        };
    }

    if (!UUID.test(orderId)) fail("TPV_BOOKING_BALANCE_REFERENCE_INVALID");
    const order = await readTpvNativeOrder(orderId);
    if (!order) fail("TPV_BOOKING_BALANCE_ORDER_NOT_FOUND");
    const orderReference = verifyBookingOrder(cita, order);
    const paymentStatus = safeText(order.paymentStatus, 60).toUpperCase();
    const payments = await listTpvNativeOrderPayments(orderId);
    const summary = summarizeTpvNativeOrderPayments(payments);
    const verifiedBalance = buildVerifiedBookingBalance({
        paymentStatus,
        orderTotalMinor: order.totalMinor,
        summary,
        paymentStatuses: PAYMENT_STATUS,
    });
    let finalStatus = verifiedBalance.status;
    let reconciledCita = cita;
    let reconciliationError = null;
    if (orderReference.tpvOfflineBookingOrder === true && paymentStatus === PAYMENT_STATUS.PAID) {
        try {
            await confirmNativeBookingPaid(bookingId);
            await finalizeOfflineBookingBalanceIntent(cita, orderId, {
                payments,
                summary,
                orderTotalMinor: order.totalMinor,
                traceId: makeTraceId("TPV_BOOKING_BALANCE_AUTO_SYNC"),
            });
            reconciledCita = await updateCitaPaidProjection(cita, orderId);
            finalStatus = "PAID";
        } catch (error) {
            reconciliationError = errorCode(error);
            finalStatus = "PAID_AWAITING_SYNC";
        }
    }
    return {
        bookingId,
        orderId,
        order,
        payments,
        summary,
        paymentStatus,
        offlineBooking: false,
        tpvOfflineBookingOrder: orderReference.tpvOfflineBookingOrder === true,
        cita: reconciledCita,
        reconciliationError,
        ...verifiedBalance,
        status: finalStatus,
    };
}

async function ensureOfflineBookingOrder(cita, paymentIntentId, intentCreatedAt, intentKey, sessionId) {
    const bookingId = bookingIdOf(cita);
    const serviceId = safeText(cita?.[BOOKING_FIELDS.SERVICE_ID] || cita?.serviceId, 80);
    const expectedTotalMinor = toMinorUnits(cita?.totalAmount, "TPV_BOOKING_BALANCE_BOOKING_TOTAL");
    if (!UUID_V4.test(paymentIntentId)) fail("TPV_BOOKING_BALANCE_INTENT_ID_INVALID");
    if (!Number.isFinite(new Date(intentCreatedAt).getTime())) {
        fail("TPV_BOOKING_BALANCE_INTENT_TIMESTAMP_INVALID");
    }
    if (expectedTotalMinor <= 0) fail("TPV_BOOKING_BALANCE_ORDER_TOTAL_INVALID");
    if (expectedTotalMinor > MAX_OFFLINE_BOOKING_TOTAL_MINOR) {
        fail("TPV_BOOKING_BALANCE_OFFLINE_LIMIT_EXCEEDED");
    }

    const nativeContext = await readNativeBookingPaymentContext(bookingId);
    const nativeOrderId = nativeBookingOrderIdOf(nativeContext);
    if (nativeOrderId) {
        const linkedCita = await persistBookingOrderReference(cita, nativeOrderId);
        return { cita: linkedCita, order: await readTpvNativeOrder(nativeOrderId), created: false };
    }
    isEligibleOfflineBooking(cita, nativeContext);

    const existingExternalOrder = await findTpvNativeOrderByExternalId({
        externalOrderId: paymentIntentId,
        startedAt: intentCreatedAt,
    });
    let order = existingExternalOrder
        ? await readTpvNativeOrder(existingExternalOrder.orderId)
        : null;

    if (!order) {
        const prepared = await prepareTpvSaleCatalog([{
            tipoLinea: "SERVICIO",
            itemId: serviceId,
            cantidad: 1,
        }]);
        const preparedTotalMinor = toMinorUnits(prepared?.totalVenta, "TPV_BOOKING_BALANCE_CATALOG_TOTAL");
        if (preparedTotalMinor !== expectedTotalMinor) {
            fail("TPV_BOOKING_BALANCE_CATALOG_PRICE_MISMATCH");
        }
        order = await createTpvNativeOrder(prepared, {}, paymentIntentId, intentCreatedAt);
    }

    verifyTpvOfflineBookingOrder(cita, order, paymentIntentId);
    const linkedCita = await persistBookingOrderReference(cita, order.orderId, {
        externalOrderId: paymentIntentId,
        paymentIntentId,
        intentKey,
        sessionId,
    });
    return { cita: linkedCita, order, created: !existingExternalOrder };
}

async function confirmNativeBookingPaid(bookingId) {
    let context = await readNativeBookingPaymentContext(bookingId);
    const booking = context.booking || {};
    if (safeText(booking.status, 40).toUpperCase() !== "CONFIRMED") {
        fail("TPV_BOOKING_BALANCE_BOOKING_STATUS_READBACK_MISMATCH");
    }
    const currentPaymentStatus = safeText(booking.paymentStatus, 40).toUpperCase();
    if (currentPaymentStatus !== PAYMENT_STATUS.PAID) {
        if (currentPaymentStatus !== PAYMENT_STATUS.NOT_PAID) {
            fail("TPV_BOOKING_BALANCE_BOOKING_PAYMENT_STATUS_MISMATCH");
        }
        try {
            await confirmOrDeclineBookingElevated(bookingId, {
                paymentStatus: PAYMENT_STATUS.PAID,
            });
        } catch {
            fail("TPV_BOOKING_BALANCE_BOOKING_PAYMENT_SYNC_PENDING");
        }
        context = await readNativeBookingPaymentContext(bookingId);
    }
    if (safeText(context?.booking?.status, 40).toUpperCase() !== "CONFIRMED" ||
        safeText(context?.booking?.paymentStatus, 40).toUpperCase() !== PAYMENT_STATUS.PAID) {
        fail("TPV_BOOKING_BALANCE_BOOKING_PAYMENT_READBACK_MISMATCH");
    }
    return context;
}

async function updateCitaPaidProjection(cita, orderId) {
    const recordId = safeText(cita?._id, 120);
    const bookingId = bookingIdOf(cita);
    if (!recordId || !UUID.test(orderId)) fail("TPV_BOOKING_BALANCE_CITA_PAYMENT_REFERENCE_INVALID");
    const current = await getItem(BUSINESS_COLLECTIONS.CITAS_F2, recordId, CONSISTENCY.STRONG);
    if (!current || bookingIdOf(current) !== bookingId || orderIdOf(current) !== orderId) {
        fail("TPV_BOOKING_BALANCE_CITA_PAYMENT_REFERENCE_MISMATCH");
    }
    if (paymentStatusOf(current) === PAYMENT_STATUS.PAID) return current;
    if (paymentStatusOf(current) !== PAYMENT_STATUS.NOT_PAID) {
        fail("TPV_BOOKING_BALANCE_CITA_PAYMENT_STATUS_MISMATCH");
    }
    const currentMeta = readObject(current.meta);
    await updateItem(BUSINESS_COLLECTIONS.CITAS_F2, {
        _id: recordId,
        paymentStatus: PAYMENT_STATUS.PAID,
        meta: {
            ...currentMeta,
            paymentStatus: PAYMENT_STATUS.PAID,
        },
    });
    const readback = await getItem(BUSINESS_COLLECTIONS.CITAS_F2, recordId, CONSISTENCY.STRONG);
    if (!readback || paymentStatusOf(readback) !== PAYMENT_STATUS.PAID ||
        orderIdOf(readback) !== orderId) {
        fail("TPV_BOOKING_BALANCE_CITA_PAYMENT_READBACK_FAILED");
    }
    return readback;
}

async function finalizeOfflineBookingBalanceIntent(cita, orderId, options = {}) {
    const bookingId = bookingIdOf(cita);
    const meta = readObject(cita?.meta);
    const paymentIntentId = safeText(meta.tpvBookingBalancePaymentIntentId, 80);
    const intentKey = safeText(meta.tpvBookingBalanceIntentKey, 180);
    const sessionId = safeText(meta.tpvBookingBalanceSessionId, 100);
    const orderTotalMinor = Number(options.orderTotalMinor);
    if (!UUID.test(bookingId) || !UUID.test(orderId) ||
        !UUID_V4.test(paymentIntentId) || !intentKey || !isValidTpvSessionId(sessionId) ||
        !Number.isSafeInteger(orderTotalMinor) || orderTotalMinor <= 0) {
        fail("TPV_BOOKING_BALANCE_INTENT_METADATA_MISSING");
    }

    const pendingIntents = await getPendingTpvBookingBalanceIntents(sessionId);
    const pending = pendingIntents.find((item) =>
        safeText(item.bookingId, 80) === bookingId &&
        safeText(item.paymentIntentId, 80) === paymentIntentId
    ) || null;
    if (!pending) return null;

    const paymentCreatedDate = dateValue(pending.createdAt);
    if (!paymentCreatedDate) fail("TPV_BOOKING_BALANCE_INTENT_TIMESTAMP_INVALID");
    let payment = options.payment || null;
    let summary = options.summary || null;
    if (!payment) {
        const payments = Array.isArray(options.payments) ? options.payments : [];
        summary = summary || summarizeTpvNativeOrderPayments(payments);
        const matching = findExistingIntentPayment(
            payments,
            summary,
            Number(pending.amountMinor),
            safeText(pending.method, 40),
            paymentCreatedDate
        );
        if (matching.length !== 1) fail("TPV_BOOKING_BALANCE_PAYMENT_READBACK_MISMATCH");
        payment = matching[0];
    }
    const amountPaidMinor = Number(summary?.totalMinor ?? payment?.amountPaidMinor);
    const paymentState = safeText(
        payment?.paymentStatus || payment?.status || payment?.regularPaymentDetails?.status,
        40
    ).toUpperCase();
    const paymentId = safeText(payment?.paymentId || payment?.id || payment?._id, 120);
    if (!paymentId || !["PAID", "APPROVED"].includes(paymentState) ||
        amountPaidMinor !== orderTotalMinor) {
        fail("TPV_BOOKING_BALANCE_PAYMENT_READBACK_MISMATCH");
    }

    let ledgerMovementId = safeText(options.ledgerMovementId, 120);
    if (!/^TPV_[a-f0-9]{64}$/i.test(ledgerMovementId)) {
        const existingLedger = await queryFirstItem(
            TPV_COLLECTIONS.PAGOS,
            {
                filter: wql.and(
                    wql.eq("paymentIntentId", paymentIntentId),
                    wql.eq("orderId", orderId)
                ),
            },
            CONSISTENCY.STRONG
        );
        if (existingLedger) {
            if (safeText(existingLedger.paymentId, 120) !== paymentId ||
                Number(existingLedger.amountMinor) !== Number(pending.amountMinor)) {
                fail("TPV_BOOKING_BALANCE_LEDGER_READBACK_MISMATCH");
            }
            ledgerMovementId = safeText(existingLedger._id || existingLedger.transactionId, 120);
        } else {
            const method = safeText(pending.method, 40).toUpperCase();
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
                    externalReference: method === TPV_PAYMENT_METHOD.EFECTIVO ? null : safeText(pending.externalReference, 100),
                    externalPaymentConfirmed: method === TPV_PAYMENT_METHOD.EFECTIVO ? null : true,
                    amountMinor: Number(pending.amountMinor),
                    saleCompleted: true,
                    orderPaymentStatus: PAYMENT_STATUS.PAID,
                    concept: "Cobro saldo reserva " + bookingId,
                    operatorId: safeText(pending.actorId, 180),
                    operatorResourceId: null,
                    traceId: safeText(options.traceId, 100) || makeTraceId("TPV_BOOKING_BALANCE_AUTO_SYNC"),
                }
            );
            ledgerMovementId = safeText(ledger?.item?._id || ledger?.transactionId, 120);
        }
    }
    if (!/^TPV_[a-f0-9]{64}$/i.test(ledgerMovementId)) {
        fail("TPV_BOOKING_BALANCE_LEDGER_READBACK_INVALID");
    }

    const traceId = safeText(options.traceId, 100) || makeTraceId("TPV_BOOKING_BALANCE_AUTO_SYNC");
    await appendTpvAudit({
        idempotencyKey: intentKey + "_RESULT",
        action: "BOOKING_BALANCE_PAYMENT_RECORDED",
        actorId: safeText(pending.actorId, 180),
        entityType: "BOOKING_ORDER",
        entityId: orderId,
        traceId,
        eventType: "TPV_BOOKING_BALANCE_RESULT",
        payload: {
            bookingId,
            sessionId,
            orderId,
            paymentIntentId,
            paymentId,
            ledgerMovementId,
            amountMinor: Number(pending.amountMinor),
            amountPaidMinor,
            pendingBalanceMinor: 0,
            paymentStatus: PAYMENT_STATUS.PAID,
        },
    });
    return { payment, ledgerMovementId };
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
            const pendingByBooking = new Map();
            for (const pendingIntent of pendingIntents) {
                const bookingKey = safeText(pendingIntent.bookingId, 80);
                if (!bookingKey) continue;
                const current = pendingByBooking.get(bookingKey) || [];
                current.push(pendingIntent);
                pendingByBooking.set(bookingKey, current);
            }
            const seenBookings = new Set();
            const seenOrders = new Set();
            const items = [];
            for (const cita of rows) {
                if (isF2(cita)) continue;
                const bookingId = bookingIdOf(cita);
                const orderId = orderIdOf(cita);
                if ((bookingId && seenBookings.has(bookingId)) || (orderId && seenOrders.has(orderId))) continue;
                if (bookingId) seenBookings.add(bookingId);
                if (orderId) seenOrders.add(orderId);
                try {
                    const balance = await loadVerifiedBalance(cita);
                    if (balance.status === "READY" && balance.pendingBalanceMinor > 0) {
                        const unresolvedIntents = pendingByBooking.get(bookingId) || [];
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
                            reasonCode: safeText(balance.reconciliationError, 100) || "TPV_BOOKING_BALANCE_SYNC_PENDING",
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
                let cita = await getCitaByBookingId(bookingId);
                if (!cita) fail("TPV_BOOKING_BALANCE_BOOKING_NOT_FOUND");
                if (isF2(cita)) fail("TPV_BOOKING_BALANCE_F2_NOT_PAYABLE");
                const citaPaymentStatus = paymentStatusOf(cita);
                if (![PAYMENT_STATUS.NOT_PAID, PAYMENT_STATUS.PARTIALLY_PAID, PAYMENT_STATUS.PAID].includes(citaPaymentStatus)) {
                    fail("TPV_BOOKING_BALANCE_NOT_READY");
                }

                let balance = await loadVerifiedBalance(cita);
                const initialMeta = readObject(cita.meta);
                const pendingIntents = await getPendingTpvBookingBalanceIntents(sessionId);
                const unresolvedBookingIntents = pendingIntents.filter((item) =>
                    safeText(item.bookingId, 80) === bookingId
                );
                if (unresolvedBookingIntents.length > 1) {
                    fail("TPV_BOOKING_BALANCE_MULTIPLE_PENDING_INTENTS");
                }
                const pendingIntent = unresolvedBookingIntents[0] || null;
                if (pendingIntent && safeText(pendingIntent.paymentIntentId, 80) !== paymentIntentId) {
                    fail("TPV_BOOKING_BALANCE_PENDING_INTENT_MISMATCH");
                }
                if (pendingIntent && safeText(pendingIntent.actorId, 180) !== operatorId) {
                    fail("TPV_BOOKING_BALANCE_PENDING_INTENT_OTHER_OPERATOR");
                }

                const storedPaymentIntentId = safeText(initialMeta.tpvBookingBalancePaymentIntentId, 80);
                if (storedPaymentIntentId && storedPaymentIntentId !== paymentIntentId) {
                    fail("TPV_BOOKING_BALANCE_PENDING_INTENT_MISMATCH");
                }
                const storedIntentKey = safeText(initialMeta.tpvBookingBalanceIntentKey, 180);
                const intentOrderId = pendingIntent
                    ? safeText(pendingIntent.orderId, 80)
                    : (storedIntentKey ? "" : (balance.offlineBooking ? "" : orderIdOf(cita)));
                const orderIdAtIntent = intentOrderId || null;
                const intentKey = safeText(pendingIntent?.dedupeKey, 180) ||
                    storedIntentKey ||
                    ("TPV_BOOKING_BALANCE_INTENT_" + (intentOrderId || bookingId) + "_" + paymentIntentId);
                const intentEntityId = intentOrderId || bookingId;
                const intentEntityType = intentOrderId ? "BOOKING_ORDER" : "BOOKING";
                const intent = await appendTpvAudit({
                    idempotencyKey: intentKey,
                    action: "BOOKING_BALANCE_PAYMENT_INTENT",
                    actorId: operatorId,
                    entityType: intentEntityType,
                    entityId: intentEntityId,
                    traceId,
                    eventType: "TPV_BOOKING_BALANCE_INTENT",
                    payload: paymentIntentPayload(
                        paymentIntentId,
                        bookingId,
                        orderIdAtIntent,
                        sessionId,
                        amountMinor,
                        method,
                        externalReference
                    ),
                });
                const intentCreatedAt = intent?.item?._createdDate || intent?.item?.createdAt;
                const paymentCreatedDate = dateValue(intentCreatedAt);
                if (!paymentCreatedDate) fail("TPV_BOOKING_BALANCE_INTENT_TIMESTAMP_INVALID");

                if (balance.offlineBooking) {
                    if (citaPaymentStatus !== PAYMENT_STATUS.NOT_PAID ||
                        amountMinor !== balance.pendingBalanceMinor ||
                        balance.order.totalMinor > MAX_OFFLINE_BOOKING_TOTAL_MINOR) {
                        fail("TPV_BOOKING_BALANCE_OFFLINE_FULL_PAYMENT_ONLY");
                    }
                    const orderResult = await ensureOfflineBookingOrder(
                        cita,
                        paymentIntentId,
                        intentCreatedAt,
                        intentKey,
                        sessionId
                    );
                    cita = orderResult.cita;
                    balance = await loadVerifiedBalance(cita);
                }

                const orderId = orderIdOf(cita);
                if (!UUID.test(orderId)) fail("TPV_BOOKING_BALANCE_ORDER_ID_MISSING");
                const currentMeta = readObject(cita.meta);
                const isTpvOfflineBookingOrder =
                    safeText(currentMeta.tpvOrderExternalId, 80) === paymentIntentId;
                if (isTpvOfflineBookingOrder &&
                    (amountMinor !== balance.pendingBalanceMinor ||
                        balance.order.totalMinor > MAX_OFFLINE_BOOKING_TOTAL_MINOR)) {
                    fail("TPV_BOOKING_BALANCE_OFFLINE_FULL_PAYMENT_ONLY");
                }

                if (citaPaymentStatus === PAYMENT_STATUS.PARTIALLY_PAID && balance.status !== "READY" &&
                    balance.status !== "PAID_AWAITING_SYNC") {
                    fail("TPV_BOOKING_BALANCE_PROJECTION_MISMATCH");
                }
                if (citaPaymentStatus === PAYMENT_STATUS.PAID &&
                    balance.status !== "PAID_AWAITING_SYNC" && balance.status !== "PAID") {
                    fail("TPV_BOOKING_BALANCE_PROJECTION_MISMATCH");
                }

                const matching = findExistingIntentPayment(
                    balance.payments,
                    balance.summary,
                    amountMinor,
                    method,
                    paymentCreatedDate
                );
                if (matching.length > 1) fail("TPV_BOOKING_BALANCE_DUPLICATE_INTENT_PAYMENT");
                const currentPayment = matching[0] || null;
                if ((balance.status === "PAID_AWAITING_SYNC" || balance.status === "PAID") && !currentPayment) {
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

                if (isTpvOfflineBookingOrder) {
                    if (payment.paymentStatus !== PAYMENT_STATUS.PAID || payment.pendingBalanceMinor !== 0) {
                        fail("TPV_BOOKING_BALANCE_OFFLINE_PAYMENT_NOT_FULLY_PAID");
                    }
                    await confirmNativeBookingPaid(bookingId);
                    await finalizeOfflineBookingBalanceIntent(cita, orderId, {
                        payment,
                        summary: { totalMinor: payment.amountPaidMinor },
                        orderTotalMinor: balance.order.totalMinor,
                        ledgerMovementId,
                        traceId,
                    });
                    cita = await updateCitaPaidProjection(cita, orderId);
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
            const retryable = /WRITE_UNKNOWN|READBACK_PENDING|READBACK_MISMATCH|STATUS_PENDING|LEDGER_READBACK_INVALID|ORDER_CREATE_UNKNOWN|BOOKING_PAYMENT_SYNC_PENDING|BOOKING_PAYMENT_READBACK_MISMATCH|CITA_PAYMENT_READBACK_FAILED|ORDER_REFERENCE_READBACK_FAILED/.test(code);
            return tpvError(
                "TPV_BOOKING_BALANCE_PAYMENT_FAILED",
                retryable
                    ? "El resultado del cobro requiere conciliación. No repitas el cobro con otro importe o medio; reintenta la misma operación."
                    : "No se ha podido registrar el cobro del saldo de la reserva.",
                retryable
                    ? "Reintenta con la misma referencia e importe para recuperar el resultado del pedido Wix y la reserva."
                    : "Actualiza las reservas y verifica el pedido original en Wix antes de volver a intentarlo.",
                { traceId, retryable, technicalCode: code }
            );
        }
    }
);
