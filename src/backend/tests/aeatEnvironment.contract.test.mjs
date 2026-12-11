import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { AEAT_ENVIRONMENT_CONFIG, resolveAeatEnvironment } from "../internalConfig.js";

test("AEAT-ENV-01 defaults to TEST_EXTERNAL as the only active environment", () => {
  assert.equal(AEAT_ENVIRONMENT_CONFIG.DEFAULT_ENVIRONMENT, "TEST_EXTERNAL");
  assert.deepEqual(AEAT_ENVIRONMENT_CONFIG.ALLOWED_ENVIRONMENTS, ["TEST_EXTERNAL"]);
  assert.equal(AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED, false);
  assert.equal(resolveAeatEnvironment(undefined), "TEST_EXTERNAL");
  assert.equal(resolveAeatEnvironment("TEST_EXTERNAL"), "TEST_EXTERNAL");
});

test("AEAT-ENV-02 PRODUCTION is unconditionally blocked", () => {
  assert.throws(() => resolveAeatEnvironment("PRODUCTION"), /AEAT_ENVIRONMENT_NOT_ENABLED/);
  assert.throws(() => resolveAeatEnvironment("production"), /AEAT_ENVIRONMENT_NOT_ENABLED/);
});

test("AEAT-ENV-03 Velo consumers use the static guard without process.env", async () => {
  for (const path of ["../aeatSoap.js", "../aeatSif.js", "../aeatQr.js"]) {
    const source = await readFile(new URL(path, import.meta.url), "utf8");
    assert.match(source, /resolveAeatEnvironment\(environment\)/);
    assert.doesNotMatch(source, /process\.env/);
  }
});
