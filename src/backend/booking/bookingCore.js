/*
MODULE: backend/booking/bookingCore.js
VERSION: v5023-CITAS-DATETIME-SLOT-QUERY
BASE: v5020-CART-V2-ITEM-VALIDATION
RESPONSIBILITY: Primitivas atomicas de reserva (simple y dual con gap),
Bookings Writer V2, checkout Cart V2 de F1, locks, idempotencia,
persistencia CitasF2, proyeccion de slots y traduccion de enums en frontera.

CORRECCIONES V5022 — SDK Bookings V2:
  BOOKINGS-SDK-ID-01 (P0): BookedSlot del SDK usa resource._id y
    location._id. _resolveWriteLocation y _forceStaffInPristineSlot
    construyen ese shape; la forma REST id no se acepta en writers SDK.
  LOG-NOISE-01 (P2): eliminado el log.warn de thirdPartyId en
    _persistBooking. El campo es OPCIONAL en Bookings Writer V2.

CORRECCIONES v5017-STRONG-QUERY:
  CORE-52 (P0): elevatedQueryFind llamaba q.find() sin consistencyMode,
    degradando TODAS las queries a eventual. Ahora find({consistencyMode:"strong"}).

CART-01: Cart V2 solo entrega checkout si el carrito calculado contiene
    exactamente la reserva F1 esperada y no declara el item como no disponible.
FIXES HEREDADOS v5016: CORE-50/51 (CANCELED canonical).
FIXES HEREDADOS v5015: CORE-46..CORE-49.
FIXES HEREDADOS v5014: CORE-39..CORE-45.
FIXES HEREDADOS v5013: CORE-30..CORE-38.
=============================================================================
*/

import { bookings, extendedBookings } from "@wix/bookings";
import { cartV2 } from "@wix/ecom";
import { auth } from "@wix/essentials";
import {
    query as dalQuery,
    getItem as dalGet,
    insertItem as dalInsert,
    updateItem as dalUpdate,
    bulkPatchItems,
    removeById as dalRemove
} from "backend/dataAccess";
import { getStaffEventsScheduleId } from "backend/staff";
// MATRIZ v15: helper de lectura dual del payload canonico de ControlOperativo.
import { readControlPayload } from "backend/data";
import { logger } from "backend/logger";
import { _toPublicError } from "backend/responseUtils";
import { assertValidEnum } from "backend/validation";
import {
    BUSINESS_COLLECTIONS,
    OPERATIONAL_COLLECTIONS,
    CONTROL_TYPE,
    CONCURRENCY,
    normalizeBookingType,
    isDualBookingType,
    SDK_CONFIG,
    API,
    PAYMENT_STATUS,
    BOOKING_FIELDS,
    CITAS_BOOKING_STATUS,
    CITAS_PAYMENT_STATUS,
    WIX_CATALOG_APP_IDS,
} from "backend/internalConfig";
import {
    _safeTrim,
    _looksLikeGuid,
    _roundMoney,
    parseFiniteNumber,
    getUtcDateFromMadridLocal,
    getMadridLocalStringNoZ,
    makeTraceId,
    _toDateSafe,
    _hashKey,
    _normalizeLocalIsoStr,
    _generateUUID,
    _executeWithRetry,
    withTimeout,
} from "public/mmUtils";
import {
    getResourceIdsFromSlot,
    normalizeAvailabilitySlot,
    _normalizeGuidForComparison,
    _buildPairFingerprint,
    _buildPairTokenDeterministic,
} from "backend/booking/bookingUtils";

const log = logger;
const STAFF_RESOURCE_TYPE_ID = API.STAFF_RESOURCE_TYPE_ID;

const queryExtendedBookingsElevated = auth.elevate(extendedBookings.queryExtendedBookings);

const elevatedInsert = dalInsert;
const elevatedUpdate = dalUpdate;
const elevatedGet = function (collection, id) {
    return dalGet(collection, id, "strong");
};

/**
 * CORE-52: lectura fuerte obligatoria.
 */
function elevatedQueryFind(collection, queryFn) {
    return Promise.resolve(queryFn(dalQuery(collection))).then(function (q) {
        return q.find({ consistencyMode: "strong" });
    });
}

function _toCitasF2ApiItem(item) {
    if (!item || typeof item !== "object") return item;
    const output = { ...item };
    const value = output[BOOKING_FIELDS.DATE_YMD];
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        const localDate = getMadridLocalStringNoZ(value);
        if (localDate) output[BOOKING_FIELDS.DATE_YMD] = localDate.slice(0, 10);
    } else if (typeof value === "string") {
        output[BOOKING_FIELDS.DATE_YMD] = value.trim().slice(0, 10);
    }
    return output;
}

/**
 * Read the native Bookings V2 record through the documented Reader V2 API.
 * The legacy bookings.getBooking path can fail before returning a revision
 * in compensation flows; never attempt cancellation without this fresh read.
 */
export async function _getNativeBookingById(bookingId, traceId, timeoutLabel = "queryNativeBookingById") {
    const id = _safeTrim(bookingId);
    if (!_looksLikeGuid(id)) {
        const error = new TypeError("NATIVE_BOOKING_ID_INVALID");
        error.code = "NATIVE_BOOKING_ID_INVALID";
        throw error;
    }
    const response = await withTimeout(
        () => queryExtendedBookingsElevated({
            filter: { "booking.id": id },
            cursorPaging: { limit: 2 },
        }),
        SDK_CONFIG.TIMEOUTS.API_MS,
        _safeTrim(timeoutLabel) || "queryNativeBookingById"
    );
    const rows = Array.isArray(response?.extendedBookings) ? response.extendedBookings : [];
    if (rows.length !== 1) {
        const error = new Error(rows.length > 1 ? "NATIVE_BOOKING_AMBIGUOUS" : "NATIVE_BOOKING_NOT_FOUND");
        error.code = rows.length > 1 ? "NATIVE_BOOKING_AMBIGUOUS" : "NATIVE_BOOKING_NOT_FOUND";
        error.traceId = _safeTrim(traceId);
        throw error;
    }
    const booking = rows[0]?.booking;
    const returnedId = _safeTrim(booking?.id || booking?._id);
    if (!booking || returnedId !== id) {
        const error = new Error("NATIVE_BOOKING_IDENTITY_MISMATCH");
        error.code = "NATIVE_BOOKING_IDENTITY_MISMATCH";
        error.traceId = _safeTrim(traceId);
        throw error;
    }
    return booking;
}

function _buildCheckoutBookingSnapshot(booking, bookingId, expectedContactId, traceId) {
    const returnedId = _safeTrim(booking?.id || booking?._id);
    const status = _safeTrim(booking?.status).toUpperCase();
    const paymentStatus = _safeTrim(booking?.paymentStatus).toUpperCase();
    const selectedPaymentOption = _safeTrim(booking?.selectedPaymentOption).toUpperCase();
    const revision = Number(booking?.revision);
    const serviceId = _safeTrim(
        booking?.bookedEntity?.slot?.serviceId ||
        booking?.bookedEntity?.schedule?.serviceId
    );
    const contactId = _safeTrim(booking?.contactDetails?.contactId);
    const startMs = new Date(booking?.startDate).getTime();
    const endMs = new Date(booking?.endDate).getTime();

    // Wix Bookings Reader V2: before eCommerce checkout the booking is CREATED;
    // after checkout it may transition to PENDING/CONFIRMED. All native payment
    // statuses are valid for every booking status, so this checkout-specific
    // gate only accepts an unpaid, not-yet-checked-out booking.
    if (
        returnedId !== bookingId ||
        status !== "CREATED" ||
        !["NOT_PAID", "UNDEFINED"].includes(paymentStatus) ||
        selectedPaymentOption !== "ONLINE" ||
        booking?.bookedForSomeoneElse === true ||
        contactId !== expectedContactId ||
        !_looksLikeGuid(serviceId) ||
        !Number.isSafeInteger(revision) ||
        revision < 1 ||
        !Number.isFinite(startMs) ||
        !Number.isFinite(endMs) ||
        startMs <= Date.now() ||
        endMs <= startMs
    ) {
        throw createBookingError(
            ERROR_CODES.CHECKOUT_FAILED,
            "Native booking is not eligible for online checkout.",
            {
                traceId: _safeTrim(traceId),
                bookingId,
                bookingStatus: status || "UNKNOWN",
                paymentStatus: paymentStatus || "UNKNOWN",
                selectedPaymentOption: selectedPaymentOption || "UNKNOWN",
            }
        );
    }

    return {
        bookingId: returnedId,
        status,
        paymentStatus,
        selectedPaymentOption,
        revision,
        serviceId,
        contactId,
        startMs,
        endMs,
    };
}

function _assertCheckoutBookingUnchanged(initial, latest, traceId) {
    const fields = [
        "bookingId",
        "status",
        "paymentStatus",
        "selectedPaymentOption",
        "revision",
        "serviceId",
        "contactId",
        "startMs",
        "endMs",
    ];
    const changed = fields.filter((field) => initial[field] !== latest[field]);
    if (changed.length > 0) {
        throw createBookingError(
            ERROR_CODES.CHECKOUT_FAILED,
            "Native booking changed while checkout was being prepared.",
            {
                traceId: _safeTrim(traceId),
                bookingId: initial.bookingId,
                changedFields: changed,
            }
        );
    }
}

// =============================================================================
// BLOQUE 1 - CODIGOS DE ERROR
// =============================================================================
export const ERROR_CODES = Object.freeze({
    INVALID_PAYLOAD: "INVALID_PAYLOAD",
    TOKEN_BUSY: "TOKEN_BUSY",
    FISCAL_SIGN_FAIL: "FISCAL_SIGN_FAIL",
    FISCAL_VIOLATION: "FISCAL_VIOLATION",
    BOOKING_CREATION_FAILED: "BOOKING_CREATION_FAILED",
    CHECKOUT_FAILED: "CHECKOUT_FAILED",
    CHECKOUT_AMOUNT_MISMATCH: "CHECKOUT_AMOUNT_MISMATCH",
    INVALID_EMPLOYEE: "INVALID_EMPLOYEE",
    AUTH_REQUIRED: "AUTH_REQUIRED",
    ACCESS_DENIED: "ACCESS_DENIED",
    INVALID_CLOCK_TYPE: "INVALID_CLOCK_TYPE",
    RATE_LIMITED: "RATE_LIMITED",
    SLOT_UNAVAILABLE: "SLOT_UNAVAILABLE",
    STAFF_UNAVAILABLE: "STAFF_UNAVAILABLE",
    SERVICE_NOT_FOUND: "SERVICE_NOT_FOUND",
    LOCATION_MISMATCH: "LOCATION_MISMATCH",
    LOCK_KEY_OR_OWNER_INVALID: "LOCK_KEY_OR_OWNER_INVALID",
    LOCK_HELD_BY_ANOTHER_OWNER: "LOCK_HELD_BY_ANOTHER_OWNER",
    LOCK_EXPIRED_PENDING_CLEANUP: "LOCK_EXPIRED_PENDING_CLEANUP",
    LOCK_RENEWAL_FAILED: "LOCK_RENEWAL_FAILED",
    LOCK_RACE: "LOCK_RACE",
    LOCK_OWNERSHIP_CHANGED: "LOCK_OWNERSHIP_CHANGED",
    LOCK_RELEASE_FAILED: "LOCK_RELEASE_FAILED",
    LOCK_CONFLICT: "LOCK_CONFLICT",
    TRANSACTION_TIMEOUT: "TRANSACTION_TIMEOUT",
    TRANSACTION_NOT_INITIALIZED: "TRANSACTION_NOT_INITIALIZED",
    TRANSACTION_WRITE_CONFLICT: "TRANSACTION_WRITE_CONFLICT",
    STALE_WORKER: "STALE_WORKER",
    PAIR_TOKEN_PAYLOAD_MISMATCH: "PAIR_TOKEN_PAYLOAD_MISMATCH",
    TRANSACTION_PREVIOUSLY_FAILED: "TRANSACTION_PREVIOUSLY_FAILED",
    TRANSACTION_REPAIR_REQUIRED: "TRANSACTION_REPAIR_REQUIRED",
    INVALID_SLOT_RECHECK: "INVALID_SLOT_RECHECK",
    DATABASE_ERROR: "DATABASE_ERROR",
    INVALID_DATES: "INVALID_DATES",
    UNKNOWN_ERROR: "UNKNOWN_ERROR",
});

// =============================================================================
// BLOQUE 2 - ENUMS EN FRONTERA
// =============================================================================
const CMS_BOOKING_REFUNDED =
    (CITAS_BOOKING_STATUS && CITAS_BOOKING_STATUS.REFUNDED) || "REFUNDED";

const WIX_TO_CMS_BOOKING_STATUS = Object.freeze({
    CREATED: CITAS_BOOKING_STATUS.PENDING,
    PENDING: CITAS_BOOKING_STATUS.PENDING,
    WAITING_LIST: CITAS_BOOKING_STATUS.PENDING,
    CONFIRMED: CITAS_BOOKING_STATUS.CONFIRMED,
    UPDATED: CITAS_BOOKING_STATUS.CONFIRMED,
    COMPLETED: CITAS_BOOKING_STATUS.COMPLETED,
    CANCELED: CITAS_BOOKING_STATUS.CANCELED,
    DECLINED: CITAS_BOOKING_STATUS.CANCELED,
    REFUNDED: CMS_BOOKING_REFUNDED,
    NO_SHOW: CITAS_BOOKING_STATUS.NO_SHOW,
    NOSHOW: CITAS_BOOKING_STATUS.NO_SHOW,
    PENDIENTE: CITAS_BOOKING_STATUS.PENDING,
    CONFIRMADO: CITAS_BOOKING_STATUS.CONFIRMED,
    COMPLETADO: CITAS_BOOKING_STATUS.COMPLETED,
    CANCELADO: CITAS_BOOKING_STATUS.CANCELED,
    REEMBOLSADO: CMS_BOOKING_REFUNDED,
    NO_PRESENTADO: CITAS_BOOKING_STATUS.NO_SHOW,
});

const WIX_TO_CMS_PAYMENT_STATUS = Object.freeze({
    UNDEFINED: CITAS_PAYMENT_STATUS.UNDEFINED,
    NOT_PAID: CITAS_PAYMENT_STATUS.NOT_PAID,
    PENDING_PAYMENT: CITAS_PAYMENT_STATUS.PENDING_PAYMENT,
    PENDING_LEDGER: CITAS_PAYMENT_STATUS.PENDING_LEDGER,
    UNPAID: CITAS_PAYMENT_STATUS.NOT_PAID,
    PAID: CITAS_PAYMENT_STATUS.PAID,
    EXEMPT: CITAS_PAYMENT_STATUS.EXEMPT,
    PARTIALLY_PAID: CITAS_PAYMENT_STATUS.PARTIALLY_PAID,
    PARTIALLY_REFUNDED: CITAS_PAYMENT_STATUS.PARTIALLY_REFUNDED,
    PARTIAL: CITAS_PAYMENT_STATUS.PARTIALLY_PAID,
    REFUNDED: CITAS_PAYMENT_STATUS.REFUNDED,
    IMPAGADO: CITAS_PAYMENT_STATUS.NOT_PAID,
    NO_PAGADO: CITAS_PAYMENT_STATUS.NOT_PAID,
    PENDIENTE_PAGO: CITAS_PAYMENT_STATUS.PENDING_PAYMENT,
    PAGADO: CITAS_PAYMENT_STATUS.PAID,
    PARCIALMENTE_PAGADO: CITAS_PAYMENT_STATUS.PARTIALLY_PAID,
    REEMBOLSADO_PARCIAL: CITAS_PAYMENT_STATUS.PARTIALLY_REFUNDED,
    REEMBOLSADO: CITAS_PAYMENT_STATUS.REFUNDED,
    EXENTO: CITAS_PAYMENT_STATUS.EXEMPT,
});

