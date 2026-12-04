/*
MODULE: backend/booking/bookingSaga.js
VERSION: v5021-UNCERTAIN-WRITER-RESULT
BASE: v5020-CONTROL-SERVICE-ID
RESPONSIBILITY: Orquestador transaccional de reservas (simple y dual con gap).

CORRECCIONES v5021:
  SAGA-TIMEOUT-01 (P0): cuando normalizeError contiene uncertainStep (timeout
    o resultado incierto del Writer), executeBookingSaga devuelve el código
    público BOOKING_STATUS_UNCERTAIN en vez de BOOKING_CREATION_FAILED. Evita
    que el frontend habilite un reintento normal cuando la escritura Wix pudo
    completarse y el resultado necesita reconciliación.

CORRECCIONES V5022 — SDK Bookings V2:
  SAGA-SDK-ID-01: los objetos BookedSlot del SDK usan resource._id y
    location._id. La forma id corresponde a REST y no se acepta en writers SDK.
  SAGA-SDK-ID-02: _resolveBookingLocation conserva el shape {_id, locationType}.
  SAGA-SDK-ID-03: rescheduleBooking se invoca como
    (bookingId, slot, { revision }), según la firma de @wix/bookings.

CORRECCIONES v5017-STRONG-QUERY:
  SAGA-51 (P0): elevatedQueryFind forzaba strong en _validateLinkedPhaseService
    y _cancelCitasByPairToken.

FIXES HEREDADOS v5016: SAGA-48/49/50 (CANCELED, COMPLETION_RETRY).
FIXES HEREDADOS v5015: SAGA-46/47.
FIXES HEREDADOS v5014: SAGA-36..SAGA-45.
=============================================================================
*/

import { bookings, services } from "@wix/bookings";
import { auth } from "@wix/essentials";

// BUG-003: Use createBookingElevated exclusively (SAGA-SDK-ID-03).
// The current _createBookingWithSelectiveElevation does a two-step approach:
//   1. bookings.createBooking() then on ACCESS_DENIED: auth.elevate(bookings.createBooking)
// This causes duplicated logic and inconsistent behavior.
// Fix: Always use the elevated version via auth.elevate(bookings.createBooking).
const createBookingElevated = auth.elevate(bookings.createBooking);
import { query as dalQuery, insertItem as dalInsert } from "backend/dataAccess";
import {
    BUSINESS_COLLECTIONS,
    OPERATIONAL_COLLECTIONS,
    CONTROL_TYPE,
    CONCURRENCY,
    SDK_CONFIG,
    BOOKING_STATUS,
    BOOKING_TYPE,
    PAYMENT_STATUS,
    CHANNEL_TYPE,
    BOOKING_PAYMENT_OPTION,
    COMPENSATION_KIND,
    COMPENSATION_STATUS,
    BOOKING_FIELDS,
} from "backend/internalConfig";
import {
    makeTraceId,
    _safeTrim,
    _looksLikeGuid,
    _stableSerialize,
    _hashKey,
    _generateUUID,
    getUtcDateFromMadridLocal,
    getMadridLocalStringNoZ,
    _normalizeLocalIsoStr,
    _executeWithRetry,
    withTimeout,
} from "public/mmUtils";
import { calculateBookingAmount } from "backend/booking/bookingUtils";
import { markTransactionResultUnknown } from "backend/events";
import { logger } from "backend/logger";
import {
    cancelBookingElevated,
    confirmOrDeclineBookingElevated,
    createBookingCartCheckout,
    _lockSlotKeyOrFail,
    _unlockSlotKey,
    _renewLock,
    _initTransaction,
    updateBookingWriterIntent,
    _inspectTransactionReplay,
    _findExistingCitasForSlot,
    _completeTransaction,
    _failTransaction,
    _persistBooking,
    _updateCitaSafe,
    _forceStaffInPristineSlot,
    _resolveScheduleIdForResource,
    _buildLockKeys,
    generateSlotKey,
    _buildBookedAddOns,
    createBookingError,
    normalizeError,
    ERROR_CODES,
    _buildPairTokenDeterministic,
} from "backend/booking/bookingCore";
import {
    _resolveServiceIdInternal,
    _invalidateCachesInternal,
    _getServiceBySlugOrIdInternal,
    _resolveStaffForSlotInternal,
} from "backend/reservas.web.js";

const log = logger;

const getBookingForCompensationElevated = auth.elevate(bookings.getBooking);
const getNativeServiceElevated = auth.elevate(services.getService);

const LOCK_TTL_MS =
    Number(CONCURRENCY && CONCURRENCY.MS_TTL_MUTEX) || 300000;
const HEARTBEAT_MS = Number(CONCURRENCY && CONCURRENCY.MS_LATIDO) || 15000;

