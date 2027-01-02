/*
=============================================================================
MODULE: backend/events.js
VERSION: v5019-ECOM-REFUND-STATUS
BASE: v5009-FISCAL-V20.1 + alineacion con internalConfig v12.0-SSOT-FINAL
      y dataAccess v2.1-UNIFIED
RESPONSIBILITY: Wix-managed Velo backend events for Bookings V2 and
                eCommerce with exact-indexed queries, bounded execution
                and full idempotency.
STANDARDS: G10 ASCII Strict. Cero suppressAuth. Cero COLLECTIONS alias.

CAMBIOS v5019-ECOM-REFUND-STATUS:
  REF-01: reembolso desde los eventos Velo estables onOrderPaymentStatusUpdated y
          onOrderUpdated cuando el estado del pedido es PARTIALLY_REFUNDED o
          FULLY_REFUNDED; consulta autoritativa de transacciones, terminalidad,
          conciliacion de importes y guard de moneda canonica EUR.

CAMBIOS DE ALINEACION v5015-ALIGNED (respecto a v5009-FISCAL-V20.1):
  ALN-01: COLLECTIONS alias eliminado. Uso de BUSINESS_COLLECTIONS y
          OPERATIONAL_COLLECTIONS.
  ALN-02: WEBHOOK_EVENT permanece append-only como marcador de auditoria.
          WEBHOOK_CLAIM adquiere exclusividad antes de los efectos de dominio
          mediante _id SHA-256(eventType,eventId), lease y CAS owner/version.
          El marcador WEBHOOK_EVENT usa tambien identidad hash tipada.
  ALN-03: BOOKING_STATUS.CANCELED -> BOOKING_STATUS.CANCELED
          (enum Wix nativo correcto en v12.0).
  ALN-04: AEAT_INVOICE_TYPE -> TIPO_FACTURA.
  ALN-05: VAT_ACCRUAL_STATUS no existe en v12.0. Constante local
          VAT_ACCRUAL_DEVENGADO.
  ALN-06: PAYMENT_METHOD.ONLINE no existe en v12.0. Se sustituye por
          PAYMENT_METHOD.WIX_PAYMENTS (equivalente semantico para el
          ledger fiscal; el canal "ONLINE" se conserva en channelType).
  ALN-07: wixData.query/get/insert -> dalQuery/dalGet/dalInsert.
  ALN-08: .find({ suppressHooks: true }) retirado del query a CitasF2
          (dataAccess no expone suppressHooks; CitasF2 no tiene hook
          beforeRemove que interfiera en lectura).
  ALN-09: Correccion heredada: CORRECTION_REASON.NUMERO_SERIE (no existia
          en v5009; el enum real v12.0 solo tiene DESCUENTO_O_MARGEN,
          ELEMENTOS_SEGURIDAD, CAMBIOS_BASE_IMPONIBLE, CUOTA_ERRONEA,
          EXENTA_NO_SUJETA_REPETIDA, SIMPLIFICADA_REPETIDA, OTRAS).
          Se usa CORRECTION_REASON.OTRAS.
  FISCAL-ORDER-01: El importe explicito de pedido, incluido 0, prevalece
          sobre el precio unitario. Si falta, se usan importes de linea
          despues de descuentos antes de recurrir al precio unitario.

REFUND-01 (P1): deduplicacion fiscal por REFUND-{orderId}-{refundId}; valida
  reutilizacion de refundId, acumulado contra el importe original y lectura
  paginada con fallo cerrado. La base y cuota de IVA se prorratean en reembolsos
  parciales y el ultimo reembolso aplica el residual para cuadrar el original.
  Los efectos de restock nativos son responsabilidad de Wix; el handler solo registra la rectificacion fiscal.

FIXES APLICADOS v5009-FISCAL-V20.1 (heredados):
  - V20-01..V20-06.
FIXES APLICADOS v5009-FISCAL (heredados):
  - CONSOL-04..08, E-01..E-03, FIX-55..59.
=============================================================================
*/

import { orders, orderTransactions } from "@wix/ecom";
import { bookings, extendedBookings } from "@wix/bookings";
import { auth } from "@wix/essentials";
import { resolveCompletedRefunds } from "backend/refundTransactions";
import { DUAL_RESCHEDULE_STATUS } from "backend/booking/dualRescheduleJournal";
import { getFiscalIssuerConfig } from "backend/secretAccess";
import { runWithWebhookEventClaim, getWebhookEventClaimId } from "backend/webhookEventClaims";
import { _invalidateCachesInternal } from "backend/reservas.web.js";

import {
    query as dalQuery,
    getItem as dalGet,
    insertItem as dalInsert,
    updateItem as dalUpdate,
} from "backend/dataAccess";

import {
    makeTraceId,
    _executeWithRetry,
    _normalizeIdPart,
    _safeTrim,
    _looksLikeGuid,
    parseFiniteNumber,
    toMinorUnitsExact,
    getMadridLocalStringNoZ,
    _toDateSafe,
    withTimeout,
} from "public/mmUtils";

import {
    BUSINESS_COLLECTIONS,
    OPERATIONAL_COLLECTIONS,
    CONTROL_TYPE,
    CONTROL_STATUS,
    WIX_CATALOG_APP_IDS,
    MOVEMENT_TYPE,
    PAYMENT_METHOD,
    BOOKING_STATUS,
    PAYMENT_STATUS,
    BOOKING_TYPE,
    normalizeBookingType,
    CHANNEL_TYPE,
    BOOKING_FIELDS,
    SDK_CONFIG,
    TIPO_FACTURA,
    CORRECTION_REASON,
    FISCAL_ROLE,
    EVENT_TYPE,
} from "backend/internalConfig";

import { logger } from "backend/logger";
import { normalizeError, _updateCitaSafe, _persistBooking, cancelBookingElevated } from "backend/booking/bookingCore";
import { queueFiscalRecovery, updateCajaActualFromMovement } from "backend/cajas.web";
import { registrarEventoEconomico } from "backend/eventLog";
import { resolveOrderLedgerAmount, resolveOrderFiscalTaxData } from "backend/fiscalOrderData";

import { logAuditEventWithTimeout, notifyOperationalAlert } from "backend/audit";
import {
    readControlPayload,
    readInvoiceNumber,
    readInvoiceIssueDate,
    readTaxBase,
    readTaxAmount,
    readRecipientTaxId,
    readMovementField,
} from "backend/data";
import { listStaff } from "backend/staff";

const log = logger;
const queryExtendedBookingsElevated = auth.elevate(extendedBookings.queryExtendedBookings);
const getNativeBookingElevated = auth.elevate(bookings.getBooking);
const getOrderElevated = auth.elevate(orders.getOrder);
const listTransactionsForSingleOrderElevated = auth.elevate(orderTransactions.listTransactionsForSingleOrder);
const READER_V2_PAGE_LIMIT = 100;
const READER_V2_MAX_PAGES = 5;

// ============================================================================
// CONSTANTES (ALN-01, ALN-05, ALN-06)
// ============================================================================

const CITAS_COL = BUSINESS_COLLECTIONS.CITAS_F2;
const MOVIMIENTOS_CAJA_COL = BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA;
const CONTROL_OPERATIVO_COL = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;

// ALN-05: VAT_ACCRUAL_STATUS no existe en internalConfig v12.0.
const VAT_ACCRUAL_DEVENGADO = "DEVENGADO";

// ALN-06: PAYMENT_METHOD.ONLINE no existe. WIX_PAYMENTS es el canonico
// para el ledger fiscal. El canal "ONLINE" se conserva en channelType.
const LEDGER_PAYMENT_METHOD_ONLINE = PAYMENT_METHOD.WIX_PAYMENTS;

const WEBHOOK_RETRIES = SDK_CONFIG.EVENTS.RETRY_ATTEMPTS;
const WEBHOOK_RETRY_DELAY_MS =
    SDK_CONFIG.EVENTS.RETRY_BASE_BACKOFF_MS;
const API_TIMEOUT_MS = SDK_CONFIG.TIMEOUTS.WEBHOOK_MS;

const EVENT_TTL_HOURS = 72;

const STRONG_READ = Object.freeze({ consistencyMode: "strong" });

// ============================================================================
// WIX-MANAGED BACKEND EVENTS
// ============================================================================

/*
 * Wix Editor Classic Velo event handlers receive the platform-delivered event object.
 * Wix verifies and decodes the signed delivery before invoking this handler.
 * This module does not expose an HTTP webhook endpoint and accepts no raw JWT.
 */
function _readWixBackendEvent(event, expectedEventType) {
    if (!event || typeof event !== "object" || Array.isArray(event)) {
        log.warn("WIX_EVENT_OBJECT_REQUIRED", { expectedEventType });
        return null;
    }
    return event;
}

// Wix-managed eCommerce backend events expose the order as data.order or entity.
// Keep this normalizer limited to platform-delivered Velo event objects; external
// HTTP webhook envelopes are a separate trust boundary and are not accepted here.
function _getNativeWixOrder(event) {
    const candidates = [event?.data?.order, event?.entity, event?.order];
    return candidates.find((candidate) =>
        candidate && typeof candidate === "object" && !Array.isArray(candidate)
    ) || null;
}

function _normalizeBookingIds(value) {
    const values = Array.isArray(value) ? value : String(value || "").split(",");
    return Array.from(
        new Set(values.map((id) => String(id || "").trim()).filter(Boolean))
    );
}

function _getBookingLineAmountMap(order) {
    const amounts = Object.create(null);
    const ambiguousIds = new Set();
    const lineItems = Array.isArray(order?.lineItems) ? order.lineItems : [];
    for (const item of lineItems) {
        if (item?.catalogReference?.appId !== WIX_CATALOG_APP_IDS.BOOKINGS) continue;
        const bookingId = _safeTrim(item?.catalogReference?.catalogItemId);
        const amount = parseFiniteNumber(item?.totalPriceAfterTax?.amount) ?? Number.NaN;
        if (!bookingId || !Number.isFinite(amount) || amount < 0) continue;
        if (Object.prototype.hasOwnProperty.call(amounts, bookingId)) {
            delete amounts[bookingId];
            ambiguousIds.add(bookingId);
            continue;
        }
        if (!ambiguousIds.has(bookingId)) amounts[bookingId] = amount;
    }
    return amounts;
}

async function _expandBookingIdsWithPair(bookingIds) {
    const directIds = _normalizeBookingIds(bookingIds);
    const pairTokens = new Set();

    const directRows = await Promise.all(
        directIds.map(async (bookingId) => {
            const result = await dalQuery(CITAS_COL)
                .eq(BOOKING_FIELDS.BOOKING_ID, bookingId)
                .limit(1)
                .find(STRONG_READ);
            return (result && result.items && result.items[0]) || null;
        })
    );

    for (const cita of directRows) {
        const pairToken = _safeTrim(
            cita && (cita[BOOKING_FIELDS.PAIR_TOKEN] ||
                (cita.meta && cita.meta.pairToken))
        );
        if (pairToken) pairTokens.add(pairToken);
    }

    const pairedRows = await Promise.all(
        Array.from(pairTokens).map(async (pairToken) => {
            const result = await dalQuery(CITAS_COL)
                .eq(BOOKING_FIELDS.PAIR_TOKEN, pairToken)
                .limit(10)
                .find(STRONG_READ);
            return (result && result.items) || [];
        })
    );

    const allIds = new Set(directIds);
    for (const rows of pairedRows) {
        for (const cita of rows) {
            const bookingId = _safeTrim(
                cita && (cita[BOOKING_FIELDS.BOOKING_ID] || cita.bookingId)
            );
            if (bookingId) allIds.add(bookingId);
        }
    }

    return {
        directIds,
        allIds: Array.from(allIds),
    };
}

// ============================================================================
// EMISOR FISCAL CACHE
// ============================================================================

async function _getEmisorFiscal() {
    const { issuer } = await getFiscalIssuerConfig("wix-event-fiscal-issuer");
    return Object.freeze({
        nifEmisor: issuer.taxId,
        issuerLegalName: issuer.legalName,
    });
}

// ============================================================================
// EVENT STRUCTURE VALIDATION
// ============================================================================

/**
 * Normalize the Wix Bookings V2 Velo/SDK backend event contract.
 * Wix invokes backend/events.js handlers with event.metadata + event.entity.
 * REST webhook JWT envelopes belong to a separate HTTP webhook receiver and
 * are deliberately not accepted here as unverified plain objects.
 */
function _normalizeBookingsEvent(event) {
    // Wix Editor Velo backend events use metadata + data.booking.
    // SDK event handlers use metadata + entity; retain entity as a compatible
    // shape, but do not confuse REST webhook actionEvent envelopes with Velo events.
    const booking = event?.data?.booking || event?.entity || {};
    const bookingId = _safeTrim(booking?.id || booking?._id || "");
    return {
        eventId: _safeTrim(event?.metadata?.id || ""),
        bookingId,
        booking: bookingId
            ? { ...booking, id: bookingId }
            : booking,
    };
}

/**
 * Native Bookings mutations can originate outside the custom TPV, including
 * Wix mobile. Retire availability cache rows for both the prior and new slot.
 */
function _bookingAvailabilityCacheContext(source) {
    const booking = source || {};
    const slot = booking?.bookedEntity?.slot || booking?.slot || {};
    const serviceId = _safeTrim(slot?.serviceId || booking?.serviceId || "");
    const resourceId = _safeTrim(
        slot?.resource?._id || slot?.resource?.id ||
        booking?.resourceId || booking?.resource?._id || booking?.resource?.id || ""
    );
    const startRaw = booking?.startDate || slot?.startDate || booking?.slotStart || null;
    const startDate = _toDateSafe(startRaw);
    const localStart = startDate ? getMadridLocalStringNoZ(startDate) : "";
    const dateYmd = localStart
        ? localStart.slice(0, 10)
        : _safeTrim(booking?.dateYmd || "");
    return { serviceId, resourceId, dateYmd };
}

async function _invalidateBookingAvailabilityCaches(sources, traceId) {
    const unique = new Map();
    for (const source of (Array.isArray(sources) ? sources : [sources])) {
        const context = _bookingAvailabilityCacheContext(source);
        if (!_looksLikeGuid(context.serviceId) || !/^\d{4}-\d{2}-\d{2}$/.test(context.dateYmd)) {
            continue;
        }
        const key = [context.serviceId, context.dateYmd, context.resourceId].join("|");
        unique.set(key, context);
    }
    if (unique.size === 0) {
        log.warn("BOOKING_CACHE_INVALIDATION_SKIPPED_CONTEXT_MISSING", { traceId });
        return { invalidated: 0, skipped: true };
    }
    for (const context of unique.values()) {
        const result = await _invalidateCachesInternal(
            context.serviceId,
            context.dateYmd,
            context.resourceId || "",
            traceId
        );
        if (result?.ok !== true) {
            const error = new Error("BOOKING_CACHE_INVALIDATION_FAILED");
            error.code = "BOOKING_CACHE_INVALIDATION_FAILED";
            throw error;
        }
    }
    return { invalidated: unique.size };
}

// ============================================================================
// IDEMPOTENCY (ALN-02: ControlOperativo con controlType=WEBHOOK_EVENT)
// ============================================================================

async function isEventProcessed(eventId, eventType) {
    if (!eventId) return false;
    const normalizedId = _normalizeIdPart(String(eventId), 100);
    const claimId = eventType
        ? await getWebhookEventClaimId(eventId, eventType)
        : null;
    const webhookKeys = claimId
        ? [`WEBHOOK_${claimId.slice(4)}`, `WEBHOOK_${normalizedId}`]
        : [`WEBHOOK_${normalizedId}`];

    for (const webhookKey of webhookKeys) {
        const existing = await dalQuery(CONTROL_OPERATIVO_COL)
            .eq("controlType", CONTROL_TYPE.WEBHOOK_EVENT)
            .eq("dedupeKey", webhookKey)
            .limit(1)
            .find(STRONG_READ);
        if (existing?.items?.length) return true;
    }
    return false;
}

async function isOrderCreatedReconciled(orderId) {
    if (!_looksLikeGuid(orderId)) return false;
    const existing = await dalQuery(CONTROL_OPERATIVO_COL)
        .eq("controlType", CONTROL_TYPE.WEBHOOK_EVENT)
        .eq("orderId", orderId)
        .eq("status", CONTROL_STATUS.COMPLETED)
        .limit(5)
        .find(STRONG_READ);
    return (existing?.items || []).some((row) =>
        row?.payload?.eventType === "ORDER_CREATED_RECONCILED"
    );
}

async function markEventAsProcessed(eventId, eventType, traceId, metadata = {}) {
    if (!eventId || !eventType) return;
    const claimId = await getWebhookEventClaimId(eventId, eventType);
    const webhookKey = `WEBHOOK_${claimId.slice(4)}`;
    const markerId = "WHE_" + claimId.slice(4);
    const processedAt = new Date();
    const expiresAt = new Date(Date.now() + EVENT_TTL_HOURS * 3600 * 1000);

    try {
        await dalInsert(CONTROL_OPERATIVO_COL, {
            _id: markerId,
            controlType: CONTROL_TYPE.WEBHOOK_EVENT,
            serviceId: _looksLikeGuid(metadata?.serviceId) ? _safeTrim(metadata.serviceId) : undefined,
            dedupeKey: webhookKey,
            eventId: String(eventId),
            eventType: String(eventType),
            status: CONTROL_STATUS.COMPLETED,
            processedAt,
            expiresAt,
            payload: {
                eventType,
                traceId,
                processedAt: processedAt.toISOString(),
                metadata,
            },
            traceId: _safeTrim(traceId) || makeTraceId("webhook"),
            _createdDate: new Date(),
        });
        log.debug("EVENT_MARKED_PROCESSED", { eventId, eventType });
        return true;
    } catch (err) {
        const existing = await dalGet(CONTROL_OPERATIVO_COL, markerId, STRONG_READ);
        if (
            existing?.controlType === CONTROL_TYPE.WEBHOOK_EVENT &&
            existing?.dedupeKey === webhookKey
        ) {
            log.debug("EVENT_INSERT_CONFLICT_CONFIRMED", { eventId, eventType });
            return true;
        }
        throw err;
    }
}

function _handleError(error, context, traceId) {
    const normalized = normalizeError(error);
    log.error(`Error in ${context}`, { error: normalized.message, traceId });
    return { code: normalized.code, message: normalized.message };
}

// ============================================================================
// EXTRACCION FISCAL DEL PEDIDO
// ============================================================================

function _extractFiscalDataFromOrder(order) {
    if (!order || typeof order !== "object") {
        return {
            // SSOT-KEYFIELD (Matriz MovimientosCaja, Apartado 2): nifDestinatario
            // es la clave canonica AEAT; cero aliases internos en src/.
            nifDestinatario: null,
            recipientLegalName: null,
            recipientAddress: null,
            isB2B: false,
            irpfWithholdingRate: 0,
            withholdingBase: 0,
            irpfWithholdingAmount: 0,
            bankReconciliationReference: null,
            fiscalRole: FISCAL_ROLE.EMISOR,
        };
    }

    const billingInfo = order.billingInfo || order.buyerInfo || {};
    const billingAddress =
        billingInfo.address || billingInfo.billingAddress || {};

    const vatId = _safeTrim(
        billingInfo.vatId ||
            billingInfo.taxId ||
            billingAddress.vatId ||
            ""
    ).toUpperCase();

    const companyName = _safeTrim(
        billingInfo.company ||
            billingAddress.company ||
            billingAddress.companyName ||
            ""
    ).toUpperCase();

    const isB2B = Boolean(vatId || companyName);

    const recipientAddress =
        billingAddress && Object.keys(billingAddress).length > 0
            ? {
                  pais: _safeTrim(billingAddress.country) || "ES",
                  calle: _safeTrim(
                      billingAddress.streetAddress ||
                          billingAddress.addressLine ||
                          billingAddress.addressLine1 ||
                          ""
                  ),
                  cp: _safeTrim(
                      billingAddress.postalCode ||
                          billingAddress.zipCode ||
                          ""
                  ),
                  municipio: _safeTrim(
                      billingAddress.city || billingAddress.town || ""
                  ),
                  provincia: _safeTrim(
                      billingAddress.subdivision ||
                          billingAddress.state ||
                          billingAddress.province ||
                          ""
                  ),
              }
            : null;

    // Wix Orders does not expose a standard IRPF-retention field. Do not
    // infer withholding base from subtotal or deprecated taxSummary.
    const withholdingAmount = 0;
    const withholdingBase = 0;

    const bankReconciliationReference =
        _safeTrim(
            order.paymentDetails?.transactionId ||
                order.paymentDetails?.gatewayTransactionId ||
                order.transactionId ||
                ""
        ) || null;

    return {
        nifDestinatario: vatId || null,
        recipientLegalName: companyName || null,
        recipientAddress,
        isB2B,
        irpfWithholdingRate: 0,
        withholdingBase,
        irpfWithholdingAmount: withholdingAmount,
        bankReconciliationReference,
        fiscalRole: FISCAL_ROLE.EMISOR,
    };
}

// ============================================================================
/* Native Bookings -> CitasF2 projection.
 * Custom booking sagas write the richer row first. Native Wix Bookings
 * confirmations must also be represented when no saga row exists, without
 * replacing pairToken/meta if the webhook races a custom dual transaction.
 */
async function _resolveStaffResourceFromBookings(staffMemberId, traceId) {
    const id = _safeTrim(staffMemberId);
    if (!id || !_looksLikeGuid(id)) {
        return { ok: false, reason: "BOOKINGS_STAFF_MEMBER_ID_MISSING" };
    }

    const directory = await listStaff(traceId);
    const matches = directory.filter((staff) => staff.staffMemberId === id);
    if (matches.length === 0) {
        return { ok: false, reason: "BOOKINGS_STAFF_MEMBER_NOT_FOUND" };
    }
    if (matches.length !== 1) {
        return { ok: false, reason: "BOOKINGS_STAFF_MEMBER_AMBIGUOUS" };
    }

    const resourceId = _safeTrim(matches[0]?.resourceId || "");
    const scheduleId = _safeTrim(matches[0]?.eventsScheduleId || "");
    if (!_looksLikeGuid(resourceId)) {
        return { ok: false, reason: "BOOKINGS_STAFF_RESOURCE_ID_INVALID" };
    }
    if (!_looksLikeGuid(scheduleId)) {
        return { ok: false, reason: "BOOKINGS_STAFF_EVENTS_SCHEDULE_ID_INVALID" };
    }
    return { ok: true, resourceId, scheduleId };
}

