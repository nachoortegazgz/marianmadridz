/*
P4 OFFICIAL REFERENCE: dev.wix.com — Velo Wix Data beforeInsert API.
The hook is a CMS and Data API write boundary: validate append-only physical TPV
movements separately from fiscal invoice records.
*/
/*
=============================================================================
MODULE: backend/data.js
VERSION: v5021-TPV-PHYSICAL-LEDGER-SEPARATED
REPO: https://github.com/nachoortegazgz/marianmadridz.git
RESPONSIBILITY: Validación de esquemas CMS con rutas físicas TPV separadas
                de las validaciones fiscales de documentos.
STANDARDS: G10 ASCII Strict. Cero suppressAuth. Historical fields are read-only; persisted fields are canonical.
=============================================================================
*/

import {
    BUSINESS_COLLECTIONS,
    TPV_LEDGER_SOURCE,
    CATALOG_ENTRY_TYPE,
    CONTROL_TYPE,
    FISCAL_ROLE,
    MOVEMENT_HISTORICAL_READ_ALIASES,
    normalizeMovementKeys,
    OPERATIONAL_COLLECTIONS,
    isValidGuid,
} from "backend/internalConfig";
import { authorizeCmsDraftHook } from "backend/cmsDraftMaintenancePolicy";
import { assertCitasF2, assertCitasF2Insert, assertControlOperativo, assertCanonicalControlFields, assertRegistrosHorariosStaff, assertMapaStaffRecord, assertCajaActualRecord, assertHistoricoCierresZ, assertMovimientosCajaRequiredFields, assertTransaccionesTPVRecord, assertAccountingLedgerRecord, isValidNifOrEuVat as _isValidNifOrEuVat } from "backend/validation";
import { CONSISTENCY, getItem } from "backend/dataAccess";
import { assertAeatFiscalLedgerRecord, assertAeatFiscalOutboxInsert, assertAeatFiscalOutboxUpdate } from "backend/dataAccessPolicy";

import { logger } from "backend/logger";
import { createActionableError } from "backend/errors/actionableError";
import { readNonNegativeMinutes, parseAllowCombine, parseFiniteNumber, roundMoney } from "public/mmUtils";

const log = logger;

// =============================================================================
// HELPERS SSOT-KEYFIELD-02 (2026-10-20) — LECTURA CANONICA DE CAMPOS HISTORICOS
// =============================================================================

export function _readCanonical(item, canonicalKey, historicalKeys = []) {
    if (!item || typeof item !== "object") return undefined;
    const isPresent = (v) => v !== undefined && v !== null && v !== "";
    const direct = item[canonicalKey];
    if (isPresent(direct)) return direct;
    for (const historicalKey of historicalKeys) {
        const v = item[historicalKey];
        if (isPresent(v)) {
            log.warn("historical-field-read", {
                collection: "MovimientosCaja",
                canonicalKey,
                historicalKey,
                docId: item._id ?? null,
            });
            return v;
        }
    }
    return undefined;
}

const MOVIMIENTOS_CAJA_PHYSICAL_FIELDS = Object.freeze({
    nifEmisor: "NIFEmisor",
    nifDestinatario: "NIFDestinatario",
    irpfWithholdingRate: "IRPFWithholdingRate",
    irpfWithholdingAmount: "IRPFWithholdingAmount",
});

export function readMovementField(item, canonicalKey) {
    const aliases = MOVEMENT_HISTORICAL_READ_ALIASES[canonicalKey] || [];
    const value = _readCanonical(item, canonicalKey, aliases);
    if (value !== undefined && value !== null && value !== "") return value;
    const physicalField = MOVIMIENTOS_CAJA_PHYSICAL_FIELDS[canonicalKey];
    return physicalField && item && typeof item === "object"
        ? item[physicalField] ?? null
        : null;
}

function _normalizeMovimientosCajaPhysicalFields(item, toPhysical) {
    for (const [canonical, physical] of Object.entries(MOVIMIENTOS_CAJA_PHYSICAL_FIELDS)) {
        if (toPhysical) {
            if (item[canonical] !== undefined && item[canonical] !== null) {
                item[physical] = item[canonical];
            }
            delete item[canonical];
        } else {
            if ((item[canonical] === undefined || item[canonical] === null) &&
                item[physical] !== undefined && item[physical] !== null) {
                item[canonical] = item[physical];
            }
            delete item[physical];
        }
    }
    return item;
}

function _normalizeMovimientosCajaObjectFields(item) {
    if (Array.isArray(item.lineItems)) {
        item.lineItems = { items: item.lineItems };
    }

    const nestedFields = {};
    if ("aeatPayload" in item) {
        nestedFields.aeatPayload = item.aeatPayload;
        delete item.aeatPayload;
    }
    if ("customerEmail" in item) {
        nestedFields.customerEmail = item.customerEmail;
        delete item.customerEmail;
    }
    if (Object.keys(nestedFields).length > 0) {
        if (item.payloadFiscal == null) item.payloadFiscal = {};
        if (typeof item.payloadFiscal !== "object" || Array.isArray(item.payloadFiscal)) {
            _schemaError("payloadFiscal debe ser OBJECT en MovimientosCaja");
        }
        item.payloadFiscal = { ...item.payloadFiscal, ...nestedFields };
    }
    return item;
}

export function readInvoiceNumber(item) {
    return readMovementField(item, "numSerieFactura");
}

export function readInvoiceIssueDate(item) {
    return readMovementField(item, "fechaExpedicionFactura");
}

function _readRequiredMovementNumber(item, field) {
    const raw = readMovementField(item, field);
    const amount = parseFiniteNumber(raw) ?? Number.NaN;
    if (!Number.isFinite(amount)) {
        const error = new Error("MOVEMENT_NUMERIC_FIELD_INVALID:" + field);
        error.code = "MOVEMENT_NUMERIC_FIELD_INVALID";
        error.meta = { field, movementId: item?._id || null };
        throw error;
    }
    return amount;
}

function _readOptionalMovementNumber(item, field) {
    const raw = readMovementField(item, field);
    return raw === undefined || raw === null
        ? 0
        : _readRequiredMovementNumber(item, field);
}

export function readTotalAmount(item) {
    // Canonical total with tax; historical aliases are resolved only by readMovementField.
    return _readRequiredMovementNumber(item, "totalAmount");
}

export function readBaseAmount(item) {
    // Canonical taxable/non-taxable base; historical aliases are resolved only by readMovementField.
    return _readRequiredMovementNumber(item, "amount");
}

export function readTaxBase(item) {
    return _readRequiredMovementNumber(item, "taxBase");
}

export function readTaxAmount(item) {
    return _readRequiredMovementNumber(item, "taxAmount");
}

export function readInvoiceType(item) {
    return _safeTrim(readMovementField(item, "tipoFactura")).toUpperCase();
}

export function readIssuerTaxId(item) {
    return _safeTrim(readMovementField(item, "nifEmisor"));
}

export function readRecipientTaxId(item) {
    return _safeTrim(readMovementField(item, "nifDestinatario"));
}

// MATRIZ v15 (MovimientosCaja): la huella canonica del dominio caja/fiscal es
// "hash"; "recordHash" es alias historico tolerado SOLO via contrato unico
// (MOVEMENT_HISTORICAL_READ_ALIASES). Nadie debe volver a acceder a item.recordHash
// ni item.hash directamente en el ledger.
export function readMovementHash(item) {
    return _safeTrim(readMovementField(item, "hash") ?? "");
}

/**
 * Normalize a CMS DATETIME field at the data-hook boundary.
 * Wix Data stores date-time values as Date objects; accepting ISO strings
 * from older callers without conversion can persist the wrong CMS type.
 * Missing optional fields remain untouched; invalid supplied values fail fast.
 */
function _normalizeCmsDateTime(item, fieldName) {
    if (!item || typeof item !== "object") return item;
    const value = item[fieldName];
    if (value === undefined || value === null || value === "") return item;

    let dateValue = value;
    if (value && typeof value === "object" && !(value instanceof Date) && value.$date) {
        dateValue = value.$date;
    }
    const normalized = dateValue instanceof Date ? dateValue : new Date(dateValue);
    if (!(normalized instanceof Date) || Number.isNaN(normalized.getTime())) {
        _schemaError(`${fieldName} debe ser una fecha/hora válida (DATETIME)`);
    }
    item[fieldName] = normalized;
    return item;
}

function _normalizeCmsDateTimes(item, fieldNames) {
    for (const fieldName of fieldNames) _normalizeCmsDateTime(item, fieldName);
    return item;
}

export function readRecipientLegalName(item) {
    return _safeTrim(readMovementField(item, "recipientLegalName"));
}

export function readOperationDate(item) {
    return readMovementField(item, "fechaOperacion");
}

export function readRecordTimestamp(item) {
    return readMovementField(item, "recordTimestamp");
}

export function readSurchargeAmount(item) {
    return _readOptionalMovementNumber(item, "surchargeAmount");
}

export function readFiscalPayload(item) {
    return readMovementField(item, "payloadFiscal");
}

