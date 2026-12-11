"""Offline AEAT XML/XSD validator backed by the pinned official artifact bundle.

This module is a library boundary, not an exposed HTTP service. A future
authenticated gateway may call it; no payloads are logged or sent externally.
"""
from __future__ import annotations

import hashlib
import json
import re
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlparse

from lxml import etree

from .schema_registry import (
    AEAT_SCHEMA_BUNDLE_SHA256,
    AEAT_SCHEMA_FILES,
    AEAT_SCHEMA_SET_VERSION,
    AEAT_WSDL_SHA256,
)

ROOT = Path(__file__).resolve().parents[2]
ARTIFACTS = (
    ROOT / "docs" / "integraciones" / "aeat-artifacts" /
    "2026-12-08" / "official"
)
MANIFEST_PATH = ARTIFACTS / "manifest.json"
W3C_XMLDSIG_SCHEMA = "http://www.w3.org/TR/xmldsig-core/xmldsig-core-schema.xsd"
MAX_XML_BYTES = 10 * 1024 * 1024
VALIDATOR_VERSION = "marianmadrid-aeat-validator/0.1.0+lxml-5.4.0"

SCHEMA_SPECS = {
    "REG_FACTU": {
        "file": "SuministroLR.xsd",
        "root": "RegFactuSistemaFacturacion",
        "namespace": (
            "https://www2.agenciatributaria.gob.es/static_files/common/"
            "internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroLR.xsd"
        ),
    },
    "CONSULTA": {
        "file": "ConsultaLR.xsd",
        "root": "ConsultaFactuSistemaFacturacion",
        "namespace": (
            "https://www2.agenciatributaria.gob.es/static_files/common/"
            "internet/dep/aplicaciones/es/aeat/tike/cont/ws/ConsultaLR.xsd"
        ),
    },
    "REGISTRO_ALTA": {
        "file": "SuministroInformacion.xsd",
        "root": "RegistroAlta",
        "namespace": (
            "https://www2.agenciatributaria.gob.es/static_files/common/"
            "internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroInformacion.xsd"
        ),
    },
    "REGISTRO_ANULACION": {
        "file": "SuministroInformacion.xsd",
        "root": "RegistroAnulacion",
        "namespace": (
            "https://www2.agenciatributaria.gob.es/static_files/common/"
            "internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroInformacion.xsd"
        ),
    },
    "REGISTRO_EVENTO": {
        "file": "EventosSIF.xsd",
        "root": "RegistroEvento",
        "namespace": (
            "https://www2.agenciatributaria.gob.es/static_files/common/"
            "internet/dep/aplicaciones/es/aeat/tike/cont/ws/EventosSIF.xsd"
        ),
    },
    "RESPUESTA_SUMINISTRO": {
        "file": "RespuestaSuministro.xsd",
        "root": "RespuestaRegFactuSistemaFacturacion",
        "namespace": (
            "https://www2.agenciatributaria.gob.es/static_files/common/"
            "internet/dep/aplicaciones/es/aeat/tike/cont/ws/RespuestaSuministro.xsd"
        ),
    },
    "RESPUESTA_CONSULTA": {
        "file": "RespuestaConsultaLR.xsd",
        "root": "RespuestaConsultaFactuSistemaFacturacion",
        "namespace": (
            "https://www2.agenciatributaria.gob.es/static_files/common/"
            "internet/dep/aplicaciones/es/aeat/tike/cont/ws/RespuestaConsultaLR.xsd"
        ),
    },
}


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest().upper()


def verify_pinned_bundle() -> dict:
    """Verify every committed artifact and the aggregate XSD digest."""
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    files = manifest["files"]
    for filename, metadata in files.items():
        data = (ARTIFACTS / filename).read_bytes()
        if len(data) != metadata["bytes"] or _sha256(data) != metadata["sha256"]:
            raise RuntimeError("AEAT_SCHEMA_ARTIFACT_INTEGRITY_FAILURE:" + filename)

    bundle_lines = [
        f"{filename}:{files[filename]['sha256']}"
        for filename in sorted(AEAT_SCHEMA_FILES)
    ]
    digest = _sha256("\n".join(bundle_lines).encode("utf-8"))
    if digest != AEAT_SCHEMA_BUNDLE_SHA256 or digest != manifest["schemaBundleSha256"]:
        raise RuntimeError("AEAT_SCHEMA_BUNDLE_INTEGRITY_FAILURE")
    if files["SistemaFacturacion.wsdl"]["sha256"] != AEAT_WSDL_SHA256:
        raise RuntimeError("AEAT_WSDL_INTEGRITY_FAILURE")
    if manifest["schemaSet"] != AEAT_SCHEMA_SET_VERSION:
        raise RuntimeError("AEAT_SCHEMA_SET_VERSION_MISMATCH")
    return manifest