async function _syncNativeBookingToCitas(booking, eventId, traceId, options = {}) {
    const targetBookingStatus = options.bookingStatus || BOOKING_STATUS.CONFIRMED;
    if (![BOOKING_STATUS.PENDING, BOOKING_STATUS.CONFIRMED].includes(targetBookingStatus)) {
        return { ok: false, reason: "NATIVE_BOOKING_PROJECTION_STATUS_INVALID" };
    }
    const bookingId = _safeTrim(booking?.id || booking?._id);
    const bookedEntity = booking?.bookedEntity || {};
    const slot = bookedEntity.slot || bookedEntity.item?.slot || {};
    const resource = slot.resource || {};
    const serviceId = _safeTrim(slot.serviceId || booking?.serviceId);
    let resourceId = _safeTrim(resource._id || resource.id || booking?.resource?._id || booking?.resource?.id);
    let scheduleId = _safeTrim(slot.scheduleId || resource.scheduleId || booking?.scheduleId);
    const staffMemberId = _safeTrim(booking?.staffMemberId || booking?.staff?.staffMemberId || "");
    const startDate = booking?.startDate || slot.startDate;
    const endDate = booking?.endDate || slot.endDate;

    if (!bookingId || !serviceId) {
        const missing = [];
        if (!bookingId) missing.push("bookingId");
        if (!serviceId) missing.push("serviceId");
        return { ok: false, reason: "NATIVE_BOOKING_MISSING_REQUIRED_FIELDS", missing };
    }

    // Order is intentional: custom booking sagas persist the complete CitasF2
    // row before Wix emits the confirmation webhook. Reconcile that row first;
    // do not reject a valid saga projection because the webhook snapshot omits
    // resource details that are already stored in CitasF2.
    const existing = await dalQuery(CITAS_COL)
        .eq(BOOKING_FIELDS.BOOKING_ID, bookingId)
        .limit(1)
        .find(STRONG_READ);

    if (existing?.items?.length) {
        const existingCita = existing.items[0];
        const existingResourceId = _safeTrim(existingCita?.resourceId || "");
        const existingScheduleId = _safeTrim(existingCita?.scheduleId || "");
        if (_looksLikeGuid(existingResourceId) && _looksLikeGuid(existingScheduleId)) {
            if (targetBookingStatus === BOOKING_STATUS.CONFIRMED) {
                await _updateCitaStatus(bookingId, BOOKING_STATUS.CONFIRMED, traceId);
            }
            return {
                ok: true,
                created: false,
                existing: true,
                bookingId,
                serviceId: _safeTrim(existingCita?.serviceId || serviceId),
            };
        }

        if ((!_looksLikeGuid(resourceId) || !_looksLikeGuid(scheduleId)) && staffMemberId) {
            const mapping = await _resolveStaffResourceFromBookings(staffMemberId, traceId);
            if (!mapping.ok) {
                return { ok: false, reason: mapping.reason, missing: ["resourceId", "scheduleId"] };
            }
            if (!_looksLikeGuid(resourceId)) resourceId = mapping.resourceId;
            if (!_looksLikeGuid(scheduleId)) scheduleId = mapping.scheduleId;
        }
        const resolvedResourceId = _looksLikeGuid(existingResourceId) ? existingResourceId : resourceId;
        const resolvedScheduleId = _looksLikeGuid(existingScheduleId) ? existingScheduleId : scheduleId;
        if (!_looksLikeGuid(resolvedResourceId) || !_looksLikeGuid(resolvedScheduleId)) {
            const missing = [];
            if (!_looksLikeGuid(resolvedResourceId)) missing.push("resourceId");
            if (!_looksLikeGuid(resolvedScheduleId)) missing.push("scheduleId");
            return { ok: false, reason: "NATIVE_BOOKING_MISSING_REQUIRED_FIELDS", missing };
        }
        await _updateCitaSafe(
            bookingId,
            (cita) => ({
                ...cita,
                resourceId: resolvedResourceId,
                scheduleId: resolvedScheduleId,
                ...(targetBookingStatus === BOOKING_STATUS.CONFIRMED
                    ? { [BOOKING_FIELDS.STATUS]: BOOKING_STATUS.CONFIRMED }
                    : {}),
            }),
            traceId,
            "events_reconcileExistingCitaResource"
        );
        return {
            ok: true,
            created: false,
            existing: true,
            bookingId,
            serviceId: _safeTrim(existingCita?.serviceId || serviceId),
        };
    }

    // New native projections prefer the canonical Wix slot resource. When it
    // is absent, use the explicit staff identity only through the active CMS
    // mapping; never infer a resource from a display name or a default staff.
    if ((!_looksLikeGuid(resourceId) || !_looksLikeGuid(scheduleId)) && staffMemberId) {
        const mapping = await _resolveStaffResourceFromBookings(staffMemberId, traceId);
        if (!mapping.ok) {
            return { ok: false, reason: mapping.reason, missing: ["resourceId", "scheduleId"] };
        }
        if (!_looksLikeGuid(resourceId)) resourceId = mapping.resourceId;
        if (!_looksLikeGuid(scheduleId)) scheduleId = mapping.scheduleId;
    }

    const missing = [];
    if (!_looksLikeGuid(resourceId)) missing.push("resourceId");
    if (!_looksLikeGuid(scheduleId)) missing.push("scheduleId");
    if (!startDate) missing.push("startDate");
    if (!endDate) missing.push("endDate");
    if (missing.length) {
        return { ok: false, reason: "NATIVE_BOOKING_MISSING_REQUIRED_FIELDS", missing };
    }

    const rawRevision = booking?.revision;
    const revision = rawRevision === undefined || rawRevision === null
        ? 1
        : parseFiniteNumber(rawRevision) ?? Number.NaN;
    if (!Number.isSafeInteger(revision) || revision <= 0) {
        return { ok: false, reason: "NATIVE_BOOKING_REVISION_INVALID" };
    }

    const selectedPaymentOption = _safeTrim(booking?.selectedPaymentOption || "UNDEFINED").toUpperCase();
    const rawPaymentStatus = _safeTrim(booking?.paymentStatus || "").toUpperCase();
    const validPaymentStatuses = Object.values(PAYMENT_STATUS);
    let paymentStatus = validPaymentStatuses.includes(rawPaymentStatus) ? rawPaymentStatus : "";
    if (!paymentStatus || paymentStatus === PAYMENT_STATUS.UNDEFINED) {
        paymentStatus = selectedPaymentOption === "ONLINE"
            ? PAYMENT_STATUS.PENDING_PAYMENT
            : PAYMENT_STATUS.NOT_PAID;
    }

    const amountCandidates = [
        booking?.totalAmount,
        booking?.priceDetails?.totalPrice?.value,
        booking?.priceDetails?.total?.amount,
        booking?.priceSummary?.total?.amount,
    ];
    const rawAmount = amountCandidates.find(value =>
        value !== undefined && value !== null && value !== ""
    );
    const parsedAmount = parseFiniteNumber(rawAmount) ?? Number.NaN;
    if (rawAmount !== undefined && (!Number.isFinite(parsedAmount) || parsedAmount < 0)) {
        return { ok: false, reason: "NATIVE_BOOKING_AMOUNT_INVALID" };
    }
    const hasExactAmount = rawAmount !== undefined && Number.isFinite(parsedAmount) && parsedAmount >= 0;

    const appointmentNotes = (Array.isArray(booking?.additionalFields) ? booking.additionalFields : [])
        .filter(field => /note|nota|observaci[oó]n|comentario|comment/i.test(_safeTrim(field?.label)))
        .map(field => ({
            label: _safeTrim(field?.label).slice(0, 120),
            value: _safeTrim(field?.value).slice(0, 2000),
        }))
        .filter(field => field.value);

    const meta = {
        source: "WIX_BOOKINGS_NATIVE",
        eventId: _safeTrim(eventId) || null,
        nativeBookingTitle: _safeTrim(bookedEntity.title || bookedEntity.titleTranslated || ""),
        nativeBookingStatus: _safeTrim(booking?.status || BOOKING_STATUS.CONFIRMED).toUpperCase(),
        selectedPaymentOption,
        channelType: selectedPaymentOption === "ONLINE" ? CHANNEL_TYPE.ONLINE : CHANNEL_TYPE.PRESENCIAL,
        contactId: _safeTrim(booking?.contactDetails?.contactId || "") || null,
        amountSource: hasExactAmount ? "NATIVE_BOOKING_SNAPSHOT" : "NOT_EXPOSED_BY_BOOKINGS",
        amountReconciliationRequired: !hasExactAmount,
        nativePhasePairUnknown: true,
        staffMemberId: staffMemberId || null,
        resourceIdSource: _looksLikeGuid(_safeTrim(resource._id || resource.id || booking?.resource?._id || booking?.resource?.id || ""))
            ? "BOOKINGS_SLOT_RESOURCE"
            : (staffMemberId ? "BOOKINGS_STAFF_DIRECTORY" : "UNRESOLVED"),
    };
    const internalBusinessNote = _safeTrim(booking?.internalBusinessNote || "").slice(0, 200);
    const formSubmissionId = _safeTrim(booking?.formSubmissionId || "");
    if (internalBusinessNote) meta.appointmentNote = internalBusinessNote;
    else if (appointmentNotes.length) {
        meta.appointmentNote = appointmentNotes
            .map(field => field.label ? field.label + ": " + field.value : field.value)
            .join(" | ")
            .slice(0, 200);
    }
    if (appointmentNotes.length) meta.appointmentNotes = appointmentNotes;
    if (formSubmissionId) meta.formSubmissionId = formSubmissionId;

    const write = await _persistBooking({
        bookingId,
        revision,
        serviceId,
        scheduleId,
        resourceId,
        startDate,
        endDate,
        bookingType: BOOKING_TYPE.SIMPLE,
        bookingStatus: targetBookingStatus,
        paymentStatus,
        totalAmount: hasExactAmount ? parsedAmount : 0,
        contactDetails: booking?.contactDetails || {},
        meta,
        traceId,
        insertOnly: true,
    }, traceId);

    // If the custom saga inserted the richer row between our read and write,
    // insertOnly leaves it untouched. Refresh only its confirmed status.
    if (!write?.created && targetBookingStatus === BOOKING_STATUS.CONFIRMED) {
        await _updateCitaStatus(bookingId, BOOKING_STATUS.CONFIRMED, traceId);
    }
    return { ok: true, created: Boolean(write?.created), existing: !write?.created, bookingId, serviceId };
}

export async function reconcileConfirmedNativeBookingProjectionInternal(
    booking,
    traceId = makeTraceId("booking-projection-reconcile")
) {
    const bookingId = _safeTrim(booking?.id || booking?._id);
    if (!_looksLikeGuid(bookingId)) {
        return { ok: false, reason: "NATIVE_BOOKING_ID_INVALID", missing: ["bookingId"] };
    }
    if (_safeTrim(booking?.status).toUpperCase() !== BOOKING_STATUS.CONFIRMED) {
        return { ok: false, reason: "NATIVE_BOOKING_NOT_CONFIRMED", missing: ["status"] };
    }
    const paymentStatus = _safeTrim(booking?.paymentStatus).toUpperCase();
    if ([PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_PAID, PAYMENT_STATUS.REFUNDED, PAYMENT_STATUS.PARTIALLY_REFUNDED].includes(paymentStatus)) {
        return { ok: false, reason: "NATIVE_BOOKING_PAYMENT_REQUIRES_LEDGER_RECONCILIATION", missing: ["financialLedger"] };
    }

    const eventId = `BOOKING_CONFIRMED_RECONCILED_${bookingId}`;
    const syncResult = await _syncNativeBookingToCitas(booking, eventId, traceId);
    if (!syncResult?.ok) return syncResult;

    const amountCandidates = [
        booking?.totalAmount,
        booking?.priceDetails?.totalPrice?.value,
        booking?.priceDetails?.total?.amount,
        booking?.priceSummary?.total?.amount,
    ];
    const rawAmount = amountCandidates.find((value) =>
        value !== undefined && value !== null && value !== ""
    );
    const parsedAmount = parseFiniteNumber(rawAmount) ?? Number.NaN;
    const amountReconciliationRequired = rawAmount === undefined ||
        !Number.isFinite(parsedAmount) || parsedAmount < 0;

    const reconciliationDedupeKey = `WEBHOOK_${_normalizeIdPart(eventId, 100)}`;
    const existingReconciliationMarker = await dalQuery(CONTROL_OPERATIVO_COL)
        .eq("controlType", CONTROL_TYPE.WEBHOOK_EVENT)
        .eq("dedupeKey", reconciliationDedupeKey)
        .limit(1)
        .find(STRONG_READ);
    if (!(existingReconciliationMarker?.items || []).length) {
        await markEventAsProcessed(eventId, "BOOKING_CONFIRMED_RECONCILED", traceId, {
            bookingId,
            serviceId: syncResult.serviceId,
            ledgerCreated: syncResult.created,
            ledgerSource: "WIX_BOOKINGS_NATIVE_RECONCILIATION",
            amountReconciliationRequired,
        });
    }
    return {
        ok: true,
        created: Boolean(syncResult.created),
        existing: Boolean(syncResult.existing),
        bookingId,
        serviceId: syncResult.serviceId,
        amountReconciliationRequired,
    };
}

// ============================================================================
// CITA STATUS UPDATES
// ============================================================================

async function _updateCitaStatus(bookingId, newStatus, traceId) {
    return _updateCitaSafe(
        bookingId,
        (cita) => {
            if (
                String(cita[BOOKING_FIELDS.STATUS] || "").toUpperCase() ===
                String(newStatus || "").toUpperCase()
            ) {
                return null;
            }
            return {
                ...cita,
                [BOOKING_FIELDS.STATUS]: String(
                    newStatus || BOOKING_STATUS.CONFIRMED
                ).toUpperCase(),
            };
        },
        traceId,
        "events_updateCitaEstado"
    );
}

async function _readNativeBooking(bookingId) {
    const response = await withTimeout(
        () => getNativeBookingElevated(bookingId),
        API_TIMEOUT_MS,
        "events:getNativeBooking"
    );
    const booking = response?.booking || response?.data?.booking || response?.data || response;
    if (_safeTrim(booking?.id || booking?._id) !== bookingId) {
        throw new Error("NATIVE_BOOKING_IDENTITY_MISMATCH");
    }
    return booking;
}

async function _cancelNativeBookingWithoutNotifications(bookingId, traceId) {
    const current = await _readNativeBooking(bookingId);
    if (_safeTrim(current.status).toUpperCase() !== BOOKING_STATUS.CANCELED) {
        const revision = _safeTrim(current.revision);
        if (!revision) throw new Error("NATIVE_BOOKING_REVISION_MISSING");
        await withTimeout(
            () => cancelBookingElevated(bookingId, {
                revision,
                participantNotification: { notifyParticipants: false },
                flowControlSettings: { ignoreCancellationPolicy: true },
            }),
            API_TIMEOUT_MS,
            "events:cancelDualBooking"
        );
    }
    const verified = await _readNativeBooking(bookingId);
    if (_safeTrim(verified.status).toUpperCase() !== BOOKING_STATUS.CANCELED) {
        throw new Error("NATIVE_BOOKING_CANCELLATION_UNVERIFIED");
    }
    const projection = await _updateCitaStatus(bookingId, BOOKING_STATUS.CANCELED, traceId);
    if (!projection?.updated && projection?.reason !== "NO_CHANGE") {
        throw new Error("CITASF2_CANCEL_SYNC_FAILED:" + (projection?.reason || "UNKNOWN"));
    }
    return { bookingId, status: BOOKING_STATUS.CANCELED };
}

async function _flagDualF2NativeLifecycleReview(bookingIds, traceId) {
    const { allIds } = await _expandBookingIdsWithPair(bookingIds);
    for (const bookingId of allIds) {
        const citaResult = await dalQuery(CITAS_COL)
            .eq(BOOKING_FIELDS.BOOKING_ID, bookingId)
            .limit(1)
            .find(STRONG_READ);
        const cita = citaResult?.items?.[0];
        if (!cita || normalizeBookingType(cita.bookingType) !== BOOKING_TYPE.DUAL_F2) continue;

        let nativeStatus = "UNKNOWN";
        let nativePaymentStatus = "UNKNOWN";
        let nativeReadError = null;
        try {
            const native = await _readNativeBooking(bookingId);
            nativeStatus = _safeTrim(native?.status).toUpperCase() || "UNKNOWN";
            nativePaymentStatus = _safeTrim(native?.paymentStatus).toUpperCase() || "UNKNOWN";
        } catch (error) {
            nativeReadError = String(error?.code || error?.message || "NATIVE_BOOKING_READ_FAILED").slice(0, 120);
        }

        if (nativeStatus === BOOKING_STATUS.CONFIRMED) continue;

        // Wix explicitly prohibits the confirmation APIs in an eCommerce checkout.
        // F2 is not an order line, so its native lifecycle must be proven separately.
        const alert = await notifyOperationalAlert({
            alertType: "DUAL_F2_NATIVE_LIFECYCLE_REVIEW_REQUIRED",
            severity: "CRITICAL",
            message: "F1 payment was recorded, but the linked free F2 is not natively confirmed. Automatic confirmation is blocked because Wix prohibits Bookings confirmation APIs in an eCommerce checkout flow.",
            data: {
                bookingId,
                nativeStatus,
                nativePaymentStatus,
                nativeReadError,
                reasonCode: "ECOMMERCE_CHECKOUT_CONFIRMATION_API_RESTRICTED",
                automaticConfirmation: false,
            },
            traceId,
            entityId: bookingId,
            source: "backend/events.js",
            dedupeKey: "DUAL_F2_NATIVE_LIFECYCLE_" + bookingId,
        });
        if (alert?.failed) throw new Error("DUAL_F2_NATIVE_LIFECYCLE_ALERT_PERSISTENCE_FAILED");
    }
}

// Canonical booking/payment identifiers live on CitasF2 root keyfields.
// Keep legacy metadata readable at read boundaries; canonical writers must never recreate duplicates.
function _withoutCanonicalCitaMeta(rawMeta) {
    const meta = rawMeta && typeof rawMeta === "object" && !Array.isArray(rawMeta)
        ? { ...rawMeta }
        : {};
    for (const key of ["bookingStatus", "paymentStatus", "orderId", "cashMovementId"]) {
        delete meta[key];
    }
    return meta;
}

async function _markCitasRefundedByBookingIds(
    bookingIds,
    orderId,
    refundId,
    fullyRefunded,
    traceId,
    fiscalLedgerStatus = "RECORDED",
    amountByBookingId = {}
) {
    const { directIds, allIds: ids } = await _expandBookingIdsWithPair(bookingIds);
    if (fullyRefunded) {
        for (const bookingId of ids) {
            await _cancelNativeBookingWithoutNotifications(bookingId, traceId);
        }
    }
    const results = await Promise.allSettled(
        ids.map((bookingId) =>
            _updateCitaSafe(
                bookingId,
                (cita) => {
                    const meta = _withoutCanonicalCitaMeta(cita.meta);
                    const isFreeDualF2 = normalizeBookingType(cita.bookingType) === BOOKING_TYPE.DUAL_F2;
                    const paymentState = isFreeDualF2
                        ? PAYMENT_STATUS.EXEMPT
                        : fullyRefunded
                            ? PAYMENT_STATUS.REFUNDED
                            : PAYMENT_STATUS.PARTIALLY_REFUNDED;
                    const alreadyRefunded = String(
                        cita[BOOKING_FIELDS.PAYMENT_STATUS] || ""
                    ).toUpperCase() === paymentState;
                    const rawLineAmount = directIds.includes(bookingId)
                        ? amountByBookingId?.[bookingId]
                        : null;
                    const lineAmountCents = rawLineAmount == null
                        ? null
                        : toMinorUnitsExact(rawLineAmount, 2, true);
                    const currentAmountCents = cita.totalAmount == null
                        ? null
                        : toMinorUnitsExact(cita.totalAmount, 2, true);
                    const amountNeedsUpdate = lineAmountCents !== null &&
                        currentAmountCents !== lineAmountCents;
                    if (alreadyRefunded &&
                        meta.fiscalLedgerStatus === fiscalLedgerStatus &&
                        (!refundId || meta.refundId === refundId) &&
                        !amountNeedsUpdate) return null;
                    return {
                        ...cita,
                        ...(amountNeedsUpdate ? { totalAmount: lineAmountCents / 100 } : {}),
                        ...(fullyRefunded
                            ? { [BOOKING_FIELDS.STATUS]: BOOKING_STATUS.CANCELED }
                            : {}),
                        [BOOKING_FIELDS.PAYMENT_STATUS]: paymentState,
                        [BOOKING_FIELDS.ORDER_ID]: orderId || null,
                        meta: {
                            ...meta,
                            refundId: refundId || meta.refundId || null,
                            fechaReembolso: meta.fechaReembolso || new Date(),
                            fiscalLedgerStatus,
                            fiscalLedgerUpdatedAt: new Date(),
                        },
                    };
                },
                traceId,
                "events_markRefunded"
            )
        )
    );

    const failures = results.filter((r) => r.status === "rejected");
    if (failures.length > 0) {
        log.warn("Some citas failed to update refund status", {
            traceId,
            orderId,
            totalIds: ids.length,
            failedCount: failures.length,
        });
    }
    return {
        totalIds: ids.length,
        updatedCount: ids.length - failures.length,
        failedCount: failures.length,
    };
}

async function _markCitasPaidByBookingIds(
    bookingIds,
    orderId,
    traceId,
    fiscalLedgerStatus = "RECORDED",
    amountByBookingId = {}
) {
    const { directIds, allIds: ids } = await _expandBookingIdsWithPair(bookingIds);
    const results = await Promise.allSettled(
        ids.map((bookingId) =>
            _updateCitaSafe(
                bookingId,
                (cita) => {
                    const legacyMeta = cita.meta || {};
                    const meta = _withoutCanonicalCitaMeta(legacyMeta);
                    const isFreeDualF2 = normalizeBookingType(cita.bookingType) === BOOKING_TYPE.DUAL_F2;
                    const paymentState = isFreeDualF2 ? PAYMENT_STATUS.EXEMPT : PAYMENT_STATUS.PAID;
                    const alreadyPaid =
                        String(
                            cita[BOOKING_FIELDS.PAYMENT_STATUS] || legacyMeta.paymentStatus || ""
                        ).toUpperCase() === paymentState;
                    const rawLineAmount = directIds.includes(bookingId)
                        ? amountByBookingId?.[bookingId]
                        : null;
                    const lineAmountCents = rawLineAmount == null
                        ? null
                        : toMinorUnitsExact(rawLineAmount, 2, true);
                    const currentAmountCents = cita.totalAmount == null
                        ? null
                        : toMinorUnitsExact(cita.totalAmount, 2, true);
                    const amountNeedsUpdate = lineAmountCents !== null &&
                        currentAmountCents !== lineAmountCents;
                    if (alreadyPaid &&
                        meta.fiscalLedgerStatus === fiscalLedgerStatus &&
                        !amountNeedsUpdate) return null;
                    return {
                        ...cita,
                        ...(amountNeedsUpdate ? { totalAmount: lineAmountCents / 100 } : {}),
                        // Wix Orders is the payment authority. Fiscal/SIF write
                        // status is a separate projection in meta and cannot
                        // downgrade an actually paid booking to PENDING_LEDGER.
                        [BOOKING_FIELDS.PAYMENT_STATUS]: paymentState,
                        [BOOKING_FIELDS.ORDER_ID]: orderId || null,
                        meta: {
                            ...meta,
                            fechaConfirmacionPago: meta.fechaConfirmacionPago || new Date(),
                            fiscalLedgerStatus,
                            fiscalLedgerUpdatedAt: new Date(),
                        },
                    };
                },
                traceId,
                "events_markPaid"
            )
        )
    );

    const failures = results.filter((r) => r.status === "rejected");
    if (failures.length > 0) {
        log.warn("Some citas failed to update payment status", {
            traceId,
            orderId,
            totalIds: ids.length,
            failedCount: failures.length,
        });
    } else {
        await _flagDualF2NativeLifecycleReview(directIds, traceId);
    }
    return {
        totalIds: ids.length,
        updatedCount: ids.length - failures.length,
        failedCount: failures.length,
    };
}