export function _toCmsBookingStatus(value) {
    const v = _safeTrim(value).toUpperCase();
    if (!v) return "";
    return WIX_TO_CMS_BOOKING_STATUS[v] || "";
}

export function _toCmsPaymentStatus(value) {
    const v = _safeTrim(value).toUpperCase();
    if (!v) return "";
    return WIX_TO_CMS_PAYMENT_STATUS[v] || "";
}

const WIX_NATIVE_PAYMENT_STATUS = Object.freeze({
    UNDEFINED: PAYMENT_STATUS.UNDEFINED,
    NOT_PAID: PAYMENT_STATUS.NOT_PAID,
    PENDING_PAYMENT: PAYMENT_STATUS.PENDING_PAYMENT,
    PENDING_LEDGER: PAYMENT_STATUS.PENDING_LEDGER,
    PAID: PAYMENT_STATUS.PAID,
    PARTIALLY_PAID: PAYMENT_STATUS.PARTIALLY_PAID,
    REFUNDED: PAYMENT_STATUS.REFUNDED,
    PARTIALLY_REFUNDED: PAYMENT_STATUS.PARTIALLY_REFUNDED,
    EXEMPT: PAYMENT_STATUS.EXEMPT,
    IMPAGADO: PAYMENT_STATUS.NOT_PAID,
    NO_PAGADO: PAYMENT_STATUS.NOT_PAID,
    UNPAID: PAYMENT_STATUS.NOT_PAID,
    PAGADO: PAYMENT_STATUS.PAID,
    PARCIALMENTE_PAGADO: PAYMENT_STATUS.PARTIALLY_PAID,
    PARTIAL: PAYMENT_STATUS.PARTIALLY_PAID,
    REEMBOLSADO: PAYMENT_STATUS.REFUNDED,
    REEMBOLSADO_PARCIAL: PAYMENT_STATUS.PARTIALLY_REFUNDED,
    EXENTO: PAYMENT_STATUS.EXEMPT,
});

function _toWixNativePaymentStatus(value) {
    const v = _safeTrim(value).toUpperCase();
    if (!v) return value;
    return WIX_NATIVE_PAYMENT_STATUS[v] || value;
}

function _deriveCmsBookingStatus(cmsPaymentStatus) {
    if (
        cmsPaymentStatus === CITAS_PAYMENT_STATUS.NOT_PAID ||
        cmsPaymentStatus === CITAS_PAYMENT_STATUS.PENDING_PAYMENT ||
        cmsPaymentStatus === CITAS_PAYMENT_STATUS.PENDING_LEDGER
    ) {
        return CITAS_BOOKING_STATUS.PENDING;
    }
    return CITAS_BOOKING_STATUS.CONFIRMED;
}

// =============================================================================
// BLOQUE 3 - ELEVATED PROXIES
// =============================================================================
export const cancelBookingElevated = auth.elevate(bookings.cancelBooking);

export const createCartV2 = cartV2.createCart;
export const calculateCartV2 = cartV2.calculateCart;
export const getCartV2CheckoutUrl = cartV2.getCheckoutUrl;
export const deleteCartV2 = cartV2.deleteCart;

const _confirmOrDeclineElevatedRaw = auth.elevate(
    bookings.confirmOrDeclineBooking
);

export async function createBookingCartCheckout(
    bookingId,
    traceId,
    memberIdentity,
    expectedBookingAmountMinor,
    expectedOnlinePayNowAmountMinor = null,
    lifecycleCallbacks = {}
) {
    const lifecycle = lifecycleCallbacks && typeof lifecycleCallbacks === "object"
        ? lifecycleCallbacks
        : {};
    const notifyLifecycle = async (handlerName, payload) => {
        if (typeof lifecycle[handlerName] === "function") {
            await lifecycle[handlerName](payload);
        }
    };
    const normalizedBookingId = _safeTrim(bookingId);
    if (!_looksLikeGuid(normalizedBookingId)) {
        throw createBookingError(
            ERROR_CODES.CHECKOUT_FAILED,
            "A valid Wix Bookings booking ID is required for Cart V2 checkout.",
            { traceId: _safeTrim(traceId) }
        );
    }

    const expectedMemberId = _safeTrim(memberIdentity?.memberId);
    const expectedContactId = _safeTrim(memberIdentity?.contactId);
    if (!_looksLikeGuid(expectedMemberId) || !_looksLikeGuid(expectedContactId)) {
        throw createBookingError(
            ERROR_CODES.AUTH_REQUIRED,
            "Authenticated Wix member and contact IDs are required for booking checkout.",
            { traceId: _safeTrim(traceId) }
        );
    }

    if (!Number.isSafeInteger(expectedBookingAmountMinor) || expectedBookingAmountMinor <= 0 ||
        (expectedOnlinePayNowAmountMinor !== null &&
            (!Number.isSafeInteger(expectedOnlinePayNowAmountMinor) ||
                expectedOnlinePayNowAmountMinor <= 0 ||
                expectedOnlinePayNowAmountMinor > expectedBookingAmountMinor))) {
        throw createBookingError(
            ERROR_CODES.CHECKOUT_FAILED,
            "Validated full booking and online pay-now amounts in EUR minor units are required for Cart V2 checkout.",
            { traceId: _safeTrim(traceId) }
        );
    }

    const nativeBookingBeforeCheckout = await _getNativeBookingById(
        normalizedBookingId,
        traceId,
        "checkoutBookingPreflight"
    );
    const initialBookingSnapshot = _buildCheckoutBookingSnapshot(
        nativeBookingBeforeCheckout,
        normalizedBookingId,
        expectedContactId,
        traceId
    );

    const checkoutTimeoutMs = SDK_CONFIG.TIMEOUTS.CHECKOUT_MS;
    const apiTimeoutMs = SDK_CONFIG.TIMEOUTS.API_MS;

    const createdCart = await withTimeout(
        function () {
            return createCartV2({
                cart: { source: { channelType: "WEB" } },
                catalogItems: [
                    {
                        catalogReference: {
                            appId: WIX_CATALOG_APP_IDS.BOOKINGS,
                            catalogItemId: normalizedBookingId,
                        },
                        quantity: 1,
                    },
                ],
            });
        },
        checkoutTimeoutMs,
        "createCartV2"
    );

    const cartId = _safeTrim(createdCart && createdCart._id);
    if (!_looksLikeGuid(cartId)) {
        throw createBookingError(
            ERROR_CODES.CHECKOUT_FAILED,
            "Cart V2 did not return a valid cart ID.",
            { traceId: _safeTrim(traceId) }
        );
    }

    try {
        // Persist the cart identity before any validation/calculation can fail.
        // This leaves a durable recovery pointer if the remote delete also fails.
        const cartCreatedAt = new Date().toISOString();
        await notifyLifecycle("onCartCreated", { cartId, createdAt: cartCreatedAt });

        // Create Cart may return an open-access cart when the caller identity
        // is not propagated. Never expose a checkout URL unless Wix confirms
        // that this isolated booking cart belongs to the authenticated member.
        const customerInfo = createdCart?.customerInfo || {};
        if (
            _safeTrim(customerInfo.memberId) !== expectedMemberId ||
            _safeTrim(customerInfo.contactId) !== expectedContactId ||
            customerInfo.openAccess === true
        ) {
            throw createBookingError(
                ERROR_CODES.CHECKOUT_FAILED,
                "Cart V2 is not bound to the authenticated Wix member.",
                {
                    traceId: _safeTrim(traceId),
                    cartId,
                    memberBound: _safeTrim(customerInfo.memberId) === expectedMemberId,
                    contactBound: _safeTrim(customerInfo.contactId) === expectedContactId,
                    openAccess: customerInfo.openAccess === true,
                }
            );
        }

        const calculation = await withTimeout(
            function () {
                return calculateCartV2(cartId, { refreshCart: true });
            },
            checkoutTimeoutMs,
            "calculateCartV2"
        );

        const summary = calculation && calculation.summary;
        const calculatedCartId = _safeTrim(
            calculation && calculation.cart && calculation.cart._id
        );
        const cartLineItems = Array.isArray(calculation?.cart?.lineItems)
            ? calculation.cart.lineItems
            : null;
        const priceSummary = summary?.priceSummary || {};
        const toMinorUnits = (money) => {
            const raw = _safeTrim(money?.amount);
            if (!raw) return null;
            const value = Number(raw);
            if (!Number.isFinite(value) || value < 0) return null;
            const minor = Math.round(value * 100);
            return Math.abs(value * 100 - minor) < 1e-7 ? minor : null;
        };
        const subtotalMinor = toMinorUnits(priceSummary.subtotal);
        const discountMinor = toMinorUnits(priceSummary.discount);
        const deliveryMinor = toMinorUnits(priceSummary.delivery);
        const additionalFeesMinor = toMinorUnits(priceSummary.additionalFees);
        const rawCoupons = calculation?.cart?.coupons;
        const cartCoupons = rawCoupons == null ? [] : Array.isArray(rawCoupons) ? rawCoupons : null;
        const rawGiftCards = calculation?.cart?.paymentInfo?.giftCards ?? calculation?.cart?.giftCards;
        const cartGiftCards = rawGiftCards == null ? [] : Array.isArray(rawGiftCards) ? rawGiftCards : null;
        const rawDiscounts = summary?.discounts;
        const discounts = rawDiscounts == null ? [] : Array.isArray(rawDiscounts) ? rawDiscounts : null;
        const rawAdditionalFees = summary?.additionalFees;
        const additionalFees = rawAdditionalFees == null ? [] : Array.isArray(rawAdditionalFees) ? rawAdditionalFees : null;
        const hasLineItemDiscounts = Array.isArray(cartLineItems) && cartLineItems.some((item) =>
            item?.discounts != null &&
            (!Array.isArray(item.discounts) || item.discounts.length > 0)
        );
        const priceBreakdownValid = [
            subtotalMinor, discountMinor, deliveryMinor, additionalFeesMinor,
        ].every(Number.isSafeInteger) &&
            cartCoupons !== null &&
            cartGiftCards !== null &&
            discounts !== null &&
            additionalFees !== null;
        const checkoutAmountMismatch = priceBreakdownValid &&
            cartLineItems?.length === 1 && (
            subtotalMinor !== expectedBookingAmountMinor ||
            discountMinor !== 0 ||
            deliveryMinor !== 0 ||
            additionalFeesMinor !== 0 ||
            cartCoupons.length > 0 ||
            cartGiftCards.length > 0 ||
            discounts.length > 0 ||
            additionalFees.length > 0 ||
            hasLineItemDiscounts
        );
        const matchingBookingItems = cartLineItems
            ? cartLineItems.filter((item) => {
                  const reference = item?.source?.catalogReference;
                  return (
                      reference?.appId === WIX_CATALOG_APP_IDS.BOOKINGS &&
                      reference?.catalogItemId === normalizedBookingId
                  );
              })
            : [];
        const bookingItemUnavailable = matchingBookingItems.some(
            (item) => item?.status != null && item.status !== "IN_STOCK"
        );
        const violations = summary && summary.violations;
        const totalAmount = _safeTrim(
            summary &&
                summary.priceSummary &&
                summary.priceSummary.total &&
                summary.priceSummary.total.amount
        );
        if (checkoutAmountMismatch) {
            throw createBookingError(
                ERROR_CODES.CHECKOUT_AMOUNT_MISMATCH,
                "Cart V2 subtotal does not match the validated Wix Bookings service and add-on amount.",
                {
                    traceId: _safeTrim(traceId),
                    cartId,
                    expectedBookingAmountMinor,
                    subtotalMinor,
                    discountMinor,
                    deliveryMinor,
                    additionalFeesMinor,
                }
            );
        }
        const paymentSummary = summary && summary.paymentSummary;
        const payNowAmount = _safeTrim(paymentSummary && paymentSummary.payNow && paymentSummary.payNow.amount);
        const payLaterAmount = _safeTrim(paymentSummary && paymentSummary.payLater && paymentSummary.payLater.amount);
        const currencyCode = _safeTrim(
            calculation &&
                calculation.cart &&
                calculation.cart.businessInfo &&
                calculation.cart.businessInfo.currencyCode
        );
        const calculatedAmountNumber = Number(totalAmount);
        const payNowNumber = Number(payNowAmount);
        const payLaterNumber = Number(payLaterAmount);
        const calculatedAmountMinor = Number.isFinite(calculatedAmountNumber)
            ? Math.round(calculatedAmountNumber * 100)
            : null;
        const payNowMinor = Number.isFinite(payNowNumber)
            ? Math.round(payNowNumber * 100)
            : null;
        const payLaterMinor = Number.isFinite(payLaterNumber)
            ? Math.round(payLaterNumber * 100)
            : null;
        const calculatedAmountHasCentPrecision = calculatedAmountNumber >= 0 &&
            Math.abs(calculatedAmountNumber * 100 - calculatedAmountMinor) < 1e-7;
        const paymentAmountsHaveCentPrecision =
            payNowNumber >= 0 &&
            payLaterNumber >= 0 &&
            Math.abs(payNowNumber * 100 - payNowMinor) < 1e-7 &&
            Math.abs(payLaterNumber * 100 - payLaterMinor) < 1e-7;
        const resolvedExpectedOnlinePayNowAmountMinor =
            Number.isSafeInteger(expectedOnlinePayNowAmountMinor) && expectedOnlinePayNowAmountMinor > 0
                ? expectedOnlinePayNowAmountMinor
                : calculatedAmountMinor;
        const expectedOnlinePayLaterAmountMinor = calculatedAmountMinor === null
            ? null
            : calculatedAmountMinor - resolvedExpectedOnlinePayNowAmountMinor;
        const paymentSummaryMatches = currencyCode === SDK_CONFIG.CURRENCY_CODE &&
            payNowMinor === resolvedExpectedOnlinePayNowAmountMinor &&
            payLaterMinor === expectedOnlinePayLaterAmountMinor &&
            paymentAmountsHaveCentPrecision &&
            calculatedAmountMinor === payNowMinor + payLaterMinor;
        if (
            calculatedCartId !== cartId ||
            !cartLineItems ||
            cartLineItems.length !== 1 ||
            matchingBookingItems.length !== 1 ||
            bookingItemUnavailable ||
            (violations != null &&
                (!Array.isArray(violations) || violations.length > 0)) ||
            !totalAmount ||
            !Number.isFinite(calculatedAmountNumber) ||
            calculatedAmountNumber <= 0 ||
            !calculatedAmountHasCentPrecision ||
            !priceBreakdownValid ||
            !payNowAmount ||
            !payLaterAmount ||
            !Number.isFinite(payNowNumber) ||
            !Number.isFinite(payLaterNumber) ||
            !/^[A-Z]{3}$/.test(currencyCode) ||
            !paymentSummaryMatches
        ) {
            throw createBookingError(
                ERROR_CODES.CHECKOUT_FAILED,
                "Cart V2 calculation is incomplete or contains violations.",
                {
                    traceId: _safeTrim(traceId),
                    cartId: cartId,
                    violationCount: Array.isArray(violations) ? violations.length : null,
                    expectedBookingAmountMinor,
                    calculatedAmountMinor,
                    payNowMinor,
                    payLaterMinor,
                    currencyCode,
                }
            );
        }

        const checkoutResult = await _executeWithRetry(
            function () {
                return withTimeout(
                    function () {
                        return getCartV2CheckoutUrl(cartId);
                    },
                    apiTimeoutMs,
                    "getCartV2CheckoutUrl"
                );
            },
            2,
            300
        );

        const checkoutUrl = _safeTrim(checkoutResult && checkoutResult.checkoutUrl);
        if (!/^https:\/\//i.test(checkoutUrl)) {
            throw createBookingError(
                ERROR_CODES.CHECKOUT_FAILED,
                "Cart V2 did not return a valid HTTPS checkout URL.",
                { traceId: _safeTrim(traceId), cartId: cartId }
            );
        }

        const nativeBookingBeforeReturn = await _getNativeBookingById(
            normalizedBookingId,
            traceId,
            "checkoutBookingFinalRevalidation"
        );
        const latestBookingSnapshot = _buildCheckoutBookingSnapshot(
            nativeBookingBeforeReturn,
            normalizedBookingId,
            expectedContactId,
            traceId
        );
        _assertCheckoutBookingUnchanged(initialBookingSnapshot, latestBookingSnapshot, traceId);

        const checkoutUrlCreatedAt = new Date().toISOString();
        await notifyLifecycle("onCheckoutReady", { cartId, checkoutUrlCreatedAt });

        return {
            cartId: cartId,
            checkoutUrl: checkoutUrl,
            totalAmount: totalAmount,
            currencyCode: currencyCode,
        };
    } catch (error) {
        let cleanupSucceeded = false;
        let cleanupError = null;
        try {
            await withTimeout(
                function () {
                    return deleteCartV2(cartId);
                },
                apiTimeoutMs,
                "deleteCartV2"
            );
            cleanupSucceeded = true;
        } catch (failure) {
            cleanupError = failure;
            log.error("CHECKOUT_CART_CLEANUP_FAILED", {
                traceId: _safeTrim(traceId),
                cartId,
                error: failure?.message || String(failure),
            });
        }

        if (!cleanupSucceeded) {
            try {
                await notifyLifecycle("onCleanupRequired", {
                    cartId,
                    cleanupAttemptedAt: new Date().toISOString(),
                    cleanupErrorCode: _safeTrim(cleanupError?.code) || "CLEANUP_FAILED",
                });
            } catch (intentError) {
                log.error("CHECKOUT_CART_CLEANUP_INTENT_FAILED", {
                    traceId: _safeTrim(traceId),
                    cartId,
                    error: intentError?.message || String(intentError),
                });
            }
        }
        throw error;
    }
}

