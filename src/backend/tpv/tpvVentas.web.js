import { Permissions, webMethod } from "wix-web-module";
import { enforceTpvRateLimit, getTpvIdentityContext, requireTpvStaffCollaboratorAccess } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { validateSaleDraft } from "backend/tpv/tpvValidation";
import { error as tpvError, ok as tpvOk, pending as tpvPending } from "backend/tpv/tpvEnvelope";
import { prepareTpvSaleCatalog } from "backend/tpv/tpvSalePreparation";
import { assertTpvPaymentMethodsSupported } from "backend/tpv/tpvSalePreparationCore";
import { SUPPORTED_WRITE_V1_PAYMENT_METHODS, getTpvWriteV1Blockers } from "backend/tpv/tpvWriteV1Contract";
import { BUSINESS_COLLECTIONS, QA_RECORD_MARKERS_ENABLED, SDK_CONFIG, TPV_COLLECTIONS, TPV_PAYMENT_METHOD, TPV_RUNTIME_POLICY } from "backend/internalConfig";
import { CONSISTENCY, getItem, insertItem, updateItem } from "backend/dataAccess";
import { appendTpvAudit, insertTpvEvent, latestOpenTpvSession, latestTpvSession, withTpvSaleLock, withTpvSessionLock } from "backend/tpv/tpvRepository";
import { isValidTpvSessionId, toMinorUnits } from "backend/tpv/tpvUtils";
import { createTpvRecordMetadata } from "backend/tpv/tpvRecordNature";
import { getPruebaMarker, resolveQaRecordMarker, withPruebaPrefix } from "backend/qaRecordMarker";
import { createHash } from "node:crypto";
import { isValidNifOrEuVat } from "backend/validation";
import { appendAeatFiscalRecordForTpvSale } from "backend/aeatTpvEmission";
import { logger } from "backend/logger";
import { normalizeTpvError } from "backend/tpv/tpvError";
import { resolveTpvContact } from "backend/tpv/tpvNativeDirectory";
import { assertTpvSaleReplayMatches, prepareTpvPendingSalePayment, sumConfirmedTpvPayments } from "backend/tpv/tpvSaleResolutionCore";
import {
    addTpvNativeOfflinePayment,
    cancelTpvNativeOrder,
    createTpvNativeOrder,
    findTpvNativeOrderByExternalId,
    readTpvNativeOrder,
} from "backend/tpv/tpvNativeCommerce";

function _safeTpvErrorCode(error, fallbackCode) {
    return normalizeTpvError(error, fallbackCode).code;
}

async function readExisting(idempotencyKey) {
    return getItem(
        BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
        String(idempotencyKey || "").trim(),
        CONSISTENCY.STRONG
    );
}

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PREPARATION_MESSAGES = Object.freeze({
    TPV_LINES_REQUIRED_OR_LIMIT_EXCEEDED: "La venta debe contener entre 1 y 100 líneas.",
    TPV_LINE_TAX_CLASSIFICATION_UNSUPPORTED: "La línea no tiene una clasificación fiscal configurada para el TPV.",
    TPV_CATALOG_ITEM_ID_INVALID: "El identificador del producto o servicio no es válido.",
    TPV_CATALOG_PRODUCTS_NOT_FOUND: "No se han encontrado en Catalog V3 estos productos: {ids}. Actualiza el catálogo y vuelve a intentarlo.",
    TPV_INVALID_QUANTITY: "La cantidad debe ser un número entero positivo.",
    TPV_DISCOUNT_NOT_CONFIGURED: "Los descuentos no están habilitados para el TPV hasta disponer de una regla de autorización y cálculo en backend.",
    TPV_PRODUCT_NOT_AVAILABLE_IN_POS: "El producto no está disponible en el catálogo del TPV.",
    TPV_PRODUCT_VARIANTS_UNAVAILABLE: "El producto no tiene variantes vendibles disponibles.",
    TPV_PRODUCT_VARIANT_REQUIRED: "Selecciona una variante del producto antes de continuar.",
    TPV_PRODUCT_VARIANT_NOT_FOUND: "La variante seleccionada ya no está disponible en el catálogo.",
    TPV_SERVICE_NOT_AVAILABLE: "El servicio no está disponible en el catálogo actual.",
    TPV_SERVICE_TYPE_NOT_SUPPORTED: "El tipo de servicio no está habilitado para venta directa en el TPV.",
    TPV_SERVICE_PRICE_NOT_FIXED: "El servicio no tiene un precio fijo verificable en Bookings.",
    TPV_SERVICE_CATALOG_PAGE_INCOMPLETE: "No se ha podido consultar el catálogo completo de servicios.",
    TPV_PAYMENT_METHOD_NOT_VERIFIED: "Los bonos y tarjetas regalo requieren consultar y validar su saldo antes de aceptarse como pago.",
    TPV_CATALOG_PRICE_UNAVAILABLE: "Wix no ha devuelto un precio actual verificable para esta línea.",
    TPV_CATALOG_CURRENCY_MISMATCH: "El producto o servicio no está configurado en euros.",
    TPV_TAX_CALCULATION_FAILED: "Wix no ha podido calcular los impuestos de la venta.",
    TPV_TAX_RESULT_INCOMPLETE: "La respuesta fiscal de Wix está incompleta; no se puede validar la venta.",
    TPV_TAX_SETTINGS_UNAVAILABLE: "No se ha podido leer la configuración fiscal global de Wix.",
    TPV_TAX_PRICE_MODE_MISMATCH: "El modo de precio con o sin impuestos devuelto por Wix no coincide con la configuración global.",
    TPV_TAX_CURRENCY_MISMATCH: "El cálculo fiscal no ha devuelto la moneda EUR esperada.",
    TPV_TAX_RESULT_LINE_MISSING: "Wix no ha devuelto el cálculo fiscal de una de las líneas.",
    TPV_TAX_RESULT_LINE_INCONSISTENT: "El desglose fiscal devuelto por Wix no coincide con la línea de venta.",
    TPV_TAX_ROUNDING_MISMATCH: "Los totales fiscales de Wix no cuadran con el desglose por líneas.",
});

function preparationFailure(error, traceId) {
    const code = _safeTpvErrorCode(error, "TPV_SALE_PREPARATION_FAILED");
    const invalidProductIds = Array.isArray(error?.invalidProductIds) ? error.invalidProductIds : [];
    const message = (PREPARATION_MESSAGES[code] ||
        "No se ha podido preparar la venta con los datos actuales del catálogo y la configuración fiscal de Wix.")
        .replace("{ids}", invalidProductIds.join(", ") || "no identificados");
    return tpvError(
        code,
        message,
        [
            "No se ha registrado ninguna venta ni se ha iniciado ningún cobro.",
            "Actualiza el catálogo y vuelve a validar la venta.",
            "Si el error es fiscal, no modifiques manualmente el impuesto ni el precio en el navegador.",
        ],
        {
            persisted: false,
            retryable: false,
            traceId,
            technicalDetail: code,
            invalidProductIds: Array.isArray(error?.invalidProductIds) ? error.invalidProductIds : [],
        }
    );
}

function buildSaleReadiness(prepared, validated) {
    const containsProducts = prepared.lineas.some((line) => line.tipoLinea === "PRODUCTO");
    const writeV1Blockers = getTpvWriteV1Blockers({
        lineas: prepared.lineas,
        pagos: validated.pagos,
        totalVenta: validated.totalVenta,
    });
    // Payment authorization is an external gateway result, not a precondition
    // that may be hard-coded false before the transaction writer is reached.
    // Consumer-price presentation is already derived from the verified Wix
    // catalog/tax preparation; do not add a permanent synthetic blocker here.
    const saleReadinessBlockers = [...writeV1Blockers];
    // Native Wix Orders reserves/decrements Wix Stores stock when the POS order is placed.
    // The final stock decision is made by Create Order, never by a parallel custom ledger.
    return {
        containsProducts,
        inventoryManagedBy: "WIX_ECOM_ORDER",
        writeV1Blockers,
        saleReadinessBlockers,
    };
}

/**
 * Validates a sale using current Wix Catalog V3 / Bookings prices and Wix tax
 * calculation. Client-supplied prices, taxes and totals are deliberately ignored.
 */