async function _markCitasPartiallyPaidByBookingIds(
    bookingIds,
    orderId,
    traceId,
    paidAmountMinor,
    balanceDueMinor
) {
    const { allIds: ids } = await _expandBookingIdsWithPair(bookingIds);
    const results = await Promise.allSettled(
        ids.map((bookingId) =>
            _updateCitaSafe(
                bookingId,
                (cita) => {
                    const legacyMeta = cita.meta || {};
                    const meta = _withoutCanonicalCitaMeta(legacyMeta);
                    const isFreeDualF2 = normalizeBookingType(cita.bookingType) === BOOKING_TYPE.DUAL_F2;
                    const existingOrderId = _safeTrim(
                        cita?.[BOOKING_FIELDS.ORDER_ID] || legacyMeta.orderId || ""
                    );
                    const currentPaymentStatus = _safeTrim(
                        cita?.[BOOKING_FIELDS.PAYMENT_STATUS] || legacyMeta.paymentStatus || ""
                    ).toUpperCase();

                    if (existingOrderId && existingOrderId !== orderId) {
                        throw new Error("BOOKING_PARTIAL_PAYMENT_ORDER_CONFLICT");
                    }
                    if ([PAYMENT_STATUS.REFUNDED, PAYMENT_STATUS.PARTIALLY_REFUNDED].includes(currentPaymentStatus)) {
                        throw new Error("BOOKING_PARTIAL_PAYMENT_TERMINAL_STATE_CONFLICT");
                    }

                    if (isFreeDualF2) {
                        if (currentPaymentStatus === PAYMENT_STATUS.PAID) {
                            if (existingOrderId === orderId) return null;
                            throw new Error("BOOKING_PARTIAL_PAYMENT_PAID_ORDER_CONFLICT");
                        }
                        if (currentPaymentStatus === PAYMENT_STATUS.EXEMPT && existingOrderId === orderId) return null;
                        return {
                            ...cita,
                            [BOOKING_FIELDS.PAYMENT_STATUS]: PAYMENT_STATUS.EXEMPT,
                            [BOOKING_FIELDS.ORDER_ID]: orderId,
                        };
                    }

                    // Webhook delivery may be out of order. Never downgrade a
                    // booking already verified as fully paid for this order.
                    if (currentPaymentStatus === PAYMENT_STATUS.PAID) {
                        if (existingOrderId === orderId) return null;
                        throw new Error("BOOKING_PARTIAL_PAYMENT_PAID_ORDER_CONFLICT");
                    }
                    if (currentPaymentStatus === PAYMENT_STATUS.EXEMPT) {
                        throw new Error("BOOKING_PARTIAL_PAYMENT_UNEXPECTED_EXEMPT_STATE");
                    }

                    // Keep the canonical Citas service amount unchanged.
                    // Wix Order totals (used for the balance) may include tax.
                    return {
                        ...cita,
                        [BOOKING_FIELDS.PAYMENT_STATUS]: PAYMENT_STATUS.PARTIALLY_PAID,
                        [BOOKING_FIELDS.ORDER_ID]: orderId,
                        meta: {
                            ...meta,
                            partialPayment: {
                                amountPaidMinor: paidAmountMinor,
                                balanceDueMinor,
                                currency: SDK_CONFIG.CURRENCY_CODE,
                                updatedAt: new Date(),
                            },
                        },
                    };
                },
                traceId,
                "events_markPartiallyPaid"
            )
        )
    );

    const failures = results.filter((result) => result.status === "rejected");
    if (failures.length > 0) {
        log.warn("Some citas failed to update partial payment status", {
            traceId,
            orderId,
            totalIds: ids.length,
            failedCount: failures.length,
        });
    }
    return {
        totalIds: ids.length,
        updatedCount: ids.length - failures.length,
        failedCount: failures.length,
    };
}

/**
 * Resolves the authoritative tender composition for a fully paid WEB order.
 * Only approved regular payments with a complete, supported method and exact
 * amount reconciliation can proceed to the online fiscal writer.
 *
 * Offline TPV tenders are routed to manual review because the current fiscal
 * writer accepts one paymentMethod per movement and cannot represent a mixed
 * Wix Order without losing the actual tender split.
 */
async function _readPaidOrderTenderComposition(orderId, totalMinor) {
    const response = await withTimeout(
        listTransactionsForSingleOrderElevated(orderId),
        API_TIMEOUT_MS,
        "readPaidOrderTenderComposition"
    );
    const transactions = response?.orderTransactions || response?.data?.orderTransactions || response;
    if (_safeTrim(transactions?.orderId) !== orderId) {
        return { ok: false, reasonCode: "ORDER_PAYMENT_TRANSACTION_ORDER_ID_MISMATCH", paymentCount: 0 };
    }
    const payments = Array.isArray(transactions?.payments) ? transactions.payments : [];
    if (!payments.length) {
        return { ok: false, reasonCode: "ORDER_PAYMENT_TRANSACTIONS_MISSING", paymentCount: 0 };
    }

    let paidAmountMinor = 0;
    let approvedCount = 0;
    let offlinePaymentCount = 0;
    const tenderTotals = Object.create(null);

    for (const payment of payments) {
        const status = _safeTrim(payment?.status || payment?.regularPaymentDetails?.status).toUpperCase();
        if (["DECLINED", "CANCELED", "VOIDED"].includes(status)) continue;
        if (status !== "APPROVED") {
            return { ok: false, reasonCode: "ORDER_PAYMENT_TRANSACTION_NOT_FINAL", paymentCount: payments.length };
        }

        const details = payment?.regularPaymentDetails;
        if (!details || typeof details.offlinePayment !== "boolean") {
            return { ok: false, reasonCode: "ORDER_PAYMENT_METHOD_UNSUPPORTED", paymentCount: payments.length };
        }

        const methodName = details?.paymentMethodName || {};
        const userDefinedName = methodName?.userDefinedName || {};
        const predefined = _safeTrim(userDefinedName?.predefined || methodName?.predefined).toUpperCase();
        const custom = _safeTrim(userDefinedName?.custom).toUpperCase();
        const methodLabels = [
            details?.paymentMethod,
            methodName?.siteLanguageName,
            methodName?.buyerLanguageName,
            predefined,
            custom,
        ].map((value) => _safeTrim(value).toUpperCase()).filter(Boolean);
        const manualTenderLabels = new Set([
            "CASH",
            "OTHER PAYMENT METHOD",
            "TARJETA · TPV EXTERNO",
            "BIZUM · EXTERNO",
        ]);
        const hasManualTenderLabel = methodLabels.some((label) => manualTenderLabels.has(label));
        let tender = "";

        if (details.offlinePayment === true) {
            offlinePaymentCount += 1;
            if (predefined === "CASH") tender = PAYMENT_METHOD.EFECTIVO;
            else if (custom === "TARJETA · TPV EXTERNO".toUpperCase()) tender = PAYMENT_METHOD.TARJETA;
            else if (custom === "BIZUM · EXTERNO".toUpperCase()) tender = PAYMENT_METHOD.BIZUM;
            if (!tender) {
                return { ok: false, reasonCode: "ORDER_OFFLINE_PAYMENT_METHOD_UNSUPPORTED", paymentCount: payments.length };
            }
        } else {
            // A gateway reference alone does not prove a Wix Payments tender.
            // Wix may return manual labels (Cash / Other Payment Method) with
            // offlinePayment=false; fail closed instead of fiscalizing them online.
            if (hasManualTenderLabel) {
                return {
                    ok: false,
                    reasonCode: "ORDER_ONLINE_MANUAL_TENDER_LABEL_CONFLICT",
                    paymentCount: payments.length,
                };
            }
            const gatewayTransactionId = _safeTrim(details?.gatewayTransactionId || "");
            if (!gatewayTransactionId) {
                return { ok: false, reasonCode: "ORDER_ONLINE_PAYMENT_GATEWAY_REFERENCE_MISSING", paymentCount: payments.length };
            }
            tender = PAYMENT_METHOD.WIX_PAYMENTS;
        }

        const amountValue = payment?.cashRounding?.unroundedAmount ??
            payment?.amount?.amount ??
            payment?.amount;
        const amountMinor = toMinorUnitsExact(amountValue, 2, true);
        if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
            return { ok: false, reasonCode: "ORDER_PAYMENT_AMOUNT_INVALID", paymentCount: payments.length };
        }

        paidAmountMinor += amountMinor;
        if (!Number.isSafeInteger(paidAmountMinor) || paidAmountMinor > totalMinor) {
            return { ok: false, reasonCode: "ORDER_PAYMENT_TOTAL_EXCEEDS_ORDER", paymentCount: payments.length };
        }
        tenderTotals[tender] = (tenderTotals[tender] || 0) + amountMinor;
        approvedCount += 1;
    }

    if (approvedCount === 0 || paidAmountMinor !== totalMinor) {
        return {
            ok: false,
            reasonCode: "ORDER_PAYMENT_TOTAL_RECONCILIATION_REQUIRED",
            paymentCount: payments.length,
            approvedCount,
            paidAmountMinor,
            expectedAmountMinor: totalMinor,
        };
    }

    const tenders = Object.keys(tenderTotals);
    if (offlinePaymentCount > 0 || tenders.length !== 1 || tenders[0] !== PAYMENT_METHOD.WIX_PAYMENTS) {
        return {
            ok: false,
            reasonCode: offlinePaymentCount > 0 ? "ORDER_OFFLINE_OR_MIXED_TENDER_REQUIRES_REVIEW" : "ORDER_TENDER_REQUIRES_REVIEW",
            paymentCount: payments.length,
            approvedCount,
            paidAmountMinor,
            tenderTotals,
            offlinePaymentCount,
        };
    }

    return {
        ok: true,
        paymentCount: payments.length,
        approvedCount,
        paidAmountMinor,
        tenderTotals,
        paymentMethod: PAYMENT_METHOD.WIX_PAYMENTS,
    };
}

async function _readApprovedOrderPaymentTotals(orderId, totalMinor, traceId) {
    const response = await withTimeout(
        listTransactionsForSingleOrderElevated(orderId),
        API_TIMEOUT_MS,
        "readPartialOrderPayments"
    );
    const transactions = response?.orderTransactions || response?.data?.orderTransactions || response;
    const payments = Array.isArray(transactions?.payments) ? transactions.payments : [];
    if (!payments.length) throw new Error("BOOKING_PARTIAL_PAYMENT_TRANSACTIONS_MISSING");

    let paidAmountMinor = 0;
    let approvedCount = 0;
    for (const payment of payments) {
        const status = _safeTrim(payment?.status || payment?.regularPaymentDetails?.status).toUpperCase();
        if (["DECLINED", "CANCELED", "VOIDED"].includes(status)) continue;
        if (status !== "APPROVED") {
            throw new Error("BOOKING_PARTIAL_PAYMENT_TRANSACTION_NOT_FINAL");
        }
        const details = payment?.regularPaymentDetails;
        if (!details || typeof details.offlinePayment !== "boolean") {
            throw new Error("BOOKING_PARTIAL_PAYMENT_METHOD_UNSUPPORTED");
        }
        const amountValue = payment?.amount?.amount ?? payment?.amount;
        const amountMinor = toMinorUnitsExact(amountValue, 2, true);
        if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
            throw new Error("BOOKING_PARTIAL_PAYMENT_AMOUNT_INVALID");
        }
        paidAmountMinor += amountMinor;
        approvedCount += 1;
        if (!Number.isSafeInteger(paidAmountMinor) || paidAmountMinor > totalMinor) {
            throw new Error("BOOKING_PARTIAL_PAYMENT_TOTAL_MISMATCH");
        }
    }
    if (approvedCount === 0 || paidAmountMinor <= 0 || paidAmountMinor >= totalMinor) {
        throw new Error("BOOKING_PARTIAL_PAYMENT_BALANCE_INVALID");
    }
    return { approvedCount, paidAmountMinor, balanceDueMinor: totalMinor - paidAmountMinor };
}

/**
 * Repairs only the CitasF2 payment projection after verifying the paid Wix
 * order and its single existing ORDER ledger movement. Never creates a second
 * fiscal movement and never changes bookingStatus.
 */
export async function reconcilePaidCitasFromLedgerInternal(recoveryData, traceId = makeTraceId("payment-state-recovery")) {
    const orderId = _safeTrim(recoveryData?.orderId);
    const transactionId = _safeTrim(recoveryData?.transactionId);
    const expectedMovementId = _safeTrim(recoveryData?.cashMovementId);
    if (!orderId || transactionId !== `ORDER-${orderId}`) {
        throw new Error("PAYMENT_STATE_RECOVERY_IDENTITY_INVALID");
    }

    const orderResponse = await withTimeout(
        getOrderElevated(orderId),
        API_TIMEOUT_MS,
        "paymentStateRecovery:getOrder"
    );
    const order = orderResponse?.order || orderResponse;
    if (!order || _safeTrim(order.id || order._id) !== orderId) {
        throw new Error("PAYMENT_STATE_RECOVERY_ORDER_MISSING");
    }
    if (!["PAID", "FULLY_PAID", "PAID_FULL"].includes(String(order.paymentStatus || "").toUpperCase())) {
        throw new Error("PAYMENT_STATE_RECOVERY_ORDER_NOT_PAID");
    }

    const orderBookingIds = _normalizeBookingIds(
        (Array.isArray(order.lineItems) ? order.lineItems : [])
            .filter((item) => item?.catalogReference?.appId === WIX_CATALOG_APP_IDS.BOOKINGS)
            .map((item) => item?.catalogReference?.catalogItemId)
    );
    const bookingLineAmounts = _getBookingLineAmountMap(order);
    if (!orderBookingIds.length) throw new Error("PAYMENT_STATE_RECOVERY_BOOKING_LINES_MISSING");

    const ledgerResult = await dalQuery(MOVIMIENTOS_CAJA_COL)
        .eq("transactionId", transactionId)
        .limit(2)
        .find(STRONG_READ);
    const movements = Array.isArray(ledgerResult?.items) ? ledgerResult.items : [];
    if (movements.length !== 1) throw new Error("PAYMENT_STATE_RECOVERY_LEDGER_NOT_UNIQUE");

    const movement = movements[0];
    const movementId = _safeTrim(movement?._id);
    if (!movementId || (expectedMovementId && movementId !== expectedMovementId)) {
        throw new Error("PAYMENT_STATE_RECOVERY_LEDGER_REFERENCE_MISMATCH");
    }
    if (_safeTrim(movement?.orderId) !== orderId) {
        throw new Error("PAYMENT_STATE_RECOVERY_LEDGER_ORDER_MISMATCH");
    }
    if (_safeTrim(movement?.paymentMethod).toUpperCase() !== PAYMENT_METHOD.WIX_PAYMENTS) {
        throw new Error("PAYMENT_STATE_RECOVERY_LEDGER_METHOD_MISMATCH");
    }

    const expectedAmount = resolveOrderLedgerAmount(order);
    const movementAmount = Number(movement?.totalAmount ?? movement?.accountingAmount);
    if (!Number.isFinite(expectedAmount) || !Number.isFinite(movementAmount) ||
        Math.abs(Math.round(expectedAmount * 100) - Math.round(movementAmount * 100)) > 1) {
        throw new Error("PAYMENT_STATE_RECOVERY_LEDGER_AMOUNT_MISMATCH");
    }

    const linkedIds = Array.isArray(movement?.linkedBookingIds)
        ? movement.linkedBookingIds.map((value) => _safeTrim(value)).filter(Boolean)
        : _safeTrim(movement?.linkedBookingIds).split(",").map((value) => _safeTrim(value)).filter(Boolean);
    if (orderBookingIds.some((bookingId) => !linkedIds.includes(bookingId))) {
        throw new Error("PAYMENT_STATE_RECOVERY_LEDGER_BOOKING_LINK_MISMATCH");
    }

    const sync = await _markCitasPaidByBookingIds(
        orderBookingIds,
        orderId,
        traceId,
        "RECORDED",
        bookingLineAmounts
    );
    if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
        throw new Error("PAYMENT_STATE_RECOVERY_CITAS_UPDATE_INCOMPLETE");
    }
    return {
        orderId,
        transactionId,
        cashMovementId: movementId,
        bookingIds: orderBookingIds,
        updatedCount: sync.updatedCount,
    };
}

/**
 * Repairs historical CitasF2 payment projections from the authoritative Wix
 * Order without waiting for fiscal/SIF persistence. Fiscal state remains
 * explicit in meta and is never represented as a successful ledger write.
 */
export async function reconcilePendingCitasPaymentProjectionInternal(
    orderId,
    traceId = makeTraceId("citas-payment-projection-recovery")
) {
    const normalizedOrderId = _safeTrim(orderId);
    if (!_looksLikeGuid(normalizedOrderId)) {
        throw new Error("CITAS_PAYMENT_PROJECTION_ORDER_ID_INVALID");
    }

    // Checkout can race the Wix payment webhook. Native booking projection
    // starts as PENDING_PAYMENT; a prior interrupted fiscal migration may leave
    // PENDING_LEDGER. Both states are eligible only after Wix Orders confirms
    // PAID below. Never infer payment from the CMS status itself.
    const pendingResults = await Promise.all([
        dalQuery(CITAS_COL)
            .eq(BOOKING_FIELDS.ORDER_ID, normalizedOrderId)
            .eq(BOOKING_FIELDS.PAYMENT_STATUS, PAYMENT_STATUS.PENDING_PAYMENT)
            .limit(20)
            .find(STRONG_READ),
        dalQuery(CITAS_COL)
            .eq(BOOKING_FIELDS.ORDER_ID, normalizedOrderId)
            .eq(BOOKING_FIELDS.PAYMENT_STATUS, PAYMENT_STATUS.PENDING_LEDGER)
            .limit(20)
            .find(STRONG_READ),
    ]);
    const pendingRows = pendingResults.flatMap((result) =>
        Array.isArray(result?.items) ? result.items : []
    );
    if (!pendingRows.length) {
        return { orderId: normalizedOrderId, skipped: true, reason: "NO_PENDING_CITAS_PROJECTION" };
    }

    const orderResponse = await withTimeout(
        getOrderElevated(normalizedOrderId),
        API_TIMEOUT_MS,
        "citasPaymentProjectionRecovery:getOrder"
    );
    const order = orderResponse?.order || orderResponse;
    if (!order || _safeTrim(order.id || order._id) !== normalizedOrderId) {
        throw new Error("CITAS_PAYMENT_PROJECTION_ORDER_MISSING");
    }

    const channelResolution = await _resolveVerifiedOrderChannel(order, normalizedOrderId, traceId);
    const channelType = _safeTrim(channelResolution.channelType).toUpperCase();
    if (!channelType || channelType === "UNVERIFIED") {
        throw new Error("CITAS_PAYMENT_PROJECTION_ORDER_CHANNEL_UNVERIFIED");
    }
    // Wix Orders is authoritative for the operational payment state regardless
    // of sales channel. Only verified WEB orders may enter automatic fiscal recovery.
    const webFiscalEligible = channelType === "WEB";
    const verifiedOrder = channelResolution.order || order;
    const paymentStatus = _safeTrim(verifiedOrder.paymentStatus).toUpperCase();
    const bookingIds = _normalizeBookingIds(
        (Array.isArray(verifiedOrder.lineItems) ? verifiedOrder.lineItems : [])
            .filter((item) => item?.catalogReference?.appId === WIX_CATALOG_APP_IDS.BOOKINGS)
            .map((item) => item?.catalogReference?.catalogItemId)
    );
    if (!bookingIds.length) {
        throw new Error("CITAS_PAYMENT_PROJECTION_BOOKING_LINES_MISSING");
    }

    const { allIds: relatedBookingIds } = await _expandBookingIdsWithPair(bookingIds);
    const orderProjectionIds = new Set(relatedBookingIds);
    if (pendingRows.some((row) =>
        !orderProjectionIds.has(_safeTrim(row?.[BOOKING_FIELDS.BOOKING_ID]))
    )) {
        throw new Error("CITAS_PAYMENT_PROJECTION_BOOKING_LINK_MISMATCH");
    }

    const bookingLineAmounts = _getBookingLineAmountMap(verifiedOrder);
    const recoveryResult = await dalQuery(OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO)
        .eq("controlType", CONTROL_TYPE.COMPENSATION)
        .eq("orderId", normalizedOrderId)
        .limit(10)
        .find(STRONG_READ);
    const recoveryRows = Array.isArray(recoveryResult?.items) ? recoveryResult.items : [];
    const matchingRecoveries = recoveryRows.filter((row) => {
        const payload = readControlPayload(row);
        const rowOrderId = _safeTrim(row?.orderId || payload?.orderId);
        const status = _safeTrim(row?.status || payload?.status).toUpperCase();
        return rowOrderId === normalizedOrderId &&
            ["PENDING", "RETRYING", "PENDING_RECOVERY"].includes(status);
    });
    const paymentRecovery = matchingRecoveries.find((row) => {
        const payload = readControlPayload(row);
        return _safeTrim(payload?.recoveryProcessor).toUpperCase() === "EVENT_LOG_ORDER" &&
            _safeTrim(payload?.recoveryScope).toUpperCase() === "BOOKINGS_ONLY";
    });
    const refundRecoveryRecord = matchingRecoveries.find((row) => {
        const payload = readControlPayload(row);
        return Boolean(_safeTrim(row?.refundId || payload?.refundId));
    });
    const refundRecoveryPayload = refundRecoveryRecord
        ? readControlPayload(refundRecoveryRecord)
        : {};
    const refundRecoveryProcessor = _safeTrim(refundRecoveryPayload?.recoveryProcessor).toUpperCase();
    const refundRecovery = refundRecoveryRecord &&
        refundRecoveryProcessor &&
        refundRecoveryProcessor !== "MANUAL"
        ? refundRecoveryRecord
        : null;

    let fiscalLedgerStatus = "MANUAL_REVIEW_REQUIRED";
    let sync;
    if (["PAID", "FULLY_PAID", "PAID_FULL"].includes(paymentStatus)) {
        if (webFiscalEligible) {
            const expectedAmount = resolveOrderLedgerAmount(verifiedOrder);
            if (Number.isFinite(expectedAmount) && expectedAmount <= 0) {
                fiscalLedgerStatus = "NOT_REQUIRED";
            } else {
                const ledgerResult = await dalQuery(MOVIMIENTOS_CAJA_COL)
                    .eq("transactionId", `ORDER-${normalizedOrderId}`)
                    .limit(2)
                    .find(STRONG_READ);
                const movements = Array.isArray(ledgerResult?.items) ? ledgerResult.items : [];
                if (movements.length === 1) {
                    const recovered = await reconcilePaidCitasFromLedgerInternal({
                        orderId: normalizedOrderId,
                        transactionId: `ORDER-${normalizedOrderId}`,
                        cashMovementId: movements[0]?._id,
                    }, traceId);
                    return {
                        ...recovered,
                        paymentStatus,
                        fiscalLedgerStatus: "RECORDED",
                    };
                }
                if (movements.length === 0 && paymentRecovery) {
                    fiscalLedgerStatus = "PENDING_RECOVERY";
                }
            }
        }
        sync = await _markCitasPaidByBookingIds(
            bookingIds,
            normalizedOrderId,
            traceId,
            fiscalLedgerStatus,
            bookingLineAmounts
        );
    } else if (paymentStatus === "FULLY_REFUNDED" || paymentStatus === "PARTIALLY_REFUNDED") {
        fiscalLedgerStatus = webFiscalEligible && refundRecovery
            ? "PENDING_RECOVERY"
            : "MANUAL_REVIEW_REQUIRED";
        sync = await _markCitasRefundedByBookingIds(
            bookingIds,
            normalizedOrderId,
            _safeTrim(refundRecoveryRecord?.refundId || refundRecoveryPayload?.refundId) || null,
            paymentStatus === "FULLY_REFUNDED",
            traceId,
            fiscalLedgerStatus,
            bookingLineAmounts
        );
    } else {
        throw new Error("CITAS_PAYMENT_PROJECTION_ORDER_NOT_PAID_OR_REFUNDED");
    }

    if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
        throw new Error("CITAS_PAYMENT_PROJECTION_UPDATE_INCOMPLETE");
    }
    if (fiscalLedgerStatus === "MANUAL_REVIEW_REQUIRED") {
        log.warn("CITAS_PAYMENT_PROJECTION_RECONCILED_FISCAL_MANUAL", {
            orderId: normalizedOrderId,
            paymentStatus,
            channelType,
            traceId,
        });
    }
    return {
        orderId: normalizedOrderId,
        paymentStatus,
        channelType,
        fiscalLedgerStatus,
        bookingIds,
        updatedCount: sync.updatedCount,
    };
}

