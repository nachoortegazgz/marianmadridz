import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");

test("SharePoint ACL script preflights every root and enforces exact direct-role sets", async () => {
  const script = await readFile(join(root, "scripts", "m365", "Define-SharePointRoles.ps1"), "utf8");
  const targetRoots = script.match(/\$TargetRoots\s*=\s*@\(([\s\S]*?)\)/)?.[1];
  const restrictedRoots = script.match(/\$RestrictedRoots\s*=\s*@\(([\s\S]*?)\)/)?.[1];
  const preflightStart = script.indexOf("$restrictedPlans = foreach");
  const preflightEnd = script.indexOf("# No writes occur above this line", preflightStart);
  const preflightBlock = script.slice(preflightStart, preflightEnd);
  const restrictedStart = script.indexOf("$restrictedReport = foreach");
  const ordinaryStart = script.indexOf("$report = foreach");
  const restrictedBlock = script.slice(restrictedStart, ordinaryStart);
  const ordinaryEnd = script.indexOf("\n[pscustomobject]@{", ordinaryStart);
  const ordinaryBlock = script.slice(ordinaryStart, ordinaryEnd);

  assert.ok(targetRoots, "ordinary read roots must be declared");
  assert.ok(restrictedRoots, "restricted roots must be declared");
  assert.ok(preflightStart >= 0 && preflightEnd > preflightStart, "restricted-root preflight must be explicit");
  assert.ok(restrictedStart >= 0 && ordinaryStart > restrictedStart, "restricted ACL apply must be separate");
  assert.match(script, /^\$GroupName = 'Integrantes de la Marian Madrid - Archivo de Cumplimiento'$/m);
  assert.doesNotMatch(script, /\[string\]\$GroupName/);
  assert.match(targetRoots, /06_Inventario_y_Stock/);
  assert.match(targetRoots, /08_Auditoria_y_Trazabilidad/);
  assert.doesNotMatch(targetRoots, /05_Paquetes_Gestoria_Trimestral/);
  assert.doesNotMatch(targetRoots, /07_Laboral_RD8_2019/);
  assert.match(restrictedRoots, /05_Paquetes_Gestoria_Trimestral/);
  assert.match(restrictedRoots, /07_Laboral_RD8_2019/);

  assert.match(preflightBlock, /Get-FolderHasUniqueRoleAssignments/);
  assert.match(preflightBlock, /if \(\$Apply -and -not \$hasUniqueRoleAssignments\)/);
  assert.match(preflightBlock, /ACL restringida insegura/);
  assert.match(preflightBlock, /Get-PnPFolder -Url \$folderUrl -ErrorAction Stop/);
  assert.doesNotMatch(script, /-ErrorAction SilentlyContinue/);
  const firstMutation = Math.min(script.indexOf("Set-PnPList -Identity"), script.indexOf("Set-PnPFolderPermission"));
  assert.ok(preflightStart < firstMutation && preflightEnd < firstMutation, "all target paths and ACL inheritance must be preflighted before any write");

  assert.match(restrictedBlock, /DesiredRole\s*=\s*'NO_ACCESS'/);
  assert.match(restrictedBlock, /HasUniqueRoleAssignments/);
  assert.match(restrictedBlock, /Read-back ACL fallido/);
  assert.match(restrictedBlock, /-RemoveRole\s+\$role/);
  assert.doesNotMatch(restrictedBlock, /-AddRole\s+\$ReadRole/);

  assert.ok(ordinaryStart >= 0 && ordinaryEnd > ordinaryStart, "ordinary-root handling must be independently auditable");
  assert.ok(ordinaryBlock.includes("foreach ($role in $plan.CurrentRoles)"));
  assert.ok(ordinaryBlock.includes("if ($role -ne $ReadRole)"));
  assert.ok(ordinaryBlock.includes("-RemoveRole $role"));
  assert.ok(ordinaryBlock.includes("Read-back ACL no exacta"));
  assert.ok(ordinaryBlock.includes("$currentRoles.Count -ne 1 -or $currentRoles[0] -ne $ReadRole"));
});