export const validarVentaBorrador = webMethod(
    Permissions.Anyone,
    async (venta = {}) => {
        const traceId = makeTraceId("tpv-sale-prepare");
        try {
            const staffAccess = await requireTpvStaffCollaboratorAccess(traceId);
            const operatorId = "WIX_" + staffAccess.identityType + ":" + staffAccess.subjectId;
            await enforceTpvRateLimit(operatorId, traceId, "TPV_READ");
            assertTpvPaymentMethodsSupported(venta?.pagos);
            const prepared = await prepareTpvSaleCatalog(venta?.lineas);
            const validated = validateSaleDraft({
                lineas: prepared.lineas,
                pagos: venta?.pagos,
                subtotalNeto: prepared.subtotalNeto,
                impuestosTotal: prepared.impuestosTotal,
                totalVenta: prepared.totalVenta,
            });

            const lineas = validated.lineas.map((line, index) => ({
                ...line,
                concepto: withPruebaPrefix(line.concepto, venta?.recordMarker || "", "VENTA TPV"),
                taxGroupId: prepared.lineas[index].taxGroupId,
                desgloseImpuestos: prepared.lineas[index].desgloseImpuestos,
            }));

            const saleReadiness = buildSaleReadiness(prepared, validated);
            const { containsProducts, inventoryManagedBy, writeV1Blockers, saleReadinessBlockers } = saleReadiness;

            return tpvOk({
                ...validated,
                lineas,
                catalogVerified: true,
                taxVerified: true,
                commercialRecordReady: lineas.length > 0,
                paymentVerified: false,
                inventoryVerified: !containsProducts,
                inventoryManagedBy,
                consumerPricePresentationVerified: false,
                saleReady: saleReadinessBlockers.length === 0,
                saleReadinessBlockers,
                writeContractV1: {
                    eligible: writeV1Blockers.length === 0,
                    blockers: writeV1Blockers,
                },
                taxCalculation: {
                    currency: prepared.taxCurrency,
                    calculatorIds: prepared.taxCalculatorIds,
                    totalTax: prepared.taxSummary.totalTax,
                    totalTaxableAmount: prepared.taxSummary.totalTaxableAmount,
                    totalTaxIncludedInPrice: prepared.taxSummary.totalTaxIncludedInPrice,
                    taxIncludedInPrice: prepared.taxIncludedInPrice,
                },
                salePreparationVersion: "TPV_SALE_PREPARATION_V1",
                persisted: false,
            }, { traceId });
        } catch (error) {
            return preparationFailure(error, traceId);
        }
    }
);

function publicPaymentSelection(record) {
    return (Array.isArray(record.paymentSelection) ? record.paymentSelection : []).map((payment) => ({
        paymentIntentId: payment.paymentIntentId || null,
        createdDate: payment.createdDate || null,
        medioPago: payment.medioPago || "EFECTIVO",
        externalReference: payment.externalReference || null,
        externalPaymentConfirmed: payment.externalPaymentConfirmed === true,
        importe: payment.importe,
        importeCambio: payment.importeCambio,
        importeAplicado: payment.importeAplicado,
        amountMinor: payment.amountMinor || toMinorUnits(payment.importeAplicado, "PAYMENT_APPLIED"),
        confirmed: payment.confirmed === true,
        writeStatus: payment.writeStatus || null,
        paymentId: payment.paymentId || null,
        paymentStatus: payment.paymentStatus || null,
        orderPaymentStatus: payment.orderPaymentStatus || null,
        ledgerMovementId: payment.ledgerMovementId || null,
    }));
}

function salePaymentSummary(record) {
    const payments = Array.isArray(record.paymentSelection) ? record.paymentSelection : [];
    const amountPaidMinor = sumConfirmedTpvPayments(payments);
    const totalMinor = Number(record.totalVentaMinor);
    if (!Number.isSafeInteger(totalMinor) || totalMinor <= 0 || amountPaidMinor > totalMinor) {
        throw new Error("TPV_SALE_PAYMENT_TOTAL_INVALID");
    }
    const confirmedPayments = payments.filter((payment) =>
        payment.confirmed === true && Boolean(payment.ledgerMovementId)
    );
    const methods = [...new Set(confirmedPayments.map((payment) =>
        String(payment.medioPago || "").trim().toUpperCase()
    ).filter(Boolean))];
    const paymentStatus = amountPaidMinor === totalMinor
        ? "PAID"
        : amountPaidMinor > 0
            ? "PARTIALLY_PAID"
            : "NOT_PAID";
    return {
        payments,
        confirmedPayments,
        amountPaidMinor,
        pendingBalanceMinor: totalMinor - amountPaidMinor,
        paymentStatus: record.orderPaymentStatus === paymentStatus
            ? record.orderPaymentStatus
            : paymentStatus,
        medioPago: methods.length > 1 ? "MIXTO" : (methods[0] || record.medioPago || null),
        lastPayment: confirmedPayments[confirmedPayments.length - 1] || null,
        paymentPersisted: payments.length > 0 && payments.every((payment) => payment.confirmed === true),
        ledgerPersisted: payments.length > 0 && payments.every((payment) => Boolean(payment.ledgerMovementId)),
    };
}

async function salePendingEnvelope(record, {
    replayed,
    auditPersisted = true,
    auditErrorCode = null,
    paymentErrorCode = null,
    orderErrorCode = null,
    resolutionErrorCode = null,
    traceId,
}) {
    const summary = salePaymentSummary(record);
    const reason = !record.orderId
        ? record.draftOrderReason || "TPV_ORDER_RECONCILIATION_REQUIRED"
        : record.requiresReconciliation === true
            ? record.draftOrderReason || "TPV_SALE_RECONCILIATION_REQUIRED"
            : "TPV_SALE_PENDING_PAYMENT";
    const payment = summary.lastPayment;
    const selection = publicPaymentSelection(record);

    return tpvPending(reason, {
        saleId: record._id,
        saleStatus: record.status,
        sessionId: record.sessionId,
        orderId: record.orderId || null,
        idempotencyKey: record._id,
        totalVenta: record.totalVenta,
        totalVentaMinor: record.totalVentaMinor,
        subtotalNeto: record.subtotalNeto,
        impuestosTotal: record.impuestosTotal,
        lineas: Array.isArray(record.lineas) ? record.lineas : [],
        createdAt: record.createdAt || record._createdDate || null,
        currency: record.currency || "EUR",
        medioPago: summary.medioPago,
        paymentStatus: summary.paymentStatus,
        amountPaidMinor: summary.amountPaidMinor,
        pendingBalanceMinor: summary.pendingBalanceMinor,
        paymentId: payment?.paymentId || null,
        lastPayment: payment ? {
            paymentIntentId: payment.paymentIntentId || null,
            medioPago: payment.medioPago || "EFECTIVO",
            importe: payment.importe,
            importeCambio: payment.importeCambio,
            importeAplicado: payment.importeAplicado,
            amountMinor: payment.amountMinor || toMinorUnits(payment.importeAplicado, "PAYMENT_APPLIED"),
            paymentId: payment.paymentId || null,
            paymentStatus: payment.paymentStatus || null,
            orderPaymentStatus: payment.orderPaymentStatus || null,
            ledgerMovementId: payment.ledgerMovementId || null,
            externalReference: payment.externalReference || null,
            createdDate: payment.createdDate || null,
        } : null,
        paymentSelection: selection,
        ledgerMovementId: payment?.ledgerMovementId || null,
        orderPersisted: Boolean(record.orderId),
        paymentPersisted: summary.paymentPersisted,
        ledgerPersisted: summary.ledgerPersisted,
        requiresReconciliation: record.requiresReconciliation === true || !auditPersisted,
        persisted: true,
        replayed,
        retryable: false,
        solution: !record.orderId ? "RECONCILE_WIX_ORDER" :
            record.requiresReconciliation ? "RECONCILE_TPV_SIDE_EFFECTS" : "COLLECT_PAYMENT",
        sourceType: record.sourceType,
        auditPersisted,
        auditErrorCode,
        paymentErrorCode,
        orderErrorCode,
        resolutionErrorCode,
        resolutionAttempts: [
            { step: "operator-authorization", status: "VERIFIED" },
            { step: "catalog-and-tax-recalculation", status: "VERIFIED" },
            { step: "native-wix-order", status: record.orderId ? "PERSISTED" : "PENDING", reason: record.draftOrderReason || null },
            { step: "offline-payment", status: selection.length === 0 ? "NOT_APPLICABLE" : summary.paymentPersisted ? "PERSISTED" : "PENDING" },
            { step: "cash-ledger", status: selection.length === 0 ? "NOT_APPLICABLE" : summary.ledgerPersisted ? "PERSISTED" : "PENDING" },
            { step: "operational-audit", status: auditPersisted ? "PERSISTED" : "PENDING", ...(auditErrorCode ? { errorCode: auditErrorCode } : {}) },
        ],
        traceId,
    });
}

async function saleSuccessEnvelope(record, { replayed, auditPersisted, traceId }) {
    const summary = salePaymentSummary(record);
    if (summary.amountPaidMinor !== Number(record.totalVentaMinor) ||
        summary.paymentPersisted !== true || summary.ledgerPersisted !== true) {
        throw new Error("TPV_SALE_PAYMENT_NOT_FULLY_RECONCILED");
    }
    const aeatResult = auditPersisted === true
        ? await appendAeatFiscalRecordForTpvSale(record, traceId)
        : {
            status: "DEFERRED",
            code: "AEAT_TPV_AUDIT_NOT_PERSISTED",
            traceId,
        };
    const payment = summary.lastPayment;
    return tpvOk({
        saleId: record._id,
        status: record.status,
        sessionId: record.sessionId,
        orderId: record.orderId,
        idempotencyKey: record._id,
        totalVenta: record.totalVenta,
        totalVentaMinor: record.totalVentaMinor,
        subtotalNeto: record.subtotalNeto,
        impuestosTotal: record.impuestosTotal,
        lineas: Array.isArray(record.lineas) ? record.lineas : [],
        createdAt: record.createdAt || record._createdDate || null,
        currency: record.currency || "EUR",
        medioPago: summary.medioPago,
        paymentStatus: "PAID",
        amountPaidMinor: summary.amountPaidMinor,
        pendingBalanceMinor: 0,
        paymentId: payment?.paymentId || null,
        lastPayment: payment ? {
            paymentIntentId: payment.paymentIntentId || null,
            medioPago: payment.medioPago,
            importe: payment.importe,
            importeCambio: payment.importeCambio,
            importeAplicado: payment.importeAplicado,
            amountMinor: payment.amountMinor,
            paymentId: payment.paymentId,
            paymentStatus: payment.paymentStatus,
            orderPaymentStatus: payment.orderPaymentStatus,
            ledgerMovementId: payment.ledgerMovementId,
            externalReference: payment.externalReference || null,
            createdDate: payment.createdDate || null,
        } : null,
        paymentSelection: publicPaymentSelection(record),
        ledgerMovementId: payment?.ledgerMovementId || null,
        persisted: true,
        orderPersisted: true,
        paymentPersisted: true,
        ledgerPersisted: true,
        auditPersisted,
        requiresReconciliation: false,
        replayed,
        sourceType: record.sourceType,
        confirmedAt: record.confirmedAt || null,
        aeatStatus: aeatResult.status,
        aeatResult,
    }, { traceId });
}

