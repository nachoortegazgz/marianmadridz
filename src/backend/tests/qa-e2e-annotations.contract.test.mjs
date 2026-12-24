import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);

async function source(path) {
    return readFile(new URL(path, root), "utf8");
}

test("QA E2E annotations use normal CMS DAL and native Wix permissions", async () => {
    const writer = await source("backend/qaE2eAnnotations.web.js");
    const config = await source("backend/internalConfig.js");
    const dal = await source("backend/dataAccess.js");
    const syncConfig = await source("backend/qaE2eAnnotationsConfig.js");

    assert.match(writer, /createQaE2eAnnotation = webMethod\(\s*Permissions\.SiteMember/);
    assert.doesNotMatch(writer, /requireTpvStaffCollaboratorAccess|requireTpvMarianManager/);
    assert.match(writer, /readQaE2eAnnotations = webMethod\(\s*Permissions\.SiteMember/);
    assert.match(writer, /cleanupQaE2eAnnotations = webMethod\(\s*Permissions\.Admin/);
    assert.match(writer, /insertItem\(COLLECTION, expected\)/);
    assert.match(writer, /removeQaE2eAnnotation\(item\._id, \{ testRunId, qaMarker: item\.qaMarker \}\)/);
    assert.doesNotMatch(writer, /adminDraft|CMS_DRAFT|withDraftServerMaintenanceScope/);
    assert.doesNotMatch(dal, /adminDraft|CMS_DRAFT|withDraftServerMaintenanceScope/);
    assert.match(dal, /export async function removeQaE2eAnnotation/);
    assert.match(config, /"QAE2ESimulaciones"/);
    assert.match(dal, /QA_E2E_CLEANUP_EVIDENCE_PROTECTED/);
    assert.match(dal, /QA_E2E_CLEANUP_SCOPE_MISMATCH/);
    assert.match(dal, /QA_E2E_CLEANUP_READBACK_FAILED/);
    assert.match(writer, /CONSISTENCY\.STRONG/);
    assert.match(writer, /sameQaAnnotationIdentity\(readback, expected\)/);
    assert.match(writer, /QA_E2E_CLEANUP_SCOPE_MISMATCH/);
    assert.match(writer, /QA_E2E_CLEANUP_EVIDENCE_PROTECTED/);
    assert.doesNotMatch(writer, /wixData\.(insert|update|remove)|suppressAuth/);
    assert.doesNotMatch(writer, /contactId|memberId|bookingId|email|phone|address/i);
    assert.doesNotMatch(config, /CMS_DRAFT_MAINTENANCE_ENABLED|CMS_DRAFT_OWN_COLLECTIONS/);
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
