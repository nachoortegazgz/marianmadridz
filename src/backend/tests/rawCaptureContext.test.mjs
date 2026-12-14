import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { resolveRawCaptureContext, RAW_CAPTURE_WINDOW_ID, RAW_CAPTURE_WINDOW_TTL_MS } from "../exports/rawCaptureContextCore.js";

const now = Date.parse("2026-12-14T12:00:00.000Z");
const secret = "server-only-test-secret-value";
const validWindow = {
  _id: RAW_CAPTURE_WINDOW_ID, controlType: "SYSTEM_FLAG", status: "ACTIVE",
  eventType: "RAW_SOURCE_CAPTURE_WINDOW", dedupeKey: RAW_CAPTURE_WINDOW_ID,
  expiresAt: new Date(now + 60_000),
  payload: { purpose: "synthetic-qa", authorizationMethod: "STAFF_COLLABORATOR_AND_MARIAN_MANAGER", authorizedActorId: "staff-admin-001", secretHash: createHash("sha256").update(secret).digest("hex") },
};
const base = {
  callerInput: { eventId: "evt-1" }, mode: "qa_synthetic_local",
  externalReadOnly: true, productionApproved: false, now,
  getSecret: async () => secret, getWindow: async () => validWindow,
  verifySecretHash: async (value, hash) => createHash("sha256").update(value).digest("hex") === hash,
};
const deny = async (overrides = {}) => resolveRawCaptureContext({ ...base, ...overrides });

test("caller cannot force synthetic-qa with environment, Preview or isPreview", async () => {
  for (const patch of [{ environment: "synthetic-qa" }, { viewMode: "Preview" }, { isPreview: true }]) {
    const result = await deny({ callerInput: { ...base.callerInput, ...patch }, testAuthorization: true });
    assert.equal(result.status, "NOT_QUEUED");
    assert.equal(result.errorCode, "RAW_CALLER_ENVIRONMENT_FORBIDDEN");
  }
});

test("production approval always blocks synthetic labeling", async () => {
  const result = await deny({ productionApproved: true, testAuthorization: true });
  assert.equal(result.errorCode, "RAW_PRODUCTION_APPROVED");
});

test("disabled-by-default mode blocks even when secret and window are available", async () => {
  const result = await deny({ mode: "disabled" });
  assert.equal(result.status, "NOT_QUEUED");
  assert.equal(result.errorCode, "RAW_ENVIRONMENT_UNVERIFIED");
});

test("missing secret or expired window fails closed", async () => {
  assert.equal((await deny({ getSecret: async () => "" })).errorCode, "RAW_ENVIRONMENT_UNVERIFIED");
  assert.equal((await deny({ getWindow: async () => ({ ...validWindow, expiresAt: new Date(now - 1) }) })).errorCode, "RAW_ENVIRONMENT_UNVERIFIED");
});

test("window with TTL above the bounded maximum is rejected", async () => {
  const result = await deny({ getWindow: async () => ({ ...validWindow, expiresAt: new Date(now + RAW_CAPTURE_WINDOW_TTL_MS + 1) }) });
  assert.equal(result.status, "NOT_QUEUED");
});

test("server secret and unexpired ControlOperativo window must both match", async () => {
  const result = await deny();
  assert.deepEqual(result, { authorized: true, environment: "synthetic-qa", status: "AUTHORIZED_SERVER_WINDOW" });
});

test("mismatched server secret and window fails closed", async () => {
  const result = await deny({ verifySecretHash: async () => false });
  assert.equal(result.errorCode, "RAW_ENVIRONMENT_UNVERIFIED");
});

test("explicit test DI is accepted only with production gate closed", async () => {
  const result = await deny({ mode: "disabled", testAuthorization: true });
  assert.equal(result.environment, "synthetic-qa");
  assert.equal(result.status, "AUTHORIZED_TEST_DI");
});
