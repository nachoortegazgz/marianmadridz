import test from "node:test";
import assert from "node:assert/strict";
import {
  AEAT_ENVIRONMENT,
  AEAT_RUNTIME_POLICY,
  assertAeatEnvironmentAllowed,
} from "../internalConfig.js";

test("AEAT environment defaults to TEST_EXTERNAL and rejects all other environments", () => {
  assert.equal(AEAT_RUNTIME_POLICY.DEFAULT_ENVIRONMENT, "TEST_EXTERNAL");
  assert.equal(assertAeatEnvironmentAllowed(AEAT_ENVIRONMENT.TEST_EXTERNAL), "TEST_EXTERNAL");
  assert.throws(() => assertAeatEnvironmentAllowed("LOCAL"), /AEAT_ENVIRONMENT_NOT_ALLOWED/);
});

test("AEAT PRODUCTION remains blocked unless both explicit gates are enabled", () => {
  assert.equal(AEAT_RUNTIME_POLICY.PRODUCTION_ENABLED, false);
  assert.throws(() => assertAeatEnvironmentAllowed(AEAT_ENVIRONMENT.PRODUCTION), /AEAT_PRODUCTION_DISABLED/);
  assert.throws(
    () => assertAeatEnvironmentAllowed(AEAT_ENVIRONMENT.PRODUCTION, { productionEnabled: true }),
    /AEAT_PRODUCTION_DISABLED/,
  );
});
