import unittest
import httpx
from pathlib import Path
from unittest.mock import patch
from lxml import etree
from services.aeat_validator.validator import AEAT_SCHEMA_BUNDLE_SHA256, AEAT_SCHEMA_SET_VERSION, validate_xml
from services.aeat_gateway.worker import _build_remittance, _invoice_identity, _summarize_consultation, _soap_envelope, _read_bounded_response, MAX_AEAT_RESPONSE_BYTES, _extract_aeat_csv

INFO = "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroInformacion.xsd"
RESP = "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/RespuestaConsultaLR.xsd"

class TransportXmlTests(unittest.TestCase):
    def setUp(self):
        self.record = f'''<sf:RegistroAlta xmlns:sf="{INFO}">
          <sf:IDFactura><sf:IDEmisorFactura>B00000001</sf:IDEmisorFactura>
          <sf:NumSerieFactura>TEST-1</sf:NumSerieFactura>
          <sf:FechaExpedicionFactura>11-12-2026</sf:FechaExpedicionFactura></sf:IDFactura>
          <sf:NombreRazonEmisor>PRUEBA EMISOR</sf:NombreRazonEmisor>
          <sf:Huella>{"A"*64}</sf:Huella></sf:RegistroAlta>'''

    def test_soap_envelope_contains_remittance_without_nested_xml_declaration(self):
        fixture = (Path(__file__).resolve().parents[2] / "aeat_validator" / "tests" /
                   "fixtures" / "aeat-reg-factu-prueba.xml")
        source = etree.parse(str(fixture))
        record = source.find(f".//{{{INFO}}}RegistroAlta")
        fragment = etree.tostring(record, encoding="unicode")
        issuer_name = record.findtext(f"{{{INFO}}}NombreRazonEmisor")
        issuer_tax_id = record.findtext(f"{{{INFO}}}IDFactura/{{{INFO}}}IDEmisorFactura")
        envelope = _soap_envelope("REG_FACTU", fragment, issuer_name, issuer_tax_id)
        root = etree.fromstring(envelope)
        body = root.find("{http://schemas.xmlsoap.org/soap/envelope/}Body")
        self.assertIsNotNone(body)
        self.assertEqual(len(body), 1)
        self.assertEqual(etree.QName(body[0]).localname, "RegFactuSistemaFacturacion")

    def test_aeat_csv_is_extracted_before_xsd_summary_validation(self):
        response = b'''<r:Respuesta xmlns:r="urn:aeat:test"><r:CSV>CSV-TEST-123</r:CSV></r:Respuesta>'''
        self.assertEqual(_extract_aeat_csv(response), "CSV-TEST-123")

    def test_aeat_csv_extraction_rejects_ambiguous_multiple_values(self):
        response = b'''<r:Respuesta xmlns:r="urn:aeat:test"><r:CSV>ONE</r:CSV><r:CSV>TWO</r:CSV></r:Respuesta>'''
        with self.assertRaisesRegex(RuntimeError, "AEAT_RESPONSE_CSV_AMBIGUOUS"):
            _extract_aeat_csv(response)

    def test_aeat_response_body_is_size_limited(self):
        response = httpx.Response(200, content=b"x" * (MAX_AEAT_RESPONSE_BYTES + 1))
        with self.assertRaisesRegex(RuntimeError, "AEAT_RESPONSE_TOO_LARGE"):
            _read_bounded_response(response)

    def test_soap_envelope_strips_consulta_xml_declaration(self):
        query_ns = "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/ConsultaLR.xsd"
        info_ns = INFO
        query = f'''<?xml version="1.0" encoding="UTF-8"?>
        <q:ConsultaFactuSistemaFacturacion xmlns:q="{query_ns}" xmlns:sf="{info_ns}">
          <q:Cabecera><sf:IDVersion>1.0</sf:IDVersion></q:Cabecera>
        </q:ConsultaFactuSistemaFacturacion>'''
        envelope = _soap_envelope("CONSULTA", query)
        root = etree.fromstring(envelope)
        body = root.find("{http://schemas.xmlsoap.org/soap/envelope/}Body")
        self.assertEqual(len(body), 1)
        self.assertEqual(etree.QName(body[0]).localname, "ConsultaFactuSistemaFacturacion")
        self.assertNotIn(b"<?xml", etree.tostring(body[0]))

    def test_fragment_wrapped_with_official_remittance_header(self):
        xml = _build_remittance(self.record, "PRUEBA EMISOR", "B00000001").decode()
        self.assertIn("RegFactuSistemaFacturacion", xml)
        self.assertIn("ObligadoEmision", xml)
        self.assertIn("B00000001", xml)
        self.assertIn("PRUEBA EMISOR", xml)
        self.assertEqual(_invoice_identity(self.record), ("B00000001", "TEST-1", "11-12-2026", "A"*64))

    def test_anulacion_header_uses_ledger_issuer_not_software_producer(self):
        record = f'''<sf:RegistroAnulacion xmlns:sf="{INFO}">
          <sf:IDVersion>1.0</sf:IDVersion>
          <sf:IDFactura>
            <sf:IDEmisorFacturaAnulada>B00000001</sf:IDEmisorFacturaAnulada>
            <sf:NumSerieFacturaAnulada>TEST-1</sf:NumSerieFacturaAnulada>
            <sf:FechaExpedicionFacturaAnulada>11-12-2026</sf:FechaExpedicionFacturaAnulada>
          </sf:IDFactura>
          <sf:SistemaInformatico><sf:NombreRazon>SOFTWARE VENDOR</sf:NombreRazon></sf:SistemaInformatico>
        </sf:RegistroAnulacion>'''
        envelope = _build_remittance(record, "LEGAL ISSUER", "B00000001").decode()
        root = etree.fromstring(envelope.encode("utf-8"))
        obligated = root.find(".//{https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroInformacion.xsd}ObligadoEmision")
        self.assertIsNotNone(obligated)
        self.assertEqual(obligated.findtext(f"{{{INFO}}}NombreRazon"), "LEGAL ISSUER")

    def test_remittance_rejects_mismatched_issuer_identity(self):
        with self.assertRaisesRegex(Exception, "AEAT_LEDGER_ISSUER_HEADER_MISSING"):
            _build_remittance(self.record, "PRUEBA EMISOR", "B00000002")
        with self.assertRaisesRegex(Exception, "AEAT_LEDGER_ISSUER_NAME_MISMATCH"):
            _build_remittance(self.record, "OTRA EMPRESA", "B00000001")

    def test_real_prueba_fixture_fragment_and_wrapped_envelope_pass_pinned_xsd(self):
        fixture = (Path(__file__).resolve().parents[2] / "aeat_validator" / "tests" /
                   "fixtures" / "aeat-reg-factu-prueba.xml")
        source = etree.parse(str(fixture))
        record = source.find(f".//{{{INFO}}}RegistroAlta")
        self.assertIsNotNone(record)
        fragment = etree.tostring(record, encoding="unicode")
        fragment_result = validate_xml(fragment, "REGISTRO_ALTA",
            schema_version=AEAT_SCHEMA_SET_VERSION,
            schema_digest_sha256=AEAT_SCHEMA_BUNDLE_SHA256)
        self.assertEqual(fragment_result["status"], "PASS", fragment_result["errors"])
        issuer_name = record.findtext(f"{{{INFO}}}NombreRazonEmisor")
        issuer_tax_id = record.findtext(f"{{{INFO}}}IDFactura/{{{INFO}}}IDEmisorFactura")
        envelope = _build_remittance(fragment, issuer_name, issuer_tax_id)
        envelope_result = validate_xml(envelope, "REG_FACTU",
            schema_version=AEAT_SCHEMA_SET_VERSION,
            schema_digest_sha256=AEAT_SCHEMA_BUNDLE_SHA256)
        self.assertEqual(envelope_result["status"], "PASS", envelope_result["errors"])
        self.assertEqual(envelope_result["recordCount"], 1)

    @patch("services.aeat_gateway.worker.validate_xml", return_value={"status":"PASS", "payloadXmlSha256":"B"*64})
    def test_consultation_matches_invoice_and_hash(self, _validate):
        response = f'''<r:RespuestaConsultaFactuSistemaFacturacion xmlns:r="{RESP}" xmlns:sf="{INFO}">
          <r:RegistroRespuestaConsultaFactuSistemaFacturacion>
            <r:IDFactura><sf:IDEmisorFactura>B00000001</sf:IDEmisorFactura>
            <sf:NumSerieFactura>TEST-1</sf:NumSerieFactura>
            <sf:FechaExpedicionFactura>11-12-2026</sf:FechaExpedicionFactura></r:IDFactura>
            <r:DatosRegistroFacturacion><r:Huella>{"A"*64}</r:Huella></r:DatosRegistroFacturacion>
            <r:EstadoRegistro><r:TimestampUltimaModificacion>2026-12-11T08:00:00Z</r:TimestampUltimaModificacion>
              <r:EstadoRegistro>Correcto</r:EstadoRegistro></r:EstadoRegistro>
          </r:RegistroRespuestaConsultaFactuSistemaFacturacion>
          <r:ResultadoConsulta>ConDatos</r:ResultadoConsulta>
        </r:RespuestaConsultaFactuSistemaFacturacion>'''.encode()
        summary = _summarize_consultation(response, self.record)
        self.assertEqual(summary["status"], "ACCEPTED")
        self.assertEqual(summary["recordState"], "Correcto")

    @patch("services.aeat_gateway.worker.validate_xml", return_value={"status":"PASS", "payloadXmlSha256":"B"*64})
    def test_consultation_maps_aeat_cancellation(self, _validate):
        response = f'''<r:RespuestaConsultaFactuSistemaFacturacion xmlns:r="{RESP}" xmlns:sf="{INFO}">
          <r:RegistroRespuestaConsultaFactuSistemaFacturacion>
            <r:IDFactura><sf:IDEmisorFactura>B00000001</sf:IDEmisorFactura>
            <sf:NumSerieFactura>TEST-1</sf:NumSerieFactura>
            <sf:FechaExpedicionFactura>11-12-2026</sf:FechaExpedicionFactura></r:IDFactura>
            <r:DatosRegistroFacturacion><r:Huella>{"A"*64}</r:Huella></r:DatosRegistroFacturacion>
            <r:EstadoRegistro><r:TimestampUltimaModificacion>2026-12-11T08:00:00Z</r:TimestampUltimaModificacion>
              <r:EstadoRegistro>Anulado</r:EstadoRegistro></r:EstadoRegistro>
          </r:RegistroRespuestaConsultaFactuSistemaFacturacion>
          <r:ResultadoConsulta>ConDatos</r:ResultadoConsulta>
        </r:RespuestaConsultaFactuSistemaFacturacion>'''.encode()
        summary = _summarize_consultation(response, self.record)
        self.assertEqual(summary["status"], "CANCELLED")

    @patch("services.aeat_gateway.worker.validate_xml", return_value={"status":"PASS", "payloadXmlSha256":"B"*64})
    def test_consultation_rejects_missing_original_hash(self, _validate):
        response = f'''<r:RespuestaConsultaFactuSistemaFacturacion xmlns:r="{RESP}" xmlns:sf="{INFO}">
          <r:RegistroRespuestaConsultaFactuSistemaFacturacion>
            <r:IDFactura><sf:IDEmisorFactura>B00000001</sf:IDEmisorFactura>
            <sf:NumSerieFactura>TEST-1</sf:NumSerieFactura>
            <sf:FechaExpedicionFactura>11-12-2026</sf:FechaExpedicionFactura></r:IDFactura>
            <r:EstadoRegistro><r:TimestampUltimaModificacion>2026-12-11T08:00:00Z</r:TimestampUltimaModificacion>
              <r:EstadoRegistro>Correcto</r:EstadoRegistro></r:EstadoRegistro>
          </r:RegistroRespuestaConsultaFactuSistemaFacturacion>
          <r:ResultadoConsulta>ConDatos</r:ResultadoConsulta>
        </r:RespuestaConsultaFactuSistemaFacturacion>'''.encode()
        with self.assertRaisesRegex(RuntimeError, "AEAT_CONSULTA_RECORD_HASH_CONFLICT"):
            _summarize_consultation(response, self.record)

    @patch("services.aeat_gateway.worker.validate_xml", return_value={"status":"PASS", "payloadXmlSha256":"B"*64})
    def test_consultation_rejects_hash_conflict(self, _validate):
        response = f'''<r:RespuestaConsultaFactuSistemaFacturacion xmlns:r="{RESP}" xmlns:sf="{INFO}">
          <r:RegistroRespuestaConsultaFactuSistemaFacturacion>
            <r:IDFactura><sf:IDEmisorFactura>B00000001</sf:IDEmisorFactura>
            <sf:NumSerieFactura>TEST-1</sf:NumSerieFactura>
            <sf:FechaExpedicionFactura>11-12-2026</sf:FechaExpedicionFactura></r:IDFactura>
            <r:DatosRegistroFacturacion><r:Huella>{"C"*64}</r:Huella></r:DatosRegistroFacturacion>
            <r:EstadoRegistro><r:TimestampUltimaModificacion>2026-12-11T08:00:00Z</r:TimestampUltimaModificacion>
              <r:EstadoRegistro>Correcto</r:EstadoRegistro></r:EstadoRegistro>
          </r:RegistroRespuestaConsultaFactuSistemaFacturacion>
          <r:ResultadoConsulta>ConDatos</r:ResultadoConsulta>
        </r:RespuestaConsultaFactuSistemaFacturacion>'''.encode()
        with self.assertRaisesRegex(RuntimeError, "AEAT_CONSULTA_RECORD_HASH_CONFLICT"):
            _summarize_consultation(response, self.record)

if __name__ == "__main__":
    unittest.main()
