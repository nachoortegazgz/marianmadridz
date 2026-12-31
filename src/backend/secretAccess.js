/*
=============================================================================
MODULE: backend/secretAccess.js
RESPONSIBILITY: Centralized, elevated access to Wix Secrets using the official SDK.
CONTRACT: Returns a non-empty secret string or throws a stable, actionable error.
SECURITY: Backend only. Never return secret values through public web methods.
=============================================================================
*/

import { secrets } from "@wix/secrets";
import { auth } from "@wix/essentials";
import { isValidNifOrEuVat } from "backend/validation";
import { SECRETS } from "backend/mmSecrets";
import { SDK_CONFIG } from "backend/internalConfig";

const elevatedGetSecretValue = auth.elevate(secrets.getSecretValue);

function _secretError(code, cause = null) {
    const error = new Error(code);
    error.code = code;
    if (cause) {
        error.cause = cause;
        error.providerCode = typeof cause?.code === "string" ? cause.code : null;
    }
    return error;
}

export async function getSecretValue(name) {
    if (typeof name !== "string" || !name.trim()) {
        throw _secretError("SECRET_NAME_REQUIRED");
    }

    let response;
    try {
        response = await elevatedGetSecretValue(name.trim());
    } catch (cause) {
        throw _secretError("SECRET_PROVIDER_ERROR", cause);
    }

    if (!response || typeof response !== "object" || typeof response.value !== "string") {
        throw _secretError("SECRET_RESPONSE_INVALID");
    }
    if (!response.value.trim()) {
        throw _secretError("SECRET_VALUE_EMPTY");
    }

    // Preserve the exact secret bytes represented by the SDK string.
    return response.value;
}



const MAPA_STAFF_RECORD_TYPES = new Set(["STAFF", "GESTORIA", "TERCERO", "CONFIG_SISTEMA"]);

function mapaStaffError(code, traceId, cause = null) {
    const error = new Error(code);
    error.code = code;
    if (traceId) error.traceId = String(traceId).slice(0, 128);
    if (cause?.code) error.providerCode = String(cause.code).slice(0, 80);
    return error;
}

function extractMapaStaffRows(parsed, traceId) {
    const rows = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.items) ? parsed.items
            : Array.isArray(parsed?.records) ? parsed.records
                : Array.isArray(parsed?.dataItems) ? parsed.dataItems
                    : null;
    if (!rows || rows.length === 0 || rows.length > 5000) {
        throw mapaStaffError("MAPA_STAFF_SECRET_SHAPE_INVALID", traceId);
    }

    const seenThirdPartyTaxIds = new Set();
    return rows.map((row) => {
        if (!row || typeof row !== "object" || Array.isArray(row)) {
            throw mapaStaffError("MAPA_STAFF_SECRET_RECORD_INVALID", traceId);
        }
        const data = row.data && typeof row.data === "object" && !Array.isArray(row.data)
            ? { ...row.data }
            : { ...row };
        if (!data._id && (row.id || row._id)) data._id = String(row.id || row._id);
        const recordType = typeof data.recordType === "string" ? data.recordType.trim().toUpperCase() : "";
        if (!MAPA_STAFF_RECORD_TYPES.has(recordType)) {
            throw mapaStaffError("MAPA_STAFF_SECRET_RECORD_TYPE_INVALID", traceId);
        }
        data.recordType = recordType;
        if (data.taxId != null && typeof data.taxId !== "string") {
            throw mapaStaffError("MAPA_STAFF_SECRET_TAX_ID_INVALID", traceId);
        }
        if (recordType === "TERCERO" && data.taxId) {
            const taxId = data.taxId.trim().toUpperCase();
            if (!taxId) throw mapaStaffError("MAPA_STAFF_SECRET_TAX_ID_INVALID", traceId);
            if (seenThirdPartyTaxIds.has(taxId)) {
                throw mapaStaffError("MAPA_STAFF_SECRET_DUPLICATE_TERCERO", traceId);
            }
            seenThirdPartyTaxIds.add(taxId);
            data.taxId = taxId;
        }
        return Object.freeze(data);
    });
}

