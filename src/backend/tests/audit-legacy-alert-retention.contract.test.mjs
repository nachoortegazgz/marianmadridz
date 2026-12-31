import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const crons = await readFile(new URL("../crons.js", import.meta.url), "utf8");
const policy = await readFile(new URL("../dataAccessPolicy.js", import.meta.url), "utf8");

test("cleanAuditLogs scans legacy terminal alerts without expiresAt using the retention cutoff", () => {
    const start = crons.indexOf("export async function cleanAuditLogs()");
    const end = crons.indexOf("\n// =============================================================================", start + 40);
    const body = crons.slice(start, end > start ? end : undefined);
    assert.match(body, /\.lt\("_createdDate", cutoff\)/);
    assert.match(body, /legacyRows = \(legacyResponse\?\.items \|\| \[\]\)\.filter/);
    assert.match(body, /item\?\.expiresAt === undefined/);
    assert.match(body, /\["COMPLETED", "CLOSED", "RESOLVED"\]/);
    assert.match(body, /dalPurgeExpiredControlOperativoItem\(/);
});

test("data access policy requires terminal status and retention age for legacy ALERT purge", () => {
    assert.match(policy, /CONTROL_OPERATIVO_PURGE_ALERT_NOT_TERMINAL/);
    assert.match(policy, /CONTROL_OPERATIVO_PURGE_RETIREMENT_NOT_OLD_ENOUGH/);
});