export function readBreakdown(item) {
    return readMovementField(item, "desgloseDetallado");
}

// =============================================================================
// CONSTANTES
// =============================================================================



const LEDGER_SCHEMA_VERSION_AEAT = "LEDGER_V5_FISCAL";

const VALID_ITEM_NATURES = new Set([
    "SERVICIO_PROPIO", "PRODUCTO_VENTA", "PRODUCTO_USO", "GASTO_FIJO",
    "SERVICIO", "PRODUCTO",
]);

const VALID_TAX_CODES = new Set([
    "IVA_21", "IVA_10", "IVA_4", "IVA_0",
    "IRPF_15", "IRPF_19", "EXENTO",
    "IVA",
]);

const VALID_EVENT_TYPES = new Set([
    "VENTA_LINEA", "COMPRA_LINEA", "CIERRE_Z",
    "AJUSTE", "RECTIFICATIVA",
]);

const VALID_FISCAL_ROLES = new Set(["EMISOR", "RECEPTOR"]);

// =============================================================================
// HELPERS
// =============================================================================

function _safeTrim(value) {
    if (value === null || value === undefined) return "";
    return String(value).trim();
}



function _schemaError(message) {
    throw new Error(`SCHEMA_VIOLATION: ${message}`);
}

function _fiscalError(message) {
    throw new Error(`FISCAL_VIOLATION: ${message}`);
}

function _roundItem(value) {
    const parsed = parseFiniteNumber(value);
    return parsed === null ? Number.NaN : roundMoney(parsed);
}

function _isV5Fiscal(item) {
    return _safeTrim(item?.schemaVersion) === LEDGER_SCHEMA_VERSION_AEAT;
}

function _readBreakdownBaseAndTax(item) {
    const breakdown = readBreakdown(item);
    if (breakdown === undefined || breakdown === null || breakdown === "") {
        return { hasBreakdown: false, base: null, tax: null };
    }

    let rows;
    try {
        rows = typeof breakdown === "string" ? JSON.parse(breakdown) : breakdown;
    } catch (error) {
        _schemaError("detailedBreakdown/desgloseDetallado no es JSON valido");
    }
    if (!Array.isArray(rows)) {
        _schemaError("detailedBreakdown/desgloseDetallado debe ser un array");
    }
    if (rows.length === 0) {
        return { hasBreakdown: false, base: null, tax: null };
    }

    const readBreakdownNumber = (row, fields, label) => {
        let raw;
        for (const field of fields) {
            if (row?.[field] !== undefined && row?.[field] !== null) {
                raw = row[field];
                break;
            }
        }
        const value = parseFiniteNumber(raw) ?? Number.NaN;
        if (!Number.isFinite(value)) {
            _schemaError(`detailedBreakdown ${label} ausente o invalido`);
        }
        return value;
    };

    let base = 0;
    let tax = 0;
    for (const row of rows) {
        base += readBreakdownNumber(
            row,
            ["taxableBaseOrNonSubjectAmount", "baseImponibleOImporteNoSujeto", "base"],
            "base"
        );
        tax += readBreakdownNumber(
            row,
            ["chargedTaxAmount", "cuotaRepercutida", "cuota"],
            "cuota"
        );
        if (!Number.isFinite(base) || !Number.isFinite(tax)) {
            _schemaError("detailedBreakdown contiene importes fuera de rango");
        }
    }
    return { hasBreakdown: true, base, tax };
}

function _validateF1Requirements(item) {
    if (readInvoiceType(item) !== "F1") return;
    const pf = item.fiscalPayload || item.payloadFiscal || {};
    const taxId = readRecipientTaxId(item) || _safeTrim(pf.nifDestinatario);
    const legalName = readRecipientLegalName(item) || _safeTrim(pf.nombreRazonDestinatario);
    const address = item.recipientAddress || pf.domicilioDestinatario || {};

    if (!taxId) _schemaError("Factura F1 exige recipientTaxId");
    if (!legalName) _schemaError("Factura F1 exige recipientLegalName");
    if (!address || !_safeTrim(address.cp)) _schemaError("Factura F1 exige recipientAddress con CP");
}

function _validateReverseCharge(item) {
    if (item.reverseCharge !== true) return;
    if (readTaxAmount(item) > 0) _schemaError("reverseCharge implica taxAmount = 0");
}

function _validateAjuste(item) {
    if (_safeTrim(item.eventType).toUpperCase() !== "AJUSTE") return;
    if (!_safeTrim(item.previousInvoiceId)) _schemaError("eventType=AJUSTE exige previousInvoiceId");
}

function _validateFiscalRole(item) {
    const role = _safeTrim(item.fiscalRole).toUpperCase();
    if (!role) return;
    if (!VALID_FISCAL_ROLES.has(role)) _schemaError("fiscalRole invalido (EMISOR|RECEPTOR)");
}

function _validateFiscalPayload(item) {
    if (!_isV5Fiscal(item)) return;
    const eventType = _safeTrim(item.eventType).toUpperCase();
    if (!eventType || !VALID_EVENT_TYPES.has(eventType)) _schemaError("eventType obligatorio y valido");

    if (eventType !== "CIERRE_Z") {
        if (item.thirdPartyId != null && item.thirdPartyId !== "" && !isValidGuid(item.thirdPartyId)) {
            _schemaError("thirdPartyId debe ser TEXT opaco; no se interpreta como FK");
        }
        // Contraparte/logistica: VENTA_LINEA/COMPRA_LINEA exigen al menos una
        // de las dos referencias operativas canonicas (producto del catalogo
        // o tercero de la compra), SALVO asientos sellados con hash de
        // integridad valido (cadena verificada): un asiento ya firmado y
        // cuadrado no puede reescribirse, asi que su referencia operativa se
        // audita via verificador contra el ledger, no duplicando FKs.
        // AJUSTE es un movimiento interno sin contraparte externa.
        const sealedLedgerEntry = /^[0-9a-f]{64}$/i.test(readMovementHash(item));
        if (["VENTA_LINEA", "COMPRA_LINEA"].includes(eventType)) {
            if (!sealedLedgerEntry && !isValidGuid(item.catalogId) && !isValidGuid(item.thirdPartyId)) {
                _schemaError("catalogId obligatorio (FK ServiciosCatalogo)");
            }
        } else if (eventType === "RECTIFICATIVA") {
            if (!_safeTrim(item.previousInvoiceId) && !isValidGuid(item.catalogId) && !isValidGuid(item.thirdPartyId)) {
                _schemaError("RECTIFICATIVA exige previousInvoiceId o contraparte fiscal");
            }
        }
        const hasAeatBreakdown =
            (Array.isArray(item.desgloseDetallado) && item.desgloseDetallado.length > 0) ||
            (Array.isArray(item.detailedBreakdown) && item.detailedBreakdown.length > 0);
        const hasSnapshot =
            (item.fiscalPayload && typeof item.fiscalPayload === "object") ||
            (item.payloadFiscal && typeof item.payloadFiscal === "object");
        const hasFiscalCounterparty = isValidGuid(item.thirdPartyId) || isValidGuid(item.catalogId);
        const hasIntegrityHash = /^[0-9a-f]{64}$/i.test(readMovementHash(item));
        if (!hasAeatBreakdown && !hasSnapshot && !hasFiscalCounterparty && !hasIntegrityHash) {
            _schemaError("fiscalPayload obligatorio (snapshot AEAT)");
        }
    }

    if (item.sequenceNumber !== undefined && item.sequenceNumber !== null && item.sequenceNumber !== "") {
        const sequenceNumber = Number(item.sequenceNumber);
        if (!Number.isSafeInteger(sequenceNumber) || sequenceNumber <= 0) {
            _schemaError("sequenceNumber invalido (debe ser un entero > 0)");
        }
    }

    const isInternalAdjustment = eventType === "AJUSTE";
    if (!isInternalAdjustment && !readMovementHash(item)) {
        _schemaError("hash obligatorio (cadena SHA-256)");
    }
}

// =============================================================================
// BLOQUE 1 - MOVIMIENTOS DE CAJA
// =============================================================================

