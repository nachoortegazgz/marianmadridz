import { Permissions, webMethod } from "wix-web-module";
import {
    submitAeatFiscalRecordInternal,
    refreshAeatFiscalDeliveryInternal,
    requestAeatConsultaInternal,
    refreshAeatConsultaInternal,
} from "backend/aeatGatewayBridge";

function validLedgerRecordId(value) {
    return typeof value === "string" && /^AEAT_LEDGER_[A-Za-z0-9_-]{1,128}$/.test(value);
}

function invalid(traceId) {
    return { ok: false, code: "AEAT_LEDGER_RECORD_ID_INVALID", traceId: String(traceId || "aeat-webmethod") };
}

export const submitAeatFiscalRecord = webMethod(
    Permissions.Anyone,
    async (ledgerRecordId, options = {}) => {
        if (!validLedgerRecordId(ledgerRecordId)) return invalid(options?.traceId);
        return submitAeatFiscalRecordInternal(ledgerRecordId, { traceId: options?.traceId });
    },
);

export const refreshAeatFiscalDelivery = webMethod(
    Permissions.Anyone,
    async (ledgerRecordId, options = {}) => {
        if (!validLedgerRecordId(ledgerRecordId)) return invalid(options?.traceId);
        return refreshAeatFiscalDeliveryInternal(ledgerRecordId, { traceId: options?.traceId });
    },
);

export const requestAeatConsulta = webMethod(
    Permissions.Anyone,
    async (ledgerRecordId, options = {}) => {
        if (!validLedgerRecordId(ledgerRecordId)) return invalid(options?.traceId);
        return requestAeatConsultaInternal(ledgerRecordId, { traceId: options?.traceId });
    },
);

export const refreshAeatConsulta = webMethod(
    Permissions.Anyone,
    async (ledgerRecordId, options = {}) => {
        if (!validLedgerRecordId(ledgerRecordId)) return invalid(options?.traceId);
        return refreshAeatConsultaInternal(ledgerRecordId, { traceId: options?.traceId });
    },
);
