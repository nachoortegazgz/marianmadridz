import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

test("public read-only service catalog never shares one CMS rate-limit key across anonymous visitors", async () => {
  const code = await readFile(resolve(here, "../reservas.web.js"), "utf8");
  const start = code.indexOf("export const getServiceBySlugOrId = webMethod");
  const end = code.indexOf("/** DTO allowlist explícito", start);
  const catalog = code.slice(start, end);
  assert.equal((catalog.match(/if \(visitor\.memberId\)/g) || []).length, 2);
  assert.equal((catalog.match(/_buildRateLimitKey\("reservas", visitor\.memberId, ""\)/g) || []).length, 2);
  assert.doesNotMatch(catalog, /_buildRateLimitKey\("reservas", "", ""\)/);
});
