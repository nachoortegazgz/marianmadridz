import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  AEAT_ENVIRONMENT_CONFIG,
  AEAT_TPV_FISCAL_WRITES_ENABLED,
  AEAT_EXTERNAL_COMMUNICATIONS_ENABLED,
} from "backend/internalConfig";

test("C3-READONLY-01 SharePoint registry export is not blocked by a global external read-only latch", async () => {
  const [config, core] = await Promise.all([
    readFile(new URL("../internalConfig.js", import.meta.url), "utf8"),
    readFile(new URL("../exports/exportCore.js", import.meta.url), "utf8"),
  ]);
  assert.doesNotMatch(config, /FISCAL_EXTERNAL_INTEGRATION_READ_ONLY/);
  assert.doesNotMatch(core, /FISCAL_EXTERNAL_INTEGRATION_READ_ONLY|C3_READ_ONLY_MODE/);
  assert.match(core, /appendC3PreparedEvent/);
  assert.match(core, /uploadAndVerifySharePointPackage/);
  assert.match(core, /appendC3VerifiedEvent/);
});

test("C3-READONLY-02 AEAT remains independently isolated", () => {
  assert.equal(AEAT_TPV_FISCAL_WRITES_ENABLED, false);
  assert.equal(AEAT_EXTERNAL_COMMUNICATIONS_ENABLED, false);
  assert.equal(AEAT_ENVIRONMENT_CONFIG.ENVIRONMENT_MODE, "TEST_EXTERNAL");
  assert.deepEqual(AEAT_ENVIRONMENT_CONFIG.ALLOWED_ENVIRONMENTS, ["TEST_EXTERNAL"]);
  assert.equal(AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED, false);
  assert.deepEqual(AEAT_ENVIRONMENT_CONFIG.ALLOWED_ENVIRONMENTS, ["TEST_EXTERNAL"]);
});

test("C3-READONLY-03 export preparation and delivery retain their domain validation", async () => {
  const core = await readFile(new URL("../exports/exportCore.js", import.meta.url), "utf8");
  assert.match(core, /C3_OUTBOX_TRACE_ID_REQUIRED/);
  assert.match(core, /C3_EXPORT_PERIOD_INVALID/);
  assert.match(core, /C3_EXPORT_SOURCE_DATA_INCOMPLETE/);
  assert.match(core, /C3_DELIVERY_ARTIFACT_ID_INVALID/);
  assert.match(core, /C3_DELIVERY_PREPARATION_NOT_FOUND/);
  assert.match(core, /C3_DELIVERY_SOURCE_CHANGED/);
});

test("C3-READONLY-04 web entry points remain manager-gated and internal-core routed", async () => {
  const source = await readFile(new URL("../exports/exportService.web.js", import.meta.url), "utf8");
  assert.match(source, /prepareExternalRegistryPackage = webMethod\(\s*Permissions\.Anyone/);
  assert.match(source, /deliverExternalRegistryPackage = webMethod\(\s*Permissions\.Anyone/);
  assert.match(source, /await requireTpvMarianManager\(traceId\)/);
  assert.match(source, /prepareExternalRegistryPackageInternal\(/);
  assert.match(source, /deliverExternalRegistryPackageInternal\(/);
});
