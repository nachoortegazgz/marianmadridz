import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("synthetic CajaActual migration and QA disposition endpoints require Wix Admin", async () => {
    const source = await readFile(new URL("../tpv/tpvAdminMigrations.web.js", import.meta.url), "utf8");
    assert.match(source, /export const migrateSyntheticLegacyCajaActualAdmin = webMethod\(\s*Permissions\.Admin/);
    assert.match(source, /export const registerQaSyntheticCompensationDispositionAdmin = webMethod\(\s*Permissions\.Admin/);
    assert.equal((source.match(/await getTpvIdentityContext\(traceId\)/g) || []).length, 2);
    assert.match(source, /migrateSyntheticLegacyCajaActual\(traceId/);
    assert.match(source, /appendQaSyntheticCompensationDisposition\(traceId/);
    assert.match(source, /economicEntriesCreated: 0/);
});
