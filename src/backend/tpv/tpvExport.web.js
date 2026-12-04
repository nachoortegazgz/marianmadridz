import { Permissions, webMethod } from "wix-web-module";
import { enforceTpvRateLimit, getMyCajeroContext } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import {
    BUSINESS_COLLECTIONS,
    CONTROL_TYPE,
    OPERATIONAL_COLLECTIONS,
    TPV_LEDGER_SOURCE,
    TPV_EVENT_MOVEMENT_TYPES,
    TPV_COLLECTIONS,
} from "backend/internalConfig";
import { CONSISTENCY, queryItems, wql } from "backend/dataAccess";
import { normalizeTpvError } from "backend/tpv/tpvError";
import {
    appendTpvAudit,
    assertTpvLedgerTypeSupported,
    queryTpvExportRecordsPage,
} from "backend/tpv/tpvRepository";
import { fromMinorUnits } from "backend/tpv/tpvUtils";

const PAGE_SIZE = 1000;
const ACTIVE_EXPORT_PAGE_SIZE = 250;
const MOVEMENT_EXPORT_COLLECTIONS = Object.freeze([
    TPV_COLLECTIONS.VENTAS,
    TPV_COLLECTIONS.MOVIMIENTOS_CAJA,
    TPV_COLLECTIONS.REEMBOLSOS,
    TPV_COLLECTIONS.TICKET_X,
    TPV_COLLECTIONS.TICKET_Z,
]);
const TPV_LEDGER_DISPLAY_TYPES = Object.freeze({
    TPV_SALE: "VENTA",
    TPV_PAYMENT: "COBRO",
    TPV_CASH_MOVEMENT: null,
    TPV_REFUND: "DEVOLUCION",
    TPV_TICKET_X: "CONTROL_X",
    TPV_TICKET_Z: "CIERRE_Z",
});

function sessionIdFromInput(input) {
    const sessionId = String(input?.sessionId || "").trim();
    if (!sessionId || sessionId.length > 128) throw new Error("TPV_SESSION_REQUIRED");
    return sessionId;
}

function exportSuccess(data, traceId) {
    return { status: "SUCCESS", data, error: null, traceId };
}

function exportFailure(error, fallback, traceId) {
    return { status: "ERROR", data: null, error: normalizeTpvError(error, fallback), traceId };
}

function exportRunIdFromInput(input) {
    const exportRunId = String(input?.exportRunId || "").trim();
    if (!/^[a-f0-9]{32}$/i.test(exportRunId)) throw new Error("TPV_EXPORT_RUN_ID_INVALID");
    return exportRunId.toLowerCase();
}

function decodeCursor(rawCursor, kind, sessionId, exportRunId, maxSourceIndex) {
    if (rawCursor === null || rawCursor === undefined || rawCursor === "") {
        return { sourceIndex: 0, after: null };
    }
    if (typeof rawCursor !== "string" || rawCursor.length > 2048) {
        throw new Error("TPV_EXPORT_CURSOR_INVALID");
    }

    let cursor;
    try {
        cursor = JSON.parse(rawCursor);
    } catch {
        throw new Error("TPV_EXPORT_CURSOR_INVALID");
    }
    if (cursor?.version !== 1 ||
        cursor.kind !== kind ||
        cursor.sessionId !== sessionId ||
        cursor.exportRunId !== exportRunId ||
        !Number.isSafeInteger(cursor.sourceIndex) ||
        cursor.sourceIndex < 0 ||
        cursor.sourceIndex > maxSourceIndex) {
        throw new Error("TPV_EXPORT_CURSOR_INVALID");
    }

    let after = null;
    if (cursor.after !== null) {
        const timestamp = new Date(cursor.after?.timestamp);
        const id = String(cursor.after?.id || "").trim();
        if (Number.isNaN(timestamp.getTime()) || !id || id.length > 160) {
            throw new Error("TPV_EXPORT_CURSOR_INVALID");
        }
        after = { timestamp: timestamp.toISOString(), id };
    }
    return { sourceIndex: cursor.sourceIndex, after };
}

function encodeCursor(kind, sessionId, exportRunId, sourceIndex, after) {
    return JSON.stringify({ version: 1, kind, sessionId, exportRunId, sourceIndex, after });
}

function cursorFilter(field, after) {
    if (!after) return null;
    const timestamp = new Date(after.timestamp);
    return wql.or(
        wql.gt(field, timestamp),
        wql.and(
            wql.eq(field, timestamp),
            wql.gt("_id", after.id)
        )
    );
}

