import { Permissions, webMethod } from "wix-web-module";
import { makeTraceId } from "public/mmUtils";
import { TPV_RUNTIME_POLICY } from "backend/internalConfig";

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
    Permissions.SiteMember,
    async () => {
        const traceId = makeTraceId("tpv-permissions");
        return {
            status: "SUCCESS",
            data: {
                access: "ALLOWED",
                canRead: true,
                canOperate: true,
                roles: [],
                role: null,
                identityKind: "WIX_SITE_MEMBER",
                isCollaborator: null,
                reason: null,
                capabilities: TPV_CAPABILITIES,
                permissions: TPV_CAPABILITIES,
                operationalWritesAvailable: true,
                operationalWritesUnavailableReason: null,
                authorizationSource: "WIX_WEB_METHOD_PERMISSIONS_SITE_MEMBER",
            },
            error: null,
            traceId,
        };
    }
);
