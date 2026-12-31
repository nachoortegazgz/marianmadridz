import { Permissions, webMethod } from "wix-web-module";
import { enforceTpvRateLimit, getTpvIdentityContext, requireAdminPortalAccess, requireTpvStaffCollaboratorAccess, requireTpvMarianManager } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import {
    CONTROL_TYPE,
    OPERATIONAL_COLLECTIONS,
    TPV_LEDGER_SOURCE,
    TPV_COLLECTIONS,
} from "backend/internalConfig";
import { CONSISTENCY, queryItems, wql } from "backend/dataAccess";
import { readMovementField } from "backend/data";
import { normalizeTpvError } from "backend/tpv/tpvError";
import {
    appendTpvAudit,
    assertTpvLedgerTypeSupported,
    queryTpvExportRecordsPage,
    queryTpvRecords,
} from "backend/tpv/tpvRepository";
import { fromMinorUnits } from "backend/tpv/tpvUtils";
import { generateZClosuresCsv, selectMonthlyZClosures } from "backend/exports/csvGenerators";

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

function safeIntegerOrNull(value) {
    if (value === null || value === undefined ||
        (typeof value === "string" && !value.trim()) ||
        typeof value === "boolean") return null;
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) ? parsed : null;
}

function mapMovementExportRecord(record) {
    const sourceType = String(readMovementField(record, "cmsMovementType") || "");
    if (!Object.prototype.hasOwnProperty.call(TPV_LEDGER_DISPLAY_TYPES, sourceType)) return null;
    if (sourceType === "TPV_SALE" && !["CONFIRMADA", "CONFIRMED"].includes(record.status)) return null;
    const amountMinor = safeIntegerOrNull(record.amountMinor) ??
        safeIntegerOrNull(record.totalMinor);
    return {
        movementId: record._id,
        transactionId: record.transactionId || null,
        sequenceNumber: safeIntegerOrNull(record.sequenceNumber),
        hash: String(readMovementField(record, "hash") || ""),
        previousRecordHash: String(record.previousRecordHash || ""),
        recordTimestamp: readMovementField(record, "recordTimestamp") || null,
        traceId: record.traceId || null,
        sessionId: String(record.payloadFiscal?.sessionId || record.sessionId || record.payload?.sessionId || "") || null,
        movementType: TPV_LEDGER_DISPLAY_TYPES[sourceType] || String(record.movementType || "MOVIMIENTO_CAJA"),
        sourceType: TPV_LEDGER_SOURCE,
        amount: amountMinor === null ? null : fromMinorUnits(amountMinor),
        paymentMethod: readMovementField(record, "paymentMethod") || null,
        reason: record.reason || record.totals?.differenceReason || "",
        reference: record.saleId || record.refundId || record.reportId || record._id,
        status: record.status || null,
        concept: String(readMovementField(record, "operationDescription") || readMovementField(record, "reason") || "Operación TPV histórica"),
        createdAt: record.createdAt || record.generatedAt || record._createdDate || record.recordTimestamp || null,
        totals: record.totals || null,
        currency: record.currency || "EUR",
        persisted: true,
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
    if (recordSessionId ? recordSessionId !== sessionId : String(entityId || "") !== sessionId) return null;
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
export const exportarMovimientosCaja = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-movements-export");
        try {
            await requireTpvMarianManager(traceId);
            const operator = await getTpvIdentityContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            assertTpvLedgerTypeSupported("physical");
            const sessionId = sessionIdFromInput(input);
            const exportRunId = exportRunIdFromInput(input);
            const cursor = decodeCursor(input.cursor, "MOVEMENTS", sessionId, exportRunId, MOVEMENT_EXPORT_COLLECTIONS.length);
            const page = await getMovementExportPage(sessionId, exportRunId, cursor);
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
                items: page.items,
                count: page.items.length,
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
            await requireTpvMarianManager(traceId);
            const operator = await getTpvIdentityContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            assertTpvLedgerTypeSupported("audit");
            const sessionId = sessionIdFromInput(input);
            const exportRunId = exportRunIdFromInput(input);
            const cursor = decodeCursor(input.cursor, "AUDIT", sessionId, exportRunId, 0);
            const auditTypeFilter = wql.eq("controlType", CONTROL_TYPE.TPV_AUDIT_EVENT);
            const sessionFilter = wql.or(
                wql.eq("payload.sessionId", sessionId),
                wql.eq("payload.entityId", sessionId)
            );
            const auditFilter = cursor.after
                ? wql.and(
                    wql.and(auditTypeFilter, sessionFilter),
                    cursorFilter("processedAt", cursor.after)
                )
                : wql.and(auditTypeFilter, sessionFilter);
            const page = await queryItems({
                dataCollectionId: OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
                filter: auditFilter,
                sort: ["processedAt ASC", "_id ASC"],
                limit: ACTIVE_EXPORT_PAGE_SIZE,
                consistency: CONSISTENCY.STRONG,
            });
            const items = page.items.map((record) => mapAuditExportRecord(record, sessionId)).filter(Boolean);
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

export const exportarCierresZCsv = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-z-closures-csv");
        try {
            // Retain the TPV manager contract, then match the stricter ZONA MARIAN entry gate.
            await requireTpvMarianManager(traceId);
            await requireAdminPortalAccess(traceId);
            const operator = await getTpvIdentityContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            assertTpvLedgerTypeSupported("physical");
            const sessionId = sessionIdFromInput(input);
            const page = await queryTpvExportRecordsPage(TPV_COLLECTIONS.TICKET_Z, sessionId, null, 1000);
            if (page.hasNext) throw new Error("TPV_Z_EXPORT_PAGE_LIMIT_EXCEEDED");
            const closures = page.records.filter((record) => record.closed === true);
            return exportSuccess({
                filename: "cierres-z-" + sessionId + ".csv",
                contentType: "text/csv; charset=utf-8",
                csv: generateZClosuresCsv(closures.map(mapMovementExportRecord).filter(Boolean)),
                count: closures.length,
                sessionId,
            }, traceId);
        } catch (error) {
            return exportFailure(error, "TPV_Z_CLOSURES_EXPORT_FAILED", traceId);
        }
    }
);


export const getMonthlyZClosuresCsv = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-monthly-z-closures-csv");
        try {
            await requireTpvMarianManager(traceId);
            await requireAdminPortalAccess(traceId);
            const operator = await getTpvIdentityContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            assertTpvLedgerTypeSupported("physical");

            const year = Number(input.year);
            const month = Number(input.month);
            if (!Number.isSafeInteger(year) || year < 2000 || year > 2100 ||
                !Number.isSafeInteger(month) || month < 1 || month > 12) {
                throw new Error("TPV_Z_EXPORT_PERIOD_INVALID");
            }
            const monthKey = String(year) + "-" + String(month).padStart(2, "0");
            const periodStart = monthKey + "-01";
            const nextYear = month === 12 ? year + 1 : year;
            const nextMonth = month === 12 ? 1 : month + 1;
            const periodEnd = String(nextYear) + "-" + String(nextMonth).padStart(2, "0") + "-01";

            // The logical TICKET_Z projection is physically stored in MovimientosCaja.
            // Read through the canonical TPV repository so ledger integrity checks,
            // virtual-record mapping and complete pagination remain centralized.
            const closures = await queryTpvRecords(
                TPV_COLLECTIONS.TICKET_Z,
                wql.and(
                    wql.gte("operationDate", periodStart),
                    wql.lt("operationDate", periodEnd)
                ),
                { limit: 1000, maxRecords: 1000, sort: ["generatedAt ASC"] }
            );
            const closedRecords = selectMonthlyZClosures(closures, year, month);
            return exportSuccess({
                filename: "cierres-z-" + monthKey + ".csv",
                contentType: "text/csv; charset=utf-8",
                csv: generateZClosuresCsv(closedRecords),
                count: closedRecords.length,
                year,
                month,
                period: monthKey,
            }, traceId);
        } catch (error) {
            return exportFailure(error, "TPV_MONTHLY_Z_CLOSURES_EXPORT_FAILED", traceId);
        }
    }
);