export function MovimientosCaja_beforeInsert(item, context) {
    const _draft = authorizeCmsDraftHook({ collectionName: "MovimientosCaja", context, operation: "INSERT" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "MovimientosCaja", operation: "INSERT" }); return item; }

    if (!item || typeof item !== "object") return item;

    _normalizeCmsDateTimes(item, ["generationTimestamp", "recordTimestamp", "fechaEnvioAEAT"]);

    // Normalize the CMS's uppercase physical identifiers into the internal
    // domain names before validation. The final persisted item is converted
    // back to the exact CMS field IDs at the end of this hook.
    _normalizeMovimientosCajaPhysicalFields(item, false);

    const recordSource = _safeTrim(item.recordSource);
    if (recordSource === TPV_LEDGER_SOURCE) {
        normalizeMovementKeys(item);
        _normalizeMovimientosCajaObjectFields(item);
        assertMovimientosCajaRequiredFields(item);
        _normalizeMovimientosCajaPhysicalFields(item, true);
        return item;
    }

    // BLOQUE DE INTEGRIDAD (v13.0, HOOK-CAJA-01/02/05): las guardas duras de
    // trazabilidad y cadena de hash se evaluan PRIMERO, antes que cualquier
    // validacion AEAT especifica de dominio. Un registro sin traceId,
    // schemaVersion o hash es inadmitible con independencia del eventType.
    if (!_safeTrim(item.traceId)) {
        _schemaError("traceId obligatorio en el ledger fiscal (trazabilidad Ley 11/2021)");
    }
    if (!_safeTrim(item.schemaVersion)) {
        _schemaError("schemaVersion obligatorio (LEDGER_V5_FISCAL)");
    }
    // Normalize the historical recordHash input before checking the
    // canonical hash. This promotion is explicit and destructive: new stored
    // MovimientosCaja records must contain hash, never recordHash.
    normalizeMovementKeys(item);
    const ledgerHash = readMovementHash(item);
    if (!ledgerHash) {
        _schemaError("hash obligatorio (cadena SHA-256 de integridad del asiento)");
    }

    const taxId = readRecipientTaxId(item);
    if (taxId && !_isValidNifOrEuVat(taxId)) {
        _schemaError("nifDestinatario no tiene formato valido (espanol o VAT UE)");
    }

    let breakdown;
    let finalBase;
    let finalTax;
    let withholding;
    let surcharge;
    let total;
    try {
        breakdown = _readBreakdownBaseAndTax(item);
        finalBase = breakdown.hasBreakdown ? breakdown.base : readTaxBase(item);
        finalTax = breakdown.hasBreakdown ? breakdown.tax : readTaxAmount(item);
        withholding = _readOptionalMovementNumber(item, "irpfWithholdingAmount");
        surcharge = readSurchargeAmount(item);
        total = readTotalAmount(item);
    } catch (error) {
        if (error?.code === "MOVEMENT_NUMERIC_FIELD_INVALID") {
            _schemaError(error.message);
        }
        throw error;
    }

    if (finalBase !== 0 || finalTax !== 0 || withholding !== 0 || surcharge !== 0) {
        const role = _safeTrim(item.fiscalRole).toUpperCase() || FISCAL_ROLE.EMISOR;
        const withholdingFactor = role === FISCAL_ROLE.RECEPTOR ? 1 : -1;
        const expected = _roundItem(finalBase + finalTax + surcharge + withholdingFactor * withholding);
        const diff = Math.abs(expected - total);
        if (diff > 0.02) {
            _schemaError(
                `Cuadre fiscal invalido (rol ${role}): base ${finalBase} + cuota ${finalTax} + recargo ${surcharge} ${withholdingFactor > 0 ? "+" : "-"} retencion ${withholding} = ${expected.toFixed(2)}, total ${total.toFixed(2)}`
            );
        }
    }

    _validateF1Requirements(item);
    _validateReverseCharge(item);
    _validateAjuste(item);
    _validateFiscalRole(item);
    _validateFiscalPayload(item);

    if (breakdown.hasBreakdown) {
        if (Math.abs(_roundItem(breakdown.base) - finalBase) > 0.02) {
            _schemaError(`desgloseDetallado.base (${breakdown.base}) no cuadra con cabecera (${finalBase})`);
        }
        if (Math.abs(_roundItem(breakdown.tax) - finalTax) > 0.02) {
            _schemaError(`desgloseDetallado.cuota (${breakdown.tax}) no cuadra con cabecera (${finalTax})`);
        }
    }

    if (item.catalogId) {
        const payloadRegimeKey = _safeTrim(readFiscalPayload(item)?.claveRegimen);
        const itemRegimeKey = _safeTrim(item.claveRegimen);
        if (payloadRegimeKey && itemRegimeKey && payloadRegimeKey !== itemRegimeKey) {
            _schemaError("claveRegimen no coincide con payloadFiscal.claveRegimen");
        }
    }

    _normalizeMovimientosCajaObjectFields(item);
    assertMovimientosCajaRequiredFields(item);
    _normalizeMovimientosCajaPhysicalFields(item, true);
    return item;
}

export function MovimientosCaja_beforeUpdate(item, context) {
    const _draft = authorizeCmsDraftHook({ collectionName: "MovimientosCaja", context, operation: "UPDATE" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "MovimientosCaja", operation: "UPDATE" }); return item; }

    throw createActionableError({
        code: "MOVIMIENTOS_CAJA_APPEND_ONLY",
        userMessage: "No se puede modificar un movimiento de caja.",
        technicalDetail: "MovimientosCaja es un ledger append-only.",
        remediation: [
            "Registrar una devolución o ajuste compensatorio.",
            "Usar el flujo TPV correspondiente.",
            "Conservar el registro histórico original.",
        ],
        contextSnapshot: {
            collection: BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
            operation: "UPDATE",
            recordId: _safeTrim(item?._id) || null,
        },
        retryable: false,
    });
}

export function MovimientosCaja_beforeRemove(item, context) {
    const _draft = authorizeCmsDraftHook({ collectionName: "MovimientosCaja", context, operation: "REMOVE" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "MovimientosCaja", operation: "REMOVE" }); return undefined; }

    throw createActionableError({
        code: "MOVIMIENTOS_CAJA_APPEND_ONLY",
        userMessage: "No se puede borrar un movimiento de caja.",
        technicalDetail: "MovimientosCaja es un ledger append-only.",
        remediation: [
            "Registrar una devolución o ajuste compensatorio.",
            "Usar el flujo TPV correspondiente.",
            "Conservar el registro histórico original.",
        ],
        contextSnapshot: {
            collection: BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA,
            operation: "REMOVE",
        },
        retryable: false,
    });
}

export function LibroAsientosContablesDetalle_beforeInsert(item, context) {
    const _draft = authorizeCmsDraftHook({ collectionName: "LibroAsientosContablesDetalle", context, operation: "INSERT" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "LibroAsientosContablesDetalle", operation: "INSERT" }); return item; }

    if (!item || typeof item !== "object" || Array.isArray(item)) {
        _schemaError("LibroAsientosContablesDetalle item invalido");
    }
    _normalizeCmsDateTime(item, "recordTimestamp");
    assertAccountingLedgerRecord(item);
    return item;
}

export function LibroAsientosContablesDetalle_beforeUpdate(item, context) {
    const _draft = authorizeCmsDraftHook({ collectionName: "LibroAsientosContablesDetalle", context, operation: "UPDATE" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "LibroAsientosContablesDetalle", operation: "UPDATE" }); return item; }

    throw createActionableError({
        code: "ACCOUNTING_LEDGER_APPEND_ONLY",
        userMessage: "No se puede modificar un asiento contable.",
        technicalDetail: "El libro contable es append-only.",
        remediation: [
            "Registrar una rectificación formal.",
            "No modificar el asiento original.",
            "Consultar el traceId en los registros técnicos.",
        ],
        contextSnapshot: {
            operation: "UPDATE",
            recordId: _safeTrim(item?._id) || null,
        },
        retryable: false,
    });
}

export function LibroAsientosContablesDetalle_beforeRemove(item, context) {
    const _draft = authorizeCmsDraftHook({ collectionName: "LibroAsientosContablesDetalle", context, operation: "REMOVE" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "LibroAsientosContablesDetalle", operation: "REMOVE" }); return undefined; }

    throw createActionableError({
        code: "ACCOUNTING_LEDGER_APPEND_ONLY",
        userMessage: "No se puede borrar un asiento contable.",
        technicalDetail: "El libro contable es append-only.",
        remediation: [
            "Registrar una rectificación formal.",
            "No modificar el asiento original.",
            "Consultar el traceId en los registros técnicos.",
        ],
        contextSnapshot: {
            operation: "REMOVE",
        },
        retryable: false,
    });
}

// =============================================================================
// BLOQUE 2 - CIERRES Z
// =============================================================================

export function HistoricoCierresZ_beforeInsert(item, context) {
    const _draft = authorizeCmsDraftHook({ collectionName: "HistoricoCierresZ", context, operation: "INSERT" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "HistoricoCierresZ", operation: "INSERT" }); return item; }

    if (!item || typeof item !== "object") return item;
    _normalizeCmsDateTimes(item, ["closedAt", "verifiedAt", "sentAt"]);
    assertHistoricoCierresZ(item);
    return item;
}

// Wix Data beforeUpdate hook: https://dev.wix.com/docs/velo/apis/wix-data/hooks/before-update
export function HistoricoCierresZ_beforeUpdate(item, context) {
    const _draft = authorizeCmsDraftHook({ collectionName: "HistoricoCierresZ", context, operation: "UPDATE" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "HistoricoCierresZ", operation: "UPDATE" }); return item; }

    throw createActionableError({
        code: "HISTORICO_CIERRES_Z_APPEND_ONLY",
        userMessage: "Los cierres Z históricos son append-only y no se pueden modificar.",
        technicalDetail: "HistoricoCierresZ es un registro de cierre append-only.",
        remediation: [
            "Conservar el cierre original y su evidencia.",
            "Registrar cualquier corrección mediante un asiento o evento rectificativo trazable.",
            "No alterar importes, firma ni fecha del cierre original.",
        ],
        contextSnapshot: {
            collection: BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z,
            operation: "UPDATE",
            recordId: _safeTrim(item?._id) || null,
        },
        retryable: false,
    });
}

