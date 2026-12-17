import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");

test("M365 QA provisioning requires a protected environment and explicit QA-only confirmation", async () => {
  const workflow = await readFile(join(root, ".github", "workflows", "m365-sharepoint-qa-provision.yml"), "utf8");
  assert.match(workflow, /environment:\s*m365-qa-provision/);
  assert.match(workflow, /PROVISION_QA_TREE_ONLY/);
  assert.match(workflow, /permissions:\s*\n\s+contents:\s+read/);
  assert.match(workflow, /M365_ADMIN_CERT_PFX_BASE64/);
  assert.match(workflow, /M365_ADMIN_CERT_PASSWORD/);
  assert.match(workflow, /M365_ADMIN_APP_ID/);
  assert.match(workflow, /\$report\.Mode -cne 'APPLY'/);
  assert.doesNotMatch(workflow, /RAW_SOURCE_CAPTURE_MODE\s*=\s*["']enabled["']/i);
});

test("M365 QA provisioner targets the canonical drive and creates folders only", async () => {
  const script = await readFile(join(root, "scripts", "m365", "Provision-MarianaMadridRawQaTree.ps1"), "utf8");
  assert.match(script, /\$DriveId = 'b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B'/);
  assert.match(script, /\$LibraryName = 'MarianMadrid_RegistroFiscal'/);
  assert.match(script, /folder = @\{\}/);
  assert.match(script, /-Method POST -Uri "\$driveUri\/items\/.*\/children"/);
  assert.match(script, /-Method GET -Uri "\$BaseUri\/sites\/\$SiteId\/permissions/);
  assert.match(script, /-Method PATCH -Uri \"\$driveUri\/items\/.*\"/);
  assert.doesNotMatch(script, /-Method (PUT|DELETE)/i);
  assert.match(script, /Canonical = '04_TPV'; Legacy = '03_TPV_Ventas'/);
  assert.match(script, /canonical target does not exist/i);
  assert.doesNotMatch(script, /uploadSession|createUploadSession|Set-MgSitePermission/i);
  assert.match(script, /parentReference\.driveId -cne \$DriveId/);
});
