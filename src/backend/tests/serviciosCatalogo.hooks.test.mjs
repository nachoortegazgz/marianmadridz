import test from "node:test";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

import { ServiciosCatalogo_beforeInsert, ServiciosCatalogo_beforeUpdate } from "../data.js";
import { computeTotalDuration } from "public/mmUtils";

const SERVICE_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0001";
const F2_SERVICE_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0002";

function dualService(overrides = {}) {
  return {
    _id: SERVICE_ID,
    serviceId: SERVICE_ID,
    linkedPhases: F2_SERVICE_ID,
    allowCombine: true,
    phase1Duration: 30,
    exposureDuration: 20,
    phase2Duration: 40,
    totalDuration: 90,
    ...overrides,
  };
}

test("CATALOG-TYPE-01 infers SERVICE only from a unique serviceId", async () => {
  const item = dualService();
  assert.equal(await ServiciosCatalogo_beforeInsert(item), item);
  assert.equal(item.catalogEntryType, "SERVICE");
});

test("CATALOG-TYPE-02 preserves an explicit pricing plan identity", async () => {
  const item = {
    _id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0003",
    catalogEntryType: "PRICING_PLAN",
    pricingPlanId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0004",
    sessionCount: 5,
  };
  assert.equal(await ServiciosCatalogo_beforeInsert(item), item);
  assert.equal(item.catalogEntryType, "PRICING_PLAN");
});

test("CATALOG-TYPE-03 infers PRICING_PLAN only when serviceId is absent", async () => {
  const item = {
    _id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0005",
    pricingPlanId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeee0006",
    sessionCount: 5,
  };
  assert.equal(await ServiciosCatalogo_beforeInsert(item), item);
  assert.equal(item.catalogEntryType, "PRICING_PLAN");
});

test("CATALOG-TYPE-04 rejects ambiguous or incomplete catalog identity", async () => {
  await assert.rejects(() => ServiciosCatalogo_beforeInsert({ _id: SERVICE_ID }), /catalogEntryType no se puede inferir/);
  await assert.rejects(() => ServiciosCatalogo_beforeInsert(dualService({ catalogEntryType: "SERVICE", pricingPlanId: F2_SERVICE_ID })), /SERVICE requiere/);
  await assert.rejects(() => ServiciosCatalogo_beforeInsert({
    _id: SERVICE_ID, catalogEntryType: "PRICING_PLAN", serviceId: SERVICE_ID,
    pricingPlanId: F2_SERVICE_ID,
  }), /PRICING_PLAN requiere/);
  await assert.rejects(() => ServiciosCatalogo_beforeInsert(dualService({ catalogEntryType: "UNKNOWN" })), /catalogEntryType invalido/);
});

test("CATALOG-TYPE-05 beforeUpdate normalizes legacy service rows", async () => {
  const item = dualService({ catalogEntryType: "" });
  assert.equal(await ServiciosCatalogo_beforeUpdate(item), item);
  assert.equal(item.catalogEntryType, "SERVICE");
});

test("CATALOG-DURATION-01 accepts an exact sum of dual service phases", async () => {
  const item = dualService();
  assert.equal(await ServiciosCatalogo_beforeInsert(item), item);
  assert.equal(item.totalDuration, 90);
});

test("CATALOG-DURATION-02 requires totalDuration on dual services", async () => {
  await assert.rejects(
    () => ServiciosCatalogo_beforeInsert(dualService({ totalDuration: undefined })),
    /requiere .*totalDuration explicitos/
  );
});

test("CATALOG-DURATION-03 rejects a one-minute mismatch", async () => {
  await assert.rejects(
    () => ServiciosCatalogo_beforeInsert(dualService({ totalDuration: 91 })),
    /coincidir exactamente/
  );
});

test("CATALOG-DURATION-04 accepts numeric strings and rejects malformed values", async () => {
  const item = dualService({ phase1Duration: "30" });
  assert.equal(await ServiciosCatalogo_beforeInsert(item), item);
  assert.equal(item.phase1Duration, 30);
  await assert.rejects(
    () => ServiciosCatalogo_beforeInsert(dualService({ phase1Duration: "thirty" })),
    /phase1Duration debe ser explicito y no negativo/
  );
});

test("CATALOG-DURATION-05 rejects an explicit zero total when phases are positive", async () => {
  await assert.rejects(
    () => ServiciosCatalogo_beforeInsert(dualService({ totalDuration: 0 })),
    /coincidir exactamente/
  );
});


test("CATALOG-DURATION-06 requires every dual duration and rejects invalid allowCombine values", async () => {
  for (const field of ["phase1Duration", "exposureDuration", "phase2Duration", "totalDuration"]) {
    await assert.rejects(
      () => ServiciosCatalogo_beforeInsert(dualService({ [field]: undefined })),
      /debe ser explicito|requiere phase1Duration/
    );
  }
  for (const value of ["false", "", "TRUE", 1, 0, "yes"]) {
    await assert.rejects(
      () => ServiciosCatalogo_beforeInsert(dualService({ allowCombine: value })),
      /allowCombine debe ser booleano/
    );
  }
  const normalized = dualService({ allowCombine: "true" });
  assert.equal(await ServiciosCatalogo_beforeInsert(normalized), normalized);
  assert.equal(normalized.allowCombine, true);
});

test("CATALOG-DURATION-07 simple services require phase1 and do not persist phase2 or exposure", async () => {
  const item = dualService({
    allowCombine: false,
    phase1Duration: "30",
    exposureDuration: 20,
    phase2Duration: 40,
    totalDuration: 0,
  });
  assert.equal(await ServiciosCatalogo_beforeInsert(item), item);
  assert.equal(item.phase1Duration, 30);
  assert.equal(item.totalDuration, 30);
  assert.equal(item.allowCombine, false);
  assert.equal("exposureDuration" in item, false);
  assert.equal("phase2Duration" in item, false);

  await assert.rejects(
    () => ServiciosCatalogo_beforeInsert(dualService({ allowCombine: false, phase1Duration: undefined })),
    /phase1Duration debe ser explicito/
  );
});

test("CATALOG-DURATION-08 computes simple and dual durations without zero fallbacks", async () => {
  assert.equal(computeTotalDuration({ phase1Duration: 30 }), 30);
  assert.equal(computeTotalDuration({
    allowCombine: true,
    phase1Duration: 30,
    exposureDuration: 0,
    phase2Duration: 40,
    totalDuration: 70,
  }), 70);
  assert.equal(computeTotalDuration({
    allowCombine: true,
    phase1Duration: 30,
    exposureDuration: undefined,
    phase2Duration: 40,
    totalDuration: 70,
  }), null);
  assert.equal(computeTotalDuration({
    allowCombine: true,
    phase1Duration: 30,
    exposureDuration: 20,
    phase2Duration: 40,
    totalDuration: 91,
  }), null);
});

test("CATALOG-REMOVE-01 leaves catalog removal to native CMS permissions after Draft maintenance removal", async () => {
  const data = await readFile(new URL("../data.js", import.meta.url), "utf8");
  assert.doesNotMatch(data, /_draftOwnerMutation/);
  assert.doesNotMatch(data, /ServiciosCatalogo_beforeRemove|ComplementosCatalogo_beforeRemove/);
});
