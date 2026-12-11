import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { AEAT_SCHEMA_BUNDLE_SHA256, AEAT_SCHEMA_SET_VERSION } from "../aeatSchemaRegistry.js";

import {
    AEAT_SIF_MODE,
    buildAeatSignatureContract,
    resolveAeatSignatureRequirement,
    requireAeatSigningAdapter,
    validateAeatSigningResponse,
} from "../aeatSif.js";

const sha256 = (value) => createHash("sha256").update(value, "utf8").digest("hex").toUpperCase();

function validRequest(overrides = {}) {
    const xml = "<RegistroAlta xmlns='urn:test'><Id>QA-1</Id></RegistroAlta>";
    return {
        mode: AEAT_SIF_MODE.NO_VERIFACTU,
        recordType: "RegistroAlta",
        requestId: "req-qa-1",
        traceId: "trace-qa-1",
        dedupeKey: "dedupe-qa-1",
        schemaVersion: AEAT_SCHEMA_SET_VERSION,
        schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
        xml,
        xmlSha256: sha256(xml),
        environment: "TEST_EXTERNAL",
        ...overrides,
    };
}

test("AEAT-SIF-01 NO_VERI*FACTU requires signing for every generated record", () => {
    for (const recordType of ["RegistroAlta", "RegistroAnulacion", "RegistroEvento"]) {
        assert.equal(
            resolveAeatSignatureRequirement({
                mode: AEAT_SIF_MODE.NO_VERIFACTU,
                recordType,
            }).shouldSign,
            true,
        );
    }
});

test("AEAT-SIF-02 VERI*FACTU does not require signatures or event records", () => {
    assert.deepEqual(
        resolveAeatSignatureRequirement({
            mode: AEAT_SIF_MODE.VERIFACTU,
            recordType: "RegistroAlta",
        }),
        {
            required: false,
            shouldSign: false,
            reason: "VERIFACTU_SIGNATURE_NOT_REQUIRED",
        },
    );
    assert.throws(
        () => resolveAeatSignatureRequirement({
            mode: AEAT_SIF_MODE.VERIFACTU,
            recordType: "RegistroEvento",
            signingRequested: true,
        }),
        /AEAT_VERIFACTU_EVENT_RECORD_NOT_IN_REQUIRED_FLOW/,
    );
});

test("AEAT-SIF-03 voluntary VERI*FACTU signature requires explicit request", () => {
    assert.equal(
        resolveAeatSignatureRequirement({
            mode: AEAT_SIF_MODE.VERIFACTU,
            recordType: "RegistroAlta",
            signingRequested: true,
        }).shouldSign,
        true,
    );
});

test("AEAT-SIF-04 builds a secret-free external signing request with exact XML digest", () => {
    const request = buildAeatSignatureContract(validRequest());
    assert.equal(request.signedNode, "RegistroAlta");
    assert.equal(request.profile, "XAdES-EPES-Enveloped");
    assert.equal(request.algorithm, "RSA-SHA256");
    assert.equal(request.environment, "TEST_EXTERNAL");
    assert.equal("privateKey" in request, false);
    assert.equal("certificate" in request, false);
});

test("AEAT-SIF-05 rejects production environment and digest mismatch", () => {
    assert.throws(
        () => buildAeatSignatureContract(validRequest({ environment: "PRODUCTION" })),
        /AEAT_SIGNATURE_ENVIRONMENT_NOT_ENABLED/,
    );
    assert.throws(
        () => buildAeatSignatureContract(validRequest({ xmlSha256: "B".repeat(64) })),
        /AEAT_SIGNATURE_XML_DIGEST_MISMATCH/,
    );
});

test("AEAT-SIF-06 validates signed response correlation, digest and validator evidence", () => {
    const request = buildAeatSignatureContract(validRequest());
    const signedXml = "<RegistroAlta xmlns='urn:test'><Id>QA-1</Id><Signature/></RegistroAlta>";
    const response = {
        status: "SIGNED",
        requestId: request.requestId,
        traceId: request.traceId,
        dedupeKey: request.dedupeKey,
        signedNode: request.signedNode,
        signedXml,
        signedXmlSha256: sha256(signedXml),
        certificateFingerprintSha256: "C".repeat(64),
        signatureProfile: request.profile,
        policyOid: request.policyOid,
        canonicalizationAlgorithm: request.canonicalizationAlgorithm,
        signatureMethodAlgorithm: request.signatureMethodAlgorithm,
        digestMethodAlgorithm: request.digestMethodAlgorithm,
        envelopedTransformAlgorithm: request.envelopedTransformAlgorithm,
        xadesNamespace: request.xadesNamespace,
        adapterVersion: "adapter-test-1",
        validatorVersion: "validator-test-1",
        evidence: {
            inputXmlSha256: request.xmlSha256,
            schemaDigestSha256: request.schemaDigestSha256,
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
    };
    assert.equal(validateAeatSigningResponse(request, response).status, "SIGNED_VALIDATED");
    assert.throws(
        () => validateAeatSigningResponse(request, { ...response, traceId: "wrong" }),
        /AEAT_SIGNING_RESPONSE_CORRELATION_MISMATCH:traceId/,
    );
    assert.throws(
        () => validateAeatSigningResponse(request, {
            ...response,
            evidence: { ...response.evidence, signatureValidation: "FAIL" },
        }),
        /AEAT_SIGNING_RESPONSE_EVIDENCE_INCOMPLETE/,
    );
});

test("AEAT-SIF-07 requires an explicit signer adapter", () => {
    assert.throws(() => requireAeatSigningAdapter(null), /AEAT_SIGNING_ADAPTER_UNAVAILABLE/);
    const adapter = { signXml: async () => ({ status: "SIGNED" }) };
    assert.equal(requireAeatSigningAdapter(adapter), adapter);
});

test("AEAT-SIF-08 preserves the exact XML string including boundary whitespace", () => {
    const xml = " \n<RegistroAlta xmlns='urn:test'><Id>QA-1</Id></RegistroAlta>\n ";
    const request = buildAeatSignatureContract(validRequest({
        xml,
        xmlSha256: sha256(xml),
    }));
    assert.equal(request.xml, xml);
    assert.equal(request.xmlSha256, sha256(xml));
});

test("AEAT-SIF-09 preserves exact signed XML bytes including boundary whitespace", () => {
    const request = buildAeatSignatureContract(validRequest());
    const signedXml = " \n<RegistroAlta xmlns='urn:test'><Id>QA-1</Id><Signature/></RegistroAlta>\n ";
    const response = {
        status: "SIGNED",
        requestId: request.requestId,
        traceId: request.traceId,
        dedupeKey: request.dedupeKey,
        signedNode: request.signedNode,
        signedXml,
        signedXmlSha256: sha256(signedXml),
        certificateFingerprintSha256: "C".repeat(64),
        signatureProfile: request.profile,
        policyOid: request.policyOid,
        canonicalizationAlgorithm: request.canonicalizationAlgorithm,
        signatureMethodAlgorithm: request.signatureMethodAlgorithm,
        digestMethodAlgorithm: request.digestMethodAlgorithm,
        envelopedTransformAlgorithm: request.envelopedTransformAlgorithm,
        xadesNamespace: request.xadesNamespace,
        adapterVersion: "adapter-test-1",
        validatorVersion: "validator-test-1",
        evidence: {
            inputXmlSha256: request.xmlSha256,
            schemaDigestSha256: request.schemaDigestSha256,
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
    };
    assert.equal(validateAeatSigningResponse(request, response).signedXml, signedXml);
});