async function persistSaleOfflinePayment(record, traceId, { deferReconciliationClear = false } = {}) {
    let current = record;
    let originalPayment = (current.paymentSelection || []).find((payment) =>
        payment?.confirmed !== true || !payment?.ledgerMovementId
    );
    if (!originalPayment) return { record: current, errorCode: null };

    let paymentIntentId = String(originalPayment.paymentIntentId || "").trim();
    if (!paymentIntentId) {
        const legacyWriteStatus = String(originalPayment.writeStatus || "NOT_STARTED").toUpperCase();
        if (!["NOT_STARTED", ""].includes(legacyWriteStatus)) {
            return { record: current, errorCode: "TPV_PAYMENT_INTENT_ID_MISSING_REQUIRES_RECONCILIATION" };
        }
        paymentIntentId = current._id;
        const createdDate = current.createdAt || current.recordTimestamp || new Date().toISOString();
        current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
            ...current,
            paymentSelection: (current.paymentSelection || []).map((payment) =>
                payment === originalPayment
                    ? {
                        ...payment,
                        paymentIntentId,
                        createdDate,
                        amountMinor: toMinorUnits(payment.importeAplicado, "PAYMENT_APPLIED"),
                    }
                    : payment
            ),
        });
        originalPayment = current.paymentSelection.find((payment) => payment.paymentIntentId === paymentIntentId);
    }
    const paymentMethod = String(originalPayment.medioPago || "").trim().toUpperCase();
    if (!SUPPORTED_WRITE_V1_PAYMENT_METHODS.includes(paymentMethod)) {
        return { record: current, errorCode: "TPV_PAYMENT_METHOD_UNSUPPORTED" };
    }
    const externalReference = String(originalPayment.externalReference || "").trim();
    if (paymentMethod !== TPV_PAYMENT_METHOD.EFECTIVO) {
        if (originalPayment.externalPaymentConfirmed !== true) {
            return { record: current, errorCode: "TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED" };
        }
        if (externalReference.length < 4 || externalReference.length > 100) {
            return { record: current, errorCode: "TPV_EXTERNAL_PAYMENT_REFERENCE_REQUIRED" };
        }
        if (Number(originalPayment.importeCambio || 0) !== 0) {
            return { record: current, errorCode: "TPV_EXTERNAL_PAYMENT_CHANGE_UNSUPPORTED" };
        }
    }

    const writeStatus = String(originalPayment.writeStatus ||
        (originalPayment.confirmed === true ? "CONFIRMED" : "NOT_STARTED")).toUpperCase();
    try {
        const priorPayments = (current.paymentSelection || []).filter((payment) =>
            payment.paymentIntentId !== paymentIntentId &&
            payment.confirmed === true &&
            Boolean(payment.ledgerMovementId)
        );
        const expectedPriorAmountMinor = sumConfirmedTpvPayments(priorPayments);
        const amountMinor = Number(originalPayment.amountMinor) ||
            toMinorUnits(originalPayment.importeAplicado, "PAYMENT_APPLIED");
        if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
            throw new Error("TPV_OFFLINE_PAYMENT_AMOUNT_INVALID");
        }

        if (writeStatus === "NOT_STARTED") {
            current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
                ...current,
                paymentSelection: (current.paymentSelection || []).map((payment) =>
                    payment.paymentIntentId === paymentIntentId
                        ? { ...payment, confirmed: false, writeStatus: "STARTED" }
                        : payment
                ),
                requiresReconciliation: true,
                draftOrderReason: "OFFLINE_PAYMENT_WRITE_STARTED",
            });
            originalPayment = current.paymentSelection.find((payment) => payment.paymentIntentId === paymentIntentId);
        }

        const payment = await addTpvNativeOfflinePayment(current.orderId, amountMinor, {
            paymentMethod,
            externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalReference,
            createdDate: originalPayment.createdDate,
            expectedPriorPaymentCount: priorPayments.length,
            expectedPriorAmountMinor,
            allowCreate: writeStatus === "NOT_STARTED",
        });
        if (payment.paymentMethod !== paymentMethod ||
            !["PARTIALLY_PAID", "PAID"].includes(payment.paymentStatus) ||
            payment.paymentRecordStatus !== "APPROVED") {
            throw new Error("TPV_OFFLINE_PAYMENT_READBACK_MISMATCH");
        }

        current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
            ...current,
            paymentSelection: (current.paymentSelection || []).map((entry) =>
                entry.paymentIntentId === paymentIntentId
                    ? {
                        ...entry,
                        confirmed: true,
                        writeStatus: "CONFIRMED",
                        paymentId: payment.paymentId,
                        amountMinor,
                        paymentStatus: payment.paymentRecordStatus,
                        orderPaymentStatus: payment.paymentStatus,
                    }
                    : entry
            ),
            orderPaymentStatus: payment.paymentStatus,
            requiresReconciliation: true,
            draftOrderReason: "TPV_PAYMENT_LEDGER_PENDING",
        });

        const saleCompleted = payment.paymentStatus === "PAID" &&
            sumConfirmedTpvPayments(current.paymentSelection) + amountMinor === Number(current.totalVentaMinor);
        const paymentRecordMarker = getPruebaMarker(current.lineas?.[0]?.concepto);
        const ledger = await insertTpvEvent(
            TPV_COLLECTIONS.PAGOS,
            current._id + ":PAYMENT:" + paymentIntentId,
            {
                sessionId: current.sessionId,
                saleId: current._id,
                orderId: current.orderId,
                paymentId: payment.paymentId,
                paymentIntentId,
                paymentMethod,
                externalReference: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO ? null : externalReference,
                externalPaymentConfirmed: paymentMethod === TPV_PAYMENT_METHOD.EFECTIVO
                    ? null
                    : originalPayment.externalPaymentConfirmed === true,
                amountMinor,
                saleCompleted,
                orderPaymentStatus: payment.paymentStatus,
                concept: (paymentRecordMarker ? paymentRecordMarker + " " : "") +
                    "Cobro TPV " + paymentMethod + " " + current._id + " " + paymentIntentId,
                operatorResourceId: current.operatorResourceId || null,
                operatorId: current.operatorId || null,
                traceId: current.traceId || traceId,
            }
        );
        const ledgerItem = ledger?.item || ledger?.data || ledger;
        const ledgerMovementId = String(ledgerItem?._id || ledgerItem?.transactionId || "");
        if (!/^TPV_[a-f0-9]{64}$/i.test(ledgerMovementId)) throw new Error("TPV_PAYMENT_LEDGER_ID_INVALID");

        const confirmedPayments = (current.paymentSelection || []).map((entry) =>
            entry.paymentIntentId === paymentIntentId
                ? { ...entry, ledgerMovementId, confirmed: true, writeStatus: "CONFIRMED" }
                : entry
        );
        const amountPaidMinor = sumConfirmedTpvPayments(confirmedPayments);
        const saleIsPaid = amountPaidMinor === Number(current.totalVentaMinor) &&
            payment.paymentStatus === "PAID";
        current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
            ...current,
            medioPago: [...new Set(confirmedPayments.map((entry) => entry.medioPago))].length > 1
                ? "MIXTO"
                : paymentMethod,
            paymentSelection: confirmedPayments,
            orderPaymentStatus: payment.paymentStatus,
            status: saleIsPaid ? "CONFIRMADA" : "PENDING_PAYMENT",
            requiresReconciliation: deferReconciliationClear,
            draftOrderReason: deferReconciliationClear ? "TPV_PAYMENT_AUDIT_PENDING" : null,
            ...(saleIsPaid && !current.confirmedAt ? { confirmedAt: new Date() } : {}),
        });
        return { record: current, errorCode: null };
    } catch (error) {
        const code = _safeTpvErrorCode(error, "TPV_OFFLINE_PAYMENT_RECONCILIATION_REQUIRED");
        try {
            current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
                ...current,
                requiresReconciliation: true,
                draftOrderReason: code,
            });
        } catch (updateError) {
            logger.error("TPV sale reconciliation marker update failed", {
                traceId,
                idempotencyKey: current._id,
                errorCode: _safeTpvErrorCode(updateError, "TPV_SALE_UPDATE_FAILED"),
            });
        }
        return { record: current, errorCode: code };
    }
}

