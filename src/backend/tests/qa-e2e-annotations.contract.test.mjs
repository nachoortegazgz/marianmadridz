import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);

async function source(path) {
    return readFile(new URL(path, root), "utf8");
}

test("QA annotations use the Wix Admin boundary and a dedicated non-Draft CMS writer", async () => {
    const writer = await source("backend/qaE2eAnnotations.web.js");
    const access = await source("backend/dataAccess.js");
    const config = await source("backend/internalConfig.js");
    const syncConfig = await source("backend/qaE2eAnnotationsConfig.js");

    for (const method of ["createQaE2eAnnotation", "readQaE2eAnnotations", "cleanupQaE2eAnnotations"]) {
        const start = writer.indexOf("export const " + method + " = webMethod(");
        assert.ok(start >= 0, method + " must exist");
        const end = writer.indexOf("\n);", start);
        assert.match(writer.slice(start, end), /Permissions\.Admin/);
    }
    assert.doesNotMatch(writer, /requireTpvStaffCollaboratorAccess|requireTpvMarianManager|adminDraftInsertItem/);
    assert.match(writer, /insertQaE2eAnnotation\(expected\)/);
    assert.match(writer, /removeQaE2eAnnotation\(item\._id, item\._updatedDate\)/);
    assert.match(writer, /CONSISTENCY\.STRONG/);
    assert.match(writer, /sameQaAnnotationIdentity\(readback, expected\)/);
    assert.match(writer, /QA_E2E_CLEANUP_SCOPE_MISMATCH/);
    assert.match(writer, /QA_E2E_CLEANUP_EVIDENCE_PROTECTED/);
    assert.match(writer, /assertQaEvidenceRunIsMutable\(input\.testRunId\)/);
    assert.doesNotMatch(writer, /wixData\.(insert|update|remove)|suppressAuth/);
    assert.doesNotMatch(writer, /contactId|memberId|bookingId|email|phone|address/i);

    assert.match(access, /export function insertQaE2eAnnotation\(item\)/);
    assert.match(access, /elevatedInsert\("QAE2ESimulaciones", item\)/);
    assert.match(access, /QA_E2E_ANNOTATION_INVALID/);
    assert.match(access, /export async function removeQaE2eAnnotation/);
    assert.match(access, /QA_E2E_ANNOTATION_REMOVE_SCOPE_DENIED/);
    assert.match(access, /QA_E2E_ANNOTATION_REMOVE_READBACK_FAILED/);
    assert.match(config, /"QAE2ESimulaciones"/);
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
