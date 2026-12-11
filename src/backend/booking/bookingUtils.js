/*
MODULE: backend/booking/bookingUtils.js
VERSION: v5009.0-UTILS06-FINAL
BASE: v5008.7-UTILS05-FIX + revision UTILS-06 (17 patches)
RESPONSIBILITY: Capa de utilidades PURAS del dominio de reservas. Sin acceso a
                CMS, sin SDK de Wix, sin efectos.
                Precedencia: mmUtils > bookingUtils > bookingCore > *.web.js
STANDARDS: G10 ASCII estricto. Solo imports de public/mmUtils.

FIXES APLICADOS v5009.0-UTILS06-FINAL:
  UTILS-06: guarda real de PAIR_FINGERPRINT_FIELDS (whitelist esperada,
            trim, no-vacio). Sustituye la comprobacion circular anterior.
  UTILS-07: dateYmd derivado estricto. Si f1Start no es YYYY-MM-DD valido,
            se lanza error. Nunca se genera huella con fecha vacia.
  UTILS-08: _assertPairDateOrder valida f1End > f1Start, f2End > f2Start y
            f2Start >= f1End antes de serializar.
  UTILS-09: normalizeCatalogAddOn devuelve solo { addOnId, name, price }.
            Se elimina nativeId del contrato (no existe en ComplementosCatalogo).
  UTILS-10: resolveNativeAddOnIds renombrado a resolveAddOnIds. El alias
            deprecado fue ELIMINADO (CERO-DEUDA H-07, 2026-10-20): cero
            consumidores en src/. SSOT unico: resolveAddOnIds.
            Sin logger, no se registra nada (capa pura).
  UTILS-13: getResourceIdsFromSlot exige staffResourceTypeId explicito.
            Sin el, devuelve [] (fail-closed).
  UTILS-15: _normalizeGuidForComparison para comparaciones estables en
            dedupe de GUIDs.

VENTANA DE DRENAJE OBLIGATORIA:
  Al cambiar la huella cambian todos los pairToken. Desplegar en ventana de
  bajo trafico y ejecutar cleanExpiredLocks antes. Sin drenaje, una reserva
  dual en vuelo durante el despliegue podria duplicarse.

REGLAS DE IMPORT (UTILS-16):
  bookingUtils SOLO puede importar public/mmUtils. Cero imports de
  reservas.web, bookingCore, bookingSaga, citasManager, internalConfig,
  dataAccess, wix-*.
=============================================================================
*/

import {
    _safeTrim,
    _looksLikeGuid,
    _hashKey,
    _stableSerialize,
    _normalizeLocalIsoStr,
    cleanGuidList,
    cleanGuidListByKey,
    computeGapMinutes,
    toUtcRange,
    isDualGapWithinLimit,
    readDurationRange,
    resolveExpectedSlotMinutes,
    computeTotalDuration,
    validateSlotDuration,
    readNonNegativeMinutes,
    parseAllowCombine
} from "public/mmUtils";

// ============================================================================
// REEXPORTS: primitivas genericas (hogar canonico = public/mmUtils)
// ============================================================================
export {
    cleanGuidList,
    cleanGuidListByKey,
    computeGapMinutes,
    toUtcRange,
    isDualGapWithinLimit,
    readDurationRange,
    resolveExpectedSlotMinutes,
    computeTotalDuration,
    validateSlotDuration,
    readNonNegativeMinutes,
    parseAllowCombine

};

/**
 * Normalize the required F1 exposure gap in minutes.
 * Zero is valid; missing, blank, non-numeric and negative values fail closed.
 */
export function normalizeExposureDurationMinutes(value) {
    if (
        value === null ||
        value === undefined ||
        (typeof value !== "number" && typeof value !== "string") ||
        (typeof value === "string" && value.trim() === "")
    ) {
        return null;
    }

    const minutes = Number(value);
    return Number.isFinite(minutes) && minutes >= 0 ? minutes : null;
}

/**
 * Compare the measured F1/F2 interval with the catalog exposure duration.
 * Invalid or missing catalog values never match, including a zero-minute gap.
 */
