from __future__ import annotations
import os, ssl, time, signal, logging, hmac
from lxml import etree
import httpx
from services.aeat_validator.validator import (
    AEAT_SCHEMA_BUNDLE_SHA256, AEAT_SCHEMA_SET_VERSION,
    summarize_submission_response, validate_xml,
)
from .security import validate_test_endpoint, fernet_from_secret, reveal_issuer_identity, issuer_identity_fingerprint, protect_response_summary
from .storage import claim_job, finish_job, initialize, reconcile_original_job

AEAT_TEST_ENDPOINT = "https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP"
SOAP_NS = "http://schemas.xmlsoap.org/soap/envelope/"
INFO_NS = "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroInformacion.xsd"
REMITTANCE_NS = "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroLR.xsd"
CONSULTA_NS = "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/RespuestaConsultaLR.xsd"
CONSULTA_REQUEST_NS = "https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/ConsultaLR.xsd"
MAX_AEAT_RESPONSE_BYTES = 5 * 1024 * 1024

class PreflightError(RuntimeError):
    """A deterministic local failure before any AEAT request is sent."""

_SHUTTING_DOWN = False
_LOG = logging.getLogger("mm.aeat.gateway.worker")

def _handle_shutdown(_signum, _frame):
    global _SHUTTING_DOWN
    _SHUTTING_DOWN = True

def _tls_context():
    cert, key = os.environ.get("AEAT_CLIENT_CERT_FILE", ""), os.environ.get("AEAT_CLIENT_KEY_FILE", "")
    if not cert or not key or not os.path.isfile(cert) or not os.path.isfile(key):
        raise RuntimeError("AEAT_TEST_CLIENT_CERTIFICATE_NOT_CONFIGURED")
    context = ssl.create_default_context(ssl.Purpose.SERVER_AUTH)
    context.minimum_version = ssl.TLSVersion.TLSv1_2
    context.load_cert_chain(certfile=cert, keyfile=key,
                            password=os.environ.get("AEAT_CLIENT_KEY_PASSWORD") or None)
    return context

def _build_remittance(record_xml: str, issuer_name: str, issuer_tax_id: str) -> bytes:
    parser = etree.XMLParser(resolve_entities=False, load_dtd=False, no_network=True,
                             huge_tree=False, recover=False)
    try:
        record = etree.fromstring(record_xml.encode("utf-8"), parser=parser)
    except etree.XMLSyntaxError:
        raise PreflightError("AEAT_LEDGER_RECORD_XML_INVALID")
    record_type = etree.QName(record).localname
    if etree.QName(record).namespace != INFO_NS or record_type not in {"RegistroAlta", "RegistroAnulacion"}:
        raise PreflightError("AEAT_LEDGER_RECORD_FRAGMENT_INVALID")
    invoice = record.find(f"{{{INFO_NS}}}IDFactura")
    if invoice is None:
        raise PreflightError("AEAT_LEDGER_RECORD_INVOICE_ID_MISSING")
    issuer_tag = "IDEmisorFactura" if record_type == "RegistroAlta" else "IDEmisorFacturaAnulada"
    issuer = invoice.findtext(f"{{{INFO_NS}}}{issuer_tag}")
    record_issuer_name = record.findtext(f"{{{INFO_NS}}}NombreRazonEmisor")
    issuer_name = str(issuer_name or "").strip()
    issuer_tax_id = str(issuer_tax_id or "").strip().upper()
    if not issuer or issuer != issuer_tax_id or not issuer_name:
        raise PreflightError("AEAT_LEDGER_ISSUER_HEADER_MISSING")
    if record_type == "RegistroAlta" and (not record_issuer_name or record_issuer_name.strip() != issuer_name):
        raise PreflightError("AEAT_LEDGER_ISSUER_NAME_MISMATCH")
    root = etree.Element(f"{{{REMITTANCE_NS}}}RegFactuSistemaFacturacion",
                         nsmap={"sfLR": REMITTANCE_NS, "sf": INFO_NS})
    header = etree.SubElement(root, f"{{{REMITTANCE_NS}}}Cabecera")
    obliged = etree.SubElement(header, f"{{{INFO_NS}}}ObligadoEmision")
    etree.SubElement(obliged, f"{{{INFO_NS}}}NombreRazon").text = issuer_name
    etree.SubElement(obliged, f"{{{INFO_NS}}}NIF").text = issuer
    container = etree.SubElement(root, f"{{{REMITTANCE_NS}}}RegistroFactura")
    container.append(record)
    return etree.tostring(root, encoding="utf-8", xml_declaration=False)

