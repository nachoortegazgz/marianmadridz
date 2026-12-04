import { Permissions, webMethod } from "wix-web-module";
import { getTpvOperatorContext } from "backend/tpv/tpvOperatorContext";
import { enforceTpvRateLimit } from "backend/security";
import { makeTraceId } from "public/mmUtils";
import { TPV_RUNTIME_POLICY } from "backend/internalConfig";
import { normalizeTpvError } from "backend/tpv/tpvError";

const DENIED_CAPABILITIES = Object.freeze({
    read: false,
    readCatalog: false,
    searchCustomers: false,
    readCashSummary: false,
    readAudit: false,
    createSale: false,
    acceptPayment: false,
    printReceipt: false,
    openSession: false,
    registerCashMovement: false,
    requestRefund: false,
    issueTicketX: false,
    issueTicketZ: false,
    exportMovements: false,
    exportAudit: false,
    customerNotifications: false,
    physicalHardware: false,
});

export const obtenerPermisosTPV = webMethod(
    Permissions.Anyone,
    async () => {
        const traceId = makeTraceId("tpv-permissions");
        try {
            const staff = await getTpvOperatorContext(traceId);
            await enforceTpvRateLimit(staff.operatorId, traceId, "TPV_READ");
            const capabilities = {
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
                customerNotifications: TPV_RUNTIME_POLICY.CUSTOMER_NOTIFICATIONS_ENABLED,
                physicalHardware: TPV_RUNTIME_POLICY.HARDWARE_ENABLED,
            };
            return {
                status: "SUCCESS",
                data: {
                    role: staff.rolWebsite || "UNKNOWN",
                    identityKind: staff.isCollaborator === true ? "USER" : "MEMBER",
                    access: "ALLOWED",
                    canRead: true,
                    canOperate: true,
                    roles: staff.rolWebsite ? [staff.rolWebsite] : [],
                    isCollaborator: staff.isCollaborator === true,
                    reason: null,
                    capabilities,
                    permissions: capabilities,
                    operationalWritesAvailable: true,
                    operationalWritesUnavailableReason: null,
                },
                error: null,
                traceId,
            };
        } catch (error) {
            const normalizedError = normalizeTpvError(error, "TPV_PERMISSION_READ_FAILED");
            return {
                status: "ERROR",
                data: {
                    role: "UNKNOWN",
                    identityKind: null,
                    access: "DENIED",
                    canRead: false,
                    canOperate: false,
                    roles: [],
                    isCollaborator: false,
                    reason: error?.reason || normalizedError.code,
                    capabilities: DENIED_CAPABILITIES,
                    permissions: DENIED_CAPABILITIES,
                    operationalWritesAvailable: false,
                    operationalWritesUnavailableReason: "TPV_OPERATOR_REQUIRED",
                },
                error: normalizedError,
                traceId,
            };
        }
    }
);