export async function confirmOrDeclineBookingElevated(bookingId, options) {
    let normalizedOptions = options;
    if (
        options &&
        typeof options === "object" &&
        options.paymentStatus !== undefined
    ) {
        const translated = _toWixNativePaymentStatus(options.paymentStatus);
        if (translated !== options.paymentStatus) {
            log.info("CORE-06: paymentStatus translated SSOT -> Wix native", {
                bookingId: _safeTrim(bookingId),
                from: options.paymentStatus,
                to: translated,
            });
        }
        normalizedOptions = Object.assign({}, options, {
            paymentStatus: translated,
        });
    }
    return _confirmOrDeclineElevatedRaw(bookingId, normalizedOptions);
}

export { logger };

// =============================================================================
// BLOQUE 4 - BOOKINGERROR Y NORMALIZACION
// =============================================================================
export function createBookingError(code, message, details) {
    const error = new Error(String(message || "Unknown error"));
    error.code = String(code || ERROR_CODES.UNKNOWN_ERROR);
    error.details =
        details && typeof details === "object"
            ? details
            : { details };
    return error;
}

export function normalizeError(err) {
    if (err instanceof Error) {
        const legacy = err.code || err.errorCode || null;
        const msgCode =
            !legacy && typeof err.message === "string"
                ? (err.message.match(/^([A-Z][A-Z0-9_]{2,60}):/) || [])[1] || null
                : null;
        return {
            code: String(legacy || msgCode || err.name || ERROR_CODES.UNKNOWN_ERROR),
            message: String(err.message || "Unknown error"),
            stack: err.stack || null,
            details:
                err.details && typeof err.details === "object" ? err.details : {},
        };
    }
    if (typeof err === "string") {
        return {
            code: ERROR_CODES.UNKNOWN_ERROR,
            message: err,
            stack: null,
            details: {},
        };
    }
    if (err && typeof err === "object") {
        return {
            code: String(
                err.code || err.errorCode || err.name || ERROR_CODES.UNKNOWN_ERROR
            ),
            message: String(err.message || err.error || "Unknown error"),
            stack: err.stack || null,
            details: {},
        };
    }
    return {
        code: ERROR_CODES.UNKNOWN_ERROR,
        message: "Unknown error",
        stack: null,
        details: {},
    };
}

export function _handleError(error, context, traceId, logFn) {
    const loggerInstance = logFn || log;
    const norm = normalizeError(error);
    loggerInstance.error("[" + context + "] " + norm.code + ": " + norm.message, {
        traceId: traceId,
        details: norm.details,
    });
    return {
        status: "ERROR",
        data: null,
        error: _toPublicError(error, ERROR_CODES.UNKNOWN_ERROR),
    };
}

// =============================================================================
// BLOQUE 5 - HELPERS BAJO NIVEL
// =============================================================================
function _readControlPayload(doc) {
    return readControlPayload(doc);
}

function _isDuplicateItemError(error) {
    const message = String((error && error.message) || "").toLowerCase();
    return (
        message.indexOf("wde0123") >= 0 ||
        message.indexOf("wd_item_already_exists") >= 0 ||
        message.indexOf("duplicated") >= 0 ||
        message.indexOf("already exists") >= 0
    );
}

function _isRevisionConflictError(error) {
    const message = String((error && error.message) || "").toLowerCase();
    return (
        message.indexOf("revision") >= 0 ||
        message.indexOf("conflict") >= 0 ||
        message.indexOf("wde0124") >= 0
    );
}

// =============================================================================
// BLOQUE 6 - STAFF EVENTS SCHEDULE ID
// =============================================================================
async function _resolveScheduleIdByResourceId(resourceId) {
    const id = _safeTrim(resourceId);
    if (!id || !_looksLikeGuid(id)) return null;
    const scheduleId = await getStaffEventsScheduleId(id);
    return scheduleId && _looksLikeGuid(scheduleId) ? scheduleId : null;
}

export async function _resolveScheduleIdForResource(resourceId, sourceSlot) {
    const resourceIdClean = _safeTrim(resourceId);
    if (!resourceIdClean || !_looksLikeGuid(resourceIdClean)) return null;
    const s = sourceSlot && typeof sourceSlot === "object" ? sourceSlot : {};
    const nestedSlot = s.slot && typeof s.slot === "object" ? s.slot : {};
    const schedule = s.schedule && typeof s.schedule === "object" ? s.schedule : {};
    const resource = s.resource && typeof s.resource === "object" ? s.resource : {};
    let scheduleId = _safeTrim(
        s.scheduleId || nestedSlot.scheduleId || schedule.id || resource.scheduleId
    );
    if (scheduleId && _looksLikeGuid(scheduleId)) return scheduleId;
    scheduleId = await _resolveScheduleIdByResourceId(resourceIdClean);
    return scheduleId || null;
}

// =============================================================================
// BLOQUE 7 - BODY CREATEBOOKING (Writer V2)
// =============================================================================
export function _buildBookedAddOns(addOnSelections, catalogAddOns = []) {
    if (!Array.isArray(addOnSelections) || addOnSelections.length === 0) return [];
    const catalog = Array.isArray(catalogAddOns) ? catalogAddOns : [];
    const seen = new Set(), out = [];
    for (const rawSelection of addOnSelections) {
        const selection = typeof rawSelection === "string" ? { addOnId: _safeTrim(rawSelection) } : (rawSelection && typeof rawSelection === "object" ? rawSelection : {});
        const addOnId = _safeTrim(selection.addOnId || selection.addonId || selection.id);
        const groupId = _safeTrim(selection.groupId);
        const key = _normalizeGuidForComparison(addOnId) + ":" + _normalizeGuidForComparison(groupId);
        if (!_looksLikeGuid(addOnId) || !_looksLikeGuid(groupId) || seen.has(key)) {
            const error = new Error("BOOKING_ADDON_SELECTION_INVALID"); error.code = "BOOKING_ADDON_SELECTION_INVALID"; throw error;
        }
        const option = catalog.find((item) =>
            _safeTrim(item?.addOnId || item?.addonId || item?.id) === addOnId && _safeTrim(item?.groupId) === groupId
        );
        if (!option || option.serviceSetupMismatch === true) {
            const error = new Error("BOOKING_ADDON_NOT_IN_SERVICE_GROUP"); error.code = "BOOKING_ADDON_NOT_IN_SERVICE_GROUP"; throw error;
        }
        const item = { id: addOnId, groupId };
        const duration = Number(option.durationInMinutes || option.addOnInfo?.durationInMinutes);
        const maxQuantity = Number(option.maxQuantity || option.addOnInfo?.maxQuantity);
        if (!(Number.isSafeInteger(duration) && duration > 0)) {
            const quantity = Number(selection.quantity === undefined ? 1 : selection.quantity);
            if (!Number.isSafeInteger(quantity) || quantity < 1 || (Number.isSafeInteger(maxQuantity) && maxQuantity > 0 && quantity > maxQuantity)) {
                const error = new Error("BOOKING_ADDON_QUANTITY_INVALID"); error.code = "BOOKING_ADDON_QUANTITY_INVALID"; throw error;
            }
            item.quantity = quantity;
        } else if (selection.quantity !== undefined && Number(selection.quantity) !== 1) {
            const error = new Error("BOOKING_ADDON_DURATION_QUANTITY_INVALID"); error.code = "BOOKING_ADDON_DURATION_QUANTITY_INVALID"; throw error;
        }
        seen.add(key); out.push(item);
    }
    return out;
}

function _toMadridLocalString(rawValue) {
    if (rawValue instanceof Date) {
        return isNaN(rawValue.getTime())
            ? ""
            : getMadridLocalStringNoZ(rawValue);
    }
    if (typeof rawValue === "string") {
        const trimmed = _safeTrim(rawValue);
        if (!trimmed) return "";
        if (trimmed.endsWith("Z")) {
            const utcDt = new Date(trimmed);
            return isNaN(utcDt.getTime())
                ? ""
                : getMadridLocalStringNoZ(utcDt);
        }
        return _normalizeLocalIsoStr(trimmed);
    }
    return "";
}

function _readSlotLocalStart(slot) {
    if (!slot || typeof slot !== "object") return "";
    return _toMadridLocalString(slot.localStartDate || slot.startDate);
}

function _readSlotLocalEnd(slot) {
    if (!slot || typeof slot !== "object") return "";
    return _toMadridLocalString(slot.localEndDate || slot.endDate);
}

const CONFIGURED_LOCATION_ID = _safeTrim(SDK_CONFIG && SDK_CONFIG.LOCATION_ID);

/**
 * WIX-V2-ID-01: BookedSlot.Location usa `_id` en el payload del SDK V2.
 * Ref: https://dev.wix.com/docs/api-reference/business-solutions/bookings/
 *      bookings/bookings-writer-v2/create-booking
 * NOTA: NO usar Object.freeze. El SDK de Wix Bookings V2 muta este objeto
 * al normalizar el payload (renameKeysFromSDKRequestToRESTRequest).
 */
export function _resolveWriteLocation(slotLocation, serviceConfig) {
    const incoming = _safeTrim(slotLocation && slotLocation._id);
    const fromCms = _safeTrim(serviceConfig && serviceConfig.locationId);
    if (incoming) {
        return _looksLikeGuid(incoming)
            ? { _id: incoming, locationType: "OWNER_BUSINESS" }
            : null;
    }
    if (fromCms) {
        return _looksLikeGuid(fromCms)
            ? { _id: fromCms, locationType: "OWNER_BUSINESS" }
            : null;
    }
    return _looksLikeGuid(CONFIGURED_LOCATION_ID)
        ? { _id: CONFIGURED_LOCATION_ID, locationType: "OWNER_BUSINESS" }
        : null;
}

export async function _forceStaffInPristineSlot(
    slot,
    resourceId,
    serviceIdOverride,
    defaultDurationMinutes,
    serviceConfig = null
) {
    if (!slot || typeof slot !== "object") return null;
    const serviceId = _safeTrim(serviceIdOverride || slot.serviceId);
    if (!serviceId || !_looksLikeGuid(serviceId)) {
        log.error("_forceStaffInPristineSlot: invalid serviceId", {
            serviceId: serviceId,
        });
        return null;
    }
    const resourceCandidate =
        slot.resource && typeof slot.resource === "object" ? slot.resource : {};
    /* Bookings SDK V2: el recurso del slot usa `_id`, no la forma REST `id`. */
    const resourceIdClean = _safeTrim(
        resourceId ||
            slot.resourceId ||
            resourceCandidate._id
    );
    if (!resourceIdClean || !_looksLikeGuid(resourceIdClean)) {
        log.error("_forceStaffInPristineSlot: invalid resourceId", {
            resourceId: resourceIdClean,
        });
        return null;
    }
    const scheduleId = await _resolveScheduleIdForResource(resourceIdClean, slot);
    if (!scheduleId) {
        log.error("_forceStaffInPristineSlot: missing scheduleId", {
            resourceId: resourceIdClean,
        });
        return null;
    }
    const localStartDate = _readSlotLocalStart(slot);
    if (!localStartDate) return null;
    let localEndDate = _readSlotLocalEnd(slot);
    if (!localEndDate) {
        const startUtc = getUtcDateFromMadridLocal(localStartDate);
        if (!startUtc) return null;
        const durationMin =
            Number(defaultDurationMinutes) ||
            Number(CONCURRENCY && CONCURRENCY.DEFAULT_DURATION_MIN) ||
            30;
        localEndDate = getMadridLocalStringNoZ(
            new Date(startUtc.getTime() + durationMin * 60 * 1000)
        );
    }
    const startDate = getUtcDateFromMadridLocal(localStartDate);
    const endDate = getUtcDateFromMadridLocal(localEndDate);
    if (!startDate || !endDate) return null;
    if (endDate.getTime() <= startDate.getTime()) {
        log.error("_forceStaffInPristineSlot: invalid date range", {
            localStartDate: localStartDate,
            localEndDate: localEndDate,
            resourceId: resourceIdClean,
            serviceId: serviceId,
        });
        return null;
    }
    const slotLocation =
        slot.location && typeof slot.location === "object" ? slot.location : {};
    const location = _resolveWriteLocation(slotLocation, serviceConfig);
    if (!location) {
        log.error("_forceStaffInPristineSlot: location not configured", {
            serviceId: serviceId,
        });
        return null;
    }
    /* BookedSlot.Resource del SDK usa `_id`. */
    return {
        serviceId: serviceId,
        scheduleId: scheduleId,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        timezone: _safeTrim(SDK_CONFIG && SDK_CONFIG.TZ) || "Europe/Madrid",
        resource: { _id: resourceIdClean },
        location,
    };
}

