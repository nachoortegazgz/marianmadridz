import { webMethod, Permissions } from "wix-web-module";
import { extendedBookings } from "@wix/bookings";
import { orderInvoices, orderTransactions, orders } from "@wix/ecom";
import { auth } from "@wix/essentials";

import {
    CONSISTENCY,
    queryItems,
} from "backend/dataAccess";
import { requireMarianManager, rateLimiter } from "backend/security";
import { buildOperationalReconciliationReport } from "backend/operationalReconciliationCore";
import { makeTraceId } from "public/mmUtils";
import { _toPublicError } from "backend/responseUtils";

const queryBookingsElevated = auth.elevate(extendedBookings.queryExtendedBookings);
const searchOrdersElevated = auth.elevate(orders.searchOrders);
const listOrderTransactionsElevated = auth.elevate(orderTransactions.listTransactionsForMultipleOrders);
const getOrderElevated = auth.elevate(orders.getOrder);
const listOrderInvoicesElevated = auth.elevate(orderInvoices.listInvoicesForMultipleOrders);

const PAGE_SIZE = 100;
const MAX_ROWS = 2000;
const NATIVE_FIELDS = Object.freeze({
    CitasF2: ["bookingId", "orderId", "bookingStatus", "paymentStatus", "cashMovementId", "totalAmount"],
    TransaccionesTPV: ["orderId", "totalVenta", "currency", "status", "sourceType", "recordNature", "requiresReconciliation"],
    MovimientosCaja: ["transactionId", "orderId", "bookingId", "amount", "totalAmount", "hash", "movementType", "recordNature", "environment", "payloadFiscal"],
    LibroAsientosContablesDetalle: ["transactionId", "orderId", "bookingId", "amount", "accountingAmount", "projectionStatus", "recordNature"],
    RegistroIntegracion: ["eventType", "sourceModule", "sourceCollection", "sourceItemId", "idempotencyKey", "payloadHash", "deliveryStatus"],
    CajaActual: ["recordNature", "environment", "cashRegisterStatus", "posIntegrationStatus", "ticketSyncStatus", "lastOperationId", "lastOperationType", "lastOperationStatus", "cashMovementId", "cierreZReference"],
    HistoricoCierresZ: ["recordNature", "recordDomain", "closingStatus", "closingType", "isIntegrityVerified", "closingHash", "startRecordHash", "endRecordHash", "totalOperations", "grossSalesTotal", "startSequence", "endSequence"],
    MapaStaff: ["recordType", "taxId", "legalName", "sistemaInformaticoNombre", "idSistemaInformatico", "numeroInstalacion", "tipoUsoPosibleSoloVerifactu", "tipoUsoPosibleMultiOT", "indicadorMultiplesOT"],
});

async function readNativeCollection(collection) {
    const items = [];
    let offset = 0;
    let totalCount = 0;
    do {
        const page = await queryItems({
            dataCollectionId: collection,
            limit: PAGE_SIZE,
            offset,
            consistency: CONSISTENCY.STRONG,
            fields: NATIVE_FIELDS[collection],
        });
        items.push(...page.items);
        totalCount = page.totalCount;
        offset += page.items.length;
        if (items.length > MAX_ROWS) {
            throw Object.assign(new Error("OPERATIONAL_RECONCILIATION_SOURCE_LIMIT"), {
                code: "OPERATIONAL_RECONCILIATION_SOURCE_LIMIT",
            });
        }
        if (!page.hasNext || page.items.length === 0) break;
    } while (true);
    return { items, totalCount };
}

async function readAllBookings() {
    const rows = [];
    let cursor;
    do {
        const query = {
            cursorPaging: cursor
                ? { limit: PAGE_SIZE, cursor }
                : { limit: PAGE_SIZE },
        };
        const response = await queryBookingsElevated(query, {
            withBookingAllowedActions: false,
            withBookingAttendanceInfo: false,
            withBookingConferencingDetails: false,
            withBookingPolicySettings: false,
            withBookingFeeDetails: false,
            withEcomOrder: false,
            withEcomTransactions: false,
            withWaitlistStatus: false,
        });
        const page = response.extendedBookings || [];
        rows.push(...page.map((entry) => {
            const booking = entry.booking || {};
            return {
                id: booking._id || booking.id,
                status: booking.status,
                paymentStatus: booking.paymentStatus,
            };
        }));
        cursor = response.pagingMetadata?.cursors?.next || null;
        if (rows.length > MAX_ROWS) {
            throw Object.assign(new Error("OPERATIONAL_RECONCILIATION_SOURCE_LIMIT"), {
                code: "OPERATIONAL_RECONCILIATION_SOURCE_LIMIT",
            });
        }
    } while (cursor);
    return rows;
}

