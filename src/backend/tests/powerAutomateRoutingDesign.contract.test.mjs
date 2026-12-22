import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const read = (path) => readFile(join(root, path), "utf8");

test("Wix-first external registry architecture is the active PA contract", async () => {
  const architecture = await read("docs/architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md");
  const register = JSON.parse(await read("docs/architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json"));
  assert.ok(architecture.includes("backend Wix + Microsoft Graph v1.0"));
  assert.ok(architecture.includes("Power Automate no extrae registros de Wix"));
  assert.ok(architecture.includes("no actualiza libros Excel"));
  assert.equal(register.collectionCount, 45);
  assert.equal(register.fieldCount, 1230);
  assert.equal(register.fieldRegister.length, 1230);
});

test("legacy PA RAW flows and manifest are marked non-executable", async () => {
  const paths = [
    "docs/power-automate/PA-01-MM-Raw-Ingest-Monitor.md",
    "docs/power-automate/PA-02-MM-Raw-Reconcile.md",
    "docs/power-automate/PA-03-MM-Raw-Document-Verify.md",
    "docs/power-automate/PA-04-MM-Raw-DeadLetter.md",
    "docs/power-automate/PA-05-MM-Raw-Health.md",
    "docs/power-automate/SCHEMAS.md",
  ];
  for (const path of paths) {
    const doc = await read(path);
    assert.ok(doc.includes("supersedida") || doc.includes("supersedido"), path + " not marked superseded");
    assert.ok(doc.includes("WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22"), path + " missing canonical architecture");
  }
  const manifest = JSON.parse(await read("docs/power-automate/PA-01-PA-04-APPLY-MANIFEST.json"));
  assert.equal(manifest.status, "SUPERSEDED_NOT_EXECUTABLE");
});