// =============================================================================
// BLOQUE 9 - SLOT KEYS
// =============================================================================
export function generateSlotKey(serviceId, resourceId, startDate, endDate) {
    const startUtc =
        startDate instanceof Date
            ? startDate
            : getUtcDateFromMadridLocal(_normalizeLocalIsoStr(startDate));
    const endUtc =
        endDate instanceof Date
            ? endDate
            : getUtcDateFromMadridLocal(_normalizeLocalIsoStr(endDate));
    if (!startUtc || !endUtc || endUtc.getTime() <= startUtc.getTime()) {
        throw createBookingError(
            ERROR_CODES.INVALID_DATES,
            "Invalid slot dates for lock key"
        );
    }
    const res = _safeTrim(resourceId);
    if (!res || !_looksLikeGuid(res)) {
        throw createBookingError(
            ERROR_CODES.LOCK_KEY_OR_OWNER_INVALID,
            "resourceId is required and must be a valid GUID to build a slot key"
        );
    }
    const svc = _safeTrim(serviceId);
    const servicePrefix = svc ? svc.slice(0, 8) : "srv";
    const startEpochMin = Math.floor(startUtc.getTime() / 60000);
    const endEpochMin = Math.floor(endUtc.getTime() / 60000);
    return (
        "slot_" +
        servicePrefix +
        "_" +
        res +
        "_" +
        startEpochMin +
        "_" +
        endEpochMin
    );
}

export function parseResourceIdFromSlotKey(slotKey) {
    const parts = String(slotKey || "").split("_");
    if (parts.length !== 5 || parts[0] !== "slot") return "";
    const servicePrefix = _safeTrim(parts[1]);
    const resourceId = _safeTrim(parts[2]);
    const startEpochMin = parts[3];
    const endEpochMin = parts[4];
    if (!servicePrefix) return "";
    if (!/^\d+$/.test(startEpochMin) || !/^\d+$/.test(endEpochMin)) return "";
    if (Number(endEpochMin) <= Number(startEpochMin)) return "";
    return _looksLikeGuid(resourceId) ? resourceId : "";
}

function _parseSlotRangeFromSlotKey(slotKey) {
    const parts = String(slotKey || "").split("_");
    if (parts.length !== 5 || parts[0] !== "slot") return null;
    const startEpochMin = Number(parts[3]);
    const endEpochMin = Number(parts[4]);
    if (
        !Number.isSafeInteger(startEpochMin) ||
        !Number.isSafeInteger(endEpochMin) ||
        endEpochMin <= startEpochMin
    ) return null;
    const slotStart = new Date(startEpochMin * 60000);
    const slotEnd = new Date(endEpochMin * 60000);
    if (Number.isNaN(slotStart.getTime()) || Number.isNaN(slotEnd.getTime())) return null;
    return { slotStart, slotEnd };
}

export const _buildLockKeys = buildLockKeys;
export function buildLockKeys(phases, resourceId) {
    const keys = (Array.isArray(phases) ? phases : [])
        .map(function (phase) {
            const slot = (phase && phase.rawSlot) || {};
            try {
                return generateSlotKey(
                    slot.serviceId,
                    resourceId,
                    phase && phase.localStart,
                    phase && phase.localEnd
                );
            } catch (_) {
                return "";
            }
        })
        .filter(function (key) {
            return Boolean(key);
        });
    return Array.from(new Set(keys)).sort();
}

// =============================================================================
// BLOQUE 10 - MUTEX LOCKS
// =============================================================================
const MUTEX_TTL_MS = Number(CONCURRENCY && CONCURRENCY.MS_TTL_MUTEX);
if (!Number.isFinite(MUTEX_TTL_MS) || MUTEX_TTL_MS <= 0) {
    throw new Error("MS_TTL_MUTEX must be positive");
}

const LOCKS_COL = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;

export function safeLockId(key) {
    const k = _safeTrim(key);
    if (!k) return "";
    return "lk" + _hashKey(k) + k.slice(0, 24);
}

export function _buildSlotLockControl(slotClave, lockOwnerId, ttlMs, serviceId) {
    const resourceId = parseResourceIdFromSlotKey(slotClave);
    const slotRange = _parseSlotRangeFromSlotKey(slotClave);
    if (!resourceId || !slotRange) {
        throw createBookingError(
            ERROR_CODES.INVALID_DATES,
            "Slot lock key must contain a valid resourceId and a valid start/end range"
        );
    }
    const resolvedServiceId = _safeTrim(serviceId);
    const ttl = Number(ttlMs);
    const now = new Date();
    const doc = {
        _id: safeLockId(slotClave),
        controlType: CONTROL_TYPE.SLOT_LOCK,
        dedupeKey: String(slotClave),
        serviceId: resolvedServiceId,
        resourceId,
        expiresAt: new Date(
            now.getTime() + (Number.isFinite(ttl) && ttl > 0 ? ttl : MUTEX_TTL_MS)
        ),
        heartbeatAt: now,
        version: 0,
        // Slot range and lock metadata are payload; they are not physical CMS columns.
        payload: {
            ...slotRange,
            lockOwnerId: String(lockOwnerId || ""),
            lockToken: _generateUUID(),
            acquiredAt: now,
            lockStatus: "ACTIVE",
        },
        traceId: makeTraceId("lock"),
    };
    return doc;
}

async function _getLock(slotClave) {
    const id = safeLockId(slotClave);
    if (!id) return null;
    // dataAccess returns null only for a confirmed missing row; storage
    // failures must propagate so callers never confuse an outage with absence.
    const item = await elevatedGet(LOCKS_COL, id);
    if (!item || item.controlType !== CONTROL_TYPE.SLOT_LOCK) return null;
    if (item.expiresAt) item.expiresAt = _toDateSafe(item.expiresAt);
    return item;
}

function _getLockOwnerId(lock) {
    if (!lock || typeof lock !== "object") return "";
    const payload = _readControlPayload(lock);
    return _safeTrim(payload.lockOwnerId || lock.lockOwnerId) || "";
}

function _getLockToken(lock) {
    if (!lock || typeof lock !== "object") return "";
    const payload = _readControlPayload(lock);
    return _safeTrim(payload.lockToken || lock.lockToken);
}

async function _patchSlotLockConditionally(existing, {
    expiresAt,
    heartbeatAt,
    payload,
    serviceId,
}) {
    if (!existing?._id) {
        return { ok: false, reason: ERROR_CODES.LOCK_CONFLICT };
    }

    const currentVersion = Number(existing.version);
    const hasVersion = existing.version !== undefined && existing.version !== null &&
        existing.version !== "" && Number.isInteger(currentVersion) && currentVersion >= 0;
    if (!hasVersion && !existing.expiresAt) {
        // Legacy malformed rows have no safe compare field; fail closed.
        return { ok: false, reason: ERROR_CODES.LOCK_CONFLICT };
    }
    const conditionFilter = {
        controlType: { $eq: CONTROL_TYPE.SLOT_LOCK },
        ...(hasVersion
            ? { version: { $eq: currentVersion } }
            : { expiresAt: { $eq: existing.expiresAt } }),
    };

    const modifications = [
        { fieldPath: "expiresAt", action: "SET_FIELD", value: expiresAt },
        { fieldPath: "heartbeatAt", action: "SET_FIELD", value: heartbeatAt },
        { fieldPath: "payload", action: "SET_FIELD", value: payload },
        {
            fieldPath: "version",
            action: hasVersion ? "INCREMENT_FIELD" : "SET_FIELD",
            value: 1,
        },
    ];
    if (serviceId) {
        modifications.push({
            fieldPath: "serviceId",
            action: "SET_FIELD",
            value: serviceId,
        });
    }

    const result = await bulkPatchItems(
        LOCKS_COL,
        [existing._id],
        [modifications],
        { condition: { filter: conditionFilter } }
    );

    if (Array.isArray(result?.errors) && result.errors.length > 0) {
        const missing = result.errors.every((entry) => entry?.code === "WDE0073");
        return {
            ok: false,
            reason: missing ? "LOCK_NOT_FOUND" : ERROR_CODES.LOCK_RENEWAL_FAILED,
        };
    }
    if (!Array.isArray(result?.updatedItemIds) ||
        !result.updatedItemIds.includes(existing._id)) {
        return { ok: false, reason: ERROR_CODES.LOCK_CONFLICT };
    }

    return {
        ok: true,
        newVersion: hasVersion ? currentVersion + 1 : 1,
    };
}

export async function _lockSlotKeyOrFail(slotClave, lockOwnerId, ttlMs, serviceId) {
    const k = _safeTrim(slotClave);
    const owner = _safeTrim(lockOwnerId);
    const service = _safeTrim(serviceId);
    if (!k || !owner || !_looksLikeGuid(service)) {
        return { ok: false, message: ERROR_CODES.LOCK_KEY_OR_OWNER_INVALID };
    }
    if (!parseResourceIdFromSlotKey(k)) {
        return { ok: false, message: ERROR_CODES.LOCK_KEY_OR_OWNER_INVALID };
    }

    try {
        const newLock = _buildSlotLockControl(k, owner, ttlMs, service);
        await elevatedInsert(LOCKS_COL, newLock);
        return {
            ok: true,
            acquired: true,
            version: newLock.version,
            lockToken: _getLockToken(newLock),
        };
    } catch (error) {
        if (!_isDuplicateItemError(error)) {
            log.error("_lockSlotKeyOrFail failed", {
                slotClave: k,
                error: error && error.message,
            });
            return {
                ok: false,
                message: (error && error.message) || ERROR_CODES.DATABASE_ERROR,
            };
        }

        let existing;
        try {
            existing = await _getLock(k);
        } catch (readError) {
            log.error("_lockSlotKeyOrFail: lock read failed after insert collision", {
                slotClave: k,
                errorCode: readError?.code || null,
            });
            return {
                ok: false,
                message: ERROR_CODES.DATABASE_ERROR,
                errorCode: readError?.code || null,
            };
        }
        if (!existing || !existing._id) {
            return { ok: false, message: ERROR_CODES.LOCK_HELD_BY_ANOTHER_OWNER };
        }

        const currentOwner = _getLockOwnerId(existing);
        const expiresAt = _toDateSafe(existing.expiresAt);
        const expired = !expiresAt || expiresAt.getTime() <= Date.now();

        if (currentOwner === owner && !expired) {
            const existingToken = _getLockToken(existing);
            const renewed = await _renewLock(k, owner, ttlMs, {
                expectedVersion: existing.version,
                expectedLockToken: existingToken,
                serviceId: service,
            });
            return renewed.ok
                ? {
                    ok: true,
                    renewed: true,
                    version: renewed.newVersion,
                    lockToken: renewed.lockToken,
                }
                : { ok: false, message: renewed.reason || ERROR_CODES.LOCK_RENEWAL_FAILED };
        }

        if (expired) {
            if (!expiresAt) {
                log.error("CORE-43: Malformed lock found (missing expiresAt)", {
                    slotClave: k,
                    lockId: existing._id,
                });
            }
            const reclaimedToken = _generateUUID();
            const reclaimedPayload = {
                ..._readControlPayload(existing),
                lockOwnerId: owner,
                lockToken: reclaimedToken,
                acquiredAt: new Date(),
                lockStatus: "ACTIVE",
            };
            try {
                const reclaimed = await _patchSlotLockConditionally(existing, {
                    expiresAt: new Date(Date.now() + (Number(ttlMs) > 0 ? Number(ttlMs) : MUTEX_TTL_MS)),
                    heartbeatAt: new Date(),
                    payload: reclaimedPayload,
                    serviceId: service,
                });
                if (!reclaimed.ok) {
                    return { ok: false, message: reclaimed.reason || ERROR_CODES.LOCK_RACE };
                }
                return {
                    ok: true,
                    acquired: true,
                    reclaimed: true,
                    version: reclaimed.newVersion,
                    lockToken: reclaimedToken,
                };
            } catch (updateError) {
                log.error("_lockSlotKeyOrFail: conditional reclaim failed", {
                    slotClave: k,
                    error: updateError && updateError.message,
                });
                return {
                    ok: false,
                    message: ERROR_CODES.LOCK_HELD_BY_ANOTHER_OWNER,
                };
            }
        }

        return { ok: false, message: ERROR_CODES.LOCK_HELD_BY_ANOTHER_OWNER };
    }
}

export async function _unlockSlotKey(slotClave, lockOwnerId, options = {}) {
    const owner = _safeTrim(lockOwnerId);
    const expectedVersion = options?.expectedVersion;
    const expectedLockToken = _safeTrim(options?.expectedLockToken);
    let existing;
    try {
        existing = await _getLock(slotClave);
    } catch (readError) {
        log.warn("_unlockSlotKey: lock read failed", {
            slotClave,
            errorCode: readError?.code || null,
        });
        return {
            ok: false,
            reason: ERROR_CODES.LOCK_RELEASE_FAILED,
            errorCode: readError?.code || null,
        };
    }
    if (!existing) return { ok: true, missing: true };

    if (!owner || _getLockOwnerId(existing) !== owner) {
        return { ok: false, reason: ERROR_CODES.LOCK_OWNERSHIP_CHANGED, skipped: true };
    }
    if (!expectedLockToken || _getLockToken(existing) !== expectedLockToken) {
        return { ok: false, reason: ERROR_CODES.LOCK_OWNERSHIP_CHANGED, skipped: true };
    }
    const currentPayload = _readControlPayload(existing);
    const currentLockStatus = _safeTrim(
        currentPayload.lockStatus || existing.lockStatus || ""
    ).toUpperCase();
    if (currentLockStatus === "RELEASED") {
        if (existing.version !== undefined && existing.version !== null && expectedVersion !== existing.version) {
            return { ok: false, reason: ERROR_CODES.LOCK_CONFLICT, alreadyReleased: true };
        }
        return { ok: true, alreadyReleased: true, version: existing.version };
    }
    if (existing.version !== undefined && existing.version !== null && expectedVersion !== existing.version) {
        return { ok: false, reason: ERROR_CODES.LOCK_CONFLICT };
    }

    try {
        const now = new Date();
        const payload = {
            ..._readControlPayload(existing),
            lockStatus: "RELEASED",
            releasedAt: now.toISOString(),
        };
        const released = await _patchSlotLockConditionally(existing, {
            expiresAt: new Date(0),
            heartbeatAt: now,
            payload,
            serviceId: _safeTrim(existing.serviceId),
        });
        if (!released.ok) {
            return { ok: false, reason: released.reason || ERROR_CODES.LOCK_CONFLICT };
        }
        return { ok: true, version: released.newVersion };
    } catch (error) {
        log.warn("_unlockSlotKey: conditional release failed", {
            slotClave,
            error: error && error.message,
        });
        return {
            ok: false,
            reason: ERROR_CODES.LOCK_RELEASE_FAILED,
            error: error && error.message,
        };
    }
}

