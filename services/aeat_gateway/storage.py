from __future__ import annotations
import json, os, uuid
from datetime import datetime, timedelta, timezone
import psycopg
from psycopg.errors import UniqueViolation
from psycopg.rows import dict_row

DDL = """
CREATE TABLE IF NOT EXISTS gateway_jobs (
 id UUID PRIMARY KEY, operation TEXT NOT NULL CHECK (operation IN ('REG_FACTU','CONSULTA')),
 status TEXT NOT NULL, transport_status TEXT NOT NULL DEFAULT 'NOT_SENT', aeat_status TEXT,
 idempotency_key TEXT NOT NULL UNIQUE, ledger_record_id TEXT NOT NULL, transaction_id TEXT NOT NULL,
 resolves_job_id UUID REFERENCES gateway_jobs(id), encrypted_issuer_identity TEXT, issuer_identity_fingerprint CHAR(64), payload_hash CHAR(64) NOT NULL,
 encrypted_payload TEXT NOT NULL, original_payload_hash CHAR(64), encrypted_original_payload TEXT, response_summary JSONB, attempt_count INTEGER NOT NULL DEFAULT 0,
 next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(), lease_until TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 last_error_code TEXT, http_status INTEGER, aeat_wait_seconds INTEGER
);
ALTER TABLE gateway_jobs ADD COLUMN IF NOT EXISTS original_payload_hash CHAR(64);
ALTER TABLE gateway_jobs ADD COLUMN IF NOT EXISTS encrypted_original_payload TEXT;
ALTER TABLE gateway_jobs ADD COLUMN IF NOT EXISTS encrypted_issuer_identity TEXT;
ALTER TABLE gateway_jobs ADD COLUMN IF NOT EXISTS issuer_identity_fingerprint CHAR(64);
CREATE INDEX IF NOT EXISTS gateway_jobs_claim_idx ON gateway_jobs(status,next_attempt_at,created_at);
CREATE UNIQUE INDEX IF NOT EXISTS gateway_jobs_one_remittance_per_ledger_idx
 ON gateway_jobs(ledger_record_id) WHERE operation='REG_FACTU';
CREATE TABLE IF NOT EXISTS gateway_nonces (
 key_id TEXT NOT NULL, nonce TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(key_id,nonce)
);
CREATE TABLE IF NOT EXISTS gateway_pacing (
 id SMALLINT PRIMARY KEY CHECK(id=1), next_allowed_at TIMESTAMPTZ NOT NULL
);
INSERT INTO gateway_pacing(id,next_allowed_at) VALUES(1,'1970-01-01T00:00:00Z') ON CONFLICT(id) DO NOTHING;
"""

def connect():
    url = os.environ.get("DATABASE_URL", "")
    if not url:
        raise RuntimeError("DATABASE_URL_REQUIRED")
    return psycopg.connect(url, row_factory=dict_row, connect_timeout=5)

def initialize():
    with connect() as conn:
        conn.execute(DDL)

def register_nonce(key_id: str, nonce: str):
    try:
        with connect() as conn:
            conn.execute("INSERT INTO gateway_nonces(key_id,nonce) VALUES(%s,%s)", (key_id, nonce))
            conn.execute("DELETE FROM gateway_nonces WHERE created_at < now() - interval '1 day'")
    except UniqueViolation:
        raise ValueError("GATEWAY_NONCE_REPLAY")

def enqueue(*, operation, idempotency_key, ledger_record_id, transaction_id,
            payload_hash, encrypted_payload, encrypted_issuer_identity=None, issuer_identity_fingerprint=None, resolves_job_id=None,
            original_payload_hash=None, encrypted_original_payload=None):
    job_id = uuid.uuid4()
    with connect() as conn:
        row = conn.execute(
            """INSERT INTO gateway_jobs(id,operation,status,idempotency_key,ledger_record_id,
               transaction_id,resolves_job_id,encrypted_issuer_identity,issuer_identity_fingerprint,payload_hash,encrypted_payload,
               original_payload_hash,encrypted_original_payload)
               VALUES(%s,%s,'PENDING',%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
               ON CONFLICT DO NOTHING
               RETURNING id,payload_hash,status,operation,ledger_record_id,transaction_id,
                         original_payload_hash""",
            (job_id, operation, idempotency_key, ledger_record_id, transaction_id,
             resolves_job_id, encrypted_issuer_identity, issuer_identity_fingerprint, payload_hash, encrypted_payload,
             original_payload_hash, encrypted_original_payload),
        ).fetchone()
        if row:
            return row, True
        existing = conn.execute(
            """SELECT id,payload_hash,status,operation,ledger_record_id,transaction_id,
                      encrypted_issuer_identity,issuer_identity_fingerprint,original_payload_hash
               FROM gateway_jobs WHERE idempotency_key=%s""", (idempotency_key,),
        ).fetchone()
        if not existing:
            raise ValueError("AEAT_LEDGER_ALREADY_QUEUED")
        if (existing["payload_hash"] != payload_hash or existing["operation"] != operation or
                existing["ledger_record_id"] != ledger_record_id or
                existing["transaction_id"] != transaction_id or
                existing["issuer_identity_fingerprint"] != issuer_identity_fingerprint or
                existing["original_payload_hash"] != original_payload_hash):
            raise ValueError("IDEMPOTENCY_CONFLICT")
        return existing, False