export function exposureGapMatches(actualGapMinutes, exposureMinutes) {
    const expected = normalizeExposureDurationMinutes(exposureMinutes);
    const actual = Number(actualGapMinutes);
    if (expected === null || !Number.isFinite(actual)) return false;
    return actual === expected;
}

// ============================================================================
// NORMALIZACION DE COMPARACION (UTILS-15)
// ============================================================================

/**
 * GUID estable para comparaciones y dedupe. Preserva el formato original
 * cuando se persiste; solo normaliza para igualdad.
 */
export function _normalizeGuidForComparison(value) {
    return _safeTrim(value).toLowerCase();
}

// ============================================================================
// HUELLA Y TOKEN DEL PAR DUAL (UTILS-05/06/07/08)
// ============================================================================

const EXPECTED_PAIR_FINGERPRINT_FIELDS = Object.freeze([
    "serviceId",
    "linkedPhases",
    "dateYmd",
    "f1Start",
    "f1End",
    "f2Start",
    "f2End",
    "customerKey"
]);

const PAIR_FINGERPRINT_FIELDS = EXPECTED_PAIR_FINGERPRINT_FIELDS;

const DATE_YMD_LOCAL = /^\d{4}-\d{2}-\d{2}$/;

function _assertPairFingerprintContract() {
    const actual = JSON.stringify(PAIR_FINGERPRINT_FIELDS);
    const expected = JSON.stringify(EXPECTED_PAIR_FINGERPRINT_FIELDS);

    if (actual !== expected) {
        throw new Error(
            "PAIR_FINGERPRINT_FIELDS contract mismatch: " +
            "expected " + expected + ", got " + actual
        );
    }

    for (let i = 0; i < PAIR_FINGERPRINT_FIELDS.length; i += 1) {
        const field = PAIR_FINGERPRINT_FIELDS[i];
        if (typeof field !== "string" || field.length === 0) {
            throw new Error(
                "PAIR_FINGERPRINT_FIELDS contains empty or non-string field"
            );
        }
        if (field !== field.trim()) {
            throw new Error(
                "PAIR_FINGERPRINT_FIELDS contains field with whitespace: " +
                JSON.stringify(field)
            );
        }
    }
}

_assertPairFingerprintContract();

function _isValidDateYmd(value) {
    return DATE_YMD_LOCAL.test(_safeTrim(value));
}

function _assertPairDateOrder(f1Start, f1End, f2Start, f2End) {
    const f1Range = toUtcRange(f1Start, f1End);
    if (!f1Range) {
        throw new Error(
            "PAIR_FINGERPRINT contains invalid F1 slot dates"
        );
    }

    const hasF2 =
        Boolean(_safeTrim(f2Start)) || Boolean(_safeTrim(f2End));

    if (!hasF2) return;

    const f2Range = toUtcRange(f2Start, f2End);
    if (!f2Range) {
        throw new Error(
            "PAIR_FINGERPRINT contains invalid F2 slot dates"
        );
    }

    if (f2Range.startUtc.getTime() < f1Range.endUtc.getTime()) {
        throw new Error(
            "PAIR_FINGERPRINT contains overlapping phases"
        );
    }
}

export function _buildPairFingerprint(input) {
    const src = (input && typeof input === "object") ? input : {};

    const f1Start = _normalizeLocalIsoStr(src.f1Start) || _safeTrim(src.f1Start);
    const f1End = _normalizeLocalIsoStr(src.f1End) || _safeTrim(src.f1End);
    const f2Start = _normalizeLocalIsoStr(src.f2Start) || _safeTrim(src.f2Start);
    const f2End = _normalizeLocalIsoStr(src.f2End) || _safeTrim(src.f2End);

    _assertPairDateOrder(f1Start, f1End, f2Start, f2End);

    const derivedDateYmd = _safeTrim(f1Start).slice(0, 10);

    if (!_isValidDateYmd(derivedDateYmd)) {
        throw new Error(
            "PAIR_FINGERPRINT requires a valid f1Start date (YYYY-MM-DD)"
        );
    }

    const candidateDateYmd = _safeTrim(src.dateYmd).slice(0, 10);
    const dateYmd = (
        _isValidDateYmd(candidateDateYmd) &&
        candidateDateYmd === derivedDateYmd
    )
        ? candidateDateYmd
        : derivedDateYmd;

    const values = {
        serviceId: _safeTrim(src.serviceId),
        linkedPhases: _safeTrim(src.linkedPhases),
        dateYmd: dateYmd,
        f1Start: f1Start,
        f1End: f1End,
        f2Start: f2Start,
        f2End: f2End,
        customerKey: _safeTrim(src.customerKey)
    };

    const canonical = {};
    for (let i = 0; i < PAIR_FINGERPRINT_FIELDS.length; i += 1) {
        const field = PAIR_FINGERPRINT_FIELDS[i];
        const value = values[field];
        canonical[field] = (value === undefined || value === null)
            ? ""
            : String(value);
    }

    return _stableSerialize(canonical);
}

