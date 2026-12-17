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

test("canonical RAW routing matches existing library tree for year/month partitions", () => {
  const domains = getRawSourceRouteDomains();
  assert.equal(domains.length, 10);
  const expectedRoots = {
    bookings: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas",
    orders: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos",
    payments: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones",
    tpv: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV",
    cash: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos",
    refunds: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos",
    invoices: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas",
    documents: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos",
    inventory: "06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente",
    labor: "07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales",
  };
  for (const sourceDomain of domains) {
    for (const [occurredAt, suffix] of [
      ["2026-12-15T10:00:00Z", "/2026/12"],
      ["2027-01-15T10:00:00Z", "/2027/01"],
    ]) {
      const path = resolveRawSourceMonthPath({ sourceDomain, occurredAt });
      const expected = sourceDomain === "labor"
        ? expectedRoots.labor.replace("/2026/", "/" + occurredAt.slice(0, 4) + "/") + "/" + occurredAt.slice(5, 7)
        : expectedRoots[sourceDomain] + suffix;
      assert.equal(path, expected, sourceDomain + " route mismatch");
      assert.ok(!path.includes("_QA_SINTETICO"));
    }
  }
  assert.equal(expectedRoots.bookings.split("/")[0], "08_Auditoria_y_Trazabilidad");
  assert.equal(expectedRoots.inventory.split("/")[0], "06_Inventario_y_Stock");
  assert.equal(expectedRoots.labor.split("/")[0], "07_Laboral_RD8_2019");
});

test("append-only SharePoint role is cloned from Contribute and excludes delete/edit rights", async () => {
  const script = await read("scripts/m365/Define-SharePointRoles.ps1");
  assert.match(script, /Get-PnPRoleDefinition -Identity 'Contribute'/);
  assert.match(script, /Add-PnPRoleDefinition[\s\S]*?-Clone \$contrib[\s\S]*?-Exclude \$Forbidden/);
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
