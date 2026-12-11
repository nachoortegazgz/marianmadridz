/*
=============================================================================
MODULE: backend/aeatSif.js
RESPONSIBILITY: AEAT SIF mode and external-signing hand-off contract.
SCOPE: No XML generation, XSD validation, certificate custody, cryptographic
signing, AEAT transport, or Wix CMS writes are performed by this module.
=============================================================================
*/
import { createHash } from "node:crypto";
import { assertAeatSchemaBundle } from "./aeatSchemaRegistry.js";
import { resolveAeatEnvironment } from "./internalConfig.js";

export const AEAT_SIF_MODE = Object.freeze({
    VERIFACTU: "VERIFACTU",
    NO_VERIFACTU: "NO_VERIFACTU",
});

export const AEAT_SIGNABLE_RECORDS = Object.freeze([
    "RegistroAlta",
    "RegistroAnulacion",
    "RegistroEvento",
]);

export const AEAT_SIGNATURE_SPEC = Object.freeze({
    version: "0.1.5",
    profile: "XAdES-EPES-Enveloped",
    algorithm: "RSA-SHA256",
    canonicalizationAlgorithm: "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
    signatureMethodAlgorithm: "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256",
    digestMethodAlgorithm: "http://www.w3.org/2001/04/xmlenc#sha256",
    envelopedTransformAlgorithm: "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
    xadesNamespace: "http://uri.etsi.org/01903/v1.3.2#",
    policyOid: "urn:oid:2.16.724.1.3.1.1.2.1.9",
    policyUrl: "https://sede.administracion.gob.es/politica_de_firma_anexo_1.pdf",
    policyDigestAlgorithm: "http://www.w3.org/2000/09/xmldsig#sha1",
    policyDigestValue: "G7roucf600+f03r/o0bAOQ6WAs0=",
});

const SHA256_HEX = /^[A-Fa-f0-9]{64}$/;
const HEX_FINGERPRINT = /^[A-Fa-f0-9]{64}$/;

function _required(value, field) {
    if (typeof value !== "string" || !value.trim()) {
        throw new TypeError("AEAT_SIF_FIELD_REQUIRED:" + field);
    }
    return value.trim();
}

function _sha256(value) {
    return createHash("sha256").update(value, "utf8").digest("hex").toUpperCase();
}

/**
 * Resolves the legal signature requirement from the selected SIF mode.
 * VERI*FACTU does not require per-record XAdES or event records; a voluntary
 * signature can be requested for invoice records. NO_VERI*FACTU requires
 * signing every generated Alta, Anulacion and Evento record.
 */
export function resolveAeatSignatureRequirement({
    mode,
    recordType,
    signingRequested = false,
} = {}) {
    if (!Object.values(AEAT_SIF_MODE).includes(mode)) {
        throw new TypeError("AEAT_SIF_MODE_INVALID");
    }
    if (!AEAT_SIGNABLE_RECORDS.includes(recordType)) {
        throw new TypeError("AEAT_SIF_RECORD_TYPE_INVALID");
    }
    if (typeof signingRequested !== "boolean") {
        throw new TypeError("AEAT_SIF_SIGNING_REQUEST_FLAG_INVALID");
    }

    if (mode === AEAT_SIF_MODE.NO_VERIFACTU) {
        return Object.freeze({
            required: true,
            shouldSign: true,
            reason: "NO_VERIFACTU_REQUIRES_XADES_FOR_EACH_GENERATED_RECORD",
        });
    }

    if (recordType === "RegistroEvento") {
        if (signingRequested) {
            throw new TypeError("AEAT_VERIFACTU_EVENT_RECORD_NOT_IN_REQUIRED_FLOW");
        }
        return Object.freeze({
            required: false,
            shouldSign: false,
            reason: "VERIFACTU_DOES_NOT_REQUIRE_EVENT_RECORDS",
        });
    }

    return Object.freeze({
        required: false,
        shouldSign: signingRequested,
        reason: signingRequested
            ? "VERIFACTU_OPTIONAL_SIGNATURE_EXPLICITLY_REQUESTED"
            : "VERIFACTU_SIGNATURE_NOT_REQUIRED",
    });
}

