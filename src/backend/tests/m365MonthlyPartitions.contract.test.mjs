import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const scriptsRoot = new URL("../../../scripts/m365/", import.meta.url);

test("monthly SharePoint provisioner includes the canonical Z-close root and current/next month partitions", async () => {
  const script = await readFile(new URL("Provision-SharePointMonthlyPartitions.ps1", scriptsRoot), "utf8");
  assert.match(script, /^\s*'03_Cierres_Z_Diarios',/m);
  assert.match(script, /Periods = @\('2026\/12', '2027\/01'\)/);
  assert.match(script, /\[Parameter\(Mandatory\)\]\[string\]\$ExpectedAccount/);
  assert.match(script, /\$context\.Account -cne \$ExpectedAccount/);
  assert.match(script, /Sites\.Selected es obligatorio/);
  assert.match(script, /drives\/\$DriveId\/items\/\$ParentId\/children/);
  assert.match(script, /@microsoft\.graph\.conflictBehavior' = 'fail'/);
  assert.match(script, /\[string\[\]\]\$GraphScopes = @\('Sites\.Selected'\)/);
  assert.match(script, /AllowBroadSiteWriteScope/);
});