const CITAS_COL = BUSINESS_COLLECTIONS.CITAS_F2;
const SERVICIOS_COL = BUSINESS_COLLECTIONS.SERVICIOS_CATALOGO;
const COMPENSACIONES_COL = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;

const BOOKING_CREATION_TIMEOUT_MS = SDK_CONFIG.TIMEOUTS.BOOKING_CREATION_MS;
const API_TIMEOUT_MS = SDK_CONFIG.TIMEOUTS.API_MS;

const SAGA_STEP_CREATE_CART_V2_CHECKOUT = "CreateCartV2Checkout";

const MAX_ADDONS_PER_BOOKING = 5;
const SKIP_AVAILABILITY_VALIDATION = false;

const PAYMENT_STATUS_NOT_PAID = _safeTrim(PAYMENT_STATUS.NOT_PAID);
const PAYMENT_STATUS_PENDING = _safeTrim(PAYMENT_STATUS.PENDING_PAYMENT);
const BOOKING_STATUS_CONFIRMED = _safeTrim(BOOKING_STATUS.CONFIRMED);
const BOOKING_STATUS_PENDING_PAYMENT = _safeTrim(
    BOOKING_STATUS.PENDING || BOOKING_STATUS.PENDING_PAYMENT
);

const CHANNEL_ONLINE = _safeTrim(CHANNEL_TYPE.ONLINE).toUpperCase();
const CHANNEL_PRESENCIAL = _safeTrim(CHANNEL_TYPE.PRESENCIAL).toUpperCase();
const NON_CANCELABLE_STATUSES = new Set(
    [
        BOOKING_STATUS.CANCELED,
        "CANCELED",
        BOOKING_STATUS.REFUNDED,
        BOOKING_STATUS.DECLINED,
        "REFUNDED",
        "DECLINED",
        "DONE",
        "COMPLETE",
    ]
        .map(function (v) {
            return _safeTrim(v).toUpperCase();
        })
        .filter(Boolean)
);

const elevatedInsert = dalInsert;

/**
 * SAGA-51: lectura fuerte obligatoria.
 */
function elevatedQueryFind(collection, queryFn) {
    return Promise.resolve(queryFn(dalQuery(collection))).then(function (q) {
        return q.find({ consistencyMode: "strong" });
    });
}

// =============================================================================
// SAGA-37: HEARTBEAT
// =============================================================================
export function _startLockHeartbeat({
    lockKeys,
    lockOwnerId,
    lockTokens,
    lockVersions,
    lockServiceIds,
    ttlMs,
    intervalMs,
    traceId,
}) {
    let stopped = false;
    let failure = null;
    let wakePendingInterval = null;
    const versions = lockVersions && typeof lockVersions === "object" ? lockVersions : {};
    const tokens = lockTokens && typeof lockTokens === "object" ? lockTokens : {};
    const serviceIds = lockServiceIds && typeof lockServiceIds === "object" ? lockServiceIds : {};

    const completion = (async function () {
        while (!stopped) {
            await new Promise(function (resolve) {
                const timer = setTimeout(function () {
                    wakePendingInterval = null;
                    resolve();
                }, intervalMs);
                wakePendingInterval = function () {
                    clearTimeout(timer);
                    wakePendingInterval = null;
                    resolve();
                };
            });
            if (stopped) break;

            for (let i = 0; i < lockKeys.length; i += 1) {
                const key = lockKeys[i];
                try {
                    const result = await _renewLock(key, lockOwnerId, ttlMs, {
                        expectedVersion: versions[key],
                        expectedLockToken: tokens[key],
                        serviceId: serviceIds[key],
                    });

                    if (!result || !result.ok) {
                        failure = createBookingError(
                            ERROR_CODES.TOKEN_BUSY,
                            "Lock ownership lost during heartbeat",
                            { traceId, lockKey: key, reason: result && result.reason }
                        );
                        stopped = true;
                        break;
                    }

                    if (result.newVersion !== undefined) {
                        // Final release must use the latest CAS version after heartbeat.
                        versions[key] = result.newVersion;
                    }
                } catch (error) {
                    failure = error;
                    stopped = true;
                    break;
                }
            }
        }
    })();

    return {
        stop: function () {
            stopped = true;
            if (wakePendingInterval) wakePendingInterval();
        },
        assertHealthy: function () { if (failure) throw failure; },
        getFailure: function () { return failure; },
        wait: completion,
    };
}

// =============================================================================
// BLOCK 1 - PAIR TOKEN
// =============================================================================
function _resolveStablePairToken(params) {
    const emailHash = _hashKey(_safeTrim(params.email).toLowerCase());
    const payload = _stableSerialize({
        serviceId: _safeTrim(params.serviceId),
        f1Start: _safeTrim(params.f1Start),
        f2Start: _safeTrim(params.f2Start || ""),
    });
    const hash = _hashKey(payload + "|" + emailHash);
    return "pt" + hash.slice(0, 32);
}

