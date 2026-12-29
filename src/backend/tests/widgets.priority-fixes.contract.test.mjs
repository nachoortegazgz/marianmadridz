import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFile(resolve(here, "../../../", name), "utf8");

test("booking confirmation calendar uses the verified address while ticket exposes only F1 name and start", async () => {
  const html = await read("#html2.txt");
  assert.equal((html.match(/C\/ Maurice Ravel, 35, 50012 Zaragoza/g) || []).length, 1);
  const ticket = html.match(/function descargarTicket\(\) \{[\s\S]*?\n    \}/)?.[0] || "";
  assert.match(ticket, /SERVICIO F1:/);
  assert.match(ticket, /INICIO F1:/);
  assert.doesNotMatch(ticket, /C\/ Maurice Ravel|F2|Fase 2/);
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
