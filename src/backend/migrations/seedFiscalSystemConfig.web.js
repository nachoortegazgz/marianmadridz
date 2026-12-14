/*
 * MODULE: backend/migrations/seedFiscalSystemConfig.web.js
 * RESPONSIBILITY: Admin-only, idempotent upsert/read of the CONFIG_SISTEMA_FISCAL
 * singleton in MapaStaff. Optional SIF metadata is validated when supplied;
 * this seeder never enables fiscal writers.
 */
import { webMethod, Permissions } from "wix-web-module";
import {
    query as dalQuery,
    insertItem as dalInsert,
    updateItem as dalUpdate,
} from "backend/dataAccess";
import { BUSINESS_COLLECTIONS, RECORD_TYPE } from "backend/internalConfig";
import { assertMapaStaffRecord, isValidNifOrEuVat } from "backend/validation";
import { createActionableError } from "backend/errors/actionableError";
import { logger } from "backend/logger";
import { makeTraceId } from "public/mmUtils";
import { requireStaffCollaboratorAccess, requireMarianManager } from "backend/security";

const MAPA_STAFF = BUSINESS_COLLECTIONS.MAPA_STAFF;
const CONFIG_ID = "CONFIG_SISTEMA_FISCAL";
const log = logger;

function _actionable(code, userMessage, technicalDetail, traceId) {
    return createActionableError({
        code,
        userMessage,
        technicalDetail,
        remediation: [
            "Revisar el registro CONFIG_SISTEMA_FISCAL en MapaStaff.",
            "Usar únicamente datos fiscales verificados por el titular o su asesoría.",
            "No habilitar los escritores fiscales hasta completar y certificar la configuración SIF.",
        ],
        contextSnapshot: { collection: MAPA_STAFF, configId: CONFIG_ID, traceId },
        retryable: false,
    });
}

const SIF_CONFIG_FIELDS = Object.freeze([
    "sistemaInformaticoNombre",
    "idSistemaInformatico",
    "verifactuVersion",
    "numeroInstalacion",
    "tipoUsoPosibleSoloVerifactu",
    "tipoUsoPosibleMultiOT",
    "indicadorMultiplesOT",
    "fechaInicioVerifactu",
]);

function _normalizeSifConfig(sifConfig, traceId) {
    if (sifConfig === undefined || sifConfig === null) return null;
    if (typeof sifConfig !== "object" || Array.isArray(sifConfig)) {
        throw _actionable(
            "FISCAL_SIF_CONFIG_INVALID",
            "La configuración SIF debe ser un objeto con todos los campos obligatorios.",
            "sifConfig must be an object.",
            traceId
        );
    }

    const unknownFields = Object.keys(sifConfig).filter((field) => !SIF_CONFIG_FIELDS.includes(field));
    const missingFields = SIF_CONFIG_FIELDS.filter((field) =>
        !Object.prototype.hasOwnProperty.call(sifConfig, field)
    );
    if (unknownFields.length || missingFields.length) {
        throw _actionable(
            "FISCAL_SIF_CONFIG_FIELDS_INVALID",
            "La configuración SIF contiene campos desconocidos o incompletos.",
            "Unknown fields: " + unknownFields.join(", ") + "; missing fields: " + missingFields.join(", "),
            traceId
        );
    }

    const normalized = {};
    for (const field of [
        "sistemaInformaticoNombre",
        "idSistemaInformatico",
        "verifactuVersion",
        "numeroInstalacion",
    ]) {
        const value = typeof sifConfig[field] === "string" ? sifConfig[field].trim() : "";
        if (!value) {
            throw _actionable(
                "FISCAL_SIF_CONFIG_FIELD_INVALID",
                "Todos los campos identificativos SIF son obligatorios.",
                field + " must be a non-empty string.",
                traceId
            );
        }
        if (field === "idSistemaInformatico" && !/^[A-Z0-9]{2}$/.test(value.toUpperCase())) {
            throw _actionable(
                "FISCAL_SIF_SOFTWARE_ID_INVALID",
                "El identificador del sistema informático debe contener exactamente dos caracteres alfanuméricos.",
                "idSistemaInformatico must match /^[A-Z0-9]{2}$/.",
                traceId
            );
        }
        normalized[field] = field === "idSistemaInformatico" ? value.toUpperCase() : value;
    }

    for (const field of [
        "tipoUsoPosibleSoloVerifactu",
        "tipoUsoPosibleMultiOT",
        "indicadorMultiplesOT",
    ]) {
        const value = sifConfig[field];
        if (typeof value === "boolean") {
            normalized[field] = value;
            continue;
        }
        if (value === 1 || value === 0) {
            normalized[field] = value === 1;
            continue;
        }
        const token = typeof value === "string" ? value.trim().toUpperCase() : "";
        if (["S", "SI", "TRUE", "1"].includes(token)) {
            normalized[field] = true;
            continue;
        }
        if (["N", "NO", "FALSE", "0"].includes(token)) {
            normalized[field] = false;
            continue;
        }
        throw _actionable(
            "FISCAL_SIF_CONFIG_FIELD_INVALID",
            "Los indicadores de uso SIF deben ser booleanos o representar S/ N.",
            field + " must be boolean or one of S, SI, TRUE, 1, N, NO, FALSE, 0.",
            traceId
        );
    }

    const date = typeof sifConfig.fechaInicioVerifactu === "string"
        ? sifConfig.fechaInicioVerifactu.trim()
        : "";
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!match) {
        throw _actionable(
            "FISCAL_SIF_CONFIG_DATE_INVALID",
            "La fecha de inicio de VeriFactu debe usar el formato AAAA-MM-DD.",
            "fechaInicioVerifactu must be a real YYYY-MM-DD date.",
            traceId
        );
    }
    const [year, month, day] = match.slice(1).map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    if (parsed.getUTCFullYear() !== year ||
        parsed.getUTCMonth() + 1 !== month ||
        parsed.getUTCDate() !== day) {
        throw _actionable(
            "FISCAL_SIF_CONFIG_DATE_INVALID",
            "La fecha de inicio de VeriFactu no es una fecha real.",
            "fechaInicioVerifactu must be a real YYYY-MM-DD date.",
            traceId
        );
    }
    normalized.fechaInicioVerifactu = date;
    return normalized;
}