async function resumeExistingSale(record, { buyer, replayed, traceId }) {
    let current = record;
    if (!current.orderId) {
        try {
            let recovered = await findTpvNativeOrderByExternalId({
                externalOrderId: current._id,
                startedAt: current.createdAt,
                buyer,
            });
            if (!recovered && buyer?.contactId) {
                recovered = await findTpvNativeOrderByExternalId({
                    externalOrderId: current._id,
                    startedAt: current.createdAt,
                    buyer: {},
                });
            }
            if (recovered) {
                if (recovered.status !== "APPROVED" || recovered.paymentStatus !== "NOT_PAID") {
                    throw new Error("TPV_WIX_ORDER_RECOVERED_WITH_UNEXPECTED_STATE");
                }
                current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
                    ...current,
                    orderId: recovered.orderId,
                    requiresReconciliation: (current.paymentSelection || []).length > 0,
                    draftOrderReason: (current.paymentSelection || []).length > 0 ? "OFFLINE_PAYMENT_PENDING" : null,
                });
            }
        } catch (error) {
            const code = _safeTpvErrorCode(error, "TPV_ORDER_RECONCILIATION_REQUIRED");
            try {
                current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
                    ...current,
                    requiresReconciliation: true,
                    draftOrderReason: code,
                });
            } catch (updateError) {
                logger.error("TPV order recovery marker update failed", {
                    traceId,
                    idempotencyKey: current._id,
                    errorCode: _safeTpvErrorCode(updateError, "TPV_SALE_UPDATE_FAILED"),
                });
            }
        }
    }

    let paymentErrorCode = null;
    if (current.orderId && Array.isArray(current.paymentSelection) && current.paymentSelection.some((payment) => payment.confirmed !== true || !payment.ledgerMovementId)) {
        const result = await persistSaleOfflinePayment(current, traceId);
        current = result.record;
        paymentErrorCode = result.errorCode;
    }

    let auditPersisted = true;
    let auditErrorCode = null;
    try {
        await appendSaleAudit(current, traceId);
    } catch (error) {
        auditPersisted = false;
        auditErrorCode = _safeTpvErrorCode(error, "TPV_SALE_AUDIT_WRITE_FAILED");
    }
    if (current.orderId) {
        try {
            await appendSaleOrderAudit(current, traceId);
        } catch (error) {
            auditPersisted = false;
            auditErrorCode = auditErrorCode || _safeTpvErrorCode(error, "TPV_ORDER_AUDIT_WRITE_FAILED");
        }
    }
    if ((current.paymentSelection || []).some((payment) => payment.confirmed === true && payment.ledgerMovementId)) {
        try {
            await appendSalePaymentAudit(current, traceId);
        } catch (error) {
            auditPersisted = false;
            auditErrorCode = auditErrorCode || _safeTpvErrorCode(error, "TPV_PAYMENT_AUDIT_WRITE_FAILED");
        }
    }
    if (!auditPersisted) {
        try {
            current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
                ...current,
                requiresReconciliation: true,
                draftOrderReason: auditErrorCode,
            });
        } catch (updateError) {
            logger.error("TPV sale audit marker update failed", {
                traceId,
                idempotencyKey: current._id,
                errorCode: _safeTpvErrorCode(updateError, "TPV_SALE_UPDATE_FAILED"),
            });
        }
    }

    const paymentReconciled = !current.paymentSelection?.length || current.paymentSelection.every((payment) =>
        payment.confirmed === true && Boolean(payment.ledgerMovementId)
    );
    if (auditPersisted && current.orderId && paymentReconciled && current.requiresReconciliation === true) {
        try {
            current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
                ...current,
                requiresReconciliation: false,
                draftOrderReason: null,
            });
        } catch (updateError) {
            logger.error("TPV sale reconciliation completion update failed", {
                traceId,
                idempotencyKey: current._id,
                errorCode: _safeTpvErrorCode(updateError, "TPV_SALE_UPDATE_FAILED"),
            });
        }
    }

    if (current.status === "CONFIRMADA" && current.requiresReconciliation !== true &&
        auditPersisted && current.paymentSelection?.length > 0 && current.paymentSelection.every((payment) => payment.ledgerMovementId)) {
        return await saleSuccessEnvelope(current, { replayed, auditPersisted, traceId });
    }
    return salePendingEnvelope(current, {
        replayed,
        auditPersisted,
        auditErrorCode,
        paymentErrorCode,
        traceId,
    });
}


function getSaleRecordMarker(record) {
    return getPruebaMarker(record?.lineas?.[0]?.concepto || "");
}

async function appendSaleAudit(record, traceId) {
    return appendTpvAudit({
        idempotencyKey: record._id + ":SALE_AUDIT",
        action: "VENTA_TPV_REGISTRADA",
        actorId: record.actorId || record.operatorId,
        entityType: "TRANSACCION_TPV",
        entityId: record._id,
        traceId: record.traceId || traceId,
        payload: {
            sessionId: record.sessionId,
            recordMarker: getSaleRecordMarker(record),
            subtotalNeto: record.subtotalNeto,
            impuestosTotal: record.impuestosTotal,
            totalVenta: record.totalVenta,
            lineCount: Array.isArray(record.lineas) ? record.lineas.length : 0,
            currency: record.currency,
            sourceType: record.sourceType,
            recordTimestamp: record.recordTimestamp,
            requestFingerprint: record.requestFingerprint,
        },
    });
}

async function appendSaleOrderAudit(record, traceId) {
    if (!record.orderId) return null;
    return appendTpvAudit({
        idempotencyKey: record._id + ":ORDER_AUDIT:" + String(sumConfirmedTpvPayments(record.paymentSelection || [])),
        action: "PEDIDO_WIX_TPV_VINCULADO",
        actorId: record.actorId || record.operatorId,
        entityType: "TRANSACCION_TPV",
        entityId: record._id,
        traceId: record.traceId || traceId,
        payload: {
            sessionId: record.sessionId,
            recordMarker: getSaleRecordMarker(record),
            orderId: record.orderId,
            externalOrderId: record._id,
            orderStatus: "APPROVED",
            paymentStatus: record.orderPaymentStatus || (record.status === "CONFIRMADA" ? "PAID" : "NOT_PAID"),
            currency: record.currency,
        },
    });
}

async function appendSalePaymentAudit(record, traceId) {
    const payments = (Array.isArray(record.paymentSelection) ? record.paymentSelection : [])
        .filter((payment) => payment?.confirmed === true && payment?.paymentId && payment?.ledgerMovementId);
    for (const payment of payments) {
        const paymentIntentId = String(payment.paymentIntentId || payment.paymentId);
        const paymentMethod = String(payment.medioPago || "").trim().toUpperCase();
        if (!SUPPORTED_WRITE_V1_PAYMENT_METHODS.includes(paymentMethod)) {
            throw new Error("TPV_PAYMENT_AUDIT_PAYMENT_METHOD_INVALID");
        }
        await appendTpvAudit({
            idempotencyKey: record._id + ":PAYMENT_AUDIT:" + paymentIntentId,
            action: "PAGO_TPV_CONFIRMADO",
            actorId: record.actorId || record.operatorId,
            entityType: "TRANSACCION_TPV",
            entityId: record._id,
            traceId: record.traceId || traceId,
            payload: {
                sessionId: record.sessionId,
            recordMarker: getSaleRecordMarker(record),
                orderId: record.orderId,
                paymentIntentId,
                paymentId: payment.paymentId,
                ledgerMovementId: payment.ledgerMovementId,
                amountTenderedMinor: toMinorUnits(payment.importe ?? payment.importeAplicado),
                changeMinor: toMinorUnits(payment.importeCambio || 0),
                amountAppliedMinor: Number(payment.amountMinor) || toMinorUnits(payment.importeAplicado),
                paymentMethod,
                paymentStatus: payment.paymentStatus || "APPROVED",
                orderPaymentStatus: payment.orderPaymentStatus || record.orderPaymentStatus || null,
                currency: record.currency,
            },
        });
    }
    return { paymentAuditCount: payments.length };
}

async function persistSaleAuditEntries(record, traceId, { includePayment = false } = {}) {
    const writers = [appendSaleAudit, appendSaleOrderAudit];
    if (includePayment) writers.push(appendSalePaymentAudit);
    let auditPersisted = true;
    let auditErrorCode = null;
    for (const writer of writers) {
        try {
            await writer(record, traceId);
        } catch (error) {
            auditPersisted = false;
            auditErrorCode = auditErrorCode || _safeTpvErrorCode(error, "TPV_SALE_AUDIT_WRITE_FAILED");
        }
    }
    return { auditPersisted, auditErrorCode };
}

async function appendSaleCancellationAudit(record, order, traceId, actorId) {
    return appendTpvAudit({
        idempotencyKey: record._id + ":CANCEL_AUDIT",
        action: "VENTA_TPV_CANCELADA",
        actorId: record.cancellationOperatorId || actorId,
        entityType: "TRANSACCION_TPV",
        entityId: record._id,
        traceId: record.traceId || traceId,
        payload: {
            sessionId: record.sessionId,
            recordMarker: getSaleRecordMarker(record),
            orderId: order.orderId,
            orderStatus: order.status,
            paymentStatus: order.paymentStatus,
            totalMinor: order.totalMinor,
            currency: order.currency,
        },
    });
}

