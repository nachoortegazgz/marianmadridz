/*
=============================================================================
MODULE: backend/aeatSnapshotAdapter.js
RESPONSIBILITY: Adapt immutable MovimientosCaja.payloadFiscal snapshots to
the AEAT XML builder without confusing the internal ledger hash with the
official AEAT registration hash chain.
=============================================================================
*/
import { createHash } from "node:crypto";
import {
    buildAeatAltaRecord,
    buildAeatAnulacionRecord,
} from "./aeatXml.js";

const AEAT_CHAIN_VERSION = "AEAT-CHAIN-1.0";
const AEAT_CHAIN_ALGORITHM = "AEAT-VERIFACTU-HUELLA-SHA256";

function _required(value, field, max = 256) {
    if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
        throw new TypeError("AEAT_SNAPSHOT_FIELD_REQUIRED:" + field);
    }
    return value.trim();
}

function _stable(value) {
    if (value === undefined) return "null";
    if (value instanceof Date) return JSON.stringify(value.toISOString());
    if (Array.isArray(value)) return "[" + value.map(_stable).join(",") + "]";
    if (value && typeof value === "object") {
        return "{" + Object.keys(value).sort()
            .map((key) => JSON.stringify(key) + ":" + _stable(value[key]))
            .join(",") + "}";
    }
    return JSON.stringify(value);
}

function _sha256(value) {
    return createHash("sha256").update(value, "utf8").digest("hex").toUpperCase();
}

function _formatMadridDateTime(value) {
    if (value === null || value === undefined || value === "") {
        throw new TypeError("AEAT_SNAPSHOT_GENERATION_TIMESTAMP_INVALID");
    }
    if (!(value instanceof Date) &&
        (typeof value !== "string" ||
            !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value))) {
        throw new TypeError("AEAT_SNAPSHOT_GENERATION_TIMESTAMP_INVALID");
    }
    const date = value instanceof Date ? value : new Date(value);
    if (!Number.isFinite(date.getTime())) {
        throw new TypeError("AEAT_SNAPSHOT_GENERATION_TIMESTAMP_INVALID");
    }
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Madrid",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
    }).formatToParts(date);
    const get = (name) => parts.find((part) => part.type === name)?.value;
    const year = Number(get("year"));
    const month = Number(get("month"));
    const day = Number(get("day"));
    const hour = Number(get("hour"));
    const minute = Number(get("minute"));
    const second = Number(get("second"));
    const localAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
    const instantWholeSecond = Math.floor(date.getTime() / 1000) * 1000;
    const offsetMinutes = Math.round((localAsUtc - instantWholeSecond) / 60000);
    const sign = offsetMinutes >= 0 ? "+" : "-";
    const absoluteOffset = Math.abs(offsetMinutes);
    const offsetHours = String(Math.floor(absoluteOffset / 60)).padStart(2, "0");
    const offsetRemainder = String(absoluteOffset % 60).padStart(2, "0");
    return get("year") + "-" + get("month") + "-" + get("day") +
        "T" + get("hour") + ":" + get("minute") + ":" + get("second") +
        sign + offsetHours + ":" + offsetRemainder;
}

function _normalizeIssueDate(value) {
    if (value instanceof Date) {
        const parts = new Intl.DateTimeFormat("en-GB", {
            timeZone: "Europe/Madrid",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
        }).formatToParts(value);
        const get = (name) => parts.find((part) => part.type === name)?.value;
        return get("day") + "-" + get("month") + "-" + get("year");
    }
    const date = _required(value, "fechaExpedicionFactura", 10);
    if (/^\d{2}-\d{2}-\d{4}$/.test(date)) return date;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!match) throw new TypeError("AEAT_SNAPSHOT_ISSUE_DATE_INVALID");
    return match[3] + "-" + match[2] + "-" + match[1];
}