// ============================================================================
// WEBHOOK: BOOKING CONFIRMED
// ============================================================================

async function _handleWixBookingsV2_onBookingConfirmed(eventPayload) {
    const traceId = makeTraceId("whook-conf");
    try {
        const event = await _readWixBackendEvent(
            eventPayload,
            "BOOKING_CONFIRMED"
        );
        if (!event) return { status: "REJECTED", reason: "INVALID_WIX_EVENT" };

        // Wix Editor Velo Bookings V2 backend events expose metadata + data.booking.
        // SDK event callback payloads may expose metadata + entity.
        const { eventId, bookingId, booking } = _normalizeBookingsEvent(event);
        const valid = Boolean(eventId && bookingId && _safeTrim(booking?.status || ""));
        if (!valid) {
            log.warn("EVENT_INVALID_STRUCTURE_REJECTED", { eventId, bookingId });
            throw new Error("INVALID_BOOKING_CONFIRMED_EVENT");
        }

        const alreadyProcessed = await isEventProcessed(eventId, "BOOKING_CONFIRMED");
        if (alreadyProcessed && bookingId !== "unknown") {
            const existingLedger = await dalQuery(CITAS_COL)
                .eq(BOOKING_FIELDS.BOOKING_ID, bookingId)
                .limit(1)
                .find(STRONG_READ)
                .catch(() => null);
            if (existingLedger?.items?.length) {
                log.info("EVENT_DUPLICATE_IGNORED", {
                    eventId,
                    eventType: "BOOKING_CONFIRMED",
                });
                return { status: "OK", duplicate: true };
            }
            // Older handler versions could mark an event processed even when
            // its CitasF2 row was missing. A replay now repairs that gap.
            log.warn("BOOKING_CONFIRMED_LEDGER_REPAIR", { eventId, bookingId, traceId });
        }

        const syncResult = await _syncNativeBookingToCitas(booking, eventId, traceId);
        if (!syncResult.ok) {
            log.error("BOOKING_CONFIRMED_LEDGER_SYNC_FAILED", {
                eventId,
                bookingId,
                traceId,
                reason: syncResult.reason,
                missing: syncResult.missing,
            });
            const syncError = new Error(syncResult.reason || "BOOKING_CONFIRMED_LEDGER_SYNC_FAILED");
            syncError.details = { missing: syncResult.missing || [] };
            throw syncError;
        }
        if (!alreadyProcessed) {
            await markEventAsProcessed(eventId, "BOOKING_CONFIRMED", traceId, {
                bookingId,
                serviceId: syncResult.serviceId,
                ledgerCreated: syncResult.created,
                ledgerSource: syncResult.created ? "WIX_BOOKINGS_NATIVE" : "EXISTING_CITASF2",
            });
        }
        return { status: "OK", eventId, ledgerCreated: syncResult.created };
    } catch (error) {
        _handleError(error, "wixBookingsV2_onBookingConfirmed", traceId);
        throw error;
    }
}

// ============================================================================
/* WEBHOOK: BOOKING CREATED
 * Persist native booking creation as PENDING. If a confirmation event races
 * or precedes this delivery, a late creation event must not downgrade it.
 * ============================================================================
 */
async function _handleWixBookingsV2_onBookingCreated(eventPayload) {
    const traceId = makeTraceId("whook-created");
    try {
        const event = await _readWixBackendEvent(eventPayload, "BOOKING_CREATED");
        if (!event) return { status: "REJECTED", reason: "INVALID_WIX_EVENT" };

        const { eventId, bookingId, booking } = _normalizeBookingsEvent(event);
        const nativeStatus = _safeTrim(booking?.status || "").toUpperCase();
        const valid = Boolean(
            eventId &&
            _looksLikeGuid(bookingId) &&
            ["CREATED", "PENDING", "CONFIRMED"].includes(nativeStatus)
        );
        if (!valid) {
            log.warn("EVENT_INVALID_STRUCTURE_REJECTED", { eventId, bookingId, nativeStatus });
            throw new Error("INVALID_BOOKING_CREATED_EVENT");
        }

        const alreadyProcessed = await isEventProcessed(eventId, "BOOKING_CREATED");
        if (alreadyProcessed) {
            const existingProjection = await dalQuery(CITAS_COL)
                .eq(BOOKING_FIELDS.BOOKING_ID, bookingId)
                .limit(1)
                .find(STRONG_READ)
                .catch(() => null);
            if (existingProjection?.items?.length) {
                return { status: "OK", duplicate: true };
            }
            log.warn("BOOKING_CREATED_LEDGER_REPAIR", { eventId, bookingId, traceId });
        }

        const targetBookingStatus = nativeStatus === BOOKING_STATUS.CONFIRMED
            ? BOOKING_STATUS.CONFIRMED
            : BOOKING_STATUS.PENDING;
        const syncResult = await _syncNativeBookingToCitas(
            booking,
            eventId,
            traceId,
            { bookingStatus: targetBookingStatus }
        );
        if (!syncResult.ok) {
            log.error("BOOKING_CREATED_LEDGER_SYNC_FAILED", {
                eventId,
                bookingId,
                traceId,
                reason: syncResult.reason,
                missing: syncResult.missing,
            });
            const syncError = new Error(syncResult.reason || "BOOKING_CREATED_LEDGER_SYNC_FAILED");
            syncError.details = { missing: syncResult.missing || [] };
            throw syncError;
        }

        await _invalidateBookingAvailabilityCaches([booking], traceId);

        if (!alreadyProcessed) {
            await markEventAsProcessed(eventId, "BOOKING_CREATED", traceId, {
                bookingId,
                serviceId: syncResult.serviceId,
                ledgerCreated: syncResult.created,
                ledgerSource: syncResult.created ? "WIX_BOOKINGS_NATIVE" : "EXISTING_CITASF2",
                nativeStatus,
            });
        }
        return { status: "OK", eventId, ledgerCreated: syncResult.created };
    } catch (error) {
        _handleError(error, "wixBookingsV2_onBookingCreated", traceId);
        throw error;
    }
}

// ============================================================================
// WEBHOOK: BOOKING CANCELED (ALN-03: BOOKING_STATUS.CANCELED)
// ============================================================================

export function buildCancellationRectificationTransactionId(pairToken, bookingId) {
    const token = _safeTrim(pairToken);
    return token ? `RECT-PAIR-${token}` : `RECT-${_safeTrim(bookingId)}`;
}

async function _upsertDualCancellationFlag(pairToken, traceId, triggerBookingId, fiscalStatus = "NOT_REQUIRED") {
    const token = _safeTrim(pairToken);
    if (!token) return { status: "NOT_DUAL" };

    const pairRes = await dalQuery(CITAS_COL)
        .eq("pairToken", token)
        .limit(3)
        .find(STRONG_READ);
    const rows = pairRes?.items || [];
    const bookingIds = _normalizeBookingIds(rows.map((row) => row?.bookingId));
    const allCanceled = rows.length === 2 && rows.every((row) => {
        const status = String(row?.bookingStatus || "").toUpperCase();
        return status === "CANCELED";
    });
    const flagId = `DUAL_CANCEL_${token.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64)}`;
    const fiscalPending = ["REPAIR_REQUIRED", "WAITING_FOR_SIBLING_CANCELLATION", "RECOVERY_QUEUED"].includes(fiscalStatus);
    const resolved = allCanceled && !fiscalPending;
    const status = resolved ? "RESOLVED" : "REPAIR_REQUIRED";
    const flag = {
        _id: flagId,
        controlType: CONTROL_TYPE.SYSTEM_FLAG,
        dedupeKey: `DUAL_CANCELLATION_${token}`,
        status,
        eventType: "DUAL_BOOKING_CANCELLATION_MISMATCH",
        payload: {
            pairToken: token,
            severity: resolved ? "INFO" : "ERROR",
            message: resolved
                ? "Ambas fases de la reserva dual y su estado fiscal estan conciliados."
                : "La reserva dual o su rectificacion fiscal requiere conciliacion manual.",
            fiscalStatus,
            bookingIds,
            bookingStatuses: rows.map((row) => ({
                bookingId: row?.bookingId || null,
                status: row?.bookingStatus || null,
            })),
            triggerBookingId: _safeTrim(triggerBookingId),
            reason: rows.length === 2 ? "DUAL_PHASE_CANCELLATION_MISMATCH" : "DUAL_PAIR_CARDINALITY_INVALID",
            detectedAt: new Date().toISOString(),
            resolution: resolved
                ? "BOTH_PHASES_CANCELED_AND_FISCALLY_RECONCILED"
                : "Review native Wix Bookings status, cancellation policy and fiscal ledger; do not auto-cancel or refund the sibling phase without policy approval.",
        },
        traceId,
        processedAt: resolved ? new Date() : null,
        _updatedDate: new Date(),
    };
    const existing = await dalGet(CONTROL_OPERATIVO_COL, flagId, "strong");
    if (existing) {
        await dalUpdate(CONTROL_OPERATIVO_COL, {
            ...existing,
            ...flag,
            _id: flagId,
            _createdDate: existing._createdDate,
        });
    } else {
        await dalInsert(CONTROL_OPERATIVO_COL, {
            ...flag,
            _createdDate: new Date(),
        });
    }
    return { status, bookingIds, rows };
}



// ============================================================================
// BOOKING RESCHEDULED
// ============================================================================

/**
 * Reconcile reschedules performed through native Wix Bookings surfaces.
 *
 * A custom dual booking is represented by two independent Wix bookings. The
 * native Members Area can reschedule one of them without knowing CitasF2's
 * pairToken. Update only the booking Wix actually rescheduled and open a
 * repair alert for its sibling; never move the sibling without availability
 * validation and the dual-reschedule journal/lock protocol.
 */
const CONTROLLED_DUAL_RESCHEDULE_ACTIVE_STATUSES = new Set([
    DUAL_RESCHEDULE_STATUS.IN_PROGRESS,
    DUAL_RESCHEDULE_STATUS.F1_IN_PROGRESS,
    DUAL_RESCHEDULE_STATUS.F1_DONE,
    DUAL_RESCHEDULE_STATUS.F2_IN_PROGRESS,
    DUAL_RESCHEDULE_STATUS.F2_DONE,
    DUAL_RESCHEDULE_STATUS.CMS_PROJECTED,
]);

async function _findControlledDualRescheduleJournal(
    pairToken,
    bookingId,
    startDate,
    endDate,
    resourceId,
    serviceId
) {
    const normalizedPairToken = _safeTrim(pairToken);
    const normalizedBookingId = _safeTrim(bookingId);
    if (!normalizedPairToken || !normalizedBookingId) return null;

    const result = await dalQuery(CONTROL_OPERATIVO_COL)
        .eq("eventType", "DUAL_RESCHEDULE_JOURNAL")
        .descending("_createdDate")
        .limit(100)
        .find(STRONG_READ);
    const rows = result?.items || [];

    for (const row of rows) {
        const payload = row?.payload || {};
        if (
            _safeTrim(payload.operationType) !== "DUAL_RESCHEDULE" ||
            _safeTrim(payload.pairToken) !== normalizedPairToken
        ) continue;

        const phase = _safeTrim(payload.f1BookingId) === normalizedBookingId
            ? "f1"
            : _safeTrim(payload.f2BookingId) === normalizedBookingId
                ? "f2"
                : "";
        if (!phase) continue;

        const status = _safeTrim(payload.status).toUpperCase();
        // The journal writer persists targetF1/targetF2 as Madrid-local wall
        // times and selectedResourceId. Do not read synthetic aliases or parse
        // a local wall time as UTC: that would shift the target by the timezone.
        const target = payload[phase === "f1" ? "targetF1" : "targetF2"] || {};
        const normalizeJournalLocalDate = (value) => {
            const raw = _safeTrim(value);
            if (!raw) return "";
            if (/(?:Z|[+-]\d{2}:\d{2})$/i.test(raw)) {
                const parsed = _toDateSafe(raw);
                return parsed ? getMadridLocalStringNoZ(parsed) : "";
            }
            return raw.replace(/\.\d{1,3}$/, "");
        };
        const expectedStart = normalizeJournalLocalDate(target.localStartDate);
        const expectedEnd = normalizeJournalLocalDate(target.localEndDate);
        const expectedResourceId = _safeTrim(
            payload.selectedResourceId || payload.resourceId
        );
        const expectedServiceId = _safeTrim(
            target.serviceId ||
            (phase === "f1" ? payload.f1ServiceId : payload.f2ServiceId)
        );
        const targetMatches = Boolean(
            expectedStart &&
            expectedEnd &&
            expectedResourceId &&
            expectedServiceId &&
            expectedStart === getMadridLocalStringNoZ(startDate) &&
            expectedEnd === getMadridLocalStringNoZ(endDate) &&
            expectedResourceId === _safeTrim(resourceId) &&
            expectedServiceId === _safeTrim(serviceId)
        );
        if (!targetMatches) continue;

        // Active journals must match the exact intended phase slot, resource
        // and service. A completed journal additionally requires its committed
        // result to match, so stale journals cannot suppress later native edits.
        if (CONTROLLED_DUAL_RESCHEDULE_ACTIVE_STATUSES.has(status)) return row;
        if (status !== DUAL_RESCHEDULE_STATUS.COMPLETED) continue;

        const committed = payload.result?.[phase] || {};
        const committedStart = _toDateSafe(committed.slotStart);
        const committedEnd = _toDateSafe(committed.slotEnd);
        if (
            committedStart && committedEnd &&
            committedStart.getTime() === startDate.getTime() &&
            committedEnd.getTime() === endDate.getTime()
        ) return row;
    }
    return null;
}

async function _handleWixBookingsV2_onBookingRescheduled(eventPayload) {
    const traceId = makeTraceId("whook-reschedule");
    try {
        const event = await _readWixBackendEvent(eventPayload, "BOOKING_RESCHEDULED");
        if (!event) {
            return { status: "REJECTED", reason: "INVALID_WIX_EVENT" };
        }

        const { eventId, bookingId, booking } = _normalizeBookingsEvent(event);
        const slot = booking?.bookedEntity?.slot || {};
        const startRaw = booking?.startDate || slot.startDate;
        const endRaw = booking?.endDate || slot.endDate;
        const startDate = _toDateSafe(startRaw);
        const endDate = _toDateSafe(endRaw);
        if (
            !eventId ||
            !_looksLikeGuid(bookingId) ||
            !startDate ||
            !endDate ||
            Number.isNaN(startDate.getTime()) ||
            Number.isNaN(endDate.getTime()) ||
            endDate.getTime() <= startDate.getTime()
        ) {
            log.warn("BOOKING_RESCHEDULED_INVALID_EVENT", { eventId, bookingId, traceId });
            throw new Error("INVALID_BOOKING_RESCHEDULED_EVENT");
        }

        const existing = await dalQuery(CITAS_COL)
            .eq(BOOKING_FIELDS.BOOKING_ID, bookingId)
            .limit(1)
            .find(STRONG_READ);
        const currentCita = existing?.items?.[0] || null;
        if (!currentCita) {
            // Do not create an incomplete payment/fiscal projection from a
            // reschedule-only event. Retry until the canonical booking row exists.
            throw new Error("RESCHEDULED_BOOKING_CITASF2_NOT_FOUND");
        }

        const readBookingRevision = (value, field) => {
            const revision = parseFiniteNumber(value) ?? Number.NaN;
            if (!Number.isSafeInteger(revision) || revision <= 0) {
                const error = new Error("BOOKING_REVISION_INVALID:" + field);
                error.code = "BOOKING_REVISION_INVALID";
                error.meta = { field, bookingId };
                throw error;
            }
            return revision;
        };
        const incomingRevision = readBookingRevision(booking?.revision, "incomingRevision");
        const currentRevision = readBookingRevision(currentCita.revision, "currentRevision");
        if (currentRevision > incomingRevision) {
            const alreadyProcessed = await isEventProcessed(eventId, "BOOKING_RESCHEDULED");
            if (!alreadyProcessed) {
                await markEventAsProcessed(eventId, "BOOKING_RESCHEDULED", traceId, {
                    bookingId,
                    staleRevision: incomingRevision,
                    currentRevision,
                });
            }
            return { status: "OK", stale: true, bookingId };
        }

        const resourceId = _safeTrim(
            slot?.resource?._id || slot?.resource?.id ||
            booking?.resource?._id || booking?.resource?.id || currentCita.resourceId
        );
        const scheduleId = _safeTrim(
            slot?.scheduleId || slot?.resource?.scheduleId || currentCita.scheduleId
        );
        const serviceId = _safeTrim(
            slot?.serviceId || booking?.serviceId || currentCita.serviceId
        );
        const startLocal = getMadridLocalStringNoZ(startDate);
        const dateYmd = startLocal ? startLocal.slice(0, 10) : "";
        const missingSlotFields = [];
        if (!_looksLikeGuid(resourceId)) missingSlotFields.push("resourceId");
        if (!_looksLikeGuid(scheduleId)) missingSlotFields.push("scheduleId");
        if (!_looksLikeGuid(serviceId)) missingSlotFields.push("serviceId");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateYmd)) missingSlotFields.push("dateYmd");
        if (missingSlotFields.length > 0) {
            log.warn("BOOKING_RESCHEDULED_SLOT_PROJECTION_INCOMPLETE", {
                bookingId, missingSlotFields, traceId,
            });
            const slotError = new Error("RESCHEDULED_BOOKING_SLOT_PROJECTION_INCOMPLETE");
            slotError.details = { bookingId, missingSlotFields };
            throw slotError;
        }

        const updateResult = await _updateCitaSafe(
            bookingId,
            (cita) => {
                const sameSlot =
                    new Date(cita.slotStart).getTime() === startDate.getTime() &&
                    new Date(cita.slotEnd).getTime() === endDate.getTime() &&
                    _safeTrim(cita.resourceId) === resourceId &&
                    _safeTrim(cita.scheduleId) === scheduleId &&
                    _safeTrim(cita.serviceId) === serviceId;
                const persistedRevision = readBookingRevision(cita.revision, "persistedRevision");
                if (sameSlot && incomingRevision <= persistedRevision) {
                    return null;
                }
                return {
                    ...cita,
                    serviceId,
                    resourceId,
                    scheduleId,
                    slotStart: startDate,
                    slotEnd: endDate,
                    dateYmd,
                    revision: incomingRevision,
                };
            },
            traceId,
            "events_nativeBookingRescheduled"
        );
        if (!updateResult.updated && updateResult.reason !== "NO_CHANGE") {
            throw new Error("RESCHEDULED_BOOKING_CITASF2_UPDATE_FAILED");
        }

        await _invalidateBookingAvailabilityCaches([currentCita, booking], traceId);

        const pairToken = _safeTrim(currentCita.pairToken || currentCita.meta?.pairToken);
        let pairRepairRequired = false;
        let controlledDualRescheduleJournal = null;
        let pairedBookingIds = [bookingId];
        if (pairToken) {
            try {
                controlledDualRescheduleJournal = await _findControlledDualRescheduleJournal(
                    pairToken,
                    bookingId,
                    startDate,
                    endDate,
                    resourceId,
                    serviceId
                );
            } catch (journalError) {
                // A failed journal lookup must not suppress the native mismatch alert.
                log.warn("DUAL_RESCHEDULE_JOURNAL_LOOKUP_FAILED", {
                    bookingId,
                    pairToken,
                    traceId,
                    errorCode: journalError?.code || null,
                });
            }

            const pairResult = await dalQuery(CITAS_COL)
                .eq(BOOKING_FIELDS.PAIR_TOKEN, pairToken)
                .limit(3)
                .find(STRONG_READ);
            const pairRows = pairResult?.items || [];
            pairedBookingIds = _normalizeBookingIds(pairRows.map((row) => row.bookingId));

            if (!controlledDualRescheduleJournal) {
                pairRepairRequired = true;
                const alert = await notifyOperationalAlert({
                    alertType: "DUAL_BOOKING_NATIVE_RESCHEDULE_MISMATCH",
                    severity: "CRITICAL",
                    message: "A native Wix Members reschedule changed one phase of a dual booking; reconcile the sibling through the controlled dual-reschedule flow.",
                    data: {
                        pairToken,
                        bookingId,
                        pairedBookingId: pairedBookingIds.find((id) => id !== bookingId) || null,
                        pairRowCount: pairRows.length,
                        eventId,
                        newStart: startDate.toISOString(),
                        newEnd: endDate.toISOString(),
                        actionRequired: "RECONCILE_SIBLING_WITH_DUAL_RESCHEDULE_JOURNAL",
                    },
                    traceId,
                    entityId: pairToken,
                    source: "WIX_BOOKINGS_RESCHEDULE_WEBHOOK",
                    dedupeKey: "DUAL_NATIVE_RESCHEDULE_" + pairToken + "_" + bookingId,
                });
                if (alert.failed) {
                    throw new Error("DUAL_RESCHEDULE_REPAIR_ALERT_FAILED");
                }
            }
        }

        const alreadyProcessed = await isEventProcessed(eventId, "BOOKING_RESCHEDULED");
        if (!alreadyProcessed) {
            await markEventAsProcessed(eventId, "BOOKING_RESCHEDULED", traceId, {
                bookingId,
                pairToken: pairToken || null,
                pairRepairRequired,
                controlledDualReschedule: Boolean(controlledDualRescheduleJournal),
                dualRescheduleJournalId: controlledDualRescheduleJournal?._id || null,
                bookingIds: pairedBookingIds,
                revision: incomingRevision,
            });
        }

        const logContext = {
            bookingId,
            pairToken: pairToken || null,
            pairRepairRequired,
            controlledDualReschedule: Boolean(controlledDualRescheduleJournal),
            dualRescheduleJournalId: controlledDualRescheduleJournal?._id || null,
            eventId,
            traceId,
        };
        if (controlledDualRescheduleJournal) {
            log.info("CONTROLLED_DUAL_RESCHEDULE_EVENT_RECONCILED", logContext);
        } else {
            log.warn("NATIVE_BOOKING_RESCHEDULED_RECONCILED", logContext);
        }
        return {
            status: "OK",
            bookingId,
            pairRepairRequired,
            controlledDualReschedule: Boolean(controlledDualRescheduleJournal),
            dualRescheduleJournalId: controlledDualRescheduleJournal?._id || null,
            bookingIds: pairedBookingIds,
            updated: updateResult.updated,
        };
    } catch (error) {
        _handleError(error, "wixBookingsV2_onBookingRescheduled", traceId);
        throw error;
    }
}



