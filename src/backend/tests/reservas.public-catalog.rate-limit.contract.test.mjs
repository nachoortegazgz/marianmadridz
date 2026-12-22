import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

test("public catalog reads remain rate-limited for anonymous and member visitors", async () => {
  const code = await readFile(resolve(here, "../reservas.web.js"), "utf8");
  for (const name of ["getServiceBySlugOrId", "resolveServiceId"]) {
    const start = code.indexOf("export const " + name + " = webMethod");
    const next = code.indexOf("export const ", start + 20);
    const method = code.slice(start, next < 0 ? undefined : next);
    assert.match(method, /const visitor = await _getVisitorIdentity\(\)/);
    assert.match(method, /const rateKey = _buildRateLimitKey\("reservas", visitor\.memberId, ""\)/);
    assert.match(method, /await _rateLimitOrThrow\("reservas", rateKey\)/);
    assert.doesNotMatch(method, /if \(visitor\.memberId\)/);
  }
  // Until a trusted per-client identity is available in a webMethod, keep the
  // shared anonymous bucket rather than silently disabling throttling.
});
