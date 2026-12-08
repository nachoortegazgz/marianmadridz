import test from "node:test";
import assert from "node:assert/strict";

import { buildAeatAltaFromFiscalSnapshot } from "../aeatSnapshotAdapter.js";

const movement = {
    _id: "move-qa-001",
    transactionId: "tx-qa-001",
    hash: "A".repeat(64),
    payloadFiscal: {
        idEmisorFactura: "89890001K",
        nombreRazonEmisor: "MARIANMADRID QA",
        nifDestinatario: "B12345678",
        nombreRazonDestinatario: "CLIENTE QA",
        domicilioDestinatario: {
            street: "CALLE QA 1",
            cp: "28001",
            city: "MADRID",
            province: "MADRID",
        },
        emitidaPorTerceroODestinatario: "E",
        numSerieFactura: "PRUEBA-20261208-0000001",
        fechaExpedicionFactura: "2026-12-08",
        tipoFactura: "F1",
        tipoRectificativa: null,
        descripcionOperacion: "PRUEBA SINTETICA NO FISCAL",
        importeTotal: 110,
        baseImponibleOImporteNoSujeto: 100,
        cuotaTotal: 10,
        tipoImpositivo: 0.1,
        tipoRecargoEquivalencia: 0,
        cuotaRecargoEquivalencia: 0,
        importeRetencionIRPF: 0,
        tipoRetencionIRPF: 0,
        baseImponibleRetencion: 0,
        claveRegimen: "01",
        calificacionOperacion: "S1",
        operacionExenta: null,
        inversionSujetoPasivo: false,
        sistemaInformatico: {
            sistemaInformaticoNombre: "MARIANMADRIDZ QA SIF",
            idSistemaInformatico: "MM",
            version: "0.1.0-qa",
            numeroInstalacion: "QA-001",
            tipoUsoPosibleSoloVerifactu: "S",
            tipoUsoPosibleMultiOT: "N",
            indicadorMultiplesOT: "N",
            nifProductor: "89890001K",
            nombreRazonProductor: "MARIANMADRID QA",
        },
        fechaHoraHusoGenRegistro: new Date("2026-12-08T02:00:00.000Z"),
        desgloseDetallado: [{
            base: 100,
            tipo: 0.1,
            cuota: 10,
            operationDescription: "PRUEBA SINTETICA",
            units: 1,
            magnitude: 1,
        }],
        // These are internal ledger hashes and must never feed AEAT chain.
        huella: "B".repeat(64),
        huellaAnterior: "C".repeat(64),
    },
};
const documentDecision = {
    environment: "QA",
    decisionId: "decision-qa-001",
    status: "APPROVED",
    recordType: "RegistroAlta",
    source: "INVOICE_ISSUANCE",
    emitterRole: "EMISOR",
    movementId: movement._id,
    transactionId: movement.transactionId,
    movementHash: movement.hash,
    invoiceNumber: movement.payloadFiscal.numSerieFactura,
    issueDate: movement.payloadFiscal.fechaExpedicionFactura,
    decidedAt: "2026-12-08T03:00:00+01:00",
};
const classificationEvidence = {
    environment: "QA",
    approvalId: "tax-matrix-qa-001",
    status: "APPROVED",
    source: "APPROVED_TAX_MATRIX",
    movementId: movement._id,
    movementHash: movement.hash,
    taxType: "01",
    regimeKey: "01",
    operationClassification: "S1",
    exemptOperation: null,
    reverseCharge: false,
    matrixVersion: "QA-MATRIX-1.0",
    approvedBy: "QA-APPROVER",
    approvedAt: "2026-12-08T03:00:00+01:00",
};
const aeatChain = {
    environment: "QA",
    chainVersion: "AEAT-CHAIN-1.0",
    algorithm: "AEAT-VERIFACTU-HUELLA-SHA256",
    sequenceNumber: 1,
    sourceMovementId: movement._id,
    sourceMovementHash: movement.hash,
    isFirstRecord: true,
    previousRecord: null,
};