class LocalOnlyResolver(etree.Resolver):
    """Resolve known schema imports locally and block all other network URIs."""

    def resolve(self, url, pubid, context):
        if url == W3C_XMLDSIG_SCHEMA:
            return self.resolve_filename(
                str(ARTIFACTS / "xmldsig-core-schema.xsd"),
                context,
            )

        parsed = urlparse(url)
        if parsed.scheme in {"http", "https"}:
            candidate = ARTIFACTS / Path(parsed.path).name
            if candidate.is_file() and candidate.resolve().parent == ARTIFACTS.resolve():
                return self.resolve_filename(str(candidate), context)
            raise OSError("AEAT_EXTERNAL_SCHEMA_RESOLUTION_BLOCKED")

        if not parsed.scheme:
            candidate = (ARTIFACTS / url).resolve()
            if candidate.is_file() and candidate.parent == ARTIFACTS.resolve():
                return self.resolve_filename(str(candidate), context)
            raise OSError("AEAT_LOCAL_SCHEMA_IMPORT_NOT_PINNED")

        raise OSError("AEAT_SCHEMA_URI_SCHEME_BLOCKED")


def _secure_parser() -> etree.XMLParser:
    parser = etree.XMLParser(
        resolve_entities=False,
        load_dtd=False,
        no_network=True,
        huge_tree=False,
        recover=False,
        remove_blank_text=False,
    )
    parser.resolvers.add(LocalOnlyResolver())
    return parser


@lru_cache(maxsize=len(SCHEMA_SPECS))
def _compiled_schema(schema_key: str) -> etree.XMLSchema:
    if schema_key not in SCHEMA_SPECS:
        raise ValueError("AEAT_SCHEMA_KEY_UNKNOWN")
    verify_pinned_bundle()
    schema_file = ARTIFACTS / SCHEMA_SPECS[schema_key]["file"]
    tree = etree.parse(str(schema_file), parser=_secure_parser())
    return etree.XMLSchema(tree)


def _sanitized_errors(error_log) -> list[dict]:
    return [
        {
            "line": entry.line,
            "column": entry.column,
            "domain": entry.domain_name,
            "type": entry.type_name,
            "level": entry.level_name,
        }
        for entry in error_log
    ]


def validate_xml(
    xml: str | bytes,
    schema_key: str,
    *,
    schema_version: str,
    schema_digest_sha256: str,
) -> dict:
    """Validate exact XML bytes against one pinned AEAT schema.

    Returns the same validation attestation shape consumed by aeatSoap.js.
    Errors contain line/type metadata only; payload values are never returned.
    """
    if schema_key not in SCHEMA_SPECS:
        raise ValueError("AEAT_SCHEMA_KEY_UNKNOWN")
    if schema_version != AEAT_SCHEMA_SET_VERSION:
        raise ValueError("AEAT_SCHEMA_SET_VERSION_MISMATCH")
    if not isinstance(schema_digest_sha256, str) or (
        schema_digest_sha256.strip().upper() != AEAT_SCHEMA_BUNDLE_SHA256
    ):
        raise ValueError("AEAT_SCHEMA_BUNDLE_DIGEST_MISMATCH")

    raw = xml.encode("utf-8") if isinstance(xml, str) else xml
    if not isinstance(raw, bytes) or not raw:
        raise ValueError("AEAT_XML_PAYLOAD_REQUIRED")
    if len(raw) > MAX_XML_BYTES:
        raise ValueError("AEAT_XML_PAYLOAD_TOO_LARGE")
    if re.search(rb"<!\s*(DOCTYPE|ENTITY)", raw, flags=re.IGNORECASE):
        return {
            "status": "FAIL",
            "schemaVersion": AEAT_SCHEMA_SET_VERSION,
            "schemaDigestSha256": AEAT_SCHEMA_BUNDLE_SHA256,
            "payloadXmlSha256": _sha256(raw),
            "validatorVersion": VALIDATOR_VERSION,
            "errors": [{"code": "AEAT_XML_DTD_OR_ENTITY_FORBIDDEN"}],
        }

    spec = SCHEMA_SPECS[schema_key]
    try:
        root = etree.fromstring(raw, parser=_secure_parser())
    except etree.XMLSyntaxError as exc:
        return {
            "status": "FAIL",
            "schemaVersion": AEAT_SCHEMA_SET_VERSION,
            "schemaDigestSha256": AEAT_SCHEMA_BUNDLE_SHA256,
            "payloadXmlSha256": _sha256(raw),
            "validatorVersion": VALIDATOR_VERSION,
            "errors": [{
                "code": "AEAT_XML_NOT_WELL_FORMED",
                "line": exc.position[0] if exc.position else None,
                "column": exc.position[1] if exc.position else None,
            }],
        }

    qname = etree.QName(root)
    root_name = qname.localname
    namespace_uri = qname.namespace or ""
    payload_digest = _sha256(raw)

    if root_name != spec["root"] or namespace_uri != spec["namespace"]:
        return {
            "status": "FAIL",
            "schemaKey": schema_key,
            "schemaVersion": AEAT_SCHEMA_SET_VERSION,
            "schemaDigestSha256": AEAT_SCHEMA_BUNDLE_SHA256,
            "payloadXmlSha256": payload_digest,
            "rootElement": root_name,
            "namespaceUri": namespace_uri,
            "validatorVersion": VALIDATOR_VERSION,
            "errors": [{"code": "AEAT_XML_ROOT_OR_NAMESPACE_MISMATCH"}],
        }

    schema = _compiled_schema(schema_key)
    document = etree.ElementTree(root)
    is_valid = schema.validate(document)
    errors = _sanitized_errors(schema.error_log) if not is_valid else []
    record_count = (
        len(root.findall(f"{{{spec['namespace']}}}RegistroFactura"))
        if schema_key == "REG_FACTU"
        else None
    )

    return {
        "status": "PASS" if is_valid else "FAIL",
        "schemaKey": schema_key,
        "schemaVersion": AEAT_SCHEMA_SET_VERSION,
        "schemaDigestSha256": AEAT_SCHEMA_BUNDLE_SHA256,
        "payloadXmlSha256": payload_digest,
        "rootElement": root_name,
        "namespaceUri": namespace_uri,
        "recordCount": record_count,
        "validatorVersion": VALIDATOR_VERSION,
        "errors": errors,
    }


