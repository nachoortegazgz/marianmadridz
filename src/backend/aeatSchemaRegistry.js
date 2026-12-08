/*
=============================================================================
MODULE: backend/aeatSchemaRegistry.js
RESPONSIBILITY: Pin the AEAT TikeV1.0 XSD bundle used by XML validation,
SOAP hand-off and XAdES hand-off contracts.
SOURCE OF TRUTH: Official AEAT/W3C files in
docs/integraciones/aeat-artifacts/2026-12-08/official/manifest.json.
=============================================================================
*/

export const AEAT_SCHEMA_SET_VERSION = "AEAT-TikeV1.0";

export const AEAT_SCHEMA_BUNDLE_SHA256 =
    "56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512";

export const AEAT_WSDL_SHA256 =
    "05919120708FF7650612FA6683C9336EAF919335D9A4DB10E86759190AF48602";

export const AEAT_SCHEMA_ARTIFACTS = Object.freeze({
    "SuministroLR.xsd": Object.freeze({
        sha256: "CBDAC8D427CC5AB5D77CA48974CAB0F35D6BB819C4C66DB361681E3710AEBA36",
        bytes: 1573,
        role: "VeriFactu request envelope and record count",
    }),
    "SuministroInformacion.xsd": Object.freeze({
        sha256: "EE4C1655175644DE44C4C25055FFEB8E5F4BB4BC3834CE8254D4222EF18C8AA1",
        bytes: 49540,
        role: "Shared invoice record types",
    }),
    "RespuestaSuministro.xsd": Object.freeze({
        sha256: "82ACF80F785643CAAC13087AAE66808ED721A13F08CA5218CF8AE81B695549EF",
        bytes: 6259,
        role: "Remittance response",
    }),
    "ConsultaLR.xsd": Object.freeze({
        sha256: "BF2CDB8FC4B95B291757A72B76D8FFFCA06A6D30D9329122CA2FD6B2D5F8F1B1",
        bytes: 3886,
        role: "Invoice record query request",
    }),
    "RespuestaConsultaLR.xsd": Object.freeze({
        sha256: "DE35063ACB8D9BA0D6AE51ACC6B595DE9C2B12333250E95E13108EF5F2670D45",
        bytes: 10058,
        role: "Invoice record query response",
    }),
    "EventosSIF.xsd": Object.freeze({
        sha256: "CC7347C6A9A57A0C8EDBC6B9DDCCE55176452D0DB0E68369477E207E9FBDD7E7",
        bytes: 30873,
        role: "NO VERI*FACTU event records",
    }),
    "xmldsig-core-schema.xsd": Object.freeze({
        sha256: "D102AD3DF7664C307E0C2C776BA4A90513B1969974D8A940BAE1A77F9F21E15D",
        bytes: 10292,
        role: "W3C XMLDSig schema import",
    }),
});

export function assertAeatSchemaBundle({
    schemaVersion,
    schemaDigestSha256,
} = {}) {
    if (schemaVersion !== AEAT_SCHEMA_SET_VERSION) {
        throw new TypeError("AEAT_SCHEMA_SET_VERSION_MISMATCH");
    }
    if (typeof schemaDigestSha256 !== "string" ||
        schemaDigestSha256.trim().toUpperCase() !== AEAT_SCHEMA_BUNDLE_SHA256) {
        throw new TypeError("AEAT_SCHEMA_BUNDLE_DIGEST_MISMATCH");
    }
    return Object.freeze({
        schemaVersion: AEAT_SCHEMA_SET_VERSION,
        schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
    });
}

export function getAeatSchemaArtifact(filename) {
    if (typeof filename !== "string" ||
        !Object.prototype.hasOwnProperty.call(AEAT_SCHEMA_ARTIFACTS, filename)) {
        throw new TypeError("AEAT_SCHEMA_ARTIFACT_UNKNOWN");
    }
    return AEAT_SCHEMA_ARTIFACTS[filename];
}