export function createMapaStaffReader({
    readSecret = getSecretValue,
    now = Date.now,
    ttlMs = SDK_CONFIG.SECURITY.SECRET_CACHE_TTL_MS,
} = {}) {
    let cachedRecords = null;
    let expiresAt = 0;
    return async function readMapaStaffRecords(traceId = null) {
        const currentTime = now();
        if (cachedRecords && currentTime < expiresAt) return cachedRecords;
        let serialized;
        try {
            serialized = await readSecret(SECRETS.MAPA_STAFF);
        } catch (cause) {
            throw mapaStaffError("MAPA_STAFF_SECRET_UNAVAILABLE", traceId, cause);
        }
        let parsed;
        try {
            parsed = JSON.parse(serialized);
        } catch {
            throw mapaStaffError("MAPA_STAFF_SECRET_JSON_INVALID", traceId);
        }
        const records = extractMapaStaffRows(parsed, traceId);
        cachedRecords = Object.freeze(records);
        expiresAt = currentTime + Math.max(0, Math.min(Number(ttlMs) || 0, 300_000));
        return cachedRecords;
    };
}

export const getMapaStaffRecords = createMapaStaffReader();

export async function findMapaStaffRecord({ recordType, taxId }, traceId = null) {
    const wantedType = typeof recordType === "string" ? recordType.trim().toUpperCase() : "";
    const wantedTaxId = typeof taxId === "string" ? taxId.trim().toUpperCase() : "";
    if (!MAPA_STAFF_RECORD_TYPES.has(wantedType) || !wantedTaxId) {
        throw mapaStaffError("MAPA_STAFF_LOOKUP_ARGUMENTS_INVALID", traceId);
    }
    const records = await getMapaStaffRecords(traceId);
    const matches = records.filter((record) =>
        record.recordType === wantedType &&
        typeof record.taxId === "string" &&
        record.taxId.trim().toUpperCase() === wantedTaxId
    );
    if (matches.length > 1) {
        throw mapaStaffError("MAPA_STAFF_SECRET_DUPLICATE_MATCH", traceId);
    }
    return matches[0] || null;
}

const FISCAL_SYSTEM_CACHE_TTL_MS = SDK_CONFIG.SECURITY.SECRET_CACHE_TTL_MS;

function fiscalConfigError(code, traceId) {
    const error = new Error(code);
    error.code = code;
    if (traceId) error.traceId = String(traceId).slice(0, 128);
    return error;
}