function _money(value, field) {
    if (value === null || value === undefined || value === "") {
        throw new TypeError("AEAT_SNAPSHOT_AMOUNT_INVALID:" + field);
    }
    if (typeof value === "string" &&
        !/^(0|[1-9]\d{0,11})(?:\.\d{1,2})?$/.test(value.trim())) {
        throw new TypeError("AEAT_SNAPSHOT_AMOUNT_FORMAT_INVALID:" + field);
    }
    const number = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(number) || number < 0) {
        throw new TypeError("AEAT_SNAPSHOT_AMOUNT_INVALID:" + field);
    }
    const fixed = number.toFixed(2);
    if (Math.abs(number - Number(fixed)) > 1e-8) {
        throw new TypeError("AEAT_SNAPSHOT_AMOUNT_PRECISION_INVALID:" + field);
    }
    return fixed;
}

function _taxRate(value) {
    if (value === null || value === undefined || value === "") {
        throw new TypeError("AEAT_SNAPSHOT_TAX_RATE_INVALID");
    }
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0 || number > 1) {
        throw new TypeError("AEAT_SNAPSHOT_TAX_RATE_INVALID");
    }
    const percentage = number * 100;
    const fixed = percentage.toFixed(2);
    if (Math.abs(percentage - Number(fixed)) > 1e-8) {
        throw new TypeError("AEAT_SNAPSHOT_TAX_RATE_PRECISION_INVALID");
    }
    return fixed;
}

function _assertApprovedClassification(evidence, movement, environment) {
    if (!evidence || evidence.environment !== environment || evidence.status !== "APPROVED" ||
        evidence.source !== "APPROVED_TAX_MATRIX" ||
        evidence.movementId !== movement._id ||
        evidence.movementHash?.toUpperCase() !== movement.hash?.toUpperCase()) {
        throw new TypeError("AEAT_SNAPSHOT_CLASSIFICATION_EVIDENCE_INVALID");
    }
    _required(evidence.approvalId, "classificationEvidence.approvalId");
    _required(evidence.matrixVersion, "classificationEvidence.matrixVersion");
    _required(evidence.approvedBy, "classificationEvidence.approvedBy");
    _required(evidence.approvedAt, "classificationEvidence.approvedAt");
    if (evidence.taxType !== "01" ||
        evidence.regimeKey !== "01" ||
        evidence.operationClassification !== "S1" ||
        evidence.exemptOperation ||
        evidence.reverseCharge === true) {
        throw new TypeError("AEAT_SNAPSHOT_CLASSIFICATION_PROFILE_UNSUPPORTED");
    }
}

function _assertDocumentDecision(decision, movement, payloadFiscal, environment) {
    if (!decision || decision.environment !== environment || decision.status !== "APPROVED" ||
        decision.recordType !== "RegistroAlta" ||
        decision.source !== "INVOICE_ISSUANCE" ||
        decision.emitterRole !== "EMISOR" ||
        decision.movementId !== movement._id ||
        decision.transactionId !== movement.transactionId ||
        decision.movementHash?.toUpperCase() !== movement.hash?.toUpperCase()) {
        throw new TypeError("AEAT_SNAPSHOT_DOCUMENT_DECISION_INVALID");
    }
    _required(decision.decisionId, "documentDecision.decisionId");
    _required(decision.decidedAt, "documentDecision.decidedAt");
    if (decision.invoiceNumber !== payloadFiscal.numSerieFactura ||
        _normalizeIssueDate(decision.issueDate) !== _normalizeIssueDate(payloadFiscal.fechaExpedicionFactura)) {
        throw new TypeError("AEAT_SNAPSHOT_DOCUMENT_DECISION_SOURCE_MISMATCH");
    }
}

function _assertAeatChain(chain, movement, environment) {
    if (!chain ||
        chain.environment !== environment ||
        chain.chainVersion !== AEAT_CHAIN_VERSION ||
        chain.algorithm !== AEAT_CHAIN_ALGORITHM ||
        chain.sourceMovementId !== movement._id ||
        chain.sourceMovementHash?.toUpperCase() !== movement.hash?.toUpperCase() ||
        !Number.isInteger(chain.sequenceNumber) ||
        chain.sequenceNumber < 1 ||
        typeof chain.isFirstRecord !== "boolean") {
        throw new TypeError("AEAT_SNAPSHOT_CHAIN_ALLOCATION_INVALID");
    }
    if (chain.isFirstRecord && chain.previousRecord) {
        throw new TypeError("AEAT_SNAPSHOT_FIRST_RECORD_HAS_PREVIOUS");
    }
    if (!chain.isFirstRecord && !chain.previousRecord) {
        throw new TypeError("AEAT_SNAPSHOT_PREVIOUS_AEAT_RECORD_REQUIRED");
    }
    if (chain.previousRecord &&
        chain.previousRecord.hash?.toUpperCase() === movement.hash?.toUpperCase()) {
        throw new TypeError("AEAT_SNAPSHOT_INTERNAL_HASH_CANNOT_BE_AEAT_PREVIOUS_HASH");
    }
}