export async function _renewLock(slotClave, lockOwnerId, ttlMs, options = {}) {
    const owner = _safeTrim(lockOwnerId);
    const expectedVersion = options?.expectedVersion;
    const expectedLockToken = _safeTrim(options?.expectedLockToken);
    const serviceId = _safeTrim(options?.serviceId);
    try {
        const existing = await _getLock(slotClave);
        if (!existing) return { ok: false, reason: "LOCK_NOT_FOUND" };
        if (!owner || _getLockOwnerId(existing) !== owner) {
            return { ok: false, reason: ERROR_CODES.LOCK_OWNERSHIP_CHANGED };
        }
        if (!expectedLockToken || _getLockToken(existing) !== expectedLockToken) {
            return { ok: false, reason: ERROR_CODES.LOCK_OWNERSHIP_CHANGED };
        }
        if (existing.version !== undefined && existing.version !== null && expectedVersion !== existing.version) {
            return { ok: false, reason: ERROR_CODES.LOCK_CONFLICT };
        }
        const expiresAt = _toDateSafe(existing.expiresAt);
        if (!expiresAt || expiresAt.getTime() <= Date.now()) {
            return { ok: false, reason: ERROR_CODES.LOCK_EXPIRED_PENDING_CLEANUP };
        }

        const now = new Date();
        const payload = {
            ..._readControlPayload(existing),
            lockOwnerId: owner,
            lockToken: expectedLockToken,
            lockStatus: "ACTIVE",
        };
        const renewed = await _patchSlotLockConditionally(existing, {
            expiresAt: new Date(now.getTime() + (Number(ttlMs) > 0 ? Number(ttlMs) : MUTEX_TTL_MS)),
            heartbeatAt: now,
            payload,
            serviceId: serviceId || _safeTrim(existing.serviceId),
        });
        if (!renewed.ok) {
            return { ok: false, reason: renewed.reason || ERROR_CODES.LOCK_CONFLICT };
        }
        return {
            ok: true,
            newVersion: renewed.newVersion,
            lockToken: expectedLockToken,
        };
    } catch (error) {
        log.error("_renewLock failed", {
            slotClave,
            error: error && error.message,
        });
        return { ok: false, reason: ERROR_CODES.LOCK_RENEWAL_FAILED };
    }
}

// =============================================================================
// BLOQUE 11 - TRANSACCIONES IDEMPOTENTES
// =============================================================================
const TRANSACTIONS_COL = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
const TX_DEDUPE_PREFIX = "TX_";
const TX_PAYLOAD_MAX_CHARS = 5000;
const TRANSACTION_POLL_BASE_MS =
    Number(CONCURRENCY && CONCURRENCY.TRANSACTION_POLL_BASE_MS) || 250;
const TRANSACTION_MAX_WAIT_MS =
    Number(CONCURRENCY && CONCURRENCY.TRANSACTION_MAX_WAIT_MS) || 3000;
const TRANSACTION_LEASE_MS =
    Number(CONCURRENCY && CONCURRENCY.TRANSACTION_LEASE_MS) || 300000;

async function _getTransactionById(pairToken) {
    const id = _safeTrim(pairToken);
    if (!id) return null;
    const result = await elevatedQueryFind(TRANSACTIONS_COL, function (query) {
        return query.eq("_id", id).limit(1);
    });
    return result && Array.isArray(result.items) ? result.items[0] || null : null;
}

function _readTransaction(doc) {
    if (!doc) return null;
    const payload = _readControlPayload(doc);
    return {
        doc: doc,
        status: _safeTrim(payload.status || doc.status),
        payloadHash: _safeTrim(payload.payloadHash),
        ownerTraceId: _safeTrim(payload.ownerTraceId),
        ownerExecutionId: _safeTrim(payload.ownerExecutionId),
        ownerLeaseId: _safeTrim(payload.ownerLeaseId),
        error: _safeTrim(payload.error),
        bookingId: _safeTrim(payload.bookingId || doc.bookingId),
        result: payload.result,
        expiresAt: _toDateSafe(payload.expiresAt || doc.expiresAt),
        heartbeatAt: _toDateSafe(payload.heartbeatAt || doc.heartbeatAt),
        attempts: Number(payload.attempts || doc.attempts || 0),
        serviceId: _safeTrim(payload.serviceId || doc.serviceId),
        writerIntent: payload.writerIntent && typeof payload.writerIntent === "object"
            ? payload.writerIntent
            : null,
    };
}

function _extractBookingIdFromResult(result) {
    if (!result || typeof result !== "object") return "";
    const direct = _safeTrim(result.bookingId);
    if (direct) return direct;
    const nested =
        result.data && typeof result.data === "object" ? result.data : {};
    return _safeTrim(nested.bookingId);
}

function _buildTransactionControl(pairToken, state, existingDoc) {
    const payload = Object.assign({}, state);
    if (JSON.stringify(payload).length > TX_PAYLOAD_MAX_CHARS) {
        delete payload.result;
        payload.resultDropped = true;
    }
    const serviceId = _safeTrim(payload.serviceId || (existingDoc && existingDoc.serviceId));
    if (serviceId) payload.serviceId = serviceId;
    const now = new Date();
    const heartbeatAt =
        _toDateSafe(payload.heartbeatAt || (existingDoc && existingDoc.heartbeatAt)) || now;
    payload.heartbeatAt = heartbeatAt;
    const existingVersion = existingDoc && existingDoc.version;
    const version = Number.isSafeInteger(existingVersion) && existingVersion >= 0
        ? existingVersion
        : 0;
    const doc = {
        _id: String(pairToken),
        controlType: CONTROL_TYPE.IDEMPOTENCY,
        serviceId: serviceId,
        dedupeKey: TX_DEDUPE_PREFIX + String(pairToken),
        payload: payload,
        expiresAt:
            payload.expiresAt ||
            (existingDoc && existingDoc.expiresAt) ||
            null,
        heartbeatAt,
        attempts: payload.attempts || (existingDoc && existingDoc.attempts) || 1,
        version,
        traceId:
            _safeTrim(existingDoc && existingDoc.traceId) ||
            _safeTrim(state.ownerTraceId) ||
            makeTraceId("tx"),
    };
    const bookingId = _safeTrim(payload.bookingId);
    if (bookingId) doc.bookingId = bookingId;
    return doc;
}

function _transactionPayloadsMatch(left, right) {
    if (!left || typeof left !== "object" || !right || typeof right !== "object") {
        return false;
    }
    const a = { ...left };
    const b = { ...right };
    delete a.heartbeatAt;
    delete b.heartbeatAt;
    return JSON.stringify(a) === JSON.stringify(b);
}

function _transactionWriteConflict() {
    const error = new Error(ERROR_CODES.TRANSACTION_WRITE_CONFLICT);
    error.code = ERROR_CODES.TRANSACTION_WRITE_CONFLICT;
    return error;
}

async function _writeTransaction(pairToken, state, existingDoc) {
    const doc = _buildTransactionControl(pairToken, state, existingDoc);
    if (!existingDoc || !existingDoc._id) {
        try {
            await elevatedInsert(TRANSACTIONS_COL, doc);
            return { ok: true, version: 0 };
        } catch (error) {
            if (!_isDuplicateItemError(error)) throw error;
            const persistedDoc = await _getTransactionById(pairToken);
            if (_transactionPayloadsMatch(_readControlPayload(persistedDoc), doc.payload)) {
                return { ok: true, idempotent: true, version: Number(persistedDoc?.version) || 0 };
            }
            throw _transactionWriteConflict();
        }
    }

    if (existingDoc.controlType !== CONTROL_TYPE.IDEMPOTENCY) {
        throw new Error("TRANSACTION_CONTROL_TYPE_INVALID");
    }
    const expectedHeartbeatAt = _toDateSafe(existingDoc.heartbeatAt);
    const rawVersion = existingDoc.version;
    const hasVersion = rawVersion !== undefined && rawVersion !== null;
    const expectedVersion = rawVersion;
    if (hasVersion && (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0)) {
        throw new Error("TRANSACTION_CAS_VERSION_INVALID");
    }
    if (!hasVersion && !expectedHeartbeatAt) {
        throw new Error("TRANSACTION_CAS_HEARTBEAT_REQUIRED");
    }

    const nextHeartbeatAt = new Date(Math.max(
        Date.now(),
        (expectedHeartbeatAt?.getTime() || 0) + 1
    ));
    doc.heartbeatAt = nextHeartbeatAt;
    doc.payload.heartbeatAt = nextHeartbeatAt;

    const modifications = [
        { fieldPath: "payload", action: "SET_FIELD", value: doc.payload },
        { fieldPath: "expiresAt", action: "SET_FIELD", value: doc.expiresAt },
        { fieldPath: "heartbeatAt", action: "SET_FIELD", value: nextHeartbeatAt },
        { fieldPath: "attempts", action: "SET_FIELD", value: doc.attempts },
        { fieldPath: "serviceId", action: "SET_FIELD", value: doc.serviceId },
        { fieldPath: "traceId", action: "SET_FIELD", value: doc.traceId },
        {
            fieldPath: "version",
            action: hasVersion ? "INCREMENT_FIELD" : "SET_FIELD",
            value: 1,
        },
    ];
    if (doc.bookingId) {
        modifications.push({ fieldPath: "bookingId", action: "SET_FIELD", value: doc.bookingId });
    } else if (Object.prototype.hasOwnProperty.call(existingDoc, "bookingId")) {
        modifications.push({ fieldPath: "bookingId", action: "REMOVE_FIELD" });
    }

    const conditionFilter = {
        controlType: { $eq: CONTROL_TYPE.IDEMPOTENCY },
        ...(hasVersion
            ? { version: { $eq: expectedVersion } }
            : { heartbeatAt: { $eq: existingDoc.heartbeatAt } }),
    };
    const patch = await bulkPatchItems(
        TRANSACTIONS_COL,
        [String(pairToken)],
        modifications,
        { condition: { filter: conditionFilter } }
    );
    if (Array.isArray(patch?.updatedItemIds) && patch.updatedItemIds.includes(String(pairToken))) {
        return {
            ok: true,
            version: hasVersion ? expectedVersion + 1 : 1,
        };
    }

    // A lost response after a successful patch is idempotent only when the
    // complete persisted transaction payload matches (ignoring heartbeat).
    const persistedDoc = await _getTransactionById(pairToken);
    if (_transactionPayloadsMatch(_readControlPayload(persistedDoc), doc.payload)) {
        return {
            ok: true,
            idempotent: true,
            version: Number(persistedDoc?.version) || 0,
        };
    }
    throw _transactionWriteConflict();
}

function _evaluatePendingTransaction(current, payloadHash) {
    if (!current) return null;
    if (current.payloadHash !== String(payloadHash || "")) {
        return {
            success: false,
            error: ERROR_CODES.PAIR_TOKEN_PAYLOAD_MISMATCH,
            existing: current,
        };
    }
    if (current.status === "COMPLETED") {
        return { success: true, isNew: false, existing: current };
    }
    if (current.status === "REPAIR_REQUIRED") {
        return {
            success: false,
            error: ERROR_CODES.TRANSACTION_REPAIR_REQUIRED,
            existing: current,
        };
    }
    if (
        current.status === "FAILED" ||
        current.status === "FAILED_RETRYABLE" ||
        current.status === "FAILED_FINAL"
    ) {
        return {
            success: false,
            error: ERROR_CODES.TRANSACTION_PREVIOUSLY_FAILED,
            existing: current,
        };
    }
    return null;
}

export async function _inspectTransactionReplay(pairToken, payloadHash) {
    const id = _safeTrim(pairToken);
    if (!id) return { state: "MISSING" };
    const current = _readTransaction(await _getTransactionById(id));
    if (!current) return { state: "MISSING" };
    if (current.payloadHash !== String(payloadHash || "")) {
        return { state: "PAYLOAD_MISMATCH" };
    }
    if (current.status === "COMPLETED") {
        return { state: "COMPLETED", result: current.result || null };
    }
    if (current.status === "REPAIR_REQUIRED") {
        return { state: "REPAIR_REQUIRED", error: current.error || null };
    }
    if (current.status === "COMPENSATED") {
        return { state: "COMPENSATED", compensatedAt: current.doc?.compensatedAt || null };
    }
    if (["FAILED", "FAILED_RETRYABLE", "FAILED_FINAL"].includes(current.status)) {
        return { state: "FAILED", error: current.error || null };
    }
    return { state: "IN_PROGRESS", status: current.status || null };
}

export async function _initTransaction(
    pairToken,
    payloadHash,
    traceId,
    serviceId,
    ownerExecutionId,
    writerIntent
) {
    const id = _safeTrim(pairToken);
    const resolvedServiceId = _safeTrim(serviceId);
    if (!id) return { success: false, error: "INVALID_PAIR_TOKEN" };
    if (!_looksLikeGuid(resolvedServiceId)) return { success: false, error: "INVALID_SERVICE_ID" };
    const now = new Date();
    const state = {
        status: "IN_PROGRESS",
        serviceId: resolvedServiceId,
        payloadHash: String(payloadHash || ""),
        ownerTraceId: String(traceId || ""),
        ownerExecutionId: String(ownerExecutionId || traceId || ""),
        ownerLeaseId: _generateUUID(),
        expiresAt: new Date(now.getTime() + TRANSACTION_LEASE_MS),
        heartbeatAt: now,
        attempts: 1,
        writerIntent: writerIntent && typeof writerIntent === "object" ? writerIntent : null,
    };
    try {
        await elevatedInsert(
            TRANSACTIONS_COL,
            _buildTransactionControl(id, state, null)
        );
        return { success: true, isNew: true, ownerLeaseId: state.ownerLeaseId };
    } catch (error) {
        if (!_isDuplicateItemError(error)) {
            log.error("_initTransaction: insert failed", {
                pairToken: id,
                error: error && error.message,
            });
            return { success: false, error: ERROR_CODES.DATABASE_ERROR };
        }
    }
    const duplicateDoc = await _getTransactionById(id);
    const duplicateState = _readTransaction(duplicateDoc);
    if (duplicateState?.status === "COMPENSATED") {
        if (duplicateState.payloadHash !== String(payloadHash || "")) {
            return {
                success: false,
                error: ERROR_CODES.PAIR_TOKEN_PAYLOAD_MISMATCH,
                existing: duplicateState,
            };
        }
        try {
            await _writeTransaction(
                id,
                {
                    ...state,
                    attempts: duplicateState.attempts + 1,
                    reopenedAfterCompensationAt: new Date().toISOString(),
                },
                duplicateDoc
            );
            return { success: true, isNew: true, reopened: true, ownerLeaseId: state.ownerLeaseId };
        } catch (reopenError) {
            if (_isRevisionConflictError(reopenError)) {
                return { success: false, error: ERROR_CODES.TOKEN_BUSY, existing: duplicateState };
            }
            log.error("_initTransaction: compensated transaction reopen failed", {
                pairToken: id,
                error: reopenError?.message || String(reopenError),
            });
            return { success: false, error: ERROR_CODES.DATABASE_ERROR };
        }
    }
    const startTime = Date.now();
    let pollAttempt = 0;
    while (Date.now() - startTime < TRANSACTION_MAX_WAIT_MS) {
        const verdict = _evaluatePendingTransaction(
            _readTransaction(await _getTransactionById(id)),
            payloadHash
        );
        if (verdict) return verdict;
        const remainingMs = TRANSACTION_MAX_WAIT_MS - (Date.now() - startTime);
        const delay = Math.min(
            Math.floor(
                TRANSACTION_POLL_BASE_MS *
                    Math.pow(2, Math.min(pollAttempt, 3)) *
                    (0.5 + Math.random())
            ),
            remainingMs
        );
        if (delay <= 0) break;
        pollAttempt += 1;
        await new Promise(function (resolve) {
            setTimeout(resolve, delay);
        });
    }
    const finalState = _readTransaction(await _getTransactionById(id));
    return (
        _evaluatePendingTransaction(finalState, payloadHash) || {
            success: false,
            error: ERROR_CODES.TRANSACTION_TIMEOUT,
            existing: finalState,
            timeout: true,
        }
    );
}

