/*
=============================================================================
MODULE: backend/securityEngine.js
VERSION: v5015-ALIGNED
BASE: v5009-FISCAL-V20.1 + alineacion con internalConfig v12.0-SSOT-FINAL
RESPONSIBILITY: Hashes criptograficos (SHA-256, HMAC-SHA256), firma
                HMAC de fichajes (RD 8/2019) y comparacion timing-safe.
STANDARDS: G10 ASCII Strict.

HISTORIAL CERO-DEUDA:
  ZC-07: generateJWT/verifyJWT eliminados (0 consumidores). El modulo ya no
          exporta ni importa configuracion JWT. La autenticacion de WebMethods
          usa sesiones Wix y roles canonicos de internalConfig.STAFF; los
          eventos backend nativos son callbacks gestionados por Wix en events.js.
          Ninguno de estos flujos usa JWT propio ni HMAC de webhooks internos.
=============================================================================
*/

import { createHash, createHmac } from "node:crypto";
import { getSecretValue } from "backend/secretAccess";
import { SECRETS } from "backend/mmSecrets";

import { logger } from "backend/logger";

const log = logger;

const HEX_64_PATTERN = /^[0-9a-f]{64}$/i;
const ZERO_HASH = "0".repeat(64);

// =============================================================================
// BLOQUE 1 - UTILIDADES INTERNAS
// =============================================================================

function _toString(value) {
    if (value === null || value === undefined) {
        return "";
    }
    return String(value);
}


function _bytesToHex(bytes) {
    return Array.from(bytes)
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
}





// =============================================================================
// BLOQUE 2 - HASH SHA-256
// =============================================================================

export async function hashSHA256Bytes(input) {
    if (!(input instanceof Uint8Array) && !(input instanceof ArrayBuffer)) {
        throw new TypeError("HASH_BYTES_INPUT_REQUIRED");
    }
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (bytes.byteLength === 0) throw new TypeError("HASH_INPUT_REQUIRED");
    try {
        return createHash("sha256").update(bytes).digest("hex");
    } catch (error) {
        log.error("hashSHA256Bytes failed", {
            message: error?.message || String(error),
        });
        throw new Error("HASH_UNAVAILABLE");
    }
}

export async function hashSHA256(input) {
    const value = _toString(input);

    if (!value) {
        throw new TypeError("HASH_INPUT_REQUIRED");
    }

    try {
        return createHash("sha256").update(value, "utf8").digest("hex");
    } catch (error) {
        log.error("hashSHA256 failed", {
            message: error?.message || String(error),
        });
        throw new Error("HASH_UNAVAILABLE");
    }
}

// =============================================================================
// BLOQUE 3 - HMAC-SHA256
// =============================================================================
export async function hmacSha256Hex(key, payload) {
    const keyValue = _toString(key);
    const payloadValue = _toString(payload);

    if (!keyValue) {
        throw new TypeError("HMAC_KEY_REQUIRED");
    }
    if (!payloadValue) {
        throw new TypeError("HMAC_PAYLOAD_REQUIRED");
    }

    try {
        return createHmac("sha256", keyValue)
            .update(payloadValue, "utf8")
            .digest("hex");
    } catch (error) {
        log.error("hmacSha256Hex failed", {
            message: error?.message || String(error),
        });
        throw new Error("HMAC_UNAVAILABLE");
    }
}

// =============================================================================
// BLOQUE 4 - CADENA DE HASH
// =============================================================================

export async function hashChain(previousHash, payload) {
    const previous = _toString(previousHash) || ZERO_HASH;
    const content = _toString(payload);

    return hashSHA256(`${previous}|${content}`);
}

// =============================================================================
// BLOQUE 5 - COMPARACION TIMING-SAFE
// =============================================================================

export function timingSafeEqual(first, second) {
    const valueA = _toString(first);
    const valueB = _toString(second);

    const maxLength = Math.max(valueA.length, valueB.length);
    let result = valueA.length ^ valueB.length;

    for (let index = 0; index < maxLength; index += 1) {
        const charA = index < valueA.length ? valueA.charCodeAt(index) : 0;
        const charB = index < valueB.length ? valueB.charCodeAt(index) : 0;

        result |= charA ^ charB;
    }

    return result === 0;
}

// =============================================================================
// CERO-DEUDA ZC-07: eliminados generateJWT/verifyJWT (0 consumidores
// en src/ y tests). Los WebMethods autentican sesiones Wix y roles canonicos
// desde internalConfig.STAFF; events.js recibe callbacks backend gestionados
// por Wix. Esta decision no sustituye la verificacion de JWT raw en endpoints
// HTTP externos, que deben usar el procesamiento oficial de webhooks de Wix.
// =============================================================================

// =============================================================================
// BLOQUE 6 - FIRMA HMAC DE FICHAJES HORARIOS (RD 8/2019)
// =============================================================================
// reglamento RD 8/2019 exige integridad verificable de los registros de
// jornada. Cada fichaje se firma con HMAC-SHA256 sobre un payload canonico
// (campos ordenados alfabeticamente, excluyendo la propia firma y campos
// mutables post-firma). La verificacion recomputa la firma y compara en
// tiempo constante. Clave: SECRET_FISCALKEY (dominio fiscal/laboral).

const TIMECLOCK_LEGACY_SIGNED_FIELDS = Object.freeze([
    "clockEventType",
    "dayKey",
    "memberId",
    "monthKey",
    "recordType",
    "recordedBy",
    "recordedAt",
    "registeredByMemberId",
    "staffName",
    "traceId",
]);

const TIMECLOCK_V1_SIGNED_FIELDS = Object.freeze([
    "recordId",
    "resourceId",
    "memberId",
    "staffName",
    "clockEventType",
    "recordType",
    "source",
    "recordedAt",
    "recordedTime",
    "workDate",
    "dayKey",
    "monthKey",
    "timeZone",
    "registeredBy",
    "registeredByMemberId",
    "adjustmentReason",
    "deviceIpAddress",
    "meta",
    "previousRecordHash",
    "recordHash",
    "schemaVersion",
    "traceId",
]);

function _timeclockCanonicalPayload(record) {
    const fields = record?.schemaVersion === "1"
        ? TIMECLOCK_V1_SIGNED_FIELDS
        : TIMECLOCK_LEGACY_SIGNED_FIELDS;
    const parts = [];
    for (const field of fields) {
        const value = record?.[field];
        const canonicalValue = value instanceof Date
            ? value.toISOString()
            : value === undefined || value === null ? ""
                : typeof value === "object" ? JSON.stringify(value) : String(value);
        parts.push(`${field}=${canonicalValue}`);
    }
    return parts.join("|");
}

export async function signTimeclockRecord(record, key = null) {
    try {
        const keyValue = key || (await getSecretValue(SECRETS.FISCAL_KEY));
        if (!keyValue) {
            throw new Error("CONFIGURACION_FISCAL_INVALIDA");
        }
        return await hmacSha256Hex(keyValue, _timeclockCanonicalPayload(record));
    } catch (error) {
        log.error("signTimeclockRecord failed", {
            message: error?.message || String(error),
        });
        throw error;
    }
}

export async function verifyTimeclockSignature(record, key = null) {
    try {
        const provided = _toString(record?.signature);
        if (!HEX_64_PATTERN.test(provided)) {
            return false;
        }
        const expected = await signTimeclockRecord(record, key);
        return timingSafeEqual(provided, expected);
    } catch (error) {
        log.error("verifyTimeclockSignature failed", {
            message: error?.message || String(error),
        });
        return false;
    }
}