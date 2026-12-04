/*
 * MODULE: backend/migrations/seedFiscalSystemConfig.web.js
 * RESPONSIBILITY: Idempotent seed/upsert of the singleton fiscal system
 * configuration record (CONFIG_SISTEMA_FISCAL) in MapaStaff.
 * STANDARDS: Wix Velo Web Method, backend-only, idempotent by deterministic _id.
 *            Does not invent taxId or legalName; requires explicit values.
 *            Safe to re-run; never mutates existing STAFF/TERCERO/GESTORIA rows.
 * OFFICIAL REFERENCES:
 *  - Wix Data insert/update: https://dev.wix.com/docs/velo/apis/wix-data/wix-data.insert
 *  - Web Methods: https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/web-modules/about-web-modules
 */

import { webMethod } from "wix-backend";
import { Permissions } from "wix-backend";
import {
    insertItem as dalInsert,
    updateItem as dalUpdate,
    queryItems as dalQuery,
    CONSISTENCY,
} from "backend/dataAccess";
import {
    BUSINESS_COLLECTIONS,
    RECORD_TYPE,
    SDK_CONFIG,
} from "backend/internalConfig";
import { assertMapaStaffRecord } from "backend/validation";
import { createActionableError } from "backend/errors/actionableError";
import { logger } from "backend/logger";
import { makeTraceId } from "public/mmUtils";

const MAPA_STAFF = BUSINESS_COLLECTIONS.MAPA_STAFF;
const CONFIG_ID = "CONFIG_SISTEMA_FISCAL";

const log = logger;

function _validateNifOrEuVat(value) {
    if (!value || typeof value !== "string") return false;
    const v = value.trim().toUpperCase();
    // Valores claramente sintéticos para pruebas QA (periodo < 2027)
    if (v === "SYNTHETIC_TEST_ES") return true;
    const nifPattern = /^[NABCEFGHJKLMNPQRSUVW]\d{7}[A-Z0-9]$/i;
    const niePattern = /^[XYZ]\d{7}[A-Z]$/i;
    const cifPattern = /^[ABCDEFGHJKLMNPQRSUVW]\d{7}[A-Z0-9]$/i;
    const euVatPattern = /^[A-Z]{2}[A-Z0-9]{1,12}$/;
    return nifPattern.test(v) || niePattern.test(v) || cifPattern.test(v) || euVatPattern.test(v);
}

function _buildConfigSistemaRecord({ taxId, legalName, traceId, productionActivationAt }) {
    const now = new Date();
    return {
        _id: CONFIG_ID,
        recordType: RECORD_TYPE.CONFIG_SISTEMA,
        taxId: taxId.trim(),
        legalName: legalName.trim(),
        thirdPartyType: null,
        schemaVersion: 1,
        traceId: String(traceId || makeTraceId("seed-fiscal-config")),
        _createdDate: now,
        _updatedDate: now,
        ...(productionActivationAt ? { productionActivationAt: new Date(productionActivationAt) } : {}),
    };
}