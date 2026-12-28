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

test("Power Automate apply manifest uses the live SharePoint resource identifiers", async () => {
  const manifest = JSON.parse(await read("docs/power-automate/PA-01-PA-04-APPLY-MANIFEST.json"));
  assert.equal(manifest.library.listId, "e5041520-5d71-46fa-9553-cb2c74faaf01");
  assert.equal(manifest.library.driveId, "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B");
  assert.deepEqual(manifest.lists, {
    MM_IntegrationEvents: "60c686d6-bd3e-4701-b5f7-ffd4c543e060",
    MM_IntegrationReconciliation: "819ecc1a-621a-4af7-bb58-f5f028970eb2",
    MM_IntegrationDeadLetter: "818151b5-b90f-4835-9121-fe8e262baddf",
    MM_IntegrationHealth: "b05eea01-5c64-4a66-9d2a-c31b2ce56b2b"
  });
  assert.equal(manifest.initialState, "Stopped");
  assert.equal(manifest.httpActionsAllowed, false);
  assert.equal(manifest.premiumConnectorsAllowed, false);
  assert.equal(manifest.periodReadback["2026/12"], "10/10_PRESENT");
  assert.equal(manifest.periodReadback["2027/01"], "10/10_PRESENT");
});

test("PA-01 and PA-04 contracts close route and ErrorCode allowlists without claiming deployment", async () => {
  const pa01 = await read("docs/power-automate/PA-01-MM-Raw-Ingest-Monitor.md");
  const pa04 = await read("docs/power-automate/PA-04-MM-Raw-DeadLetter.md");
  const manifest = JSON.parse(await read("docs/power-automate/PA-01-PA-04-APPLY-MANIFEST.json"));
  assert.match(pa01, /RelativePath/);
  assert.match(pa01, /2026\/12/);
  assert.match(pa01, /2027\/01/);
  assert.match(pa01, /_QA_SINTETICO/);
  assert.match(pa01, /ObservationKey = DriveId/);
  assert.match(pa04, /Allowlist exacta/);
  assert.match(pa04, /PA01_EVENTS_READ_FAILED/);
  assert.match(pa04, /PA03_DOCUMENT_POLICY_REJECTED/);
  assert.deepEqual(manifest.flows.map((flow) => flow.logicalName), ["PA-04", "PA-01"]);
  assert.ok(manifest.limitations.some((item) => item.includes("not a Power Platform solution ZIP")));
});
