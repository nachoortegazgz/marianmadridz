import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import {
    buildAeatMovementPendingEventItem,
    buildAeatRecordPreparedEventItem,
    buildAeatXmlValidatedEventItem,
    buildAeatSigningRequestedEventItem,
    buildAeatSignedValidatedEventItem,
    buildAeatSubmissionResponseEventItem,
    buildAeatFailureEventItem,
} from "../aeatOutbox.js";
import { assertInsertAllowed } from "../dataAccessPolicy.js";
import { BUSINESS_COLLECTIONS } from "../internalConfig.js";
import {
    AEAT_SCHEMA_BUNDLE_SHA256,
    AEAT_SCHEMA_SET_VERSION,
} from "../aeatSchemaRegistry.js";

const sha = (value) => createHash("sha256").update(value, "utf8").digest("hex");
const record = (mode = "NO_VERIFACTU") => {
    const xml = "<sf:RegistroAlta>PRIVATE</sf:RegistroAlta>";
    return {
    mode,
    recordType: "RegistroAlta",
    schemaKey: "REGISTRO_ALTA",
    schemaVersion: AEAT_SCHEMA_SET_VERSION,
    schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
    environment: "QA",
    sourceMovementId: "move-qa-001",
    sourceMovementHash: "a".repeat(64),
    sourcePayloadSha256: "b".repeat(64),
    documentDecisionId: "decision-qa-001",
    classificationApprovalId: "tax-matrix-qa-001",
    aeatSequenceNumber: 1,
    recordHash: "c".repeat(64),
    xmlSha256: sha(xml),
    // Deliberately present in memory; the outbox must never persist it.
    xml,
    };
};
const validation = {
    status: "PASS",
    schemaKey: "REGISTRO_ALTA",
    schemaVersion: AEAT_SCHEMA_SET_VERSION,
    schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
    payloadXmlSha256: sha(record().xml),
    validatorVersion: "marianmadrid-aeat-validator/0.1.0+lxml-5.4.0",
    rootElement: "RegistroAlta",
    recordCount: 1,
};
const traceId = "trace-aeat-qa-001";

async function buildLifecycle(mode = "NO_VERIFACTU") {
    const prepared = await buildAeatRecordPreparedEventItem(record(mode), traceId);
    const validated = await buildAeatXmlValidatedEventItem(prepared, validation, traceId);
    const signingRequested = await buildAeatSigningRequestedEventItem(validated, {
        requestId: "sign-request-001",
        dedupeKey: "sign-dedupe-001",
        environment: "TEST_EXTERNAL",
        signingRequested: true,
        signatureProfile: "XAdES-EPES-Enveloped",
        policyOid: "urn:oid:2.16.724.1.3.1.1.2.1.9",
    }, traceId);
    const signedXml = "<sf:RegistroAlta><ds:Signature>QA</ds:Signature></sf:RegistroAlta>";
    const signed = await buildAeatSignedValidatedEventItem(signingRequested, {
        status: "SIGNED_VALIDATED",
        requestId: "sign-request-001",
        traceId,
        dedupeKey: "sign-dedupe-001",
        signedXml,
        signedXmlSha256: sha(signedXml),
        signedNode: "RegistroAlta",
        signatureProfile: "XAdES-EPES-Enveloped",
        policyOid: "urn:oid:2.16.724.1.3.1.1.2.1.9",
        certificateFingerprintSha256: "e".repeat(64),
        adapterVersion: "xades-adapter-qa/0.1.0",
        validatorVersion: "xades-validator-qa/0.1.0",
        evidence: {
            xmlSchemaValidation: "PASS",
            signatureValidation: "PASS",
            certificateValidation: "PASS",
            policyValidation: "PASS",
            certificateQualified: true,
            certificateValidAtSigning: true,
            certificateRevocationStatus: "GOOD",
            certificateTrustListStatus: "QUALIFIED",
            certificatePublicKeyAlgorithm: "RSA",
            certificatePublicKeySizeBits: 2048,
            certificateHolderRole: "ISSUER",
            inputXmlSha256: sha(record().xml),
            schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
        },
    }, traceId);
    return { prepared, validated, signingRequested, signed };
}

