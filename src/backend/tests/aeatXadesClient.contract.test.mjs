import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import { createAeatXadesClient } from "../aeatXadesClient.js";
import { AEAT_SCHEMA_BUNDLE_SHA256, AEAT_SCHEMA_SET_VERSION } from "../aeatSchemaRegistry.js";
import { AEAT_SIGNATURE_SPEC } from "../aeatSif.js";

const sha = (value) => createHash("sha256").update(value, "utf8").digest("hex").toUpperCase();
const xml = "<sf:RegistroAlta>QA</sf:RegistroAlta>";
const bearer = "qa-bearer-token-with-sufficient-length-0001";
const endpoint = "https://xades.example.com/api/sign";

function requestInput() {
    return {
        mode: "NO_VERIFACTU",
        recordType: "RegistroAlta",
        signingRequested: true,
        environment: "TEST_EXTERNAL",
        requestId: "request-qa-001",
        traceId: "trace-qa-001",
        dedupeKey: "dedupe-qa-001",
        schemaVersion: AEAT_SCHEMA_SET_VERSION,
        schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
        xml,
        xmlSha256: sha(xml),
    };
}

function signedResponse(request) {
    const signedXml = "<sf:RegistroAlta><ds:Signature>QA</ds:Signature></sf:RegistroAlta>";
    return {
        status: "SIGNED",
        requestId: request.requestId,
        traceId: request.traceId,
        dedupeKey: request.dedupeKey,
        signedNode: request.signedNode,
        signatureProfile: request.profile,
        policyOid: request.policyOid,
        canonicalizationAlgorithm: request.canonicalizationAlgorithm,
        signatureMethodAlgorithm: request.signatureMethodAlgorithm,
        digestMethodAlgorithm: request.digestMethodAlgorithm,
        envelopedTransformAlgorithm: request.envelopedTransformAlgorithm,
        xadesNamespace: request.xadesNamespace,
        signedXml,
        signedXmlSha256: sha(signedXml),
        certificateFingerprintSha256: "a".repeat(64),
        adapterVersion: "xades-adapter-qa/0.1.0",
        validatorVersion: "xades-validator-qa/0.1.0",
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
}

test("AEAT-XADES-CLIENT-01 sends authenticated TEST_EXTERNAL request and validates signer evidence", async () => {
    let captured;
    const client = createAeatXadesClient({
        getSecretValueImpl: async (name) => {
            if (name === "AEAT_XADES_ADAPTER_ENDPOINT") return endpoint;
            if (name === "AEAT_XADES_ADAPTER_BEARER") return bearer;
            return null;
        },
        fetchImpl: async (url, options) => {
            captured = { url, options };
            const request = JSON.parse(options.body);
            return { ok: true, status: 200, json: async () => signedResponse(request) };
        },
    });
    const result = await client.signXml(requestInput());
    assert.equal(result.status, "SIGNED_VALIDATED");
    assert.equal(result.signatureProfile, AEAT_SIGNATURE_SPEC.profile);
    assert.equal(captured.url, endpoint);
    assert.equal(captured.options.headers.Authorization, "Bearer " + bearer);
    assert.equal(captured.options.headers["Idempotency-Key"], "dedupe-qa-001");
    assert.equal(captured.options.headers["X-Trace-Id"], "trace-qa-001");
    assert.equal(captured.options.headers["X-Request-Id"], "request-qa-001");
    assert.equal(captured.options.redirect, "error");
    assert.equal(JSON.parse(captured.options.body).xml, xml);
});

test("AEAT-XADES-CLIENT-02 fails closed when adapter secrets are absent", async () => {
    const client = createAeatXadesClient({
        getSecretValueImpl: async () => null,
        fetchImpl: async () => { throw new Error("must not be called"); },
    });
    await assert.rejects(
        () => client.signXml(requestInput()),
        /AEAT_XADES_ADAPTER_NOT_CONFIGURED/,
    );
});

test("AEAT-XADES-CLIENT-03 rejects insecure or credential-bearing endpoints", async () => {
    const client = createAeatXadesClient({
        getSecretValueImpl: async (name) =>
            name === "AEAT_XADES_ADAPTER_ENDPOINT"
                ? "http://xades.example.com/sign"
                : bearer,
        fetchImpl: async () => { throw new Error("must not be called"); },
    });
    await assert.rejects(
        () => client.signXml(requestInput()),
        /AEAT_XADES_ADAPTER_ENDPOINT_INVALID/,
    );
});

test("AEAT-XADES-CLIENT-04 records network ambiguity without retrying", async () => {
    const client = createAeatXadesClient({
        getSecretValueImpl: async (name) =>
            name === "AEAT_XADES_ADAPTER_ENDPOINT" ? endpoint : bearer,
        fetchImpl: async () => { throw new Error("socket reset"); },
    });
    await assert.rejects(
        () => client.signXml(requestInput()),
        (error) => error.code === "AEAT_XADES_ADAPTER_RESPONSE_UNKNOWN" &&
            error.requestId === "request-qa-001",
    );
});

test("AEAT-XADES-CLIENT-05 rejects signer correlation and HTTP failures", async () => {
    const mismatchClient = createAeatXadesClient({
        getSecretValueImpl: async (name) =>
            name === "AEAT_XADES_ADAPTER_ENDPOINT" ? endpoint : bearer,
        fetchImpl: async (_url, options) => {
            const request = JSON.parse(options.body);
            const response = signedResponse(request);
            response.requestId = "wrong-request";
            return { ok: true, status: 200, json: async () => response };
        },
    });
    await assert.rejects(
        () => mismatchClient.signXml(requestInput()),
        /AEAT_SIGNING_RESPONSE_CORRELATION_MISMATCH:requestId/,
    );

    const httpClient = createAeatXadesClient({
        getSecretValueImpl: async (name) =>
            name === "AEAT_XADES_ADAPTER_ENDPOINT" ? endpoint : bearer,
        fetchImpl: async () => ({ ok: false, status: 503 }),
    });
    await assert.rejects(
        () => httpClient.signXml(requestInput()),
        /AEAT_XADES_ADAPTER_HTTP_ERROR/,
    );
});
