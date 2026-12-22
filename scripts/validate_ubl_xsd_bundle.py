from __future__ import annotations

import hashlib
import json
from pathlib import Path
from lxml import etree

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = ROOT / "docs" / "integraciones" / "ubl-2.1-oasis"
MANIFEST = BUNDLE / "schema-bundle-manifest.json"


def git_blob_sha1(data: bytes) -> str:
    header = f"blob {len(data)}\\0".encode("ascii")
    return hashlib.sha1(header + data).hexdigest()


def main() -> None:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    for entry in manifest["files"]:
        path = BUNDLE / "xsd" / entry["path"]
        data = path.read_bytes()
        actual = git_blob_sha1(data)
        if actual != entry["gitBlobSha1"]:
            raise SystemExit(f"UBL_XSD_BUNDLE_DIGEST_MISMATCH:{entry['path']}")
    parser = etree.XMLParser(no_network=True, resolve_entities=False, load_dtd=False)
    for name in ("UBL-Invoice-2.1.xsd", "UBL-CreditNote-2.1.xsd"):
        path = BUNDLE / "xsd" / "maindoc" / name
        schema_doc = etree.parse(str(path), parser)
        etree.XMLSchema(schema_doc)
    print(f"UBL_XSD_BUNDLE_PASS files={len(manifest['files'])} schemas=2 network=disabled")


if __name__ == "__main__":
    main()
