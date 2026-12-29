/*
=============================================================================
MODULE: pages/zonamarian.js
VERSION: v5005.0-canonical-admin-page-ai-accountant
RESPONSIBILITY: Controlador canónico de la página de Administración (Marian).
STANDARDS: G10 ASCII Strict, Velo V3 SDK.
=============================================================================
*/

import wixMembersFrontend from "wix-members-frontend";
import { location } from "@wix/site-location";

import { checkAdminPortalAccess } from "backend/security.web.js";
import { getBusinessCoachNews, getBusinessCoachOverview } from "backend/businessCoach.web";
import { obtenerEstadoCaja } from "backend/tpv/tpvCaja.web";
import { generarCierreZ } from "backend/tpv/tpvCierres.web";
import { exportarCierresZCsv, getMonthlyZClosuresCsv } from "backend/tpv/tpvExport.web";
import {
    getQuarterlyTaxSummary,
    getLibroRegistroFacturasExpedidas,
    getLibroRegistroFacturasExpedidasCsv,
} from "backend/fiscalAggregator.web.js";
import {
    prepareExternalRegistryPackage,
    getExternalIntegrationEvents,
    deliverExternalRegistryPackage,
} from "backend/exports/exportService.web.js";

import { makeTraceId, URLS, MESSAGE_TYPES } from "public/mmUtils";
import { createWidgetBridge } from "public/widgetBridge";

/* ────────────────────────────────────────────────────────────────────
   MAPA DE ACCIONES
   ──────────────────────────────────────────────────────────────────── */
function mapTpvCashierState(result) {
    if (result?.status !== "SUCCESS" || !result.data) return result;
    const data = result.data;
    const closePending = data.operationalStatus === "CIERRE_PENDIENTE" || data.closePending === true;
    const open = data.operationalStatus === "ABIERTA" || data.status === "ABIERTA";
    const dayKey = String(data.sessionId || "").replace(/^TPV-SESSION-/, "");
    const operationDate = /^\d{8}$/.test(dayKey)
        ? dayKey.slice(0, 4) + "-" + dayKey.slice(4, 6) + "-" + dayKey.slice(6, 8)
        : data.nextSessionPreview?.operationDate || null;
    const amounts = [data.cashAmount, data.cardAmount, data.bizumAmount, data.otherAmount]
        .map((value) => Number(value || 0));
    return {
        ...result,
        data: {
            cashRegisterStatus: closePending ? "CIERRE_PENDIENTE" : (open ? "ABIERTA" : "CERRADA"),
            closePending,
            openingCash: data.openingCash ?? data.nextSessionPreview?.openingCash ?? null,
            openingCashSource: data.openingCashSource || data.nextSessionPreview?.openingCashSource || null,
            netAmount: amounts.reduce((sum, value) => sum + value, 0),
            totalOperations: data.totalOperations ?? 0,
            operationDate,
            sessionId: data.sessionId || null,
            sessionPayments: {
                EFECTIVO: { amount: data.cashAmount ?? null, ticketCount: data.paymentCountByMethod?.EFECTIVO ?? null },
                TARJETA: { amount: data.cardAmount ?? null, ticketCount: data.paymentCountByMethod?.TARJETA ?? null },
                BIZUM: { amount: data.bizumAmount ?? null, ticketCount: data.paymentCountByMethod?.BIZUM ?? null },
            },
            openedBy: data.openedBy || data.operatorId || data.actorId || data.cajaActual?.openedBy || null,
            openedByName: data.operatorDisplayName || data.openedByName || data.cajaActual?.openedBy || null,
            openedAt: data.openedAt || null,
            closedBy: data.closedBy || data.cajaActual?.closedBy || null,
            closedByName: data.closedByName || data.cajaActual?.closedByName || null,
            closedAt: data.closedAt || null,
            cashAmount: data.cashAmount ?? null,
            expectedCash: data.expectedCash ?? null,
            lastOperation: null,
        },
    };
}

const ACTIONS = {
    // ── Caja — TPV v3 como writer canónico ────────────────────────────
    CASHIER_STATE: async () => mapTpvCashierState(await obtenerEstadoCaja()),

    Z_CLOSING: ({ payload }) => generarCierreZ({
        sessionId: payload?.sessionId,
        countedByPaymentMethod: payload?.countedByPaymentMethod,
        cashWithdrawn: payload?.cashWithdrawn,
        countAttempt: payload?.countAttempt ?? 1,
        differenceReason: payload?.differenceReason || "",
        idempotencyKey: payload?.idempotencyKey,
    }),
    Z_EXPORT_SESSION: ({ payload }) => exportarCierresZCsv({ sessionId: payload?.sessionId }),
    Z_EXPORT_MONTH: ({ payload }) => getMonthlyZClosuresCsv({ year: payload?.year, month: payload?.month }),

    // ── Fiscal ───────────────────────────────────────────────────────
    FISCAL_SUMMARY: ({ payload, traceId }) =>
        getQuarterlyTaxSummary(payload?.year, payload?.quarter, { traceId }),

    FISCAL_BOOK: ({ payload, traceId }) =>
        getLibroRegistroFacturasExpedidas(payload?.year, payload?.quarter, { traceId }),
    FISCAL_BOOK_CSV: ({ payload, traceId }) =>
        getLibroRegistroFacturasExpedidasCsv(payload?.year, payload?.quarter, { traceId }),

    EXTERNAL_PREPARE: ({ payload }) => prepareExternalRegistryPackage(payload || {}),
    EXTERNAL_EVENTS: ({ payload }) => getExternalIntegrationEvents({ limit: payload?.limit ?? 25 }),
    EXTERNAL_DELIVER: ({ payload }) => deliverExternalRegistryPackage({ artifactId: payload?.artifactId }),
    COACH_NEWS: () => getBusinessCoachNews(),
    COACH_OVERVIEW: () => getBusinessCoachOverview(),

};