function _resolveUnifiedPairToken(params) {
    if (params.isDual) {
        let pairToken;
        try {
            pairToken = _buildPairTokenDeterministic({
                serviceId: params.serviceId,
                linkedPhases: params.linkedPhases,
                dateYmd: _safeTrim(params.f1Start).slice(0, 10),
                f1Start: params.f1Start,
                f1End: params.f1End,
                f2Start: params.f2Start,
                f2End: params.f2End,
                customerKey: _hashKey(_safeTrim(params.email).toLowerCase()),
            });
        } catch (error) {
            log.error("SAGA-19: pair fingerprint rejected the dual payload", {
                traceId: params.traceId,
                error: error && error.message,
                serviceId: params.serviceId,
                linkedPhases: params.linkedPhases,
            });
            throw createBookingError(
                ERROR_CODES.INVALID_PAYLOAD,
                "Dual booking has invalid slot dates for pairToken fingerprint",
                { traceId: params.traceId }
            );
        }
        return { pairToken: pairToken, source: "FINGERPRINT" };
    }

    return {
        pairToken: _resolveStablePairToken({
            serviceId: params.serviceId,
            f1Start: params.f1Start,
            f2Start: params.f2Start,
            email: params.email,
        }),
        source: "STABLE",
    };
}

// =============================================================================
// BLOCK 2 - META
// =============================================================================
export function _normalizePersistedMeta(meta) {
    if (!meta) return {};
    try {
        if (typeof meta === "string") {
            const parsed = JSON.parse(meta);
            return parsed && typeof parsed === "object" && !Array.isArray(parsed)
                ? parsed
                : {};
        }
        return typeof meta === "object" && !Array.isArray(meta) ? meta : {};
    } catch (_) {
        return {};
    }
}

// =============================================================================
// BLOCK 3 - UTILIDADES
// =============================================================================
function _isGuidOrNull(value) {
    const v = _safeTrim(value);
    if (!v) return null;
    return _looksLikeGuid(v) ? v : null;
}

async function _bestEffortUnlockAll(lockKeys, lockOwnerId, lockVersions, lockTokens) {
    const keys = Array.isArray(lockKeys) ? lockKeys : [];
    const versions = lockVersions && typeof lockVersions === "object" ? lockVersions : {};
    const tokens = lockTokens && typeof lockTokens === "object" ? lockTokens : {};

    for (let i = 0; i < keys.length; i++) {
        try {
            const released = await _unlockSlotKey(keys[i], lockOwnerId, {
                expectedVersion: versions[keys[i]],
                expectedLockToken: tokens[keys[i]],
            });
            if (!released?.ok && released?.alreadyReleased !== true) {
                log.warn("_bestEffortUnlockAll: lock release not confirmed", {
                    key: keys[i],
                    reason: released?.reason || "LOCK_RELEASE_FAILED",
                });
            }
        } catch (e) {
            log.warn("_bestEffortUnlockAll: failed", {
                key: keys[i],
                error: e && e.message,
            });
        }
    }
}