async function _handleWixBookingsV2_onBookingUpdated(eventPayload) {
    const traceId = makeTraceId("whook-updated");
    try {
        const event = await _readWixBackendEvent(eventPayload, "BOOKING_UPDATED");
        if (!event) return { status: "REJECTED", reason: "INVALID_WIX_EVENT" };
        const { eventId, bookingId, booking } = _normalizeBookingsEvent(event);
        if (!eventId || !_looksLikeGuid(bookingId)) {
            throw new Error("INVALID_BOOKING_UPDATED_EVENT");
        }
        const existing = await dalQuery(CITAS_COL)
            .eq(BOOKING_FIELDS.BOOKING_ID, bookingId)
            .limit(1)
            .find(STRONG_READ);
        const previousCita = existing?.items?.[0] || null;
        await _invalidateBookingAvailabilityCaches([previousCita, booking], traceId);
        return { status: "OK", eventId, bookingId, cacheInvalidated: true };
    } catch (error) {
        _handleError(error, "wixBookingsV2_onBookingUpdated", traceId);
        throw error;
    }
}

async function _handleWixBookingsV2_onBookingCanceled(eventPayload) {
    const traceId = makeTraceId("whook-cancel");
    try {
        const event = await _readWixBackendEvent(eventPayload, "BOOKING_CANCELED");
        if (!event) return { status: "REJECTED", reason: "INVALID_WIX_EVENT" };

        // Wix Editor Velo Bookings V2 backend events expose metadata + data.booking.
        // SDK event callback payloads may expose metadata + entity.
        const { eventId, bookingId, booking } = _normalizeBookingsEvent(event);
        let serviceId = _safeTrim(booking?.bookedEntity?.slot?.serviceId || booking?.serviceId || "");
        const valid = Boolean(eventId && bookingId);
        if (!valid) {
            log.warn("EVENT_INVALID_STRUCTURE_REJECTED", { eventId });
            throw new Error("INVALID_BOOKING_CANCELED_EVENT");
        }

        const alreadyProcessed = await isEventProcessed(eventId, "BOOKING_CANCELED");
        if (alreadyProcessed) {
            // Do not silently skip a replay when CMS status is stale.
            // Reconcile status below; fiscal writes remain idempotent by transactionId.
            log.info("BOOKING_CANCELED_REPLAY_RECONCILIATION", {
                eventId,
                bookingId,
            });
        }

        // Si la cita previa estaba PAID, generar rectificativa
        const previousCita = await dalQuery(CITAS_COL)
            .eq("bookingId", bookingId)
            .limit(1)
            .find(STRONG_READ)
            .then((r) => r?.items?.[0] || null);

        const pairToken = _safeTrim(previousCita?.pairToken);
        let dualPairFullyCancelled = false;
        let dualPairBookingIds = [bookingId];
        let dualFiscalStatus = pairToken ? "WAITING_FOR_SIBLING_CANCELLATION" : "NOT_DUAL";
        if (pairToken) {
            const pairRes = await dalQuery(CITAS_COL)
                .eq("pairToken", pairToken)
                .limit(3)
                .find(STRONG_READ);
            const pairRows = pairRes?.items || [];
            if (pairRows.length !== 2) throw new Error("DUAL_CANCEL_PAIR_INTEGRITY_MISMATCH");
            for (const pairRow of pairRows) {
                await _cancelNativeBookingWithoutNotifications(_safeTrim(pairRow.bookingId), traceId);
            }
            const effectiveRows = pairRows.map((row) => ({
                ...row,
                bookingStatus: BOOKING_STATUS.CANCELED,
            }));
            dualPairBookingIds = _normalizeBookingIds(effectiveRows.map((row) => row.bookingId));
            dualPairFullyCancelled = effectiveRows.length === 2 && effectiveRows.every((row) => {
                const status = String(row?.bookingStatus || "").toUpperCase();
                return status === "CANCELED";
            });
            if (dualPairFullyCancelled) dualFiscalStatus = "NOT_REQUIRED";
        }

        if (
            previousCita &&
            String(previousCita.paymentStatus || "").toUpperCase() === PAYMENT_STATUS.PAID &&
            (!pairToken || dualPairFullyCancelled)
        ) {
            const pairOrderId = pairToken
                ? _safeTrim(previousCita.orderId || null)
                : null;
            const originalMovementQuery = dalQuery(MOVIMIENTOS_CAJA_COL)
                .eq("movementType", MOVEMENT_TYPE.VENTA_ONLINE);
            if (pairOrderId) {
                originalMovementQuery.eq("orderId", pairOrderId);
            } else if (pairToken) {
                originalMovementQuery.hasSome("linkedBookingIds", dualPairBookingIds);
            } else {
                originalMovementQuery.eq("linkedBookingIds", bookingId);
            }
            const originalMovementRes = await originalMovementQuery
                .limit(2)
                .find(STRONG_READ);

            const originalMovement = originalMovementRes?.items?.length === 1
                ? originalMovementRes.items[0]
                : null;
            const rectificationTransactionId = buildCancellationRectificationTransactionId(pairToken, bookingId);
            const rectificationBookingIds = pairToken ? dualPairBookingIds : [bookingId];

            if (originalMovement) {
                let rectificationPayload = null;
                let amountOriginal = null;
                try {
                    const emisor = await _getEmisorFiscal();
                    const rawOriginalAmount = originalMovement.totalAmount ?? originalMovement.accountingAmount;
                    const parsedOriginalAmount = parseFiniteNumber(rawOriginalAmount) ?? Number.NaN;
                    if (!Number.isFinite(parsedOriginalAmount) || parsedOriginalAmount <= 0) {
                        throw new Error("FISCAL_ORIGINAL_AMOUNT_INVALID");
                    }
                    amountOriginal = Math.abs(parsedOriginalAmount);
                    const rawOriginalTaxRate = readMovementField(originalMovement, "tipoImpositivo");
                    const originalTaxRate = parseFiniteNumber(rawOriginalTaxRate) ?? Number.NaN;
                    if (!Number.isFinite(originalTaxRate) || originalTaxRate < 0 || originalTaxRate > 1) {
                        throw new Error("FISCAL_ORIGINAL_TAX_RATE_INVALID");
                    }

                    rectificationPayload = {
                        eventType: EVENT_TYPE.RECTIFICATIVA,
                        movementType: MOVEMENT_TYPE.REEMBOLSO,
                        paymentMethod:
                            originalMovement.paymentMethod ||
                            LEDGER_PAYMENT_METHOD_ONLINE,
                        totalAmount: -amountOriginal,
                        taxBase: -Math.abs(readTaxBase(originalMovement)),
                        taxAmount: -Math.abs(readTaxAmount(originalMovement)),
                        tipoImpositivo: originalTaxRate,
                        operationDescription: pairToken
                            ? `Rectificacion cancelacion reserva dual ${pairToken}`
                            : `Rectificacion cancelacion booking ${bookingId}`,
                        // SSOT Apartado 5 (claves canonicas literales): el doc
                        // original ya esta normalizado (HOOK-CAJA-06); los
                        // helpers leen dual por movimientos pre-migracion.
                        numSerieFactura: readInvoiceNumber(originalMovement),
                        fechaExpedicionFactura: new Date().toLocaleDateString(
                            "sv-SE",
                            {
                                timeZone:
                                    SDK_CONFIG.TZ,
                            }
                        ),
                        tipoFactura: TIPO_FACTURA.R1,
                        tipoRectificativa: "I",
                        previousInvoiceId:
                            readInvoiceNumber(originalMovement) || null,
                        previousInvoiceNumber:
                            readInvoiceNumber(originalMovement) || null,
                        previousInvoiceIssueDate:
                            readInvoiceIssueDate(originalMovement) || null,
                        // ALN-09: enum v12.0 no tiene NUMERO_SERIE. Se usa OTRAS.
                        correctionReason: CORRECTION_REASON.OTRAS,
                        nifEmisor: emisor.nifEmisor,
                        issuerLegalName: emisor.issuerLegalName,
                        nifDestinatario:
                            readRecipientTaxId(originalMovement) || null,
                        recipientLegalName:
                            originalMovement.recipientLegalName || null,
                        fiscalRole: FISCAL_ROLE.EMISOR,
                        channelType: "ONLINE",
                        linkedBookingIds: rectificationBookingIds,
                        transactionId: rectificationTransactionId,
                        orderId: originalMovement.orderId || null,
                        traceId,
                    };
                    const eventResult = await registrarEventoEconomico(rectificationPayload);

                    if (
                        eventResult.status !== "SUCCESS" &&
                        eventResult.status !== "PARTIAL"
                    ) {
                        throw new Error(
                            eventResult.error?.message ||
                                "EVENTLOG_RECT_FAIL"
                        );
                    }
                    dualFiscalStatus = "RECTIFIED";
                } catch (rectErr) {
                    log.error(
                        "Rectification ledger failed; queuing recovery",
                        {
                            bookingId,
                            traceId,
                            error: rectErr?.message,
                        }
                    );
                    const recovery = await queueFiscalRecovery({
                        kind: "FISCAL_LEDGER",
                        bookingIds: rectificationBookingIds,
                        totalAmount: amountOriginal === null ? null : -amountOriginal,
                        paymentMethod:
                            originalMovement.paymentMethod ||
                            LEDGER_PAYMENT_METHOD_ONLINE,
                        transactionId: rectificationTransactionId,
                        orderId: originalMovement.orderId || null,
                        origin: "WIX_BOOKINGS_CANCEL_WEBHOOK",
                        operationDescription: pairToken
                            ? `Rectificacion cancelacion reserva dual ${pairToken}`
                            : `Rectificacion cancelacion booking ${bookingId}`,
                        resourceId: "online",
                        movementType: MOVEMENT_TYPE.REEMBOLSO,
                        recoveryProcessor: rectificationPayload ? "EVENT_LOG" : "MANUAL",
                        fiscalPayload: rectificationPayload,
                        traceId,
                        lastError: rectErr?.message || "RECT_FAIL",
                    });
                    if (!recovery?.queued) {
                        throw new Error("FISCAL_RECOVERY_QUEUE_FAILED");
                    }
                    dualFiscalStatus = pairToken ? "RECOVERY_QUEUED" : dualFiscalStatus;
                }
            } else {
                // A paid SIMPLE booking without one unambiguous source movement
                // must not be marked processed without a durable recovery item.
                // Do not infer amount, tax split or payment method from CitasF2.
                const recovery = await queueFiscalRecovery({
                    kind: "FISCAL_LEDGER",
                    bookingIds: [bookingId],
                    totalAmount: null,
                    orderId: previousCita.orderId || null,
                    transactionId: rectificationTransactionId,
                    origin: "WIX_BOOKINGS_CANCEL_WEBHOOK",
                    operationDescription: `Rectificacion cancelacion booking ${bookingId}`,
                    movementType: MOVEMENT_TYPE.REEMBOLSO,
                    recoveryProcessor: "MANUAL",
                    fiscalPayload: null,
                    traceId,
                    lastError: "ORIGINAL_BOOKING_LEDGER_MISSING_OR_AMBIGUOUS",
                });
                if (!recovery?.queued) {
                    throw new Error("FISCAL_RECOVERY_QUEUE_FAILED");
                }
                dualFiscalStatus = "RECOVERY_QUEUED";
                log.error("BOOKING_CANCELLATION_ORIGINAL_LEDGER_MISSING_OR_AMBIGUOUS", {
                    bookingId,
                    orderId: previousCita.orderId || null,
                    matches: originalMovementRes?.items?.length || 0,
                    recoveryQueued: true,
                    traceId,
                });
            }
        } else if (pairToken && previousCita &&
            String(previousCita.paymentStatus || "").toUpperCase() === PAYMENT_STATUS.PAID) {
            dualFiscalStatus = "WAITING_FOR_SIBLING_CANCELLATION";
        }

        if (!_looksLikeGuid(serviceId)) {
            const citaResult = await dalQuery(CITAS_COL)
                .eq(BOOKING_FIELDS.BOOKING_ID, bookingId)
                .limit(1)
                .find(STRONG_READ);
            serviceId = _safeTrim(citaResult?.items?.[0]?.serviceId || "");
        }

        // ALN-03: enum Wix nativo es CANCELED (una L).
        const statusUpdate = await _updateCitaStatus(bookingId, BOOKING_STATUS.CANCELED, traceId);
        if (!statusUpdate?.updated && statusUpdate?.reason !== "NO_CHANGE") {
            throw new Error("CITASF2_CANCEL_SYNC_FAILED:" + (statusUpdate?.reason || "UNKNOWN"));
        }
        await _invalidateBookingAvailabilityCaches([previousCita, booking], traceId);
        let dualCancellationState = { status: "NOT_DUAL" };
        if (pairToken) {
            dualCancellationState = await _upsertDualCancellationFlag(pairToken, traceId, bookingId, dualFiscalStatus);
        }
        await markEventAsProcessed(eventId, "BOOKING_CANCELED", traceId, {
            bookingId,
            serviceId,
            pairToken: pairToken || null,
            dualCancellationState: dualCancellationState.status,
            dualFiscalStatus,
        });
        return { status: "OK", eventId, dualCancellationState: dualCancellationState.status, dualFiscalStatus };
    } catch (error) {
        _handleError(error, "wixBookingsV2_onBookingCanceled", traceId);
        throw error;
    }
}

// ============================================================================
// WEBHOOK: ORDER CREATED — persist idempotency marker; Wix owns native inventory
// ============================================================================

async function _handleWixEcom_onOrderCreated(eventPayload) {
    const traceId = makeTraceId("whook-order-created");
    try {
        const event = await _readWixBackendEvent(eventPayload, "ORDER_CREATED");
        if (!event) return { status: "REJECTED", reason: "INVALID_WIX_EVENT" };
        const order = _getNativeWixOrder(event) || {};
        const orderId = _safeTrim(order?._id || order?.id);
        if (!_looksLikeGuid(orderId)) return { status: "OK", skipped: "ORDER_ID_MISSING" };
        const eventId = _safeTrim(event?.metadata?.id || event?.eventId || event?._id) || `order-created-${orderId}`;
        if (await isEventProcessed(eventId, "ORDER_CREATED")) return { status: "OK", duplicate: true };
        if (await isOrderCreatedReconciled(orderId)) {
            return { status: "OK", reconciled: true, orderId };
        }

        const lineItems = Array.isArray(order.lineItems) ? order.lineItems : [];
        const bookingIds = Array.from(new Set(
            lineItems
                .filter((item) => item?.catalogReference?.appId === WIX_CATALOG_APP_IDS.BOOKINGS)
                .map((item) => _safeTrim(item?.catalogReference?.catalogItemId))
                .filter(_looksLikeGuid)
        ));

        // Capture the native order ID as soon as Wix creates the order. Get Order
        // can read an order by ID even when Search Orders omits INITIALIZED orders.
        // This is a correlation write only: paymentStatus and bookingStatus remain
        // owned by their respective Wix lifecycle/payment events.
        let linkedCitasOrderIds = 0;
        for (const bookingId of bookingIds) {
            const lookup = await dalQuery(CITAS_COL)
                .eq(BOOKING_FIELDS.BOOKING_ID, bookingId)
                .limit(2)
                .find(STRONG_READ);
            const rows = Array.isArray(lookup?.items) ? lookup.items : [];
            if (rows.length === 0) continue; // Native bookings outside this custom projection.
            if (rows.length !== 1) throw new Error("ORDER_CREATED_CITAS_BOOKING_AMBIGUOUS");

            const update = await _updateCitaSafe(
                bookingId,
                (cita) => {
                    const meta = cita?.meta && typeof cita.meta === "object" ? cita.meta : {};
                    const existingOrderId = _safeTrim(cita?.[BOOKING_FIELDS.ORDER_ID] || meta.orderId);
                    if (existingOrderId && existingOrderId !== orderId) {
                        throw new Error("ORDER_CREATED_CITAS_ORDER_ID_CONFLICT");
                    }
                    if (existingOrderId === orderId) return null;
                    return {
                        ...cita,
                        [BOOKING_FIELDS.ORDER_ID]: orderId,
                        meta: {
                            ...meta,
                            orderCreatedAt: meta.orderCreatedAt || new Date(),
                        },
                    };
                },
                traceId,
                "events_persistOrderCreatedId"
            );
            if (!update.updated && update.reason !== "NO_CHANGE") {
                throw new Error("ORDER_CREATED_CITAS_ORDER_ID_PERSIST_FAILED");
            }
            if (update.updated) linkedCitasOrderIds++;
        }

        // Wix catalog owners manage their native stock. This handler never
        // reserves, mirrors, or mutates inventory.
        await markEventAsProcessed(eventId, "ORDER_CREATED", traceId, {
            orderId,
            lineItemCount: lineItems.length,
            linkedCitasOrderIds,
            inventoryAuthority: "WIX_CATALOG_OWNER",
            inventoryAction: "NO_CUSTOM_STOCK_WRITE",
        });
        return { status: "OK", eventId, orderId, linkedCitasOrderIds, inventoryManagedBy: "WIX_NATIVE" };
    } catch (error) {
        _handleError(error, "wixEcom_onOrderCreated", traceId);
        // Wix event delivery is asynchronous and at least once, so handlers
        // must remain idempotent. Do not report failed persistence as success;
        // the scheduled native-order reconciler provides independent recovery.
        throw error;
    }
}

// Resolve the native Wix sales channel before any fiscal sale or refund path.
// Only WEB is eligible for the online EventLog writer; missing/unknown channels fail closed.
async function _resolveVerifiedOrderChannel(order, orderId, traceId) {
    let resolvedOrder = order && typeof order === "object" ? order : {};
    let channelType = _safeTrim(resolvedOrder?.channelInfo?.type).toUpperCase();
    if (_safeTrim(resolvedOrder?.channelInfo?.externalOrderId)) {
        return { order: resolvedOrder, channelType: "TPV" };
    }
    if (!channelType) {
        const response = await withTimeout(
            () => getOrderElevated(orderId),
            API_TIMEOUT_MS,
            "ecomOrderChannel:getOrder"
        );
        const nativeOrder = response?.order || response;
        const nativeOrderId = _safeTrim(nativeOrder?.id || nativeOrder?._id);
        if (!nativeOrder || nativeOrderId !== orderId) {
            throw new Error("ECOM_NATIVE_ORDER_CHANNEL_IDENTITY_UNVERIFIED");
        }
        // The event carries the current payment/refund state; enrich only the
        // missing channel from the authoritative order read, not stale order fields.
        resolvedOrder = { ...resolvedOrder, channelInfo: nativeOrder?.channelInfo };
        channelType = _safeTrim(nativeOrder?.channelInfo?.type).toUpperCase();
        if (_safeTrim(resolvedOrder?.channelInfo?.externalOrderId)) channelType = "TPV";
    }
    return { order: resolvedOrder, channelType: channelType || "UNVERIFIED" };
}

async function _routeNonWebOrderToManualReview({ order, orderId, channelType, eventId, eventType, traceId }) {
    const alert = await notifyOperationalAlert({
        alertType: "ECOM_NON_WEB_ORDER_FISCAL_REVIEW_REQUIRED",
        severity: "CRITICAL",
        message: "Native Wix order channel is not verified as WEB; automatic online fiscal sale/refund processing was blocked.",
        data: {
            orderId,
            sourceChannelType: channelType || "UNVERIFIED",
            paymentStatus: _safeTrim(order?.paymentStatus).toUpperCase() || "UNKNOWN",
            currency: _safeTrim(order?.currency).toUpperCase() || null,
            lineItemCount: Array.isArray(order?.lineItems) ? order.lineItems.length : 0,
            eventType,
            reasonCode: channelType === "UNVERIFIED" ? "ORDER_CHANNEL_UNVERIFIED" : "NON_WEB_ORDER_CHANNEL",
        },
        traceId,
        entityId: orderId,
        source: "backend/events.js",
        dedupeKey: `ECOM_NON_WEB_ORDER_${orderId}`,
    });
    if (alert?.failed) throw new Error("ECOM_NON_WEB_ORDER_REVIEW_ALERT_PERSISTENCE_FAILED");
    if (eventId) {
        await markEventAsProcessed(eventId, eventType, traceId, {
            orderId,
            sourceChannelType: channelType || "UNVERIFIED",
            fiscalStatus: "MANUAL_REVIEW_REQUIRED",
            automaticFiscalWrite: false,
        });
    }
    return { status: "OK", orderId, fiscalStatus: "MANUAL_REVIEW_REQUIRED", sourceChannelType: channelType || "UNVERIFIED" };
}

// ============================================================================
async function _routePaidOrderTenderToManualReview({
    orderId,
    eventId,
    eventType,
    traceId,
    bookingIds,
    bookingLineAmounts,
    composition,
    existingLedger,
}) {
    const tenderTotals = composition?.tenderTotals || {};
    const alert = await notifyOperationalAlert({
        alertType: "ECOM_ORDER_TENDER_FISCAL_REVIEW_REQUIRED",
        severity: "CRITICAL",
        message: "Paid Wix order tender composition is not eligible for the single-method online fiscal writer; automatic fiscal movement was blocked.",
        data: {
            orderId,
            reasonCode: composition?.reasonCode || "ORDER_TENDER_REQUIRES_REVIEW",
            paymentCount: Number(composition?.paymentCount || 0),
            approvedCount: Number(composition?.approvedCount || 0),
            paidAmountMinor: Number.isSafeInteger(composition?.paidAmountMinor) ? composition.paidAmountMinor : null,
            expectedAmountMinor: Number.isSafeInteger(composition?.expectedAmountMinor) ? composition.expectedAmountMinor : null,
            offlinePaymentCount: Number(composition?.offlinePaymentCount || 0),
            tenderTotalsMinor: tenderTotals,
            existingLedgerId: _safeTrim(existingLedger?._id) || null,
            existingLedgerMethod: _safeTrim(existingLedger?.paymentMethod).toUpperCase() || null,
            existingLedgerAmount: Number.isFinite(Number(existingLedger?.totalAmount ?? existingLedger?.accountingAmount))
                ? Number(existingLedger.totalAmount ?? existingLedger.accountingAmount)
                : null,
            automaticFiscalWrite: false,
        },
        traceId,
        entityId: orderId,
        source: "backend/events.js",
        dedupeKey: `ECOM_ORDER_TENDER_REVIEW_${orderId}`,
    });
    if (alert?.failed) throw new Error("ECOM_ORDER_TENDER_REVIEW_ALERT_PERSISTENCE_FAILED");

    if (bookingIds.length) {
        await _executeWithRetry(async () => {
            const sync = await _markCitasPaidByBookingIds(
                bookingIds,
                orderId,
                traceId,
                "MANUAL_REVIEW_REQUIRED",
                bookingLineAmounts
            );
            if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
                throw new Error("ORDER_TENDER_REVIEW_BOOKING_PROJECTION_INCOMPLETE");
            }
        }, WEBHOOK_RETRIES, WEBHOOK_RETRY_DELAY_MS);
    }

    if (eventId) {
        await markEventAsProcessed(eventId, eventType, traceId, {
            orderId,
            fiscalStatus: "MANUAL_REVIEW_REQUIRED",
            automaticFiscalWrite: false,
            tenderReviewReason: composition?.reasonCode || "ORDER_TENDER_REQUIRES_REVIEW",
            existingLedgerDetected: Boolean(existingLedger),
        });
    }

    return {
        status: "OK",
        orderId,
        fiscalStatus: "MANUAL_REVIEW_REQUIRED",
        automaticFiscalWrite: false,
        tenderReviewRequired: true,
    };
}

// WEBHOOK: ORDER PAYMENT STATUS UPDATED
// ============================================================================