export async function registrarVentaCore(input = {}, deps = {}) {
        const traceId = makeTraceId("tpv-sale-register");
        let idempotencyKey = "";
        let requestFingerprint = null;
        let customerContactId = null;
        let operatorResourceId = null;
        let fiscalRecipient = null;
        try {
            const staffAccess = await requireTpvStaffCollaboratorAccess(traceId);
            const operatorId = "WIX_" + staffAccess.identityType + ":" + staffAccess.subjectId;
            const operator = { ...staffAccess, operatorId };
            await enforceTpvRateLimit(operatorId, traceId);
            if (!operator.operatorId) throw new Error("TPV_OPERATOR_CONTEXT_UNAVAILABLE");
            idempotencyKey = String(input.idempotencyKey || "").trim();
            const sessionId = String(input.sessionId || "").trim();
            if (!UUID_V4.test(idempotencyKey)) throw new Error("TPV_IDEMPOTENCY_KEY_INVALID");
            if (!isValidTpvSessionId(sessionId)) throw new Error("TPV_SESSION_ID_INVALID");

            fiscalRecipient = input.fiscalRecipient == null ? null : (() => {
                const taxId = String(input.fiscalRecipient.taxId || "").trim().toUpperCase();
                const legalName = String(input.fiscalRecipient.legalName || "").trim();
                if (!isValidNifOrEuVat(taxId) || !legalName || legalName.length > 120) {
                    throw new Error("TPV_FISCAL_RECIPIENT_INVALID");
                }
                return { taxId, legalName };
            })();
            customerContactId = input.contactId ? String(input.contactId).trim() : null;
            if (customerContactId && !GUID.test(customerContactId)) {
                throw new Error("TPV_CUSTOMER_CONTACT_ID_INVALID");
            }
            operatorResourceId = staffAccess?.operatorResourceId || null;
            const pagosInput = Array.isArray(input.pagos) ? input.pagos : [];
            assertTpvPaymentMethodsSupported(pagosInput);

            const existingBeforeCatalog = await readExisting(idempotencyKey);
            if (existingBeforeCatalog) {
                return await withTpvSessionLock(sessionId, traceId, async () => {
                    const existing = await readExisting(idempotencyKey);
                    if (!existing) throw new Error("TPV_SALE_REPLAY_NOT_FOUND");
                    assertTpvSaleReplayMatches(existing, {
                        sessionId,
                        lineas: input.lineas,
                        pagos: pagosInput,
                        operatorResourceId,
                        customerContactId,
                        fiscalRecipient,
                        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
                    });
                    return resumeExistingSale(existing, {
                        buyer: customerContactId ? { contactId: customerContactId } : {},
                        replayed: true,
                        traceId,
                    });
                });
            }

            const prepared = await prepareTpvSaleCatalog(input.lineas);
            const validated = validateSaleDraft({
                lineas: prepared.lineas,
                pagos: pagosInput,
                subtotalNeto: prepared.subtotalNeto,
                impuestosTotal: prepared.impuestosTotal,
                totalVenta: prepared.totalVenta,
            });
            const operationTimestamp = new Date();
            const recordMarker = resolveQaRecordMarker(input?.recordMarker, {
                enabled: deps.qaRecordMarkersEnabled ?? QA_RECORD_MARKERS_ENABLED,
                idempotencyKey,
                sessionId,
                occurredAt: operationTimestamp,
            });
            const lineas = validated.lineas.map((line, index) => ({
                ...line,
                concepto: withPruebaPrefix(line.concepto, recordMarker, "VENTA TPV"),
                taxGroupId: prepared.lineas[index].taxGroupId,
                desgloseImpuestos: prepared.lineas[index].desgloseImpuestos,
            }));
            const readiness = buildSaleReadiness(prepared, validated);
            if (readiness.saleReadinessBlockers.length > 0) {
                throw new Error("TPV_SALE_NOT_READY:" + readiness.saleReadinessBlockers.join(","));
            }

            requestFingerprint = createHash("sha256").update(JSON.stringify({
                sessionId,
                lineas,
                pagos: validated.pagos,
                operatorResourceId,
                customerContactId,
                ...(fiscalRecipient ? { fiscalRecipient } : {}),
                sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
            })).digest("hex");

            return await withTpvSessionLock(sessionId, traceId, async () => {
                const existing = await readExisting(idempotencyKey);
                if (existing) {
                    assertTpvSaleReplayMatches(existing, {
                        sessionId,
                        lineas: input.lineas,
                        pagos: pagosInput,
                        operatorResourceId,
                        customerContactId,
                        fiscalRecipient,
                        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
                    });
                    return resumeExistingSale(existing, {
                        buyer: customerContactId ? { contactId: customerContactId } : {},
                        replayed: true,
                        traceId,
                    });
                }

                const session = await latestOpenTpvSession();
                if (!session || session.sessionId !== sessionId) {
                    throw new Error("TPV_SESSION_NOT_OPEN");
                }

                const recordMetadata = createTpvRecordMetadata({
                    sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
                    createdAt: operationTimestamp,
                    traceId,
                });
                const paymentSelection = validated.pagos.map((payment, index) => ({
                    ...payment,
                    paymentIntentId: `${idempotencyKey}:${index}`,
                    createdDate: operationTimestamp.toISOString(),
                    amountMinor: toMinorUnits(payment.importeAplicado, "PAYMENT_APPLIED"),
                    confirmed: false,
                    writeStatus: "NOT_STARTED",
                }));
                const record = {
                    ...recordMetadata,
                    _id: idempotencyKey,
                    sessionId,
                    customerContactId,
                    ...(fiscalRecipient ? { fiscalRecipient } : {}),
                    orderId: null,
                    lineas,
                    subtotalNeto: validated.subtotalNeto,
                    subtotalNetoMinor: toMinorUnits(validated.subtotalNeto, "SALE_SUBTOTAL"),
                    impuestosTotal: validated.impuestosTotal,
                    impuestosTotalMinor: toMinorUnits(validated.impuestosTotal, "SALE_TAX"),
                    totalVenta: validated.totalVenta,
                    totalVentaMinor: toMinorUnits(validated.totalVenta, "SALE_TOTAL"),
                    medioPago: paymentSelection.length === 1 ? paymentSelection[0].medioPago : null,
                    paymentSelection,
                    orderPaymentStatus: "NOT_PAID",
                    operatorId: operator?.operatorId || null,
                    operatorResourceId,
                    createdAt: recordMetadata.recordTimestamp,
                    status: "PENDING_PAYMENT",
                    sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
                    requiresReconciliation: true,
                    draftOrderReason: "TPV_ORDER_CREATE_PENDING",
                    requestFingerprint,
                    currency: SDK_CONFIG.CURRENCY_CODE,
                    traceId,
                };

                let saved;
                try {
                    saved = await insertItem(
                        BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
                        record
                    );
                    if (saved?.item) saved = saved.item;
                } catch (insertError) {
                    const concurrentWinner = await readExisting(idempotencyKey);
                    if (!concurrentWinner) throw insertError;
                    if (concurrentWinner.requestFingerprint !== requestFingerprint) {
                        throw new Error("TPV_IDEMPOTENCY_CONFLICT");
                    }
                    return resumeExistingSale(concurrentWinner, {
                        buyer: customerContactId ? { contactId: customerContactId } : {},
                        replayed: true,
                        traceId,
                    });
                }

                let orderErrorCode = null;
                try {
                    const buyer = customerContactId
                        ? await resolveTpvContact(customerContactId)
                        : {};
                    if (customerContactId && buyer.contactId !== customerContactId) {
                        throw new Error("TPV_CUSTOMER_CONTACT_MISMATCH");
                    }
                    const orderPrepared = {
                        ...prepared,
                        lineas: prepared.lineas.map((line, index) => ({
                            ...line,
                            concepto: lineas[index].concepto,
                        })),
                    };
                    const nativeOrder = await createTpvNativeOrder(
                        orderPrepared,
                        buyer,
                        idempotencyKey,
                        saved.createdAt
                    );
                    saved = await updateItem(
                        BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
                        {
                            ...saved,
                            orderId: nativeOrder.orderId,
                            orderPaymentStatus: nativeOrder.paymentStatus,
                            requiresReconciliation: paymentSelection.length > 0,
                            draftOrderReason: paymentSelection.length > 0 ? "OFFLINE_PAYMENT_PENDING" : null,
                        }
                    );
                } catch (error) {
                    orderErrorCode = _safeTpvErrorCode(error, "TPV_ORDER_CREATE_UNKNOWN");
                    try {
                        saved = await updateItem(
                            BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
                            {
                                ...saved,
                                requiresReconciliation: true,
                                draftOrderReason: orderErrorCode,
                            }
                        );
                    } catch (updateError) {
                        logger.error("TPV order recovery marker update failed", {
                            traceId,
                            idempotencyKey,
                            errorCode: _safeTpvErrorCode(updateError, "TPV_SALE_UPDATE_FAILED"),
                        });
                    }
                }

                let paymentErrorCode = null;
                if (saved.orderId && saved.paymentSelection?.length > 0) {
                    const paymentResult = await persistSaleOfflinePayment(saved, traceId);
                    saved = paymentResult.record;
                    paymentErrorCode = paymentResult.errorCode;
                }

                let auditPersisted = true;
                let auditErrorCode = null;
                try {
                    await appendSaleAudit(saved, traceId);
                } catch (error) {
                    auditPersisted = false;
                    auditErrorCode = _safeTpvErrorCode(error, "TPV_SALE_AUDIT_WRITE_FAILED");
                }
                if (saved.orderId) {
                    try {
                        await appendSaleOrderAudit(saved, traceId);
                    } catch (error) {
                        auditPersisted = false;
                        auditErrorCode = auditErrorCode || _safeTpvErrorCode(error, "TPV_ORDER_AUDIT_WRITE_FAILED");
                    }
                }
                if ((saved.paymentSelection || []).some((payment) => payment.confirmed === true && payment.ledgerMovementId)) {
                    try {
                        await appendSalePaymentAudit(saved, traceId);
                    } catch (error) {
                        auditPersisted = false;
                        auditErrorCode = auditErrorCode || _safeTpvErrorCode(error, "TPV_PAYMENT_AUDIT_WRITE_FAILED");
                    }
                }
                if (!auditPersisted) {
                    try {
                        saved = await updateItem(
                            BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
                            {
                                ...saved,
                                requiresReconciliation: true,
                                draftOrderReason: auditErrorCode,
                            }
                        );
                    } catch (updateError) {
                        logger.error("TPV sale audit recovery marker update failed", {
                            traceId,
                            idempotencyKey,
                            errorCode: _safeTpvErrorCode(updateError, "TPV_SALE_UPDATE_FAILED"),
                        });
                    }
                }

                if (saved.status === "CONFIRMADA" && saved.requiresReconciliation !== true &&
                    auditPersisted && salePaymentSummary(saved).paymentPersisted && salePaymentSummary(saved).ledgerPersisted) {
                    const success = await saleSuccessEnvelope(saved, {
                        replayed: false,
                        auditPersisted,
                        traceId,
                    });
                    return success;
                }

                return salePendingEnvelope(saved, {
                    replayed: false,
                    auditPersisted,
                    auditErrorCode,
                    paymentErrorCode,
                    orderErrorCode,
                    traceId,
                });
            });
        } catch (error) {
            const errorCode = _safeTpvErrorCode(error, "TPV_SALE_PERSISTENCE_FAILED");
            if (UUID_V4.test(idempotencyKey) && errorCode !== "TPV_IDEMPOTENCY_CONFLICT") {
                try {
                    const existing = await readExisting(idempotencyKey);
                    if (existing) {
                        return await withTpvSessionLock(existing.sessionId, traceId, async () => {
                            const current = await readExisting(idempotencyKey);
                            if (!current) throw new Error("TPV_SALE_REPLAY_NOT_FOUND");
                            assertTpvSaleReplayMatches(current, {
                                sessionId: existing.sessionId,
                                lineas: input.lineas,
                                pagos: Array.isArray(input.pagos) ? input.pagos : [],
                                operatorResourceId,
                                customerContactId,
                                fiscalRecipient,
                                sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
                            });
                            return resumeExistingSale(current, {
                                buyer: customerContactId ? { contactId: customerContactId } : {},
                                replayed: true,
                                traceId,
                            });
                        });
                    }
                } catch (recoveryError) {
                    const recoveryErrorCode = _safeTpvErrorCode(recoveryError, "TPV_SALE_RECOVERY_FAILED");
                    if (recoveryErrorCode === "TPV_IDEMPOTENCY_CONFLICT") {
                        return tpvError(
                            "TPV_IDEMPOTENCY_CONFLICT",
                            "La clave idempotente ya pertenece a otra solicitud de venta.",
                            ["No repitas la operación con esta clave. Comprueba la venta persistida y utiliza una clave nueva solo para una venta distinta."],
                            { persisted: true, retryable: false, traceId }
                        );
                    }
                    logger.error("TPV sale post-error recovery failed", {
                        traceId,
                        idempotencyKey,
                        errorCode: recoveryErrorCode,
                    });
                }
            }
            return tpvError(
                errorCode,
                "No se ha podido completar la venta. Consulta la clave de operación antes de repetirla.",
                [
                    "No generes una segunda venta con una clave nueva hasta comprobar TransaccionesTPV y el pedido Wix.",
                    "Si existe un pedido o pago pendiente de conciliación, recupera la operación con la misma clave idempotente.",
                ],
                {
                    persisted: false,
                    retryable: false,
                    traceId,
                    technicalDetail: _safeTpvErrorCode(error, "TPV_SALE_PERSISTENCE_FAILED"),
                }
            );
        }
}