def _soap_payload(operation: str, xml: str, issuer_name: str | None = None, issuer_tax_id: str | None = None) -> str:
    parser = etree.XMLParser(resolve_entities=False, load_dtd=False, no_network=True,
                             huge_tree=False, recover=False)
    if operation == "REG_FACTU":
        payload = _build_remittance(xml, issuer_name, issuer_tax_id).decode("utf-8")
        try:
            validation = validate_xml(payload, "REG_FACTU", schema_version=AEAT_SCHEMA_SET_VERSION,
                                      schema_digest_sha256=AEAT_SCHEMA_BUNDLE_SHA256)
        except Exception:
            raise PreflightError("AEAT_REMITTANCE_XSD_VALIDATION_ERROR")
        if validation.get("status") != "PASS" or validation.get("recordCount") != 1:
            raise PreflightError("AEAT_REMITTANCE_ENVELOPE_INVALID")
        return payload
    if operation == "CONSULTA":
        try:
            root = etree.fromstring(xml.encode("utf-8"), parser=parser)
        except etree.XMLSyntaxError:
            raise PreflightError("AEAT_CONSULTA_XML_INVALID")
        if etree.QName(root).namespace != CONSULTA_REQUEST_NS or etree.QName(root).localname != "ConsultaFactuSistemaFacturacion":
            raise PreflightError("AEAT_CONSULTA_ROOT_INVALID")
        return etree.tostring(root, encoding="unicode")
    raise PreflightError("AEAT_OPERATION_NOT_ALLOWED")


def _soap_envelope(operation: str, xml: str, issuer_name: str | None = None, issuer_tax_id: str | None = None) -> bytes:
    payload = _soap_payload(operation, xml, issuer_name, issuer_tax_id)
    return ('<?xml version="1.0" encoding="UTF-8"?>'
        f'<soapenv:Envelope xmlns:soapenv="{SOAP_NS}"><soapenv:Header/>'
        f'<soapenv:Body>{payload}</soapenv:Body></soapenv:Envelope>').encode("utf-8")


def _extract_aeat_csv(response_xml: bytes) -> str | None:
    parser = etree.XMLParser(resolve_entities=False, load_dtd=False, no_network=True,
                             huge_tree=False, recover=False)
    root = etree.fromstring(response_xml, parser=parser)
    values = [node.text.strip() for node in root.iter()
              if etree.QName(node).localname == "CSV" and node.text and node.text.strip()]
    if len(values) > 1:
        raise RuntimeError("AEAT_RESPONSE_CSV_AMBIGUOUS")
    return values[0] if values else None


def _read_bounded_response(response) -> bytes:
    body = bytearray()
    for chunk in response.iter_bytes():
        if len(body) + len(chunk) > MAX_AEAT_RESPONSE_BYTES:
            raise RuntimeError("AEAT_RESPONSE_TOO_LARGE")
        body.extend(chunk)
    return bytes(body)


