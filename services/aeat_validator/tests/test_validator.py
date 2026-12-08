import unittest
from pathlib import Path

from services.aeat_validator.validator import (
    AEAT_SCHEMA_BUNDLE_SHA256,
    AEAT_SCHEMA_SET_VERSION,
    SCHEMA_SPECS,
    LocalOnlyResolver,
    _compiled_schema,
    validate_xml,
    verify_pinned_bundle,
)


class AeatXmlValidatorTests(unittest.TestCase):
    def setUp(self):
        self.base = {
            "schema_version": AEAT_SCHEMA_SET_VERSION,
            "schema_digest_sha256": AEAT_SCHEMA_BUNDLE_SHA256,
        }


    def test_official_xsd_accepts_synthetic_registro_alta_fixture(self):
        fixture = (
            Path(__file__).resolve().parents[3]
            / "docs" / "integraciones" / "aeat-artifacts" / "2026-12-08"
            / "fixtures" / "RegistroAlta-PRUEBA-QA.xml"
        )
        result = validate_xml(
            fixture.read_bytes(),
            "REGISTRO_ALTA",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(result["status"], "PASS")
        self.assertEqual(result["rootElement"], "RegistroAlta")

    def test_official_xsd_accepts_synthetic_registro_anulacion_fixture(self):
        fixture = (
            Path(__file__).resolve().parents[3]
            / "docs" / "integraciones" / "aeat-artifacts" / "2026-12-08"
            / "fixtures" / "RegistroAnulacion-PRUEBA-QA.xml"
        )
        result = validate_xml(
            fixture.read_bytes(),
            "REGISTRO_ANULACION",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(result["status"], "PASS")
        self.assertEqual(result["rootElement"], "RegistroAnulacion")

    def test_official_xsd_accepts_synthetic_remittance_with_two_records(self):
        fixture = (
            Path(__file__).resolve().parents[3]
            / "docs" / "integraciones" / "aeat-artifacts" / "2026-12-08"
            / "fixtures" / "RegFactuSistemaFacturacion-PRUEBA-QA.xml"
        )
        result = validate_xml(
            fixture.read_bytes(),
            "REG_FACTU",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(result["status"], "PASS")
        self.assertEqual(result["recordCount"], 2)

    def test_pinned_bundle_integrity(self):
        manifest = verify_pinned_bundle()
        self.assertEqual(manifest["schemaBundleSha256"], AEAT_SCHEMA_BUNDLE_SHA256)

    def test_all_supported_xsd_schemas_compile_offline(self):
        for schema_key in SCHEMA_SPECS:
            with self.subTest(schema_key=schema_key):
                self.assertIsNotNone(_compiled_schema(schema_key))

    def test_rejects_unknown_schema_key(self):
        with self.assertRaisesRegex(ValueError, "AEAT_SCHEMA_KEY_UNKNOWN"):
            validate_xml(
                "<x/>",
                "UNKNOWN",
                schema_version=self.base["schema_version"],
                schema_digest_sha256=self.base["schema_digest_sha256"],
            )

    def test_rejects_wrong_schema_version_and_digest(self):
        with self.assertRaisesRegex(ValueError, "AEAT_SCHEMA_SET_VERSION_MISMATCH"):
            validate_xml(
                "<x/>",
                "REG_FACTU",
                schema_version="TikeV0.9",
                schema_digest_sha256=self.base["schema_digest_sha256"],
            )
        with self.assertRaisesRegex(ValueError, "AEAT_SCHEMA_BUNDLE_DIGEST_MISMATCH"):
            validate_xml(
                "<x/>",
                "REG_FACTU",
                schema_version=self.base["schema_version"],
                schema_digest_sha256="0" * 64,
            )

    def test_rejects_dtd_and_entity_payloads_without_resolving_them(self):
        xml = b"<!DOCTYPE x [<!ENTITY e SYSTEM 'file:///etc/passwd'>]><x>&e;</x>"
        result = validate_xml(
            xml,
            "REG_FACTU",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(result["status"], "FAIL")
        self.assertEqual(result["errors"][0]["code"], "AEAT_XML_DTD_OR_ENTITY_FORBIDDEN")
        self.assertNotIn("rootElement", result)

    def test_rejects_malformed_xml(self):
        result = validate_xml(
            "<RegFactuSistemaFacturacion",
            "REG_FACTU",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(result["status"], "FAIL")
        self.assertEqual(result["errors"][0]["code"], "AEAT_XML_NOT_WELL_FORMED")

    def test_rejects_wrong_root_or_namespace(self):
        result = validate_xml(
            "<Wrong xmlns='urn:not-aeat'/>",
            "REG_FACTU",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(result["status"], "FAIL")
        self.assertEqual(result["errors"][0]["code"], "AEAT_XML_ROOT_OR_NAMESPACE_MISMATCH")

    def test_schema_failure_does_not_echo_xml_values(self):
        namespace = SCHEMA_SPECS["REGISTRO_ALTA"]["namespace"]
        xml = f"<sf:RegistroAlta xmlns:sf='{namespace}'><SecretTaxValue>123</SecretTaxValue></sf:RegistroAlta>"
        result = validate_xml(
            xml,
            "REGISTRO_ALTA",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(result["status"], "FAIL")
        self.assertNotIn("123", str(result))
        self.assertNotIn("SecretTaxValue", str(result))

    def test_resolver_blocks_unknown_remote_imports(self):
        resolver = LocalOnlyResolver()
        with self.assertRaisesRegex(OSError, "AEAT_EXTERNAL_SCHEMA_RESOLUTION_BLOCKED"):
            resolver.resolve("https://evil.example/schema.xsd", None, None)


if __name__ == "__main__":
    unittest.main()
