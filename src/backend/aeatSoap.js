/*
=============================================================================
MODULE: backend/aeatSoap.js
RESPONSIBILITY: Build a verified SOAP 1.1 request envelope for AEAT
VERI*FACTU external test endpoint.
SCOPE: No XML parsing/XSD validation, mTLS, certificate custody, HTTP call,
response parsing, retries, or business/fiscal decisions.
=============================================================================
*/
import { createHash } from "node:crypto";
import { assertAeatSchemaBundle } from "./aeatSchemaRegistry.js";
import { assertAeatEnvironmentAllowed } from "./internalConfig.js";

export const AEAT_SOAP_SERVICE_SPEC_VERSION = "1.0.3";
export const AEAT_SOAP_TEST_ENDPOINT =
    "https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP";

export const AEAT_SOAP_NAMESPACES = Object.freeze({
    envelope: "http://schemas.xmlsoap.org/soap/envelope/",
    suministro: "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroLR.xsd",
    consulta: "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/ConsultaLR.xsd",
});

const SHA256_HEX = /^[A-Fa-f0-9]{64}$/;

function _requiredText(value, field) {
    if (typeof value !== "string" || !value.trim()) {
        throw new TypeError("AEAT_SOAP_FIELD_REQUIRED:" + field);
    }
    return value.trim();
}

function _sha256(value) {
    return createHash("sha256").update(value, "utf8").digest("hex").toUpperCase();
}

/**
 * Wraps an XML payload only after an isolated, pinned-XSD validator has
 * supplied a PASS attestation matching the exact payload digest and root.
 * The attestation must be produced by the validator adapter, not frontend.
 */
export function buildAeatSoapRequest(input = {}) {
    const operation = _requiredText(input.operation, "operation");
    const environment = _requiredText(input.environment, "environment");
    try {
        assertAeatEnvironmentAllowed(environment);
    } catch {
        throw new TypeError("AEAT_SOAP_ENVIRONMENT_NOT_ENABLED");
    }

    const operationSpec = {
        RegFactuSistemaFacturacion: {
            rootElement: "RegFactuSistemaFacturacion",
            namespaceUri: AEAT_SOAP_NAMESPACES.suministro,
        },
        ConsultaFactuSistemaFacturacion: {
            rootElement: "ConsultaFactuSistemaFacturacion",
            namespaceUri: AEAT_SOAP_NAMESPACES.consulta,
        },
    }[operation];
    if (!operationSpec) {
        throw new TypeError("AEAT_SOAP_OPERATION_INVALID");
    }

    if (typeof input.payloadXml !== "string" || input.payloadXml.length === 0) {
        throw new TypeError("AEAT_SOAP_PAYLOAD_REQUIRED");
    }
    const payloadXml = input.payloadXml;
    if (/<!DOCTYPE|<!ENTITY/i.test(payloadXml)) {
        throw new TypeError("AEAT_SOAP_XML_DTD_FORBIDDEN");
    }
    if (/^\s*<\?xml/i.test(payloadXml)) {
        throw new TypeError("AEAT_SOAP_NESTED_XML_DECLARATION_FORBIDDEN");
    }

    const payloadXmlSha256 = _requiredText(
        input.payloadXmlSha256,
        "payloadXmlSha256",
    ).toUpperCase();
    const schemaDigestSha256 = _requiredText(
        input.schemaDigestSha256,
        "schemaDigestSha256",
    ).toUpperCase();
    if (!SHA256_HEX.test(payloadXmlSha256) ||
        _sha256(payloadXml) !== payloadXmlSha256) {
        throw new TypeError("AEAT_SOAP_PAYLOAD_DIGEST_MISMATCH");
    }
    if (!SHA256_HEX.test(schemaDigestSha256)) {
        throw new TypeError("AEAT_SOAP_SCHEMA_DIGEST_INVALID");
    }

    const validation = input.validation;
    if (!validation ||
        validation.status !== "PASS" ||
        validation.payloadXmlSha256 !== payloadXmlSha256 ||
        validation.schemaDigestSha256 !== schemaDigestSha256 ||
        validation.rootElement !== operationSpec.rootElement ||
        validation.namespaceUri !== operationSpec.namespaceUri ||
        typeof validation.schemaVersion !== "string" ||
        !validation.schemaVersion.trim() ||
        typeof validation.validatorVersion !== "string" ||
        !validation.validatorVersion.trim()) {
        throw new TypeError("AEAT_SOAP_XSD_VALIDATION_ATTESTATION_INVALID");
    }
    assertAeatSchemaBundle({
        schemaVersion: validation.schemaVersion,
        schemaDigestSha256,
    });

    if (operation === "RegFactuSistemaFacturacion") {
        if (!Number.isInteger(input.recordCount) ||
            input.recordCount < 1 ||
            input.recordCount > 1000) {
            throw new TypeError("AEAT_SOAP_RECORD_COUNT_INVALID");
        }
        if (validation.recordCount !== input.recordCount) {
            throw new TypeError("AEAT_SOAP_VALIDATED_RECORD_COUNT_MISMATCH");
        }
    }

    const envelopeXml =
        '<?xml version="1.0" encoding="UTF-8"?>' +
        '<soapenv:Envelope xmlns:soapenv="' + AEAT_SOAP_NAMESPACES.envelope + '">' +
        "<soapenv:Header/>" +
        "<soapenv:Body>" +
        payloadXml +
        "</soapenv:Body>" +
        "</soapenv:Envelope>";

    return Object.freeze({
        operation,
        environment,
        endpoint: AEAT_SOAP_TEST_ENDPOINT,
        serviceSpecVersion: AEAT_SOAP_SERVICE_SPEC_VERSION,
        soapVersion: "1.1",
        contentType: "text/xml; charset=utf-8",
        soapAction: "",
        envelopeXml,
        payloadXmlSha256,
        schemaVersion: validation.schemaVersion.trim(),
        schemaDigestSha256,
        validatorVersion: validation.validatorVersion.trim(),
        recordCount: operation === "RegFactuSistemaFacturacion"
            ? input.recordCount
            : null,
    });
}

/** Require a separate mTLS-capable transport; this module never sends. */
export function requireAeatSoapTransport(transport) {
    if (!transport || typeof transport.send !== "function") {
        throw new TypeError("AEAT_SOAP_MTLS_TRANSPORT_UNAVAILABLE");
    }
    return transport;
}