def _soap(operation: str, xml: str, issuer_name: str | None = None, issuer_tax_id: str | None = None) -> bytes:
    if not validate_test_endpoint(AEAT_TEST_ENDPOINT):
        raise PreflightError("AEAT_TEST_ENDPOINT_NOT_ALLOWED")
    envelope = _soap_envelope(operation, xml, issuer_name, issuer_tax_id)
    try:
        tls_context = _tls_context()
    except Exception:
        raise PreflightError("AEAT_CLIENT_CERTIFICATE_UNAVAILABLE")
    with httpx.Client(verify=tls_context, timeout=httpx.Timeout(30.0, connect=10.0),
                      follow_redirects=False, trust_env=False) as client:
        with client.stream("POST", AEAT_TEST_ENDPOINT, content=envelope,
            headers={"Content-Type": "text/xml; charset=utf-8", "SOAPAction": ""}) as response:
            if response.status_code != 200:
                raise RuntimeError("AEAT_HTTP_RESPONSE_NOT_SUCCESS")
            response_xml = _read_bounded_response(response)
    parser = etree.XMLParser(resolve_entities=False, load_dtd=False, no_network=True,
                             huge_tree=False, recover=False)
    root = etree.fromstring(response_xml, parser=parser)
    body = root.find(f"{{{SOAP_NS}}}Body")
    if body is None or len(body) != 1:
        raise RuntimeError("AEAT_SOAP_BODY_INVALID")
    result = body[0]
    if etree.QName(result).localname == "Fault":
        raise RuntimeError("AEAT_SOAP_FAULT")
    return etree.tostring(result, encoding="utf-8", xml_declaration=True)

def _invoice_identity(xml: str) -> tuple[str, str, str, str | None]:
    parser = etree.XMLParser(resolve_entities=False, load_dtd=False, no_network=True,
                             huge_tree=False, recover=False)
    root = etree.fromstring(xml.encode("utf-8"), parser=parser)
    root_name = etree.QName(root).localname
    nodes = [root] if root_name in {"RegistroAlta", "RegistroAnulacion"} else (
        root.findall(f".//{{{INFO_NS}}}RegistroAlta") + root.findall(f".//{{{INFO_NS}}}RegistroAnulacion"))
    if len(nodes) != 1:
        raise RuntimeError("AEAT_CONSULTA_ORIGINAL_RECORD_COUNT_UNSUPPORTED")
    record = nodes[0]
    invoice = record.find(f"{{{INFO_NS}}}IDFactura")
    if invoice is None:
        raise RuntimeError("AEAT_CONSULTA_ORIGINAL_INVOICE_ID_MISSING")
    issuer = invoice.findtext(f"{{{INFO_NS}}}IDEmisorFactura") or invoice.findtext(f"{{{INFO_NS}}}IDEmisorFacturaAnulada")
    number = invoice.findtext(f"{{{INFO_NS}}}NumSerieFactura") or invoice.findtext(f"{{{INFO_NS}}}NumSerieFacturaAnulada")
    issue_date = invoice.findtext(f"{{{INFO_NS}}}FechaExpedicionFactura") or invoice.findtext(f"{{{INFO_NS}}}FechaExpedicionFacturaAnulada")
    values = (issuer, number, issue_date)
    if any(not value for value in values):
        raise RuntimeError("AEAT_CONSULTA_ORIGINAL_INVOICE_ID_INVALID")
    record_hash = record.findtext(f"{{{INFO_NS}}}Huella") if root_name == "RegistroAlta" else None
    return values[0], values[1], values[2], record_hash

