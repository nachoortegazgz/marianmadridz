#!/usr/bin/env python3
"""Verify the committed AEAT artifact hashes and compile XSDs offline."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
from urllib.parse import urlparse

from lxml import etree

ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / "docs" / "integraciones" / "aeat-artifacts" / "2026-12-08" / "official"
MANIFEST = ARTIFACTS / "manifest.json"
W3C_URI = "http://www.w3.org/TR/xmldsig-core/xmldsig-core-schema.xsd"
XSD_FILES = [
    "SuministroInformacion.xsd",
    "SuministroLR.xsd",
    "RespuestaSuministro.xsd",
    "ConsultaLR.xsd",
    "RespuestaConsultaLR.xsd",
    "EventosSIF.xsd",
]


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest().upper()


class LocalOnlyResolver(etree.Resolver):
    """Resolve the sole external XMLDSig import to the committed local file."""

    def resolve(self, url, pubid, context):
        if url == W3C_URI:
            return self.resolve_filename(str(ARTIFACTS / "xmldsig-core-schema.xsd"), context)
        parsed = urlparse(url)
        if parsed.scheme in {"http", "https"}:
            candidate = ARTIFACTS / Path(parsed.path).name
            if candidate.is_file():
                return self.resolve_filename(str(candidate), context)
            raise OSError(f"External schema resolution blocked: {url}")
        return None


def parser() -> etree.XMLParser:
    xml_parser = etree.XMLParser(
        resolve_entities=False,
        load_dtd=False,
        no_network=True,
        huge_tree=False,
        recover=False,
    )
    xml_parser.resolvers.add(LocalOnlyResolver())
    return xml_parser


def main() -> None:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    files = manifest["files"]
    for name, metadata in files.items():
        data = (ARTIFACTS / name).read_bytes()
        if sha256(data) != metadata["sha256"]:
            raise SystemExit(f"SHA-256 mismatch: {name}")
        if len(data) != metadata["bytes"]:
            raise SystemExit(f"Size mismatch: {name}")

    bundle_lines = [
        f"{name}:{files[name]['sha256']}"
        for name in sorted(name for name, meta in files.items() if meta["isXsd"])
    ]
    actual_bundle = sha256("\n".join(bundle_lines).encode("utf-8"))
    if actual_bundle != manifest["schemaBundleSha256"]:
        raise SystemExit("Schema bundle SHA-256 mismatch")

    compiled = []
    for name in XSD_FILES:
        tree = etree.parse(str(ARTIFACTS / name), parser())
        etree.XMLSchema(tree)
        compiled.append(name)

    wsdl = etree.parse(str(ARTIFACTS / "SistemaFacturacion.wsdl"), parser())
    ns = {"wsdl": "http://schemas.xmlsoap.org/wsdl/"}
    operations = {
        node.get("name")
        for node in wsdl.xpath("//wsdl:portType/wsdl:operation", namespaces=ns)
    }
    expected = {
        "RegFactuSistemaFacturacion",
        "ConsultaFactuSistemaFacturacion",
    }
    if not expected.issubset(operations):
        raise SystemExit(f"WSDL operations mismatch: {sorted(operations)}")

    endpoints = wsdl.xpath(
        "//wsdl:service[@name='sfVerifactu']//soap:address/@location",
        namespaces={
            "wsdl": "http://schemas.xmlsoap.org/wsdl/",
            "soap": "http://schemas.xmlsoap.org/wsdl/soap/",
        },
    )
    if not any("prewww1.aeat.es" in endpoint and "VerifactuSOAP" in endpoint
               for endpoint in endpoints):
        raise SystemExit("AEAT external test endpoint not found in WSDL")

    print(json.dumps({
        "status": "PASS",
        "compiledXsdCount": len(compiled),
        "compiledXsds": compiled,
        "wsdlOperations": sorted(operations),
        "schemaBundleSha256": actual_bundle,
        "networkResolution": "BLOCKED",
        "dtdAndEntities": "DISABLED",
    }, ensure_ascii=False))


if __name__ == "__main__":
    import json
    main()
