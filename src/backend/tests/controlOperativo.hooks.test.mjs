/**
 * ControlOperativo CMS boundary contracts.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  ControlOperativo_beforeInsert,
  ControlOperativo_beforeUpdate,
  ControlOperativo_beforeRemove,
  readControlPayload,
} from "../data.js";
import {
  CONTROL_TYPE,
  CONTROL_STATUS,
  WEBHOOK_CLAIM_STATUS,
  OPERATIONAL_COLLECTIONS,
  TPV_RUNTIME_POLICY,
} from "../internalConfig.js";
import { wixDataMock } from "./loader.mjs";

const COLLECTION = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
const RESOURCE_ID = "11111111-1111-4111-8111-111111111111";

function base(controlType) {
  return {
    controlType,
    dedupeKey: `${controlType}:unit-test-key`,
    status: CONTROL_STATUS.ACTIVE,
    traceId: "trace-unit-001",
    payload: {},
  };
}

function seed(record) {
  wixDataMock._reset();
  wixDataMock._seed(COLLECTION, [record]);
}

describe("ControlOperativo hooks", () => {
  it("rejects root fields absent from the live Wix schema", () => {
    for (const field of ["pairToken", "maxAttempts", "alertType", "severity", "message", "operationDate"]) {
      const candidate = { ...base(CONTROL_TYPE.SYSTEM_FLAG), [field]: "legacy-root-field" };
      assert.throws(
        () => ControlOperativo_beforeInsert(candidate),
        /absent from live CMS schema/
      );
    }
  });

  it("rejects missing, null, array and primitive payloads required by live CMS schema", () => {
    for (const payload of [undefined, null, [], "not-an-object", 1]) {
      const candidate = { ...base(CONTROL_TYPE.SLOT_LOCK), resourceId: RESOURCE_ID,
        expiresAt: new Date(Date.now() + 60000), payload };
      assert.throws(
        () => ControlOperativo_beforeInsert(candidate),
        /payload OBJECT/
      );
    }
    const valid = { ...base(CONTROL_TYPE.SLOT_LOCK), resourceId: RESOURCE_ID,
      expiresAt: new Date(Date.now() + 60000), payload: {} };
    assert.equal(ControlOperativo_beforeInsert(valid), valid);
  });

  it("validates inserts and all type-specific required fields", () => {
    const validLock = {
      ...base(CONTROL_TYPE.SLOT_LOCK),
      resourceId: RESOURCE_ID,
      expiresAt: new Date(Date.now() + 60000),
    };
    assert.deepEqual(ControlOperativo_beforeInsert(validLock), validLock);

    const validDisplayToken = {
      ...base(CONTROL_TYPE.DISPLAY_TOKEN),
      bookingId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
      attempts: 0,
      expiresAt: new Date(Date.now() + 60000),
      payload: { maxAttempts: 3 },
    };
    assert.deepEqual(ControlOperativo_beforeInsert(validDisplayToken), validDisplayToken);
    assert.throws(
      () => ControlOperativo_beforeInsert({ ...validDisplayToken, payload: {} }),
      /maxAttempts/
    );

    const validClaim = {
      ...base(CONTROL_TYPE.WEBHOOK_CLAIM),
      eventId: "wix-event-001",
      eventType: "BOOKING_CONFIRMED",
      status: WEBHOOK_CLAIM_STATUS.IN_PROGRESS,
      version: 1,
      attempts: 1,
      expiresAt: new Date(Date.now() + 60000),
      payload: { eventType: "BOOKING_CONFIRMED" },
    };
    assert.deepEqual(ControlOperativo_beforeInsert(validClaim), validClaim);

    assert.throws(
      () => ControlOperativo_beforeInsert({ ...validClaim, attempts: undefined }),
      /attempts/
    );
    assert.throws(
      () => ControlOperativo_beforeInsert({ ...validClaim, expiresAt: undefined }),
      /expiresAt/
    );
    assert.throws(
      () => ControlOperativo_beforeInsert({ ...validClaim, ownerToken: "retired-token" }),
      /ownerToken/
    );

    assert.throws(
      () => ControlOperativo_beforeInsert({ ...base("INVALID_TYPE") }),
      /controlType/
    );
    assert.throws(
      () => ControlOperativo_beforeInsert(base(CONTROL_TYPE.WEBHOOK_EVENT)),
      /eventId/
    );
    const validEvent = {
      ...base(CONTROL_TYPE.WEBHOOK_EVENT),
      eventId: "wix-event-002",
      eventType: "BOOKING_CONFIRMED",
      processedAt: new Date(),
      payload: { eventType: "BOOKING_CONFIRMED" },
    };
    assert.deepEqual(ControlOperativo_beforeInsert(validEvent), validEvent);
    assert.throws(
      () => ControlOperativo_beforeInsert({ ...validEvent, eventType: undefined }),
      /eventType/
    );
    assert.throws(
      () => ControlOperativo_beforeInsert({ ...validEvent, processedAt: undefined }),
      /processedAt/
    );
    assert.throws(
      () => ControlOperativo_beforeInsert({
        ...base(CONTROL_TYPE.SLOT_LOCK),
        expiresAt: new Date(Date.now() + 60000),
      }),
      /resourceId/
    );
    assert.throws(
      () => ControlOperativo_beforeInsert({
        ...base(CONTROL_TYPE.SLOT_LOCK),
        resourceId: RESOURCE_ID,
        expiresAt: "not-a-date",
      }),
      /expiresAt/
    );

    const reservationLock = {
      ...base(CONTROL_TYPE.SLOT_LOCK),
      dedupeKey: "slot_test_" + RESOURCE_ID + "_29900000_29900060",
      resourceId: RESOURCE_ID,
      expiresAt: new Date(Date.now() + 60000),
      payload: {
        slotStart: new Date("2026-11-27T08:00:00.000Z"),
        slotEnd: new Date("2026-11-27T09:00:00.000Z"),
      },
    };
    assert.deepEqual(ControlOperativo_beforeInsert(reservationLock), reservationLock);
    for (const payload of [
      {},
      { slotStart: new Date("2026-11-27T09:00:00.000Z"), slotEnd: new Date("2026-11-27T08:00:00.000Z") },
      { slotStart: "invalid", slotEnd: new Date("2026-11-27T09:00:00.000Z") },
    ]) {
      assert.throws(
        () => ControlOperativo_beforeInsert({ ...reservationLock, payload }),
        /payload\.slotStart and payload\.slotEnd/
      );
    }
  });

  it("requires reproducible evidence for new TPV_TEST_RUN records", () => {
    const validRun = {
      ...base(CONTROL_TYPE.TPV_TEST_RUN),
      payload: {
        testRunId: "TPVQA-20261203-01",
        commitSha: "a".repeat(40),
        environment: "WIX_PREVIEW",
        fixtureId: "tpv-offline-fixture-v1",
      },
    };
    assert.deepEqual(ControlOperativo_beforeInsert(validRun), validRun);

    for (const field of ["testRunId", "environment", "fixtureId"]) {
      const payload = { ...validRun.payload, [field]: " " };
      assert.throws(
        () => ControlOperativo_beforeInsert({ ...validRun, payload }),
        new RegExp(`TPV_TEST_RUN requires payload\\.${field}`)
      );
    }
    for (const commitSha of ["", "not-a-commit-sha", "a".repeat(39), "a".repeat(65)]) {
      assert.throws(
        () => ControlOperativo_beforeInsert({
          ...validRun,
          payload: { ...validRun.payload, commitSha },
        }),
        /TPV_TEST_RUN requires a valid payload\.commitSha/
      );
    }
  });

  it("does not retroactively require evidence when updating historical TPV_TEST_RUN records", async () => {
    const original = {
      _id: "tpv-test-run-legacy",
      ...base(CONTROL_TYPE.TPV_TEST_RUN),
    };
    seed(original);

    const updated = await ControlOperativo_beforeUpdate({
      _id: original._id,
      status: CONTROL_STATUS.COMPLETED,
    });

    assert.equal(updated.status, CONTROL_STATUS.COMPLETED);
    assert.deepEqual(updated.payload, {});
  });

  it("merges partial updates with the persisted record before validating", async () => {
    const original = {
      _id: "lock-1",
      ...base(CONTROL_TYPE.SLOT_LOCK),
      resourceId: RESOURCE_ID,
      expiresAt: new Date(Date.now() + 60000),
      payload: { owner: "saga" },
    };
    seed(original);

    const updated = await ControlOperativo_beforeUpdate({
      _id: original._id,
      status: CONTROL_STATUS.COMPLETED,
    });

    assert.equal(updated.controlType, CONTROL_TYPE.SLOT_LOCK);
    assert.equal(updated.resourceId, RESOURCE_ID);
    assert.equal(updated.dedupeKey, original.dedupeKey);
    assert.equal(updated.traceId, original.traceId);
    assert.deepEqual(updated.payload, original.payload);
    assert.equal(updated.status, CONTROL_STATUS.COMPLETED);
  });

  it("rejects partial updates that break a type-specific invariant", async () => {
    const original = {
      _id: "lock-2",
      ...base(CONTROL_TYPE.SLOT_LOCK),
      resourceId: RESOURCE_ID,
      expiresAt: new Date(Date.now() + 60000),
    };
    seed(original);

    await assert.rejects(
      ControlOperativo_beforeUpdate({
        _id: original._id,
        resourceId: "",
      }),
      /resourceId/
    );
  });

  it("accepts the scoped TPV SANDBOX refund lock as a canonical mutable control type", async () => {
    const original = {
      _id: "tpv-refund-lock-1",
      ...base(CONTROL_TYPE.TPV_REFUND_LOCK),
      dedupeKey: "TPV_REFUND:" + "a".repeat(32),
      version: 0,
      expiresAt: new Date(Date.now() + 60000),
      payload: {
        saleId: "sale-test-001",
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
        siteId: TPV_RUNTIME_POLICY.SITE_ID,
      },
    };
    assert.deepEqual(ControlOperativo_beforeInsert(original), original);
    seed(original);
    const updated = await ControlOperativo_beforeUpdate({
      _id: original._id,
      status: "RELEASED",
      version: 1,
    });
    assert.equal(updated.controlType, CONTROL_TYPE.TPV_REFUND_LOCK);
    assert.equal(updated.status, "RELEASED");
    assert.equal(updated.version, 1);
  });

  it("accepts the scoped TPV SANDBOX session lock as a canonical mutable control type", async () => {
    const original = {
      _id: "tpv-session-lock-1",
      ...base(CONTROL_TYPE.TPV_SESSION_LOCK),
      dedupeKey: "TPV_SESSION:" + "b".repeat(32),
      version: 0,
      expiresAt: new Date(Date.now() + 60000),
      payload: {
        sessionId: "TPV-SESSION-20261202",
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
        siteId: TPV_RUNTIME_POLICY.SITE_ID,
      },
    };
    assert.deepEqual(ControlOperativo_beforeInsert(original), original);
    seed(original);
    const updated = await ControlOperativo_beforeUpdate({
      _id: original._id,
      status: "RELEASED",
      version: 1,
    });
    assert.equal(updated.controlType, CONTROL_TYPE.TPV_SESSION_LOCK);
    assert.equal(updated.status, "RELEASED");
    assert.equal(updated.version, 1);
  });

  it("rejects incomplete or mistyped TPV ControlOperativo locks", () => {
    const validRefundLock = {
      _id: "tpv-refund-lock-contract",
      ...base(CONTROL_TYPE.TPV_REFUND_LOCK),
      dedupeKey: "TPV_REFUND:" + "c".repeat(32),
      version: 0,
      expiresAt: new Date(Date.now() + 60000),
      payload: {
        saleId: "sale-contract-001",
        sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
        siteId: TPV_RUNTIME_POLICY.SITE_ID,
      },
    };
    assert.doesNotThrow(() => ControlOperativo_beforeInsert(validRefundLock));

    const invalidCases = [
      [{ ...validRefundLock, payload: { ...validRefundLock.payload, saleId: "" } }, /saleId/],
      [{ ...validRefundLock, status: "COMPLETED" }, /status/],
      [{ ...validRefundLock, version: "0" }, /version.*NUMBER/],
      [{ ...validRefundLock, dedupeKey: "TPV_REFUND:invalid" }, /dedupeKey format/],
      [{ ...validRefundLock, payload: { ...validRefundLock.payload, sourceType: "SYNTHETIC" } }, /sourceType\/siteId mismatch/],
      [{ ...validRefundLock, payload: { ...validRefundLock.payload, siteId: "00000000-0000-4000-8000-000000000000" } }, /sourceType\/siteId mismatch/],
    ];
    for (const [candidate, expected] of invalidCases) {
      assert.throws(() => ControlOperativo_beforeInsert(candidate), expected);
    }
  });

  it("keeps webhook-event evidence immutable", async () => {
    const original = {
      _id: "event-1",
      ...base(CONTROL_TYPE.WEBHOOK_EVENT),
      eventId: "wix-event-1",
      eventType: "BOOKING_CONFIRMED",
      processedAt: new Date(),
    };
    seed(original);

    await assert.rejects(
      ControlOperativo_beforeUpdate({
        _id: original._id,
        status: CONTROL_STATUS.CLOSED,
      }),
      (error) => error?.code === "WEBHOOK_EVENT_APPEND_ONLY"
    );

    await assert.rejects(
      ControlOperativo_beforeUpdate({
        _id: original._id,
        controlType: CONTROL_TYPE.SLOT_LOCK,
        resourceId: RESOURCE_ID,
        expiresAt: new Date(Date.now() + 60000),
      }),
      (error) => error?.code === "WEBHOOK_EVENT_APPEND_ONLY"
    );
  });

  it("rejects removal of webhook-event evidence", async () => {
    const original = {
      _id: "event-2",
      ...base(CONTROL_TYPE.WEBHOOK_EVENT),
      eventId: "wix-event-2",
    };
    seed(original);

    await assert.rejects(
      ControlOperativo_beforeRemove(original._id),
      (error) => error?.code === "CMS_DELETE_PROHIBITED"
    );
  });

  it("prohibits deletion of an expiring operational lock", async () => {
    const original = {
      _id: "lock-3",
      ...base(CONTROL_TYPE.SLOT_LOCK),
      resourceId: RESOURCE_ID,
      expiresAt: new Date(Date.now() + 60000),
    };
    seed(original);

    await assert.rejects(
      ControlOperativo_beforeRemove(original._id),
      (error) => error?.code === "CMS_DELETE_PROHIBITED"
    );
  });

  it("reads only the canonical structured payload", () => {
    assert.deepEqual(
      readControlPayload({ _id: "canonical-control-1", payload: { status: "ACTIVE" } }),
      { status: "ACTIVE" }
    );
    assert.deepEqual(
      readControlPayload({ _id: "retired-control-1", payloadJson: '{"status":"ACTIVE"}' }),
      {}
    );
  });

  it("keeps the canonical control type set", () => {
    const expected = [
      "SLOT_LOCK", "WEBHOOK_CLAIM", "WEBHOOK_EVENT", "IDEMPOTENCY", "RATE_LIMIT",
      "SYSTEM_FLAG", "DEDUPE_KEY", "LEDGER_IDEMPOTENCY",
      "COMPENSATION", "ALERT", "DAYS_CACHE", "DUAL_CACHE",
      "DISPLAY_TOKEN", "TPV_AUDIT_EVENT", "TPV_REFUND_LOCK", "TPV_SESSION_LOCK", "TPV_TEST_RUN", "TPV_TEST_SESSION_LOCK",
    ];
    assert.deepEqual(Object.values(CONTROL_TYPE).sort(), expected.sort());
  });
});