export const registrarVenta = webMethod(
    Permissions.Anyone,
    async (input = {}) => registrarVentaCore(input)
);

export const registrarCobroVentaPendiente = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-sale-collect");
        try {
            const staffAccess = await requireTpvStaffCollaboratorAccess(traceId);
            return registrarCobroVentaPendienteCore(input, { staffAccess, traceId });
        } catch (error) {
            const errorCode = _safeTpvErrorCode(error, "TPV_PENDING_SALE_PAYMENT_FAILED");
            return tpvError(
                errorCode,
                "No se ha podido confirmar el cobro de la venta pendiente.",
                [
                    "Comprueba el estado del datáfono externo antes de volver a cobrar.",
                    "Consulta la venta y su pedido Wix antes de repetir la operación.",
                ],
                {
                    persisted: false,
                    retryable: false,
                    traceId,
                    requiresReconciliation: false,
                    technicalDetail: errorCode,
                }
            );
        }
    }
);

export const cancelarVentaPendienteTPV = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-sale-cancel");
        let cancellationIntentPersisted = false;
        let requiresReconciliation = false;
        try {
            const staffAccess = await requireTpvStaffCollaboratorAccess(traceId);
            const operatorId = "WIX_" + staffAccess.identityType + ":" + staffAccess.subjectId;
            await enforceTpvRateLimit(operatorId, traceId);
            const saleId = String(input.saleId || "").trim();
            const sessionId = String(input.sessionId || "").trim();
            if (!UUID_V4.test(saleId)) throw new Error("TPV_IDEMPOTENCY_KEY_INVALID");
            if (!isValidTpvSessionId(sessionId)) throw new Error("TPV_SESSION_ID_INVALID");
            if (input.cancellationConfirmed !== true) {
                throw new Error("TPV_ORDER_CANCELLATION_CONFIRMATION_REQUIRED");
            }

            return await withTpvSessionLock(sessionId, traceId, async () => {
                const activeSession = systemActorId ? await latestTpvSession() : await latestOpenTpvSession();
                if (!activeSession || activeSession.status !== "ABIERTA" || activeSession.sessionId !== sessionId ||
                    (!systemActorId && activeSession.closePending === true)) {
                    throw new Error("TPV_SESSION_NOT_OPEN");
                }

                let current = await readExisting(saleId);
                if (!current || current.sessionId !== sessionId) throw new Error("TPV_SALE_NOT_FOUND");
                requiresReconciliation = current.requiresReconciliation === true;
                if (!["PENDING_PAYMENT", "CANCELADA"].includes(current.status)) {
                    throw new Error("TPV_SALE_NOT_PENDING_PAYMENT");
                }
                if (Array.isArray(current.paymentSelection) && current.paymentSelection.length > 0) {
                    throw new Error("TPV_SALE_PAYMENT_RECONCILIATION_REQUIRED");
                }
                if (!current.orderId) {
                    requiresReconciliation = true;
                    throw new Error("TPV_ORDER_RECONCILIATION_REQUIRED");
                }

                const nativeOrder = await readTpvNativeOrder(current.orderId);
                if (nativeOrder.externalOrderId !== current._id) {
                    requiresReconciliation = true;
                    throw new Error("TPV_WIX_ORDER_CORRELATION_MISMATCH");
                }
                if (nativeOrder.currency !== SDK_CONFIG.CURRENCY_CODE ||
                    nativeOrder.totalMinor !== Number(current.totalVentaMinor)) {
                    requiresReconciliation = true;
                    throw new Error("TPV_WIX_ORDER_READBACK_MISMATCH");
                }
                if (!["APPROVED", "CANCELED"].includes(nativeOrder.status)) {
                    requiresReconciliation = true;
                    throw new Error("TPV_WIX_ORDER_NOT_CANCELLABLE");
                }
                if (nativeOrder.paymentStatus !== "NOT_PAID") {
                    requiresReconciliation = true;
                    throw new Error("TPV_WIX_ORDER_HAS_PAYMENTS_REQUIRES_REFUND");
                }

                current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
                    ...current,
                    requiresReconciliation: true,
                    draftOrderReason: "ORDER_CANCELLATION_STARTED",
                    cancellationOperatorId: current.cancellationOperatorId || operatorId,
                });
                cancellationIntentPersisted = true;
                requiresReconciliation = true;

                const canceledOrder = await cancelTpvNativeOrder(current.orderId);
                const saleAudits = await persistSaleAuditEntries(current, traceId);
                let auditPersisted = saleAudits.auditPersisted;
                let auditErrorCode = saleAudits.auditErrorCode;
                try {
                    await appendSaleCancellationAudit(
                        current,
                        canceledOrder,
                        traceId,
                        current.cancellationOperatorId
                    );
                } catch (error) {
                    auditPersisted = false;
                    auditErrorCode = auditErrorCode ||
                        _safeTpvErrorCode(error, "TPV_CANCELLATION_AUDIT_WRITE_FAILED");
                }

                if (!auditPersisted) {
                    try {
                        current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
                            ...current,
                            requiresReconciliation: true,
                            draftOrderReason: auditErrorCode || "TPV_CANCELLATION_AUDIT_WRITE_FAILED",
                        });
                    } catch (updateError) {
                        logger.error("TPV sale cancellation audit marker update failed", {
                            traceId,
                            saleId,
                            errorCode: _safeTpvErrorCode(updateError, "TPV_SALE_UPDATE_FAILED"),
                        });
                    }
                    return tpvPending("TPV_ORDER_CANCELLATION_AUDIT_PENDING", {
                        saleId: current._id,
                        saleStatus: current.status,
                        sessionId: current.sessionId,
                        orderId: canceledOrder.orderId,
                        orderStatus: canceledOrder.status,
                        paymentStatus: canceledOrder.paymentStatus,
                        totalVenta: current.totalVenta,
                        totalVentaMinor: current.totalVentaMinor,
                        currency: current.currency,
                        paymentSelection: [],
                        orderPersisted: true,
                        cancellationPersisted: true,
                        auditPersisted: false,
                        auditErrorCode,
                        requiresReconciliation: true,
                        persisted: true,
                        retryable: false,
                        traceId,
                    });
                }

                const cancelledAt = current.cancelledAt || new Date();
                current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
                    ...current,
                    status: "CANCELADA",
                    cancelledAt,
                    requiresReconciliation: false,
                    draftOrderReason: null,
                });
                requiresReconciliation = false;
                return tpvOk({
                    saleId: current._id,
                    status: current.status,
                    sessionId: current.sessionId,
                    orderId: canceledOrder.orderId,
                    orderStatus: canceledOrder.status,
                    paymentStatus: canceledOrder.paymentStatus,
                    totalVenta: current.totalVenta,
                    totalVentaMinor: current.totalVentaMinor,
                    currency: current.currency,
                    paymentSelection: [],
                    orderPersisted: true,
                    cancellationPersisted: true,
                    auditPersisted: true,
                    requiresReconciliation: false,
                    persisted: true,
                    cancelledAt,
                    traceId,
                }, { traceId });
            });
        } catch (error) {
            const errorCode = _safeTpvErrorCode(error, "TPV_PENDING_SALE_CANCELLATION_FAILED");
            return tpvError(
                errorCode,
                "No se ha podido confirmar la cancelación de la venta pendiente.",
                [
                    "Comprueba el estado del pedido Wix antes de repetir la operación.",
                    "Una venta con cualquier pago registrado no puede cancelarse por esta ruta.",
                ],
                {
                    persisted: cancellationIntentPersisted,
                    retryable: false,
                    traceId,
                    requiresReconciliation,
                    technicalDetail: errorCode,
                }
            );
        }
    }
);

