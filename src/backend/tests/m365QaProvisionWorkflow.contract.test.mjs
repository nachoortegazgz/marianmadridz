import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");

test("legacy SharePoint QA workflows are no-op and cannot connect or provision", async () => {
  for (const name of [
    "m365-sharepoint-qa-provision.yml",
    "m365-sharepoint-readonly-preflight.yml",
  ]) {
    const workflow = await readFile(join(root, ".github", "workflows", name), "utf8");
    assert.match(workflow, /No-op/);
    assert.match(workflow, /_QA_SINTETICO/);
    assert.doesNotMatch(workflow, /M365_ADMIN_CERT_PFX_BASE64|M365_ADMIN_APP_ID|Connect-MgGraph|Invoke-MgGraphRequest|Install-Module|Provision-MarianaMadridRawQaTree|Method POST/);
  }
  const script = await readFile(join(root, "scripts", "m365", "Provision-MarianaMadridRawQaTree.ps1"), "utf8");
  assert.match(script, /SCRIPT_RETIRED/);
  assert.doesNotMatch(script, /Connect-MgGraph|Invoke-MgGraphRequest|Ensure-ChildFolder|Method POST/);
});
