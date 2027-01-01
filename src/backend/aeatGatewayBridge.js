import { createHash, createHmac, randomBytes } from "node:crypto";
import { getTpvIdentityContext } from "backend/security";
import { CONSISTENCY, queryItems, updateItem } from "backend/dataAccess";
import { acquireAeatFiscalLedgerLock, assertAeatFiscalLedgerLock, releaseAeatFiscalLedgerLock } from "backend/fiscalLedgerLock";
import { AEAT_SCHEMA_SET_VERSION, AEAT_SCHEMA_BUNDLE_SHA256 } from "backend/aeatSchemaRegistry";
import { logger } from "backend/logger";
import { getSecretValue } from "backend/secretAccess";
import { SECRETS } from "backend/mmSecrets";
import { AEAT_ENVIRONMENT_CONFIG, AEAT_EXTERNAL_COMMUNICATIONS_ENABLED } from "backend/internalConfig";

const LEDGER = "AeatFiscalLedger";
const OUTBOX = "AeatFiscalOutbox";
const KEY_ID = "wix-test";
const GATEWAY_HOST_SUFFIXES = Object.freeze([".onrender.com", ".up.railway.app"]);
const log = logger;

function assertAeatExternalCommunicationsEnabled() {
    if (AEAT_EXTERNAL_COMMUNICATIONS_ENABLED !== true ||
        AEAT_ENVIRONMENT_CONFIG.AEAT_EXTERNAL_COMMUNICATIONS_ENABLED !== true ||
        (AEAT_ENVIRONMENT_CONFIG.ENVIRONMENT_MODE === "PRODUCTION" &&
            AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED !== true)) {
        const error = new Error("AEAT_EXTERNAL_COMMUNICATIONS_DISABLED");
        error.code = "AEAT_EXTERNAL_COMMUNICATIONS_DISABLED";
        throw error;
    }
}

