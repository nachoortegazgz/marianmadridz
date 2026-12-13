import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = await readFile(resolve(here, "..", "fiscalAggregator.web.js"), "utf8");

function exportedBody(name, nextMarker) {
  const start = source.indexOf(`export const ${name} = webMethod(`);
  const end = source.indexOf(nextMarker, start);
  assert.ok(start >= 0, `${name} export must exist`);
  assert.ok(end > start, `${name} export must have a stable boundary`);
  return source.slice(start, end);
}

test("fiscal reporting rate limits are keyed by authenticated operator", () => {
  const summary = exportedBody(
    "getQuarterlyTaxSummary",
    "export const getLibroRegistroFacturasExpedidas",
  );
  const register = source.slice(source.indexOf("export const getLibroRegistroFacturasExpedidas = webMethod("));

  for (const [name, body, authCall] of [
    ["quarterly summary", summary, "await requireStaffCollaboratorAccess(traceId)"],
    ["issued invoice register", register, "await requireStaffCollaboratorAccess(traceId)"],
  ]) {
    const authIndex = body.indexOf(authCall);
    const identityIndex = body.indexOf("getTpvIdentityContext(traceId)");
    const rateLimitIndex = body.indexOf("_rateLimitOrThrow(");
    assert.ok(authIndex >= 0, `${name}: authorization must run`);
    assert.ok(identityIndex > authIndex, `${name}: identity must be resolved after authorization`);
    assert.ok(rateLimitIndex > identityIndex, `${name}: rate limiting must use authenticated identity`);
    assert.match(body.slice(rateLimitIndex), /identity\.operatorId/);
    assert.doesNotMatch(body, /_rateLimitOrThrow\([^\n]*["'](?:staff|admin)["']/);
  }
});