def _summarize_consultation(response_xml: bytes, original_xml: str) -> dict:
    validation = validate_xml(response_xml, "RESPUESTA_CONSULTA",
        schema_version=AEAT_SCHEMA_SET_VERSION, schema_digest_sha256=AEAT_SCHEMA_BUNDLE_SHA256)
    if validation.get("status") != "PASS":
        raise RuntimeError("AEAT_CONSULTA_RESPONSE_INVALID")
    issuer, number, issue_date, original_hash = _invoice_identity(original_xml)
    parser = etree.XMLParser(resolve_entities=False, load_dtd=False, no_network=True,
                             huge_tree=False, recover=False)
    root = etree.fromstring(response_xml, parser=parser)
    result = root.findtext(f"{{{CONSULTA_NS}}}ResultadoConsulta")
    matches = []
    for item in root.findall(f"{{{CONSULTA_NS}}}RegistroRespuestaConsultaFactuSistemaFacturacion"):
        invoice = item.find(f"{{{CONSULTA_NS}}}IDFactura")
        if invoice is None:
            continue
        candidate = tuple(invoice.findtext(f"{{{INFO_NS}}}{name}") for name in (
            "IDEmisorFactura", "NumSerieFactura", "FechaExpedicionFactura"))
        if candidate == (issuer, number, issue_date):
            state_node = item.find(f"{{{CONSULTA_NS}}}EstadoRegistro")
            state = state_node.findtext(f"{{{CONSULTA_NS}}}EstadoRegistro") if state_node is not None else None
            code = state_node.findtext(f"{{{CONSULTA_NS}}}CodigoErrorRegistro") if state_node is not None else None
            hash_node = item.find(f".//{{{CONSULTA_NS}}}Huella")
            response_hash = hash_node.text if hash_node is not None else None
            if original_hash and response_hash != original_hash:
                raise RuntimeError("AEAT_CONSULTA_RECORD_HASH_CONFLICT")
            matches.append({"state": state, "errorCode": int(code) if code and code.isdigit() else None})
    if len(matches) > 1:
        raise RuntimeError("AEAT_CONSULTA_DUPLICATE_MATCH")
    if not matches:
        return {"status": "NOT_FOUND_IN_AEAT_QUERY" if result == "SinDatos" else "CONSULTATION_NO_MATCH",
                "result": result, "payloadXmlSha256": validation["payloadXmlSha256"]}
    mapped = {"Correcto": "ACCEPTED", "AceptadoConErrores": "PARTIAL", "Anulado": "CANCELLED"}.get(matches[0]["state"])
    if not mapped:
        raise RuntimeError("AEAT_CONSULTA_RECORD_STATE_UNKNOWN")
    return {"status": mapped, "result": result, "recordState": matches[0]["state"],
            "errorCode": matches[0]["errorCode"], "payloadXmlSha256": validation["payloadXmlSha256"]}


def _run_job(row):
    fernet = fernet_from_secret(os.environ["PAYLOAD_FERNET_KEY"])
    xml = fernet.decrypt(row["encrypted_payload"].encode("ascii")).decode("utf-8")
    if row["operation"] == "REG_FACTU":
        encrypted_identity = row.get("encrypted_issuer_identity")
        if not encrypted_identity:
            raise PreflightError("AEAT_ISSUER_IDENTITY_MISSING")
        try:
            identity = reveal_issuer_identity(fernet, encrypted_identity)
            expected_fingerprint = issuer_identity_fingerprint(
                os.environ["PAYLOAD_FERNET_KEY"].encode("utf-8"),
                identity["issuerName"], identity["issuerTaxId"],
            )
        except ValueError:
            raise PreflightError("AEAT_ISSUER_IDENTITY_INVALID")
        if not hmac.compare_digest(expected_fingerprint, str(row.get("issuer_identity_fingerprint") or "")):
            raise PreflightError("AEAT_ISSUER_IDENTITY_FINGERPRINT_MISMATCH")
        response_xml = _soap(row["operation"], xml, identity["issuerName"], identity["issuerTaxId"])
        csv_value = _extract_aeat_csv(response_xml)
        try:
            summary = summarize_submission_response(response_xml,
                schema_version=AEAT_SCHEMA_SET_VERSION,
                schema_digest_sha256=AEAT_SCHEMA_BUNDLE_SHA256, expected_record_count=1)
        except Exception:
            if csv_value is not None:
                encrypted_csv = fernet.encrypt(csv_value.encode("utf-8")).decode("ascii")
                raise UnparsedAeatResponseError(encrypted_csv)
            raise
        if summary.get("status") not in {"ACCEPTED", "PARTIAL", "REJECTED"}:
            if csv_value is not None:
                encrypted_csv = fernet.encrypt(csv_value.encode("utf-8")).decode("ascii")
                raise UnparsedAeatResponseError(encrypted_csv)
            raise RuntimeError("AEAT_RESPONSE_NOT_RECONCILABLE")
        if csv_value is not None:
            summary["csv"] = csv_value
        return protect_response_summary(summary, fernet)
    response_xml = _soap(row["operation"], xml)
    original_encrypted = row.get("encrypted_original_payload")
    if not original_encrypted:
        raise RuntimeError("AEAT_CONSULTA_ORIGINAL_PAYLOAD_MISSING")
    original_xml = fernet.decrypt(original_encrypted.encode("ascii")).decode("utf-8")
    original_hash = __import__("hashlib").sha256(original_xml.encode("utf-8")).hexdigest().upper()
    if original_hash != row.get("original_payload_hash"):
        raise RuntimeError("AEAT_CONSULTA_ORIGINAL_PAYLOAD_HASH_MISMATCH")
    return _summarize_consultation(response_xml, original_xml)