test("AEAT-OUTBOX-00 captures operational Wix ledger movements as pending classification metadata", async () => {
    const movement = {
        recordNature: "OPERATIONAL",
        _id: "movement-qa-001",
        transactionId: "transaction-qa-001",
        hash: "a".repeat(64),
        sequenceNumber: 7,
        numSerieFactura: "QA-2026-0007",
        fechaExpedicionFactura: "09-12-2026",
        movementType: "VENTA",
        eventType: "VENTA_LINEA",
        channelType: "PRESENCIAL",
        taxBase: 100,
        taxAmount: 21,
        totalAmount: 121,
        tipoImpositivo: 0.21,
    };
    const pending = await buildAeatMovementPendingEventItem(movement, traceId);
    assert.equal(pending.eventType, "AEAT_MOVEMENT_PENDING_CLASSIFICATION");
    assert.equal(pending.deliveryStatus, "PENDING");
    assert.equal(pending.payload.fiscalSnapshotStatus, "MISSING");
    assert.equal(pending.payload.blockingReasonCode, "FISCAL_SNAPSHOT_MISSING");
    assert.equal(pending.payload.movementSequenceNumber, 7);
    await assert.rejects(
        () => buildAeatMovementPendingEventItem({ ...movement, recordNature: "SYNTHETIC_TEST" }, traceId),
        /AEAT_MOVEMENT_PENDING_SOURCE_NOT_OPERATIONAL/,
    );
    assert.equal(Object.prototype.hasOwnProperty.call(pending.payload, "transactionId"), false);
    assert.equal(Object.prototype.hasOwnProperty.call(pending.payload, "xml"), false);
    assert.doesNotThrow(() => assertInsertAllowed(BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION, pending));
    await assert.rejects(
        () => buildAeatMovementPendingEventItem({ ...movement, hash: "not-a-hash" }, traceId),
        /AEAT_MOVEMENT_PENDING_SOURCE_INVALID/,
    );
});

test("AEAT-OUTBOX-01 creates append-only metadata events without raw XML", async () => {
    const { prepared, validated, signingRequested, signed } = await buildLifecycle();
    for (const item of [prepared, validated, signingRequested, signed]) {
        assert.doesNotThrow(() => assertInsertAllowed(BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION, item));
        assert.equal(Object.prototype.hasOwnProperty.call(item.payload, "xml"), false);
        assert.equal(Object.prototype.hasOwnProperty.call(item.payload, "signedXml"), false);
    }
    assert.equal(prepared.eventType, "AEAT_RECORD_PREPARED");
    assert.equal(validated.deliveryStatus, "VALIDATED");
    assert.equal(signingRequested.eventType, "AEAT_SIGNING_REQUESTED");
    assert.equal(signed.eventType, "AEAT_SIGNED_VALIDATED");
});

test("AEAT-OUTBOX-02 permits VERI*FACTU signing only when explicitly requested", async () => {
    const prepared = await buildAeatRecordPreparedEventItem(record("VERIFACTU"), traceId);
    const validated = await buildAeatXmlValidatedEventItem(prepared, validation, traceId);
    await assert.rejects(
        () => buildAeatSigningRequestedEventItem(validated, {
            requestId: "sign-request-002",
            dedupeKey: "sign-dedupe-002",
            environment: "TEST_EXTERNAL",
            signingRequested: false,
            signatureProfile: "XAdES-EPES-Enveloped",
            policyOid: "urn:oid:2.16.724.1.3.1.1.2.1.9",
        }, traceId),
        /AEAT_OUTBOX_SIGNING_NOT_REQUIRED/,
    );
});

