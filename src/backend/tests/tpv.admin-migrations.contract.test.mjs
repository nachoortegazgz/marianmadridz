import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("QA compensation disposition endpoint requires connected staff and Marian manager", async () => {
    const source = await readFile(new URL("../tpv/tpvAdminMigrations.web.js", import.meta.url), "utf8");
    assert.match(source, /export const registerQaSyntheticCompensationDispositionAdmin = webMethod\(\s*Permissions\.Anyone/);
    assert.equal((source.match(/await requireTpvStaffCollaboratorAccess\(traceId\)/g) || []).length, 1);
    assert.equal((source.match(/await requireTpvMarianManager\(traceId\)/g) || []).length, 1);
    assert.doesNotMatch(source, /migrateSyntheticLegacyCajaActual/);
    assert.match(source, /appendQaSyntheticCompensationDisposition\(traceId/);
});