export const obtenerEstadoVentaTPV = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-sale-readback");
        try {
            const staffAccess = await requireTpvStaffCollaboratorAccess(traceId);
            const operatorId = "WIX_" + staffAccess.identityType + ":" + staffAccess.subjectId;
            await enforceTpvRateLimit(operatorId, traceId, "TPV_READ");
            const idempotencyKey = String(input.idempotencyKey || "").trim();
            const sessionId = String(input.sessionId || "").trim();
            if (!UUID_V4.test(idempotencyKey)) throw new Error("TPV_IDEMPOTENCY_KEY_INVALID");
            if (!isValidTpvSessionId(sessionId)) throw new Error("TPV_SESSION_ID_INVALID");

            const record = await getItem(
                BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
                idempotencyKey,
                CONSISTENCY.STRONG
            );
            if (!record || record.sessionId !== sessionId) throw new Error("TPV_SALE_NOT_FOUND");

            let order = null;
            if (record.orderId) {
                const nativeOrder = await readTpvNativeOrder(record.orderId);
                if (nativeOrder.externalOrderId !== idempotencyKey) {
                    throw new Error("TPV_WIX_ORDER_CORRELATION_MISMATCH");
                }
                order = {
                    orderId: nativeOrder.orderId,
                    orderNumber: nativeOrder.orderNumber,
                    externalOrderId: nativeOrder.externalOrderId,
                    status: nativeOrder.status,
                    paymentStatus: nativeOrder.paymentStatus,
                    totalMinor: nativeOrder.totalMinor,
                    currency: nativeOrder.currency,
                };
            }

            const paymentSummary = salePaymentSummary(record);
            const payment = paymentSummary.lastPayment;
            const paymentStatus = order?.paymentStatus || paymentSummary.paymentStatus;
            const nativeStateRequiresReconciliation = record.status === "PENDING_PAYMENT" &&
                (order?.status === "CANCELED" || paymentStatus === "PAID");
            const paymentSelection = publicPaymentSelection(record);
            return tpvOk({
                saleId: record._id,
                idempotencyKey,
                sessionId,
                customerContactId: record.customerContactId || null,
                found: true,
                persisted: true,
                recordPersisted: true,
                orderPersisted: Boolean(order),
                orderId: record.orderId || null,
                orderStatus: order?.status || null,
                status: record.status,
                cancellationPersisted: order?.status === "CANCELED",
                auditPersisted: record.status === "CANCELADA" &&
                    record.requiresReconciliation !== true ? true : null,
                cancelledAt: record.cancelledAt || null,
                requiresReconciliation: record.requiresReconciliation === true ||
                    nativeStateRequiresReconciliation,
                totalVenta: record.totalVenta,
                totalVentaMinor: record.totalVentaMinor,
                subtotalNeto: record.subtotalNeto,
                impuestosTotal: record.impuestosTotal,
                lineas: Array.isArray(record.lineas) ? record.lineas : [],
                createdAt: record.createdAt || record._createdDate || null,
                currency: record.currency || "EUR",
                medioPago: paymentSummary.medioPago,
                paymentStatus,
                amountPaidMinor: paymentSummary.amountPaidMinor,
                pendingBalanceMinor: paymentSummary.pendingBalanceMinor,
                paymentId: payment?.paymentId || null,
                lastPayment: payment ? {
                    paymentIntentId: payment.paymentIntentId || null,
                    medioPago: payment.medioPago,
                    importe: payment.importe,
                    importeCambio: payment.importeCambio,
                    importeAplicado: payment.importeAplicado,
                    amountMinor: payment.amountMinor || null,
                    paymentId: payment.paymentId || null,
                    paymentStatus: payment.paymentStatus || null,
                    orderPaymentStatus: payment.orderPaymentStatus || null,
                    ledgerMovementId: payment.ledgerMovementId || null,
                    externalReference: payment.externalReference || null,
                    createdDate: payment.createdDate || null,
                } : null,
                paymentPersisted: paymentSummary.paymentPersisted,
                ledgerMovementId: payment?.ledgerMovementId || null,
                ledgerPersisted: paymentSummary.ledgerPersisted,
                paymentSelection,
                order,
            }, { traceId });
        } catch (error) {
            return tpvError(
                _safeTpvErrorCode(error, "TPV_SALE_READBACK_FAILED"),
                "No se ha podido verificar el registro de la venta en Wix.",
                ["Comprueba la clave idempotente y la sesión antes de repetir cualquier operación."],
                { traceId, persisted: false, retryable: false }
            );
        }
    }
);


