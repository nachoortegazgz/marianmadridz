#!/usr/bin/env python3
"""Fetch and pin the official AEAT TikeV1.0 schema/WSDL bundle.

Network is used only by the one-shot GitHub workflow. Runtime validators use
only the committed files and must not resolve remote schemas.
"""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "integraciones" / "aeat-artifacts" / "2026-12-08" / "official"
AEAT_BASE = (
    "https://prewww2.aeat.es/static_files/common/internet/dep/aplicaciones/"
    "es/aeat/tikeV1.0/cont/ws/"
)
SOURCES = {
    "SuministroLR.xsd": AEAT_BASE + "SuministroLR.xsd",
    "SuministroInformacion.xsd": AEAT_BASE + "SuministroInformacion.xsd",
    "RespuestaSuministro.xsd": AEAT_BASE + "RespuestaSuministro.xsd",
    "ConsultaLR.xsd": AEAT_BASE + "ConsultaLR.xsd",
    "RespuestaConsultaLR.xsd": AEAT_BASE + "RespuestaConsultaLR.xsd",
    "EventosSIF.xsd": AEAT_BASE + "EventosSIF.xsd",
    "SistemaFacturacion.wsdl": AEAT_BASE + "SistemaFacturacion.wsdl",
    "xmldsig-core-schema.xsd": (
        "http://www.w3.org/TR/xmldsig-core/xmldsig-core-schema.xsd"
    ),
}
ALLOWED_HOSTS = {
    "prewww2.aeat.es",
    "www2.aeat.es",
    "www.agenciatributaria.es",
    "www2.agenciatributaria.gob.es",
    "www.w3.org",
}
MAX_BYTES = 5 * 1024 * 1024
XSD_FILES = {
    "SuministroLR.xsd",
    "SuministroInformacion.xsd",
    "RespuestaSuministro.xsd",
    "ConsultaLR.xsd",
    "RespuestaConsultaLR.xsd",
    "EventosSIF.xsd",
    "xmldsig-core-schema.xsd",
}


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest().upper()


def fetch(name: str, url: str) -> dict:
    initial_host = urlparse(url).hostname
    if initial_host not in ALLOWED_HOSTS:
        raise RuntimeError(f"Untrusted source host for {name}: {initial_host}")

    request = Request(
        url,
        headers={"User-Agent": "MARIANMADRIDZ-AEAT-SchemaPin/1.0"},
    )
    with urlopen(request, timeout=45) as response:
        final_url = response.geturl()
        final_host = urlparse(final_url).hostname
        if final_host not in ALLOWED_HOSTS:
            raise RuntimeError(f"Redirect to untrusted host for {name}: {final_host}")
        data = response.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise RuntimeError(f"Artifact exceeds {MAX_BYTES} bytes: {name}")
        if not data.lstrip().startswith(b"<?xml"):
            raise RuntimeError(f"Artifact is not XML: {name}")
        # The W3C XMLDSig schema carries a legacy external DOCTYPE declaration.
        # Preserve its original bytes; the offline validator disables DTD loading,
        # entity resolution and network access, so the declaration is never fetched.
        if name != "xmldsig-core-schema.xsd" and b"<!DOCTYPE" in data.upper():
            raise RuntimeError(f"DOCTYPE is not allowed in AEAT artifact: {name}")

        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / name).write_bytes(data)
        headers = response.headers
        return {
            "sourceUrl": url,
            "finalUrl": final_url,
            "contentType": headers.get("Content-Type", ""),
            "lastModified": headers.get("Last-Modified", ""),
            "etag": headers.get("ETag", ""),
            "bytes": len(data),
            "sha256": sha256(data),
            "isXsd": name.endswith(".xsd"),
        }


def main() -> None:
    records = {name: fetch(name, url) for name, url in SOURCES.items()}
    bundle_lines = [
        f"{name}:{records[name]['sha256']}"
        for name in sorted(XSD_FILES)
    ]
    bundle_digest = sha256("\n".join(bundle_lines).encode("utf-8"))

    manifest = {
        "schemaSet": "AEAT-TikeV1.0",
        "serviceSpecificationVersion": "1.0.3",
        "retrievedAtUtc": datetime.now(timezone.utc).isoformat(),
        "files": records,
        "schemaBundleSha256": bundle_digest,
        "bundleDefinition": "SHA256 of sorted 'filename:sha256' lines for all XSD files, UTF-8, LF",
        "externalImports": {
            "http://www.w3.org/TR/xmldsig-core/xmldsig-core-schema.xsd":
                "xmldsig-core-schema.xsd"
        },
        "runtimeNetworkResolution": False,
    }
    (OUT / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    (OUT / "SHA256SUMS").write_text(
        "".join(
            f"{records[name]['sha256']}  {name}\n"
            for name in sorted(records)
        ),
        encoding="ascii",
    )
    print(json.dumps({
        "files": len(records),
        "schemaBundleSha256": bundle_digest,
        "manifest": str(OUT / "manifest.json"),
    }))


if __name__ == "__main__":
    main()