export function HistoricoCierresZ_beforeRemove(item, context) {
    const _draft = authorizeCmsDraftHook({ collectionName: "HistoricoCierresZ", context, operation: "REMOVE" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "HistoricoCierresZ", operation: "REMOVE" }); return undefined; }

    throw createActionableError({
        code: "HISTORICO_CIERRES_Z_APPEND_ONLY",
        userMessage: "Los cierres Z históricos son append-only y no se pueden borrar.",
        technicalDetail: "HistoricoCierresZ conserva la evidencia de cierre y su cadena de auditoría.",
        remediation: [
            "Conservar el cierre original y su evidencia.",
            "Registrar cualquier corrección mediante un asiento o evento rectificativo trazable.",
            "No eliminar ni reconstruir el cierre histórico.",
        ],
        contextSnapshot: {
            collection: BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z,
            operation: "REMOVE",
        },
        retryable: false,
    });
}

// =============================================================================
// BLOQUE 3 - REGISTROS HORARIOS
// =============================================================================

export function RegistrosHorariosStaff_beforeInsert(item, context) {
    const _draft = authorizeCmsDraftHook({ collectionName: "RegistrosHorariosStaff", context, operation: "INSERT" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "RegistrosHorariosStaff", operation: "INSERT" }); return item; }

    if (!item || typeof item !== "object") return item;
    _normalizeCmsDateTimes(item, ["recordedAt", "recordedTime"]);
    assertRegistrosHorariosStaff(item);
    return item;
}

export function RegistrosHorariosStaff_beforeUpdate(item, context) {
    const _draft = authorizeCmsDraftHook({ collectionName: "RegistrosHorariosStaff", context, operation: "UPDATE" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "RegistrosHorariosStaff", operation: "UPDATE" }); return item; }

    throw createActionableError({
        code: "STAFF_TIME_LEDGER_APPEND_ONLY",
        userMessage: "Los registros horarios son append-only y no se pueden modificar.",
        technicalDetail: "RegistrosHorariosStaff es un ledger laboral append-only.",
        remediation: [
            "Registrar una rectificación horaria trazable.",
            "Conservar el registro original y su firma.",
            "No sobrescribir la evidencia de jornada.",
        ],
        contextSnapshot: {
            collection: BUSINESS_COLLECTIONS.REGISTROS_HORARIOS_STAFF,
            operation: "UPDATE",
            recordId: _safeTrim(item?._id) || null,
        },
        retryable: false,
    });
}

export function RegistrosHorariosStaff_beforeRemove(item, context) {
    const _draft = authorizeCmsDraftHook({ collectionName: "RegistrosHorariosStaff", context, operation: "REMOVE" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "RegistrosHorariosStaff", operation: "REMOVE" }); return undefined; }

    throw createActionableError({
        code: "STAFF_TIME_LEDGER_APPEND_ONLY",
        userMessage: "Los registros horarios son append-only y no se pueden borrar.",
        technicalDetail: "RegistrosHorariosStaff conserva la evidencia laboral de jornada.",
        remediation: [
            "Registrar una rectificación horaria trazable.",
            "Conservar el registro original y su firma.",
            "No sobrescribir ni eliminar la evidencia de jornada.",
        ],
        contextSnapshot: {
            collection: BUSINESS_COLLECTIONS.REGISTROS_HORARIOS_STAFF,
            operation: "REMOVE",
        },
        retryable: false,
    });
}

// =============================================================================
// BLOQUE 4 - CAJA ACTUAL
// =============================================================================

function _normalizeCajaSequenceCounters(item) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
        return item;
    }

    const value = item.sequenceCounters;
    if (value === undefined || value === null) {
        return item;
    }

    let parsed = value;
    if (typeof value === "string") {
        try {
            parsed = JSON.parse(value);
        } catch {
            _schemaError("CajaActual.sequenceCounters debe ser un objeto JSON valido");
        }
    }

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        _schemaError("CajaActual.sequenceCounters debe ser un objeto JSON valido");
    }

    item.sequenceCounters = parsed;
    return item;
}

function _clearStaleCajaClosedAt(item) {
    if (_safeTrim(item?.cashRegisterStatus).toUpperCase() !== "ABIERTA" ||
        !item?.openedAt || !item?.closedAt) return item;
    const openedAt = item.openedAt instanceof Date ? item.openedAt : new Date(item.openedAt);
    const closedAt = item.closedAt instanceof Date ? item.closedAt : new Date(item.closedAt);
    if (!Number.isNaN(openedAt.getTime()) &&
        !Number.isNaN(closedAt.getTime()) &&
        closedAt.getTime() < openedAt.getTime()) {
        item.closedAt = null;
    }
    return item;
}

export function CajaActual_beforeInsert(item) {
    if (!item || typeof item !== "object") return item;
    _normalizeCmsDateTimes(item, ["openedAt", "closedAt", "lastMovementAt"]);
    _normalizeCajaSequenceCounters(item);
    _clearStaleCajaClosedAt(item);
    assertCajaActualRecord(item);
    const key = _safeTrim(item.singletonKey || item._id);
    if (key !== "CAJA_PRINCIPAL") {
        _schemaError("CajaActual es SINGLE_ITEM: solo admite el singleton 'CAJA_PRINCIPAL'");
    }
    return item;
}

export async function CajaActual_beforeUpdate(item) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
        _schemaError("CajaActual beforeUpdate requiere un item valido");
    }
    const itemId = _safeTrim(item._id);
    if (!itemId) _schemaError("CajaActual beforeUpdate requiere _id para recuperar el estado previo");

    // Wix UpdateHookContext documents collectionName, userId and userRole;
    // it does not provide context.original. Read the persisted item directly.
    const persisted = await getItem(
        BUSINESS_COLLECTIONS.CAJA_ACTUAL,
        itemId,
        CONSISTENCY.STRONG
    );
    if (!persisted || String(persisted._id || "") !== itemId) {
        _schemaError("CajaActual beforeUpdate no pudo recuperar el estado previo");
    }

    _normalizeCmsDateTimes(item, ["openedAt", "closedAt", "lastMovementAt"]);
    const previous = { ...persisted };
    _normalizeCajaSequenceCounters(previous);
    _normalizeCajaSequenceCounters(item);
    if (item.sequenceCounters === undefined && typeof persisted.sequenceCounters === "string") {
        item.sequenceCounters = previous.sequenceCounters;
    }
    const merged = { ...previous, ...item };
    _clearStaleCajaClosedAt(merged);
    if (merged.closedAt === null && _safeTrim(merged.cashRegisterStatus).toUpperCase() === "ABIERTA") {
        item.closedAt = null;
    }
    assertCajaActualRecord(merged);
    const prevSeq = { ...(previous?.sequenceCounters || {}) };
    const nextSeq = { ...((item?.sequenceCounters ?? previous?.sequenceCounters) || {}) };

    // The single CajaActual principal stores both fiscal counters and
    // projection idempotency metadata; keep appliedMovementIds independent.
    delete prevSeq.appliedMovementIds;
    delete nextSeq.appliedMovementIds;

    if (
        JSON.stringify(prevSeq) !== JSON.stringify(nextSeq) &&
        _safeTrim(item?.singletonKey) !== "CAJA_PRINCIPAL"
    ) {
        log.warn("CajaActual_beforeUpdate: sequenceCounters modified outside CAJA_PRINCIPAL", { _id: item?._id });
    }
    return item;
}

export function CajaActual_beforeRemove() {
    throw createActionableError({
        code: "CMS_DELETE_PROHIBITED",
        userMessage: "No está permitido borrar registros.",
        technicalDetail: "CajaActual is a required operational singleton.",
        remediation: [
            "Conservar el singleton y actualizar su estado mediante el flujo de caja.",
            "No crear un segundo singleton.",
            "Registrar cualquier corrección mediante una actualización trazable.",
        ],
        contextSnapshot: { collection: BUSINESS_COLLECTIONS.CAJA_ACTUAL, operation: "REMOVE" },
        retryable: false,
    });
}

// =============================================================================
// BLOQUE 5 - SERVICIOS CATALOGO
// =============================================================================

export function ServiciosCatalogo_beforeInsert(item) {
    return _validateServiciosCatalogoSchema(item);
}

export function ServiciosCatalogo_beforeUpdate(item) {
    return _validateServiciosCatalogoSchema(item);
}