async function registrarCobroVentaPendienteCore(input = {}, { systemActorId = null, staffAccess: suppliedStaffAccess = null, traceId: suppliedTraceId = null } = {}) {
        const traceId = suppliedTraceId || makeTraceId("tpv-sale-collect");
        let paymentIntentPersisted = false;
        let requiresReconciliation = false;
        try {
            const staffAccess = suppliedStaffAccess || (systemActorId
                ? { identityType: "SYSTEM", subjectId: String(systemActorId) }
                : await requireTpvStaffCollaboratorAccess(traceId));
            if (!staffAccess?.identityType || !staffAccess?.subjectId) {
                throw new Error("TPV_OPERATOR_CONTEXT_UNAVAILABLE");
            }
            const operatorId = "WIX_" + staffAccess.identityType + ":" + staffAccess.subjectId;
            await enforceTpvRateLimit(operatorId, traceId);
            const saleId = String(input.saleId || "").trim();
            const sessionId = String(input.sessionId || "").trim();
            if (!UUID_V4.test(saleId)) throw new Error("TPV_IDEMPOTENCY_KEY_INVALID");
            if (!isValidTpvSessionId(sessionId)) throw new Error("TPV_SESSION_ID_INVALID");

            return await withTpvSaleLock(saleId, traceId, async () => {
                const activeSession = await latestOpenTpvSession();
                if (!activeSession || activeSession.sessionId !== sessionId) {
                    throw new Error("TPV_SESSION_NOT_OPEN");
                }

                let current = await readExisting(saleId);
                if (!current || current.sessionId !== sessionId) throw new Error("TPV_SALE_NOT_FOUND");
                paymentIntentPersisted = Array.isArray(current.paymentSelection) &&
                    current.paymentSelection.some((payment) =>
                        payment.confirmed !== true && ["STARTED", "UNKNOWN"].includes(String(payment.writeStatus || "").toUpperCase())
                    );
                requiresReconciliation = current.requiresReconciliation === true;
                if (!["PENDING_PAYMENT", "CONFIRMADA"].includes(current.status)) {
                    throw new Error("TPV_SALE_NOT_PENDING_PAYMENT");
                }
                if (!current.orderId) {
                    requiresReconciliation = true;
                    throw new Error("TPV_ORDER_RECONCILIATION_REQUIRED");
                }

                const hasUnresolvedPaymentIntent = (current.paymentSelection || []).some((payment) =>
                    payment.confirmed !== true || !payment.ledgerMovementId
                );
                const auditOnlyReconciliation = current.requiresReconciliation === true &&
                    !hasUnresolvedPaymentIntent;
                if (auditOnlyReconciliation) paymentIntentPersisted = true;
                const prepared = auditOnlyReconciliation ? null : prepareTpvPendingSalePayment(current, {
                    method: input.method,
                    externalReference: input.externalReference,
                    amount: input.amount,
                    paymentIntentId: input.paymentIntentId,
                    externalPaymentConfirmed: input.externalPaymentConfirmed === true,
                    cashReceivedConfirmed: input.cashReceivedConfirmed === true,
                });
                const nativeOrder = await readTpvNativeOrder(current.orderId);
                if (nativeOrder.externalOrderId !== current._id) {
                    requiresReconciliation = true;
                    throw new Error("TPV_WIX_ORDER_CORRELATION_MISMATCH");
                }
                if (nativeOrder.status !== "APPROVED" ||
                    nativeOrder.currency !== SDK_CONFIG.CURRENCY_CODE ||
                    nativeOrder.totalMinor !== Number(current.totalVentaMinor)) {
                    requiresReconciliation = true;
                    throw new Error("TPV_WIX_ORDER_READBACK_MISMATCH");
                }
                if (prepared?.isNew) {
                    const priorPaidMinor = sumConfirmedTpvPayments(current.paymentSelection || []);
                    const expectedOrderPaymentStatus = priorPaidMinor === 0 ? "NOT_PAID" : "PARTIALLY_PAID";
                    if (nativeOrder.paymentStatus !== expectedOrderPaymentStatus) {
                        requiresReconciliation = true;
                        throw new Error("TPV_WIX_ORDER_PAYMENT_STATUS_MISMATCH");
                    }
                }

                if (auditOnlyReconciliation) {
                    const summary = salePaymentSummary(current);
                    if (nativeOrder.paymentStatus !== summary.paymentStatus) {
                        requiresReconciliation = true;
                        throw new Error("TPV_WIX_ORDER_PAYMENT_STATUS_MISMATCH");
                    }
                    const { auditPersisted, auditErrorCode } = await persistSaleAuditEntries(
                        current,
                        traceId,
                        { includePayment: true }
                    );
                    if (!auditPersisted) {
                        return salePendingEnvelope(current, {
                            replayed: true,
                            auditPersisted: false,
                            auditErrorCode,
                            traceId,
                        });
                    }
                    const saleIsPaid = summary.amountPaidMinor === Number(current.totalVentaMinor);
                    try {
                        current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
                            ...current,
                            status: saleIsPaid ? "CONFIRMADA" : "PENDING_PAYMENT",
                            orderPaymentStatus: summary.paymentStatus,
                            requiresReconciliation: false,
                            draftOrderReason: null,
                        });
                        requiresReconciliation = false;
                    } catch (updateError) {
                        const resolutionErrorCode = _safeTpvErrorCode(
                            updateError,
                            "TPV_SALE_RECONCILIATION_CLEAR_FAILED"
                        );
                        logger.error("TPV audit-only reconciliation clear failed", {
                            traceId,
                            saleId,
                            errorCode: resolutionErrorCode,
                        });
                        return salePendingEnvelope(current, {
                            replayed: true,
                            auditPersisted: true,
                            resolutionErrorCode,
                            traceId,
                        });
                    }
                    if (saleIsPaid) {
                        return await saleSuccessEnvelope(current, {
                            replayed: true,
                            auditPersisted: true,
                            traceId,
                        });
                    }
                    return salePendingEnvelope(current, {
                        replayed: true,
                        auditPersisted: true,
                        traceId,
                    });
                }

                if (prepared.isNew || current.requiresReconciliation !== true) {
                    current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
                        ...current,
                        ...(prepared.isNew ? {
                            medioPago: current.paymentSelection?.length
                                ? "MIXTO"
                                : prepared.payment.medioPago,
                            paymentSelection: [...(current.paymentSelection || []), prepared.payment],
                        } : {}),
                        requiresReconciliation: true,
                        draftOrderReason: prepared.isNew
                            ? "OFFLINE_PAYMENT_WRITE_STARTED"
                            : "OFFLINE_PAYMENT_RECONCILIATION_STARTED",
                    });
                    paymentIntentPersisted = true;
                    requiresReconciliation = true;
                }

                const paymentResult = await persistSaleOfflinePayment(current, traceId, {
                    deferReconciliationClear: true,
                });
                current = paymentResult.record;
                const { auditPersisted, auditErrorCode } = await persistSaleAuditEntries(
                    current,
                    traceId,
                    { includePayment: !paymentResult.errorCode }
                );
                let resolutionErrorCode = null;
                if (auditPersisted && !paymentResult.errorCode) {
                    try {
                        current = await updateItem(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, {
                            ...current,
                            requiresReconciliation: false,
                            draftOrderReason: null,
                        });
                        requiresReconciliation = false;
                    } catch (updateError) {
                        resolutionErrorCode = _safeTpvErrorCode(
                            updateError,
                            "TPV_SALE_RECONCILIATION_CLEAR_FAILED"
                        );
                        logger.error("TPV pending sale reconciliation clear failed", {
                            traceId,
                            saleId,
                            errorCode: resolutionErrorCode,
                        });
                    }
                }
                requiresReconciliation = requiresReconciliation ||
                    current.requiresReconciliation === true ||
                    Boolean(paymentResult.errorCode) ||
                    !auditPersisted ||
                    Boolean(resolutionErrorCode);

                if (!paymentResult.errorCode && auditPersisted && current.status === "CONFIRMADA" &&
                    current.requiresReconciliation !== true &&
                    salePaymentSummary(current).paymentPersisted &&
                    salePaymentSummary(current).ledgerPersisted) {
                    return await saleSuccessEnvelope(current, {
                        replayed: !prepared.isNew,
                        auditPersisted,
                        traceId,
                    });
                }
                return salePendingEnvelope(current, {
                    replayed: !prepared.isNew,
                    auditPersisted,
                    auditErrorCode,
                    paymentErrorCode: paymentResult.errorCode,
                    resolutionErrorCode,
                    traceId,
                });
            }, sessionId);
        } catch (error) {
            const errorCode = _safeTpvErrorCode(error, "TPV_PENDING_SALE_PAYMENT_FAILED");
            return tpvError(
                errorCode,
                "No se ha podido confirmar el cobro de la venta pendiente.",
                [
                    "Comprueba el estado del datáfono externo antes de volver a cobrar.",
                    "Consulta la venta y su pedido Wix antes de repetir la operación.",
                ],
                {
                    persisted: paymentIntentPersisted,
                    retryable: false,
                    traceId,
                    requiresReconciliation,
                    technicalDetail: errorCode,
                }
            );
        }
}

/**
 * Trusted scheduled recovery for an already-confirmed cashier payment intent.
 * This only records/read-backs an offline payment in Wix eCommerce; it never
 * captures money or creates a new external payment authorization.
 */
export async function reconcilePendingTpvSaleInternal({ saleId, sessionId } = {}) {
    const normalizedSaleId = String(saleId || "").trim();
    const normalizedSessionId = String(sessionId || "").trim();
    if (!UUID_V4.test(normalizedSaleId) || !isValidTpvSessionId(normalizedSessionId)) {
        return { status: "SKIPPED", reason: "TPV_RECOVERY_IDENTITY_INVALID", requiresReconciliation: true };
    }

    const record = await readExisting(normalizedSaleId);
    if (!record || record.sessionId !== normalizedSessionId) {
        return { status: "SKIPPED", reason: "TPV_RECOVERY_SALE_NOT_FOUND", requiresReconciliation: true };
    }
    if (record.requiresReconciliation !== true) {
        return { status: "SKIPPED", reason: "TPV_RECOVERY_NOT_REQUIRED", requiresReconciliation: false };
    }

    const selections = Array.isArray(record.paymentSelection) ? record.paymentSelection : [];
    if (!selections.length) {
        return { status: "PENDING", reason: "TPV_PAYMENT_SELECTION_MISSING", requiresReconciliation: true };
    }

    const payment = selections.find((entry) =>
        entry.confirmed !== true || !entry.ledgerMovementId
    ) || selections[selections.length - 1];
    const method = String(payment?.medioPago || "").trim().toUpperCase();
    if (method === TPV_PAYMENT_METHOD.EFECTIVO && payment.cashReceivedConfirmed !== true) {
        return { status: "PENDING", reason: "TPV_CASH_PAYMENT_CONFIRMATION_REQUIRED", requiresReconciliation: true };
    }
    if (method !== TPV_PAYMENT_METHOD.EFECTIVO && payment.externalPaymentConfirmed !== true) {
        return { status: "PENDING", reason: "TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED", requiresReconciliation: true };
    }

    return registrarCobroVentaPendienteCore({
        saleId: normalizedSaleId,
        sessionId: normalizedSessionId,
        method,
        externalReference: payment.externalReference || "",
        amount: payment.importe ?? payment.importeAplicado,
        paymentIntentId: payment.paymentIntentId || normalizedSaleId,
        externalPaymentConfirmed: payment.externalPaymentConfirmed === true,
        cashReceivedConfirmed: payment.cashReceivedConfirmed === true,
    }, { systemActorId: "TPV_RECONCILER" });
}