function mapMovementExportRecord(record) {
    const sourceType = String(record?.cmsMovementType || "");
    if (!Object.prototype.hasOwnProperty.call(TPV_LEDGER_DISPLAY_TYPES, sourceType)) return null;
    if (sourceType === "TPV_SALE" && !["CONFIRMADA", "CONFIRMED"].includes(record.status)) return null;
    const amountMinor = Number.isSafeInteger(Number(record.amountMinor))
        ? Number(record.amountMinor)
        : Number.isSafeInteger(Number(record.totalMinor))
            ? Number(record.totalMinor)
            : null;
    return {
        movementId: record._id,
        transactionId: record.transactionId || null,
        sequenceNumber: Number.isSafeInteger(Number(record.sequenceNumber)) ? Number(record.sequenceNumber) : null,
        hash: String(record.hash || ""),
        previousRecordHash: String(record.previousRecordHash || ""),
        recordTimestamp: record.recordTimestamp || null,
        traceId: record.traceId || null,
        sessionId: String(record.payloadFiscal?.sessionId || record.sessionId || record.payload?.sessionId || "") || null,
        movementType: TPV_LEDGER_DISPLAY_TYPES[sourceType] || String(record.movementType || "MOVIMIENTO_CAJA"),
        sourceType: TPV_LEDGER_SOURCE,
        amount: amountMinor === null ? null : fromMinorUnits(amountMinor),
        paymentMethod: record.paymentMethod || null,
        reason: record.reason || record.totals?.differenceReason || "",
        reference: record.saleId || record.refundId || record.reportId || record._id,
        status: record.status || null,
        concept: String(record.operationDescription || record.reason || "Operación TPV histórica"),
        createdAt: record.createdAt || record.generatedAt || record._createdDate || record.recordTimestamp || null,
        totals: record.totals || null,
        currency: record.currency || "EUR",
        persisted: true,
        isPruebaRecord: record.payloadFiscal?.isPruebaRecord || record.payload?.isPruebaRecord || false,
    };
}

async function getMovementExportPage(sessionId, exportRunId, cursor) {
    let sourceIndex = cursor.sourceIndex;
    let after = cursor.after;
    while (sourceIndex < MOVEMENT_EXPORT_COLLECTIONS.length) {
        const page = await queryTpvExportRecordsPage(
            MOVEMENT_EXPORT_COLLECTIONS[sourceIndex],
            sessionId,
            after,
            ACTIVE_EXPORT_PAGE_SIZE
        );
        const items = page.records.map(mapMovementExportRecord).filter(Boolean);
        let nextCursor = null;
        if (page.hasNext) {
            nextCursor = encodeCursor(
                "MOVEMENTS",
                sessionId,
                exportRunId,
                sourceIndex,
                page.nextPosition
            );
        } else if (sourceIndex + 1 < MOVEMENT_EXPORT_COLLECTIONS.length) {
            nextCursor = encodeCursor("MOVEMENTS", sessionId, exportRunId, sourceIndex + 1, null);
        }

        if (items.length || page.hasNext) {
            return { items, nextCursor, hasMore: nextCursor !== null };
        }
        sourceIndex += 1;
        after = null;
    }
    return { items: [], nextCursor: null, hasMore: false };
}

function mapAuditExportRecord(record, sessionId) {
    const recordSessionId = String(record.payload?.sessionId || record.sessionId || "").trim();
    const entityId = record.payload?.entityId || record.entityId || null;
    if (recordSessionId !== sessionId && String(entityId || "") !== sessionId) return null;
    return {
        auditId: record._id,
        action: record.payload?.action || record.action || record.operationType || "UNKNOWN",
        operatorId: record.payload?.actorId || record.actorId || record.operatorId || null,
        sessionId: recordSessionId || sessionId,
        entityType: record.payload?.entityType || record.entityType || null,
        entityId,
        createdAt: record.processedAt || record.occurredAt || record.createdAt || record._createdDate || null,
        source: record.payload?.source || record.source || null,
        traceId: record.payload?.traceId || record.traceId || null,
        format: record.payload?.format || null,
        filters: record.payload?.filters || null,
        details: JSON.stringify({
            reason: record.payload?.reason || record.reason || null,
            amountMinor: record.payload?.amountMinor ?? record.amountMinor ?? null,
            saleId: record.payload?.saleId || record.saleId || null,
            refundId: record.payload?.refundId || record.refundId || null,
            allocations: record.payload?.allocations || null,
            recordCount: record.payload?.recordCount ?? null,
        }),
        isPruebaRecord: record.payloadFiscal?.isPruebaRecord || record.payload?.isPruebaRecord || false,
    };
}

