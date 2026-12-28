import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const scriptsRoot = new URL("../../../scripts/m365/", import.meta.url);

test("Graph canary cleanup validates exact drive, item, path and PRUEBA marker before DELETE", async () => {
  const script = await readFile(new URL("Remove-ExactSharePointCanary.ps1", scriptsRoot), "utf8");
  assert.match(script, /GET -Uri \$itemUri/);
  assert.match(script, /\$item\.id -cne \$ItemId/);
  assert.match(script, /\$item\.name -cne \$ExpectedFileName/);
  assert.match(script, /ExpectedParentPath/);
  assert.match(script, /\[Parameter\(Mandatory = \$true\)\]\[string\]\$ExpectedETag/);
  assert.match(script, /\$item\.eTag -cne \$ExpectedETag/);
  assert.match(script, /If-Match.*ExpectedETag/);
  assert.match(script, /MM_SHAREPOINT_CANARY_V1/);
  assert.match(script, /\$payload\.marker -cne 'PRUEBA'/);
  assert.match(script, /\$payload\.canaryId -cne \$ExpectedCanaryId/);
  assert.match(script, /ShouldProcess/);
  assert.match(script, /-Method DELETE -Uri \$itemUri/);
  assert.match(script, /If-Match.*ExpectedETag/);
  assert.match(script, /CanaryDeleted = \$true/);
  assert.match(script, /GraphScopes = @\('Files\.ReadWrite'\)/);
  assert.match(script, /\[Parameter\(Mandatory = \$true\)\]\[string\]\$ExpectedAccount/);
  assert.match(script, /context\.Scopes -notcontains 'Files.ReadWrite'/);
  assert.doesNotMatch(script, /@marianmadrid\.es/);
  assert.match(script, /finally \{[\s\S]*?if \(\$connected\)[\s\S]*?Disconnect-MgGraph/);
  assert.doesNotMatch(script, /Sites\.ReadWrite\.All|Sites\.Manage\.All|Method POST|root:\/\*/);
});

test("canary upload retains its exact item ID before any read-back that may fail", async () => {
  const script = await readFile(new URL("Test-SharePointCanaryAndParity.ps1", scriptsRoot), "utf8");
  const upload = script.indexOf("$uploadedItem = Invoke-RestMethod");
  const retain = script.indexOf("$canaryId = [string]$uploadedItem.id", upload);
  const readBack = script.indexOf("Invoke-MgGraphRequest -Method GET -Uri \"$GraphRoot/drives/$DriveId/items/$canaryId\"", upload);
  assert.ok(upload >= 0 && retain > upload && readBack > retain);
  assert.match(script, /ExpectedAccount/);
  assert.match(script, /context\.TenantId -ne \$TenantId/);
  assert.match(script, /context\.Account -ne \$ExpectedAccount/);
  assert.match(script, /GraphScopes = @\('Files\.ReadWrite'\)/);
  assert.match(script, /context\.Scopes -notcontains 'Files.ReadWrite'/);
  assert.doesNotMatch(script, /@marianmadrid\.es/);
  assert.match(script, /item\.eTag/);
  assert.match(script, /If-Match/);
  assert.match(script, /\$canaryETag/);
  assert.match(script, /If-Match.*\$canaryETag/);
  assert.match(script, /ItemId=\$canaryId ETag=\$canaryETag/);
  assert.match(script, /Method DELETE[\s\S]*?Method GET[\s\S]*?404\|itemNotFound/);
  assert.match(script, /finally \{[\s\S]*?if \(\$null -ne \$canaryId\)[\s\S]*?Method DELETE/);
});