export async function updateBookingWriterIntent(pairToken, phase, status, metadata = {}, traceId) {
    const id = _safeTrim(pairToken);
    const phaseKey = _safeTrim(phase).toUpperCase();
    const nextStatus = _safeTrim(status).toUpperCase();
    if (!id || !["F1", "F2"].includes(phaseKey) || !nextStatus) {
        return { ok: false, reason: "INVALID_WRITER_INTENT_INPUT" };
    }

    for (let attempt = 0; attempt < 4; attempt++) {
        const doc = await _getTransactionById(id);
        if (!doc) return { ok: false, reason: "TX_NOT_FOUND" };
        const payload = _readControlPayload(doc);
        if (payload.status === "COMPLETED") return { ok: false, reason: "TX_ALREADY_COMPLETED" };

        const writerIntent = payload.writerIntent && typeof payload.writerIntent === "object"
            ? payload.writerIntent
            : {};
        const phases = writerIntent.phases && typeof writerIntent.phases === "object"
            ? writerIntent.phases
            : {};
        const currentPhase = phases[phaseKey] && typeof phases[phaseKey] === "object"
            ? phases[phaseKey]
            : {};
        const updatedWriterIntent = {
            ...writerIntent,
            phases: {
                ...phases,
                [phaseKey]: {
                    ...currentPhase,
                    ...metadata,
                    status: nextStatus,
                    updatedAt: new Date().toISOString(),
                },
            },
            updatedAt: new Date().toISOString(),
        };
        const nextPayload = { ...payload, writerIntent: updatedWriterIntent };
        try {
            await _writeTransaction(id, nextPayload, doc);
            return { ok: true, writerIntent: updatedWriterIntent };
        } catch (error) {
            if (_isRevisionConflictError(error)) continue;
            log.error("updateBookingWriterIntent failed", {
                traceId,
                pairToken: id,
                phase: phaseKey,
                error: error?.message,
            });
            return { ok: false, reason: (error && error.message) || "WRITER_INTENT_UPDATE_FAILED" };
        }
    }
    return { ok: false, reason: "WRITER_INTENT_REVISION_CONFLICT" };
}

export async function claimTransaction(
    pairToken,
    newOwnerExecutionId,
    newTraceId
) {
    const id = _safeTrim(pairToken);
    if (!id) return { ok: false, reason: "INVALID_PAIR_TOKEN" };

    const current = await _getTransactionById(id);
    if (!current) return { ok: false, reason: "NOT_FOUND" };

    const tx = _readTransaction(current);

    if (tx.status === "COMPLETED") {
        return { ok: false, reason: "ALREADY_COMPLETED" };
    }

    const expiresAt = tx.expiresAt;
    if (expiresAt && expiresAt.getTime() > Date.now()) {
        return { ok: false, reason: "LEASE_NOT_EXPIRED" };
    }

    const now = new Date();
    const newState = {
        status: "IN_PROGRESS",
        payloadHash: tx.payloadHash,
        ownerTraceId: String(newTraceId || ""),
        ownerExecutionId: String(newOwnerExecutionId || ""),
        ownerLeaseId: _generateUUID(),
        expiresAt: new Date(now.getTime() + TRANSACTION_LEASE_MS),
        heartbeatAt: now,
        attempts: tx.attempts + 1,
        bookingId: tx.bookingId,
        serviceId: tx.serviceId,
        writerIntent: tx.writerIntent || null,
    };

    try {
        await _writeTransaction(id, newState, current);
        return {
            ok: true,
            transaction: _readTransaction(await _getTransactionById(id)),
            ownerLeaseId: newState.ownerLeaseId,
        };
    } catch (error) {
        if (_isRevisionConflictError(error)) {
            return { ok: false, reason: "CLAIM_RACE" };
        }
        log.error("claimTransaction: update failed", {
            pairToken: id,
            error: error && error.message,
        });
        return { ok: false, reason: ERROR_CODES.DATABASE_ERROR };
    }
}

export async function _completeTransaction(pairToken, result, traceId, expectedOwnerLeaseId, expectedOwnerExecutionId) {
    const id = _safeTrim(pairToken);
    if (!id) return { ok: false, error: "INVALID_PAIR_TOKEN" };
    const current = _readTransaction(await _getTransactionById(id));
    if (!current) {
        return { ok: false, error: ERROR_CODES.TRANSACTION_NOT_INITIALIZED };
    }
    if (current.status === "COMPLETED") {
        return { ok: true, alreadyCompleted: true };
    }
    const leaseId = _safeTrim(expectedOwnerLeaseId);
    const executionId = _safeTrim(expectedOwnerExecutionId);
    const completionTraceId = _safeTrim(traceId);
    if (
        !leaseId ||
        !executionId ||
        !completionTraceId ||
        current.ownerLeaseId !== leaseId ||
        current.ownerExecutionId !== executionId ||
        current.ownerTraceId !== completionTraceId ||
        !current.expiresAt ||
        current.expiresAt.getTime() <= Date.now()
    ) {
        return { ok: false, error: ERROR_CODES.STALE_WORKER };
    }
    try {
        await _writeTransaction(
            id,
            {
                status: "COMPLETED",
                serviceId: current ? current.serviceId : "",
                payloadHash: current ? current.payloadHash : "",
                ownerTraceId:
                    _safeTrim(traceId) || (current ? current.ownerTraceId : ""),
                bookingId: _extractBookingIdFromResult(result),
                result: result === undefined ? null : result,
                terminalAt: new Date().toISOString(),
            },
            current ? current.doc : null
        );
        return { ok: true };
    } catch (err) {
        return {
            ok: false,
            error: (err && err.message) || "COMPLETE_FAILED",
        };
    }
}

export async function _markTransactionRepairRequired(pairToken, errorMessage, recovery, traceId) {
    const id = _safeTrim(pairToken);
    if (!id) return { ok: false, error: "INVALID_PAIR_TOKEN" };
    const current = _readTransaction(await _getTransactionById(id));
    if (!current) return { ok: false, error: ERROR_CODES.TRANSACTION_NOT_INITIALIZED };
    if (current.status === "COMPLETED") return { ok: false, error: "TX_ALREADY_COMPLETED" };
    try {
        await _writeTransaction(
            id,
            {
                status: "REPAIR_REQUIRED",
                serviceId: current.serviceId,
                payloadHash: current.payloadHash,
                ownerTraceId: _safeTrim(traceId) || current.ownerTraceId,
                error: String(errorMessage || ERROR_CODES.TRANSACTION_REPAIR_REQUIRED),
                writerIntent: current.writerIntent || null,
                recovery: recovery && typeof recovery === "object" ? recovery : null,
                manualReconciliationRequired: true,
                repairRequiredAt: new Date().toISOString(),
            },
            current.doc
        );
        return { ok: true };
    } catch (error) {
        log.error("mark transaction repair required failed", {
            pairToken: id,
            traceId: _safeTrim(traceId),
            error: error?.message || String(error),
        });
        return { ok: false, error: error?.message || "REPAIR_STATE_WRITE_FAILED" };
    }
}

export async function _markTransactionCompensatedIfSafe(pairToken, traceId) {
    const id = _safeTrim(pairToken);
    if (!id) return { ok: false, reason: "INVALID_PAIR_TOKEN" };
    const current = _readTransaction(await _getTransactionById(id));
    if (!current) return { ok: false, reason: ERROR_CODES.TRANSACTION_NOT_INITIALIZED };
    if (current.status === "COMPLETED") return { ok: false, reason: "TX_ALREADY_COMPLETED" };
    if (current.status === "COMPENSATED") return { ok: true, alreadyCompensated: true };

    const phases = current.writerIntent?.phases;
    if (!phases || typeof phases !== "object" || Array.isArray(phases)) {
        return { ok: false, reason: "WRITER_INTENT_PHASES_MISSING" };
    }
    const phaseRows = Object.entries(phases).filter(([phase]) => ["F1", "F2"].includes(phase));
    const allSafe = phaseRows.length > 0 && phaseRows.every(([, phase]) =>
        ["COMPENSATED", "NOT_CREATED"].includes(_safeTrim(phase?.status).toUpperCase())
    );
    if (!allSafe) {
        return {
            ok: false,
            reason: "PHASE_RECONCILIATION_PENDING",
            phases: Object.fromEntries(phaseRows.map(([phase, value]) => [phase, _safeTrim(value?.status).toUpperCase() || "UNKNOWN"])),
        };
    }

    try {
        await _writeTransaction(
            id,
            {
                status: "COMPENSATED",
                serviceId: current.serviceId,
                payloadHash: current.payloadHash,
                ownerTraceId: _safeTrim(traceId) || current.ownerTraceId,
                writerIntent: current.writerIntent,
                error: null,
                manualReconciliationRequired: false,
                compensatedAt: new Date().toISOString(),
                expiresAt: null,
                heartbeatAt: new Date(),
            },
            current.doc
        );
        return { ok: true, transactionCompensated: true };
    } catch (error) {
        log.error("mark transaction compensated failed", {
            pairToken: id,
            traceId: _safeTrim(traceId),
            error: error?.message || String(error),
        });
        return { ok: false, reason: error?.message || "COMPENSATED_STATE_WRITE_FAILED" };
    }
}

async function _reconcileSiblingPhaseAfterCompensation(pairToken, compensatedPhase, traceId) {
    const current = _readTransaction(await _getTransactionById(pairToken));
    if (!current) return { ok: false, reason: "TRANSACTION_NOT_FOUND" };

    const siblingPhase = compensatedPhase === "F1" ? "F2" : "F1";
    const sibling = current.writerIntent?.phases?.[siblingPhase];
    if (!sibling || typeof sibling !== "object") {
        return { ok: false, reason: "SIBLING_PHASE_INTENT_MISSING", siblingPhase };
    }

    const siblingStatus = _safeTrim(sibling.status).toUpperCase();
    if (["COMPENSATED", "NOT_CREATED"].includes(siblingStatus)) {
        return { ok: true, siblingPhase, status: siblingStatus };
    }

    if (_looksLikeGuid(_safeTrim(sibling.bookingId))) {
        const native = await _getNativeBookingById(
            sibling.bookingId,
            traceId,
            "reconcileSiblingCompensatedBooking"
        );
        const nativeStatus = _safeTrim(native?.status).toUpperCase();
        if (nativeStatus !== "CANCELED") {
            return {
                ok: false,
                reason: "SIBLING_NATIVE_BOOKING_REQUIRES_MANUAL_REPAIR",
                siblingPhase,
                bookingId: sibling.bookingId,
                nativeStatus,
            };
        }
        const update = await updateBookingWriterIntent(
            pairToken,
            siblingPhase,
            "COMPENSATED",
            {
                bookingId: sibling.bookingId,
                nativeStatus: "CANCELED",
                compensationVerifiedAt: new Date().toISOString(),
                reconciledBy: "BOOKINGS_READER_V2",
            },
            traceId
        );
        return update?.ok
            ? { ok: true, siblingPhase, status: "COMPENSATED", bookingId: sibling.bookingId }
            : { ok: false, reason: update?.reason || "SIBLING_PHASE_UPDATE_FAILED", siblingPhase };
    }

    if (siblingStatus !== "INTENT") {
        return {
            ok: false,
            reason: "SIBLING_PHASE_STATUS_NOT_RECONCILABLE",
            siblingPhase,
            siblingStatus,
        };
    }

    const now = Date.now();
    const expiresAt = current.expiresAt?.getTime?.() || 0;
    const writerStartedAt = _toDateSafe(sibling.writerCallStartedAt || sibling.updatedAt);
    const createdDateFrom = _toDateSafe(sibling.createdDateFrom);
    const serviceId = _safeTrim(sibling.serviceId);
    const resourceId = _safeTrim(sibling.resourceId);
    const contactId = _safeTrim(sibling.contactId);
    const startDate = _toDateSafe(sibling.startDate);
    const endDate = _toDateSafe(sibling.endDate);

    if (
        expiresAt <= 0 ||
        expiresAt > now ||
        !writerStartedAt ||
        now - writerStartedAt.getTime() < SDK_CONFIG.TIMEOUTS.API_MS * 2 ||
        !createdDateFrom ||
        !_looksLikeGuid(serviceId) ||
        !_looksLikeGuid(resourceId) ||
        !_looksLikeGuid(contactId) ||
        !startDate ||
        !endDate ||
        endDate.getTime() <= startDate.getTime()
    ) {
        return {
            ok: false,
            reason: "SIBLING_PHASE_FINGERPRINT_OR_EXPIRY_INCOMPLETE",
            siblingPhase,
        };
    }

    const response = await withTimeout(
        () => queryExtendedBookingsElevated({
            filter: {
                "booking.bookedEntity.slot.serviceId": serviceId,
                "booking.startDate": startDate.toISOString(),
                "booking.endDate": endDate.toISOString(),
                "booking.contactDetails.contactId": contactId,
            },
            cursorPaging: { limit: 100 },
        }),
        SDK_CONFIG.TIMEOUTS.API_MS,
        "reconcileUncreatedSiblingBooking"
    );
    const rows = Array.isArray(response?.extendedBookings) ? response.extendedBookings : [];
    if (response?.pagingMetadata?.cursors?.next || response?.pagingMetadata?.hasNext === true) {
        return { ok: false, reason: "SIBLING_NATIVE_QUERY_INCOMPLETE", siblingPhase };
    }

    const candidates = [];
    for (const row of rows) {
        const booking = row?.booking;
        const bookingId = _safeTrim(booking?.id || booking?._id);
        const slot = booking?.bookedEntity?.slot || {};
        const nativeResourceId = _safeTrim(slot?.resource?.id || slot?.resource?._id);
        const nativeStart = _toDateSafe(booking?.startDate || slot?.startDate);
        const nativeEnd = _toDateSafe(booking?.endDate || slot?.endDate);
        const nativeCreatedAt = _toDateSafe(booking?.createdDate || booking?._createdDate);
        if (
            !_looksLikeGuid(bookingId) ||
            !nativeStart ||
            !nativeEnd ||
            !nativeCreatedAt
        ) {
            return { ok: false, reason: "SIBLING_NATIVE_CANDIDATE_INCOMPLETE", siblingPhase };
        }
        if (
            nativeStart.getTime() !== startDate.getTime() ||
            nativeEnd.getTime() !== endDate.getTime() ||
            _safeTrim(slot?.serviceId) !== serviceId ||
            _safeTrim(booking?.contactDetails?.contactId) !== contactId
        ) {
            return { ok: false, reason: "SIBLING_NATIVE_CANDIDATE_IDENTITY_MISMATCH", siblingPhase };
        }
        if (nativeCreatedAt.getTime() >= createdDateFrom.getTime()) {
            if (nativeResourceId !== resourceId) {
                return {
                    ok: false,
                    reason: "SIBLING_NATIVE_RESOURCE_MISMATCH",
                    siblingPhase,
                    bookingId,
                };
            }
            candidates.push({ bookingId, status: _safeTrim(booking?.status).toUpperCase() });
        }
    }

    if (candidates.length === 0) {
        const update = await updateBookingWriterIntent(
            pairToken,
            siblingPhase,
            "NOT_CREATED",
            {
                nativeAbsenceVerifiedAt: new Date().toISOString(),
                nativeAbsenceVerification: "BOOKINGS_READER_V2_EXACT_FINGERPRINT",
                nativeAbsenceFingerprint: {
                    serviceId,
                    resourceId,
                    startDate: startDate.toISOString(),
                    endDate: endDate.toISOString(),
                    createdDateFrom: createdDateFrom.toISOString(),
                },
            },
            traceId
        );
        return update?.ok
            ? { ok: true, siblingPhase, status: "NOT_CREATED" }
            : { ok: false, reason: update?.reason || "SIBLING_PHASE_UPDATE_FAILED", siblingPhase };
    }

    if (candidates.length === 1 && candidates[0].status === "CANCELED") {
        const update = await updateBookingWriterIntent(
            pairToken,
            siblingPhase,
            "COMPENSATED",
            {
                bookingId: candidates[0].bookingId,
                nativeStatus: "CANCELED",
                compensationVerifiedAt: new Date().toISOString(),
                reconciledBy: "BOOKINGS_READER_V2_EXACT_FINGERPRINT",
            },
            traceId
        );
        return update?.ok
            ? { ok: true, siblingPhase, status: "COMPENSATED", bookingId: candidates[0].bookingId }
            : { ok: false, reason: update?.reason || "SIBLING_PHASE_UPDATE_FAILED", siblingPhase };
    }

    return {
        ok: false,
        reason: candidates.length > 1
            ? "SIBLING_NATIVE_BOOKING_AMBIGUOUS"
            : "SIBLING_NATIVE_BOOKING_ACTIVE_REQUIRES_MANUAL_REPAIR",
        siblingPhase,
        candidates,
    };
}

