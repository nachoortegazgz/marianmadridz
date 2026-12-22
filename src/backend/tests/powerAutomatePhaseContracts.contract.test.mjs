import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const read = (path) => readFile(join(root, path), "utf8");

test("M365 scripts and operator docs use the actual parameter names", async () => {
  const provisioner = await read("scripts/m365/Provision-SharePointMonthlyPartitions.ps1");
  const roles = await read("scripts/m365/Define-SharePointRoles.ps1");
  const checklist = await read("docs/DEPLOYMENT-PENDING-CHECKLIST.md");
  const runbook = await read("docs/OPERATOR-RUNBOOK-PHASE1-WIX-M365.md");
  assert.match(provisioner, /\[string\[\]\]\$Periods/);
  assert.match(roles, /\[string\]\$ClientId/);
  assert.doesNotMatch(checklist + runbook, /-Months\b/);
  assert.doesNotMatch(checklist + runbook, /-PnPClientId\b/);
  assert.match(checklist + runbook, /-Periods/);
  assert.match(checklist + runbook, /-ClientId/);
});

test("legacy PA apply manifest is valid JSON and explicitly non-executable", async () => {
  const manifest = JSON.parse(await read("docs/power-automate/PA-01-PA-04-APPLY-MANIFEST.json"));
  assert.equal(manifest.schemaVersion, "1.0.0");
  assert.equal(manifest.status, "SUPERSEDED_NOT_EXECUTABLE");
  assert.equal(manifest.tenantState, "NOT_VERIFIED_BY_THIS_FILE");
  assert.ok(manifest.replacedBy.includes("WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md"));
});

test("legacy PA-01/PA-04 documents are archived and no longer define routes or actions", async () => {
  const pa01 = await read("docs/power-automate/PA-01-MM-Raw-Ingest-Monitor.md");
  const pa04 = await read("docs/power-automate/PA-04-MM-Raw-DeadLetter.md");
  for (const doc of [pa01, pa04]) {
    assert.ok(doc.includes("supersedida") || doc.includes("supersedido"));
    assert.ok(doc.includes("WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22"));
    assert.doesNotMatch(doc, /RelativePath|ObservationKey|_QA_SINTETICO|Create file|Update file/);
  }
});