/* ────────────────────────────────────────────────────────────────────
   ONREADY
   ──────────────────────────────────────────────────────────────────── */
$w.onReady(async () => {
    const traceId = makeTraceId("admin-page");
    let widget = null;
    try {
        const primaryWidget = $w("#htmlAdministracion");
        if (
            primaryWidget &&
            typeof primaryWidget.postMessage === "function" &&
            typeof primaryWidget.onMessage === "function"
        ) {
            widget = primaryWidget;
        }
    } catch (_) {
        // Try the legacy element ID below; missing selectors may throw in Wix.
    }

    if (!widget) {
        try {
            const fallbackWidget = $w("#htmlAdmin");
            if (
                fallbackWidget &&
                typeof fallbackWidget.postMessage === "function" &&
                typeof fallbackWidget.onMessage === "function"
            ) {
                widget = fallbackWidget;
            }
        } catch (_) {
            // The component is genuinely unavailable.
        }
    }

    if (!widget) {
        console.error("[admin-page] HTML administration component unavailable", { traceId });
        return;
    }

    const member = await wixMembersFrontend.currentMember
        .getMember()
        .catch(() => null);

    if (!member) {
        // No await: según docs oficiales puede bloquear la carga.
        wixMembersFrontend.authentication.promptLogin().catch(() => {});
        return;
    }

    const accessRes = await checkAdminPortalAccess()
        .catch(() => null);
    const access = accessRes?.status === "SUCCESS" ? accessRes.data : null;

    if (!access || access.authorized !== true) {
        const member = await wixMembersFrontend.currentMember
            .getMember()
            .catch(() => null);
        if (!member) {
            wixMembersFrontend.authentication.promptLogin().catch(() => {});
            return;
        }
        location.to(URLS?.SERVICIOS || "/reserva-online");
        return;
    }

    createWidgetBridge(widget, {
    component: "htmlAdmin",
        transport: "wix-html-component",
        requireBridgeId: true,
        requireNonce: true,
        allowedTypes: [
            MESSAGE_TYPES.READY,
            MESSAGE_TYPES.CONTEXT,
            "CASHIER_STATE",
            "Z_CLOSING",
            "Z_EXPORT_SESSION",
            "Z_EXPORT_MONTH",
            "FISCAL_SUMMARY",
            "FISCAL_BOOK",
            "FISCAL_BOOK_CSV",
            "EXTERNAL_PREPARE",
            "EXTERNAL_EVENTS",
            "EXTERNAL_DELIVER",
            "COACH_NEWS",
            "COACH_OVERVIEW",
        ],
        slug: "administracion",
        traceId,

        onContextReady: async (message) => {
            const handshakeNonce = String(message?.payload?.nonce || "").trim();
            if (!handshakeNonce) throw new Error("ADMIN_HANDSHAKE_NONCE_REQUIRED");
            const cashierRes = await obtenerEstadoCaja().catch(() => null);
            const cashierState = mapTpvCashierState(cashierRes);

            return {
                component: "htmlAdmin",
                protocolVersion: 1,
                nonce: handshakeNonce,
                memberName: access.role === "DEVELOPER" ? "Desarrollador" : "Marian",
                roleLabel: access.roleLabel,
                timeZone: "Europe/Madrid",
                currencyCode: "EUR",
                today: new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }),

                // ── Feature flags ─────────────────────────────────────
                // La lectura de caja se muestra también cuando está CERRADA para
                // consultar apertura/cierre y la última sesión.
                enableCashier: cashierRes?.status === "SUCCESS",
                enableFiscal: true,
                enableDocuments: true,
                enableCoach: true,

                cashierState:
                    cashierState?.status === "SUCCESS" ? cashierState.data : null,
            };
        },

        onWidgetMessage: async (message, reply) => {
            const type = String(message?.type || "").trim().toUpperCase();
            if (type === MESSAGE_TYPES.READY || type === MESSAGE_TYPES.CONTEXT) return;
            const payload = message?.payload || {};
            const handler = ACTIONS[type];

            if (!handler) {
                reply(`${type || "UNKNOWN"}_RES`, {
                    status: "ERROR",
                    error: {
                        code: "UNKNOWN_ACTION",
                        message: "Accion no reconocida",
                    },
                }, message);
                return;
            }

            try {
                const result = await handler({ payload, traceId });
                reply(`${type}_RES`, result, message);
            } catch (error) {
                reply(`${type}_RES`, {
                    status: "ERROR",
                    error: {
                        code: "ACTION_FAILED",
                        message: error?.message || "No se pudo completar la accion.",
                    },
                }, message);
            }
        },
    });
});