async function readAllOrders() {
    const rows = [];
    let cursor;
    do {
        const search = cursor
            ? { cursorPaging: { limit: PAGE_SIZE, cursor } }
            : {
                filter: { status: { $in: ["APPROVED", "CANCELED", "PENDING", "REJECTED"] } },
                cursorPaging: { limit: PAGE_SIZE },
            };
        const response = await searchOrdersElevated(search);
        const page = response.orders || [];
        rows.push(...page.map((order) => ({
            id: order._id || order.id,
            status: order.status,
            paymentStatus: order.paymentStatus,
            currency: order.currency,
            totalAmount: order.priceSummary?.total?.amount,
        })));
        cursor = response.metadata?.cursors?.next || null;
        if (rows.length > MAX_ROWS) {
            throw Object.assign(new Error("OPERATIONAL_RECONCILIATION_SOURCE_LIMIT"), {
                code: "OPERATIONAL_RECONCILIATION_SOURCE_LIMIT",
            });
        }
    } while (cursor);
    return rows;
}

async function readOrderInvoices(orderIds) {
    const results = [];
    try {
        for (let offset = 0; offset < orderIds.length; offset += 100) {
            const response = await listOrderInvoicesElevated(orderIds.slice(offset, offset + 100));
            results.push(...(response.invoicesForOrder || []).map((item) => ({
                orderId: item.orderId,
                invoiceCount: (item.invoicesInfo || []).length,
            })));
        }
        return { status: "AVAILABLE", items: results };
    } catch (error) {
        return {
            status: "UNAVAILABLE",
            items: [],
            errorCode: error?.code || "ORDER_INVOICE_LOOKUP_UNAVAILABLE",
        };
    }
}

async function readOrderTransactions(orderIds) {
    const results = [];
    for (let offset = 0; offset < orderIds.length; offset += 100) {
        const response = await listOrderTransactionsElevated(orderIds.slice(offset, offset + 100));
        results.push(...(response.orderTransactions || []).map((item) => ({
            orderId: item.orderId,
            paymentCount: (item.payments || []).length,
            refundCount: (item.refunds || []).length,
            paymentStatuses: (item.payments || []).map((payment) => payment.status),
            refundStatuses: (item.refunds || []).map((refund) => refund.status),
        })));
    }
    return results;
}

function mapNative(collection, item) {
    const id = item?._id || item?.id || null;
    if (collection === "CitasF2") {
        return {
            _id: id,
            bookingId: item.bookingId,
            orderId: item.orderId,
            bookingStatus: item.bookingStatus,
            paymentStatus: item.paymentStatus,
            cashMovementId: item.cashMovementId,
            totalAmount: item.totalAmount,
        };
    }
    if (collection === "TransaccionesTPV") {
        return {
            _id: id,
            orderId: item.orderId,
            totalVenta: item.totalVenta,
            currency: item.currency,
            status: item.status,
            sourceType: item.sourceType,
            recordNature: item.recordNature,
            requiresReconciliation: item.requiresReconciliation,
        };
    }
    if (collection === "MovimientosCaja") {
        return {
            _id: id,
            transactionId: item.transactionId,
            orderId: item.orderId,
            bookingId: item.bookingId,
            amount: item.amount,
            totalAmount: item.totalAmount,
            hash: item.hash,
            movementType: item.movementType,
            recordNature: item.recordNature,
            environment: item.environment,
            payloadFiscalPresent: Boolean(item.payloadFiscal && typeof item.payloadFiscal === "object"),
        };
    }
    if (collection === "LibroAsientosContablesDetalle") {
        return {
            _id: id,
            sourceMovementId: item.sourceMovementId,
            sourceTransactionId: item.transactionId,
            orderId: item.orderId,
            bookingId: item.bookingId,
            amount: item.amount,
            accountingAmount: item.accountingAmount,
            projectionStatus: item.projectionStatus,
            recordNature: item.recordNature,
        };
    }
    if (collection === "RegistroIntegracion") {
        return {
            _id: id,
            eventType: item.eventType,
            sourceModule: item.sourceModule,
            sourceCollection: item.sourceCollection,
            sourceItemId: item.sourceItemId,
            idempotencyKey: item.idempotencyKey,
            payloadHash: item.payloadHash,
            deliveryStatus: item.deliveryStatus,
        };
    }
    if (collection === "CajaActual") {
        return {
            _id: id,
            recordNature: item.recordNature,
            environment: item.environment,
            cashRegisterStatus: item.cashRegisterStatus,
            posIntegrationStatus: item.posIntegrationStatus,
            ticketSyncStatus: item.ticketSyncStatus,
            lastOperationId: item.lastOperationId,
            lastOperationType: item.lastOperationType,
            lastOperationStatus: item.lastOperationStatus,
            cashMovementId: item.cashMovementId,
            cierreZReference: item.cierreZReference,
        };
    }
    if (collection === "HistoricoCierresZ") {
        return {
            _id: id,
            recordNature: item.recordNature,
            recordDomain: item.recordDomain,
            closingStatus: item.closingStatus,
            closingType: item.closingType,
            isIntegrityVerified: item.isIntegrityVerified,
            closingHash: item.closingHash,
            startRecordHash: item.startRecordHash,
            endRecordHash: item.endRecordHash,
            totalOperations: item.totalOperations,
            grossSalesTotal: item.grossSalesTotal,
            startSequence: item.startSequence,
            endSequence: item.endSequence,
        };
    }
    if (collection === "MapaStaff") {
        return {
            _id: id,
            recordType: item.recordType,
            taxId: item.taxId,
            legalName: item.legalName,
            sistemaInformaticoNombre: item.sistemaInformaticoNombre,
            idSistemaInformatico: item.idSistemaInformatico,
            numeroInstalacion: item.numeroInstalacion,
            tipoUsoPosibleSoloVerifactu: item.tipoUsoPosibleSoloVerifactu,
            tipoUsoPosibleMultiOT: item.tipoUsoPosibleMultiOT,
            indicadorMultiplesOT: item.indicadorMultiplesOT,
        };
    }
    return { _id: id };
}