async function appendExportAudit({ exportRunId, action, sessionId, operator, traceId }) {
    await appendTpvAudit({
        idempotencyKey: "TPVEXPORT-" + exportRunId + "-" + action,
        action,
        actorId: operator.operatorId,
        entityType: "TPV_EXPORT",
        entityId: sessionId,
        traceId,
        payload: {
            sessionId,
            operatorId: operator.operatorId,
            filters: { sessionId },
            format: "CSV",
            completed: true,
        },
    });
}
const EXPORT_FIELDS = Object.freeze([
    "_id",
    "recordTimestamp",
    "sessionId",
    "movementType",
    "paymentMethod",
    "externalReference",
    "externalPaymentConfirmed",
    "paymentId",
    "saleId",
    "orderId",
    "totalAmount",
    "operationDescription",
    "staffResourceId",
    "sequenceNumber",
    "transactionId",
]);

function parseDate(value, field) {
    const date = value instanceof Date ? value : new Date(value);
    if (!value || Number.isNaN(date.getTime())) throw new Error("TPV_EXPORT_INVALID_" + field);
    return date;
}

function safeText(value) {
    const text = value === null || value === undefined ? "" : String(value);
    return /^[=+@\-\t\r]/.test(text) ? "'" + text : text;
}

function csvCell(value) {
    const text = typeof value === "string" ? safeText(value) : String(value ?? "");
    return '"' + text.replace(/"/g, '""') + '"';
}

function projectRecord(item) {
    const envelope = item.payloadFiscal && typeof item.payloadFiscal === "object"
        ? item.payloadFiscal
        : {};
    const event = envelope.ledgerRecord && typeof envelope.ledgerRecord === "object"
        ? envelope.ledgerRecord
        : {};
    const record = {
        _id: item._id,
        recordTimestamp: item.recordTimestamp || null,
        sessionId: envelope.sessionId || null,
        movementType: item.movementType || null,
        paymentMethod: item.paymentMethod || event.paymentMethod || null,
        externalReference: event.externalReference || null,
        externalPaymentConfirmed: event.externalPaymentConfirmed ?? null,
        paymentId: event.paymentId || null,
        saleId: event.saleId || null,
        orderId: event.orderId || null,
        totalAmount: item.totalAmount ?? null,
        operationDescription: item.operationDescription || null,
        staffResourceId: item.staffResourceId || null,
        sequenceNumber: item.sequenceNumber ?? null,
        transactionId: item.transactionId || null,
    };
    return Object.fromEntries(EXPORT_FIELDS.map((field) => [field, record[field]]));
}

function toCsv(records) {
    const header = EXPORT_FIELDS.map(csvCell).join(",");
    const rows = records.map((record) =>
        EXPORT_FIELDS.map((field) => csvCell(record[field])).join(",")
    );
    return [header, ...rows].join("\r\n");
}

export const exportarMovimientos = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-movements-export");
        try {
            const operator = await getMyCajeroContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            const desde = parseDate(input.desde, "DESDE");
            const hasta = parseDate(input.hasta, "HASTA");
            if (desde > hasta) throw new Error("TPV_EXPORT_DATE_RANGE_INVALID");
            const formato = String(input.formato || "json").toLowerCase();
            if (!["json", "csv"].includes(formato)) throw new Error("TPV_EXPORT_FORMAT_INVALID");
            const sessionId = String(input.sessionId || "").trim();
            const rawCursor = input.cursor === undefined || input.cursor === null || input.cursor === ""
                ? 0
                : Number(input.cursor);
            if (!Number.isSafeInteger(rawCursor) || rawCursor < 0) throw new Error("TPV_EXPORT_CURSOR_INVALID");

            const page = await queryItems({
                dataCollectionId: BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
                filter: wql.and(
                    wql.eq("recordSource", TPV_LEDGER_SOURCE),
                    wql.eq("movementType", TPV_EVENT_MOVEMENT_TYPES[TPV_COLLECTIONS.MOVIMIENTOS_CAJA]),
                    wql.gte("recordTimestamp", desde),
                    wql.lte("recordTimestamp", hasta)
                ),
                sort: ["recordTimestamp ASC"],
                limit: PAGE_SIZE,
                offset: rawCursor,
                consistency: CONSISTENCY.STRONG,
            });
            const records = page.items
                
                .filter((item) => !sessionId || item.payloadFiscal?.sessionId === sessionId)
                .map(projectRecord);
            const contenido = formato === "csv" ? toCsv(records) : records;
            const resultData = {
                formato,
                nRegistros: records.length,
                contenido,
                nextCursor: page.hasNext ? String(rawCursor + page.items.length) : null,
                hasMore: page.hasNext,
            };
            return {
                status: "SUCCESS",
                ...resultData,
                data: resultData,
                error: null,
                traceId,
            };
        } catch (error) {
            return {
                status: "ERROR",
                data: null,
                formato: String(input.formato || "json").toLowerCase(),
                nRegistros: 0,
                contenido: null,
                nextCursor: null,
                hasMore: false,
                error: normalizeTpvError(error, "TPV_MOVEMENTS_EXPORT_FAILED"),
                traceId,
            };
        }
    }
);

