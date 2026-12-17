import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getRawSourceRouteDomains, resolveRawSourceMonthPath } from "../exports/rawSharePointRouting.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const read = (path) => readFile(join(root, path), "utf8");

test("canonical RAW router targets only existing functional library roots; legacy QA provisioner is disabled", async () => {
  const script = await read("scripts/m365/Provision-MarianaMadridRawQaTree.ps1");
  assert.match(script, /SCRIPT_RETIRED/);
  assert.doesNotMatch(script, /Connect-MgGraph|Invoke-MgGraphRequest|Ensure-ChildFolder|Method POST/);
  const domains = getRawSourceRouteDomains();
  assert.equal(domains.length, 10);
  const routes = domains.map((sourceDomain) => ({
    sourceDomain,
    path: resolveRawSourceMonthPath({ sourceDomain, occurredAt: "2026-12-15T10:00:00Z" }),
  }));
  for (const { sourceDomain, path } of routes) {
    assert.ok(!path.includes("_QA_SINTETICO"), sourceDomain + " must not route into deleted QA tree");
    assert.ok(
      path.startsWith("08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/") ||
      path.startsWith("06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/") ||
      path.startsWith("07_Laboral_RD8_2019/"),
      sourceDomain + " must resolve below a canonical functional root"
    );
  }
  assert.equal(
    resolveRawSourceMonthPath({ sourceDomain: "labor", occurredAt: "2026-12-15T10:00:00Z" }),
    "07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales/12"
  );
  assert.equal(
    resolveRawSourceMonthPath({ sourceDomain: "inventory", occurredAt: "2026-12-15T10:00:00Z" }),
    "06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/2026/12"
  );
  for (const folder of [
    "01_Reservas", "02_Pedidos", "03_Pagos_Transacciones", "04_TPV",
    "05_Caja_Movimientos", "06_Devoluciones_Reembolsos", "07_Facturas", "08_Documentos",
  ]) assert.ok(routes.some(({ path }) => path.includes("/" + folder + "/")), "missing route " + folder);
});

test("year/month routing derives from occurredAt and does not provision missing folders", () => {
  const path = resolveRawSourceMonthPath({ sourceDomain: "bookings", occurredAt: "2027-01-15T10:00:00Z" });
  assert.equal(path, "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/2027/01");
  assert.ok(!path.includes("_QA_SINTETICO"));
});