function _validateServiciosCatalogoSchema(item = {}) {
    // Normalize historical caller aliases into the physical CMS keys and remove
    // the aliases before the document reaches Wix Data.
    if (!item.itemNature && item.naturalezaItem) item.itemNature = item.naturalezaItem;
    if (!item.codigoImpuesto && item.taxCode) item.codigoImpuesto = item.taxCode;
    delete item.naturalezaItem;
    delete item.taxCode;

    const serviceReference = _safeTrim(item.serviceId);
    const pricingPlanReference = _safeTrim(item.pricingPlanId);
    let catalogEntryType = _safeTrim(item.catalogEntryType).toUpperCase();
    if (!catalogEntryType) {
        if (serviceReference && isValidGuid(serviceReference) && !pricingPlanReference) {
            catalogEntryType = CATALOG_ENTRY_TYPE.SERVICE;
        } else if (!serviceReference && pricingPlanReference && isValidGuid(pricingPlanReference)) {
            catalogEntryType = CATALOG_ENTRY_TYPE.PRICING_PLAN;
        } else {
            _schemaError("catalogEntryType no se puede inferir sin una identidad unica de servicio o plan");
        }
        item.catalogEntryType = catalogEntryType;
    } else {
        item.catalogEntryType = catalogEntryType;
    }
    if (!Object.values(CATALOG_ENTRY_TYPE).includes(catalogEntryType)) {
        _schemaError("catalogEntryType invalido");
    }
    if (catalogEntryType === CATALOG_ENTRY_TYPE.SERVICE &&
        (!isValidGuid(serviceReference) || pricingPlanReference)) {
        _schemaError("SERVICE requiere serviceId GUID y no admite pricingPlanId");
    }
    if (catalogEntryType === CATALOG_ENTRY_TYPE.PRICING_PLAN &&
        (!isValidGuid(pricingPlanReference) || serviceReference)) {
        _schemaError("PRICING_PLAN requiere pricingPlanId GUID y no admite serviceId");
    }

    const serviceId = _safeTrim(item.serviceId || item._id);
    const linkedPhases = _safeTrim(item.linkedPhases);
    const isServiceCatalogEntry = catalogEntryType === CATALOG_ENTRY_TYPE.SERVICE;
    const allowCombine = isServiceCatalogEntry ? parseAllowCombine(item.allowCombine) : false;

    if (isServiceCatalogEntry && allowCombine === null) {
        _schemaError("allowCombine debe ser booleano true/false o el texto true");
    }
    if (isServiceCatalogEntry) item.allowCombine = allowCombine;

    if (item.serviceId && !isValidGuid(item.serviceId)) _schemaError("serviceId debe ser un GUID valido");
    if (isServiceCatalogEntry && allowCombine && !linkedPhases) _schemaError("Servicio dual requiere linkedPhases");
    if (linkedPhases && !isValidGuid(linkedPhases)) _schemaError("linkedPhases debe ser un GUID valido");
    if (linkedPhases && linkedPhases === serviceId) _schemaError("linkedPhases no puede referenciar al propio servicio");

    const itemNature = _safeTrim(item.itemNature).toUpperCase();
    if (itemNature && !VALID_ITEM_NATURES.has(itemNature)) _schemaError("itemNature invalido");

    const taxCode = _safeTrim(item.codigoImpuesto).toUpperCase();
    if (taxCode && !VALID_TAX_CODES.has(taxCode)) _schemaError("codigoImpuesto invalido");

    if (isServiceCatalogEntry) {
        const phase1Duration = readNonNegativeMinutes(item.phase1Duration);
        if (phase1Duration === null) {
            _schemaError("phase1Duration debe ser explicito y no negativo");
        }
        item.phase1Duration = phase1Duration;

        if (allowCombine) {
            const exposureDuration = readNonNegativeMinutes(item.exposureDuration);
            const phase2Duration = readNonNegativeMinutes(item.phase2Duration);
            const totalDuration = readNonNegativeMinutes(item.totalDuration);
            if (exposureDuration === null || phase2Duration === null || totalDuration === null) {
                _schemaError("Servicio dual requiere phase1Duration, exposureDuration explicito, phase2Duration y totalDuration explicitos y no negativos");
            }
            const expectedDuration = phase1Duration + exposureDuration + phase2Duration;
            if (totalDuration !== expectedDuration) {
                _schemaError(
                    `totalDuration (${totalDuration}) debe coincidir exactamente con la suma de fases (${expectedDuration})`
                );
            }
            item.exposureDuration = exposureDuration;
            item.phase2Duration = phase2Duration;
            item.totalDuration = totalDuration;
        } else {
            const hasTotalDuration =
                item.totalDuration !== undefined &&
                item.totalDuration !== null &&
                item.totalDuration !== "";
            const storedTotalDuration = hasTotalDuration
                ? readNonNegativeMinutes(item.totalDuration)
                : null;
            if (hasTotalDuration && storedTotalDuration === null) {
                _schemaError("totalDuration debe ser numerico finito no negativo");
            }
            if (storedTotalDuration !== null && storedTotalDuration > 0 && storedTotalDuration !== phase1Duration) {
                _schemaError("totalDuration de un servicio simple debe coincidir con phase1Duration");
            }
            item.totalDuration = phase1Duration;
            delete item.exposureDuration;
            delete item.phase2Duration;
        }
    }
    return item;
}

// =============================================================================
// MapaStaff is the live discriminated master for STAFF, TERCERO, GESTORIA and CONFIG_SISTEMA.
export function MapaStaff_beforeInsert(item) {
    if (!item || typeof item !== "object") return item;
    const recordType = _safeTrim(item.recordType).toUpperCase();
    if (recordType === "CONFIG_SISTEMA") return _applyConfigSistemaRules(item);
    assertMapaStaffRecord(item);
    return item;
}

export function MapaStaff_beforeUpdate(item) {
    if (!item || typeof item !== "object") return item;
    const recordType = _safeTrim(item.recordType).toUpperCase();
    if (recordType === "CONFIG_SISTEMA") return _applyConfigSistemaRules(item);
    assertMapaStaffRecord(item, { partial: true });
    return item;
}

export function MapaStaff_beforeRemove() {
    throw createActionableError({
        code: "CMS_DELETE_PROHIBITED",
        userMessage: "No está permitido borrar registros.",
        technicalDetail: "MapaStaff identity and fiscal configuration records are retained.",
        remediation: [
            "Actualizar el registro existente mediante el flujo autorizado.",
            "Conservar la identidad y trazabilidad previas.",
            "Añadir un nuevo registro cuando la operación represente una nueva entidad.",
        ],
        contextSnapshot: { collection: BUSINESS_COLLECTIONS.MAPA_STAFF, operation: "REMOVE" },
        retryable: false,
    });
}

const MAPA_STAFF_CONFIG_FORBIDDEN_FIELDS = [
    "producerTaxId", "producerLegalName", "computerSystemId",
    "installationNumber", "possibleUseMultiOT", "possibleUseOnlyVerifactu",
    "multipleOTIndicator", "verifactuStartDate", "nifProductor",
    "nombreRazonProductor", "idSistemaInformatico", "sistemaInformaticoNombre",
    "numeroInstalacion", "tipoUsoPosibleSoloVerifactu", "bookingsResourceId",
    "resourceIdBookings", "memberId", "registrationTraceId",
];

function _applyConfigSistemaRules(item) {
    for (const field of MAPA_STAFF_CONFIG_FORBIDDEN_FIELDS) {
        if (item[field] !== undefined && item[field] !== null) {
            _schemaError(`Campo "${field}" no permitido en MapaStaff CONFIG_SISTEMA`);
        }
    }
    if (!item._id) item._id = "CONFIG_SISTEMA_FISCAL";
    if (_safeTrim(item._id) !== "CONFIG_SISTEMA_FISCAL") {
        _schemaError("CONFIG_SISTEMA debe usar el ID singleton CONFIG_SISTEMA_FISCAL");
    }
    if (item.taxId != null) item.taxId = _safeTrim(item.taxId);
    if (item.thirdPartyType != null) item.thirdPartyType = _safeTrim(item.thirdPartyType);
    if (item.fechaInicioVerifactu != null && item.fechaInicioVerifactu !== "") {
        const value = item.fechaInicioVerifactu instanceof Date
            ? item.fechaInicioVerifactu.toISOString().slice(0, 10)
            : _safeTrim(item.fechaInicioVerifactu);
        if (!value) _schemaError("fechaInicioVerifactu no puede contener solo espacios");
        item.fechaInicioVerifactu = value;
    }
    assertMapaStaffRecord(item);
    return item;
}

// BLOQUE 7 - CONTROL OPERATIVO (ADR-05, SSOT v13.0)
// =============================================================================

// WEBHOOK_EVENT is an immutable audit record. DISPLAY_TOKEN is an ephemeral
// bearer credential and must be atomically removable for one-use consumption.

/**
 * Reads only the canonical structured payload. Retired fields are rejected
 * at the CMS write boundary and are not interpreted here.
 */
export function readControlPayload(doc) {
    if (!doc || typeof doc !== "object") return {};
    return doc.payload && typeof doc.payload === "object" && !Array.isArray(doc.payload)
        ? doc.payload
        : {};
}

