import unittest
from xml.etree import ElementTree

from services.aeat_validator.qr import build_aeat_qr_svg


VALID_URL = (
    "https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR"
    "?nif=B12345674&numserie=TEST-2026-00001&fecha=11-12-2026&importe=121.00"
)


class AeatQrTests(unittest.TestCase):
    def test_generates_svg_with_level_m_quiet_zone_and_physical_dimensions(self):
        result = build_aeat_qr_svg(VALID_URL)
        self.assertEqual(result["environment"], "TEST_EXTERNAL")
        self.assertEqual(result["payloadUrl"], VALID_URL)
        self.assertEqual(result["errorCorrection"], "M")
        self.assertEqual(result["quietZoneModules"], 4)
        self.assertEqual(result["sizeMm"], 35)
        self.assertGreaterEqual(result["matrixModules"], 29)
        self.assertTrue(result["svg"].startswith("<svg "))
        root = ElementTree.fromstring(result["svg"])
        self.assertEqual(root.attrib["width"], "35mm")
        self.assertEqual(root.attrib["height"], "35mm")
        self.assertIn("viewBox", root.attrib)
        self.assertIn("shape-rendering", result["svg"])

    def test_allows_only_aeat_external_test_endpoints(self):
        for url in (
            "https://www2.agenciatributaria.gob.es/wlpl/TIKE-CONT/ValidarQR?nif=x",
            "https://example.com/wlpl/TIKE-CONT/ValidarQR?nif=x",
            "http://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR?nif=x",
            "https://user:pass@prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR?nif=x",
            "https://prewww2.aeat.es:443/wlpl/TIKE-CONT/ValidarQR?nif=x",
            "https://prewww2.aeat.es/wlpl/TIKE-CONT/other?nif=x",
        ):
            with self.subTest(url=url):
                with self.assertRaisesRegex(ValueError, "AEAT_QR_URL_NOT_ALLOWED"):
                    build_aeat_qr_svg(url)

    def test_rejects_production_and_invalid_size(self):
        with self.assertRaisesRegex(ValueError, "AEAT_QR_ENVIRONMENT_NOT_ENABLED"):
            build_aeat_qr_svg(VALID_URL, environment="PRODUCTION")
        for size in (29, 41, True, 35.0):
            with self.subTest(size=size):
                with self.assertRaisesRegex(ValueError, "AEAT_QR_PHYSICAL_SIZE_INVALID"):
                    build_aeat_qr_svg(VALID_URL, size_mm=size)

    def test_rejects_empty_or_oversized_url(self):
        for url in ("", "x" * 2049):
            with self.subTest(url_length=len(url)):
                with self.assertRaisesRegex(ValueError, "AEAT_QR_URL_INVALID"):
                    build_aeat_qr_svg(url)


if __name__ == "__main__":
    unittest.main()
