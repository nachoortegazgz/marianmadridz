import { AEAT_TPV_FISCAL_WRITES_ENABLED } from "backend/internalConfig";
import { getFiscalIssuerConfig } from "backend/secretAccess";
import { isValidNifOrEuVat } from "backend/validation";
import { buildAeatSnapshotFromTpv } from "backend/aeatWixAdapter";
import { buildAeatAltaRecordXml } from "backend/aeatRecordBuilder";
import { buildVerifactuQrUrl } from "backend/aeatQr";
import { appendAeatFiscalRecordFromBuilder } from "backend/aeatFiscalLedger";
import { logger } from "backend/logger";
import { resolveAeatMadridIssueDate, resolveAeatTpvInvoiceType } from "backend/aeatTpvEmissionCore";

function deferred(code, traceId, extra = {}) {
    return Object.freeze({ status: "DEFERRED", code, traceId, ...extra });
}

function skippedMissingIssuerConfig(code, traceId, transactionId) {
    const safeCode = /^[A-Z0-9_]{3,80}$/.test(String(code || ""))
        ? String(code) : "AEAT_FISCAL_CONFIG_UNAVAILABLE";
    logger.error("AEAT TPV fiscal emission skipped: issuer configuration unavailable", {
        traceId,
        transactionId,
        status: "SKIPPED_MISSING_ISSUER_CONFIG",
        errorCode: safeCode,
        environment: "TEST_EXTERNAL",
    });
    return Object.freeze({
        status: "SKIPPED_MISSING_ISSUER_CONFIG",
        code: safeCode,
        traceId,
        ledgerPersisted: false,
        externalCommunications: false,
    });
}


function buildRecipient(record) {
    if (!record) return null;
    const taxId = String(record.taxId || "").trim().toUpperCase();
    const legalName = String(record.legalName || "").trim();
    if (!isValidNifOrEuVat(taxId) || !legalName || legalName.length > 120) {
        throw Object.assign(new Error("TPV_FISCAL_RECIPIENT_INVALID"), { code: "TPV_FISCAL_RECIPIENT_INVALID" });
    }
    if (taxId.length !== 9) {
        throw Object.assign(new Error("AEAT_RECIPIENT_TAX_ID_FORMAT_UNSUPPORTED"), { code: "AEAT_RECIPIENT_TAX_ID_FORMAT_UNSUPPORTED" });
    }
    return { taxId, legalName, validated: true };
}