def run_forever():
    initialize()
    signal.signal(signal.SIGTERM, _handle_shutdown)
    signal.signal(signal.SIGINT, _handle_shutdown)
    while not _SHUTTING_DOWN:
        if os.environ.get("AEAT_EXTERNAL_COMMUNICATIONS_ENABLED", "false").lower() != "true":
            _LOG.info("AEAT worker initialized; external communications disabled")
            time.sleep(30)
            continue
        if os.environ.get("AEAT_GATEWAY_ENVIRONMENT") != "TEST_EXTERNAL":
            raise RuntimeError("AEAT_GATEWAY_ENVIRONMENT_MUST_BE_TEST_EXTERNAL")
        fernet_from_secret(os.environ["PAYLOAD_FERNET_KEY"])
        try:
            _tls_context()
        except Exception:
            _LOG.warning("AEAT TEST_EXTERNAL worker idle: client certificate unavailable or invalid")
            time.sleep(30)
            continue
        row, delay = claim_job()
        if not row:
            time.sleep(delay)
            continue
        try:
            summary = _run_job(row)
            if row["operation"] == "CONSULTA":
                finish_job(row["id"], status="COMPLETED", transport_status="HTTP_RESPONSE_VALIDATED",
                           aeat_status=summary["status"], response_summary=summary, http_status=200)
                if summary["status"] in {"ACCEPTED", "PARTIAL", "CANCELLED", "NOT_FOUND_IN_AEAT_QUERY"}:
                    reconcile_original_job(row["resolves_job_id"], aeat_status=summary["status"],
                                           response_summary=summary)
            else:
                finish_job(row["id"], status="COMPLETED", transport_status="HTTP_RESPONSE_VALIDATED",
                           aeat_status=summary["status"], response_summary=summary, http_status=200,
                           wait_seconds=summary.get("waitSeconds"))
        except PreflightError as exc:
            finish_job(row["id"], status="TERMINAL_ERROR", transport_status="NOT_SENT",
                       error_code=str(exc))
        except UnparsedAeatResponseError as error:
            finish_job(row["id"], status="OUTCOME_UNKNOWN", transport_status="RESPONSE_RECEIVED_UNPARSED",
                       aeat_status="OUTCOME_UNKNOWN",
                       response_summary={"status": "UNPARSED", "csvEncrypted": error.encrypted_csv},
                       error_code="AEAT_RESPONSE_XSD_VALIDATION_FAILED")
        except Exception as exc:
            code = str(exc) if str(exc).isupper() and len(str(exc)) <= 80 else "AEAT_OUTCOME_UNKNOWN"
            finish_job(row["id"], status="OUTCOME_UNKNOWN", transport_status="UNKNOWN", error_code=code)

if __name__ == "__main__":
    run_forever()