function _assertTpvFiscalOptionalFields(item) {
    if (item.confirmedAt !== undefined && item.confirmedAt !== null) {
        const date = item.confirmedAt instanceof Date ? item.confirmedAt : new Date(item.confirmedAt);
        if (Number.isNaN(date.getTime())) _schemaError("TPV_CONFIRMED_AT_INVALID");
        item.confirmedAt = date;
    }
    if (item.fiscalRecipient !== undefined && item.fiscalRecipient !== null) {
        const recipient = item.fiscalRecipient;
        if (!recipient || typeof recipient !== "object" || Array.isArray(recipient) ||
            typeof recipient.taxId !== "string" || !recipient.taxId.trim() ||
            typeof recipient.legalName !== "string" || !recipient.legalName.trim() ||
            !_isValidNifOrEuVat(recipient.taxId.trim())) {
            _schemaError("TPV_FISCAL_RECIPIENT_INVALID");
        }
        item.fiscalRecipient = { taxId: recipient.taxId.trim().toUpperCase(), legalName: recipient.legalName.trim() };
    }
}

export function TransaccionesTPV_beforeInsert(item) {
    const normalized = { ...item };
    _assertTpvFiscalOptionalFields(normalized);
    try {
        assertTransaccionesTPVRecord(normalized);
        return normalized;
    } catch (error) {
        _schemaError(error?.message || "TPV_COMMERCIAL_RECORD_INVALID");
    }
}

const TPV_TRANSACTION_IMMUTABLE_FIELDS = Object.freeze([
    "_id", "sessionId", "customerContactId", "lineas",
    "subtotalNeto", "subtotalNetoMinor", "impuestosTotal", "impuestosTotalMinor",
    "totalVenta", "totalVentaMinor", "operatorId", "operatorResourceId",
    "createdAt", "sourceType", "recordTimestamp", "requestFingerprint", "fiscalRecipient",
    "currency", "traceId",
]);

const TPV_TRANSACTION_MUTABLE_FIELDS = new Set([
    "orderId", "orderPaymentStatus", "paymentSelection", "medioPago",
    "status", "requiresReconciliation", "draftOrderReason", "cancelledAt", "confirmedAt",
    "_updatedDate", "updatedAt",
]);

function _serializeTpvImmutableValue(value) {
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) return value.map(_serializeTpvImmutableValue);
    if (value && typeof value === "object") {
        return Object.keys(value).sort().reduce((result, key) => {
            result[key] = _serializeTpvImmutableValue(value[key]);
            return result;
        }, {});
    }
    return value;
}

function _assertTpvPaymentSelectionTransition(previous, next, saleStatus) {
    if (!Array.isArray(previous) || !Array.isArray(next) ||
        next.length < previous.length || next.length > previous.length + 1) {
        _schemaError("TPV_PAYMENT_SELECTION_APPEND_ONLY");
    }
    const immutableKeys = ["medioPago", "importe", "importeCambio", "importeAplicado", "externalReference", "externalPaymentConfirmed"];
    const mutableKeys = new Set([
        "paymentIntentId", "createdDate", "amountMinor", "confirmed", "writeStatus",
        "paymentId", "paymentStatus", "orderPaymentStatus", "ledgerMovementId",
    ]);
    const writeTransitions = {
        NOT_STARTED: new Set(["NOT_STARTED", "STARTED", "UNKNOWN"]),
        STARTED: new Set(["STARTED", "CONFIRMED", "UNKNOWN"]),
        UNKNOWN: new Set(["UNKNOWN", "STARTED", "CONFIRMED"]),
        CONFIRMED: new Set(["CONFIRMED"]),
    };
    for (let index = 0; index < previous.length; index += 1) {
        const before = previous[index] || {};
        const after = next[index] || {};
        for (const key of immutableKeys) {
            if (JSON.stringify(_serializeTpvImmutableValue(before[key])) !==
                JSON.stringify(_serializeTpvImmutableValue(after[key]))) {
                _schemaError("TPV_PAYMENT_SELECTION_IMMUTABLE");
            }
        }
        for (const key of Object.keys(after)) {
            if (!Object.prototype.hasOwnProperty.call(before, key) && !mutableKeys.has(key)) {
                _schemaError("TPV_PAYMENT_SELECTION_FIELD_NOT_ALLOWED");
            }
        }
        for (const key of Object.keys(before)) {
            const hasAfter = Object.prototype.hasOwnProperty.call(after, key);
            if (!hasAfter && (!mutableKeys.has(key) || before[key] != null)) {
                _schemaError("TPV_PAYMENT_SELECTION_IMMUTABLE");
            }
            if (mutableKeys.has(key) && hasAfter) {
                if (["paymentIntentId", "paymentId", "ledgerMovementId", "createdDate", "amountMinor"].includes(key) &&
                    before[key] != null && JSON.stringify(_serializeTpvImmutableValue(before[key])) !==
                    JSON.stringify(_serializeTpvImmutableValue(after[key]))) {
                    _schemaError("TPV_PAYMENT_" + key.toUpperCase() + "_IMMUTABLE");
                }
                if (key === "confirmed" && before[key] === true && after[key] !== true) {
                    _schemaError("TPV_PAYMENT_CONFIRMATION_CANNOT_REVERT");
                }
                if (key === "writeStatus") {
                    const beforeStatus = String(before[key] || "NOT_STARTED").toUpperCase();
                    const afterStatus = String(after[key] || "NOT_STARTED").toUpperCase();
                    if (!writeTransitions[beforeStatus]?.has(afterStatus)) {
                        _schemaError("TPV_PAYMENT_WRITE_TRANSITION_INVALID");
                    }
                }
            }
        }
    }

    if (next.length > previous.length) {
        if (String(saleStatus || "").toUpperCase() !== "PENDING_PAYMENT") {
            _schemaError("TPV_PAYMENT_APPEND_REQUIRES_PENDING_SALE");
        }
        const appended = next[next.length - 1];
        const allowedKeys = new Set([
            ...immutableKeys, ...mutableKeys,
        ]);
        const method = String(appended?.medioPago || "").trim().toUpperCase();
        const tenderedMinor = Math.round(Number(appended?.importe) * 100);
        const appliedMinor = Math.round(Number(appended?.importeAplicado) * 100);
        if (!appended || typeof appended !== "object" || Array.isArray(appended) ||
            Object.keys(appended).some((key) => !allowedKeys.has(key)) ||
            !["EFECTIVO", "TARJETA", "BIZUM"].includes(method) ||
            !Number.isFinite(Number(appended.importe)) || Number(appended.importe) <= 0 ||
            !Number.isSafeInteger(tenderedMinor) || tenderedMinor <= 0 ||
            !Number.isFinite(Number(appended.importeAplicado)) || Number(appended.importeAplicado) <= 0 ||
            !Number.isSafeInteger(appliedMinor) || appliedMinor <= 0 ||
            Number(appended.amountMinor) !== appliedMinor ||
            !Number.isFinite(Number(appended.importeCambio || 0)) || Number(appended.importeCambio || 0) < 0 ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(appended.paymentIntentId || "")) ||
            String(appended.writeStatus || "").toUpperCase() !== "NOT_STARTED" ||
            appended.confirmed !== false) {
            _schemaError("TPV_PAYMENT_APPEND_INVALID");
        }
    }
}
function _assertTpvStatusTransition(previous, next) {
    const statusTransitions = {
        PENDING_PAYMENT: new Set(["PENDING_PAYMENT", "CONFIRMADA", "PAID", "CANCELADA"]),
        CONFIRMADA: new Set(["CONFIRMADA", "PAID"]),
        CONFIRMED: new Set(["CONFIRMED", "CONFIRMADA", "PAID"]),
        PAID: new Set(["PAID"]),
        CANCELADA: new Set(["CANCELADA"]),
        CANCELLED: new Set(["CANCELLED"]),
    };
    const previousStatus = String(previous || "").trim().toUpperCase();
    const nextStatus = String(next || "").trim().toUpperCase();
    if (previousStatus !== nextStatus &&
        !statusTransitions[previousStatus]?.has(nextStatus)) {
        _schemaError("TPV_STATUS_TRANSITION_INVALID");
    }
}

function _assertTpvOrderPaymentTransition(previous, next) {
    const transitions = {
        NOT_PAID: new Set(["NOT_PAID", "PARTIALLY_PAID", "PAID"]),
        PARTIALLY_PAID: new Set(["PARTIALLY_PAID", "PAID"]),
        PAID: new Set(["PAID"]),
    };
    const before = String(previous || "").trim().toUpperCase();
    const after = String(next || "").trim().toUpperCase();
    if (before !== after && !transitions[before]?.has(after)) {
        _schemaError("TPV_ORDER_PAYMENT_TRANSITION_INVALID");
    }
}