async function _handleWixEcom_onOrderPaymentStatusUpdated(eventPayload) {
    const traceId = makeTraceId("whook-pay-status");
    try {
        const event = await _readWixBackendEvent(
            eventPayload,
            "ORDER_PAYMENT_STATUS_UPDATED"
        );
        if (!event) return { status: "REJECTED", reason: "INVALID_WIX_EVENT" };

        const eventId = event?.metadata?.id || event?.id || event?.eventId || event?._id;
        const orderSource = _getNativeWixOrder(event) || {};
        const orderId = String(
            orderSource?._id ||
            orderSource?.id ||
            event?.metadata?.entityId ||
            event?.entityId ||
            event?.data?.entityId ||
            ""
        ).trim();
        let order = {
            ...orderSource,
            _id: orderSource?._id || orderSource?.id || orderId,
        };
        let paymentStatus = String(order?.paymentStatus || "").toUpperCase();
        if (eventId && await isEventProcessed(eventId, "ORDER_PAYMENT_STATUS_UPDATED")) {
            // A prior attempt may have completed the fiscal ledger but failed
            // to reserve the refund's RAW snapshot. Re-read Wix transactions on
            // replay so the source facts remain available to the outbox writer.
            if (["PARTIALLY_REFUNDED", "FULLY_REFUNDED"].includes(paymentStatus) &&
                orderId && orderId !== "unknown") {
                const channelResolution = await _resolveVerifiedOrderChannel(order, orderId, traceId);
                if (channelResolution.channelType === "WEB") {
                    const verifiedOrder = channelResolution.order;
                    const refundResult = await processOrderRefundTransactions(
                        orderId,
                        verifiedOrder?.currency,
                        traceId,
                        _getBookingLineAmountMap(verifiedOrder)
                    );
                    return { status: "OK", orderId, duplicate: true, ...refundResult };
                }
            }
            log.info("EVENT_DUPLICATE_IGNORED", {
                eventId,
                eventType: "ORDER_PAYMENT_STATUS_UPDATED",
            });
            return { status: "OK", duplicate: true };
        }
        if (!orderId || orderId === "unknown") {
            log.warn("PAYMENT_WEBHOOK_MISSING_ORDER_ID", {
                traceId,
                eventId,
            });
            return { status: "OK" };
        }

        const channelResolution = await _resolveVerifiedOrderChannel(order, orderId, traceId);
        order = channelResolution.order;
        paymentStatus = String(order?.paymentStatus || "").toUpperCase();
        const sourceChannelType = channelResolution.channelType;
        if (sourceChannelType !== "WEB") {
            return await _routeNonWebOrderToManualReview({
                order,
                orderId,
                channelType: sourceChannelType,
                eventId,
                eventType: "ORDER_PAYMENT_STATUS_UPDATED",
                traceId,
            });
        }

        const isPaidStatus = [
            "PAID",
            "FULLY_PAID",
            "PAID_FULL",
        ].includes(paymentStatus);
        const isRefundedStatus = [
            "PARTIALLY_REFUNDED",
            "FULLY_REFUNDED",
        ].includes(paymentStatus);
        if (paymentStatus === "PARTIALLY_PAID") {
            const partialLineItems = Array.isArray(order.lineItems) ? order.lineItems : [];
            const partialBookingIds = _normalizeBookingIds(
                partialLineItems
                    .filter((item) => item?.catalogReference?.appId === WIX_CATALOG_APP_IDS.BOOKINGS)
                    .map((item) => item?.catalogReference?.catalogItemId)
            );
            const bookingOnlyOrder = partialBookingIds.length > 0 &&
                partialLineItems.length > 0 &&
                partialLineItems.every((item) => item?.catalogReference?.appId === WIX_CATALOG_APP_IDS.BOOKINGS);

            if (partialBookingIds.length > 0 && !bookingOnlyOrder) {
                throw new Error("BOOKING_PARTIAL_PAYMENT_MIXED_ORDER_UNSUPPORTED");
            }
            if (bookingOnlyOrder) {
                if (_safeTrim(order.status).toUpperCase() !== "APPROVED") {
                    log.info("BOOKING_PARTIAL_PAYMENT_NOT_APPROVED_IGNORED", {
                        orderId,
                        orderStatus: _safeTrim(order.status).toUpperCase() || "UNKNOWN",
                        traceId,
                    });
                } else {
                    if (_safeTrim(order.currency).toUpperCase() !== SDK_CONFIG.CURRENCY_CODE) {
                        throw new Error("BOOKING_PARTIAL_PAYMENT_CURRENCY_MISMATCH");
                    }
                    const totalAmount = resolveOrderLedgerAmount(order);
                    const totalMinor = toMinorUnitsExact(totalAmount, 2, true);
                    if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
                        throw new Error("BOOKING_PARTIAL_PAYMENT_ORDER_TOTAL_INVALID");
                    }
                    const paymentTotals = await _readApprovedOrderPaymentTotals(orderId, totalMinor, traceId);
                    const sync = await _executeWithRetry(async () => {
                        return _markCitasPartiallyPaidByBookingIds(
                            partialBookingIds,
                            orderId,
                            traceId,
                            paymentTotals.paidAmountMinor,
                            paymentTotals.balanceDueMinor
                        );
                    }, WEBHOOK_RETRIES, WEBHOOK_RETRY_DELAY_MS);
                    if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
                        throw new Error("PARTIAL_PAYMENT_STATE_UPDATE_INCOMPLETE");
                    }
                    log.info("BOOKING_PARTIAL_PAYMENT_PROJECTED", {
                        orderId,
                        bookingIds: partialBookingIds,
                        paidAmountMinor: paymentTotals.paidAmountMinor,
                        balanceDueMinor: paymentTotals.balanceDueMinor,
                        approvedPaymentCount: paymentTotals.approvedCount,
                        traceId,
                    });
                }
            }

            if (eventId) {
                await markEventAsProcessed(eventId, "ORDER_PAYMENT_STATUS_UPDATED", traceId, {
                    orderId,
                    paymentStatus: "PARTIALLY_PAID",
                    bookingCount: partialBookingIds.length,
                });
            }
            return { status: "OK", orderId, paymentStatus: "PARTIALLY_PAID" };
        }

        if (isRefundedStatus) {
            const refundLineItems = Array.isArray(order.lineItems) ? order.lineItems : [];
            const refundBookingIds = _normalizeBookingIds(
                refundLineItems
                    .filter((item) => item?.catalogReference?.appId === WIX_CATALOG_APP_IDS.BOOKINGS)
                    .map((item) => item?.catalogReference?.catalogItemId)
            );
            const refundBookingLineAmounts = _getBookingLineAmountMap(order);
            if (refundBookingIds.length) {
                const fullyRefunded = paymentStatus === "FULLY_REFUNDED";
                await _executeWithRetry(async () => {
                    const sync = await _markCitasRefundedByBookingIds(
                        refundBookingIds,
                        orderId,
                        null,
                        fullyRefunded,
                        traceId,
                        "PENDING",
                        refundBookingLineAmounts
                    );
                    if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
                        throw new Error("REFUND_PAYMENT_STATE_UPDATE_INCOMPLETE");
                    }
                }, WEBHOOK_RETRIES, WEBHOOK_RETRY_DELAY_MS);
            }
            const refundResult = await processOrderRefundTransactions(
                orderId,
                order?.currency,
                traceId,
                refundBookingLineAmounts
            );
            // The outer event-claim wrapper writes the processed marker only
            // after the completed refund snapshots have been captured or queued.
            return { status: "OK", orderId, ...refundResult };
        }
        if (!isPaidStatus) return { status: "OK" };

        const lineItems = Array.isArray(order.lineItems)
            ? order.lineItems
            : [];

        const bookingsAppId = WIX_CATALOG_APP_IDS.BOOKINGS;
        const bookingLineItems = lineItems.filter(
            (item) => item?.catalogReference?.appId === bookingsAppId
        );
        const bookingIds = _normalizeBookingIds(
            bookingLineItems.map(
                (item) => item?.catalogReference?.catalogItemId
            )
        );
        const linkedBookingIds = bookingIds;
        const bookingLineAmounts = _getBookingLineAmountMap(order);
        const bookingOnlyOrder = bookingIds.length > 0 &&
            lineItems.length > 0 &&
            lineItems.every(
                (item) => item?.catalogReference?.appId === bookingsAppId
            );

        const finalLedgerAmount = resolveOrderLedgerAmount(order);
        const transactionId = `ORDER-${orderId}`;

        // A failed strong read is not evidence that the ledger row is absent.
        // Propagate the error so Wix retries the claimed webhook instead of
        // risking a second append-only movement for the same order.
        const existingLedgerRes = await withTimeout(
            dalQuery(MOVIMIENTOS_CAJA_COL)
                .eq("transactionId", transactionId)
                .limit(1)
                .find(STRONG_READ),
            API_TIMEOUT_MS,
            "checkExistingLedgerPreflight"
        );

        if (existingLedgerRes?.items?.length > 1) {
            throw new Error("ORDER_FISCAL_LEDGER_NOT_UNIQUE");
        }

        if (finalLedgerAmount > 0) {
            const totalMinor = toMinorUnitsExact(finalLedgerAmount, 2, true);
            if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0) {
                throw new Error("ORDER_PAID_TOTAL_MINOR_INVALID");
            }
            const composition = await _readPaidOrderTenderComposition(orderId, totalMinor);
            if (!composition.ok) {
                return await _routePaidOrderTenderToManualReview({
                    orderId,
                    eventId,
                    eventType: "ORDER_PAYMENT_STATUS_UPDATED",
                    traceId,
                    bookingIds,
                    bookingLineAmounts,
                    composition,
                    existingLedger: existingLedgerRes?.items?.[0] || null,
                });
            }
        }

        if (existingLedgerRes?.items?.length > 0) {
            // Recover a possible interruption after fiscal movement insertion.
            // The cash-register projection deduplicates by persisted movement ID.
            await updateCajaActualFromMovement(existingLedgerRes.items[0], traceId);
            if (bookingIds.length) {
                try {
                    await _executeWithRetry(async () => {
                        const sync = await _markCitasPaidByBookingIds(
                            bookingIds,
                            orderId,
                            traceId,
                            "RECORDED",
                            bookingLineAmounts
                        );
                        if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
                            throw new Error("PAYMENT_STATE_UPDATE_INCOMPLETE");
                        }
                    }, WEBHOOK_RETRIES, WEBHOOK_RETRY_DELAY_MS);
                } catch (stateError) {
                    const alert = await notifyOperationalAlert({
                        alertType: "PAYMENT_STATE_UPDATE_REQUIRED",
                        severity: "ERROR",
                        message: "Wix payment and fiscal ledger are recorded; booking payment projection requires recovery.",
                        data: {
                            orderId,
                            transactionId,
                            bookingIds: bookingIds.join(","),
                            reasonCode: "PAYMENT_STATE_UPDATE_INCOMPLETE",
                        },
                        traceId,
                        entityId: orderId,
                        source: "backend/events.js",
                        dedupeKey: `PAYMENT_STATE_${orderId}`,
                    });
                    if (alert?.failed) throw new Error("PAYMENT_STATE_RECOVERY_ALERT_PERSISTENCE_FAILED");
                    log.error("PAYMENT_STATE_UPDATE_REQUIRED", {
                        orderId,
                        transactionId,
                        error: stateError?.message || "UNKNOWN",
                        traceId,
                    });
                }
            }
            if (eventId) {
                await markEventAsProcessed(
                    eventId,
                    "ORDER_PAYMENT_STATUS_UPDATED",
                    traceId,
                    { orderId, idempotent: true }
                );
            }
            return { status: "OK" };
        }

        if (bookingIds.length) {
            await _executeWithRetry(async () => {
                const sync = await _markCitasPaidByBookingIds(
                    bookingIds,
                    orderId,
                    traceId,
                    "PENDING",
                    bookingLineAmounts
                );
                if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
                    throw new Error("PAYMENT_STATE_UPDATE_INCOMPLETE");
                }
            }, WEBHOOK_RETRIES, WEBHOOK_RETRY_DELAY_MS);
        }

        if (finalLedgerAmount <= 0) {
            if (bookingIds.length) {
                await _executeWithRetry(async () => {
                    const sync = await _markCitasPaidByBookingIds(
                        bookingIds,
                        orderId,
                        traceId,
                        "NOT_REQUIRED",
                        bookingLineAmounts
                    );
                    if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
                        throw new Error("PAYMENT_STATE_UPDATE_INCOMPLETE");
                    }
                }, WEBHOOK_RETRIES, WEBHOOK_RETRY_DELAY_MS);
            }
            if (eventId) {
                await markEventAsProcessed(
                    eventId,
                    "ORDER_PAYMENT_STATUS_UPDATED",
                    traceId,
                    { orderId, zeroAmount: true }
                );
            }
            return { status: "OK" };
        }

        const orderConcept =
            bookingIds.length > 0
                ? lineItems.length > bookingIds.length
                    ? `Pedido Mixto Cita + Tienda ${orderId}`
                    : `Reserva Online ${orderId}`
                : `Venta Online Tienda ${orderId}`;

        const fiscalData = _extractFiscalDataFromOrder(order);
        let fiscalTaxData;
        try {
            fiscalTaxData = resolveOrderFiscalTaxData(order);
        } catch (taxError) {
            const alert = await notifyOperationalAlert({
                alertType: "FISCAL_TAX_DATA_INCOMPLETE",
                severity: "CRITICAL",
                message: "Wix order is paid but its authoritative tax breakdown cannot be reconciled.",
                data: {
                    orderId,
                    transactionId: `ORDER-${orderId}`,
                    amount: finalLedgerAmount,
                    reasonCode: String(taxError?.message || "FISCAL_TAX_DATA_INVALID").slice(0, 100),
                },
                traceId,
                entityId: orderId,
                source: "backend/events.js",
                dedupeKey: `FISCAL_TAX_DATA_${orderId}`,
            });
            if (alert?.failed) throw new Error("FISCAL_TAX_ALERT_PERSISTENCE_FAILED");
            if (bookingIds.length) {
                await _executeWithRetry(async () => {
                    const sync = await _markCitasPaidByBookingIds(
                        bookingIds,
                        orderId,
                        traceId,
                        "MANUAL_REVIEW_REQUIRED",
                        bookingLineAmounts
                    );
                    if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
                        throw new Error("PAYMENT_STATE_UPDATE_INCOMPLETE");
                    }
                }, WEBHOOK_RETRIES, WEBHOOK_RETRY_DELAY_MS);
            }
            if (eventId) {
                await markEventAsProcessed(eventId, "ORDER_PAYMENT_STATUS_UPDATED", traceId, {
                    orderId,
                    fiscalStatus: "MANUAL_REVIEW_REQUIRED",
                });
            }
            return { status: "OK", fiscalStatus: "MANUAL_REVIEW_REQUIRED" };
        }
        const emisor = await _getEmisorFiscal();

        let eventResult;
        let fiscalPayload = null;
        try {
            fiscalPayload = {
                eventType: EVENT_TYPE.VENTA_LINEA,
                movementType: MOVEMENT_TYPE.VENTA_ONLINE,
                // ALN-06: WIX_PAYMENTS es el canonico v12.0.
                paymentMethod: LEDGER_PAYMENT_METHOD_ONLINE,
                channelType: "ONLINE",
                sourceChannelType,
                resourceId: "online",
                totalAmount: finalLedgerAmount,
                taxBase: fiscalTaxData.taxBase,
                taxAmount: fiscalTaxData.taxAmount,
                tipoImpositivo: fiscalTaxData.tipoImpositivo,
                irpfWithholdingAmount: fiscalData.irpfWithholdingAmount,
                irpfWithholdingRate: fiscalData.irpfWithholdingRate,
                withholdingBase: fiscalData.withholdingBase,
                operationDescription: orderConcept,
                numSerieFactura: null,
                fechaExpedicionFactura: new Date().toLocaleDateString("sv-SE", {
                    timeZone: SDK_CONFIG.TZ,
                }),
                // ALN-04: TIPO_FACTURA
                tipoFactura: fiscalData.isB2B
                    ? TIPO_FACTURA.F1
                    : TIPO_FACTURA.F2,
                nifEmisor: emisor.nifEmisor,
                issuerLegalName: emisor.issuerLegalName,
                nifDestinatario: fiscalData.nifDestinatario,
                recipientLegalName: fiscalData.recipientLegalName,
                recipientAddress: fiscalData.recipientAddress,
                isB2B: fiscalData.isB2B,
                bankReconciliationReference:
                    fiscalData.bankReconciliationReference,
                fiscalRole: fiscalData.fiscalRole || FISCAL_ROLE.EMISOR,
                // ALN-05: constante local
                vatAccrualStatus: VAT_ACCRUAL_DEVENGADO,
                linkedBookingIds: linkedBookingIds || null,
                transactionId,
                orderId,
                breakdown: fiscalTaxData.breakdown.map((line) => ({
                    ...line,
                    operationDescription: line.operationDescription || orderConcept,
                })),
                traceId,
            };
            eventResult = await registrarEventoEconomico(fiscalPayload);
        } catch (err) {
            log.error("registrarEventoEconomico fallo", {
                orderId,
                traceId,
                error: err?.message,
            });
            eventResult = { status: "ERROR", error: { message: err?.message } };
        }

        const ledgerOk =
            eventResult?.status === "SUCCESS" ||
            eventResult?.status === "PARTIAL";

        if (ledgerOk) {
            if (bookingIds.length) {
                await _executeWithRetry(async () => {
                    const sync = await _markCitasPaidByBookingIds(
                        bookingIds,
                        orderId,
                        traceId,
                        "RECORDED",
                        bookingLineAmounts
                    );
                    if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
                        throw new Error("PAYMENT_STATE_UPDATE_INCOMPLETE");
                    }
                }, WEBHOOK_RETRIES, WEBHOOK_RETRY_DELAY_MS);
            }
            if (eventId) {
                await markEventAsProcessed(
                    eventId,
                    "ORDER_PAYMENT_STATUS_UPDATED",
                    traceId,
                    { orderId }
                );
            }
            return { status: "OK" };
        }

        const fiscalRecovery = await queueFiscalRecovery({
            bookingIds: linkedBookingIds,
            totalAmount: finalLedgerAmount,
            paymentMethod: LEDGER_PAYMENT_METHOD_ONLINE,
            transactionId,
            orderId,
            origin: "WIX_ECOM_PAYMENT_WEBHOOK",
            operationDescription: orderConcept,
            resourceId: "online",
            movementType: MOVEMENT_TYPE.VENTA_ONLINE,
            recoveryProcessor: fiscalPayload && bookingOnlyOrder ? "EVENT_LOG_ORDER" : "MANUAL",
            recoveryScope: bookingOnlyOrder ? "BOOKINGS_ONLY" : "UNSUPPORTED_ORDER_COMPOSITION",
            fiscalPayload,
            traceId,
            lastError:
                eventResult?.error?.message ||
                "LEDGER_REGISTRATION_FAILED",
        });
        if (!fiscalRecovery?.queued) {
            throw new Error("FISCAL_RECOVERY_QUEUE_FAILED");
        }
        if (bookingIds.length) {
            await _executeWithRetry(async () => {
                const sync = await _markCitasPaidByBookingIds(
                    bookingIds,
                    orderId,
                    traceId,
                    "PENDING_RECOVERY",
                    bookingLineAmounts
                );
                if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
                    throw new Error("PAYMENT_STATE_FISCAL_STATUS_UPDATE_INCOMPLETE");
                }
            }, WEBHOOK_RETRIES, WEBHOOK_RETRY_DELAY_MS);
        }

        await logAuditEventWithTimeout(
            "LEDGER_REGISTRATION_FAILED",
            "ERROR",
            `Ledger registration queued for order ${orderId}`,
            {
                orderId,
                bookingIds,
                ledgerError: eventResult?.error || "Unknown error",
                traceId,
            },
            traceId,
            orderId,
            "backend/events.js"
        );

        return { status: "OK" };
    } catch (error) {
        const normalized = _handleError(
            error,
            "wixEcom_onOrderPaymentStatusUpdated",
            traceId
        );
        await logAuditEventWithTimeout(
            "WEBHOOK_CRITICAL_ERROR",
            "ERROR",
            `Critical error in webhook: ${normalized.message}`,
            { error: normalized.message, traceId },
            traceId,
            "system",
            "backend/events.js"
        );
        throw error;
    }
}

// ============================================================================
// WIX ECOMMERCE TRANSACTION PROCESSORS
// ============================================================================

async function processOrderRefundTransactions(
    orderId,
    orderCurrency,
    traceId,
    bookingLineAmounts = {}
) {
    if (String(orderCurrency || "").trim().toUpperCase() !== SDK_CONFIG.CURRENCY_CODE) {
        throw new Error("REFUND_CURRENCY_UNSUPPORTED");
    }

    const transactionsResponse = await withTimeout(
        listTransactionsForSingleOrderElevated(orderId),
        API_TIMEOUT_MS,
        "orderTransactions:listTransactionsForSingleOrder"
    );
    const orderTransactionsRecord =
        transactionsResponse?.orderTransactions || transactionsResponse;
    if (_safeTrim(orderTransactionsRecord?.orderId) !== orderId) {
        throw new Error("ORDER_TRANSACTIONS_RESPONSE_ID_MISMATCH");
    }

    const refunds = Array.isArray(orderTransactionsRecord?.refunds)
        ? orderTransactionsRecord.refunds
        : [];
    if (!refunds.length) throw new Error("REFUND_TRANSACTIONS_MISSING");

    const finalStatuses = new Set(["SUCCEEDED", "FAILED"]);
    const hasPendingRefundTransactions = refunds.some((refund) => {
        const transactions = Array.isArray(refund?.transactions)
            ? refund.transactions
            : [];
        return !transactions.length || transactions.some((transaction) =>
            !finalStatuses.has(String(transaction?.refundStatus || "").trim().toUpperCase())
        );
    });

    const completedRefunds = resolveCompletedRefunds(orderTransactionsRecord);
    const sourceRefunds = [];
    for (const refund of completedRefunds) {
        // Fiscal projection is idempotent by REFUND-{orderId}-{refundId}.
        // Preserve the authoritative source fact even when its ledger row
        // already exists or is queued for reconciliation; the RAW outbox has
        // its own stable event key and must not depend on first-time posting.
        await processCompletedEcommerceRefund(
            orderId,
            refund.refundId,
            refund.refundAmount,
            traceId,
            bookingLineAmounts
        );
        sourceRefunds.push({
            refundId: refund.refundId,
            refundAmount: refund.refundAmount,
            reason: refund.reason || refund.reasonCode || null,
            transactionId: `REFUND-${orderId}-${refund.refundId}`,
        });
    }

    // Return completed refund snapshots even when a different refund remains
    // pending. The outer event-claim boundary captures these facts first, then
    // releases the claim as retryable until every provider transaction is final.
    return {
        completedRefundCount: sourceRefunds.length,
        completedRefunds: sourceRefunds,
        pendingRefundTransactions: hasPendingRefundTransactions,
    };
}

