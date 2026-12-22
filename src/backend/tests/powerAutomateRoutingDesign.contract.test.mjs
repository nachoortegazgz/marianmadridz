import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const read = (path) => readFile(join(root, path), "utf8");

test("Power Automate RAW ingest/reconcile specifications are retired", async () => {
  const plan = await read("docs/architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md");
  const design = await read("docs/architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md");
  const pa02 = await read("docs/power-automate/PA-02-MM-Raw-Reconcile.md");
  assert.match(plan.slice(0, 900), /RETIRADO \/ SUPERSEDIDO/);
  assert.match(design.slice(0, 900), /RETIRADO \/ SUPERSEDIDO/);
  assert.match(pa02, /^# PA-02 — MM-Raw-Reconcile \(RETIRADO\)/);
  assert.match(pa02, /No crear, activar, importar ni volver a configurar/);
});

test("Power Automate is restricted to alerts and reconciliation, never source extraction or file writing", async () => {
  const architecture = await read("docs/architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md");
  const currentSection = architecture.slice(architecture.indexOf("### 4.7 Power Automate — límites estrictos"), architecture.indexOf("## 5. Biblioteca SharePoint y estructura de destino"));
  assert.match(currentSection, /no forma parte del camino de extracción ni de escritura/);
  assert.match(currentSection, /alertas internas/);
  assert.match(currentSection, /conciliación auxiliar/);
  assert.match(currentSection, /No recrear PA-02 Raw Reconcile/);
  const jobs = await read("src/backend/jobs.config");
  const internalConfig = await read("src/backend/internalConfig.js");
  assert.doesNotMatch(jobs, /recoverRawSourceOutboxJob/);
  assert.doesNotMatch(internalConfig, /RawSourceOutbox|RAW_SOURCE_OUTBOX/);
});