test("AEAT-SNAPSHOT-01 adapts a fiscal snapshot only with separate approvals and AEAT chain", () => {
    const result = buildAeatAltaFromFiscalSnapshot({
        mode: "VERIFACTU",
        environment: "QA",
        movement,
        documentDecision,
        classificationEvidence,
        aeatChain,
    });
    assert.equal(result.recordType, "RegistroAlta");
    assert.equal(result.sourceMovementId, movement._id);
    assert.equal(result.sourceMovementHash, movement.hash);
    assert.equal(result.aeatSequenceNumber, 1);
    assert.equal(result.schemaKey, "REGISTRO_ALTA");
    assert.match(result.xml, /<sf:FechaHoraHusoGenRegistro>2026-12-08T03:00:00\+01:00/);
    assert.notEqual(result.recordHash, movement.payloadFiscal.huella);
    assert.notEqual(result.recordHash, movement.payloadFiscal.huellaAnterior);
});

test("AEAT-SNAPSHOT-02 rejects missing document decision or tax matrix approval", () => {
    assert.throws(
        () => buildAeatAltaFromFiscalSnapshot({
            mode: "VERIFACTU",
            environment: "QA",
            movement,
            classificationEvidence,
            aeatChain,
        }),
        /AEAT_SNAPSHOT_DOCUMENT_DECISION_INVALID/,
    );
    assert.throws(
        () => buildAeatAltaFromFiscalSnapshot({
            mode: "VERIFACTU",
            environment: "QA",
            movement,
            documentDecision,
            aeatChain,
        }),
        /AEAT_SNAPSHOT_CLASSIFICATION_EVIDENCE_INVALID/,
    );
});

test("AEAT-SNAPSHOT-03 rejects internal hash as AEAT previous hash", () => {
    assert.throws(
        () => buildAeatAltaFromFiscalSnapshot({
            mode: "VERIFACTU",
            environment: "QA",
            movement,
            documentDecision,
            classificationEvidence,
            aeatChain: {
                ...aeatChain,
                isFirstRecord: false,
                previousRecord: {
                    issuerTaxId: "89890001K",
                    invoiceNumber: "PREVIOUS",
                    issueDate: "07-12-2026",
                    hash: movement.hash,
                },
            },
        }),
        /AEAT_SNAPSHOT_INTERNAL_HASH_CANNOT_BE_AEAT_PREVIOUS_HASH/,
    );
});

test("AEAT-SNAPSHOT-04 rejects unsupported fiscal conditions and missing breakdown", () => {
    assert.throws(
        () => buildAeatAltaFromFiscalSnapshot({
            mode: "VERIFACTU",
            environment: "QA",
            movement: {
                ...movement,
                payloadFiscal: { ...movement.payloadFiscal, inversionSujetoPasivo: true },
            },
            documentDecision,
            classificationEvidence,
            aeatChain,
        }),
        /AEAT_SNAPSHOT_FISCAL_FEATURE_NOT_SUPPORTED/,
    );
    assert.throws(
        () => buildAeatAltaFromFiscalSnapshot({
            mode: "VERIFACTU",
            environment: "QA",
            movement: {
                ...movement,
                payloadFiscal: { ...movement.payloadFiscal, desgloseDetallado: [] },
            },
            documentDecision,
            classificationEvidence,
            aeatChain,
        }),
        /AEAT_SNAPSHOT_DETAILED_BREAKDOWN_REQUIRED/,
    );
});

test("AEAT-SNAPSHOT-05 blocks synthetic records in production environment", () => {
    assert.throws(
        () => buildAeatAltaFromFiscalSnapshot({
            mode: "VERIFACTU",
            environment: "PRODUCTION",
            movement,
            documentDecision,
            classificationEvidence,
            aeatChain,
        }),
        /AEAT_SNAPSHOT_SYNTHETIC_RECORD_BLOCKED/,
    );
});
