from __future__ import annotations
import hashlib, os
from typing import Literal
from cryptography.fernet import Fernet
from fastapi import FastAPI, Header, HTTPException, Request
from pydantic import BaseModel, Field
from services.aeat_validator.validator import AEAT_SCHEMA_BUNDLE_SHA256, AEAT_SCHEMA_SET_VERSION, validate_xml
from .security import verify_hmac, fernet_from_secret, protect_issuer_identity, reveal_response_summary
from .storage import get_job, initialize, enqueue, register_nonce, connect

app = FastAPI(title="Marian Madrid AEAT TEST_EXTERNAL gateway", docs_url=None, redoc_url=None)

def _secret(name: str) -> bytes:
    value = os.environ.get(name, "")
    if len(value.encode()) < 32:
        raise RuntimeError(name + "_MISSING_OR_TOO_SHORT")
    return value.encode()

def _fernet() -> Fernet:
    key = os.environ.get("PAYLOAD_FERNET_KEY", "")
    if not key:
        raise RuntimeError("PAYLOAD_FERNET_KEY_REQUIRED")
    return fernet_from_secret(key)

@app.on_event("startup")
def startup():
    if os.environ.get("AEAT_GATEWAY_ENVIRONMENT") != "TEST_EXTERNAL":
        raise RuntimeError("AEAT_GATEWAY_ENVIRONMENT_MUST_BE_TEST_EXTERNAL")
    _secret("GATEWAY_HMAC_SECRET")
    _fernet()
    initialize()

class Submission(BaseModel):
    environment: Literal["TEST_EXTERNAL"]
    operation: Literal["REG_FACTU", "CONSULTA"]
    idempotencyKey: str = Field(min_length=12, max_length=180)
    ledgerRecordId: str = Field(min_length=1, max_length=180)
    transactionId: str = Field(min_length=1, max_length=180)
    payloadXml: str = Field(min_length=1, max_length=10_000_000)
    schemaVersion: str
    schemaDigestSha256: str
    payloadHash: str = Field(pattern=r"^[A-Fa-f0-9]{64}$")
    issuerName: str | None = Field(default=None, min_length=1, max_length=120)
    issuerTaxId: str | None = Field(default=None, min_length=9, max_length=9)
    resolvesJobId: str | None = None
    originalRecordXml: str | None = Field(default=None, max_length=10_000_000)
    originalRecordHash: str | None = Field(default=None, pattern=r"^[A-Fa-f0-9]{64}$")

async def _authenticate(request: Request, key_id: str, timestamp: str, nonce: str, signature: str):
    if key_id != os.environ.get("GATEWAY_KEY_ID", "wix-test"):
        raise HTTPException(401, "GATEWAY_AUTH_INVALID")
    content_length = request.headers.get("content-length")
    if content_length and (not content_length.isdigit() or int(content_length) > 20_500_000):
        raise HTTPException(413, "GATEWAY_REQUEST_TOO_LARGE")
    chunks = []
    total = 0
    async for chunk in request.stream():
        total += len(chunk)
        if total > 20_500_000:
            raise HTTPException(413, "GATEWAY_REQUEST_TOO_LARGE")
        chunks.append(chunk)
    body = b"".join(chunks)
    if not verify_hmac(_secret("GATEWAY_HMAC_SECRET"), request.method, request.url.path,
                       timestamp, nonce, body, signature):
        raise HTTPException(401, "GATEWAY_AUTH_INVALID")
    try:
        register_nonce(key_id, nonce)
    except ValueError:
        raise HTTPException(409, "GATEWAY_NONCE_REPLAY")
    except Exception:
        raise HTTPException(503, "GATEWAY_AUTH_STORE_UNAVAILABLE")
    return body

def _response(job):
    if not job:
        raise HTTPException(404, "GATEWAY_JOB_NOT_FOUND")
    result = {k: (str(v) if k == "id" else v) for k, v in job.items()}
    try:
        result["response_summary"] = reveal_response_summary(result.get("response_summary"), _fernet())
    except ValueError:
        raise HTTPException(503, "GATEWAY_RESPONSE_SUMMARY_DECRYPT_FAILED")
    return result

