from __future__ import annotations
import base64
import hashlib, hmac, json, re, time
from cryptography.fernet import Fernet
from urllib.parse import urlsplit

NONCE_RE = re.compile(r"^[A-Za-z0-9_-]{20,128}$")
HEX_RE = re.compile(r"^[A-Fa-f0-9]{64}$")

def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest().upper()

def canonical_request(method: str, path: str, timestamp: str, nonce: str, body: bytes) -> bytes:
    return f"{method.upper()}\n{path}\n{timestamp}\n{nonce}\n{sha256_hex(body)}".encode("utf-8")

def verify_hmac(secret: bytes, method: str, path: str, timestamp: str, nonce: str,
                body: bytes, signature: str, now: int | None = None) -> bool:
    if len(secret) < 32 or not NONCE_RE.fullmatch(nonce or ""):
        return False
    try:
        issued = int(timestamp)
    except (TypeError, ValueError):
        return False
    current = int(time.time()) if now is None else now
    if abs(current - issued) > 300 or not HEX_RE.fullmatch(signature or ""):
        return False
    expected = hmac.new(secret, canonical_request(method, path, timestamp, nonce, body), hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature.lower())

def validate_test_endpoint(url: str) -> bool:
    parsed = urlsplit(url)
    return (parsed.scheme == "https" and parsed.hostname == "prewww1.aeat.es"
            and parsed.port is None and parsed.username is None and parsed.password is None
            and parsed.path == "/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP"
            and not parsed.query and not parsed.fragment)


def fernet_from_secret(secret: str) -> Fernet:
    raw = secret.encode("utf-8") if isinstance(secret, str) else bytes(secret)
    if len(raw) < 32:
        raise RuntimeError("PAYLOAD_FERNET_SECRET_TOO_SHORT")
    key = base64.urlsafe_b64encode(hashlib.sha256(raw).digest())
    return Fernet(key)


def issuer_identity_fingerprint(secret: bytes, name: str, tax_id: str) -> str:
    normalized_name = str(name or "").strip()
    normalized_tax_id = str(tax_id or "").strip().upper()
    if not normalized_name or len(normalized_name) > 120 or len(normalized_tax_id) != 9:
        raise ValueError("AEAT_ISSUER_IDENTITY_INVALID")
    payload = json.dumps(
        {"issuerName": normalized_name, "issuerTaxId": normalized_tax_id},
        ensure_ascii=False, separators=(",", ":"),
    ).encode("utf-8")
    fingerprint_key = hashlib.sha256(secret + b":aeat-issuer-identity-fingerprint").digest()
    return hmac.new(fingerprint_key, payload, hashlib.sha256).hexdigest().upper()


def protect_issuer_identity(secret: bytes, fernet: Fernet, name: str, tax_id: str) -> tuple[str, str]:
    normalized_name = str(name or "").strip()
    normalized_tax_id = str(tax_id or "").strip().upper()
    fingerprint = issuer_identity_fingerprint(secret, normalized_name, normalized_tax_id)
    payload = json.dumps(
        {"issuerName": normalized_name, "issuerTaxId": normalized_tax_id},
        ensure_ascii=False, separators=(",", ":"),
    ).encode("utf-8")
    return fernet.encrypt(payload).decode("ascii"), fingerprint

def reveal_issuer_identity(fernet: Fernet, encrypted: str) -> dict:
    try:
        value = json.loads(fernet.decrypt(encrypted.encode("ascii")).decode("utf-8"))
    except Exception:
        raise ValueError("AEAT_ISSUER_IDENTITY_DECRYPT_FAILED")
    if (not isinstance(value, dict) or set(value) != {"issuerName", "issuerTaxId"} or
            not isinstance(value["issuerName"], str) or not value["issuerName"].strip() or
            not isinstance(value["issuerTaxId"], str) or len(value["issuerTaxId"]) != 9):
        raise ValueError("AEAT_ISSUER_IDENTITY_INVALID")
    return {"issuerName": value["issuerName"], "issuerTaxId": value["issuerTaxId"]}



def protect_response_summary(summary: dict, fernet: Fernet) -> dict:
    safe = dict(summary)
    csv_value = safe.pop("csv", None)
    safe["records"] = [{
        "lineNumber": record["lineNumber"],
        "status": record["status"],
        "errorCode": record["errorCode"],
    } for record in summary.get("records", [])]
    if csv_value is not None:
        safe["csvEncrypted"] = fernet.encrypt(str(csv_value).encode("utf-8")).decode("ascii")
    return safe


def reveal_response_summary(summary: dict | None, fernet: Fernet) -> dict | None:
    if not isinstance(summary, dict):
        return summary
    safe = dict(summary)
    encrypted_csv = safe.pop("csvEncrypted", None)
    if encrypted_csv is not None:
        try:
            safe["csv"] = fernet.decrypt(encrypted_csv.encode("ascii")).decode("utf-8")
        except Exception:
            raise ValueError("AEAT_RESPONSE_CSV_DECRYPT_FAILED")
    return safe
