import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getRawSourceRouteDomains, resolveRawSourceMonthPath } from "../exports/rawSharePointRouting.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const read = (path) => readFile(join(root, path), "utf8");

test("canonical RAW provisioner creates all ten router destinations for both QA months", async () => {
  const script = await read("scripts/m365/Provision-MarianaMadridRawQaTree.ps1");
  const domains = getRawSourceRouteDomains();
  assert.equal(domains.length, 10);
  const months = [
    { occurredAt: "2026-12-15T10:00:00Z", suffix: "/2026/12", laborSuffix: "/2026/Registros_Horarios_Mensuales/12" },
    { occurredAt: "2027-01-15T10:00:00Z", suffix: "/2027/01", laborSuffix: "/2027/Registros_Horarios_Mensuales/01" },
  ];
  for (const month of months) {
    for (const sourceDomain of domains) {
      const path = resolveRawSourceMonthPath({ sourceDomain, occurredAt: month.occurredAt });
      assert.ok(path.endsWith(sourceDomain === "labor" ? month.laborSuffix : month.suffix), `${sourceDomain} month partition mismatch`);
      const [functionalRoot, ...segments] = path.split("/");
      assert.ok(script.includes(`'${functionalRoot}'`), `missing functional root ${functionalRoot}`);
      for (const segment of segments) {
        if (/^(?:0[1-8]_.*|Movimientos_Fuente|Registros_Horarios_Mensuales|202[67]|0[1-9]|1[0-2])$/.test(segment)) {
          assert.ok(script.includes(segment), `provisioner missing route segment ${segment}`);
        }
      }
    }
  }
  for (const canonical of [
    "01_Reservas", "02_Pedidos", "03_Pagos_Transacciones", "04_TPV",
    "05_Caja_Movimientos", "06_Devoluciones_Reembolsos", "07_Facturas", "08_Documentos",
    "Movimientos_Fuente", "Registros_Horarios_Mensuales",
  ]) assert.ok(script.includes(canonical), `missing canonical segment ${canonical}`);
  assert.match(script, /'03_TPV_Ventas'/);
  assert.match(script, /'04_Pagos'/);
  assert.match(script, /'07_Facturas_AEAT'/);
  assert.match(script, /'08_Devoluciones'/);
  assert.match(script, /Method PATCH/);
  assert.match(script, /LEGACY_NAME_MISMATCH/);
  assert.doesNotMatch(script, /'06_Cierres_Z'/);
});

test("append-only SharePoint role is cloned from Contribute and excludes delete/edit rights", async () => {
  const script = await read("scripts/m365/Define-SharePointRoles.ps1");
  assert.match(script, /Get-PnPRoleDefinition -Identity 'Contribute'/);\n  assert.match(script, /Add-PnPRoleDefinition[\s\S]*?-Clone \$contrib[\s\S]*?-Exclude \$Forbidden/);
  for (const permission of ["DeleteListItems", "DeleteVersions", "EditListItems"]) {
    assert.ok(script.includes(permission));
  }
  assert.match(script, /'06_Inventario_y_Stock', '08_Auditoria_y_Trazabilidad'/);
  assert.match(script, /-RemoveRole 'Contribute'/);
  assert.match(script, /-RemoveRole 'Write'/);
  assert.match(script, /-AddRole \$RoleName/);
  assert.match(script, /if \(\$Apply\)/);
});

test("read-only parity remains GET-only and SHA-256 hashes exact downloaded bytes", async () => {
  const graph = await read("src/backend/exports/sharePointGraph.js");
  const service = await read("src/backend/exports/exportService.web.js");
  const verifierStart = graph.indexOf("export async function verifySharePointDriveItemParity");
  const verifierEnd = graph.indexOf("\nfunction encodePath", verifierStart);
  const verifier = graph.slice(verifierStart, verifierEnd);
  assert.match(verifier, /method:\s*"GET"/);
  assert.match(verifier, /hashSHA256Bytes/);
  assert.doesNotMatch(verifier, /method:\s*"(?:POST|PUT|PATCH|DELETE)"/);
  assert.match(service, /verifyItem\s*=\s*deps\.verifyItem\s*\|\|\s*verifySharePointDriveItemParity/);
  assert.match(service, /notifyOperationalAlert/);
  assert.match(service, /RAW_SOURCE_SHAREPOINT_PARITY_MISMATCH/);
  assert.doesNotMatch(service.slice(service.indexOf("export async function verifyRawSourceParityCore"), service.indexOf("export const verifyRawSourceParity")), /repair|PATCH|POST|DELETE/i);

  const bytes = Buffer.from([0, 1, 2, 127, 128, 255]);
  const expected = createHash("sha256").update(bytes).digest("hex");
  assert.equal(expected, "da2cb6ad175bc966de5e79c6e16777f8a98b610c2424a894132df2815be50677".slice(0, 64));
});