def summarize_submission_response(
    xml: str | bytes,
    *,
    schema_version: str,
    schema_digest_sha256: str,
    expected_record_count: int | None = None,
) -> dict:
    """Validate and summarize an AEAT submission response without echoing XML."""
    validation = validate_xml(
        xml,
        "RESPUESTA_SUMINISTRO",
        schema_version=schema_version,
        schema_digest_sha256=schema_digest_sha256,
    )
    if validation["status"] != "PASS":
        return {
            "status": "INVALID_RESPONSE",
            "validation": validation,
            "records": [],
        }

    raw = xml.encode("utf-8") if isinstance(xml, str) else xml
    root = etree.fromstring(raw, parser=_secure_parser())
    namespace = SCHEMA_SPECS["RESPUESTA_SUMINISTRO"]["namespace"]
    find_text = lambda name, node=root: node.findtext(f"{{{namespace}}}{name}")
    overall = find_text("EstadoEnvio")
    wait_raw = find_text("TiempoEsperaEnvio")
    try:
        wait_seconds = int(wait_raw) if wait_raw is not None else None
    except (TypeError, ValueError):
        wait_seconds = None

    line_nodes = root.findall(f"{{{namespace}}}RespuestaLinea")
    if (expected_record_count is not None and len(line_nodes) != expected_record_count
            and not (overall == "Incorrecto" and not line_nodes)):
        return {
            "status": "RESPONSE_RECORD_COUNT_MISMATCH",
            "validation": validation,
            "overallStatus": overall,
            "waitSeconds": wait_seconds,
            "records": [],
        }

    records = []
    for index, line in enumerate(line_nodes, start=1):
        state = line.findtext(f"{{{namespace}}}EstadoRegistro")
        code = line.findtext(f"{{{namespace}}}CodigoErrorRegistro")
        description = line.findtext(f"{{{namespace}}}DescripcionErrorRegistro")
        records.append({
            "lineNumber": index,
            "status": state,
            "errorCode": int(code) if code and code.isdigit() else None,
            "errorDescription": description[:1500] if description else None,
        })

    mapped_status = {
        "Correcto": "ACCEPTED",
        "ParcialmenteCorrecto": "PARTIAL",
        "Incorrecto": "REJECTED",
    }.get(overall, "UNKNOWN")
    return {
        "status": mapped_status,
        "overallStatus": overall,
        "waitSeconds": wait_seconds,
        "csv": find_text("CSV"),
        "recordCount": len(records),
        "records": records,
        "payloadXmlSha256": validation["payloadXmlSha256"],
        "schemaVersion": validation["schemaVersion"],
        "schemaDigestSha256": validation["schemaDigestSha256"],
        "validatorVersion": validation["validatorVersion"],
    }
