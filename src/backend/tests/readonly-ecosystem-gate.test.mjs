import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { FISCAL_EXTERNAL_INTEGRATION_READ_ONLY } from "backend/internalConfig";
import {
  prepareExternalRegistryPackageInternal,
  deliverExternalRegistryPackageInternal,
} from "backend/exports/exportCore";

test("C3-READONLY-01 fiscal registry export remains independently read-only", () => {
  assert.equal(FISCAL_EXTERNAL_INTEGRATION_READ_ONLY, true);
});

test("C3-READONLY-02 preparation fails closed before reading fiscal data or writing Wix outbox", async () => {
  await assert.rejects(
    () => prepareExternalRegistryPackageInternal({
      year: 2026, quarter: 4, traceId: "readonly-test",
    }),
    (error) => error?.code === "C3_READ_ONLY_MODE",
  );
});

test("C3-READONLY-03 delivery fails closed before Graph/SharePoint access", async () => {
  await assert.rejects(
    () => deliverExternalRegistryPackageInternal({
      artifactId: "a".repeat(64), traceId: "readonly-test",
    }),
    (error) => error?.code === "C3_READ_ONLY_MODE",
  );
});

test("C3-READONLY-04 web entry points remain manager-gated and internal-core routed", async () => {
  const source = await readFile(new URL("../exports/exportService.web.js", import.meta.url), "utf8");
  assert.match(source, /prepareExternalRegistryPackage = webMethod\(\s*Permissions\.SiteMember/);
  assert.match(source, /deliverExternalRegistryPackage = webMethod\(\s*Permissions\.SiteMember/);
  assert.match(source, /await requireTpvMarianManager\(traceId\)/);
  assert.match(source, /prepareExternalRegistryPackageInternal\(/);
  assert.match(source, /deliverExternalRegistryPackageInternal\(/);
});