async function processCompletedEcommerceRefund(
    orderId,
    refundId,
    refundAmount,
    traceId,
    bookingLineAmounts = {}
) {
    try {
        orderId = _safeTrim(orderId);
        refundId = _safeTrim(refundId);
        const validRefundAmountType = typeof refundAmount === "number" ||
            (typeof refundAmount === "string" && refundAmount.trim() !== "");
        refundAmount = validRefundAmountType ? Number(refundAmount) : Number.NaN;
        if (!orderId || !refundId) throw new Error("REFUND_IDENTITY_INVALID");
        if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
            throw new Error("REFUND_AMOUNT_INVALID");
        }

        const transactionId = `REFUND-${orderId}-${refundId}`;
        const originalTransactionId = `ORDER-${orderId}`;

        // Wix applies any requested native restock side effect. This webhook
        // records the fiscal refund only; it does not mirror stock into CMS.
        const originalMovementRes = await withTimeout(
            dalQuery(MOVIMIENTOS_CAJA_COL)
                .eq("transactionId", originalTransactionId)
                .limit(1)
                .find(STRONG_READ),
            API_TIMEOUT_MS,
            "queryOriginalMovement"
        ).catch(() => ({ items: [] }));

        const originalMovement = originalMovementRes.items?.[0];
        if (!originalMovement) {
            await queueFiscalRecovery({
                bookingIds: "",
                totalAmount: -refundAmount,
                paymentMethod: LEDGER_PAYMENT_METHOD_ONLINE,
                transactionId,
                orderId,
                refundId,
                origin: "WIX_ECOM_REFUND_WEBHOOK",
                operationDescription: `Refund - Order ${orderId}`,
                resourceId: "online",
                movementType: MOVEMENT_TYPE.REEMBOLSO,
                phase: "WAIT_FOR_ORIGINAL_ORDER_LEDGER",
                traceId,
                lastError: "ORIGINAL_ORDER_LEDGER_MISSING",
            });
            await logAuditEventWithTimeout(
                "REFUND_WAITING_FOR_ORIGINAL_LEDGER",
                "ERROR",
                `Refund queued before original ledger for order ${orderId}`,
                { orderId, refundId, traceId },
                traceId,
                orderId,
                "backend/events.js"
            );
            return { status: "OK" };
        }

        const rawOriginalAmount = originalMovement.totalAmount ?? originalMovement.accountingAmount;
        const originalAmountValue = parseFiniteNumber(rawOriginalAmount) ?? Number.NaN;
        const originalAmount = Math.abs(originalAmountValue);
        const linkedBookingIds = _normalizeBookingIds(
            originalMovement.linkedBookingIds
        );
        if (!Number.isFinite(originalAmountValue) || originalAmount <= 0) {
            throw new Error("REFUND_ORIGINAL_AMOUNT_INVALID");
        }

        // Read the complete refund history before creating a fiscal correction.
        // The bounded page count fails closed instead of silently undercounting.
        const refundsRes = await withTimeout(
            dalQuery(MOVIMIENTOS_CAJA_COL)
                .eq("orderId", orderId)
                .eq("movementType", MOVEMENT_TYPE.REEMBOLSO)
                .limit(1000)
                .find(STRONG_READ),
            API_TIMEOUT_MS,
            "queryRefundsForOrder"
        );
        const refundMovements = [...(refundsRes?.items || [])];
        let refundPage = refundsRes;
        let refundPages = 1;
        while (typeof refundPage?.hasNext === "function" && refundPage.hasNext()) {
            if (refundPages >= 100) throw new Error("REFUND_HISTORY_PAGE_LIMIT_EXCEEDED");
            refundPage = await withTimeout(() => refundPage.next(), API_TIMEOUT_MS, "queryRefundsNextPage");
            refundMovements.push(...(refundPage?.items || []));
            refundPages++;
        }
        if (typeof refundPage?.hasNext === "function" && refundPage.hasNext()) {
            throw new Error("REFUND_HISTORY_INCOMPLETE");
        }

        const matchingRefunds = refundMovements.filter(
            movement => _safeTrim(movement?.transactionId) === transactionId
        );
        if (matchingRefunds.length > 1) throw new Error("REFUND_TRANSACTION_DUPLICATE_LEDGER_ROWS");
        const existingRefundMovement = matchingRefunds[0] || null;

        const refundIdMatches = await withTimeout(
            dalQuery(MOVIMIENTOS_CAJA_COL)
                .eq("refundId", refundId)
                .limit(2)
                .find(STRONG_READ),
            API_TIMEOUT_MS,
            "queryRefundIdUniqueness"
        );
        const reusedRefundId = (refundIdMatches?.items || []).some(
            movement => _safeTrim(movement?.orderId) !== orderId ||
                _safeTrim(movement?.transactionId) !== transactionId
        );
        if (reusedRefundId) throw new Error("REFUND_ID_REUSED_ACROSS_ORDERS");

        const refundAmountCents = Math.round(refundAmount * 100);
        const originalAmountCents = toMinorUnitsExact(Math.abs(originalAmountValue), 2, true) ?? Number.NaN;
        if (!Number.isSafeInteger(refundAmountCents) || refundAmountCents <= 0 ||
            !Number.isSafeInteger(originalAmountCents) || originalAmountCents <= 0) {
            throw new Error("REFUND_AMOUNT_PRECISION_INVALID");
        }
        const priorRefundMovements = refundMovements.filter(
            movement => _safeTrim(movement?.transactionId) !== transactionId
        );
        const refundedBeforeCents = priorRefundMovements.reduce((sum, movement) => {
            const rawAmount = movement?.accountingAmount ?? movement?.totalAmount;
            const cents = toMinorUnitsExact(Math.abs(parseFiniteNumber(rawAmount) ?? Number.NaN), 2, true) ?? Number.NaN;
            if (!Number.isSafeInteger(cents) ||
                !Number.isSafeInteger(sum + cents)) {
                throw new Error("REFUND_HISTORY_AMOUNT_INVALID");
            }
            return sum + cents;
        }, 0);
        const remainingCents = Math.max(0, originalAmountCents - refundedBeforeCents);
        if (existingRefundMovement) {
            const rawExistingAmount = existingRefundMovement?.accountingAmount ?? existingRefundMovement?.totalAmount;
            const existingAmountCents = toMinorUnitsExact(Math.abs(parseFiniteNumber(rawExistingAmount) ?? Number.NaN), 2, true) ?? Number.NaN;
            if (!Number.isSafeInteger(existingAmountCents)) {
                throw new Error("REFUND_HISTORY_AMOUNT_INVALID");
            }
            if (existingAmountCents !== refundAmountCents) {
                throw new Error("REFUND_IDEMPOTENCY_AMOUNT_MISMATCH");
            }
        } else if (refundAmountCents > remainingCents) {
            throw new Error("REFUND_EXCEEDS_ORIGINAL_ORDER_AMOUNT");
        }

        const refundedAfterCents = refundedBeforeCents + refundAmountCents;
        if (!Number.isSafeInteger(refundedAfterCents)) {
            throw new Error("REFUND_HISTORY_AMOUNT_INVALID");
        }
        const fullyRefunded = refundedAfterCents >= originalAmountCents;
        const originalTaxBase = Math.abs(readTaxBase(originalMovement));
        const originalTaxAmount = Math.abs(readTaxAmount(originalMovement));
        const previousRefundTaxBase = priorRefundMovements.reduce(
            (sum, movement) => sum + Math.abs(readTaxBase(movement)), 0
        );
        const previousRefundTaxAmount = priorRefundMovements.reduce(
            (sum, movement) => sum + Math.abs(readTaxAmount(movement)), 0
        );
        const rawOriginalTaxRate = readMovementField(originalMovement, "tipoImpositivo");
        const originalTaxRate = parseFiniteNumber(rawOriginalTaxRate) ?? Number.NaN;
        if (!Number.isFinite(originalTaxRate) || originalTaxRate < 0 || originalTaxRate > 1) {
            throw new Error("FISCAL_ORIGINAL_TAX_RATE_INVALID");
        }

        const refundTaxBase = fullyRefunded
            ? Math.max(0, Math.round((originalTaxBase - previousRefundTaxBase) * 100) / 100)
            : Math.round(originalTaxBase * refundAmountCents / originalAmountCents * 100) / 100;
        const refundTaxAmount = fullyRefunded
            ? Math.max(0, Math.round((originalTaxAmount - previousRefundTaxAmount) * 100) / 100)
            : Math.round(originalTaxAmount * refundAmountCents / originalAmountCents * 100) / 100;

        const emisor = await _getEmisorFiscal();
        const todayDate = new Date().toLocaleDateString("sv-SE", {
            timeZone: SDK_CONFIG.TZ,
        });

        let eventResult;
        if (existingRefundMovement) {
            eventResult = { status: "SUCCESS", idempotent: true, data: existingRefundMovement };
        } else try {
            eventResult = await registrarEventoEconomico({
                eventType: EVENT_TYPE.RECTIFICATIVA,
                movementType: MOVEMENT_TYPE.REEMBOLSO,
                paymentMethod: LEDGER_PAYMENT_METHOD_ONLINE,
                channelType: "ONLINE",
                resourceId: "online",
                totalAmount: -refundAmount,
                taxBase: -refundTaxBase,
                taxAmount: -refundTaxAmount,
                tipoImpositivo: originalTaxRate,
                operationDescription: `Refund - Order ${orderId}`,
                numSerieFactura: readInvoiceNumber(originalMovement),
                fechaExpedicionFactura: todayDate,
                tipoFactura: TIPO_FACTURA.R1,
                tipoRectificativa: "I",
                previousInvoiceId: readInvoiceNumber(originalMovement) || null,
                previousInvoiceNumber:
                    readInvoiceNumber(originalMovement) || null,
                previousInvoiceIssueDate:
                    readInvoiceIssueDate(originalMovement) || null,
                correctionReason: CORRECTION_REASON.OTRAS,
                nifEmisor: emisor.nifEmisor,
                issuerLegalName: emisor.issuerLegalName,
                nifDestinatario: readRecipientTaxId(originalMovement) || null,
                recipientLegalName:
                    originalMovement.recipientLegalName || null,
                fiscalRole: FISCAL_ROLE.EMISOR,
                linkedBookingIds: linkedBookingIds.length ? linkedBookingIds : null,
                transactionId,
                orderId,
                refundId,
                breakdown: [
                    {
                        base: -refundTaxBase,
                        tipo: originalTaxRate * 100,
                        cuota: -refundTaxAmount,
                        operationDescription: `Refund - Order ${orderId}`,
                        units: 1,
                        magnitude: -1,
                    },
                ],
                traceId,
            });
        } catch (err) {
            log.error("registrarEventoEconomico refund fallo", {
                orderId,
                refundId,
                traceId,
                error: err?.message,
            });
            eventResult = { status: "ERROR", error: { message: err?.message } };
        }

        const ledgerOk =
            eventResult?.status === "SUCCESS" ||
            eventResult?.status === "PARTIAL";

        if (!ledgerOk) {
            const refundErrorCode = _safeTrim(eventResult?.error?.message);
            const nonRetryableRefundErrors = new Set([
                "REFUND_IDENTITY_INVALID",
                "REFUND_ID_REUSED_ACROSS_ORDERS",
                "REFUND_ORIGINAL_LEDGER_AMBIGUOUS",
                "REFUND_ORIGINAL_AMOUNT_INVALID",
                "REFUND_EXCEEDS_ORIGINAL_ORDER_AMOUNT",
                "REFUND_HISTORY_PAGE_LIMIT_EXCEEDED",
                "REFUND_HISTORY_INCOMPLETE",
            ]);
            if (nonRetryableRefundErrors.has(refundErrorCode)) {
                await _executeWithRetry(async () => {
                    const sync = await _markCitasRefundedByBookingIds(
                        linkedBookingIds,
                        orderId,
                        refundId,
                        fullyRefunded,
                        traceId,
                        "MANUAL_REVIEW_REQUIRED",
                        bookingLineAmounts
                    );
                    if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
                        throw new Error("REFUND_PAYMENT_STATE_UPDATE_INCOMPLETE");
                    }
                }, WEBHOOK_RETRIES, WEBHOOK_RETRY_DELAY_MS);
                await logAuditEventWithTimeout(
                    "REFUND_REJECTED_INTEGRITY",
                    "ERROR",
                    `Refund rejected by fiscal integrity guard for order ${orderId}`,
                    { orderId, refundId, refundAmount, errorCode: refundErrorCode, traceId },
                    traceId,
                    orderId,
                    "backend/events.js"
                );
                return { status: "OK", rejected: true, reason: refundErrorCode };
            }

            await queueFiscalRecovery({
                bookingIds: linkedBookingIds.join(","),
                totalAmount: -refundAmount,
                paymentMethod: LEDGER_PAYMENT_METHOD_ONLINE,
                transactionId,
                orderId,
                refundId,
                origin: "WIX_ECOM_REFUND_WEBHOOK",
                operationDescription: `Refund - Order ${orderId}`,
                resourceId: "online",
                movementType: MOVEMENT_TYPE.REEMBOLSO,
                traceId,
                lastError:
                    eventResult?.error?.message ||
                    "REFUND_LEDGER_REGISTRATION_FAILED",
            });
            await _executeWithRetry(async () => {
                const sync = await _markCitasRefundedByBookingIds(
                    linkedBookingIds,
                    orderId,
                    refundId,
                    fullyRefunded,
                    traceId,
                    "PENDING_RECOVERY",
                    bookingLineAmounts
                );
                if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
                    throw new Error("REFUND_PAYMENT_STATE_FISCAL_STATUS_UPDATE_INCOMPLETE");
                }
            }, WEBHOOK_RETRIES, WEBHOOK_RETRY_DELAY_MS);
            await logAuditEventWithTimeout(
                "REFUND_LEDGER_REGISTRATION_FAILED",
                "ERROR",
                `Refund ledger queued for order ${orderId}`,
                { orderId, refundId, traceId },
                traceId,
                orderId,
                "backend/events.js"
            );
            return { status: "OK" };
        }



        await _executeWithRetry(async () => {
            const sync = await _markCitasRefundedByBookingIds(
                linkedBookingIds,
                orderId,
                refundId,
                fullyRefunded,
                traceId,
                "RECORDED",
                bookingLineAmounts
            );
            if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
                throw new Error("REFUND_PAYMENT_STATE_UPDATE_INCOMPLETE");
            }
        }, WEBHOOK_RETRIES, WEBHOOK_RETRY_DELAY_MS);

        return { status: "OK", recorded: !existingRefundMovement };
    } catch (error) {
        _handleError(error, "processCompletedEcommerceRefund", traceId);
        throw error;
    }
}

// Stable Velo order-updated fallback: recheck only orders already marked refunded.
async function _handleWixEcom_onOrderUpdated(eventPayload) {
    const traceId = makeTraceId("whook-order-updated-refund");
    try {
        const event = _readWixBackendEvent(eventPayload, "ORDER_UPDATED");
        if (!event) return { status: "REJECTED", reason: "INVALID_WIX_EVENT" };

        const eventId = _safeTrim(event?.metadata?.id);
        const order = _getNativeWixOrder(event);
        const orderId = _safeTrim(order?._id || order?.id);
        if (!eventId) throw new Error("ORDER_UPDATED_EVENT_ID_MISSING");
        if (!_looksLikeGuid(orderId)) {
            return { status: "OK", skipped: "ORDER_ID_MISSING" };
        }

        const paymentStatus = String(order?.paymentStatus || "").trim().toUpperCase();
        if (!["PARTIALLY_REFUNDED", "FULLY_REFUNDED"].includes(paymentStatus)) {
            return { status: "OK", skipped: "ORDER_NOT_REFUNDED" };
        }

        const alreadyProcessed = await isEventProcessed(eventId, "ORDER_UPDATED");

        // Re-run the idempotent refund resolver on event replay. This recovers
        // completed source transactions when a previous attempt committed the
        // fiscal projection but did not yet reserve their RAW snapshots.
        const channelResolution = await _resolveVerifiedOrderChannel(order, orderId, traceId);
        const verifiedOrder = channelResolution.order;
        if (channelResolution.channelType !== "WEB") {
            return await _routeNonWebOrderToManualReview({
                order: verifiedOrder,
                orderId,
                channelType: channelResolution.channelType,
                eventId,
                eventType: "ORDER_UPDATED",
                traceId,
            });
        }

        const verifiedPaymentStatus = String(verifiedOrder?.paymentStatus || "").trim().toUpperCase();
        const refundBookingIds = _normalizeBookingIds(
            (Array.isArray(verifiedOrder?.lineItems) ? verifiedOrder.lineItems : [])
                .filter((item) => item?.catalogReference?.appId === WIX_CATALOG_APP_IDS.BOOKINGS)
                .map((item) => item?.catalogReference?.catalogItemId)
        );
        const refundBookingLineAmounts = _getBookingLineAmountMap(verifiedOrder);
        if (refundBookingIds.length) {
            await _executeWithRetry(async () => {
                const sync = await _markCitasRefundedByBookingIds(
                    refundBookingIds,
                    orderId,
                    null,
                    verifiedPaymentStatus === "FULLY_REFUNDED",
                    traceId,
                    "PENDING",
                    refundBookingLineAmounts
                );
                if (sync.failedCount > 0 || sync.updatedCount !== sync.totalIds) {
                    throw new Error("REFUND_PAYMENT_STATE_UPDATE_INCOMPLETE");
                }
            }, WEBHOOK_RETRIES, WEBHOOK_RETRY_DELAY_MS);
        }
        const refundResult = await processOrderRefundTransactions(
            orderId,
            verifiedOrder?.currency,
            traceId,
            refundBookingLineAmounts
        );
        // The outer event-claim wrapper records ORDER_UPDATED after RAW refund
        // snapshots have been reserved. On replay, the existing marker remains
        // authoritative while this read-back restores the source refund list.
        return { status: "OK", orderId, ...(alreadyProcessed ? { duplicate: true } : {}), ...refundResult };
    } catch (error) {
        _handleError(error, "wixEcom_onOrderUpdated", traceId);
        throw error;
    }
}

// ============================================================================
// WEBHOOK: ORDER CANCELED
// ============================================================================

async function _handleWixEcom_onOrderCanceled(eventPayload) {
    const traceId = makeTraceId("whook-order-cancel");
    try {
        const event = await _readWixBackendEvent(eventPayload, "ORDER_CANCELED");
        if (!event) return { status: "REJECTED", reason: "INVALID_WIX_EVENT" };

        const order = _getNativeWixOrder(event) || {};
        const orderId =
            String(order?._id || order?.id || "").trim() || "unknown";
        if (orderId === "unknown") return { status: "OK" };

        const eventId =
            event?.metadata?.id || event?.eventId || event?._id || `cancel-order-${orderId}`;
        const alreadyProcessed = await isEventProcessed(eventId, "ORDER_CANCELED");
        if (alreadyProcessed) {
            log.info("EVENT_DUPLICATE_IGNORED", {
                eventId,
                eventType: "ORDER_CANCELED",
            });
            return { status: "OK", duplicate: true };
        }

        const lineItems = Array.isArray(order.lineItems)
            ? order.lineItems
            : [];
        // Native Wix cancellation/restock policy owns store stock. The handler
        // only updates the linked Bookings projection and event marker.
        const bookingsAppId = WIX_CATALOG_APP_IDS.BOOKINGS;
        const bookingIds = _normalizeBookingIds(
            lineItems
                .filter(
                    (item) => item?.catalogReference?.appId === bookingsAppId
                )
                .map((item) => item?.catalogReference?.catalogItemId)
        );
        const { allIds: relatedBookingIds } =
            await _expandBookingIdsWithPair(bookingIds);

        for (const bId of relatedBookingIds) {
            await _cancelNativeBookingWithoutNotifications(bId, traceId);
        }

        await markEventAsProcessed(eventId, "ORDER_CANCELED", traceId, {
            orderId,
            bookingIds,
        });
        return { status: "OK", eventId };
    } catch (error) {
        _handleError(error, "wixEcom_onOrderCanceled", traceId);
        throw error;
    }
}


// =============================================================================
// RECONCILIACION RESULT_UNKNOWN (CRON-11, SAGA-39) — SSOT v13.0
// =============================================================================
/**
 * Marca la transaccion IDEMPOTENCY como RESULT_UNKNOWN cuando la saga sabe
 * que el resultado de createBooking es incierto (uncertainStep presente en
 * los detalles del error normalizado). Es el productor del estado que consume
 * crons.reconcileUnknownTransactions; sin este enlace, las reservas con
 * timeout de pago quedaban en FAILED_RETRYABLE y nunca se reconciliaban.
 */
export async function markTransactionResultUnknown(pairToken, uncertainStep, traceId) {
    const id = _safeTrim(pairToken);
    if (!id) return { ok: false, reason: "NO_PAIR_TOKEN" };
    try {
        const doc = await dalGet(CONTROL_OPERATIVO_COL, id);
        if (!doc || !doc._id) return { ok: false, reason: "TX_NOT_FOUND" };
        let payload = {};
        try { payload = readControlPayload(doc); } catch (_e) { payload = {}; }
        if (payload.status === "COMPLETED") return { ok: true, reason: "ALREADY_COMPLETED" };
        payload.status = "RESULT_UNKNOWN";
        payload.uncertainStep = _safeTrim(uncertainStep) || "UNKNOWN_STEP";
        payload.unknownAt = new Date().toISOString();
        const updated = Object.assign({}, doc, {
            payload,
            traceId: _safeTrim(traceId) || doc.traceId,
        });
        await dalUpdate(CONTROL_OPERATIVO_COL, updated);
        log.info("markTransactionResultUnknown recorded", { traceId, pairToken: id, uncertainStep: payload.uncertainStep });
        return { ok: true };
    } catch (error) {
        log.error("markTransactionResultUnknown failed", { traceId, pairToken: id, error: error && error.message });
        return { ok: false, reason: (error && error.message) || "MARK_FAILED" };
    }
}

function _sameInstant(left, right) {
    const leftMs = Date.parse(left);
    const rightMs = Date.parse(right);
    return Number.isFinite(leftMs) && Number.isFinite(rightMs) && leftMs === rightMs;
}

function _isExactReaderBooking(booking, intent, now) {
    const slot = booking?.bookedEntity?.slot || {};
    const serviceId = _safeTrim(slot.serviceId);
    const resourceId = _safeTrim(slot.resource?._id || slot.resource?.id);
    const startDate = booking?.startDate || slot.startDate;
    const endDate = booking?.endDate || slot.endDate;
    const contactDetails = booking?.contactDetails || {};
    const createdDate = booking?.createdDate || booking?._createdDate;
    const createdMs = Date.parse(createdDate);
    const fromMs = Date.parse(intent.createdDateFrom);
    const toMs = now.getTime() + 120000;

    if (intent.bookingId && _safeTrim(booking?._id || booking?.id) !== intent.bookingId) return false;
    if (serviceId !== intent.serviceId || resourceId !== intent.resourceId) return false;
    if (!_sameInstant(startDate, intent.startDate) || !_sameInstant(endDate, intent.endDate)) return false;
    if (!Number.isFinite(createdMs) || !Number.isFinite(fromMs) || createdMs < fromMs || createdMs > toMs) return false;

    const readerContactId = _safeTrim(contactDetails.contactId);
    const readerEmail = _safeTrim(contactDetails.email).toLowerCase();
    if (intent.contactId && readerContactId && readerContactId !== intent.contactId) return false;
    if (intent.contactEmail && readerEmail !== intent.contactEmail.toLowerCase()) return false;
    if (intent.contactId && !readerContactId && !readerEmail) return false;
    return true;
}

