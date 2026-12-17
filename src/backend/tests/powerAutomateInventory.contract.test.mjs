import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");

test("Power Automate inventory is read-only and scoped to the exact default environment", async () => {
  const script = await readFile(join(root, "scripts", "m365", "Export-PowerAutomateInventory.ps1"), "utf8");
  assert.match(script, /Default-f1524d4e-8509-4e25-b280-dc69d338c1f5/);
  assert.match(script, /Add-PowerAppsAccount -Endpoint prod/);
  assert.match(script, /Get-AdminPowerAppEnvironment -EnvironmentName \$EnvironmentName/);
  assert.match(script, /Get-AdminFlow -EnvironmentName \$EnvironmentName/);
  assert.match(script, /Get-AdminFlowOwnerRole -EnvironmentName \$EnvironmentName -FlowName/);
  assert.match(script, /Get-AdminPowerAppConnection -EnvironmentName \$EnvironmentName/);
  assert.match(script, /Mode = 'READ_ONLY_INVENTORY'/);
  assert.match(script, /ConnectionSecretsExported = \$false/);
  assert.match(script, /FlowStateChanged = \$false/);
  assert.match(script, /PermissionsChanged = \$false/);
  assert.doesNotMatch(script, /\b(Set|Enable|Disable|Remove|New)-AdminFlow\b/i);
  assert.doesNotMatch(script, /ClientSecret|Password\s*=|ConvertTo-SecureString/i);
  assert.doesNotMatch(script, /Export-PowerApp|FlowDefinition|connectionParameters/i);
});
