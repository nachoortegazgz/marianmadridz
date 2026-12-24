import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);

async function source(path) {
    return readFile(new URL(path, root), "utf8");
}

test("QA annotations use the Wix Admin boundary and the canonical CMS writer", async () => {
    const writer = await source("backend/qaE2eAnnotations.web.js");
    const config = await source("backend/internalConfig.js");
    const syncConfig = await source("backend/qaE2eAnnotationsConfig.js");

    for (const method of ["createQaE2eAnnotation", "readQaE2eAnnotations", "cleanupQaE2eAnnotations"]) {
        const start = writer.indexOf("export const " + method + " = webMethod(");
        assert.ok(start >= 0, method + " must exist");
        assert.match(writer.slice(start, writer.indexOf("\n);", start) + "\n);"), /Permissions\.Admin/);
    }
    assert.match(writer, /insertItem\(COLLECTION, expected\)/);
    assert.doesNotMatch(writer, /requireTpvStaffCollaboratorAccess|requireTpvMarianManager|adminDraftInsertItem/);
    assert.match(writer, /CONSISTENCY\.STRONG/);
    assert.match(writer, /sameQaAnnotationIdentity\(readback, expected\)/);
    assert.match(writer, /QA_E2E_CLEANUP_SCOPE_MISMATCH/);
    assert.match(writer, /QA_E2E_CLEANUP_EVIDENCE_PROTECTED/);
    assert.match(writer, /adminDraftRemoveItem\(COLLECTION/);
    assert.doesNotMatch(writer, /wixData\.(insert|update|remove)|suppressAuth/);
    assert.doesNotMatch(writer, /contactId|memberId|bookingId|email|phone|address/i);

    const insertPolicy = config.match(/insertCollections: Object\.freeze\(\[([\s\S]*?)\]\)/);
    assert.ok(insertPolicy, "canonical insert policy must exist");
    assert.match(insertPolicy[1], /"QAE2ESimulaciones"/);
    assert.match(syncConfig, /QA_ANNOTATIONS_SYNC_ENABLED = false/);
    assert.match(writer, /annotations: result\.items\.map\(projectQaE2eAnnotation\)\.filter\(Boolean\)/);
    assert.match(writer, /annotation: safeAnnotation/);
});

test("QA E2E annotation contract uses fixed metadata and an explicit scalar allowlist", async () => {
    const core = await source("backend/qaE2eAnnotationsCore.js");
    assert.match(core, /QA_E2E_ENVIRONMENT = "WIX_LIVE_CMS"/);
    assert.match(core, /QA_E2E_RECORD_NATURE = "SYNTHETIC_TEST"/);
    assert.match(core, /QA_E2E_SCHEMA_VERSION = "1"/);
    assert.match(core, /QA_E2E_ALLOWED_EVIDENCE_KEYS/);
    assert.match(core, /QA_E2E_EVIDENCE_KEY_NOT_ALLOWED/);
    assert.match(core, /QA_E2E_TEST_RUN_ID_INVALID/);
    assert.match(core, /QA_E2E_COMMIT_SHA_INVALID/);
    assert.match(core, /projectQaE2eAnnotation/);
});