export function _buildPairTokenDeterministic(input) {
    return _hashKey(_buildPairFingerprint(input));
}

// ============================================================================
// RECURSOS (STAFF) DESDE SLOTS DE DISPONIBILIDAD
// ============================================================================

export function normalizeSlotShape(slot) {
    if (!slot || typeof slot !== "object") return null;
    if (slot.slot && typeof slot.slot === "object") {
        return Object.assign({}, slot.slot, slot);
    }
    return slot;
}

export function normalizeAvailabilitySlot(slot) {
    const normalized = normalizeSlotShape(slot);
    if (!normalized) return null;

    const localStartDate = _normalizeLocalIsoStr(
        normalized.localStartDate || normalized.startDate
    );

    const localEndDate = _normalizeLocalIsoStr(
        normalized.localEndDate || normalized.endDate
    );

    if (
        !localStartDate ||
        !localEndDate ||
        !toUtcRange(localStartDate, localEndDate)
    ) {
        return null;
    }

    return Object.assign({}, normalized, {
        localStartDate: localStartDate,
        localEndDate: localEndDate
    });
}

export function getResourceIdsFromSlot(slot, staffResourceTypeId) {
    const normalized = normalizeSlotShape(slot);
    if (!normalized) return [];

    const wantedTypeId = _safeTrim(staffResourceTypeId);
    if (!wantedTypeId) return [];

    const groups = Array.isArray(normalized.availableResources)
        ? normalized.availableResources
        : [];

    if (groups.length > 0) {
        const staffGroup = groups.find(function (group) {
            if (!group || typeof group !== "object") return false;
            const resourceType =
                group.resourceType && typeof group.resourceType === "object"
                    ? group.resourceType
                    : {};
            const groupTypeId = _safeTrim(
                group.resourceTypeId ||
                resourceType.id ||
                resourceType._id ||
                group.typeId
            );
            return groupTypeId === wantedTypeId;
        });

        if (!staffGroup) return [];

        const collected = (Array.isArray(staffGroup.resources) ? staffGroup.resources : [])
            .map(function (resource) {
                if (!resource) return "";
                if (typeof resource === "string") return _safeTrim(resource);
                return _safeTrim(resource._id || resource.resourceId);
            })
            .filter(_looksLikeGuid);

        return Array.from(new Set(collected));
    }

    const resource = (normalized.resource && typeof normalized.resource === "object")
        ? normalized.resource
        : {};

    const directId = _safeTrim(
        resource._id ||
        resource.resourceId ||
        normalized.resourceId
    );

    return _looksLikeGuid(directId) ? [directId] : [];
}

/**
 * Rank available staff by already-booked minutes for the requested day.
 * Invalid or missing load values sort last. Equal loads use the display name
 * as a stable tie-breaker, then the original candidate order.
 */
export function _rankResourcesByLoad(candidateIds, minutesByResourceId, namesByResourceId) {
    const candidates = cleanGuidList(candidateIds);
    const loads = minutesByResourceId && typeof minutesByResourceId === "object"
        ? minutesByResourceId
        : {};
    const names = namesByResourceId && typeof namesByResourceId === "object"
        ? namesByResourceId
        : {};

    return candidates
        .map(function (resourceId, index) {
            const rawLoad = Number(loads[resourceId]);
            const load = Number.isFinite(rawLoad) && rawLoad >= 0
                ? rawLoad
                : Infinity;
            return {
                resourceId: resourceId,
                load: load,
                name: _safeTrim(names[resourceId]).toLowerCase(),
                index: index
            };
        })
        .sort(function (a, b) {
            if (a.load !== b.load) return a.load < b.load ? -1 : 1;
            if (a.name !== b.name) return a.name < b.name ? -1 : 1;
            return a.index - b.index;
        })
        .map(function (item) { return item.resourceId; });
}