test("AEAT-OUTBOX-03 refuses a signed XML digest that does not match the returned bytes", async () => {
    const { signingRequested } = await buildLifecycle();
    const signedXml = "<sf:RegistroAlta>CHANGED</sf:RegistroAlta>";
    await assert.rejects(
        () => buildAeatSignedValidatedEventItem(signingRequested, {
            status: "SIGNED_VALIDATED",
            requestId: "sign-request-001",
            traceId,
            dedupeKey: "sign-dedupe-001",
            signedXml,
            signedXmlSha256: "a".repeat(64),
            signedNode: "RegistroAlta",
            signatureProfile: "XAdES-EPES-Enveloped",
            policyOid: "urn:oid:2.16.724.1.3.1.1.2.1.9",
            certificateFingerprintSha256: "e".repeat(64),
            adapterVersion: "xades-adapter-qa/0.1.0",
            validatorVersion: "xades-validator-qa/0.1.0",
            evidence: {
                xmlSchemaValidation: "PASS",
                signatureValidation: "PASS",
                certificateValidation: "PASS",
                policyValidation: "PASS",
                certificateQualified: true,
                certificateValidAtSigning: true,
                certificateRevocationStatus: "GOOD",
                certificateTrustListStatus: "QUALIFIED",
                certificatePublicKeyAlgorithm: "RSA",
                certificatePublicKeySizeBits: 2048,
                certificateHolderRole: "ISSUER",
                inputXmlSha256: sha(record().xml),
                schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
            },
        }, traceId),
        /AEAT_OUTBOX_SIGNED_XML_DIGEST_MISMATCH/,
    );
});

test("AEAT-OUTBOX-04 appends a privacy-safe VERI*FACTU submission response event", async () => {
    const { signed } = await buildLifecycle("VERIFACTU");
    const response = await buildAeatSubmissionResponseEventItem(signed, {
        status: "ACCEPTED",
        endpointEnvironment: "TEST",
        submissionRequestId: "submission-001",
        responseCode: "2000",
        responseHash: "9".repeat(64),
        csvHash: "8".repeat(64),
        acceptedCount: 1,
        rejectedCount: 0,
    }, traceId);
    assert.equal(response.eventType, "AEAT_SUBMISSION_RESPONSE_RECEIVED");
    assert.equal(response.deliveryStatus, "ACCEPTED");
    assert.doesNotThrow(() => assertInsertAllowed(BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION, response));
});

test("AEAT-OUTBOX-05 records retryable and terminal failures without payload values", async () => {
    const prepared = await buildAeatRecordPreparedEventItem(record(), traceId);
    const retryable = await buildAeatFailureEventItem(prepared, {
        stage: "SIGNING",
        errorCode: "SIGNER_TEMPORARY_UNAVAILABLE",
        attemptNumber: 1,
        nextAttemptAt: "2026-12-08T04:00:00+01:00",
        terminal: false,
    }, traceId);
    const terminal = await buildAeatFailureEventItem(prepared, {
        stage: "XML_VALIDATION",
        errorCode: "SCHEMA_REJECTED",
        attemptNumber: 2,
        nextAttemptAt: null,
        terminal: true,
    }, traceId);
    assert.equal(retryable.deliveryStatus, "RETRYABLE_ERROR");
    assert.equal(terminal.deliveryStatus, "TERMINAL_ERROR");
    assert.doesNotThrow(() => assertInsertAllowed(BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION, retryable));
    assert.doesNotThrow(() => assertInsertAllowed(BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION, terminal));
});

test("AEAT-OUTBOX-06 refuses raw XML, missing validator proof and unsupported record types", async () => {
    const invalid = { ...record(), recordType: "RegistroEvento", schemaKey: "REGISTRO_EVENTO" };
    await assert.rejects(
        () => buildAeatRecordPreparedEventItem(invalid, traceId),
        /AEAT_OUTBOX_DECISION_TYPE_MISMATCH/,
    );
    const prepared = await buildAeatRecordPreparedEventItem(record(), traceId);
    await assert.rejects(
        () => buildAeatXmlValidatedEventItem(prepared, { ...validation, status: "FAIL" }, traceId),
        /AEAT_OUTBOX_XML_VALIDATION_MISMATCH/,
    );
});


test("AEAT-OUTBOX-07 prepares RegistroAnulacion with original-invoice linkage", async () => {
    const xml = "<sf:RegistroAnulacion>QA</sf:RegistroAnulacion>";
    const anulacion = {
        ...record("VERIFACTU"),
        recordType: "RegistroAnulacion",
        schemaKey: "REGISTRO_ANULACION",
        sourceMovementId: "move-cancel-qa-001",
        decisionId: "cancel-decision-qa-001",
        decisionType: "CANCELLATION",
        originalInvoiceMovementId: "move-original-qa-001",
        originalInvoiceMovementHash: "e".repeat(64),
        aeatSequenceNumber: 2,
        recordHash: "f".repeat(64),
        xml,
        xmlSha256: sha(xml),
    };
    const prepared = await buildAeatRecordPreparedEventItem(anulacion, traceId);
    assert.equal(prepared.payload.recordType, "RegistroAnulacion");
    assert.equal(prepared.payload.decisionType, "CANCELLATION");
    assert.equal(prepared.payload.classificationApprovalId, null);
    assert.equal(prepared.payload.originalInvoiceMovementId, "move-original-qa-001");
    assert.doesNotThrow(() => assertInsertAllowed(BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION, prepared));
});