function _normalizeInput(taxId, legalName, traceId) {
    const normalizedTaxId = typeof taxId === "string" ? taxId.trim().toUpperCase() : "";
    const normalizedLegalName = typeof legalName === "string" ? legalName.trim() : "";
    const normalizedTraceId = typeof traceId === "string" && traceId.trim()
        ? traceId.trim()
        : makeTraceId("seed-fiscal-config");

    if (!normalizedTaxId || !normalizedLegalName) {
        throw _actionable(
            "FISCAL_CONFIG_INPUT_REQUIRED",
            "El identificador fiscal y la razón social son obligatorios.",
            "taxId and legalName must be supplied explicitly.",
            normalizedTraceId
        );
    }
    if (!isValidNifOrEuVat(normalizedTaxId)) {
        throw _actionable(
            "FISCAL_CONFIG_INVALID_TAX_ID",
            "El identificador fiscal no supera la validación.",
            "taxId does not pass the shared NIF/NIE/CIF/VAT-UE validator.",
            normalizedTraceId
        );
    }
    return { taxId: normalizedTaxId, legalName: normalizedLegalName, traceId: normalizedTraceId };
}

function _buildConfigSistemaRecord({ taxId, legalName, traceId, productionActivationAt, sifConfig }, existing = null) {
    const now = new Date();
    const record = {
        ...(existing || {}),
        _id: CONFIG_ID,
        recordType: RECORD_TYPE.CONFIG_SISTEMA,
        taxId,
        legalName,
        thirdPartyType: null,
        schemaVersion: 1,
        traceId,
        _createdDate: existing?._createdDate || now,
        _updatedDate: now,
    };

    if (productionActivationAt !== undefined) {
        const activationDate = productionActivationAt instanceof Date
            ? productionActivationAt
            : new Date(productionActivationAt);
        if (!productionActivationAt || Number.isNaN(activationDate.getTime())) {
            throw _actionable(
                "FISCAL_CONFIG_ACTIVATION_DATE_INVALID",
                "La fecha de activación indicada no es válida.",
                "productionActivationAt must be a valid date when supplied.",
                traceId
            );
        }
        record.productionActivationAt = activationDate;
    }
    if (sifConfig) {
        Object.assign(record, sifConfig);
    }
    assertMapaStaffRecord(record);
    return record;
}

async function _readConfig(traceId) {
    const result = await dalQuery(MAPA_STAFF)
        .eq("recordType", RECORD_TYPE.CONFIG_SISTEMA)
        .limit(2)
        .consistent()
        .find();
    const items = result?.items || [];

    if (items.length > 1) {
        throw _actionable(
            "FISCAL_CONFIG_NOT_UNIQUE",
            "Hay más de una configuración fiscal de sistema.",
            "Expected one CONFIG_SISTEMA record; found " + items.length + ".",
            traceId
        );
    }
    if (items.length === 1 && items[0]._id !== CONFIG_ID) {
        throw _actionable(
            "FISCAL_CONFIG_ID_NON_CANONICAL",
            "La configuración fiscal no utiliza el identificador singleton esperado.",
            "CONFIG_SISTEMA must use _id CONFIG_SISTEMA_FISCAL.",
            traceId
        );
    }
    return items[0] || null;
}