/**
 * Builds a secret-free request for an isolated XAdES adapter.
 * TEST_EXTERNAL is the only enabled environment in this implementation.
 * The adapter must independently validate the pinned XSD and signature.
 */
export function buildAeatSignatureContract(input = {}) {
    const requirement = resolveAeatSignatureRequirement(input);
    if (!requirement.shouldSign) {
        throw new TypeError("AEAT_SIGNATURE_NOT_REQUIRED_OR_REQUESTED");
    }

    const environment = _required(input.environment, "environment");
    try { resolveAeatEnvironment(environment); }
    catch { throw new TypeError("AEAT_SIGNATURE_ENVIRONMENT_NOT_ENABLED"); }

    if (typeof input.xml !== "string" || input.xml.length === 0) {
        throw new TypeError("AEAT_SIF_FIELD_REQUIRED:xml");
    }
    const xml = input.xml;
    const xmlSha256 = _required(input.xmlSha256, "xmlSha256").toUpperCase();
    const schemaDigestSha256 = _required(
        input.schemaDigestSha256,
        "schemaDigestSha256",
    ).toUpperCase();

    if (!SHA256_HEX.test(xmlSha256) || _sha256(xml) !== xmlSha256) {
        throw new TypeError("AEAT_SIGNATURE_XML_DIGEST_MISMATCH");
    }
    if (!SHA256_HEX.test(schemaDigestSha256)) {
        throw new TypeError("AEAT_SIGNATURE_SCHEMA_DIGEST_INVALID");
    }
    assertAeatSchemaBundle({
        schemaVersion: input.schemaVersion,
        schemaDigestSha256,
    });

    return Object.freeze({
        contractVersion: "xades-adapter-contract-0.1",
        requestId: _required(input.requestId, "requestId"),
        traceId: _required(input.traceId, "traceId"),
        dedupeKey: _required(input.dedupeKey, "dedupeKey"),
        mode: input.mode,
        signedNode: input.recordType,
        aeatSignatureSpecVersion: AEAT_SIGNATURE_SPEC.version,
        schemaVersion: _required(input.schemaVersion, "schemaVersion"),
        schemaDigestSha256,
        xmlSha256,
        xml,
        profile: AEAT_SIGNATURE_SPEC.profile,
        algorithm: AEAT_SIGNATURE_SPEC.algorithm,
        canonicalizationAlgorithm: AEAT_SIGNATURE_SPEC.canonicalizationAlgorithm,
        signatureMethodAlgorithm: AEAT_SIGNATURE_SPEC.signatureMethodAlgorithm,
        digestMethodAlgorithm: AEAT_SIGNATURE_SPEC.digestMethodAlgorithm,
        envelopedTransformAlgorithm: AEAT_SIGNATURE_SPEC.envelopedTransformAlgorithm,
        xadesNamespace: AEAT_SIGNATURE_SPEC.xadesNamespace,
        policyOid: AEAT_SIGNATURE_SPEC.policyOid,
        policyUrl: AEAT_SIGNATURE_SPEC.policyUrl,
        policyDigestAlgorithm: AEAT_SIGNATURE_SPEC.policyDigestAlgorithm,
        policyDigestValue: AEAT_SIGNATURE_SPEC.policyDigestValue,
        environment,
    });
}

/** Returns a signer only when the isolated adapter exposes the required API. */
export function requireAeatSigningAdapter(adapter) {
    if (!adapter || typeof adapter.signXml !== "function") {
        throw new TypeError("AEAT_SIGNING_ADAPTER_UNAVAILABLE");
    }
    return adapter;
}