/**
 * Administrative, read-only reconciliation across Wix Bookings/eCommerce
 * and the existing native TPV, cash, accounting and integration collections.
 * It never writes to the CMS, orders, bookings, payments or invoices.
 */
export const getOperationalReconciliationReport = webMethod(
    Permissions.SiteMember,
    async () => {
        const traceId = makeTraceId("operational-reconciliation");
        try {
            await requireMarianManager(traceId);
            const rate = await rateLimiter({
                surface: "operations.getOperationalReconciliationReport",
                key: "admin",
            });
            if (!rate?.allowed) {
                return {
                    status: "ERROR",
                    data: null,
                    error: { code: "OPERATIONAL_RECONCILIATION_RATE_LIMITED", traceId },
                    traceId,
                };
            }

            const collections = [
                "CitasF2",
                "TransaccionesTPV",
                "MovimientosCaja",
                "LibroAsientosContablesDetalle",
                "RegistroIntegracion",
                "CajaActual",
                "HistoricoCierresZ",
                "MapaStaff",
            ];
            const nativeResults = await Promise.allSettled(
                collections.map((collection) => readNativeCollection(collection))
            );
            const failed = nativeResults
                .map((result, index) => result.status === "rejected"
                    ? { collection: collections[index], code: result.reason?.code || "SOURCE_READ_FAILED" }
                    : null)
                .filter(Boolean);
            if (failed.length) {
                return {
                    status: "PARTIAL",
                    data: {
                        readOnly: true,
                        missingSources: failed,
                        availableSources: collections.filter((_, index) => nativeResults[index].status === "fulfilled"),
                    },
                    error: null,
                    traceId,
                };
            }

            const native = Object.fromEntries(collections.map((collection, index) => [
                collection,
                nativeResults[index].value.items.map((item) => mapNative(collection, item)),
            ]));
            const [bookings, orders] = await Promise.all([
                readAllBookings(),
                readAllOrders(),
            ]);
            const orderIndex = new Set(orders.map((order) => order.id).filter(Boolean));
            const linkedOrderIds = new Set([
                ...native.CitasF2.map((item) => item.orderId),
                ...native.TransaccionesTPV.map((item) => item.orderId),
            ].filter((id) => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)));
            const unresolvedLinkedOrderIds = [...linkedOrderIds].filter((id) => !orderIndex.has(id));
            const recoveredOrders = await Promise.allSettled(
                unresolvedLinkedOrderIds.map((id) => getOrderElevated(id))
            );
            for (const result of recoveredOrders) {
                if (result.status !== "fulfilled") continue;
                const order = result.value.order || result.value;
                const id = order._id || order.id;
                if (!id || orderIndex.has(id)) continue;
                orders.push({
                    id,
                    status: order.status,
                    paymentStatus: order.paymentStatus,
                    currency: order.currency,
                    totalAmount: order.priceSummary?.total?.amount,
                });
                orderIndex.add(id);
            }
            const orderIds = orders.map((order) => order.id).filter(Boolean);
            const [paymentTransactions, invoiceLookup] = await Promise.all([
                readOrderTransactions(orderIds),
                readOrderInvoices(orderIds),
            ]);
            const report = buildOperationalReconciliationReport({
                bookings,
                bookingMirrors: native.CitasF2,
                orders,
                paymentTransactions,
                orderInvoices: invoiceLookup.items,
                orderInvoiceSourceStatus: invoiceLookup.status,
                tpvTransactions: native.TransaccionesTPV,
                movements: native.MovimientosCaja,
                accountingEntries: native.LibroAsientosContablesDetalle,
                integrationEvents: native.RegistroIntegracion,
                cashRegisters: native.CajaActual,
                closures: native.HistoricoCierresZ,
                fiscalConfig: native.MapaStaff,
            });
            return {
                status: "SUCCESS",
                data: report,
                error: null,
                traceId,
            };
        } catch (error) {
            return {
                status: "ERROR",
                data: null,
                error: _toPublicError(error, "OPERATIONAL_RECONCILIATION_FAILED"),
                traceId,
            };
        }
    }
);
