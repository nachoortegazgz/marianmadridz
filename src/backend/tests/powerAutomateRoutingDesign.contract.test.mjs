import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const read = (path) => readFile(join(root, path), "utf8");

test("Wix-first external registry architecture is the sole active contract", async () => {
  const architecture = await read("docs/architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md");
  const register = JSON.parse(await read("docs/architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json"));

  assert.ok(architecture.includes("Wix es el sistema de registro"));
  assert.ok(architecture.includes("backend Wix + Microsoft Graph v1.0"));
  assert.ok(architecture.includes("Power Automate no extrae registros de Wix"));
  assert.ok(architecture.includes("no actualiza libros Excel"));
  assert.ok(architecture.includes("No se crea una segunda colección RAW/Outbox"));
  assert.ok(architecture.includes("MarianMadrid_RegistroFiscal"));
  assert.ok(architecture.includes("no admite Application permissions") || architecture.includes("Application permissions"));
  assert.equal(register.collectionCount, 45);
  assert.equal(register.fieldCount, 1230);
  assert.equal(register.fieldRegister.length, 1230);
  assert.equal(register.fieldRegister.filter((field) => field.mappingStatus === "APPROVED").length, 0);
});

test("legacy RAW and Power Automate writer specifications are archived, not executable", async () => {
  const legacyPaths = [
    "docs/architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md",
    "docs/architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md",
    "docs/architecture/RAW-SOURCE-EVENT-CONTRACTS.md",
    "docs/architecture/RAW-SOURCE-OUTBOX-CMS-CONTRACT.md",
    "docs/architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md",
    "docs/power-automate/PA-01-MM-Raw-Ingest-Monitor.md",
    "docs/power-automate/PA-02-MM-Raw-Reconcile.md",
    "docs/power-automate/PA-03-MM-Raw-Document-Verify.md",
    "docs/power-automate/PA-04-MM-Raw-DeadLetter.md",
    "docs/power-automate/PA-05-MM-Raw-Health.md",
  ];
  for (const path of legacyPaths) {
    const document = await read(path);
    assert.ok(document.includes("supersedido") || document.includes("supersedida"), path + " is not marked superseded");
    assert.ok(document.includes("WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22"), path + " does not point to the current architecture");
  }
});