def get_job(job_id):
    with connect() as conn:
        return conn.execute(
            """SELECT id,operation,status,transport_status,aeat_status,idempotency_key,
               ledger_record_id,transaction_id,payload_hash,response_summary,attempt_count,
               created_at,updated_at,last_error_code,http_status,aeat_wait_seconds
               FROM gateway_jobs WHERE id=%s""", (job_id,),
        ).fetchone()

def claim_job():
    with connect() as conn:
        conn.execute("""UPDATE gateway_jobs SET status='OUTCOME_UNKNOWN',transport_status='UNKNOWN',
                    last_error_code='WORKER_LEASE_EXPIRED_OUTCOME_UNKNOWN',updated_at=now()
                    WHERE status='SENDING' AND lease_until < now()""")
        row = conn.execute(
            """SELECT * FROM gateway_jobs WHERE status='PENDING' AND next_attempt_at<=now()
               ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED"""
        ).fetchone()
        if not row:
            return None, 1.0
        pacing = conn.execute("SELECT next_allowed_at FROM gateway_pacing WHERE id=1 FOR UPDATE").fetchone()
        now = datetime.now(timezone.utc)
        if pacing["next_allowed_at"] > now:
            return None, min(5.0, max(0.25, (pacing["next_allowed_at"] - now).total_seconds()))
        conn.execute("UPDATE gateway_pacing SET next_allowed_at=%s WHERE id=1",
                     (now + timedelta(seconds=60),))
        conn.execute("""UPDATE gateway_jobs SET status='SENDING',transport_status='SENDING',
                    attempt_count=attempt_count+1,lease_until=%s,updated_at=now() WHERE id=%s""",
                     (now + timedelta(seconds=90), row["id"]))
        row["status"] = "SENDING"
        row["attempt_count"] += 1
        return row, 0

def finish_job(job_id, *, status, transport_status, aeat_status=None,
               response_summary=None, http_status=None, wait_seconds=None, error_code=None):
    if status not in {"COMPLETED", "OUTCOME_UNKNOWN", "TERMINAL_ERROR"}:
        raise ValueError("JOB_FINAL_STATUS_INVALID")
    with connect() as conn:
        conn.execute(
            """UPDATE gateway_jobs SET status=%s,transport_status=%s,aeat_status=%s,
               response_summary=%s,lease_until=NULL,http_status=%s,aeat_wait_seconds=%s,
               last_error_code=%s,updated_at=now() WHERE id=%s AND status='SENDING'""",
            (status, transport_status, aeat_status,
             json.dumps(response_summary) if response_summary is not None else None,
             http_status, wait_seconds, error_code, job_id),
        )
        if wait_seconds is not None:
            conn.execute(
                "UPDATE gateway_pacing SET next_allowed_at=GREATEST(next_allowed_at, now() + (%s * interval '1 second')) WHERE id=1",
                (max(60, min(int(wait_seconds), 86400)),),
            )

def reconcile_original_job(job_id, *, aeat_status, response_summary):
    with connect() as conn:
        if aeat_status in {"ACCEPTED", "PARTIAL", "CANCELLED"}:
            conn.execute(
                """UPDATE gateway_jobs SET status='RECONCILED',aeat_status=%s,
                   response_summary=%s,updated_at=now()
                   WHERE id=%s AND operation='REG_FACTU' AND status='OUTCOME_UNKNOWN'""",
                (aeat_status, json.dumps(response_summary), job_id),
            )
        elif aeat_status == "NOT_FOUND_IN_AEAT_QUERY":
            conn.execute(
                """UPDATE gateway_jobs SET aeat_status=%s,response_summary=%s,updated_at=now()
                   WHERE id=%s AND operation='REG_FACTU' AND status='OUTCOME_UNKNOWN'""",
                (aeat_status, json.dumps(response_summary), job_id),
            )
