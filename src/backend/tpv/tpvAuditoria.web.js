import { Permissions, webMethod } from "wix-web-module";
import { enforceTpvRateLimit, getTpvIdentityContext, requireTpvStaffCollaboratorAccess } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { SDK_CONFIG, TPV_COLLECTIONS } from "backend/internalConfig";
import { queryTpvRecords } from "backend/tpv/tpvRepository";
import { wql } from "backend/dataAccess";

import { normalizeTpvError } from "backend/tpv/tpvError";
export const obtenerAuditoriaTPV = webMethod(
    Permissions.Anyone,
    async (input = {}) => {
        const traceId = makeTraceId("tpv-audit-read");

        try {
            await requireTpvStaffCollaboratorAccess(traceId);
            const operator = await getTpvIdentityContext(traceId);
            await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ");
            const limit = Number(input.limit ?? 50);
            if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
                throw new Error("TPV_INVALID_AUDIT_LIMIT");
            }

            const sessionId = String(input.sessionId || "").trim();
            const entityId = String(input.entityId || "").trim();
            if (!sessionId || sessionId.length > 128 || entityId.length > 120) {
                throw new Error("TPV_SESSION_REQUIRED");
            }

            const sessionFilter = wql.or(
                wql.eq("payload.sessionId", sessionId),
                wql.eq("payload.entityId", sessionId)
            );
            const auditFilter = entityId
                ? wql.and(sessionFilter, wql.eq("payload.entityId", entityId))
                : sessionFilter;
            const records = await queryTpvRecords(
                TPV_COLLECTIONS.AUDITORIA,
                auditFilter,
                { limit, maxRecords: limit, allowTruncated: true }
            );

            const items = records
                .filter((record) => {
                    const recordSessionId = String(
                        record.payload?.sessionId || record.sessionId || ""
                    ).trim();
                    const belongsToSession = recordSessionId
                        ? recordSessionId === sessionId
                        : String(record.entityId || "") === sessionId;
                    const matchesEntity = !entityId ||
                        String(record.entityId || "") === entityId;
                    return belongsToSession && matchesEntity;
                })
                .sort((left, right) =>
                    new Date(right.occurredAt || 0).getTime() -
                    new Date(left.occurredAt || 0).getTime()
                )
                .slice(0, limit)
                .map((record) => ({
                    id: record._id,
                    action: record.action || "UNKNOWN",
                    actorId: record.actorId || null,
                    sessionId: String(record.payload?.sessionId || record.sessionId || "") ||
                        (String(record.entityId || "") === sessionId ? sessionId : null),
                    entityType: record.entityType || null,
                    entityId: record.entityId || null,
                    occurredAt: record.occurredAt || record.createdAt || null,
                    source: record.source || null,
                    traceId: record.payload?.traceId || record.traceId || null,
                }));

            return {
                status: "SUCCESS",
                data: {
                    items,
                    count: items.length,
                    sessionId,
                    integrationStatus: "NO_ENVIADO",
                    paymentStatus: "NOT_APPLICABLE",
                    now: new Date().toISOString(),
                    timeZone: SDK_CONFIG.TZ,
                },
                error: null,
                traceId,
            };
        } catch (error) {
            return {
                status: "ERROR",
                data: null,
                error: normalizeTpvError(error, "TPV_AUDIT_READ_FAILED"),
                traceId,
            };
        }
    }
);
