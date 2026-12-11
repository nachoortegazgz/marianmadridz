import unittest
from pathlib import Path
from services.aeat_validator.validator import AEAT_SCHEMA_BUNDLE_SHA256, AEAT_SCHEMA_SET_VERSION, validate_xml

class ConsultaRequestSchemaTests(unittest.TestCase):
    def test_consulta_request_fixture_matches_pinned_aeat_xsd(self):
        fixture = Path(__file__).resolve().parents[2] / "aeat_validator" / "tests" / "fixtures" / "aeat-consulta-request-prueba.xml"
        xml = fixture.read_bytes()
        result = validate_xml(xml, "CONSULTA",
            schema_version=AEAT_SCHEMA_SET_VERSION,
            schema_digest_sha256=AEAT_SCHEMA_BUNDLE_SHA256)
        self.assertEqual(result["status"], "PASS", result["errors"])

if __name__ == "__main__":
    unittest.main()
