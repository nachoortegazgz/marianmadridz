from pathlib import Path
import unittest
from lxml import etree

ROOT = Path(__file__).resolve().parents[3]
BUNDLE = ROOT / "docs" / "integraciones" / "ubl-2.1-oasis" / "xsd"
FIXTURES = Path(__file__).with_name("fixtures") / "ubl"


def compile_schema(name):
    parser = etree.XMLParser(no_network=True, resolve_entities=False, load_dtd=False)
    schema_doc = etree.parse(str(BUNDLE / "maindoc" / name), parser)
    return etree.XMLSchema(schema_doc)


class Ubl21XsdTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.invoice_schema = compile_schema("UBL-Invoice-2.1.xsd")
        cls.credit_note_schema = compile_schema("UBL-CreditNote-2.1.xsd")
        cls.parser = etree.XMLParser(no_network=True, resolve_entities=False, load_dtd=False)

    def test_invoice_f1_builder_output_validates_against_oasis_ubl_21_xsd(self):
        document = etree.parse(str(FIXTURES / "invoice-f1.xml"), self.parser)
        self.assertTrue(self.invoice_schema.validate(document), str(self.invoice_schema.error_log))

    def test_credit_notes_r1_to_r5_builder_output_validate_against_oasis_ubl_21_xsd(self):
        for series in ("r1", "r2", "r3", "r4", "r5"):
            with self.subTest(series=series):
                document = etree.parse(str(FIXTURES / f"credit-note-{series}.xml"), self.parser)
                self.assertTrue(self.credit_note_schema.validate(document), str(self.credit_note_schema.error_log))


if __name__ == "__main__":
    unittest.main()