function _assertSupportedFiscalSnapshot(payload) {
    if (!["F1", "F2"].includes(payload.tipoFactura) ||
        payload.tipoRectificativa ||
        payload.operacionExenta ||
        payload.inversionSujetoPasivo === true ||
        Number(payload.tipoRecargoEquivalencia || 0) !== 0 ||
        Number(payload.cuotaRecargoEquivalencia || 0) !== 0 ||
        Number(payload.importeRetencionIRPF || 0) !== 0 ||
        Number(payload.tipoRetencionIRPF || 0) !== 0 ||
        Number(payload.baseImponibleRetencion || 0) !== 0 ||
        (payload.emitidaPorTerceroODestinatario &&
            payload.emitidaPorTerceroODestinatario !== "E")) {
        throw new TypeError("AEAT_SNAPSHOT_FISCAL_FEATURE_NOT_SUPPORTED");
    }
    if (payload.claveRegimen !== "01" || payload.calificacionOperacion !== "S1") {
        throw new TypeError("AEAT_SNAPSHOT_FISCAL_CLASSIFICATION_MISMATCH");
    }
}

function _mapTaxBreakdown(payload, classificationEvidence) {
    if (!Array.isArray(payload.desgloseDetallado) ||
        payload.desgloseDetallado.length < 1 ||
        payload.desgloseDetallado.length > 12) {
        throw new TypeError("AEAT_SNAPSHOT_DETAILED_BREAKDOWN_REQUIRED");
    }
    return payload.desgloseDetallado.map((line, index) => {
        if (!line || typeof line !== "object" ||
            Object.keys(line).some((key) => ![
                "base", "tipo", "cuota", "operationDescription", "units", "magnitude",
            ].includes(key)) ||
            !Object.prototype.hasOwnProperty.call(line, "base") ||
            !Object.prototype.hasOwnProperty.call(line, "tipo") ||
            !Object.prototype.hasOwnProperty.call(line, "cuota")) {
            throw new TypeError("AEAT_SNAPSHOT_BREAKDOWN_LINE_INVALID:" + index);
        }
        return {
            impuesto: classificationEvidence.taxType,
            taxRegimeKey: classificationEvidence.regimeKey,
            operationClassification: classificationEvidence.operationClassification,
            taxRate: _taxRate(line.tipo),
            baseAmount: _money(line.base, "desgloseDetallado.base"),
            taxQuota: _money(line.cuota, "desgloseDetallado.cuota"),
        };
    });
}

function _mapRecipient(payload) {
    if (!payload.nifDestinatario && !payload.nombreRazonDestinatario) return undefined;
    return {
        nif: payload.nifDestinatario,
        legalName: payload.nombreRazonDestinatario,
        address: payload.domicilioDestinatario
            ? {
                street: payload.domicilioDestinatario.street,
                cp: payload.domicilioDestinatario.cp,
                city: payload.domicilioDestinatario.city,
                province: payload.domicilioDestinatario.province,
            }
            : undefined,
    };
}

function _mapSystemInfo(payload) {
    const info = payload.sistemaInformatico;
    if (!info || typeof info !== "object") {
        throw new TypeError("AEAT_SNAPSHOT_SYSTEM_INFO_REQUIRED");
    }
    return {
        legalName: info.nombreRazonProductor,
        nif: info.nifProductor,
        softwareName: info.sistemaInformaticoNombre,
        softwareId: info.idSistemaInformatico,
        version: info.version,
        installationNumber: info.numeroInstalacion,
        soloVerifactu: info.tipoUsoPosibleSoloVerifactu,
        multiOT: info.tipoUsoPosibleMultiOT,
        multipleOT: info.indicadorMultiplesOT,
    };
}