export const exportarMovimientosCaja = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-movements-export");
        try {
            const operator = await getMyCajeroContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            assertTpvLedgerTypeSupported("physical");
            const sessionId = sessionIdFromInput(input);
            const exportRunId = exportRunIdFromInput(input);
            const cursor = decodeCursor(input.cursor, "MOVEMENTS", sessionId, exportRunId, MOVEMENT_EXPORT_COLLECTIONS.length);
            const page = await getMovementExportPage(sessionId, exportRunId, cursor);
            const excludePruebaRecords = input.excludePruebaRecords === true;
            let items = page.items;
            if (excludePruebaRecords) {
                items = items.filter((item) => !item.isPruebaRecord);
            }
            if (!page.hasMore) {
                await appendExportAudit({
                    exportRunId,
                    action: "CASH_MOVEMENTS_EXPORT",
                    sessionId,
                    operator,
                    traceId,
                });
            }
            return exportSuccess({
                items,
                count: items.length,
                sessionId,
                format: "CSV",
                nextCursor: page.nextCursor,
                hasMore: page.hasMore,
                truncated: false,
            }, traceId);
        } catch (error) {
            return exportFailure(error, "TPV_MOVEMENTS_EXPORT_FAILED", traceId);
        }
    }
);

export const exportarAuditoriaTPV = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-audit-export");
        try {
            const operator = await getMyCajeroContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            assertTpvLedgerTypeSupported("audit");
            const sessionId = sessionIdFromInput(input);
            const exportRunId = exportRunIdFromInput(input);
            const cursor = decodeCursor(input.cursor, "AUDIT", sessionId, exportRunId, 0);
            const page = await queryItems({
                dataCollectionId: OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
                filter: cursor.after
                    ? wql.and(
                        wql.eq("controlType", CONTROL_TYPE.TPV_AUDIT_EVENT),
                        cursorFilter("processedAt", cursor.after)
                    )
                    : wql.eq("controlType", CONTROL_TYPE.TPV_AUDIT_EVENT),
                sort: ["processedAt ASC", "_id ASC"],
                limit: ACTIVE_EXPORT_PAGE_SIZE,
                consistency: CONSISTENCY.STRONG,
            });
            const excludePruebaRecords = input.excludePruebaRecords === true;
            let items = page.items.map((record) => mapAuditExportRecord(record, sessionId)).filter(Boolean);
            if (excludePruebaRecords) {
                items = items.filter((item) => !item.isPruebaRecord);
            }
            const lastItem = page.items[page.items.length - 1];
            const nextCursor = page.hasNext
                ? (lastItem?._id && lastItem?.processedAt
                    ? encodeCursor("AUDIT", sessionId, exportRunId, 0, {
                        timestamp: new Date(lastItem.processedAt).toISOString(),
                        id: String(lastItem._id),
                    })
                    : null)
                : null;
            if (page.hasNext && !nextCursor) throw new Error("TPV_EXPORT_CURSOR_RECORD_INVALID");
            if (!nextCursor) {
                await appendExportAudit({
                    exportRunId,
                    action: "AUDIT_EXPORT",
                    sessionId,
                    operator,
                    traceId,
                });
            }
            return exportSuccess({
                items,
                count: items.length,
                sessionId,
                format: "CSV",
                nextCursor,
                hasMore: nextCursor !== null,
                truncated: false,
            }, traceId);
        } catch (error) {
            return exportFailure(error, "TPV_AUDIT_EXPORT_FAILED", traceId);
        }
    }
);