function _toAdminDto(record) {
    if (!record) return null;
    return {
        _id: record._id,
        recordType: record.recordType,
        taxId: record.taxId || "",
        legalName: record.legalName || "",
        thirdPartyType: null,
        schemaVersion: Number(record.schemaVersion) || 1,
        traceId: record.traceId || "",
        productionActivationAt: record.productionActivationAt || null,
        sistemaInformaticoNombre: record.sistemaInformaticoNombre || "",
        idSistemaInformatico: record.idSistemaInformatico || "",
        verifactuVersion: record.verifactuVersion || "",
        numeroInstalacion: record.numeroInstalacion || "",
        tipoUsoPosibleSoloVerifactu: record.tipoUsoPosibleSoloVerifactu ?? null,
        tipoUsoPosibleMultiOT: record.tipoUsoPosibleMultiOT ?? null,
        indicadorMultiplesOT: record.indicadorMultiplesOT ?? null,
        fechaInicioVerifactu: record.fechaInicioVerifactu || null,
    };
}

export const upsertFiscalSystemConfig = webMethod(
    Permissions.SiteMember,
    async (taxId, legalName, traceId, productionActivationAt, sifConfig) => {
        const input = _normalizeInput(taxId, legalName, traceId);
        try {
            await requireStaffCollaboratorAccess(input.traceId);
            await requireMarianManager(input.traceId);
            const existing = await _readConfig(input.traceId);
            const normalizedSifConfig = _normalizeSifConfig(sifConfig, input.traceId);
            const record = _buildConfigSistemaRecord({
                ...input,
                productionActivationAt,
                sifConfig: normalizedSifConfig,
            }, existing);
            const sifUnchanged = SIF_CONFIG_FIELDS.every((field) =>
                (existing?.[field] ?? null) === (record[field] ?? null)
            );
            const unchanged = existing &&
                existing.taxId === record.taxId &&
                existing.legalName === record.legalName &&
                (existing.productionActivationAt?.getTime?.() || null) ===
                    (record.productionActivationAt?.getTime?.() || null) &&
                sifUnchanged;

            if (unchanged) {
                return { ok: true, created: false, updated: false, data: _toAdminDto(existing), traceId: input.traceId };
            }

            const saved = existing
                ? await dalUpdate(MAPA_STAFF, record)
                : await dalInsert(MAPA_STAFF, record);

            return {
                ok: true,
                created: !existing,
                updated: Boolean(existing),
                data: _toAdminDto(saved || record),
                traceId: input.traceId,
            };
        } catch (error) {
            log.error("FISCAL_CONFIG_UPSERT_FAILED", {
                traceId: input.traceId,
                code: error?.code || "FISCAL_CONFIG_UPSERT_FAILED",
                message: error?.message || "Unknown error",
            });
            if (error?.name === "ActionableError") throw error;
            throw _actionable(
                "FISCAL_CONFIG_UPSERT_FAILED",
                "No se pudo guardar la configuración fiscal.",
                error?.message || "Unknown MapaStaff upsert error.",
                input.traceId
            );
        }
    }
);

export const getFiscalSystemConfig = webMethod(
    Permissions.SiteMember,
    async (traceId) => {
        const normalizedTraceId = typeof traceId === "string" && traceId.trim()
            ? traceId.trim()
            : makeTraceId("read-fiscal-config");
        try {
            await requireStaffCollaboratorAccess(normalizedTraceId);
            await requireMarianManager(normalizedTraceId);
            const record = await _readConfig(normalizedTraceId);
            if (!record) {
                throw _actionable(
                    "FISCAL_CONFIG_MISSING",
                    "No existe la configuración fiscal del sistema.",
                    "MapaStaff has no CONFIG_SISTEMA singleton.",
                    normalizedTraceId
                );
            }
            assertMapaStaffRecord(record);
            return { ok: true, data: _toAdminDto(record), traceId: normalizedTraceId };
        } catch (error) {
            log.error("FISCAL_CONFIG_READ_FAILED", {
                traceId: normalizedTraceId,
                code: error?.code || "FISCAL_CONFIG_READ_FAILED",
                message: error?.message || "Unknown error",
            });
            if (error?.name === "ActionableError") throw error;
            throw _actionable(
                "FISCAL_CONFIG_READ_FAILED",
                "No se pudo leer la configuración fiscal.",
                error?.message || "Unknown MapaStaff read error.",
                normalizedTraceId
            );
        }
    }
);
