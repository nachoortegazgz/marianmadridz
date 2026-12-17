import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("C3 preparation and delivery are not blocked by a global read-only latch", async () => {
  const core = await readFile(new URL("../exports/exportCore.js", import.meta.url), "utf8");
  assert.doesNotMatch(core, /EXTERNAL_INTEGRATION_READ_ONLY|C3_READ_ONLY_MODE/);
  assert.match(core, /prepareExternalRegistryPackageInternal/);
  assert.match(core, /deliverExternalRegistryPackageInternal/);
});

test("C3 web entry points retain manager authorization", async () => {
  const source = await readFile(new URL("../exports/exportService.web.js", import.meta.url), "utf8");
  assert.match(source, /prepareExternalRegistryPackage = webMethod\(\s*Permissions\.SiteMember/);
  assert.match(source, /deliverExternalRegistryPackage = webMethod\(\s*Permissions\.SiteMember/);
  assert.match(source, /await requireMarianStaffManager\(traceId\)/);
  assert.match(source, /prepareExternalRegistryPackageInternal\(/);
  assert.match(source, /deliverExternalRegistryPackageInternal\(/);
});