export async function _reconcileBookingCompensationByBookingId(bookingId, traceId, metadata = {}) {
    const id = _safeTrim(bookingId);
    if (!_looksLikeGuid(id)) return { ok: false, reason: "INVALID_BOOKING_ID" };
    const explicitPairToken = _safeTrim(metadata?.pairToken);
    const explicitPhase = _safeTrim(metadata?.phase).toUpperCase();
    let match = explicitPairToken && ["F1", "F2"].includes(explicitPhase)
        ? { pairToken: explicitPairToken, phase: explicitPhase }
        : null;
    const pageSize = 100;
    const maxPages = 21;
    const matches = [];
    let scanned = 0;
    let completeScan = Boolean(match);

    for (let page = 0; !match && page < maxPages; page++) {
        const response = await dalQuery(TRANSACTIONS_COL)
            .eq("controlType", CONTROL_TYPE.IDEMPOTENCY)
            .ascending("_createdDate")
            .skip(page * pageSize)
            .limit(pageSize)
            .find({ consistencyMode: "strong" });
        const rows = Array.isArray(response?.items) ? response.items : [];
        scanned += rows.length;
        for (const row of rows) {
            const payload = _readControlPayload(row);
            const phases = payload?.writerIntent?.phases || {};
            for (const [phase, value] of Object.entries(phases)) {
                if (["F1", "F2"].includes(phase) && _safeTrim(value?.bookingId) === id) {
                    matches.push({ pairToken: _safeTrim(row?._id), phase });
                }
            }
        }
        if (rows.length < pageSize) {
            completeScan = true;
            break;
        }
    }
    if (!completeScan) return { ok: false, reason: "TRANSACTION_SCAN_INCOMPLETE", scanned };
    if (!match && matches.length !== 1) {
        return { ok: false, reason: matches.length ? "BOOKING_TRANSACTION_AMBIGUOUS" : "BOOKING_TRANSACTION_NOT_FOUND", matches: matches.length };
    }
    if (!match) match = matches[0];
    const matchedTransaction = _readTransaction(await _getTransactionById(match.pairToken));
    const matchedPhase = matchedTransaction?.writerIntent?.phases?.[match.phase];
    if (_safeTrim(matchedPhase?.bookingId) !== id) {
        return { ok: false, reason: "BOOKING_TRANSACTION_PHASE_IDENTITY_MISMATCH" };
    }
    const intent = await updateBookingWriterIntent(
        match.pairToken,
        match.phase,
        "COMPENSATED",
        {
            bookingId: id,
            compensatedAt: new Date().toISOString(),
            nativeStatus: "CANCELED",
            compensationVerifiedAt: new Date().toISOString(),
        },
        traceId
    );
    if (!intent?.ok) return { ok: false, reason: intent?.reason || "WRITER_INTENT_RECONCILIATION_FAILED" };

    const siblingReconciliation = await _reconcileSiblingPhaseAfterCompensation(
        match.pairToken,
        match.phase,
        traceId
    );
    if (!siblingReconciliation.ok) {
        const repair = await _markTransactionRepairRequired(
            match.pairToken,
            siblingReconciliation.reason || "BOOKING_COMPENSATED_OTHER_PHASE_REQUIRES_RECONCILIATION",
            {
                bookingId: id,
                compensatedPhase: match.phase,
                siblingPhase: siblingReconciliation.siblingPhase || null,
                siblingEvidence: siblingReconciliation,
                ...metadata,
            },
            traceId
        );
        return {
            ok: repair.ok === true,
            pairToken: match.pairToken,
            phase: match.phase,
            transactionCompensated: false,
            reason: siblingReconciliation.reason || "OTHER_PHASE_REQUIRES_RECONCILIATION",
            repairStatePersisted: repair.ok === true,
        };
    }

    const completed = await _markTransactionCompensatedIfSafe(match.pairToken, traceId);
    if (completed.ok) return { ok: true, pairToken: match.pairToken, phase: match.phase, transactionCompensated: true };

    if (completed.reason !== "PHASE_RECONCILIATION_PENDING") {
        return { ok: false, reason: completed.reason || "TRANSACTION_RECONCILIATION_FAILED", pairToken: match.pairToken };
    }
    const repair = await _markTransactionRepairRequired(
        match.pairToken,
        "BOOKING_COMPENSATED_OTHER_PHASE_REQUIRES_RECONCILIATION",
        { bookingId: id, compensatedPhase: match.phase, unresolvedPhases: completed.phases || {}, ...metadata },
        traceId
    );
    return {
        ok: repair.ok === true,
        pairToken: match.pairToken,
        phase: match.phase,
        transactionCompensated: false,
        reason: "OTHER_PHASE_REQUIRES_RECONCILIATION",
        repairStatePersisted: repair.ok === true,
    };
}

export async function _failTransaction(pairToken, errorMessage, retryable) {
    const id = _safeTrim(pairToken);
    if (!id) return;
    const current = _readTransaction(await _getTransactionById(id));
    if (current && current.status === "COMPLETED") return;
    const isRetryable = retryable !== false;
    const finalStatus = isRetryable ? "FAILED_RETRYABLE" : "FAILED_FINAL";
    await _writeTransaction(
        id,
        {
            status: finalStatus,
            serviceId: current ? current.serviceId : "",
            payloadHash: current ? current.payloadHash : "",
            ownerTraceId: current ? current.ownerTraceId : "",
            error: String(errorMessage || ERROR_CODES.UNKNOWN_ERROR),
            writerIntent: current ? current.writerIntent : null,
            terminalAt: isRetryable ? null : new Date().toISOString(),
        },
        current ? current.doc : null
    );
}

// =============================================================================
// BLOQUE 12 - PERSISTENCIA CITAS_F2
// =============================================================================
const CITAS_COL = BUSINESS_COLLECTIONS.CITAS_F2;

function _minimizeContactDetails(contactDetails) {
    const cd =
        contactDetails && typeof contactDetails === "object" ? contactDetails : {};
    const out = {};
    const firstName = _safeTrim(cd.firstName || cd.first_name);
    const lastName = _safeTrim(cd.lastName || cd.last_name);
    const email = _safeTrim(cd.email);
    const phone = _safeTrim(cd.phone || cd.phoneNumber);
    const memberId = _safeTrim(cd.memberId);
    const contactId = _safeTrim(cd.contactId);
    if (firstName) out.firstName = firstName;
    if (lastName) out.lastName = lastName;
    if (email) out.email = email;
    if (phone) out.phone = phone;
    if (memberId) out.memberId = memberId;
    if (contactId && _looksLikeGuid(contactId)) out.contactId = contactId;
    return out;
}

function _normalizeMeta(rawMeta) {
    let meta = rawMeta;
    if (typeof meta === "string") {
        try {
            meta = JSON.parse(meta);
        } catch (_) {
            meta = {};
        }
    }
    if (!meta || typeof meta !== "object" || Array.isArray(meta)) meta = {};
    const normalized = { ...meta };
    for (const field of [
        "bookingStatus",
        "paymentStatus",
        "orderId",
        "cashMovementId",
    ]) {
        delete normalized[field];
    }
    return normalized;
}

function _isBookingUniqueCollision(error) {
    const candidates = [
        error?.code,
        error?.details?.code,
        error?.cause?.code,
        error?.message,
    ].map((value) => String(value || "").toUpperCase());
    return candidates.some((value) =>
        value.includes("WDE0123") || value.includes("WD_ITEM_ALREADY_EXISTS")
    );
}

function _assertCompatibleBookingProjection(existingDoc, incomingDoc, traceId) {
    const fields = [
        [BOOKING_FIELDS.BOOKING_ID, "bookingId"],
        [BOOKING_FIELDS.SERVICE_ID, "serviceId"],
        [BOOKING_FIELDS.RESOURCE_ID, "resourceId"],
        [BOOKING_FIELDS.SCHEDULE_ID, "scheduleId"],
    ];
    for (const [field, label] of fields) {
        const existingValue = _safeTrim(existingDoc?.[field] || "");
        const incomingValue = _safeTrim(incomingDoc?.[field] || "");
        if (existingValue && incomingValue && existingValue !== incomingValue) {
            throw createBookingError(
                ERROR_CODES.DATABASE_ERROR,
                "Conflicting native booking projection; refusing to overwrite a different booking identity.",
                { bookingId: incomingDoc[BOOKING_FIELDS.BOOKING_ID], field: label, traceId }
            );
        }
    }

    const existingPairToken = _safeTrim(existingDoc?.[BOOKING_FIELDS.PAIR_TOKEN] || "");
    const incomingPairToken = _safeTrim(incomingDoc?.[BOOKING_FIELDS.PAIR_TOKEN] || "");
    if (existingPairToken && incomingPairToken && existingPairToken !== incomingPairToken) {
        throw createBookingError(
            ERROR_CODES.DATABASE_ERROR,
            "Booking pairToken conflict; refusing to merge different booking operations.",
            { bookingId: incomingDoc[BOOKING_FIELDS.BOOKING_ID], traceId }
        );
    }

    for (const field of [BOOKING_FIELDS.SLOT_START, BOOKING_FIELDS.SLOT_END]) {
        const existingDate = _toDateSafe(existingDoc?.[field]);
        const incomingDate = _toDateSafe(incomingDoc?.[field]);
        if (existingDate && incomingDate && existingDate.getTime() !== incomingDate.getTime()) {
            throw createBookingError(
                ERROR_CODES.DATABASE_ERROR,
                "Booking slot conflict; refusing to overwrite a different native slot.",
                { bookingId: incomingDoc[BOOKING_FIELDS.BOOKING_ID], field, traceId }
            );
        }
    }
}

