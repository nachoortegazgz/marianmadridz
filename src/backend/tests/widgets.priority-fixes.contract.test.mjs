import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFile(resolve(here, "../../../", name), "utf8");

test("booking confirmation ticket and calendar use the verified Zaragoza business address", async () => {
  const html = await read("#html2.txt");
  assert.equal((html.match(/C\/ Maurice Ravel, 35, 50012 Zaragoza/g) || []).length, 2);
});

test("TPV production widget does not ship development-only support diagnostics", async () => {
  const html = await read("#htmlTPV.txt");
  assert.doesNotMatch(
    html,
    /developerPanel|developer-panel|runDeveloperDiagnostics|retryDeveloperConnection|copyDeveloperDiagnostics|operationalWritesEnabledByDeveloperPanel/,
  );
});

test("admin widget does not claim a fixed owner identity and refreshes cash only once per click", async () => {
  const html = await read("#htmlAdmin.txt");
  assert.equal((html.match(/btnRefreshCash\.addEventListener\(/g) || []).length, 1);
  const legacyRole = "PROPIE" + "TARIA";
  assert.equal(html.includes("Sesion activa: Marian | " + legacyRole), false);
  assert.equal(html.includes('id="roleBadge">' + legacyRole), false);
});