function normalizeFiscalIssuerConfig(raw, traceId) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw fiscalConfigError("FISCAL_ISSUER_CONFIG_INVALID", traceId);
    }
    const allowed = [
        "nifEmisor", "razonSocial", "domicilioFiscal", "softwareName",
        "softwareVersion", "softwareId", "installationNumber",
        "verifactuOnlyUse", "multiTaxpayerUse", "multipleTaxpayersIndicator",
        "fechaInicioVerifactu", "series",
    ];
    if (Object.keys(raw).some((key) => !allowed.includes(key))) {
        throw fiscalConfigError("FISCAL_ISSUER_CONFIG_FIELDS_INVALID", traceId);
    }
    const nifEmisor = typeof raw.nifEmisor === "string" ? raw.nifEmisor.trim().toUpperCase() : "";
    const razonSocial = typeof raw.razonSocial === "string" ? raw.razonSocial.trim() : "";
    const domicilioFiscal = typeof raw.domicilioFiscal === "string" ? raw.domicilioFiscal.trim() : "";
    const softwareName = typeof raw.softwareName === "string" ? raw.softwareName.trim() : "";
    const softwareVersion = typeof raw.softwareVersion === "string" ? raw.softwareVersion.trim() : "";
    const softwareId = typeof raw.softwareId === "string" ? raw.softwareId.trim().toUpperCase() : "";
    const installationNumber = typeof raw.installationNumber === "string" ? raw.installationNumber.trim() : "";
    if (!isValidNifOrEuVat(nifEmisor) || nifEmisor.length !== 9 || !razonSocial || razonSocial.length > 120 ||
        !domicilioFiscal || domicilioFiscal.length > 300 || !softwareName || softwareName.length > 30 ||
        !softwareVersion || softwareVersion.length > 50 || !/^[A-Z0-9]{2}$/.test(softwareId) ||
        !installationNumber || installationNumber.length > 100) {
        throw fiscalConfigError("FISCAL_ISSUER_CONFIG_INCOMPLETE", traceId);
    }
    if (typeof raw.verifactuOnlyUse !== "boolean" ||
        typeof raw.multiTaxpayerUse !== "boolean" ||
        typeof raw.multipleTaxpayersIndicator !== "boolean") {
        throw fiscalConfigError("FISCAL_ISSUER_CONFIG_FLAGS_INVALID", traceId);
    }
    const date = typeof raw.fechaInicioVerifactu === "string" ? raw.fechaInicioVerifactu.trim() : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw fiscalConfigError("FISCAL_ISSUER_CONFIG_DATE_INVALID", traceId);
    }
    const parsedDate = new Date(date + "T00:00:00.000Z");
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
        throw fiscalConfigError("FISCAL_ISSUER_CONFIG_DATE_INVALID", traceId);
    }
    const series = raw.series;
    const allowedSeries = ["F1", "F2", "R1", "R2", "R3", "R4", "R5"];
    const declaredSeries = series && typeof series === "object" && !Array.isArray(series)
        ? Object.keys(series)
        : [];
    if (!series || typeof series !== "object" || Array.isArray(series) ||
        declaredSeries.some((key) => !allowedSeries.includes(key)) ||
        !["F1", "F2"].every((key) => typeof series[key] === "string" && series[key].trim() && series[key].trim().length <= 20) ||
        declaredSeries.some((key) => typeof series[key] !== "string" || !series[key].trim() || series[key].trim().length > 20)) {
        throw fiscalConfigError("FISCAL_ISSUER_CONFIG_SERIES_INVALID", traceId);
    }
    const normalizedSeries = Object.fromEntries(
        allowedSeries.filter((key) => Object.prototype.hasOwnProperty.call(series, key))
            .map((key) => [key, series[key].trim()])
    );
    const issuer = Object.freeze({
        source: "WIX_SECRETS_MANAGER",
        taxId: nifEmisor,
        legalName: razonSocial,
        domicilioFiscal,
    });
    const sifConfig = Object.freeze({
        source: "WIX_SECRETS_MANAGER",
        taxId: nifEmisor,
        legalName: razonSocial,
        sistemaInformaticoNombre: softwareName,
        idSistemaInformatico: softwareId,
        verifactuVersion: softwareVersion,
        numeroInstalacion: installationNumber,
        tipoUsoPosibleSoloVerifactu: raw.verifactuOnlyUse,
        tipoUsoPosibleMultiOT: raw.multiTaxpayerUse,
        indicadorMultiplesOT: raw.multipleTaxpayersIndicator,
        fechaInicioVerifactu: date,
    });
    return Object.freeze({ issuer, sifConfig, series: Object.freeze(normalizedSeries) });
}

export function createFiscalIssuerConfigReader({ readSecret = getSecretValue, now = Date.now, ttlMs = FISCAL_SYSTEM_CACHE_TTL_MS } = {}) {
    let cached = null;
    let expiresAt = 0;
    return async function getFiscalIssuerConfig(traceId) {
        const currentTime = now();
        if (cached && currentTime < expiresAt) return cached;
        let serialized;
        try {
            serialized = await readSecret(SECRETS.FISCAL_ISSUER_CONFIG);
        } catch (cause) {
            throw fiscalConfigError("FISCAL_ISSUER_SECRET_UNAVAILABLE", traceId);
        }
        let parsed;
        try {
            parsed = JSON.parse(serialized);
        } catch {
            throw fiscalConfigError("FISCAL_ISSUER_SECRET_JSON_INVALID", traceId);
        }
        const normalized = normalizeFiscalIssuerConfig(parsed, traceId);
        cached = normalized;
        expiresAt = currentTime + Math.max(0, Math.min(Number(ttlMs) || 0, 60_000));
        return normalized;
    };
}

export const getFiscalIssuerConfig = createFiscalIssuerConfigReader();