async function _queryExactNativeBooking(intent, traceId) {
    if (
        !_looksLikeGuid(intent?.serviceId) ||
        !_looksLikeGuid(intent?.resourceId) ||
        !intent?.startDate ||
        !intent?.endDate ||
        !intent?.createdDateFrom ||
        (!intent?.contactId && !intent?.contactEmail)
    ) {
        return { status: "ERROR", reason: "WRITER_INTENT_CORRELATION_INCOMPLETE", candidates: [] };
    }

    const filter = {
        "bookedEntity.item.slot.serviceId": intent.serviceId,
        "bookedEntity.item.slot.resource.id": intent.resourceId,
        startDate: intent.startDate,
        endDate: intent.endDate,
        createdDate: {
            $gte: intent.createdDateFrom,
            $lte: new Date(Date.now() + 120000).toISOString(),
        },
    };
    if (intent.bookingId) filter.id = intent.bookingId;
    if (intent.contactId) filter["contactDetails.contactId"] = intent.contactId;
    else filter["contactDetails.email"] = intent.contactEmail.toLowerCase();

    const matches = [];
    let cursor = null;
    let exhausted = false;
    try {
        for (let page = 0; page < READER_V2_MAX_PAGES; page++) {
            const query = {
                filter,
                cursorPaging: {
                    limit: READER_V2_PAGE_LIMIT,
                    ...(cursor ? { cursor } : {}),
                },
            };
            const response = await withTimeout(
                queryExtendedBookingsElevated(query, {}),
                20000,
                "bookings.readerV2.queryExtendedBookings"
            );
            const rows = Array.isArray(response?.extendedBookings) ? response.extendedBookings : [];
            for (const wrapper of rows) {
                const booking = wrapper?.booking || wrapper;
                if (_isExactReaderBooking(booking, intent, new Date())) matches.push(booking);
                if (matches.length > 1) {
                    return { status: "AMBIGUOUS", reason: "READER_MULTIPLE_EXACT_MATCHES", candidates: matches };
                }
            }
            cursor = response?.pagingMetadata?.cursors?.next || null;
            if (!cursor) {
                exhausted = true;
                break;
            }
        }
    } catch (error) {
        log.warn("Bookings Reader V2 query failed during unknown writer recovery", {
            traceId,
            serviceId: intent.serviceId,
            error: error?.message,
        });
        return { status: "ERROR", reason: "READER_QUERY_FAILED", candidates: [] };
    }

    if (!exhausted) {
        return { status: "AMBIGUOUS", reason: "READER_PAGE_LIMIT_REACHED", candidates: matches };
    }
    if (matches.length === 1) return { status: "FOUND", booking: matches[0], candidates: matches };
    return { status: "NOT_FOUND", reason: "READER_NO_EXACT_MATCH", candidates: [] };
}

async function _persistReaderBookingProjection(booking, intent, pairToken, traceId) {
    const slot = booking?.bookedEntity?.slot || {};
    const bookingId = _safeTrim(booking?._id || booking?.id);
    const serviceId = _safeTrim(slot.serviceId || intent.serviceId);
    const resourceId = _safeTrim(slot.resource?._id || slot.resource?.id || intent.resourceId);
    const scheduleId = _safeTrim(slot.scheduleId || booking?.bookedEntity?.schedule?.scheduleId || intent.scheduleId);
    const startDate = booking?.startDate || slot.startDate || intent.startDate;
    const endDate = booking?.endDate || slot.endDate || intent.endDate;
    if (!_looksLikeGuid(bookingId) || !_looksLikeGuid(serviceId) ||
        !_looksLikeGuid(resourceId) || !_looksLikeGuid(scheduleId) ||
        !startDate || !endDate) {
        return { ok: false, reason: "READER_BOOKING_PROJECTION_FIELDS_INCOMPLETE" };
    }

    const totalAmount = parseFiniteNumber(intent?.totalAmount) ?? Number.NaN;
    if (!Number.isFinite(totalAmount) || totalAmount < 0) {
        return { ok: false, reason: "READER_BOOKING_TOTAL_AMOUNT_INVALID" };
    }
    const rawRevision = booking?.revision;
    const revision = rawRevision === undefined || rawRevision === null
        ? 1
        : parseFiniteNumber(rawRevision) ?? Number.NaN;
    if (!Number.isSafeInteger(revision) || revision <= 0) {
        return { ok: false, reason: "READER_BOOKING_REVISION_INVALID" };
    }

    const contactDetails = booking?.contactDetails || {};
    const persisted = await _persistBooking({
        bookingId,
        serviceId,
        scheduleId,
        resourceId,
        startDate,
        endDate,
        bookingType: intent.bookingType,
        revision,
        bookingStatus: booking?.status || intent.bookingStatus,
        paymentStatus: booking?.paymentStatus || intent.paymentStatus,
        totalAmount,
        pairToken,
        contactDetails: {
            firstName: contactDetails.firstName || "",
            lastName: contactDetails.lastName || "",
            email: contactDetails.email || intent.contactEmail || "",
            contactId: contactDetails.contactId || intent.contactId || undefined,
            memberId: contactDetails.memberId || undefined,
        },
        thirdPartyId: booking?.thirdPartyId || null,
        privacyNoticeVersion: intent.privacyNoticeVersion || null,
        privacyNoticeAcceptedAt: intent.privacyNoticeAcceptedAt || null,
        privacyNoticePurpose: intent.privacyNoticePurpose || null,
        meta: {
            ...(intent.meta && typeof intent.meta === "object" ? intent.meta : {}),
            pairToken,
            writerRecovery: "BOOKINGS_READER_V2",
            writerPhase: intent.phase,
            readerCreatedDate: booking?.createdDate || booking?._createdDate || null,
            readerStatus: booking?.status || null,
        },
        insertOnly: true,
        traceId,
    }, traceId);

    if (!persisted?.item || _safeTrim(persisted.item.bookingId) !== bookingId) {
        return { ok: false, reason: "READER_CITAS_PROJECTION_FAILED", bookingId };
    }
    return {
        ok: true,
        bookingId,
        bookingStatus: _safeTrim(booking?.status).toUpperCase(),
        item: persisted.item,
    };
}

async function _recoverUnknownWriterFromReader(pairToken, payload, existingCitas, traceId) {
    const writerIntent = payload?.writerIntent;
    const phases = writerIntent?.phases && typeof writerIntent.phases === "object"
        ? writerIntent.phases
        : null;
    if (!phases || !phases.F1) {
        return { attempted: false, complete: false, reason: "WRITER_INTENT_NOT_AVAILABLE", bookingIds: [] };
    }

    const isDual = writerIntent.isDual === true || writerIntent.bookingType === "DUAL";
    const expected = isDual ? ["F1", "F2"] : ["F1"];
    const existingRows = Array.isArray(existingCitas) ? existingCitas : [];
    const phaseResults = {};
    for (const phaseKey of expected) {
        const intent = phases[phaseKey];
        if (!intent) {
            phaseResults[phaseKey] = { status: "MISSING_INTENT", reason: "PHASE_INTENT_MISSING" };
            continue;
        }
        const expectedType = intent.bookingType;
        const projected = existingRows.filter((row) =>
            normalizeBookingType(row?.bookingType) === expectedType &&
            _looksLikeGuid(_safeTrim(row?.bookingId))
        );
        if (projected.length === 1) {
            phaseResults[phaseKey] = {
                status: "FOUND",
                bookingId: _safeTrim(projected[0].bookingId),
                bookingStatus: _safeTrim(projected[0].bookingStatus).toUpperCase(),
                intentStatus: _safeTrim(intent.status).toUpperCase(),
                source: "CITAS_F2",
            };
            continue;
        }
        if (projected.length > 1) {
            phaseResults[phaseKey] = { status: "AMBIGUOUS", reason: "CITAS_PHASE_DUPLICATED" };
            continue;
        }

        const readerResult = await _queryExactNativeBooking(intent, traceId);
        if (readerResult.status !== "FOUND") {
            phaseResults[phaseKey] = {
                status: readerResult.status,
                reason: readerResult.reason,
                candidateCount: readerResult.candidates?.length || 0,
            };
            continue;
        }
        let projection;
        try {
            projection = await _persistReaderBookingProjection(
                readerResult.booking,
                intent,
                pairToken,
                traceId
            );
        } catch (projectionError) {
            phaseResults[phaseKey] = { status: "ERROR", reason: "READER_CITAS_PROJECTION_EXCEPTION", error: projectionError?.message };
            continue;
        }
        if (!projection.ok) {
            phaseResults[phaseKey] = { status: "ERROR", reason: projection.reason };
            continue;
        }
        phaseResults[phaseKey] = {
            status: "FOUND",
            bookingId: projection.bookingId,
            bookingStatus: projection.bookingStatus,
            intentStatus: _safeTrim(intent.status).toUpperCase(),
            source: "BOOKINGS_READER_V2",
        };
        phases[phaseKey] = {
            ...intent,
            status: "RECONCILED",
            bookingId: projection.bookingId,
            readerStatus: projection.bookingStatus,
            reconciledAt: new Date().toISOString(),
        };
    }

    const bookingIds = expected
        .map((phaseKey) => phaseResults[phaseKey]?.bookingId)
        .filter((id) => _looksLikeGuid(id));
    const allFound = expected.every((phaseKey) => phaseResults[phaseKey]?.status === "FOUND");
    const allCompensated = allFound && expected.every((phaseKey) =>
        ["COMPENSATED", "TERMINAL"].includes(_safeTrim(phaseResults[phaseKey]?.intentStatus).toUpperCase())
    );
    const anyCompensated = expected.some((phaseKey) =>
        ["COMPENSATED", "COMPENSATION_PENDING", "TERMINAL"].includes(_safeTrim(phaseResults[phaseKey]?.intentStatus).toUpperCase())
    );
    const anyCanceled = expected.some((phaseKey) => phaseResults[phaseKey]?.bookingStatus === "CANCELED");
    const anyActive = expected.some((phaseKey) => ["CREATED", "CONFIRMED", "PENDING"].includes(phaseResults[phaseKey]?.bookingStatus));

    let outcome = "REPAIR_REQUIRED";
    if (allFound && allCompensated && !anyActive) outcome = "FAILED_FINAL";
    else if (allFound && !(isDual && anyCanceled && anyActive)) outcome = "COMPLETED";
    else if (allFound && anyCompensated) outcome = "REPAIR_REQUIRED";

    return {
        attempted: true,
        complete: outcome === "COMPLETED",
        terminalFailure: outcome === "FAILED_FINAL",
        outcome,
        reason: allFound
            ? (outcome === "REPAIR_REQUIRED" ? "DUAL_COMPENSATION_STATE_MIXED" : null)
            : Object.values(phaseResults).find((result) => result.status !== "FOUND")?.reason || "READER_PHASES_INCOMPLETE",
        bookingIds,
        phaseResults,
        writerIntent: { ...writerIntent, phases },
    };
}

/**
 * Reconcilia una transaccion RESULT_UNKNOWN usando las proyecciones CitasF2.
 * CitasF2 no demuestra por si sola que Wix no haya creado un booking cuando
 * el Writer devuelve timeout. Solo se cierra automaticamente si la proyeccion
 * es completa: una fila SIMPLE o exactamente un par DUAL_F1 + DUAL_F2.
 * Los estados ambiguos pasan a REPAIR_REQUIRED y bloquean reintentos ciegos.
 */
export async function reconcileUnknownTransaction(txId, traceId) {
    const id = _safeTrim(txId);
    if (!id) return { ok: false, reason: "NO_TX_ID" };
    try {
        const doc = await dalGet(CONTROL_OPERATIVO_COL, id);
        if (!doc || !doc._id) return { ok: false, reason: "TX_NOT_FOUND" };

        let payload = {};
        try { payload = readControlPayload(doc); } catch (_e) { payload = {}; }
        if (payload.status !== "RESULT_UNKNOWN") {
            return { ok: true, reconciled: false, reason: "NOT_RESULT_UNKNOWN" };
        }

        let existing = [];
        let queryFailed = false;
        try {
            const res = await dalQuery(CITAS_COL)
                .eq(BOOKING_FIELDS.PAIR_TOKEN || "pairToken", id)
                .limit(5)
                .find({ consistencyMode: "strong" });
            existing = (res && res.items) || [];
        } catch (queryErr) {
            queryFailed = true;
            log.warn("reconcileUnknownTransaction CitasF2 query failed", {
                traceId,
                txId: id,
                error: queryErr && queryErr.message,
            });
        }

        const hasCanonicalType = (row, expectedType) => {
            const rawType = _safeTrim(row?.bookingType);
            return Boolean(rawType) &&
                normalizeBookingType(rawType) === expectedType;
        };
        const simpleRows = existing.filter((row) =>
            hasCanonicalType(row, BOOKING_TYPE.SIMPLE)
        );
        const f1Rows = existing.filter((row) =>
            hasCanonicalType(row, BOOKING_TYPE.DUAL_F1)
        );
        const f2Rows = existing.filter((row) =>
            hasCanonicalType(row, BOOKING_TYPE.DUAL_F2)
        );

        const simpleBookingId = _safeTrim(simpleRows[0]?.bookingId);
        const f1BookingId = _safeTrim(f1Rows[0]?.bookingId);
        const f2BookingId = _safeTrim(f2Rows[0]?.bookingId);
        const simpleComplete =
            !queryFailed &&
            existing.length === 1 &&
            simpleRows.length === 1 &&
            _looksLikeGuid(simpleBookingId);
        const dualComplete =
            !queryFailed &&
            existing.length === 2 &&
            f1Rows.length === 1 &&
            f2Rows.length === 1 &&
            _looksLikeGuid(f1BookingId) &&
            _looksLikeGuid(f2BookingId) &&
            f1BookingId !== f2BookingId;

        if (simpleComplete || dualComplete) {
            const bookingIds = simpleComplete
                ? [simpleBookingId]
                : [f1BookingId, f2BookingId];
            payload.status = "COMPLETED";
            payload.reconciledBy = "CRON-11";
            payload.reconciledAt = new Date().toISOString();
            payload.bookingIds = bookingIds;
            payload.reconciliationMode = simpleComplete ? "SIMPLE_PROJECTION" : "DUAL_PROJECTIONS";
            await dalUpdate(CONTROL_OPERATIVO_COL, Object.assign({}, doc, {
                payload,
                traceId: _safeTrim(traceId) || doc.traceId,
            }));
            log.info("reconcileUnknownTransaction resolved COMPLETED", {
                traceId,
                txId: id,
                bookingCount: bookingIds.length,
            });
            return { ok: true, reconciled: true, bookingIds };
        }

        // CitasF2 partial/absent is not evidence that Wix Bookings did not
        // create the booking. Query the native Reader V2 using the intent
        // persisted before each Writer call, then require one exact candidate.
        const readerRecovery = await _recoverUnknownWriterFromReader(id, payload, existing, traceId);
        if (readerRecovery.attempted) {
            payload.writerIntent = readerRecovery.writerIntent || payload.writerIntent;
            payload.readerRecovery = {
                attemptedAt: new Date().toISOString(),
                outcome: readerRecovery.outcome || "REPAIR_REQUIRED",
                reason: readerRecovery.reason || null,
                phaseResults: readerRecovery.phaseResults || {},
            };
            if (readerRecovery.outcome === "COMPLETED" || readerRecovery.outcome === "FAILED_FINAL") {
                const resolvedIntent = payload.writerIntent && typeof payload.writerIntent === "object"
                    ? { ...payload.writerIntent }
                    : {};
                const resolvedPhases = resolvedIntent.phases && typeof resolvedIntent.phases === "object"
                    ? { ...resolvedIntent.phases }
                    : {};
                for (const phaseKey of Object.keys(resolvedPhases)) {
                    const phase = { ...resolvedPhases[phaseKey] };
                    delete phase.contactEmail;
                    resolvedPhases[phaseKey] = phase;
                }
                payload.writerIntent = { ...resolvedIntent, phases: resolvedPhases, contactEmailClearedAt: new Date().toISOString() };
                payload.status = readerRecovery.outcome;
                payload.manualReconciliationRequired = false;
                payload.reconciledBy = "CRON-11-BOOKINGS-READER-V2";
                payload.reconciledAt = new Date().toISOString();
                payload.bookingIds = readerRecovery.bookingIds || [];
                payload.reconciliationMode = "BOOKINGS_READER_V2";
                await dalUpdate(CONTROL_OPERATIVO_COL, Object.assign({}, doc, {
                    payload,
                    traceId: _safeTrim(traceId) || doc.traceId,
                }));
                log.info("reconcileUnknownTransaction resolved from native Reader V2", {
                    traceId,
                    txId: id,
                    outcome: readerRecovery.outcome,
                    bookingCount: payload.bookingIds.length,
                });
                return {
                    ok: true,
                    reconciled: true,
                    failedFinal: readerRecovery.outcome === "FAILED_FINAL",
                    bookingIds: payload.bookingIds,
                    mode: "BOOKINGS_READER_V2",
                };
            }
        }

        // Absence or ambiguity in both the projection and native Reader keeps
        // the idempotency guard non-terminal. Never retry the Writer blindly.
        const knownBookingIds = Array.from(new Set([
            ...existing.map((row) => _safeTrim(row?.bookingId)),
            ...(readerRecovery.bookingIds || []),
        ])).filter((bookingId) => _looksLikeGuid(bookingId));
        const reconciliationReason = readerRecovery.attempted
            ? (readerRecovery.reason || "READER_PHASES_INCOMPLETE")
            : queryFailed
                ? "CITAS_QUERY_FAILED"
                : existing.length === 0
                    ? "NO_CITAS_PROJECTION"
                    : existing.length === 1
                        ? "PARTIAL_CITAS_PROJECTION"
                        : "CITAS_PROJECTION_SHAPE_INVALID";

        payload.status = "REPAIR_REQUIRED";
        payload.manualReconciliationRequired = true;
        payload.reconciliationReason = reconciliationReason;
        payload.knownBookingIds = knownBookingIds;
        payload.reconciliationRequiredAt = new Date().toISOString();
        payload.reconciledBy = "CRON-11";
        await dalUpdate(CONTROL_OPERATIVO_COL, Object.assign({}, doc, {
            payload,
            traceId: _safeTrim(traceId) || doc.traceId,
        }));
        await notifyOperationalAlert({
            alertType: "BOOKING_RESULT_UNKNOWN",
            severity: "ERROR",
            message: "Booking Writer outcome requires manual reconciliation.",
            data: {
                pairToken: id,
                serviceId: _safeTrim(doc.serviceId || payload.serviceId),
                uncertainStep: _safeTrim(payload.uncertainStep),
                reconciliationReason,
                existingCount: existing.length,
                knownBookingIds,
            },
            traceId: _safeTrim(traceId) || doc.traceId,
            dedupeKey: "BOOKING_RESULT_UNKNOWN_" + id,
            source: "BOOKING_RECONCILIATION",
        });

        log.error("reconcileUnknownTransaction requires manual repair", {
            traceId,
            txId: id,
            reason: reconciliationReason,
            existingCount: existing.length,
            knownBookingIds,
        });
        return {
            ok: true,
            reconciled: false,
            reason: "MANUAL_RECONCILIATION_REQUIRED",
            reconciliationReason,
            existingCount: existing.length,
        };
    } catch (error) {
        log.error("reconcileUnknownTransaction failed", {
            traceId,
            txId: id,
            error: error && error.message,
        });
        return { ok: false, reason: (error && error.message) || "RECONCILE_FAILED" };
    }
}


// ============================================================================
// ATOMIC EVENT CLAIM BOUNDARY
// Every Wix event handler acquires a durable, event-type-scoped claim before
// any domain side effect. The legacy WEBHOOK_EVENT marker remains append-only.
 // ============================================================================
async function _runClaimedWixEvent(eventPayload, eventType, handler) {
    const eventId = _safeTrim(eventPayload?.metadata?.id || "");
    if (!eventId) throw new Error("WIX_EVENT_METADATA_ID_REQUIRED");
    const traceId = makeTraceId("webhook-claim");
    const order = _getNativeWixOrder(eventPayload) || {};
    const booking = eventPayload?.data?.booking || eventPayload?.entity || {};
    const relatedEntityIds = {
        orderId: _safeTrim(order?._id || order?.id) || null,
        bookingId: _safeTrim(booking?._id || booking?.id) || null,
        entityId: _safeTrim(eventPayload?.entity?._id || eventPayload?.entity?.id ||
            booking?._id || booking?.id || order?._id || order?.id) || null,
    };
    return runWithWebhookEventClaim({
        eventId,
        eventType,
        traceId,
        relatedEntityIds,
        handler: async () => {
            const result = await handler(eventPayload);

            // A pending PSP transaction keeps this native event retryable.
            // Completed sibling refunds have already been captured above and their
            // fiscal projections are idempotent on redelivery.
            if (result?.pendingRefundTransactions === true) {
                const failure = new Error("REFUND_TRANSACTIONS_PENDING");
                failure.code = "REFUND_TRANSACTIONS_PENDING";
                throw failure;
            }

            if (!(await isEventProcessed(eventId, eventType))) {
                const order = _getNativeWixOrder(eventPayload) || {};
                const booking = eventPayload?.data?.booking ||
                    eventPayload?.entity ||
                    {};
                await markEventAsProcessed(eventId, eventType, traceId, {
                    outcome: result?.status || "HANDLER_RETURNED",
                    reasonCode: result?.reason || result?.skipped || null,
                    orderId: _safeTrim(order?._id || order?.id) || null,
                    bookingId: _safeTrim(booking?._id || booking?.id) || null,
                    markerFallback: true,
                });
            }

            return result;
        },
    });
}

// Wix Velo's documented module prefix is event-specific: Created/Rescheduled use wixBookings_,
// while Confirmed/Canceled use wixBookingsV2_. Keep these exports exact; domain handlers stay internal.
export async function wixBookingsV2_onBookingConfirmed(eventPayload) {
    return _runClaimedWixEvent(
        eventPayload,
        "BOOKING_CONFIRMED",
        _handleWixBookingsV2_onBookingConfirmed
    );
}

export async function wixBookings_onBookingCreated(eventPayload) {
    return _runClaimedWixEvent(
        eventPayload,
        "BOOKING_CREATED",
        _handleWixBookingsV2_onBookingCreated
    );
}

export async function wixBookings_onBookingRescheduled(eventPayload) {
    return _runClaimedWixEvent(
        eventPayload,
        "BOOKING_RESCHEDULED",
        _handleWixBookingsV2_onBookingRescheduled
    );
}

export async function wixBookingsV2_onBookingUpdated(eventPayload) {
    return _runClaimedWixEvent(
        eventPayload,
        "BOOKING_UPDATED",
        _handleWixBookingsV2_onBookingUpdated
    );
}

export async function wixBookingsV2_onBookingCanceled(eventPayload) {
    return _runClaimedWixEvent(
        eventPayload,
        "BOOKING_CANCELED",
        _handleWixBookingsV2_onBookingCanceled
    );
}

export async function wixEcom_onOrderCreated(eventPayload) {
    return _runClaimedWixEvent(
        eventPayload,
        "ORDER_CREATED",
        _handleWixEcom_onOrderCreated
    );
}

export async function wixEcom_onOrderPaymentStatusUpdated(eventPayload) {
    return _runClaimedWixEvent(
        eventPayload,
        "ORDER_PAYMENT_STATUS_UPDATED",
        _handleWixEcom_onOrderPaymentStatusUpdated
    );
}

export async function wixEcom_onOrderUpdated(eventPayload) {
    return _runClaimedWixEvent(
        eventPayload,
        "ORDER_UPDATED",
        _handleWixEcom_onOrderUpdated
    );
}

export async function wixEcom_onOrderCanceled(eventPayload) {
    return _runClaimedWixEvent(
        eventPayload,
        "ORDER_CANCELED",
        _handleWixEcom_onOrderCanceled
    );
}
