/*
MODULE: backend/booking/bookingUtils.js
ROLE: Pure booking-domain normalization, slot and dual-pair helpers.
BOUNDARY: No Wix SDK, CMS access, I/O, logging or side effects.
IMPORTS: Only shared frontend-safe helpers from public/mmUtils.
OWNERSHIP: Catalog owns service configuration and exposure duration.
DUAL BOOKING:
- A dual service is two Bookings V2 slots (F1 and F2), not a multi-service booking.
- F1 and F2 must resolve to the same resourceId.
- The F1-to-F2 gap must equal the service catalog exposureDuration.
- Zero exposure is valid; missing, blank, non-numeric or negative values are invalid.
- Exposure releases the professional; saga locks cover F1 and F2 only.
VALIDATION:
- Pair fingerprints require the complete canonical field set and strict date/time ordering.
- Resource resolution fails closed when staffResourceTypeId is absent.
- Pair-token changes require draining active pair locks before deployment.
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

    toUtcRange,

    readDurationRange,
    resolveExpectedSlotMinutes,
    computeTotalDuration,
    validateSlotDuration,
    readNonNegativeMinutes,
    parseAllowCombine,
    parseFiniteNumber,
    roundMoney
} from "public/mmUtils";

// ============================================================================
// REEXPORTS: primitivas genericas (hogar canonico = public/mmUtils)
// ============================================================================
export {
    cleanGuidList,
    cleanGuidListByKey,

    toUtcRange,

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

    const minutes = parseFiniteNumber(value) ?? Number.NaN;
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
    if (candidateDateYmd && (
        !_isValidDateYmd(candidateDateYmd) ||
        candidateDateYmd !== derivedDateYmd
    )) {
        throw new Error("PAIR_FINGERPRINT dateYmd must match f1Start date");
    }
    const dateYmd = candidateDateYmd || derivedDateYmd;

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
    if (!addOn || typeof addOn !== "object" || Array.isArray(addOn)) return null;
    const cmsId = _safeTrim(addOn._id);
    const mirroredId = _safeTrim(addOn.addonId);
    if (cmsId && mirroredId && cmsId !== mirroredId) return null;
    const addOnId = _safeTrim(addOn.addOnId || addOn.addonId || addOn.id || cmsId);
    const groupId = _safeTrim(addOn.groupId || addOn.addOnGroupId);
    const name = _safeTrim(addOn.name || addOn.nameTranslated || addOn.title);
    const rawPrice = addOn.price && typeof addOn.price === "object" ? addOn.price.value : addOn.price;
    const price = parseFiniteNumber(rawPrice) ?? Number.NaN;
    const currency = _safeTrim(addOn.currency || addOn.price?.currency).toUpperCase();
    const chargeUnit = _safeTrim(addOn.chargeUnit || "ONCE").toUpperCase();
    const rawDuration = addOn.durationInMinutes ?? addOn.addOnInfo?.durationInMinutes;
    const rawMaxQuantity = addOn.maxQuantity ?? addOn.addOnInfo?.maxQuantity;
    const durationInMinutes = rawDuration === undefined || rawDuration === null || rawDuration === "" ? null : Number(rawDuration);
    const maxQuantity = rawMaxQuantity === undefined || rawMaxQuantity === null || rawMaxQuantity === "" ? null : Number(rawMaxQuantity);
    const hasDuration = rawDuration !== undefined && rawDuration !== null && rawDuration !== "";
    const hasMaxQuantity = rawMaxQuantity !== undefined && rawMaxQuantity !== null && rawMaxQuantity !== "";
    const durationBased = hasDuration && Number.isSafeInteger(durationInMinutes) && durationInMinutes > 0;
    const quantityBased = hasMaxQuantity && Number.isSafeInteger(maxQuantity) && maxQuantity > 0;
    const groupLimitRaw = addOn.groupMaxNumberOfAddOns ?? addOn.maxNumberOfAddOns;
    const groupMaxNumberOfAddOns = groupLimitRaw === undefined || groupLimitRaw === null || groupLimitRaw === "" ? null : Number(groupLimitRaw);
    if (
        !_looksLikeGuid(addOnId) || !name || !Number.isFinite(price) || price < 0 ||
        !/^[A-Z]{3}$/.test(currency) ||
        !["ONCE", "PER_HOUR", "PER_DAY"].includes(chargeUnit) ||
        (durationBased && chargeUnit !== "ONCE") ||
        addOn.serviceSetupMismatch === true ||
        (hasDuration === hasMaxQuantity) ||
        (hasDuration && (!durationBased || durationInMinutes > 1440)) ||
        (hasMaxQuantity && !quantityBased) ||
        (groupId && !_looksLikeGuid(groupId)) ||
        (groupMaxNumberOfAddOns !== null && (!Number.isSafeInteger(groupMaxNumberOfAddOns) || groupMaxNumberOfAddOns < 0))
    ) return null;
    return {
        addOnId, addonId: addOnId, id: addOnId, groupId: groupId || null,
        groupName: _safeTrim(addOn.groupName || addOn.groupNameTranslated) || null,
        groupPrompt: _safeTrim(addOn.groupPrompt || addOn.prompt || addOn.promptTranslated) || null,
        groupMaxNumberOfAddOns, name, price, currency, chargeUnit,
        durationInMinutes: durationBased ? durationInMinutes : null,
        maxQuantity: quantityBased ? maxQuantity : null,
        serviceSetupMismatch: false,
    };
}

export function normalizeCatalogAddOnGroup(group) {
    if (!group || typeof group !== "object" || Array.isArray(group)) return null;
    const groupId = _safeTrim(group.groupId || group.id || group._id);
    const groupName = _safeTrim(group.groupName || group.groupNameTranslated || group.name);
    const prompt = _safeTrim(group.prompt || group.promptTranslated);
    const rawLimit = group.maxNumberOfAddOns;
    const maxNumberOfAddOns = rawLimit === undefined || rawLimit === null || rawLimit === "" ? null : Number(rawLimit);
    if (
        !_looksLikeGuid(groupId) || !groupName ||
        (maxNumberOfAddOns !== null && (!Number.isSafeInteger(maxNumberOfAddOns) || maxNumberOfAddOns < 0)) ||
        !Array.isArray(group.addOns) || group.addOns.length > 7
    ) return null;
    const compatibleItems = group.addOns.filter((item) => item?.serviceSetupMismatch !== true);
    const addOns = compatibleItems.map((item) => normalizeCatalogAddOn({
        ...item, groupId, groupName, groupPrompt: prompt, groupMaxNumberOfAddOns: maxNumberOfAddOns,
    }));
    if (addOns.some((item) => !item || item.groupId !== groupId)) return null;
    return { groupId, groupName, prompt, maxNumberOfAddOns, addOns };
}

/** Calculate the canonical F1 total using native Wix add-ons, units and quantities. */
export function calculateBookingAmount(service, selectedAddonSelections = []) {
    const rawBasePrice = service && service.price;
    const basePrice = parseFiniteNumber(rawBasePrice) ?? Number.NaN;
    const baseKnown = rawBasePrice !== undefined && rawBasePrice !== null && rawBasePrice !== "" && Number.isFinite(basePrice) && basePrice >= 0;
    let totalAmount = baseKnown ? basePrice : 0;
    let amountReconciliationRequired = !baseKnown;
    const missingAddonIds = [];
    const catalog = Array.isArray(service && service.addOnOptions) ? service.addOnOptions.map(normalizeCatalogAddOn).filter(Boolean) : [];
    const requested = Array.isArray(selectedAddonSelections) ? selectedAddonSelections : [];
    const seenSelections = new Map();
    for (const rawSelection of requested) {
        const selection = typeof rawSelection === "string" ? { addOnId: _safeTrim(rawSelection) } : (rawSelection && typeof rawSelection === "object" ? rawSelection : {});
        const addOnId = _safeTrim(selection.addOnId || selection.addonId || selection.id);
        const groupId = _safeTrim(selection.groupId);
        const matches = catalog.filter((item) => item.addOnId === addOnId && (!groupId || item.groupId === groupId));
        if (!_looksLikeGuid(addOnId) || matches.length !== 1) {
            amountReconciliationRequired = true;
            if (addOnId) missingAddonIds.push(addOnId);
            continue;
        }
        const addon = matches[0];
        const quantity = addon.durationInMinutes ? 1 : Number(selection.quantity === undefined ? 1 : selection.quantity);
        const selectionKey = (groupId || addon.groupId || "") + ":" + addOnId;
        if (seenSelections.has(selectionKey)) {
            if (seenSelections.get(selectionKey) !== quantity) {
                amountReconciliationRequired = true;
                missingAddonIds.push(addOnId);
            }
            continue;
        }
        seenSelections.set(selectionKey, quantity);
        if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000 || (addon.maxQuantity && quantity > addon.maxQuantity)) {
            amountReconciliationRequired = true;
            missingAddonIds.push(addOnId);
            continue;
        }
        let durationMultiplier = 1;
        if (addon.chargeUnit === "PER_HOUR" || addon.chargeUnit === "PER_DAY") {
            const minutes = Number(service?.phase1Duration);
            if (!Number.isFinite(minutes) || minutes <= 0) {
                amountReconciliationRequired = true;
                missingAddonIds.push(addOnId);
                continue;
            }
            durationMultiplier = addon.chargeUnit === "PER_HOUR" ? minutes / 60 : minutes / 1440;
        }
        totalAmount += addon.price * quantity * durationMultiplier;
    }
    return {
        totalAmount: roundMoney(totalAmount),
        amountSource: requested.length > 0 ? "WIX_BOOKINGS_ADDON_GROUPS" : "SERVICIOS_CATALOGO",
        amountReconciliationRequired,
        missingAddonIds: Array.from(new Set(missingAddonIds)),
    };
}
export function resolveAddOnSelections(catalogAddOns, requestedSelections, maxPerBooking = 21) {
    const catalog = (Array.isArray(catalogAddOns) ? catalogAddOns : []).map(normalizeCatalogAddOn).filter(Boolean);
    const requested = Array.isArray(requestedSelections) ? requestedSelections : [];
    const limit = Number(maxPerBooking) > 0 ? Number(maxPerBooking) : 21;
    const selections = [];
    const rejectedAddOnIds = [];
    const seen = new Map();
    for (const rawSelection of requested) {
        const selection = typeof rawSelection === "string" ? { addOnId: _safeTrim(rawSelection) } : (rawSelection && typeof rawSelection === "object" ? rawSelection : {});
        const addOnId = _safeTrim(selection.addOnId || selection.addonId || selection.id);
        const requestedGroupId = _safeTrim(selection.groupId);
        if (!_looksLikeGuid(addOnId)) { if (addOnId) rejectedAddOnIds.push(addOnId); continue; }
        const matches = catalog.filter((item) => item.addOnId === addOnId && (!requestedGroupId || item.groupId === requestedGroupId));
        if (matches.length !== 1 || !_looksLikeGuid(matches[0]?.groupId)) { rejectedAddOnIds.push(addOnId); continue; }
        const option = matches[0], key = option.groupId + ":" + option.addOnId;
        const quantity = option.durationInMinutes ? 1 : Number(selection.quantity === undefined ? 1 : selection.quantity);
        if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000 || (option.maxQuantity && quantity > option.maxQuantity) ||
            (option.durationInMinutes && selection.quantity !== undefined && Number(selection.quantity) !== 1)) {
            rejectedAddOnIds.push(addOnId); continue;
        }
        if (seen.has(key)) { if (seen.get(key) !== quantity) rejectedAddOnIds.push(addOnId); continue; }
        seen.set(key, quantity);
        selections.push({ addOnId: option.addOnId, groupId: option.groupId, ...(option.durationInMinutes ? {} : { quantity }) });
    }
    const groupCounts = new Map();
    for (const selection of selections) groupCounts.set(selection.groupId, (groupCounts.get(selection.groupId) || 0) + 1);
    const groupLimitViolations = [];
    for (const [groupId, count] of groupCounts.entries()) {
        const option = catalog.find((item) => item.groupId === groupId);
        const max = option?.groupMaxNumberOfAddOns;
        if (max !== null && max !== undefined && count > max) groupLimitViolations.push({ groupId, count, max });
    }
    return {
        selections, addOnIds: Array.from(new Set(selections.map((item) => item.addOnId))),
        rejectedAddOnIds: Array.from(new Set(rejectedAddOnIds)), groupLimitViolations, tooMany: selections.length > limit,
    };
}

export function resolveAddOnIds(catalogAddOns, requestedIds, maxPerBooking) {
    const catalog = Array.isArray(catalogAddOns) ? catalogAddOns : [];
    const requested = Array.isArray(requestedIds) ? requestedIds : [];
    const limit = Number(maxPerBooking) > 0 ? Number(maxPerBooking) : 21;
    const validIds = new Set(catalog.map(normalizeCatalogAddOn).filter(Boolean).map((item) => item.addOnId));
    const addOnIds = [], rejectedAddOnIds = [];
    for (const raw of requested) {
        const id = _safeTrim(raw);
        if (!id) continue;
        if (validIds.has(id)) { if (!addOnIds.includes(id)) addOnIds.push(id); }
        else rejectedAddOnIds.push(id);
    }
    return { addOnIds: addOnIds.slice(0, limit), rejectedAddOnIds };
}