export async function TransaccionesTPV_beforeUpdate(item) {
    const id = _safeTrim(item?._id);
    if (!id) _schemaError("TransaccionesTPV update requires _id");

    const original = await getItem(
        BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
        id,
        CONSISTENCY.STRONG
    );
    if (!original) _schemaError("TransaccionesTPV update target not found");

    for (const field of TPV_TRANSACTION_IMMUTABLE_FIELDS) {
        if (JSON.stringify(_serializeTpvImmutableValue(original[field])) !==
            JSON.stringify(_serializeTpvImmutableValue(item?.[field]))) {
            _schemaError("TPV_TRANSACTION_IMMUTABLE_FIELD:" + field);
        }
    }
    const previousConfirmedAt = original.confirmedAt == null ? null : _serializeTpvImmutableValue(original.confirmedAt);
    const nextConfirmedAt = item?.confirmedAt == null ? null : _serializeTpvImmutableValue(item.confirmedAt);
    if (previousConfirmedAt !== null && nextConfirmedAt !== previousConfirmedAt) {
        _schemaError("TPV_CONFIRMED_AT_IMMUTABLE");
    }
    const fields = new Set([...Object.keys(original), ...Object.keys(item || {})]);
    for (const field of fields) {
        if (field === "paymentSelection" || TPV_TRANSACTION_IMMUTABLE_FIELDS.includes(field) ||
            TPV_TRANSACTION_MUTABLE_FIELDS.has(field)) continue;
        if (JSON.stringify(_serializeTpvImmutableValue(original[field])) !==
            JSON.stringify(_serializeTpvImmutableValue(item?.[field]))) {
            _schemaError("TPV_TRANSACTION_UPDATE_FIELD_NOT_ALLOWED:" + field);
        }
    }
    if (original.orderId != null && original.orderId !== item.orderId) {
        _schemaError("TPV_ORDER_ID_IMMUTABLE");
    }
    if (original.cancelledAt != null &&
        JSON.stringify(_serializeTpvImmutableValue(original.cancelledAt)) !==
        JSON.stringify(_serializeTpvImmutableValue(item.cancelledAt))) {
        _schemaError("TPV_CANCELLED_AT_IMMUTABLE");
    }
    const previousMethod = String(original.medioPago || "").trim().toUpperCase();
    const nextMethod = String(item.medioPago || "").trim().toUpperCase();
    if (previousMethod && nextMethod !== previousMethod && nextMethod !== "MIXTO") {
        _schemaError("TPV_PAYMENT_METHOD_TRANSITION_INVALID");
    }
    _assertTpvStatusTransition(original.status, item.status);
    _assertTpvOrderPaymentTransition(original.orderPaymentStatus, item.orderPaymentStatus);
    _assertTpvPaymentSelectionTransition(original.paymentSelection, item.paymentSelection, original.status);

    _assertTpvFiscalOptionalFields(item);
    try {
        assertTransaccionesTPVRecord(item);
        return item;
    } catch (error) {
        _schemaError(error?.message || "TPV_COMMERCIAL_RECORD_INVALID");
    }
}

export async function TransaccionesTPV_beforeRemove(itemId) {
    const id = typeof itemId === "string"
        ? itemId.trim()
        : _safeTrim(itemId?._id);

    if (!id) {
        _schemaError("TransaccionesTPV remove requires _id");
    }

    const existing = await getItem(
        BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
        id,
        CONSISTENCY.STRONG
    );

    if (!existing) {
        _schemaError("TransaccionesTPV remove target not found");
    }

    throw createActionableError({
        code: "TPV_TRANSACTIONS_APPEND_ONLY",
        userMessage: "No se puede borrar una transacción TPV.",
        technicalDetail: "TransaccionesTPV conserva la intención comercial y su trazabilidad.",
        remediation: [
            "Registrar una devolución formal cuando corresponda.",
            "No eliminar la transacción original.",
            "Usar el flujo TPV de devoluciones.",
        ],
        contextSnapshot: {
            collection: BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
            operation: "REMOVE",
            recordId: id,
        },
        retryable: false,
    });
}

export function ControlOperativo_beforeInsert(item) {
    _normalizeCmsDateTimes(item, [
        "expiresAt", "windowStart", "processedAt", "heartbeatAt", "recordTimestamp",
    ]);
    assertCanonicalControlFields(item);
    // Insert recibe el registro completo: proteger el discriminador y los
    // invariantes minimos del control antes de persistirlo.
    assertControlOperativo(item);
    return item;
}

export async function ControlOperativo_beforeUpdate(item) {
    const id = _safeTrim(item?._id);
    if (!id) _schemaError("ControlOperativo update requires _id");

    const original = await getItem(
        OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
        id,
        CONSISTENCY.STRONG
    );
    if (!original) _schemaError("ControlOperativo update target not found");

    if (original.controlType === "TPV_AUDIT_EVENT") {
        throw createActionableError({
            code: "TPV_AUDIT_EVENT_APPEND_ONLY",
            userMessage: "Los eventos de auditoría TPV son append-only y no se pueden modificar.",
            technicalDetail: "ControlOperativo/TPV_AUDIT_EVENT updates are forbidden.",
            remediation: [
                "Conservar la evidencia original.",
                "Registrar una nueva disposición o evento compensatorio con una clave trazable.",
            ],
            contextSnapshot: {
                collection: OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
                controlType: original.controlType,
                operation: "UPDATE",
                recordId: id,
            },
            retryable: false,
        });
    }

    if (original.controlType === "WEBHOOK_EVENT") {
        throw createActionableError({
            code: "WEBHOOK_EVENT_APPEND_ONLY",
            userMessage: "Los eventos webhook son append-only y no se pueden modificar.",
            technicalDetail: "ControlOperativo/WEBHOOK_EVENT updates are forbidden.",
            remediation: [
                "No modificar la evidencia original del webhook.",
                "Registrar un evento compensatorio o de recuperación con una nueva clave trazable.",
                "Consultar el traceId y conservar el payload original.",
            ],
            contextSnapshot: {
                collection: OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
                controlType: original.controlType,
                operation: "UPDATE",
                recordId: id,
            },
            retryable: false,
        });
    }

    const normalized = { ...original, ...item };
    _normalizeCmsDateTimes(normalized, [
        "expiresAt", "windowStart", "processedAt", "heartbeatAt", "recordTimestamp",
    ]);
    assertCanonicalControlFields(normalized);
    if (normalized.controlType !== original.controlType) {
        _fiscalError("ControlOperativo.controlType es inmutable");
    }
    assertControlOperativo(normalized);
    return normalized;
}

export async function ControlOperativo_beforeRemove(itemId) {
    const id = typeof itemId === "string" ? itemId.trim() : _safeTrim(itemId?._id);
    if (!id) _schemaError("ControlOperativo remove requires itemId");
    const original = await getItem(
        OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
        id,
        CONSISTENCY.STRONG
    );
    if (!original) _schemaError("ControlOperativo remove target not found");
    throw createActionableError({
        code: "CMS_DELETE_PROHIBITED",
        userMessage: "No está permitido borrar registros.",
        technicalDetail: "ControlOperativo evidence and operational state are retained.",
        remediation: [
            "Conservar el registro original.",
            "Actualizar su estado mediante el flujo autorizado cuando proceda.",
            "Añadir un evento compensatorio o de resolución con trazabilidad.",
        ],
        contextSnapshot: {
            collection: OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
            controlType: original.controlType,
            operation: "REMOVE",
            recordId: id,
        },
        retryable: false,
    });
}

// =============================================================================
// BLOQUE 17 - CITAS F2 (INTEGRIDAD DE RESERVAS)
// =============================================================================

// CitasF2 is a mutable booking projection, not an append-only ledger.
// Keep the SSOT structural guard at the CMS boundary as a second barrier to
// the booking saga's point-of-use validation. Wix binds hooks to the physical
// collection ID (not its display name); the current site uses the canonical CitasF2 ID.
function _validateCitasF2Write(item, { insert = false } = {}) {
    _normalizeCmsDateTimes(item, [
        "slotStart", "slotEnd",
        "privacyNoticeAcceptedAt", "invoicingDate",
    ]);
    if (insert) assertCitasF2Insert(item);
    else assertCitasF2(item);
    return item;
}

function _blockCitasF2Remove() {
    _fiscalError("Borrado directo de CitasF2 bloqueado: use cancelacion formal de reserva");
}

// Production/historical collection ID.
export function CitasF2_beforeInsert(item) {
    return _validateCitasF2Write(item, { insert: true });
}

export function CitasF2_beforeUpdate(item) {
    return _validateCitasF2Write(item);
}

export function CitasF2_beforeRemove() {
    return _blockCitasF2Remove();
}

// =============================================================================
// BLOQUE 18 - COMPLEMENTOS CATALOGO
// =============================================================================

export function ComplementosCatalogo_beforeInsert(item) { return _validateComplementosCatalogo(item); }
export function ComplementosCatalogo_beforeUpdate(item) { return _validateComplementosCatalogo(item); }