export function buildAeatAltaFromFiscalSnapshot({
    mode,
    environment,
    movement,
    documentDecision,
    classificationEvidence,
    aeatChain,
} = {}) {
    if (!["QA", "PRODUCTION"].includes(environment)) {
        throw new TypeError("AEAT_SNAPSHOT_ENVIRONMENT_REQUIRED");
    }
    if (!movement || !movement._id || !movement.transactionId ||
        !movement.hash || !movement.payloadFiscal ||
        typeof movement.payloadFiscal !== "object" ||
        Array.isArray(movement.payloadFiscal)) {
        throw new TypeError("AEAT_SNAPSHOT_MOVEMENT_OR_PAYLOAD_REQUIRED");
    }
    const payload = movement.payloadFiscal;
    if (environment === "PRODUCTION" &&
        (movement.isPruebaRecord === true ||
            String(movement.transactionId).startsWith("PRUEBA-") ||
            String(payload.numSerieFactura || "").startsWith("PRUEBA-") ||
            movement.recordSource === "SYNTHETIC_TEST")) {
        throw new TypeError("AEAT_SNAPSHOT_SYNTHETIC_RECORD_BLOCKED");
    }
    _assertApprovedClassification(classificationEvidence, movement, environment);
    _assertDocumentDecision(documentDecision, movement, payload, environment);
    _assertAeatChain(aeatChain, movement, environment);
    _assertSupportedFiscalSnapshot(payload);

    const taxBreakdown = _mapTaxBreakdown(payload, classificationEvidence);
    const detailedBaseCents = taxBreakdown.reduce(
        (sum, line) => sum + Math.round(Number(line.baseAmount) * 100),
        0,
    );
    const declaredBaseCents = Math.round(
        Number(_money(payload.baseImponibleOImporteNoSujeto, "baseImponibleOImporteNoSujeto")) * 100,
    );
    if (detailedBaseCents !== declaredBaseCents) {
        throw new TypeError("AEAT_SNAPSHOT_DETAILED_BASE_DOES_NOT_MATCH_AGGREGATE");
    }
    const systemInfo = _mapSystemInfo(payload);
    const issueDate = _normalizeIssueDate(payload.fechaExpedicionFactura);
    const generatedAt = _formatMadridDateTime(payload.fechaHoraHusoGenRegistro);

    const record = buildAeatAltaRecord({
        mode,
        issuer: {
            taxId: payload.idEmisorFactura,
            legalName: payload.nombreRazonEmisor,
        },
        systemInfo,
        invoiceNumber: payload.numSerieFactura,
        issueDate,
        invoiceType: payload.tipoFactura,
        operationDescription: payload.descripcionOperacion,
        recipient: _mapRecipient(payload),
        taxBreakdown,
        totalTax: _money(payload.cuotaTotal, "cuotaTotal"),
        totalAmount: _money(payload.importeTotal, "importeTotal"),
        generatedAt,
        isFirstRecord: aeatChain.isFirstRecord,
        previousRecord: aeatChain.previousRecord || null,
    });

    return Object.freeze({
        ...record,
        sourceMovementId: movement._id,
        sourceTransactionId: movement.transactionId,
        sourceMovementHash: movement.hash,
        sourcePayloadSha256: _sha256(_stable(payload)),
        documentDecisionId: documentDecision.decisionId,
        decisionId: documentDecision.decisionId,
        decisionType: "ISSUANCE",
        classificationApprovalId: classificationEvidence.approvalId,
        aeatSequenceNumber: aeatChain.sequenceNumber,
        aeatChainVersion: aeatChain.chainVersion,
        environment,
    });
}