// =============================================================================
// BLOCK 4 - COMPENSACION
// =============================================================================
async function _compensateCreatedBookings(createdBookings, traceId, pairToken) {
    const list = Array.isArray(createdBookings) ? createdBookings : [];
    for (let i = 0; i < list.length; i++) {
        const booking = list[i];
        const bookingId = (booking && booking.bookingId) || (booking && booking.id);
        if (!bookingId) continue;

        const status = _safeTrim(
            (booking && booking[BOOKING_FIELDS.STATUS]) || (booking && booking.status)
        ).toUpperCase();
        if (status && status !== "CANCELED" && NON_CANCELABLE_STATUSES.has(status)) {
            if (pairToken && booking?.phase) {
                await updateBookingWriterIntent(pairToken, booking.phase, "TERMINAL", {
                    bookingId: String(bookingId),
                    writerStatus: status,
                    compensationSkippedAt: new Date().toISOString(),
                }, traceId);
            }
            log.warn("Skipping compensation for terminal-state booking", {
                bookingId: bookingId,
                status: status,
                phase: (booking && booking.phase) || null,
                traceId: traceId,
            });
            continue;
        }

        let revisionForQueue = null;
        try {
            const nativeResponse = await withTimeout(
                () => getBookingForCompensationElevated(String(bookingId)),
                API_TIMEOUT_MS,
                "getBookingForCompensation"
            );
            const nativeBooking = nativeResponse?.booking || nativeResponse;
            const nativeBookingId = _safeTrim(nativeBooking?.id || nativeBooking?._id);
            if (nativeBookingId !== String(bookingId)) {
                throw new Error("COMPENSATION_BOOKING_NOT_FOUND: native booking identity mismatch");
            }

            const nativeStatus = _safeTrim(nativeBooking?.status || "").toUpperCase();
            if (nativeStatus !== "CANCELED") {
                const currentRevision = Number(nativeBooking?.revision);
                if (!Number.isInteger(currentRevision) || currentRevision < 1) {
                    throw new Error("REVISION_MISSING: current native booking revision unavailable");
                }
                revisionForQueue = currentRevision;
                await _executeWithRetry(
                    function () {
                        return withTimeout(
                            function () {
                                return cancelBookingElevated(bookingId, {
                                    revision: String(currentRevision),
                                });
                            },
                            API_TIMEOUT_MS,
                            "cancelBookingCompensation"
                        );
                    },
                    2,
                    300
                );
                const verifiedResponse = await withTimeout(
                    () => getBookingForCompensationElevated(String(bookingId)),
                    API_TIMEOUT_MS,
                    "verifyBookingCompensation"
                );
                const verifiedBooking = verifiedResponse?.booking || verifiedResponse;
                if (_safeTrim(verifiedBooking?.status || "").toUpperCase() !== "CANCELED") {
                    throw new Error("NATIVE_CANCELLATION_NOT_CONFIRMED: Wix booking status is not CANCELED");
                }
            }

            // Only mark the CMS projection canceled after Wix confirms the
            // native cancellation (or a fresh read proves it was already canceled).
            const projectionUpdate = await _updateCitaSafe(
                String(bookingId),
                function (cita) {
                    let meta = cita && cita.meta;
                    if (typeof meta === "string") {
                        try { meta = JSON.parse(meta); } catch (_) { meta = {}; }
                    }
                    if (!meta || typeof meta !== "object" || Array.isArray(meta)) meta = {};
                    return Object.assign({}, cita, {
                        bookingStatus: "CANCELED",
                        meta: Object.assign({}, meta, {
                            compensated: true,
                            compensatedAt: new Date().toISOString(),
                            compensationTraceId: _safeTrim(traceId),
                            compensationNativeStatus: "CANCELED",
                        }),
                    });
                },
                traceId,
                "saga_compensate_cita"
            );
            if (!projectionUpdate?.updated && projectionUpdate?.reason !== "NOT_FOUND") {
                throw new Error("CITA_COMPENSATION_PROJECTION_PENDING: native booking canceled but CitasF2 update not confirmed");
            }

            if (pairToken && booking?.phase) {
                await updateBookingWriterIntent(pairToken, booking.phase, "COMPENSATED", {
                    bookingId: String(bookingId),
                    compensatedAt: new Date().toISOString(),
                    nativeStatus: "CANCELED",
                }, traceId);
            }
            log.info("Compensated booking cancellation verified", {
                bookingId: bookingId,
                alreadyCanceled: nativeStatus === "CANCELED",
                traceId: traceId,
            });
        } catch (cancelErr) {
            if (pairToken && booking?.phase) {
                await updateBookingWriterIntent(pairToken, booking.phase, "COMPENSATION_PENDING", {
                    bookingId: String(bookingId),
                    compensationError: (cancelErr && cancelErr.message) || "UNKNOWN",
                    compensationPendingAt: new Date().toISOString(),
                }, traceId);
            }
            log.error("Compensation cancel failed; queuing in ControlOperativo", {
                bookingId: bookingId,
                revision: revisionForQueue,
                traceId: traceId,
                error: cancelErr && cancelErr.message,
            });
            const compDedupeKey =
                "COMP_" + COMPENSATION_KIND.CANCEL_BOOKING + "_" + bookingId;
            try {
                await elevatedInsert(COMPENSACIONES_COL, {
                    controlType: CONTROL_TYPE.COMPENSATION,
                    dedupeKey: compDedupeKey,
                    bookingId: String(bookingId),
                    serviceId: _safeTrim(booking && booking.serviceId),
                    kind: COMPENSATION_KIND.CANCEL_BOOKING,
                    status: "PENDING",
                    attempts: 0,
                    payload: {
                        compensationKind: COMPENSATION_KIND.CANCEL_BOOKING,
                        serviceId: _safeTrim(booking && booking.serviceId),
                        phase: (booking && booking.phase) || "UNKNOWN",
                        status: "PENDING",
                        compensationStatus: COMPENSATION_STATUS.PENDING,
                        revision: revisionForQueue,
                        attempts: 0,
                        lastError: (cancelErr && cancelErr.message) || "UNKNOWN",
                    },
                    traceId: _safeTrim(traceId) || makeTraceId("comp"),
                });
            } catch (queueErr) {
                log.error("Failed to queue compensation in ControlOperativo", {
                    bookingId: bookingId,
                    traceId: traceId,
                    error: queueErr && queueErr.message,
                });
            }
        }
    }
}