function _validateComplementosCatalogo(item) {
    if (!item || typeof item !== "object") return item;

    if (item._id != null && typeof item._id !== "string") {
        _schemaError("_id debe ser TEXT en ComplementosCatalogo");
    }
    if (item.addonId != null && typeof item.addonId !== "string") {
        _schemaError("addonId debe ser TEXT en ComplementosCatalogo");
    }
    if (item.sku != null && typeof item.sku !== "string") {
        _schemaError("sku debe ser TEXT en ComplementosCatalogo");
    }
    for (const field of ["itemNature", "codigoImpuesto", "claveRegimen", "cuentaContableIngreso"]) {
        if (item[field] != null && typeof item[field] !== "string") {
            _schemaError(`${field} debe ser TEXT en ComplementosCatalogo`);
        }
    }

    const cmsId = _safeTrim(item._id);
    const mirrorId = _safeTrim(item.addonId);
    const canonicalId = cmsId || mirrorId;
    if (!canonicalId) _schemaError("_id canonico (o addonId legado para adopcion) obligatorio en ComplementosCatalogo");
    if (cmsId && mirrorId && cmsId !== mirrorId) {
        _schemaError("addonId espejo debe coincidir con _id canonico en ComplementosCatalogo");
    }

    // addonId remains a required physical mirror until its CMS field is retired.
    if (!cmsId) item._id = canonicalId;
    if (!mirrorId) item.addonId = canonicalId;

    if (!_safeTrim(item.sku)) _schemaError("sku obligatorio en ComplementosCatalogo");
    if (item.price !== undefined &&
        (typeof item.price !== "number" || !Number.isFinite(item.price) || item.price < 0)) {
        _schemaError("price debe ser NUMBER finito no negativo en ComplementosCatalogo");
    }
    if (item.durationMinutes !== undefined &&
        (typeof item.durationMinutes !== "number" || !Number.isFinite(item.durationMinutes) || item.durationMinutes < 0)) {
        _schemaError("durationMinutes debe ser NUMBER finito no negativo en ComplementosCatalogo");
    }
    if (typeof item.taxIncluded !== "boolean") {
        _schemaError("taxIncluded obligatorio y BOOLEAN en ComplementosCatalogo");
    }
    if (item.tipoImpositivo !== undefined &&
        (typeof item.tipoImpositivo !== "number" || !Number.isFinite(item.tipoImpositivo) ||
            item.tipoImpositivo < 0 || item.tipoImpositivo > 1)) {
        _schemaError("tipoImpositivo debe ser una tasa NUMBER entre 0 y 1 en ComplementosCatalogo");
    }
    if (item.traceId != null && item.traceId !== "") {
        _schemaError("traceId no tiene contrato activo en ComplementosCatalogo");
    }
    if (item.name != null && typeof item.name !== "string") {
        _schemaError("name debe ser TEXT en ComplementosCatalogo");
    }
    if (item.ServiciosCatalogo_name != null &&
        (!Array.isArray(item.ServiciosCatalogo_name) ||
            item.ServiciosCatalogo_name.some((id) => typeof id !== "string"))) {
        _schemaError("ServiciosCatalogo_name debe ser MULTI_REFERENCE en ComplementosCatalogo");
    }
    return item;
}

// =============================================================================


export function AeatFiscalLedger_beforeInsert(i, context){
    const _draft = authorizeCmsDraftHook({ collectionName: "AeatFiscalLedger", context, operation: "INSERT" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "AeatFiscalLedger", operation: "INSERT" }); return item; }
if(!i||typeof i!=="object"||Array.isArray(i))_schemaError("AEAT_FISCAL_LEDGER_RECORD_INVALID");_normalizeCmsDateTimes(i,["generatedAt","createdAt"]);assertAeatFiscalLedgerRecord(i);return i;}
export function AeatFiscalLedger_beforeUpdate(i, context){
    const _draft = authorizeCmsDraftHook({ collectionName: "AeatFiscalLedger", context, operation: "UPDATE" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "AeatFiscalLedger", operation: "UPDATE" }); return item; }
throw createActionableError({code:"AEAT_FISCAL_LEDGER_APPEND_ONLY",userMessage:"La cadena fiscal AEAT es append-only.",technicalDetail:"AeatFiscalLedger cannot be updated.",remediation:["Conservar el registro original.","Registrar una rectificación mediante un nuevo evento fiscal trazable."],contextSnapshot:{collection:"AeatFiscalLedger",operation:"UPDATE",recordId:_safeTrim(i?._id)||null},retryable:false});}
export function AeatFiscalLedger_beforeRemove(item, context){
    const _draft = authorizeCmsDraftHook({ collectionName: "AeatFiscalLedger", context, operation: "REMOVE" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "AeatFiscalLedger", operation: "REMOVE" }); return undefined; }
throw createActionableError({code:"AEAT_FISCAL_LEDGER_APPEND_ONLY",userMessage:"La cadena fiscal AEAT no admite borrados.",technicalDetail:"AeatFiscalLedger cannot be removed.",remediation:["Conservar el registro original.","Registrar una corrección mediante un nuevo evento fiscal trazable."],contextSnapshot:{collection:"AeatFiscalLedger",operation:"REMOVE"},retryable:false});}
export function AeatFiscalOutbox_beforeInsert(i, context){
    const _draft = authorizeCmsDraftHook({ collectionName: "AeatFiscalOutbox", context, operation: "INSERT" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "AeatFiscalOutbox", operation: "INSERT" }); return item; }
if(!i||typeof i!=="object"||Array.isArray(i))_schemaError("AEAT_FISCAL_OUTBOX_INSERT_INVALID");_normalizeCmsDateTimes(i,["createdAt","nextAttemptAt","lastAttemptAt"]);assertAeatFiscalOutboxInsert(i);return i;}
export async function AeatFiscalOutbox_beforeUpdate(i, context){
    const _draft = authorizeCmsDraftHook({ collectionName: "AeatFiscalOutbox", context, operation: "UPDATE" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "AeatFiscalOutbox", operation: "UPDATE" }); return item; }
const id=_safeTrim(i?._id);if(!id)_schemaError("AEAT_FISCAL_OUTBOX_UPDATE_ID_REQUIRED");const prev=await getItem("AeatFiscalOutbox",id,CONSISTENCY.STRONG);if(!prev)_schemaError("AEAT_FISCAL_OUTBOX_UPDATE_TARGET_NOT_FOUND");const next={...prev,...i};_normalizeCmsDateTimes(next,["nextAttemptAt","lastAttemptAt"]);assertAeatFiscalOutboxUpdate(prev,next);return next;}
export function AeatFiscalOutbox_beforeRemove(item, context){
    const _draft = authorizeCmsDraftHook({ collectionName: "AeatFiscalOutbox", context, operation: "REMOVE" });
    if (_draft.mode === "DRAFT_MAINTENANCE" && !_draft.allowed) throw createActionableError({ code: "CMS_DRAFT_MAINTENANCE_DENIED", userMessage: "Solo el propietario del sitio puede mantener CMS durante Draft.", technicalDetail: _draft.reason, contextSnapshot: { operation: "CMS_DRAFT_MAINTENANCE" }, retryable: false });
    if (_draft.allowed) { console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: "AeatFiscalOutbox", operation: "REMOVE" }); return undefined; }
throw createActionableError({code:"AEAT_FISCAL_OUTBOX_APPEND_ONLY",userMessage:"La cola fiscal AEAT no admite borrados.",technicalDetail:"AeatFiscalOutbox is retained for audit and retry traceability.",remediation:["Conservar la evidencia de entrega.","Actualizar el estado mediante una transición válida."],contextSnapshot:{collection:"AeatFiscalOutbox",operation:"REMOVE"},retryable:false});}


// Draft-only hooks for first-party collections previously lacking mutation guards.
function _draftOwnerMutation(collectionName, context, operation, value) {
  const decision = authorizeCmsDraftHook({ collectionName, context, operation });
  if (!decision.allowed) throw createActionableError({
    code: "CMS_DRAFT_MAINTENANCE_DENIED",
    userMessage: "La operación CMS está bloqueada por la política de mantenimiento.",
    technicalDetail: decision.reason,
    contextSnapshot: { collection: collectionName, operation },
    retryable: false,
  });
  console.warn("[CMS_DRAFT_MAINTENANCE]", { collection: collectionName, operation });
  return value;
}
export function RawSourceOutbox_beforeInsert(item, context) { return _draftOwnerMutation("RawSourceOutbox", context, "INSERT", item); }
export function RawSourceOutbox_beforeUpdate(item, context) { return _draftOwnerMutation("RawSourceOutbox", context, "UPDATE", item); }
export function RawSourceOutbox_beforeRemove(item, context) { return _draftOwnerMutation("RawSourceOutbox", context, "REMOVE", undefined); }
export function RegistroIntegracion_beforeInsert(item, context) { return _draftOwnerMutation("RegistroIntegracion", context, "INSERT", item); }
export function RegistroIntegracion_beforeUpdate(item, context) { return _draftOwnerMutation("RegistroIntegracion", context, "UPDATE", item); }
export function RegistroIntegracion_beforeRemove(item, context) { return _draftOwnerMutation("RegistroIntegracion", context, "REMOVE", undefined); }
export function ConfigRegistroJornada_beforeInsert(item, context) { return _draftOwnerMutation("ConfigRegistroJornada", context, "INSERT", item); }
export function ConfigRegistroJornada_beforeUpdate(item, context) { return _draftOwnerMutation("ConfigRegistroJornada", context, "UPDATE", item); }
export function ConfigRegistroJornada_beforeRemove(item, context) { return _draftOwnerMutation("ConfigRegistroJornada", context, "REMOVE", undefined); }
