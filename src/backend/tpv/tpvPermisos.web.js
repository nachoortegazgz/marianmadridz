import { Permissions, webMethod } from "wix-web-module";
import { getMyCajeroContext, enforceTpvRateLimit } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { TPV_RUNTIME_POLICY } from "backend/internalConfig";
import { normalizeTpvError } from "backend/tpv/tpvError";

const TPV_CAPABILITIES = Object.freeze({
    read: true,
    readCatalog: true,
    searchCustomers: true,
    readCashSummary: true,
    readAudit: true,
    createSale: true,
    acceptPayment: true,
    printReceipt: true,
    openSession: true,
    registerCashMovement: true,
    requestRefund: true,
    issueTicketX: true,
    issueTicketZ: true,
    exportMovements: true,
    exportAudit: true,
    customerNotifications: TPV_RUNTIME_POLICY.CUSTOMER_NOTIFICATIONS_ENABLED === true,
    physicalHardware: TPV_RUNTIME_POLICY.HARDWARE_ENABLED === true,
});

export const obtenerPermisosTPV = webMethod(
    Permissions.Anyone,
    async () => {
        const traceId = makeTraceId("tpv-permissions");
        try {
            const identity = await getMyCajeroContext(traceId);
            await enforceTpvRateLimit(identity.operatorId, traceId, "TPV_READ");
            const isWixUser = identity.identityKind === "USER";
            return {
                status: "SUCCESS",
                data: {
                    access: "ALLOWED",
                    canRead: true,
                    canOperate: true,
                    roles: [],
                    role: null,
                    identityKind: identity.identityResolved ? (isWixUser ? "WIX_USER" : "WIX_SITE_MEMBER") : "WIX_CONTEXT_UNRESOLVED",
                    subjectType: identity.identityKind,
                    isCollaborator: null,
                    isWixUser,
                    reason: null,
                    capabilities: TPV_CAPABILITIES,
                    permissions: TPV_CAPABILITIES,
                    operationalWritesAvailable: true,
                    operationalWritesUnavailableReason: null,
                    accessControlSource: "WIX_NATIVE_PAGE_VISIBILITY",
                },
                error: null,
                traceId,
            };
        } catch (error) {
            return {
                status: "ERROR",
                data: null,
                error: normalizeTpvError(error, "TPV_PERMISSION_CHECK_FAILED"),
                traceId,
            };
        }
    }
);
