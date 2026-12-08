import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import {
    buildAeatRecordPreparedEventItem,
    buildAeatXmlValidatedEventItem,
    buildAeatSigningRequestedEventItem,
    buildAeatSignedValidatedEventItem,
    buildAeatSubmissionResponseEventItem,
    buildAeatFailureEventItem,
} from "../aeatOutbox.js";
import { assertInsertAllowed } from "../dataAccessPolicy.js";
import { BUSINESS_COLLECTIONS } from "../internalConfig.js";

const sha = (value) => createHash("sha256").update(value, "utf8").digest("hex");
const record = (mode = "NO_VERIFACTU") => ({
    mode,
    recordType: "RegistroAlta",
    schemaKey: "REGISTRO_ALTA",
    schemaVersion: "AEAT-TikeV1.0",
    schemaDigestSha256: "f".repeat(64),
    environment: "QA",
    sourceMovementId: "move-qa-001",
    sourceMovementHash: "a".repeat(64),
    sourcePayloadSha256: "b".repeat(64),
    documentDecisionId: "decision-qa-001",
    classificationApprovalId: "tax-matrix-qa-001",
    aeatSequenceNumber: 1,
    recordHash: "c".repeat(64),
    xmlSha256: "d".repeat(64),
    // Deliberately present in memory; the outbox must never persist it.
    xml: "<sf:RegistroAlta>PRIVATE</sf:RegistroAlta>",
});
const validation = {
    status: "PASS",
    schemaKey: "REGISTRO_ALTA",
    schemaVersion: "AEAT-TikeV1.0",
    schemaDigestSha256: "f".repeat(64),
    payloadXmlSha256: "d".repeat(64),
    validatorVersion: "marianmadrid-aeat-validator/0.1.0+lxml-5.4.0",
    rootElement: "RegistroAlta",
    recordCount: 1,
};
const traceId = "trace-aeat-qa-001";

async function buildLifecycle() {
    const prepared = await buildAeatRecordPreparedEventItem(record(), traceId);
    const validated = await buildAeatXmlValidatedEventItem(prepared, validation, traceId);
    const signingRequested = await buildAeatSigningRequestedEventItem(validated, {
        requestId: "sign-request-001",
        signatureProfile: "XAdES-EPES-Enveloped",
        policyOid: "urn:oid:2.16.724.1.3.1.1.2.1.9",
    }, traceId);
    const signedXml = "<sf:RegistroAlta><ds:Signature>QA</ds:Signature></sf:RegistroAlta>";
    const signed = await buildAeatSignedValidatedEventItem(signingRequested, {
        status: "SIGNED",
        signedXml,
        signedXmlSha256: sha(signedXml),
        signedNode: "RegistroAlta",
        signatureProfile: "XAdES-EPES-Enveloped",
        policyOid: "urn:oid:2.16.724.1.3.1.1.2.1.9",
        certificateFingerprintSha256: "e".repeat(64),
        adapterVersion: "xades-adapter-qa/0.1.0",
        validatorVersion: "xades-validator-qa/0.1.0",
        evidence: {
            validation: "PASS",
            inputXmlSha256: "d".repeat(64),
            schemaDigestSha256: "f".repeat(64),
        },
    }, traceId);
    return { prepared, validated, signingRequested, signed };
}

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

test("AEAT-OUTBOX-02 refuses signing in VERI*FACTU mode", async () => {
    const prepared = await buildAeatRecordPreparedEventItem(record("VERIFACTU"), traceId);
    const validated = await buildAeatXmlValidatedEventItem(prepared, validation, traceId);
    await assert.rejects(
        () => buildAeatSigningRequestedEventItem(validated, {
            requestId: "sign-request-002",
            signatureProfile: "XAdES-EPES-Enveloped",
            policyOid: "urn:oid:2.16.724.1.3.1.1.2.1.9",
        }, traceId),
        /AEAT_OUTBOX_SIGNING_REQUEST_INVALID/,
    );
});

test("AEAT-OUTBOX-03 refuses a signed XML digest that does not match the returned bytes", async () => {
    const { signingRequested } = await buildLifecycle();
    const signedXml = "<sf:RegistroAlta>CHANGED</sf:RegistroAlta>";
    await assert.rejects(
        () => buildAeatSignedValidatedEventItem(signingRequested, {
            status: "SIGNED",
            signedXml,
            signedXmlSha256: "a".repeat(64),
            signedNode: "RegistroAlta",
            signatureProfile: "XAdES-EPES-Enveloped",
            policyOid: "urn:oid:2.16.724.1.3.1.1.2.1.9",
            certificateFingerprintSha256: "e".repeat(64),
            adapterVersion: "xades-adapter-qa/0.1.0",
            validatorVersion: "xades-validator-qa/0.1.0",
            evidence: {
                validation: "PASS",
                inputXmlSha256: "d".repeat(64),
                schemaDigestSha256: "f".repeat(64),
            },
        }, traceId),
        /AEAT_OUTBOX_SIGNED_XML_DIGEST_MISMATCH/,
    );
});

test("AEAT-OUTBOX-04 appends a privacy-safe AEAT submission response event", async () => {
    const { signed } = await buildLifecycle();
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
        /AEAT_OUTBOX_RECORD_METADATA_INVALID/,
    );
    const prepared = await buildAeatRecordPreparedEventItem(record(), traceId);
    await assert.rejects(
        () => buildAeatXmlValidatedEventItem(prepared, { ...validation, status: "FAIL" }, traceId),
        /AEAT_OUTBOX_XML_VALIDATION_MISMATCH/,
    );
});