export function buildAeatAnulacionFromCancellationDecision({
    mode,
    environment,
    cancellationMovement,
    originalInvoiceMovement,
    cancellationDecision,
    aeatChain,
} = {}) {
    if (!["QA", "PRODUCTION"].includes(environment) ||
        !["VERIFACTU", "NO_VERIFACTU"].includes(mode)) {
        throw new TypeError("AEAT_CANCELLATION_ENVIRONMENT_OR_MODE_INVALID");
    }
    const cancellationPayload = cancellationMovement?.payloadFiscal;
    const originalPayload = originalInvoiceMovement?.payloadFiscal;
    if (!cancellationMovement?._id || !cancellationMovement?.transactionId ||
        !cancellationMovement?.hash || !cancellationPayload ||
        typeof cancellationPayload !== "object" ||
        !originalInvoiceMovement?._id || !originalInvoiceMovement?.hash ||
        !originalPayload || typeof originalPayload !== "object") {
        throw new TypeError("AEAT_CANCELLATION_SOURCE_MOVEMENTS_REQUIRED");
    }
    if (!cancellationDecision ||
        cancellationDecision.status !== "APPROVED" ||
        cancellationDecision.source !== "INVOICE_CANCELLATION" ||
        cancellationDecision.recordType !== "RegistroAnulacion" ||
        cancellationDecision.environment !== environment ||
        cancellationDecision.emitterRole !== "EMISOR" ||
        cancellationDecision.cancellationMovementId !== cancellationMovement._id ||
        cancellationDecision.cancellationMovementHash?.toUpperCase() !== cancellationMovement.hash.toUpperCase() ||
        cancellationDecision.originalInvoiceMovementId !== originalInvoiceMovement._id ||
        cancellationDecision.originalInvoiceMovementHash?.toUpperCase() !== originalInvoiceMovement.hash.toUpperCase()) {
        throw new TypeError("AEAT_CANCELLATION_DECISION_INVALID");
    }
    _required(cancellationDecision.decisionId, "cancellationDecision.decisionId");
    _required(cancellationDecision.cancellationReason, "cancellationDecision.cancellationReason", 500);
    _required(cancellationDecision.approvedBy, "cancellationDecision.approvedBy");
    _formatMadridDateTime(cancellationDecision.approvedAt);

    if (environment === "PRODUCTION" &&
        (cancellationMovement.isPruebaRecord === true ||
            originalInvoiceMovement.isPruebaRecord === true ||
            String(cancellationMovement.transactionId).startsWith("PRUEBA-") ||
            String(originalPayload.numSerieFactura || "").startsWith("PRUEBA-") ||
            cancellationMovement.recordSource === "SYNTHETIC_TEST")) {
        throw new TypeError("AEAT_CANCELLATION_SYNTHETIC_RECORD_BLOCKED");
    }
    if (!["F1", "F2"].includes(originalPayload.tipoFactura) ||
        originalPayload.tipoRectificativa ||
        !originalPayload.sistemaInformatico) {
        throw new TypeError("AEAT_CANCELLATION_ORIGINAL_INVOICE_UNSUPPORTED");
    }

    _assertAeatChain(aeatChain, cancellationMovement, environment);
    const systemInfo = _mapSystemInfo(originalPayload);
    const generatedAt = _formatMadridDateTime(cancellationPayload.fechaHoraHusoGenRegistro);
    const canceledIssueDate = _normalizeIssueDate(originalPayload.fechaExpedicionFactura);
    const record = buildAeatAnulacionRecord({
        mode,
        issuer: {
            taxId: originalPayload.idEmisorFactura,
            legalName: originalPayload.nombreRazonEmisor,
        },
        systemInfo,
        canceledInvoiceNumber: originalPayload.numSerieFactura,
        canceledIssueDate,
        generatedAt,
        isFirstRecord: aeatChain.isFirstRecord,
        previousRecord: aeatChain.previousRecord || null,
    });

    return Object.freeze({
        ...record,
        sourceMovementId: cancellationMovement._id,
        sourceTransactionId: cancellationMovement.transactionId,
        sourceMovementHash: cancellationMovement.hash,
        sourcePayloadSha256: _sha256(_stable(cancellationPayload)),
        decisionId: cancellationDecision.decisionId,
        decisionType: "CANCELLATION",
        originalInvoiceMovementId: originalInvoiceMovement._id,
        originalInvoiceMovementHash: originalInvoiceMovement.hash,
        aeatSequenceNumber: aeatChain.sequenceNumber,
        aeatChainVersion: aeatChain.chainVersion,
        environment,
    });
}
