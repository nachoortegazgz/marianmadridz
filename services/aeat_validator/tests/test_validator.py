from pathlib import Path
from copy import deepcopy
import json
import tempfile
from unittest.mock import patch
from lxml import etree
import unittest

from services.aeat_validator import validator as validator_module
from services.aeat_validator.validator import (
    AEAT_SCHEMA_BUNDLE_SHA256,
    AEAT_SCHEMA_SET_VERSION,
    SCHEMA_SPECS,
    LocalOnlyResolver,
    _compiled_schema,
    validate_xml,
    summarize_submission_response,
    verify_pinned_bundle,
)


class AeatXmlValidatorTests(unittest.TestCase):
    def setUp(self):
        self.base = {
            "schema_version": AEAT_SCHEMA_SET_VERSION,
            "schema_digest_sha256": AEAT_SCHEMA_BUNDLE_SHA256,
        }

    def test_pinned_bundle_integrity(self):
        manifest = verify_pinned_bundle()
        self.assertEqual(manifest["schemaBundleSha256"], AEAT_SCHEMA_BUNDLE_SHA256)

    def test_local_prueba_aeat_response_is_xsd_validated_and_summarized(self):
        fixture_path = Path(__file__).with_name("fixtures") / "aeat-response-prueba.xml"
        xml = fixture_path.read_text(encoding="utf-8")
        result = summarize_submission_response(
            xml,
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
            expected_record_count=1,
        )
        self.assertEqual(result["status"], "ACCEPTED")
        self.assertEqual(result["overallStatus"], "Correcto")
        self.assertEqual(result["waitSeconds"], 5)
        self.assertEqual(result["recordCount"], 1)
        self.assertEqual(result["records"][0]["status"], "Correcto")
        self.assertEqual(result["records"][0]["errorCode"], None)

        partial_xml = (
            xml.replace(
                "<sfR:EstadoEnvio>Correcto</sfR:EstadoEnvio>",
                "<sfR:EstadoEnvio>ParcialmenteCorrecto</sfR:EstadoEnvio>",
            )
            .replace(
                "<sfR:EstadoRegistro>Correcto</sfR:EstadoRegistro>",
                "<sfR:EstadoRegistro>AceptadoConErrores</sfR:EstadoRegistro>"
                "<sfR:CodigoErrorRegistro>123</sfR:CodigoErrorRegistro>"
                "<sfR:DescripcionErrorRegistro>PRUEBA - ERROR SINTETICO</sfR:DescripcionErrorRegistro>",
            )
        )
        partial = summarize_submission_response(
            partial_xml,
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
            expected_record_count=1,
        )
        self.assertEqual(partial["status"], "PARTIAL")
        self.assertEqual(partial["records"][0]["status"], "AceptadoConErrores")
        self.assertEqual(partial["records"][0]["errorCode"], 123)

        mismatch = summarize_submission_response(
            xml,
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
            expected_record_count=2,
        )
        self.assertEqual(mismatch["status"], "RESPONSE_RECORD_COUNT_MISMATCH")

    def test_local_prueba_remittance_and_embedded_alta_match_pinned_xsd(self):
        fixture_path = Path(__file__).with_name("fixtures") / "aeat-reg-factu-prueba.xml"
        xml = fixture_path.read_text(encoding="utf-8")
        self.assertIn("prueba", fixture_path.name.lower())
        self.assertIn("B00000001", xml)
        self.assertIn("PRUEBA-INSTALACION-001", xml)

        remittance = validate_xml(
            xml,
            "REG_FACTU",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(remittance["status"], "PASS", remittance["errors"])
        self.assertEqual(remittance["recordCount"], 1)

        root = etree.fromstring(xml.encode("utf-8"))
        record = root.find(
            ".//{https://www2.agenciatributaria.gob.es/static_files/common/"
            "internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroInformacion.xsd}RegistroAlta"
        )
        self.assertIsNotNone(record)
        record_xml = etree.tostring(record, encoding="unicode")
        alta = validate_xml(
            record_xml,
            "REGISTRO_ALTA",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(alta["status"], "PASS", alta["errors"])


    def test_r1_and_r5_rectificative_records_validate_against_pinned_xsd(self):
        fixture_path = Path(__file__).with_name("fixtures") / "aeat-reg-factu-prueba.xml"
        xml = fixture_path.read_text(encoding="utf-8")
        root = etree.fromstring(xml.encode("utf-8"))
        namespace = SCHEMA_SPECS["REGISTRO_ALTA"]["namespace"]
        record = root.find(f".//{{{namespace}}}RegistroAlta")
        self.assertIsNotNone(record)
        original = etree.fromstring(etree.tostring(record))

        tipo_factura = original.find(f"{{{namespace}}}TipoFactura")
        self.assertIsNotNone(tipo_factura)
        tipo_factura.text = "R1"
        rect_type = etree.Element(f"{{{namespace}}}TipoRectificativa")
        rect_type.text = "I"
        facturas = etree.Element(f"{{{namespace}}}FacturasRectificadas")
        rectified = etree.SubElement(facturas, f"{{{namespace}}}IDFacturaRectificada")
        for tag, value in (
            ("IDEmisorFactura", "B00000001"),
            ("NumSerieFactura", "PRUEBA-SERIE-0001"),
            ("FechaExpedicionFactura", "08-12-2026"),
        ):
            etree.SubElement(rectified, f"{{{namespace}}}{tag}").text = value
        index = list(original).index(tipo_factura)
        original.insert(index + 1, rect_type)
        original.insert(index + 2, facturas)
        for tag, value in (
            ("BaseImponibleOimporteNoSujeto", "-100.00"),
            ("CuotaRepercutida", "-21.00"),
            ("CuotaTotal", "-21.00"),
            ("ImporteTotal", "-121.00"),
        ):
            node = original.find(f".//{{{namespace}}}{tag}")
            self.assertIsNotNone(node)
            node.text = value
        r1 = validate_xml(
            etree.tostring(original, encoding="unicode"),
            "REGISTRO_ALTA",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(r1["status"], "PASS", r1["errors"])

        r5_root = etree.fromstring(etree.tostring(original))
        r5_root.find(f"{{{namespace}}}TipoFactura").text = "R5"
        recipients = r5_root.find(f"{{{namespace}}}Destinatarios")
        self.assertIsNotNone(recipients)
        r5_root.remove(recipients)
        r5 = validate_xml(
            etree.tostring(r5_root, encoding="unicode"),
            "REGISTRO_ALTA",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(r5["status"], "PASS", r5["errors"])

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


    def test_manifest_digest_tampering_is_rejected(self):
        manifest = verify_pinned_bundle()
        manifest["schemaBundleSha256"] = "0" * 64
        with tempfile.TemporaryDirectory() as temporary:
            manifest_path = Path(temporary) / "manifest.json"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            with patch.object(validator_module, "MANIFEST_PATH", manifest_path):
                with self.assertRaisesRegex(RuntimeError, "AEAT_SCHEMA_BUNDLE_INTEGRITY_FAILURE"):
                    verify_pinned_bundle()

    def test_secure_parser_explicitly_disables_network_and_external_entity_loading(self):
        original_parser = etree.XMLParser
        with patch.object(validator_module.etree, "XMLParser", wraps=original_parser) as parser_factory:
            validator_module._secure_parser()
        options = parser_factory.call_args.kwargs
        self.assertIs(options["no_network"], True)
        self.assertIs(options["load_dtd"], False)
        self.assertIs(options["resolve_entities"], False)
        self.assertIs(options["huge_tree"], False)

    def test_positive_and_negative_registro_anulacion_are_validated_offline(self):
        fixture_path = Path(__file__).with_name("fixtures") / "aeat-reg-factu-prueba.xml"
        source_root = etree.fromstring(fixture_path.read_bytes())
        namespace = SCHEMA_SPECS["REGISTRO_ALTA"]["namespace"]
        alta = source_root.find(f".//{{{namespace}}}RegistroAlta")
        self.assertIsNotNone(alta)

        anulacion = etree.Element(f"{{{namespace}}}RegistroAnulacion", nsmap={"sf": namespace})
        etree.SubElement(anulacion, f"{{{namespace}}}IDVersion").text = "1.0"
        invoice_id = etree.SubElement(anulacion, f"{{{namespace}}}IDFactura")
        etree.SubElement(invoice_id, f"{{{namespace}}}IDEmisorFacturaAnulada").text = "B00000001"
        etree.SubElement(invoice_id, f"{{{namespace}}}NumSerieFacturaAnulada").text = "PRUEBA-SERIE-0001"
        etree.SubElement(invoice_id, f"{{{namespace}}}FechaExpedicionFacturaAnulada").text = "08-12-2026"
        chain = etree.SubElement(anulacion, f"{{{namespace}}}Encadenamiento")
        etree.SubElement(chain, f"{{{namespace}}}PrimerRegistro").text = "S"
        anulacion.append(deepcopy(alta.find(f"{{{namespace}}}SistemaInformatico")))
        etree.SubElement(anulacion, f"{{{namespace}}}FechaHoraHusoGenRegistro").text = "2026-12-08T12:00:00+01:00"
        etree.SubElement(anulacion, f"{{{namespace}}}TipoHuella").text = "01"
        etree.SubElement(anulacion, f"{{{namespace}}}Huella").text = "A1A264FA26BA1B20389A986E3EDD67A45084B05167509982B5470CA71A2A1A8B"

        valid = validate_xml(
            etree.tostring(anulacion, encoding="unicode"),
            "REGISTRO_ANULACION",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(valid["status"], "PASS", valid["errors"])

        invalid_anulacion = deepcopy(anulacion)
        invalid_anulacion.remove(invalid_anulacion.find(f"{{{namespace}}}Huella"))
        invalid = validate_xml(
            etree.tostring(invalid_anulacion, encoding="unicode"),
            "REGISTRO_ANULACION",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(invalid["status"], "FAIL")

    def test_negative_alta_and_rectificative_xml_are_rejected(self):
        fixture_path = Path(__file__).with_name("fixtures") / "aeat-reg-factu-prueba.xml"
        source_root = etree.fromstring(fixture_path.read_bytes())
        namespace = SCHEMA_SPECS["REGISTRO_ALTA"]["namespace"]
        alta = source_root.find(f".//{{{namespace}}}RegistroAlta")
        self.assertIsNotNone(alta)

        invalid_alta = deepcopy(alta)
        invalid_alta.remove(invalid_alta.find(f"{{{namespace}}}TipoFactura"))
        alta_result = validate_xml(
            etree.tostring(invalid_alta, encoding="unicode"),
            "REGISTRO_ALTA",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(alta_result["status"], "FAIL")

        invalid_rectificative = deepcopy(alta)
        tipo_factura = invalid_rectificative.find(f"{{{namespace}}}TipoFactura")
        tipo_factura.text = "R1"
        rect_type = etree.Element(f"{{{namespace}}}TipoRectificativa")
        rect_type.text = "X"
        invalid_rectificative.insert(list(invalid_rectificative).index(tipo_factura) + 1, rect_type)
        rect_result = validate_xml(
            etree.tostring(invalid_rectificative, encoding="unicode"),
            "REGISTRO_ALTA",
            schema_version=self.base["schema_version"],
            schema_digest_sha256=self.base["schema_digest_sha256"],
        )
        self.assertEqual(rect_result["status"], "FAIL")



if __name__ == "__main__":
    unittest.main()