export async function _persistBooking(params, traceId) {
    const p = params || {};
    const traceIdClean = _safeTrim(traceId || p.traceId);
    if (!traceIdClean) {
        throw createBookingError(
            ERROR_CODES.INVALID_PAYLOAD,
            "traceId is required to persist a booking in CitasF2",
            { bookingId: _safeTrim(p.bookingId) }
        );
    }
    const bookingId = _safeTrim(p.bookingId);
    const serviceId = _safeTrim(p.serviceId);
    const resourceId = _safeTrim(p.resourceId);
    if (!bookingId || !serviceId || !resourceId || !p.startDate || !p.endDate) {
        throw createBookingError(
            ERROR_CODES.INVALID_PAYLOAD,
            "Missing required fields for persistBooking",
            { traceId: traceIdClean, bookingId: bookingId }
        );
    }
    if (!_looksLikeGuid(serviceId) || !_looksLikeGuid(resourceId)) {
        throw createBookingError(
            ERROR_CODES.INVALID_PAYLOAD,
            "serviceId and resourceId must be valid GUIDs for new CitasF2 bookings",
            { traceId: traceIdClean, bookingId }
        );
    }
    const scheduleIdClean = _safeTrim(p.scheduleId);
    if (!scheduleIdClean || !_looksLikeGuid(scheduleIdClean)) {
        throw createBookingError(
            ERROR_CODES.INVALID_PAYLOAD,
            "scheduleId is required and must be a valid GUID for CitasF2 persistence",
            {
                traceId: traceIdClean,
                bookingId: bookingId,
                scheduleIdRaw: p.scheduleId,
            }
        );
    }
    const startDateObj = _toDateSafe(p.startDate);
    const endDateObj = _toDateSafe(p.endDate);
    if (
        !startDateObj ||
        !endDateObj ||
        endDateObj.getTime() <= startDateObj.getTime()
    ) {
        throw createBookingError(
            ERROR_CODES.INVALID_DATES,
            "Invalid startDate/endDate for persistBooking",
            { traceId: traceIdClean, bookingId: bookingId }
        );
    }
    const startLocal = getMadridLocalStringNoZ(startDateObj);
    const dateYmd = startLocal ? startLocal.slice(0, 10) : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) {
        throw createBookingError(
            ERROR_CODES.INVALID_DATES,
            "Cannot derive dateYmd (Europe/Madrid) from slotStart",
            {
                traceId: traceIdClean,
                bookingId: bookingId,
                startLocal: startLocal,
            }
        );
    }
    if (p.dateYmd !== undefined && p.dateYmd !== null) {
        const suppliedDateYmd =
            typeof p.dateYmd === "string" ? p.dateYmd.trim() : "";
        if (
            !/^\d{4}-\d{2}-\d{2}$/.test(suppliedDateYmd) ||
            suppliedDateYmd !== dateYmd
        ) {
            throw createBookingError(
                ERROR_CODES.INVALID_DATES,
                "Provided dateYmd must match slotStart date in Europe/Madrid",
                {
                    traceId: traceIdClean,
                    bookingId,
                    suppliedDateYmd,
                    expectedDateYmd: dateYmd,
                    suppliedType: typeof p.dateYmd,
                }
            );
        }
    }
    const bookingType = normalizeBookingType(p.bookingType ?? p.tipo);
    if (!bookingType) {
        throw createBookingError(
            ERROR_CODES.INVALID_PAYLOAD,
            "bookingType is required and must be a canonical booking type",
            { traceId: traceIdClean, bookingId, field: "bookingType" }
        );
    }
    const pairToken = _safeTrim(p.pairToken || (p.meta && p.meta.pairToken));
    if (isDualBookingType(bookingType) && !pairToken) {
        throw createBookingError(
            ERROR_CODES.INVALID_PAYLOAD,
            "Missing pairToken for linked booking",
            {
                traceId: traceIdClean,
                bookingId: bookingId,
                bookingType: bookingType,
            }
        );
    }
    const metaObj = p.meta && typeof p.meta === "object" ? p.meta : {};
    const rawPayment =
        p.paymentStatus !== undefined
            ? p.paymentStatus
            : metaObj.paymentStatus !== undefined
                ? metaObj.paymentStatus
                : PAYMENT_STATUS.NOT_PAID;
    const paymentStatus = _toCmsPaymentStatus(rawPayment);
    const rawBookingStatus =
        p.bookingStatus !== undefined ? p.bookingStatus : p.status;
    const bookingStatus =
        _toCmsBookingStatus(rawBookingStatus) ||
        _deriveCmsBookingStatus(paymentStatus);
    assertValidEnum(bookingStatus, CITAS_BOOKING_STATUS, "bookingStatus");
    assertValidEnum(paymentStatus, CITAS_PAYMENT_STATUS, "paymentStatus");
    /* LOG-NOISE-01: thirdPartyId es opcional en Bookings Writer V2.
       Su ausencia es esperada; no generamos WARN. */
    const thirdPartyId = _safeTrim(p.thirdPartyId || metaObj.thirdPartyId);
    const catalogId = _safeTrim(p.catalogId) || serviceId;
    const rawTotalAmount = p.totalAmount !== undefined
        ? p.totalAmount
        : metaObj.totalAmount;
    const parsedTotalAmount = parseFiniteNumber(rawTotalAmount);
    if (parsedTotalAmount === null || parsedTotalAmount < 0) {
        throw createBookingError(
            ERROR_CODES.INVALID_PAYLOAD,
            "totalAmount is required and must be a finite non-negative amount",
            { traceId: traceIdClean, bookingId, field: "totalAmount" }
        );
    }
    const totalAmount = _roundMoney(parsedTotalAmount);
    const rawRevision = p.revision;
    const validRevisionType = rawRevision === undefined || rawRevision === null ||
        typeof rawRevision === "number" ||
        (typeof rawRevision === "string" && rawRevision.trim() !== "");
    const revision = rawRevision === undefined || rawRevision === null
        ? 1
        : validRevisionType ? Number(rawRevision) : Number.NaN;
    if (!Number.isSafeInteger(revision) || revision <= 0) {
        throw createBookingError(
            ERROR_CODES.INVALID_PAYLOAD,
            "revision must be a positive safe integer",
            { traceId: traceIdClean, bookingId, field: "revision" }
        );
    }
    const doc = {
        [BOOKING_FIELDS.BOOKING_ID]: bookingId,
        [BOOKING_FIELDS.PAIR_TOKEN]: pairToken,
        [BOOKING_FIELDS.CATALOG_ID]: catalogId,
        [BOOKING_FIELDS.SERVICE_ID]: serviceId,
        [BOOKING_FIELDS.SCHEDULE_ID]: scheduleIdClean,
        [BOOKING_FIELDS.RESOURCE_ID]: resourceId,
        [BOOKING_FIELDS.THIRD_PARTY_ID]: thirdPartyId,
        [BOOKING_FIELDS.DATE_YMD]: dateYmd,
        [BOOKING_FIELDS.SLOT_START]: startDateObj,
        [BOOKING_FIELDS.SLOT_END]: endDateObj,
        [BOOKING_FIELDS.BOOKING_TYPE]: bookingType,
        [BOOKING_FIELDS.REVISION]: revision,
        [BOOKING_FIELDS.STATUS]: bookingStatus,
        [BOOKING_FIELDS.PAYMENT_STATUS]: paymentStatus,
        [BOOKING_FIELDS.TOTAL_AMOUNT]: totalAmount,
        [BOOKING_FIELDS.ORDER_ID]: _safeTrim(p.orderId || metaObj.orderId || "") || null,
        [BOOKING_FIELDS.CASH_MOVEMENT_ID]: _safeTrim(p.cashMovementId || metaObj.cashMovementId || "") || null,
        [BOOKING_FIELDS.TIME_ZONE]: SDK_CONFIG.TZ,
        [BOOKING_FIELDS.CONTACT_DETAILS]: _minimizeContactDetails(
            p.contactDetails
        ),
        privacyNoticeVersion: _safeTrim(p.privacyNoticeVersion || "") || null,
        privacyNoticeAcceptedAt: p.privacyNoticeAcceptedAt
            ? _toDateSafe(p.privacyNoticeAcceptedAt)
            : null,
        privacyNoticePurpose: _safeTrim(p.privacyNoticePurpose || "") || null,
        [BOOKING_FIELDS.META]: _normalizeMeta(p.meta),
        [BOOKING_FIELDS.TRACE_ID]: traceIdClean,
    };
    const reconcileExisting = async (existingDoc) => {
        _assertCompatibleBookingProjection(existingDoc, doc, traceIdClean);
        if (p.insertOnly === true) {
            return { created: false, item: _toCitasF2ApiItem(existingDoc), existing: true, reconciled: false };
        }

        if (p.revision === undefined || p.revision === null) {
            throw createBookingError(
                ERROR_CODES.INVALID_PAYLOAD,
                "revision is required when updating an existing booking projection",
                { traceId: traceIdClean, bookingId, field: "revision" }
            );
        }
        const incomingRevision = doc[BOOKING_FIELDS.REVISION];
        const currentRevision = existingDoc[BOOKING_FIELDS.REVISION];
        if (!Number.isSafeInteger(currentRevision) || currentRevision < 1) {
            throw createBookingError(
                ERROR_CODES.DATABASE_ERROR,
                "Stored booking revision is invalid; projection update refused",
                {
                    bookingId,
                    currentRevision,
                    incomingRevision,
                    traceId: traceIdClean,
                }
            );
        }
        if (incomingRevision < currentRevision) {
            throw createBookingError(
                ERROR_CODES.DATABASE_ERROR,
                "Booking revision conflict",
                {
                    bookingId,
                    currentRevision,
                    incomingRevision,
                    traceId: traceIdClean,
                }
            );
        }

        // Merge only meaningful incoming values. A sparse webhook/projection
        // must not erase known contact or checkout metadata with null, empty
        // strings, or an incomplete nested object.
        const updated = { ...existingDoc };
        for (const [field, incomingValue] of Object.entries(doc)) {
            if (
                incomingValue === undefined ||
                incomingValue === null ||
                (typeof incomingValue === "string" && incomingValue.trim() === "")
            ) {
                continue;
            }
            if (
                field === BOOKING_FIELDS.CONTACT_DETAILS ||
                field === BOOKING_FIELDS.META
            ) {
                const previousNested = existingDoc[field] &&
                    typeof existingDoc[field] === "object" &&
                    !Array.isArray(existingDoc[field])
                    ? existingDoc[field]
                    : {};
                const incomingNested = incomingValue &&
                    typeof incomingValue === "object" &&
                    !Array.isArray(incomingValue)
                    ? incomingValue
                    : {};
                const mergedNested = { ...previousNested };
                for (const [nestedField, nestedValue] of Object.entries(incomingNested)) {
                    if (
                        nestedValue === undefined ||
                        nestedValue === null ||
                        (typeof nestedValue === "string" && nestedValue.trim() === "")
                    ) {
                        continue;
                    }
                    mergedNested[nestedField] = nestedValue;
                }
                updated[field] = mergedNested;
                continue;
            }
            updated[field] = incomingValue;
        }
        const existingStatus = _safeTrim(existingDoc?.[BOOKING_FIELDS.STATUS] || "").toUpperCase();
        const incomingStatus = _safeTrim(doc?.[BOOKING_FIELDS.STATUS] || "").toUpperCase();
        if (
            ["CONFIRMED", "CANCELED", "COMPLETED", "NO_SHOW"].includes(existingStatus) &&
            incomingStatus === "PENDING"
        ) {
            updated[BOOKING_FIELDS.STATUS] = existingDoc[BOOKING_FIELDS.STATUS];
        }
        const existingPayment = _safeTrim(existingDoc?.[BOOKING_FIELDS.PAYMENT_STATUS] || "").toUpperCase();
        const incomingPayment = _safeTrim(doc?.[BOOKING_FIELDS.PAYMENT_STATUS] || "").toUpperCase();
        if (["PAID", "PARTIALLY_PAID", "REFUNDED", "PARTIALLY_REFUNDED"].includes(existingPayment) &&
            !["PAID", "PARTIALLY_PAID", "REFUNDED", "PARTIALLY_REFUNDED"].includes(incomingPayment)) {
            updated[BOOKING_FIELDS.PAYMENT_STATUS] = existingDoc[BOOKING_FIELDS.PAYMENT_STATUS];
        }

        delete updated._createdDate;
        delete updated._updatedDate;
        delete updated._owner;
        delete updated.status;
        const item = await elevatedUpdate(CITAS_COL, updated);
        return { created: false, item: _toCitasF2ApiItem(item), existing: true, reconciled: true };
    };

    // A failed strong read is not equivalent to "no projection". Fail closed.
    const existing = await elevatedQueryFind(CITAS_COL, function (q) {
        return q.eq(BOOKING_FIELDS.BOOKING_ID, bookingId).limit(1);
    });
    if (Array.isArray(existing?.items) && existing.items.length > 0) {
        return reconcileExisting(existing.items[0]);
    }

    try {
        const item = await elevatedInsert(CITAS_COL, { ...doc });
        return { created: true, item: _toCitasF2ApiItem(item || doc) };
    } catch (insertError) {
        if (!_isBookingUniqueCollision(insertError)) throw insertError;

        // Webhook and saga can race on the unique bookingId index. Recover the
        // winning row and reconcile its identity instead of failing the saga.
        const winner = await elevatedQueryFind(CITAS_COL, function (q) {
            return q.eq(BOOKING_FIELDS.BOOKING_ID, bookingId).limit(1);
        });
        const winnerDoc = Array.isArray(winner?.items) ? winner.items[0] : null;
        if (!winnerDoc) throw insertError;
        return reconcileExisting(winnerDoc);
    }
}

export async function _findExistingCitasForSlot(params) {
    const p = params || {};
    const serviceId = _safeTrim(p.serviceId);
    const startDate = _toDateSafe(p.startDate);
    const endDate = _toDateSafe(p.endDate);
    const email = _safeTrim(p.email).toLowerCase();
    const memberId = _safeTrim(p.memberId);
    const contactId = _safeTrim(p.contactId);

    if (!serviceId || !startDate || !endDate || (!email && !memberId && !contactId)) {
        return [];
    }

    const result = await elevatedQueryFind(CITAS_COL, function (q) {
        // dateYmd is a legacy mixed-type CMS field (TEXT and DATETIME rows).
        // Exact slot boundaries are canonical DATETIME fields and avoid missing
        // existing projections when the stored dateYmd representation differs.
        return q
            .eq(BOOKING_FIELDS.SERVICE_ID, serviceId)
            .eq(BOOKING_FIELDS.SLOT_START, startDate)
            .eq(BOOKING_FIELDS.SLOT_END, endDate)
            .limit(100);
    });
    const items = Array.isArray(result?.items) ? result.items : [];
    const totalCount = Number(result?.totalCount ?? items.length);
    if (totalCount > items.length) {
        throw new Error("LEGACY_SLOT_SCAN_INCOMPLETE: CitasF2 query exceeded the bounded scan");
    }

    return items.filter(function (item) {
        const rowStart = _toDateSafe(item && item[BOOKING_FIELDS.SLOT_START]);
        const rowEnd = _toDateSafe(item && item[BOOKING_FIELDS.SLOT_END]);
        if (!rowStart || !rowEnd ||
            rowStart.getTime() !== startDate.getTime() ||
            rowEnd.getTime() !== endDate.getTime()) return false;

        const status = _safeTrim(
            item[BOOKING_FIELDS.STATUS] || item.bookingStatus || ""
        ).toUpperCase();
        if (["CANCELED", "DECLINED"].includes(status)) return false;

        const details = item[BOOKING_FIELDS.CONTACT_DETAILS] || {};
        const rowMemberId = _safeTrim(details.memberId);
        const rowContactId = _safeTrim(details.contactId);
        const rowEmail = _safeTrim(details.email).toLowerCase();
        const hasComparableIdentity =
            (!!memberId && !!rowMemberId) || (!!contactId && !!rowContactId);
        const identityMatch =
            (!!memberId && !!rowMemberId && memberId === rowMemberId) ||
            (!!contactId && !!rowContactId && contactId === rowContactId) ||
            (!hasComparableIdentity && !!email && rowEmail === email);
        return identityMatch;
    }).map(function (item) {
        return {
            bookingId: _safeTrim(item[BOOKING_FIELDS.BOOKING_ID]),
            bookingType: _safeTrim(item[BOOKING_FIELDS.BOOKING_TYPE]),
            bookingStatus: _safeTrim(item[BOOKING_FIELDS.STATUS] || item.bookingStatus),
            resourceId: _safeTrim(item[BOOKING_FIELDS.RESOURCE_ID]),
            pairToken: _safeTrim(item[BOOKING_FIELDS.PAIR_TOKEN]),
        };
    });
}

// =============================================================================
// BLOQUE 13 - ACTUALIZACION SEGURA
// =============================================================================
export async function _updateCitaSafe(bookingId, updater, traceId, operation) {
    const bid = _safeTrim(bookingId);
    if (!bid) return { updated: false, reason: "INVALID_BOOKING_ID" };
    try {
        const res = await elevatedQueryFind(CITAS_COL, function (q) {
            return q.eq(BOOKING_FIELDS.BOOKING_ID, bid).limit(1);
        });
        const cita = res && Array.isArray(res.items) ? res.items[0] : null;
        if (!cita) {
            log.warn("_updateCitaSafe: cita not found", {
                bookingId: bid,
                operation: operation,
                traceId: traceId,
            });
            return { updated: false, reason: "NOT_FOUND" };
        }
        const updated = updater(cita);
        if (!updated) return { updated: false, reason: "NO_CHANGE" };
        const rawStatus =
            updated.bookingStatus !== undefined
                ? updated.bookingStatus
                : updated.status;
        const nextBookingStatus =
            _toCmsBookingStatus(rawStatus) || cita.bookingStatus;
        const nextPaymentStatus =
            _toCmsPaymentStatus(updated.paymentStatus) || cita.paymentStatus;
        assertValidEnum(nextBookingStatus, CITAS_BOOKING_STATUS, "bookingStatus");
        assertValidEnum(nextPaymentStatus, CITAS_PAYMENT_STATUS, "paymentStatus");
        updated[BOOKING_FIELDS.STATUS] = nextBookingStatus;
        updated[BOOKING_FIELDS.PAYMENT_STATUS] = nextPaymentStatus;
        delete updated.status;
        updated[BOOKING_FIELDS.TRACE_ID] =
            _safeTrim(traceId) || _safeTrim(updated.traceId);
        delete updated._createdDate;
        delete updated._updatedDate;
        delete updated._owner;
        await elevatedUpdate(CITAS_COL, updated);
        return { updated: true, bookingId: bid };
    } catch (err) {
        log.error("_updateCitaSafe failed", {
            bookingId: bid,
            operation: operation,
            traceId: traceId,
            error: err && err.message,
        });
        return {
            updated: false,
            reason: "ERROR",
            error: err && err.message,
        };
    }
}

// =============================================================================
// BLOQUE 14 - RESOURCEIDS DESDE SLOTS
// =============================================================================
export function _extractResourceIdsFromSlot(slot) {
    return getResourceIdsFromSlot(slot, STAFF_RESOURCE_TYPE_ID);
}


// =============================================================================
// BLOQUE 16 - PAIR TOKEN CANONICO
// =============================================================================
export { _buildPairFingerprint, _buildPairTokenDeterministic };

// =============================================================================