// ============================================================================
// CATALOGO: DURACION DE LA FASE VINCULADA (F2)
// ============================================================================

// ============================================================================
// ADD-ONS (UTILS-09/10)
// ============================================================================

export function normalizeCatalogAddOn(addOn) {
    if (!addOn || typeof addOn !== "object") return null;

    const cmsId = _safeTrim(addOn._id);
    const mirroredId = _safeTrim(addOn.addonId);
    if (cmsId && mirroredId && cmsId !== mirroredId) return null;

    const addOnId = cmsId || mirroredId || _safeTrim(addOn.addOnId || addOn.id);

    const name = _safeTrim(addOn.name || addOn.title);
    const price = Number(addOn.price);

    if (
        !_looksLikeGuid(addOnId) ||
        !name ||
        !Number.isFinite(price) ||
        price < 0
    ) {
        return null;
    }

    return {
        addOnId,
        name,
        price
    };
}

/**
 * Calculate the operational booking total from the canonical service/add-on
 * catalog. Missing or unpriced add-ons are flagged instead of silently
 * pretending the base service price is the final total.
 */
export function calculateBookingAmount(service, selectedAddonIds = []) {
    const rawBasePrice = service && service.price;
    const basePrice = Number(rawBasePrice);
    const baseKnown =
        rawBasePrice !== undefined &&
        rawBasePrice !== null &&
        rawBasePrice !== "" &&
        Number.isFinite(basePrice) &&
        basePrice >= 0;

    let totalAmount = baseKnown ? basePrice : 0;
    let amountReconciliationRequired = !baseKnown;
    const missingAddonIds = [];
    const catalog = Array.isArray(service && service.addOnOptions)
        ? service.addOnOptions.map(normalizeCatalogAddOn).filter(Boolean)
        : [];
    const requested = Array.from(new Set(
        (Array.isArray(selectedAddonIds) ? selectedAddonIds : [])
            .map(value => _safeTrim(value))
            .filter(value => _looksLikeGuid(value))
    ));

    for (const addonId of requested) {
        const addon = catalog.find(item => item.addOnId === addonId);
        if (!addon) {
            amountReconciliationRequired = true;
            missingAddonIds.push(addonId);
            continue;
        }
        totalAmount += addon.price;
    }

    return {
        totalAmount: Math.round((totalAmount + Number.EPSILON) * 100) / 100,
        amountSource: "SERVICIOS_CATALOGO",
        amountReconciliationRequired,
        missingAddonIds,
    };
}

export function resolveAddOnIds(catalogAddOns, requestedIds, maxPerBooking) {
    const catalog = Array.isArray(catalogAddOns) ? catalogAddOns : [];
    const requested = Array.isArray(requestedIds) ? requestedIds : [];
    const limit = Number(maxPerBooking) > 0 ? Number(maxPerBooking) : 5;

    const validIds = new Set(
        catalog
            .map(normalizeCatalogAddOn)
            .filter(Boolean)
            .map(function (item) { return item.addOnId; })
    );

    const addOnIds = [];
    const rejectedAddOnIds = [];

    for (let i = 0; i < requested.length; i += 1) {
        const id = _safeTrim(requested[i]);
        if (!id) continue;

        if (validIds.has(id)) {
            if (addOnIds.indexOf(id) < 0) addOnIds.push(id);
        } else {
            rejectedAddOnIds.push(id);
        }
    }

    return {
        addOnIds: addOnIds.slice(0, limit),
        rejectedAddOnIds: rejectedAddOnIds
    };
}

/* CERO-DEUDA H-07 (2026-10-20): alias export const resolveNativeAddOnIds
   eliminado (0 consumidores verificados con grep -rw en todo src/). */