@app.get("/healthz")
def health():
    try:
        with connect() as conn:
            conn.execute("SELECT 1")
        return {"ok": True, "environment": "TEST_EXTERNAL"}
    except Exception:
        raise HTTPException(503, "GATEWAY_NOT_READY")

@app.post("/v1/jobs")
async def submit(request: Request,
                 x_mm_key_id: str = Header(alias="X-MM-Key-Id"),
                 x_mm_timestamp: str = Header(alias="X-MM-Timestamp"),
                 x_mm_nonce: str = Header(alias="X-MM-Nonce"),
                 x_mm_signature: str = Header(alias="X-MM-Signature")):
    if os.environ.get("AEAT_EXTERNAL_COMMUNICATIONS_ENABLED", "false").lower() != "true":
        raise HTTPException(503, "AEAT_EXTERNAL_COMMUNICATIONS_DISABLED")
    raw = await _authenticate(request, x_mm_key_id, x_mm_timestamp, x_mm_nonce, x_mm_signature)
    try:
        payload = Submission.model_validate_json(raw)
    except Exception:
        raise HTTPException(422, "GATEWAY_REQUEST_INVALID")
    if payload.environment != "TEST_EXTERNAL":
        raise HTTPException(403, "AEAT_PRODUCTION_DISABLED")
    if payload.schemaVersion != AEAT_SCHEMA_SET_VERSION or payload.schemaDigestSha256.upper() != AEAT_SCHEMA_BUNDLE_SHA256:
        raise HTTPException(422, "AEAT_SCHEMA_BUNDLE_MISMATCH")
    try:
        if payload.operation == "REG_FACTU":
            if not payload.issuerName or not payload.issuerName.strip() or not payload.issuerTaxId:
                raise HTTPException(422, "AEAT_REMITTANCE_ISSUER_IDENTITY_REQUIRED")
            if payload.originalRecordXml is not None or payload.originalRecordHash is not None or payload.resolvesJobId is not None:
                raise HTTPException(422, "AEAT_REMITTANCE_ORIGINAL_RECORD_NOT_ALLOWED")
            validation = validate_xml(payload.payloadXml, "REGISTRO_ALTA",
                schema_version=payload.schemaVersion, schema_digest_sha256=payload.schemaDigestSha256)
            if validation.get("status") != "PASS":
                validation = validate_xml(payload.payloadXml, "REGISTRO_ANULACION",
                    schema_version=payload.schemaVersion, schema_digest_sha256=payload.schemaDigestSha256)
        else:
            if payload.issuerName is not None or payload.issuerTaxId is not None:
                raise HTTPException(422, "AEAT_CONSULTA_ISSUER_IDENTITY_NOT_ALLOWED")
            if not payload.resolvesJobId or not payload.originalRecordXml or not payload.originalRecordHash:
                raise HTTPException(422, "AEAT_CONSULTA_ORIGINAL_RECORD_REQUIRED")
            validation = validate_xml(payload.payloadXml, "CONSULTA",
                schema_version=payload.schemaVersion, schema_digest_sha256=payload.schemaDigestSha256)
            original_validation = validate_xml(payload.originalRecordXml, "REGISTRO_ALTA",
                schema_version=payload.schemaVersion, schema_digest_sha256=payload.schemaDigestSha256)
            if original_validation.get("status") != "PASS":
                original_validation = validate_xml(payload.originalRecordXml, "REGISTRO_ANULACION",
                    schema_version=payload.schemaVersion, schema_digest_sha256=payload.schemaDigestSha256)
            if original_validation.get("status") != "PASS" or original_validation.get("payloadXmlSha256") != payload.originalRecordHash.upper():
                raise HTTPException(422, "AEAT_CONSULTA_ORIGINAL_RECORD_INVALID")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(422, "AEAT_XML_XSD_VALIDATION_ERROR")
    if validation.get("status") != "PASS":
        raise HTTPException(422, "AEAT_XML_XSD_VALIDATION_FAILED")
    if payload.operation == "CONSULTA":
        if not payload.resolvesJobId:
            raise HTTPException(422, "AEAT_CONSULTA_REQUIRES_UNKNOWN_OUTCOME")
        original = get_job(payload.resolvesJobId)
        if (not original or original["status"] != "OUTCOME_UNKNOWN" or
                original["operation"] != "REG_FACTU" or
                original["ledger_record_id"] != payload.ledgerRecordId or
                original["transaction_id"] != payload.transactionId or
                original["payload_hash"] != payload.originalRecordHash.upper()):
            raise HTTPException(409, "AEAT_CONSULTA_TARGET_NOT_UNKNOWN")
    xml_bytes = payload.payloadXml.encode("utf-8")
    digest = hashlib.sha256(xml_bytes).hexdigest().upper()
    if digest != payload.payloadHash.upper():
        raise HTTPException(409, "AEAT_PAYLOAD_HASH_MISMATCH")
    encrypted = _fernet().encrypt(xml_bytes).decode("ascii")
    original_hash = None
    encrypted_original = None
    if payload.operation == "CONSULTA":
        original_bytes = payload.originalRecordXml.encode("utf-8")
        original_hash = hashlib.sha256(original_bytes).hexdigest().upper()
        if original_hash != payload.originalRecordHash.upper():
            raise HTTPException(409, "AEAT_CONSULTA_ORIGINAL_HASH_MISMATCH")
        encrypted_original = _fernet().encrypt(original_bytes).decode("ascii")
    encrypted_issuer_identity = None
    issuer_identity_fingerprint = None
    if payload.operation == "REG_FACTU":
        try:
            encrypted_issuer_identity, issuer_identity_fingerprint = protect_issuer_identity(
                _secret("PAYLOAD_FERNET_KEY"), _fernet(),
                payload.issuerName, payload.issuerTaxId,
            )
        except ValueError:
            raise HTTPException(422, "AEAT_REMITTANCE_ISSUER_IDENTITY_INVALID")
    try:
        row, created = enqueue(
            operation=payload.operation, idempotency_key=payload.idempotencyKey,
            ledger_record_id=payload.ledgerRecordId, transaction_id=payload.transactionId,
            payload_hash=digest, encrypted_payload=encrypted,
            encrypted_issuer_identity=encrypted_issuer_identity,
            issuer_identity_fingerprint=issuer_identity_fingerprint,
            resolves_job_id=payload.resolvesJobId,
            original_payload_hash=original_hash,
            encrypted_original_payload=encrypted_original,
        )
    except ValueError as exc:
        code = str(exc)
        raise HTTPException(409, code if code in {"AEAT_LEDGER_ALREADY_QUEUED", "IDEMPOTENCY_CONFLICT"} else "GATEWAY_IDEMPOTENCY_CONFLICT")
    except Exception:
        raise HTTPException(503, "GATEWAY_QUEUE_STORE_UNAVAILABLE")
    return {"jobId": str(row["id"]), "status": row["status"], "created": created,
            "payloadHash": digest, "environment": "TEST_EXTERNAL"}

@app.get("/v1/jobs/{job_id}")
async def status(job_id: str, request: Request,
                 x_mm_key_id: str = Header(alias="X-MM-Key-Id"),
                 x_mm_timestamp: str = Header(alias="X-MM-Timestamp"),
                 x_mm_nonce: str = Header(alias="X-MM-Nonce"),
                 x_mm_signature: str = Header(alias="X-MM-Signature")):
    await _authenticate(request, x_mm_key_id, x_mm_timestamp, x_mm_nonce, x_mm_signature)
    import uuid
    try:
        normalized_id = str(uuid.UUID(job_id))
    except (ValueError, TypeError, AttributeError):
        raise HTTPException(400, "GATEWAY_JOB_ID_INVALID")
    try:
        return _response(get_job(normalized_id))
    except Exception:
        raise HTTPException(503, "GATEWAY_STATUS_STORE_UNAVAILABLE")