export function createAeatTpvEmissionService({
    fiscalWritesEnabled = AEAT_TPV_FISCAL_WRITES_ENABLED,
    readIssuerConfig = getFiscalIssuerConfig,
    appendFiscalRecord = appendAeatFiscalRecordFromBuilder,
    now = () => new Date(),
} = {}) {
    return async function appendAeatFiscalRecordForTpvSale(saleRecord, traceId) {
    if (fiscalWritesEnabled !== true) {
        return deferred("AEAT_TPV_FISCAL_WRITES_DISABLED", traceId);
    }
    const id = String(saleRecord?._id || "").trim();
    if (!id || saleRecord?.status !== "CONFIRMADA" || saleRecord?.orderPaymentStatus !== "PAID" ||
        saleRecord?.requiresReconciliation === true) {
        return deferred("AEAT_TPV_SALE_NOT_FINALIZED", traceId);
    }
    if (!saleRecord.confirmedAt) {
        return deferred("AEAT_CONFIRMED_AT_MISSING", traceId);
    }
    const date = resolveAeatMadridIssueDate(saleRecord.confirmedAt);
    if (date.status !== "READY") return deferred(date.code, traceId);
    const eligibility = resolveAeatTpvInvoiceType({
        totalMinor: Number(saleRecord.totalVentaMinor),
        fiscalRecipient: saleRecord.fiscalRecipient || null,
    });
    if (eligibility.status !== "READY") return deferred(eligibility.code, traceId);
    let recipient;
    try {
        recipient = buildRecipient(saleRecord.fiscalRecipient || null);
    } catch (error) {
        return deferred(String(error?.code || "AEAT_RECIPIENT_INVALID"), traceId);
    }
    if (eligibility.invoiceType === "F1" && !recipient) {
        return deferred("AEAT_RECIPIENT_REQUIRED_F1", traceId);
    }

    let config;
    try {
        config = await readIssuerConfig(traceId);
    } catch (error) {
        return skippedMissingIssuerConfig(error?.code, traceId, id);
    }

    const generatedAt = now().toISOString();
    try {
        const result = await appendFiscalRecord({
            transactionId: id,
            recordType: "ALTA",
            seriesYear: date.seriesYear,
            traceId,
            buildRecord: async (context) => {
                const invoiceNumber = context.numSerie;
                const description = (Array.isArray(saleRecord.lineas) ? saleRecord.lineas : [])
                    .map((line) => String(line.concepto || "").trim())
                    .filter(Boolean)
                    .join("; ")
                    .slice(0, 500) || "Servicios de peluquería";
                const prepared = {
                    lineas: saleRecord.lineas,
                    totalVenta: saleRecord.totalVenta,
                };
                const mapped = buildAeatSnapshotFromTpv({
                    saleRecord,
                    preparation: prepared,
                    issuer: config.issuer,
                    sifConfig: config.sifConfig,
                    operationCategory: "HAIRDRESSING",
                    invoice: {
                        number: invoiceNumber,
                        issueDate: date.issueDate,
                        description,
                        fullInvoiceRequested: eligibility.invoiceType === "F1",
                        ...(recipient ? { recipient } : {}),
                    },
                });
                if (mapped.status !== "READY") {
                    throw Object.assign(new Error(mapped.code || mapped.reason || "AEAT_TPV_SNAPSHOT_NOT_READY"), {
                        code: mapped.code || "AEAT_TPV_SNAPSHOT_NOT_READY",
                    });
                }
                const chain = context.isFirstRecord
                    ? { isFirstRecord: true, previous: null }
                    : { isFirstRecord: false, previous: context.previousRecord };
                if (!context.isFirstRecord && !context.previousRecord) {
                    throw Object.assign(new Error("AEAT_FISCAL_PREVIOUS_RECORD_METADATA_INVALID"), {
                        code: "AEAT_FISCAL_PREVIOUS_RECORD_METADATA_INVALID",
                    });
                }
                const invoice = { ...mapped.aeat.invoice, number: invoiceNumber };
                const qrIssueDate = date.issueDate.split("-").reverse().join("-");
                const qrUrl = buildVerifactuQrUrl({
                    issuerTaxId: mapped.aeat.issuer.taxId,
                    invoiceNumber,
                    issueDate: qrIssueDate,
                    totalAmount: Number(saleRecord.totalVentaMinor) / 100,
                    environment: "TEST_EXTERNAL",
                });
                const qrPayload = Object.freeze({
                    mode: "PREVERIFACTU",
                    environment: "TEST_EXTERNAL",
                    url: qrUrl,
                });
                const xml = buildAeatAltaRecordXml({
                    environment: "TEST_EXTERNAL",
                    canonicalSnapshot: mapped.snapshot,
                    issuer: mapped.aeat.issuer,
                    invoice,
                    systemInfo: mapped.aeat.systemInfo,
                    chain,
                    breakdown: mapped.aeat.breakdown,
                    generatedAt,
                    ...(mapped.aeat.recipient ? { recipient: mapped.aeat.recipient } : {}),
                });
                return {
                    recordType: "ALTA",
                    ledgerRecordId: "AEAT_LEDGER_" + id,
                    snapshot: { ...mapped.snapshot, qrPayload },
                    aeatHashFields: {
                        issuerTaxId: mapped.aeat.issuer.taxId,
                        invoiceNumber,
                        issueDate: invoice.issueDate,
                        invoiceType: invoice.type,
                        totalTax: invoice.totalTax,
                        totalAmount: invoice.totalAmount,
                        previousHash: context.previousRecordHash,
                        isFirstRecord: context.isFirstRecord,
                        generatedAt,
                    },
                    payloadXml: xml.xml,
                };
            },
        });
        if (result?.code === "AEAT_OUTBOX_ENQUEUE_PENDING") {
            return Object.freeze({
                status: "PENDING_OUTBOX",
                code: result.code,
                traceId,
                ledgerRecordId: result.ledgerRecordId || null,
                ledgerPersisted: true,
                outboxPersisted: false,
            });
        }
        if (result?.ok !== true) return deferred(result?.code || "AEAT_FISCAL_APPEND_FAILED", traceId);
        return Object.freeze({
            status: result.idempotent ? "ALREADY_APPENDED" : "APPENDED_TEST_EXTERNAL",
            code: null,
            traceId,
            ledgerRecordId: result.ledgerRecord?.ledgerRecordId || null,
            numSerie: result.ledgerRecord?.numSerie || null,
            invoiceType: eligibility.invoiceType,
            ledgerPersisted: true,
            outboxPersisted: true,
        });
    } catch (error) {
        const candidateCode = String(error?.code || "");
        const errorCode = /^[A-Z0-9_]{3,80}$/.test(candidateCode)
            ? candidateCode
            : "AEAT_TPV_EMISSION_FAILED";
        logger.error("AEAT TPV emission deferred", {
            traceId,
            transactionId: id,
            errorCode,
        });
        return deferred(errorCode, traceId);
    }
    };
}

export const appendAeatFiscalRecordForTpvSale = createAeatTpvEmissionService();