/**
 * Validates response correlation and evidence assertions from the isolated
 * adapter. This is not a local XMLDSig verifier and does not replace it.
 */
export function validateAeatSigningResponse(request, response) {
    if (!request || !response || response.status !== "SIGNED") {
        throw new TypeError("AEAT_SIGNING_RESPONSE_NOT_SIGNED");
    }

    for (const field of ["requestId", "traceId", "dedupeKey", "signedNode"]) {
        if (response[field] !== (field === "signedNode" ? request.signedNode : request[field])) {
            throw new TypeError("AEAT_SIGNING_RESPONSE_CORRELATION_MISMATCH:" + field);
        }
    }

    if (response.signatureProfile !== request.profile ||
        response.policyOid !== request.policyOid ||
        response.canonicalizationAlgorithm !== request.canonicalizationAlgorithm ||
        response.signatureMethodAlgorithm !== request.signatureMethodAlgorithm ||
        response.digestMethodAlgorithm !== request.digestMethodAlgorithm ||
        response.envelopedTransformAlgorithm !== request.envelopedTransformAlgorithm ||
        response.xadesNamespace !== request.xadesNamespace) {
        throw new TypeError("AEAT_SIGNING_RESPONSE_POLICY_MISMATCH");
    }

    if (typeof response.signedXml !== "string" || response.signedXml.length === 0) {
        throw new TypeError("AEAT_SIF_FIELD_REQUIRED:signedXml");
    }
    const signedXml = response.signedXml;
    const signedXmlSha256 = _required(
        response.signedXmlSha256,
        "signedXmlSha256",
    ).toUpperCase();
    if (!SHA256_HEX.test(signedXmlSha256) ||
        _sha256(signedXml) !== signedXmlSha256) {
        throw new TypeError("AEAT_SIGNING_RESPONSE_DIGEST_MISMATCH");
    }

    const fingerprint = _required(
        response.certificateFingerprintSha256,
        "certificateFingerprintSha256",
    ).toUpperCase();
    if (!HEX_FINGERPRINT.test(fingerprint)) {
        throw new TypeError("AEAT_SIGNING_CERTIFICATE_FINGERPRINT_INVALID");
    }

    const evidence = response.evidence;
    if (!evidence ||
        evidence.inputXmlSha256 !== request.xmlSha256 ||
        evidence.schemaDigestSha256 !== request.schemaDigestSha256 ||
        evidence.xmlSchemaValidation !== "PASS" ||
        evidence.signatureValidation !== "PASS" ||
        evidence.certificateValidation !== "PASS" ||
        evidence.policyValidation !== "PASS" ||
        evidence.certificateQualified !== true ||
        evidence.certificateValidAtSigning !== true ||
        evidence.certificateRevocationStatus !== "GOOD" ||
        evidence.certificateTrustListStatus !== "QUALIFIED" ||
        evidence.certificatePublicKeyAlgorithm !== "RSA" ||
        !Number.isInteger(evidence.certificatePublicKeySizeBits) ||
        evidence.certificatePublicKeySizeBits < 1024 ||
        !["ISSUER", "AUTHORIZED_REPRESENTATIVE"].includes(evidence.certificateHolderRole) ||
        typeof response.validatorVersion !== "string" ||
        !response.validatorVersion.trim()) {
        throw new TypeError("AEAT_SIGNING_RESPONSE_EVIDENCE_INCOMPLETE");
    }

    return Object.freeze({
        status: "SIGNED_VALIDATED",
        requestId: request.requestId,
        traceId: request.traceId,
        dedupeKey: request.dedupeKey,
        signedNode: request.signedNode,
        signedXml,
        signedXmlSha256,
        certificateFingerprintSha256: fingerprint,
        signatureProfile: request.profile,
        policyOid: request.policyOid,
        adapterVersion: _required(response.adapterVersion, "adapterVersion"),
        validatorVersion: response.validatorVersion.trim(),
        evidence: Object.freeze({ ...evidence }),
    });
}
