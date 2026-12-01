import { Permissions, webMethod } from "wix-web-module";
import { getTpvOperatorContext } from "backend/tpv/tpvOperatorContext";
import { makeTraceId } from "public/mmUtils";
import { TPV_RUNTIME_POLICY } from "backend/internalConfig";
import { normalizeTpvError } from "backend/tpv/tpvError";

export const obtenerPermisosTPV = webMethod(
    Permissions.SiteMember,
    async () => {
        const traceId = makeTraceId("tpv-permissions");
        try {
            const staff = await getTpvOperatorContext(traceId);

            // Capability flags describe the writers available to the authenticated operator.
            return {
                status: "SUCCESS",
                data: {
                    role: staff.rolWebsite || "UNKNOWN",
                    access: "ALLOWED",
                    canRead: true,
                    canOperate: true,
                    roles: [staff.rolWebsite],
                    // Wix site collaborators browsing the live site use a member identity; the backend still requires the explicit Bookings identity link and TPV role. The current member API does not expose a server-verifiable collaborator flag.
                    isCollaborator: null,
                    reason: null,
                    capabilities: {
                        read: true,
                        readCatalog: true,
                        searchCustomers: true,
                        readCashSummary: true,
                        readAudit: true,
                        createSale: true,
                        acceptPayment: true,
                        printReceipt: false,
                        openSession: true,
                        registerCashMovement: true,
                        requestRefund: true,
                        issueTicketX: true,
                        issueTicketZ: true,
                        exportMovements: true,
                        exportAudit: true,
                        customerNotifications: TPV_RUNTIME_POLICY.CUSTOMER_NOTIFICATIONS_ENABLED,
                        physicalHardware: TPV_RUNTIME_POLICY.HARDWARE_ENABLED,
                    },
                    operationalWritesAvailable: true,
                    operationalWritesUnavailableReason: null,
                },
                error: null,
                traceId,
            };
        } catch (error) {
            return {
                status: "ERROR",
                data: null,
                error: normalizeTpvError(error, "TPV_PERMISSION_READ_FAILED"),
                traceId,
            };
        }
    }
);
