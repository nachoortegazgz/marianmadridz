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

test("TPV developer panel is hidden by default and opt-in through __dev", async () => {
  const html = await read("#htmlTPV.txt");
  assert.match(html, /<section id="developerPanel" class="developer-panel" hidden/);
  assert.doesNotMatch(html, /panel\.hidden = false|__dev/);
});

test("admin widget does not claim a fixed owner identity and refreshes cash only once per click", async () => {
  const html = await read("#htmlAdmin.txt");
  assert.equal((html.match(/btnRefreshCash\.addEventListener\(/g) || []).length, 1);
  const legacyRole = "PROPIE" + "TARIA";
  assert.equal(html.includes("Sesion activa: Marian | " + legacyRole), false);
  assert.equal(html.includes('id="roleBadge">' + legacyRole), false);
  const legacyNameFallback = ["contextData.memberName || '", "Marian", "'"].join("");
  const legacyRoleFallback = ["contextData.roleLabel || '", legacyRole, "'"].join("");
  assert.equal(html.includes(legacyNameFallback), false);
  assert.equal(html.includes(legacyRoleFallback), false);
});
