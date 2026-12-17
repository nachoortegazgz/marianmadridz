import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");

test("obsolete Documents library removal is exact-target, empty-only, dependency-gated and recycle-only", async () => {
  const script = await readFile(join(root, "scripts", "m365", "Remove-ObsoleteDocumentsLibrary.ps1"), "utf8");
  assert.match(script, /CanonicalSiteUrl = 'https:\/\/marianmadrid\.sharepoint\.com\/sites\/MarianMadridCumplimiento'/);
  assert.match(script, /CanonicalLibraryName = 'MarianMadrid_RegistroFiscal'/);
  assert.match(script, /LibraryName -ne 'Documentos'/);
  assert.match(script, /ConfirmTarget -ne \$ExpectedTarget/);
  assert.match(script, /ConfirmNoFlowDependencies/);
  assert.match(script, /ConfirmNoAppOrLookupDependencies/);
  assert.match(script, /ConfirmNoRetentionHold/);
  assert.match(script, /BaseTemplate -ne 101/);
  assert.match(script, /\\$itemCount -ne 0 -or \\$items\\.Count -ne 0/);
  assert.ok(script.indexOf("$items = @(") < script.indexOf("Remove-PnPList -Identity"));
  assert.match(script, /Remove-PnPList -Identity \$LibraryName -Recycle -Force/);
  assert.match(script, /Read-back fallido/);
  assert.doesNotMatch(script, /Remove-PnPListItem|Remove-PnPFolder/);
  assert.doesNotMatch(script, /Remove-PnPList -Identity \$CanonicalLibraryName/);
});
