import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { AEAT_SCHEMA_BUNDLE_SHA256, AEAT_SCHEMA_SET_VERSION } from "../aeatSchemaRegistry.js";

import {
    AEAT_SOAP_TEST_ENDPOINT,
    buildAeatSoapRequest,
    requireAeatSoapTransport,
} from "../aeatSoap.js";

const sha256 = (value) => createHash("sha256").update(value, "utf8").digest("hex").toUpperCase();

function validInput(overrides = {}) {
    const payloadXml =
        "<sfLR:RegFactuSistemaFacturacion xmlns:sfLR='https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroLR.xsd' />";
    const payloadXmlSha256 = sha256(payloadXml);
    const schemaDigestSha256 = AEAT_SCHEMA_BUNDLE_SHA256;
    return {
        operation: "RegFactuSistemaFacturacion",
        environment: "TEST_EXTERNAL",
        payloadXml,
        payloadXmlSha256,
        schemaDigestSha256,
        recordCount: 1,
        validation: {
            status: "PASS",
            payloadXmlSha256,
            schemaDigestSha256,
            rootElement: "RegFactuSistemaFacturacion",
            namespaceUri: "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroLR.xsd",
            schemaVersion: AEAT_SCHEMA_SET_VERSION,
            validatorVersion: "xsd-validator-test-1",
            recordCount: 1,
        },
        ...overrides,
    };
}

test("AEAT-SOAP-01 builds SOAP 1.1 document/literal request for AEAT test endpoint", () => {
    const request = buildAeatSoapRequest(validInput());
    assert.equal(request.endpoint, AEAT_SOAP_TEST_ENDPOINT);
    assert.equal(request.soapVersion, "1.1");
    assert.equal(request.contentType, "text/xml; charset=utf-8");
    assert.equal(request.soapAction, "");
    assert.match(request.envelopeXml, /<soapenv:Envelope/);
    assert.match(request.envelopeXml, /<soapenv:Body>/);
    assert.match(request.envelopeXml, /RegFactuSistemaFacturacion/);
});

test("AEAT-SOAP-02 enforces exact payload digest and pinned XSD attestation", () => {
    const input = validInput();
    assert.throws(
        () => buildAeatSoapRequest({ ...input, payloadXmlSha256: "B".repeat(64) }),
        /AEAT_SOAP_PAYLOAD_DIGEST_MISMATCH/,
    );
    assert.throws(
        () => buildAeatSoapRequest({
            ...input,
            validation: { ...input.validation, status: "FAIL" },
        }),
        /AEAT_SOAP_XSD_VALIDATION_ATTESTATION_INVALID/,
    );
});

test("AEAT-SOAP-03 rejects DTD/entity payloads and production environment", () => {
    const input = validInput();
    const unsafeXml = "<!DOCTYPE x [<!ENTITY e SYSTEM 'file:///etc/passwd'>]><x>&e;</x>";
    assert.throws(
        () => buildAeatSoapRequest({
            ...input,
            payloadXml: unsafeXml,
            payloadXmlSha256: sha256(unsafeXml),
        }),
        /AEAT_SOAP_XML_DTD_FORBIDDEN/,
    );
    const xmlWithDeclaration = "<?xml version='1.0'?><RegFactuSistemaFacturacion />";
    assert.throws(
        () => buildAeatSoapRequest({
            ...input,
            payloadXml: xmlWithDeclaration,
            payloadXmlSha256: sha256(xmlWithDeclaration),
        }),
        /AEAT_SOAP_NESTED_XML_DECLARATION_FORBIDDEN/,
    );
    assert.throws(
        () => buildAeatSoapRequest({ ...input, environment: "PRODUCTION" }),
        /AEAT_SOAP_ENVIRONMENT_NOT_ENABLED/,
    );
});

test("AEAT-SOAP-04 enforces the AEAT maximum of 1,000 records per remittance", () => {
    const input = validInput();
    assert.doesNotThrow(() => buildAeatSoapRequest({
        ...input,
        recordCount: 1000,
        validation: { ...input.validation, recordCount: 1000 },
    }));
    assert.throws(
        () => buildAeatSoapRequest({
            ...input,
            recordCount: 2,
            validation: { ...input.validation, recordCount: 1 },
        }),
        /AEAT_SOAP_VALIDATED_RECORD_COUNT_MISMATCH/,
    );
    for (const recordCount of [0, 1001, 1.5, "1"]) {
        assert.throws(
            () => buildAeatSoapRequest({ ...input, recordCount }),
            /AEAT_SOAP_RECORD_COUNT_INVALID/,
        );
    }
});

test("AEAT-SOAP-05 supports the WSDL query operation with its own XSD namespace", () => {
    const payloadXml =
        "<sfLRC:ConsultaFactuSistemaFacturacion xmlns:sfLRC='https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/ConsultaLR.xsd' />";
    const payloadXmlSha256 = sha256(payloadXml);
    const schemaDigestSha256 = AEAT_SCHEMA_BUNDLE_SHA256;
    const request = buildAeatSoapRequest({
        operation: "ConsultaFactuSistemaFacturacion",
        environment: "TEST_EXTERNAL",
        payloadXml,
        payloadXmlSha256,
        schemaDigestSha256,
        validation: {
            status: "PASS",
            payloadXmlSha256,
            schemaDigestSha256,
            rootElement: "ConsultaFactuSistemaFacturacion",
            namespaceUri: "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/ConsultaLR.xsd",
            schemaVersion: AEAT_SCHEMA_SET_VERSION,
            validatorVersion: "xsd-validator-test-1",
        },
    });
    assert.equal(request.operation, "ConsultaFactuSistemaFacturacion");
    assert.equal(request.recordCount, null);
});

test("AEAT-SOAP-06 requires a separate mTLS transport adapter", () => {
    assert.throws(
        () => requireAeatSoapTransport(null),
        /AEAT_SOAP_MTLS_TRANSPORT_UNAVAILABLE/,
    );
    const transport = { send: async () => ({ status: "RESPONSE_UNKNOWN" }) };
    assert.equal(requireAeatSoapTransport(transport), transport);
});
