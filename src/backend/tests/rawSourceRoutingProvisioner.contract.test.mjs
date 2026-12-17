import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getRawSourceRouteDomains, resolveRawSourceMonthPath } from "../exports/rawSharePointRouting.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const read = (path) => readFile(join(root, path), "utf8");

test("PowerShell QA provisioner mirrors all ten router domains and isolated roots", async () => {
  const script = await read("scripts/m365/Provision-MarianaMadridRawQaTree.ps1");
  const domains = getRawSourceRouteDomains();
  assert.equal(domains.length, 10);
  const routes = domains.map((sourceDomain) => ({
    sourceDomain,
    path: resolveRawSourceMonthPath({ sourceDomain, occurredAt: "2026-12-15T10:00:00Z" }),
  }));
  for (const { sourceDomain, path } of routes) {
    const [rootName, ...segments] = path.split("/");
    assert.ok(script.includes(rootName), `missing root for ${sourceDomain}: ${rootName}`);
    const terminal = segments.find((segment) => /^(?:0[1-8]_.*|Movimientos_Fuente|Registros_Horarios_Mensuales)$/.test(segment));
    assert.ok(terminal, `router did not expose a terminal folder for ${sourceDomain}`);
    assert.ok(script.includes(terminal), `missing terminal folder for ${sourceDomain}: ${terminal}`);
  }
  for (const folder of [
    "01_Reservas", "02_Pedidos", "03_Pagos_Transacciones", "04_TPV",
    "05_Caja_Movimientos", "06_Devoluciones_Reembolsos", "07_Facturas", "08_Documentos",
  ]) assert.ok(script.includes(`'${folder}'`), `missing canonical folder ${folder}`);
  assert.match(script, /06_Inventario_y_Stock\/03_Fuentes_Atomicas_Raw\/Movimientos_Fuente/);
  assert.match(script, /07_Laboral_RD8_2019\/01_Fuentes_Atomicas_Raw/);
  assert.match(script, /08_Auditoria_y_Trazabilidad\/01_Fuentes_Atomicas_Raw/);
  assert.match(script, /\$RawDomains/);
  assert.match(script, /_QA_SINTETICO/);
  assert.match(script, /Movimientos_Fuente\/\$year\/\$month/);
  assert.match(script, /Registros_Horarios_Mensuales\/\$month/);
  assert.match(script, /\$paths\.Add\("08_Auditoria_y_Trazabilidad\/01_Fuentes_Atomicas_Raw\/\$domain\/\$year\/\$month"\)/);
  const functionalRoots = [
    "01_Facturacion_Emitida", "02_Facturacion_Recibida_Proveedores",
    "03_Cierres_Z_Diarios", "04_Libros_Registro_AEAT",
    "05_Paquetes_Gestoria_Trimestral", "06_Inventario_y_Stock",
    "07_Laboral_RD8_2019", "08_Auditoria_y_Trazabilidad",
  ];
  for (const rootName of functionalRoots) {
    assert.ok(script.includes(`'${rootName}'`), `missing functional root ${rootName}`);
  }
  assert.match(script, /ExpectedRootCount = \$FunctionalRoots\.Count/);
  assert.match(script, /MissingRootCount = \$missingRoots\.Count/);
  assert.match(script, /Success = \(\$missingRoots\.Count -eq 0 -and \$missing\.Count -eq 0\)/);
});

test("VerifyOnly defaults to 2026/12 and 2027/01 and checks all paths without creating them", async () => {
  const script = await read("scripts/m365/Provision-MarianaMadridRawQaTree.ps1");
  assert.match(script, /\[string\[\]\]\$Months = @\('2026\/12', '2027\/01'\)/);
  assert.match(script, /\$apply = \(\$Mode -eq 'Apply'\) -and -not \$VerifyOnly/);
  assert.match(script, /Get-ChildFolder -ParentId \$parentId -Name \$segment/);
  assert.match(script, /Ensure-ChildFolder -ParentId \$parentId -Name \$segment/);
  assert.match(script, /ExpectedPathCount = \$paths\.Count/);
  assert.match(script, /MissingPathCount = \$missing\.Count/);
  assert.match(script, /Mode = if \(\$create\) \{ 'APPLY' \} else \{ 'VERIFY_ONLY_READ_ONLY' \}/);
});