test("AEAT-OUTBOX-08 prepares and requests XAdES for RegistroEvento without pre-signature XSD pass", async () => {
    const xml = "<sf:RegistroEvento>UNSIGNED-QA</sf:RegistroEvento>";
    const eventRecord = {
        mode: "NO_VERIFACTU",
        environment: "QA",
        recordType: "RegistroEvento",
        schemaKey: "REGISTRO_EVENTO",
        schemaVersion: AEAT_SCHEMA_SET_VERSION,
        schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
        sourceItemId: "control-event-qa-001",
        sourceItemHash: "a".repeat(64),
        sourcePayloadSha256: "b".repeat(64),
        decisionId: "event-decision-qa-001",
        decisionType: "EVENT",
        eventType: "01",
        aeatSequenceNumber: 1,
        recordHash: "c".repeat(64),
        xml,
        xmlSha256: sha(xml),
    };
    const prepared = await buildAeatRecordPreparedEventItem(eventRecord, traceId);
    assert.equal(prepared.payload.aeatEventType, "01");
    assert.equal(prepared.payload.sourceItemId, "control-event-qa-001");
    assert.equal(prepared.payload.sourceMovementId, null);
    const signingRequested = await buildAeatSigningRequestedEventItem(prepared, {
        requestId: "event-sign-request-001",
        dedupeKey: "event-sign-dedupe-001",
        environment: "TEST_EXTERNAL",
        signingRequested: true,
        signatureProfile: "XAdES-EPES-Enveloped",
        policyOid: "urn:oid:2.16.724.1.3.1.1.2.1.9",
    }, traceId);
    const signedXml = "<sf:RegistroEvento><ds:Signature>QA</ds:Signature></sf:RegistroEvento>";
    const signed = await buildAeatSignedValidatedEventItem(signingRequested, {
        status: "SIGNED_VALIDATED",
        requestId: "event-sign-request-001",
        traceId,
        dedupeKey: "event-sign-dedupe-001",
        signedXml,
        signedXmlSha256: sha(signedXml),
        signedNode: "RegistroEvento",
        signatureProfile: "XAdES-EPES-Enveloped",
        policyOid: "urn:oid:2.16.724.1.3.1.1.2.1.9",
        certificateFingerprintSha256: "e".repeat(64),
        adapterVersion: "xades-adapter-qa/0.1.0",
        validatorVersion: "xades-validator-qa/0.1.0",
        evidence: {
            inputXmlSha256: sha(xml),
            schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
            xmlSchemaValidation: "PASS",
            signatureValidation: "PASS",
            certificateValidation: "PASS",
            policyValidation: "PASS",
            certificateQualified: true,
            certificateValidAtSigning: true,
            certificateRevocationStatus: "GOOD",
            certificateTrustListStatus: "QUALIFIED",
            certificatePublicKeyAlgorithm: "RSA",
            certificatePublicKeySizeBits: 2048,
            certificateHolderRole: "ISSUER",
        },
    }, traceId);
    assert.equal(signed.eventType, "AEAT_SIGNED_VALIDATED");
    assert.equal(signed.payload.aeatEventType, "01");
    assert.equal(signed.payload.xmlSchemaValidation, "PASS");
    assert.equal(signed.payload.sourceItemId, "control-event-qa-001");
    assert.doesNotThrow(() => assertInsertAllowed(BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION, signed));
    await assert.rejects(
        () => buildAeatSubmissionResponseEventItem(signed, {
            status: "ACCEPTED",
            endpointEnvironment: "TEST",
            submissionRequestId: "event-submission-001",
            responseCode: "2000",
            responseHash: "9".repeat(64),
            csvHash: "8".repeat(64),
            acceptedCount: 1,
            rejectedCount: 0,
        }, traceId),
        /AEAT_OUTBOX_SUBMISSION_RESPONSE_INVALID/,
    );
});
