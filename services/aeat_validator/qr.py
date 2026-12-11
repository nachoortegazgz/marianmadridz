"""Generate an AEAT invoice QR as a physically sized SVG.

The QR payload is the exact AEAT verification URL. This module deliberately
accepts TEST_EXTERNAL only; it does not invent or rewrite AEAT URL parameters.
"""
from __future__ import annotations

from urllib.parse import urlsplit
from xml.sax.saxutils import escape

import qrcode
from qrcode.constants import ERROR_CORRECT_M

ALLOWED_TEST_HOST = "prewww2.aeat.es"
ALLOWED_TEST_PATHS = {
    "/wlpl/TIKE-CONT/ValidarQR",
    "/wlpl/TIKE-CONT/ValidarQRNoVerifactu",
}
QR_SIZE_MM = 35
QUIET_ZONE_MODULES = 4
MAX_URL_LENGTH = 2048


def _validate_payload_url(payload_url: str, environment: str) -> str:
    if environment != "TEST_EXTERNAL":
        raise ValueError("AEAT_QR_ENVIRONMENT_NOT_ENABLED")
    if not isinstance(payload_url, str) or not payload_url or len(payload_url) > MAX_URL_LENGTH:
        raise ValueError("AEAT_QR_URL_INVALID")
    try:
        parsed = urlsplit(payload_url)
        valid = (
            parsed.scheme == "https"
            and parsed.hostname == ALLOWED_TEST_HOST
            and parsed.port is None
            and parsed.username is None
            and parsed.password is None
            and parsed.path in ALLOWED_TEST_PATHS
            and not parsed.fragment
            and bool(parsed.query)
        )
    except ValueError:
        valid = False
    if not valid:
        raise ValueError("AEAT_QR_URL_NOT_ALLOWED")
    return payload_url


def build_aeat_qr_svg(
    payload_url: str,
    *,
    environment: str = "TEST_EXTERNAL",
    size_mm: int = QR_SIZE_MM,
) -> dict:
    """Return a crisp vector QR, error correction M and four-module quiet zone."""
    url = _validate_payload_url(payload_url, environment)
    if not isinstance(size_mm, int) or isinstance(size_mm, bool) or not 30 <= size_mm <= 40:
        raise ValueError("AEAT_QR_PHYSICAL_SIZE_INVALID")

    code = qrcode.QRCode(
        version=None,
        error_correction=ERROR_CORRECT_M,
        box_size=1,
        border=QUIET_ZONE_MODULES,
    )
    code.add_data(url, optimize=0)
    code.make(fit=True)
    matrix = code.get_matrix()
    dimension = len(matrix)
    if not matrix or any(len(row) != dimension for row in matrix):
        raise ValueError("AEAT_QR_MATRIX_INVALID")

    # A single path avoids hundreds of SVG elements and preserves module edges.
    segments = []
    for y, row in enumerate(matrix):
        x = 0
        while x < dimension:
            if not row[x]:
                x += 1
                continue
            start = x
            while x < dimension and row[x]:
                x += 1
            segments.append(f"M{start} {y}h{x - start}v1h-{x - start}z")

    path = " ".join(segments)
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" '
        f'width="{size_mm}mm" height="{size_mm}mm" '
        f'viewBox="0 0 {dimension} {dimension}" '
        'role="img" aria-label="Código QR de verificación AEAT">'
        f'<title>Verificación AEAT TEST_EXTERNAL</title>'
        f'<rect width="{dimension}" height="{dimension}" fill="#fff"/>'
        f'<path d="{escape(path)}" fill="#000" shape-rendering="crispEdges"/>'
        '</svg>'
    )
    return {
        "svg": svg,
        "payloadUrl": url,
        "environment": environment,
        "errorCorrection": "M",
        "quietZoneModules": QUIET_ZONE_MODULES,
        "sizeMm": size_mm,
        "matrixModules": dimension,
        "qrVersion": code.version,
        "format": "image/svg+xml",
    }
