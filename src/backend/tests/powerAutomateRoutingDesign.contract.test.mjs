import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getRawSourceRouteDomains, resolveRawSourceMonthPath } from "../exports/rawSharePointRouting.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const read = (path) => readFile(join(root, path), "utf8");

test("Power Automate design documents match all ten canonical Wix RAW routes", async () => {
  const plan = await read("docs/architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md");
  const design = await read("docs/architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md");
  const routeDocs = plan + "\n" + design;
  assert.equal(getRawSourceRouteDomains().length, 10);

  for (const sourceDomain of getRawSourceRouteDomains()) {
    const route = resolveRawSourceMonthPath({
      sourceDomain,
      occurredAt: "2026-12-15T10:00:00Z",
    });
    const pattern = sourceDomain === "labor"\n      ? "07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM"\n      : route.replace("/2026/12", "/AAAA/MM");
    assert.ok(routeDocs.includes(pattern), sourceDomain + " route missing from PA design: " + pattern);
  }

  assert.ok(routeDocs.includes("07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM"));
  assert.ok(!routeDocs.includes("07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/AAAA/Registros_Horarios_Mensuales/MM"));
  assert.ok(routeDocs.includes("SHAREPOINT_OBSERVATION_ONLY"));
  assert.ok(routeDocs.includes("no crea") || routeDocs.includes("no crean"));
  for (const flowName of [
    "MM-Raw-Ingest-Monitor", "MM-Raw-Reconcile", "MM-Raw-Document-Verify",
    "MM-Raw-DeadLetter", "MM-Raw-Health",
  ]) assert.ok(routeDocs.includes(flowName), "missing flow " + flowName);
});

test("Power Automate design does not define a QA folder destination or a parallel file writer", async () => {
  const plan = await read("docs/architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md");
  const design = await read("docs/architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md");
  for (const doc of [plan, design]) {
    assert.ok(doc.includes("El árbol `_QA_SINTETICO` fue eliminado") ||
      doc.includes("El árbol `_QA_SINTETICO`") ||
      doc.includes("árbol `_QA_SINTETICO`"));
    assert.ok(!doc.includes("`_QA_SINTETICO`/"));
    assert.ok(!doc.includes("Create file"));
    assert.ok(!doc.includes("Update file"));
  }
});