function trace(value) {
    return /^[A-Za-z0-9_-]{8,80}$/.test(String(value || ""))
        ? String(value) : "aeat-gateway-" + randomBytes(8).toString("hex");
}
function sha(value) {
    return createHash("sha256").update(String(value), "utf8").digest("hex").toUpperCase();
}
function xml(value) {
    return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function failure(code, traceId, extra = {}) {
    return { ok: false, code, traceId, ...extra };
}
async function findOne(collection, filter, code) {
    const result = await queryItems({ dataCollectionId: collection, filter, limit: 2, consistency: CONSISTENCY.STRONG });
    if (result.items.length > 1) throw new Error(code + "_DUPLICATE");
    return result.items[0] || null;
}
async function readPair(ledgerRecordId) {
    const ledger = await findOne(LEDGER, { ledgerRecordId: { $eq: ledgerRecordId } }, "AEAT_LEDGER");
    const outbox = await findOne(OUTBOX, { ledgerRecordId: { $eq: ledgerRecordId } }, "AEAT_OUTBOX");
    if (!ledger || !outbox || ledger.environment !== "TEST_EXTERNAL" || outbox.environment !== "TEST_EXTERNAL" ||
        ledger.transactionId !== outbox.transactionId || ledger.payloadHash !== outbox.payloadHash ||
        sha(ledger.payloadXml) !== ledger.payloadHash) throw new Error("AEAT_LEDGER_OUTBOX_CONTRACT_INVALID");
    return { ledger, outbox };
}
async function updateOutbox(outbox, patch) {
    return updateItem(OUTBOX, { ...outbox, ...patch });
}
async function withLedgerLock(ledgerRecordId, traceId, callback) {
    const lock = await acquireAeatFiscalLedgerLock(traceId, { waitMs: 10000 });
    try {
        await assertAeatFiscalLedgerLock(lock);
        return await callback(await readPair(ledgerRecordId));
    } finally {
        await releaseAeatFiscalLedgerLock(lock);
    }
}
async function gatewayConfig() {
    const [baseUrlValue, secret] = await Promise.all([
        getSecretValue(SECRETS.AEAT_GATEWAY_URL),
        getSecretValue(SECRETS.AEAT_GATEWAY_HMAC_SECRET),
    ]);
    const baseUrl = String(baseUrlValue || "").trim().replace(/\/$/, "");
    let parsed;
    try { parsed = new URL(baseUrl); } catch { throw new Error("AEAT_GATEWAY_URL_SECRET_INVALID"); }
    const allowedHost = GATEWAY_HOST_SUFFIXES.some((suffix) =>
        parsed.hostname.endsWith(suffix) && parsed.hostname.length > suffix.length
    );
    if (parsed.protocol !== "https:" || !allowedHost ||
        parsed.username || parsed.password || parsed.port || parsed.pathname !== "/" ||
        parsed.search || parsed.hash || secret.length < 32) {
        throw new Error("AEAT_GATEWAY_SECRET_CONFIGURATION_INVALID");
    }
    return { baseUrl, secret: Buffer.from(secret, "utf8") };
}
async function gatewayRequest(method, path, body, traceId) {
    assertAeatExternalCommunicationsEnabled();
    const config = await gatewayConfig();
    const bodyText = body === undefined ? "" : JSON.stringify(body);
    const timestamp = String(Math.floor(Date.now() / 1000));
    const nonce = randomBytes(18).toString("base64url");
    const canonical = [method.toUpperCase(), path, timestamp, nonce, sha(bodyText)].join("\n");
    const signature = createHmac("sha256", config.secret).update(canonical, "utf8").digest("hex");
    let response;
    try {
        response = await fetch(config.baseUrl + path, {
            method,
            headers: {
                "Content-Type": "application/json",
                "X-MM-Key-Id": KEY_ID,
                "X-MM-Timestamp": timestamp,
                "X-MM-Nonce": nonce,
                "X-MM-Signature": signature,
            },
            ...(bodyText ? { body: bodyText } : {}),
            redirect: "error",
        });
    } catch {
        const error = new Error("AEAT_GATEWAY_NETWORK_UNCERTAIN");
        error.code = "AEAT_GATEWAY_NETWORK_UNCERTAIN";
        error.traceId = traceId;
        throw error;
    }
    let data = null;
    try { data = await response.json(); } catch { data = null; }
    if (!response.ok) {
        const error = new Error("AEAT_GATEWAY_HTTP_" + response.status);
        error.code = "AEAT_GATEWAY_HTTP_" + response.status;
        error.httpStatus = response.status;
        error.gatewayCode = typeof data?.detail === "string" ? data.detail.slice(0, 80) : null;
        throw error;
    }
    if (!data || typeof data !== "object") throw new Error("AEAT_GATEWAY_RESPONSE_INVALID");
    return data;
}
function consultationXml(ledger) {
    const fields = ledger.aeatHashFields || {};
    const issuer = ledger.snapshot?.issuer || {};
    // AEAT SWeb 1.0.3 §6.4.1: PeriodoImputacion uses FechaOperacion, else FechaExpedicionFactura.
    const issueDate = String(fields.issueDate || ledger.snapshot?.invoice?.issueDate || ledger.snapshot?.canceledInvoice?.issueDate || "");
    // Cancellation snapshots preserve the original invoice operation date when available.
    const operationDate = String(ledger.snapshot?.invoice?.operationDate || ledger.snapshot?.canceledInvoice?.operationDate || fields.operationDate || "");
    const imputableDate = operationDate || issueDate;
    const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(imputableDate);
    const taxId = String(fields.issuerTaxId || issuer.taxId || "");
    const name = String(issuer.legalName || "");
    // The canceled-invoice identity is preserved in the immutable cancellation snapshot.
    const number = String(fields.invoiceNumber || ledger.snapshot?.invoice?.number || ledger.snapshot?.canceledInvoice?.number || "");
    if (!match || !taxId || !name || !number) throw new Error("AEAT_CONSULTA_INVOICE_ID_INVALID");
    const month = match[2];
    const year = match[3];
    const q = "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/ConsultaLR.xsd";
    const sf = "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroInformacion.xsd";
    return '<?xml version="1.0" encoding="UTF-8"?>' +
        '<q:ConsultaFactuSistemaFacturacion xmlns:q="' + q + '" xmlns:sf="' + sf + '">' +
        '<q:Cabecera><sf:IDVersion>1.0</sf:IDVersion><sf:ObligadoEmision>' +
        '<sf:NombreRazon>' + xml(name) + '</sf:NombreRazon><sf:NIF>' + xml(taxId) + '</sf:NIF>' +
        '</sf:ObligadoEmision></q:Cabecera><q:FiltroConsulta>' +
        '<q:PeriodoImputacion><sf:Ejercicio>' + year + '</sf:Ejercicio><sf:Periodo>' + month + '</sf:Periodo></q:PeriodoImputacion>' +
        '<q:NumSerieFactura>' + xml(number) + '</q:NumSerieFactura>' +
        '<q:FechaExpedicionFactura><sf:FechaExpedicionFactura>' + issueDate +
        '</sf:FechaExpedicionFactura></q:FechaExpedicionFactura></q:FiltroConsulta>' +
        '</q:ConsultaFactuSistemaFacturacion>';
}
async function actor(options = {}) {
    if (options?.system === true) return "WIX_SYSTEM_CRON";
    const identity = await getTpvIdentityContext(options?.traceId || null);
    return identity.actorId;
}

export async function submitAeatFiscalRecordInternal(ledgerRecordId, options = {}) {
    const traceId = trace(options?.traceId);
    try {
        assertAeatExternalCommunicationsEnabled();
        const actorId = await actor(options);
        const prepared = await withLedgerLock(ledgerRecordId, traceId, async ({ ledger, outbox }) => {
            if (!["ALTA", "ANULACION"].includes(ledger.recordType)) throw new Error("AEAT_LEDGER_RECORD_TYPE_INVALID");
            if (["DELIVERED", "TERMINAL_ERROR"].includes(outbox.deliveryStatus)) {
                return { skip: true, status: outbox.deliveryStatus, jobId: outbox.aeatResponseGatewayJobId || null };
            }
            if (outbox.deliveryStatus === "SENDING" && outbox.aeatResponseGatewayJobId) {
                return { skip: true, status: "SENDING", jobId: outbox.aeatResponseGatewayJobId };
            }
            if (!["PENDING", "RETRYABLE_ERROR", "SENDING"].includes(outbox.deliveryStatus)) throw new Error("AEAT_OUTBOX_STATE_INVALID");
            await updateOutbox(outbox, {
                deliveryStatus: "SENDING",
                deliveryAttempts: Number(outbox.deliveryAttempts || 0) + 1,
                lastAttemptAt: new Date(),
                lastErrorCode: null,
                aeatResponseActor: actorId,
            });
            return { ledger };
        });
        if (prepared.skip) return { ok: true, skipped: true, ...prepared, traceId };
        const ledger = prepared.ledger;
        const body = {
            environment: "TEST_EXTERNAL",
            operation: "REG_FACTU",
            idempotencyKey: "REGFACTU-" + sha(ledger.ledgerRecordId + "|" + ledger.payloadHash),
            ledgerRecordId: ledger.ledgerRecordId,
            transactionId: ledger.transactionId,
            payloadXml: ledger.payloadXml,
            schemaVersion: AEAT_SCHEMA_SET_VERSION,
            schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
            payloadHash: ledger.payloadHash,
            issuerName: String(ledger.snapshot?.issuer?.legalName || "").trim(),
            issuerTaxId: String(ledger.snapshot?.issuer?.taxId || "").trim().toUpperCase(),
        };
        let queued;
        try {
            queued = await gatewayRequest("POST", "/v1/jobs", body, traceId);
        } catch (error) {
            await withLedgerLock(ledgerRecordId, traceId, async ({ outbox }) => {
                const terminal = Number(error?.httpStatus || 0) >= 400 && Number(error?.httpStatus || 0) < 500;
                await updateOutbox(outbox, {
                    deliveryStatus: terminal ? "TERMINAL_ERROR" : "RETRYABLE_ERROR",
                    lastErrorCode: error?.gatewayCode || error?.code || "AEAT_GATEWAY_SUBMIT_FAILED",
                });
            });
            return failure(error?.code || "AEAT_GATEWAY_SUBMIT_FAILED", traceId, { retryable: !error?.httpStatus || error.httpStatus >= 500 });
        }
        await withLedgerLock(ledgerRecordId, traceId, async ({ outbox }) => updateOutbox(outbox, {
            deliveryStatus: "SENDING",
            aeatResponseGatewayJobId: queued.jobId,
            aeatResponseTransportStatus: queued.status,
            aeatResponsePayloadHash: queued.payloadHash,
            lastErrorCode: null,
        }));
        return { ok: true, queued: true, gatewayJobId: queued.jobId, status: queued.status, traceId };
    } catch (error) {
        log.error("AEAT fiscal record submission deferred", { code: error?.code || error?.message || "AEAT_GATEWAY_SUBMIT_FAILED", traceId });
        return failure(error?.code || "AEAT_GATEWAY_SUBMIT_FAILED", traceId, { retryable: true });
    }
}

export async function refreshAeatFiscalDeliveryInternal(ledgerRecordId, options = {}) {
    const traceId = trace(options?.traceId);
    try {
        assertAeatExternalCommunicationsEnabled();
        await actor(options);
        const { outbox } = await readPair(ledgerRecordId);
        const jobId = String(outbox.aeatResponseGatewayJobId || "");
        if (!jobId) return failure("AEAT_GATEWAY_JOB_ID_MISSING", traceId);
        const job = await gatewayRequest("GET", "/v1/jobs/" + encodeURIComponent(jobId), undefined, traceId);
        if (["PENDING", "SENDING"].includes(job.status)) return { ok: true, pending: true, status: job.status, traceId };
        if (["COMPLETED", "RECONCILED"].includes(job.status)) {
            await withLedgerLock(ledgerRecordId, traceId, async ({ outbox: current }) => {
                if (current.deliveryStatus === "SENDING") await updateOutbox(current, {
                    deliveryStatus: "DELIVERED",
                    aeatResponseTransportStatus: job.transport_status || "HTTP_RESPONSE_VALIDATED",
                    aeatResponseStatus: job.aeat_status || null,
                    // Authenticated gateway polling persists the AEAT CSV in the restricted Wix outbox.
                    aeatResponseSummary: job.response_summary || null,
                    lastErrorCode: null,
                });
            });
            return { ok: true, completed: true, aeatStatus: job.aeat_status || null, traceId };
        }
        if (job.status === "OUTCOME_UNKNOWN") {
            await withLedgerLock(ledgerRecordId, traceId, async ({ outbox: current }) => {
                if (current.deliveryStatus === "SENDING") await updateOutbox(current, {
                    deliveryStatus: "TERMINAL_ERROR",
                    consultationStatus: "PENDING",
                    aeatResponseTransportStatus: job.transport_status || "UNKNOWN",
                    aeatResponseStatus: "OUTCOME_UNKNOWN",
                    aeatResponseSummary: job.response_summary || null,
                    lastErrorCode: job.last_error_code || "AEAT_OUTCOME_UNKNOWN",
                });
            });
            return { ok: true, outcomeUnknown: true, consultationRequired: true, traceId };
        }
        if (job.status === "TERMINAL_ERROR" && job.transport_status === "NOT_SENT") {
            await withLedgerLock(ledgerRecordId, traceId, async ({ outbox: current }) => {
                if (current.deliveryStatus === "SENDING") await updateOutbox(current, {
                    deliveryStatus: "TERMINAL_ERROR",
                    lastErrorCode: job.last_error_code || "AEAT_PRECHECK_FAILED",
                });
            });
            return { ok: true, terminalError: true, code: job.last_error_code || "AEAT_PRECHECK_FAILED", traceId };
        }
        return failure("AEAT_GATEWAY_JOB_STATE_UNRECOGNIZED", traceId, { gatewayStatus: job.status || null });
    } catch (error) {
        log.error("AEAT fiscal delivery refresh failed", { code: error?.code || error?.message || "AEAT_GATEWAY_REFRESH_FAILED", traceId });
        return failure(error?.code || "AEAT_GATEWAY_REFRESH_FAILED", traceId, { retryable: true });
    }
}

export async function requestAeatConsultaInternal(ledgerRecordId, options = {}) {
    const traceId = trace(options?.traceId);
    try {
        assertAeatExternalCommunicationsEnabled();
        const actorId = await actor(options);
        const prepared = await withLedgerLock(ledgerRecordId, traceId, async ({ ledger, outbox }) => {
            if (outbox.deliveryStatus !== "TERMINAL_ERROR" || !outbox.aeatResponseGatewayJobId) throw new Error("AEAT_CONSULTA_NOT_ELIGIBLE");
            if (outbox.consultationStatus === "PENDING" && outbox.aeatResponseConsultaGatewayJobId) {
                return { skip: true, jobId: outbox.aeatResponseConsultaGatewayJobId };
            }
            if (!["PENDING", "ERROR"].includes(outbox.consultationStatus)) throw new Error("AEAT_CONSULTA_STATE_INVALID");
            const queryXml = consultationXml(ledger);
            const payloadHash = sha(queryXml);
            const attempt = outbox.consultationStatus === "PENDING"
                ? Math.max(1, Number(outbox.retryCount || 0))
                : Number(outbox.retryCount || 0) + 1;
            const idempotencyKey = "CONSULTA-" + sha(ledger.ledgerRecordId + "|" + attempt + "|" + payloadHash);
            await updateOutbox(outbox, {
                consultationStatus: "PENDING",
                retryCount: attempt,
                lastErrorCode: null,
                aeatResponseConsultaActor: actorId,
            });
            return { ledger, queryXml, payloadHash, idempotencyKey, originalJobId: outbox.aeatResponseGatewayJobId };
        });
        if (prepared.skip) return { ok: true, skipped: true, gatewayJobId: prepared.jobId, traceId };
        const body = {
            environment: "TEST_EXTERNAL",
            operation: "CONSULTA",
            idempotencyKey: prepared.idempotencyKey,
            ledgerRecordId: prepared.ledger.ledgerRecordId,
            transactionId: prepared.ledger.transactionId,
            payloadXml: prepared.queryXml,
            schemaVersion: AEAT_SCHEMA_SET_VERSION,
            schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
            payloadHash: prepared.payloadHash,
            resolvesJobId: prepared.originalJobId,
            originalRecordXml: prepared.ledger.payloadXml,
            originalRecordHash: prepared.ledger.payloadHash,
        };
        const queued = await gatewayRequest("POST", "/v1/jobs", body, traceId);
        await withLedgerLock(ledgerRecordId, traceId, async ({ outbox }) => updateOutbox(outbox, {
            consultationStatus: "PENDING",
            aeatResponseConsultaGatewayJobId: queued.jobId,
            aeatResponseConsultaTransportStatus: queued.status,
            lastErrorCode: null,
        }));
        return { ok: true, queued: true, gatewayJobId: queued.jobId, status: queued.status, traceId };
    } catch (error) {
        try {
            await withLedgerLock(ledgerRecordId, traceId, async ({ outbox }) => {
                const knownClientFailure = Number(error?.httpStatus || 0) >= 400 && Number(error?.httpStatus || 0) < 500;
                if (outbox.consultationStatus === "PENDING") await updateOutbox(outbox, {
                    consultationStatus: knownClientFailure ? "ERROR" : "PENDING",
                    lastErrorCode: error?.gatewayCode || error?.code || "AEAT_CONSULTA_SUBMIT_FAILED",
                });
            });
        } catch (updateError) {
            log.error("AEAT ConsultaLR failure state could not be persisted", { code: updateError?.code || updateError?.message, traceId });
        }
        log.error("AEAT ConsultaLR submission failed", { code: error?.code || error?.message || "AEAT_CONSULTA_SUBMIT_FAILED", traceId });
        return failure(error?.code || "AEAT_CONSULTA_SUBMIT_FAILED", traceId, { retryable: true });
    }
}

export async function refreshAeatConsultaInternal(ledgerRecordId, options = {}) {
    const traceId = trace(options?.traceId);
    try {
        assertAeatExternalCommunicationsEnabled();
        await actor(options);
        const { outbox } = await readPair(ledgerRecordId);
        const jobId = String(outbox.aeatResponseConsultaGatewayJobId || "");
        if (!jobId) return failure("AEAT_CONSULTA_GATEWAY_JOB_ID_MISSING", traceId);
        const job = await gatewayRequest("GET", "/v1/jobs/" + encodeURIComponent(jobId), undefined, traceId);
        if (["PENDING", "SENDING"].includes(job.status)) return { ok: true, pending: true, status: job.status, traceId };
        if (job.status === "COMPLETED" && ["ACCEPTED", "PARTIAL", "CANCELLED"].includes(job.aeat_status)) {
            await withLedgerLock(ledgerRecordId, traceId, async ({ outbox: current }) => updateOutbox(current, {
                consultationStatus: "CONSULTED",
                deliveryStatus: "DELIVERED",
                aeatResponseConsultaStatus: job.aeat_status,
                aeatResponseConsultaSummary: job.response_summary || null,
                aeatResponseTransportStatus: "HTTP_RESPONSE_VALIDATED",
                lastErrorCode: null,
            }));
            return { ok: true, reconciled: true, aeatStatus: job.aeat_status, traceId };
        }
        const code = job.aeat_status === "NOT_FOUND_IN_AEAT_QUERY"
            ? "AEAT_CONSULTA_NO_DATA_MANUAL_REVIEW_REQUIRED"
            : job.last_error_code || "AEAT_CONSULTA_UNRESOLVED";
        await withLedgerLock(ledgerRecordId, traceId, async ({ outbox: current }) => {
            if (current.consultationStatus === "PENDING") await updateOutbox(current, {
                consultationStatus: "ERROR",
                aeatResponseConsultaStatus: job.aeat_status || job.status,
                aeatResponseConsultaSummary: job.response_summary || null,
                lastErrorCode: code,
            });
        });
        return { ok: true, unresolved: true, code, traceId };
    } catch (error) {
        log.error("AEAT ConsultaLR refresh failed", { code: error?.code || error?.message || "AEAT_CONSULTA_REFRESH_FAILED", traceId });
        return failure(error?.code || "AEAT_CONSULTA_REFRESH_FAILED", traceId, { retryable: true });
    }
}

export async function syncAeatFiscalGatewayInternal(options = {}) {
    const traceId = trace(options?.traceId);
    const result = { ok: true, submitted: 0, refreshed: 0, consultations: 0, pending: 0, failed: 0, errors: [], traceId };
    try {
        assertAeatExternalCommunicationsEnabled();
        const [toSubmit, toRefresh, toConsult] = await Promise.all([
            queryItems({ dataCollectionId: OUTBOX, filter: { deliveryStatus: { $in: ["PENDING", "RETRYABLE_ERROR"] } }, limit: 25, consistency: CONSISTENCY.STRONG }),
            queryItems({ dataCollectionId: OUTBOX, filter: { deliveryStatus: { $eq: "SENDING" } }, limit: 25, consistency: CONSISTENCY.STRONG }),
            queryItems({ dataCollectionId: OUTBOX, filter: { $and: [
                { deliveryStatus: { $eq: "TERMINAL_ERROR" } },
                { consultationStatus: { $eq: "PENDING" } },
            ] }, limit: 25, consistency: CONSISTENCY.STRONG }),
        ]);
        const rows = [
            ...toSubmit.items.map(row => ({ ...row, _syncAction: "SUBMIT" })),
            ...toRefresh.items.map(row => ({ ...row, _syncAction: "REFRESH" })),
            ...toConsult.items.map(row => ({ ...row, _syncAction: "CONSULT" })),
        ];
        for (const row of rows) {
            try {
                let outcome;
                if (row._syncAction === "SUBMIT") {
                    outcome = await submitAeatFiscalRecordInternal(row.ledgerRecordId, { traceId, system: true });
                    if (outcome.ok && outcome.queued) result.submitted++;
                } else if (row._syncAction === "REFRESH") {
                    outcome = row.aeatResponseGatewayJobId
                        ? await refreshAeatFiscalDeliveryInternal(row.ledgerRecordId, { traceId, system: true })
                        : await submitAeatFiscalRecordInternal(row.ledgerRecordId, { traceId, system: true });
                    if (outcome.ok && outcome.queued) result.submitted++;
                    if (outcome.ok && !outcome.pending) result.refreshed++;
                } else if (row._syncAction === "CONSULT") {
                    outcome = row.aeatResponseConsultaGatewayJobId
                        ? await refreshAeatConsultaInternal(row.ledgerRecordId, { traceId, system: true })
                        : await requestAeatConsultaInternal(row.ledgerRecordId, { traceId, system: true });
                    if (outcome.ok && (outcome.queued || outcome.reconciled)) result.consultations++;
                }
                if (outcome?.ok === false) {
                    result.failed++;
                    if (result.errors.length < 10) result.errors.push({ ledgerRecordId: row.ledgerRecordId, code: outcome.code });
                } else if (outcome?.pending) result.pending++;
            } catch (error) {
                result.ok = false;
                result.failed++;
                if (result.errors.length < 10) result.errors.push({ ledgerRecordId: row.ledgerRecordId, code: error?.code || "AEAT_GATEWAY_SYNC_FAILED" });
            }
        }
        if (result.failed > 0) result.ok = false;
        return result;
    } catch (error) {
        log.error("AEAT gateway scheduled synchronization failed", { code: error?.code || error?.message || "AEAT_GATEWAY_SYNC_FAILED", traceId });
        return failure(error?.code || "AEAT_GATEWAY_SYNC_FAILED", traceId, { retryable: true });
    }
}
