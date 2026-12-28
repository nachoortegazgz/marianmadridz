import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const roles = await readFile(new URL("../../../scripts/m365/Define-SharePointRoles.ps1", import.meta.url), "utf8");
const routing = await readFile(new URL("../exports/rawSharePointRouting.js", import.meta.url), "utf8");
const provisioner = await readFile(new URL("../../../scripts/m365/Provision-SharePointMonthlyPartitions.ps1", import.meta.url), "utf8");

test("SharePoint role preflight covers canonical RAW and execution trace paths", () => {
  for (const path of [
    "06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente",
    "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw",
    "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas",
    "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos",
    "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones",
    "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV",
    "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos",
    "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos",
    "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas",
    "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos",
    "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones",
  ]) {
    assert.ok(roles.includes("'" + path + "'"), "role preflight missing " + path);
    assert.ok(provisioner.includes("'" + path + "'") || path.endsWith("/Ejecuciones") && provisioner.includes("08_Documentos/Ejecuciones"),
      "monthly provisioner missing " + path);
  }
  assert.match(routing, /executionTraces:\s*"08_Auditoria_y_Trazabilidad\/01_Fuentes_Atomicas_Raw\/08_Documentos\/Ejecuciones"/);
});

test("SharePoint role script preserves 500-version policy and restricted Gestoria/Labor roots", () => {
  assert.match(roles, /-MajorVersions 500/);
  assert.match(roles, /'05_Paquetes_Gestoria_Trimestral'/);
  assert.match(roles, /'07_Laboral_RD8_2019'/);
  assert.match(roles, /-NoCrawl/);
});
