import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");

test("SharePoint ACL script keeps gestoría and labor records restricted from general Integrantes access", async () => {
  const script = await readFile(join(root, "scripts", "m365", "Define-SharePointRoles.ps1"), "utf8");
  const targetRoots = script.match(/\$TargetRoots\s*=\s*@\(([\s\S]*?)\)/)?.[1];
  const restrictedRoots = script.match(/\$RestrictedRoots\s*=\s*@\(([\s\S]*?)\)/)?.[1];
  const restrictedBlock = script.match(/\$restrictedReport\s*=\s*foreach\s*\([\s\S]*?\n\}\n\n\$report\s*=\s*foreach/)?.[0];

  assert.ok(targetRoots, "ordinary read roots must be declared");
  assert.ok(restrictedRoots, "restricted roots must be declared");
  assert.ok(restrictedBlock, "restricted-root handling must be separate");
  assert.ok(script.indexOf("$restrictedReport") < script.indexOf("$report"), "restricted ACL checks must run before library-root permission changes");
  assert.match(script, /^\$GroupName = 'Integrantes de la Marian Madrid - Archivo de Cumplimiento'$/m);
  assert.doesNotMatch(script, /\[string\]\$GroupName/);
  assert.match(targetRoots, /06_Inventario_y_Stock/);
  assert.match(targetRoots, /08_Auditoria_y_Trazabilidad/);
  assert.doesNotMatch(targetRoots, /05_Paquetes_Gestoria_Trimestral/);
  assert.doesNotMatch(targetRoots, /07_Laboral_RD8_2019/);
  assert.match(restrictedRoots, /05_Paquetes_Gestoria_Trimestral/);
  assert.match(restrictedRoots, /07_Laboral_RD8_2019/);
  assert.match(restrictedBlock, /DesiredRole\s*=\s*'NO_ACCESS'/);
  assert.match(restrictedBlock, /HasUniqueRoleAssignments/);
  assert.match(restrictedBlock, /ACL laboral insegura/);
  assert.match(restrictedBlock, /ErrorAction Stop/);
  assert.doesNotMatch(restrictedBlock, /SilentlyContinue/);
  assert.match(restrictedBlock, /-RemoveRole\s+\$role/);
  assert.doesNotMatch(restrictedBlock, /-AddRole\s+\$ReadRole/);
});
