import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);

async function source(path) {
    return readFile(new URL(path, root), "utf8");
}

test("QA E2E annotations are role-authorized, PII-free CMS maintenance writes", async () => {
    const writer = await source("backend/qaE2eAnnotations.web.js");
    const config = await source("backend/internalConfig.js");
    const policy = await source("backend/cmsDraftMaintenancePolicy.js");
    const syncConfig = await source("backend/qaE2eAnnotationsConfig.js");

    assert.match(writer, /createQaE2eAnnotation = webMethod\(\s*Permissions\.Anyone/);
    assert.match(writer, /requireTpvStaffCollaboratorAccess\(/);
    assert.match(writer, /readQaE2eAnnotations = webMethod\(\s*Permissions\.Anyone/);
    assert.match(writer, /cleanupQaE2eAnnotations = webMethod\(\s*Permissions\.Anyone/);
    assert.match(writer, /requireTpvMarianManager\(/);
    assert.match(writer, /adminDraftInsertItem\(COLLECTION/);
    assert.match(writer, /adminDraftRemoveItem\(COLLECTION/);
    assert.match(writer, /CONSISTENCY\.STRONG/);
    assert.match(writer, /sameQaAnnotationIdentity\(readback, expected\)/);
    assert.match(writer, /QA_E2E_CLEANUP_SCOPE_MISMATCH/);
    assert.match(writer, /QA_E2E_CLEANUP_EVIDENCE_PROTECTED/);
    assert.match(writer, /assertQaEvidenceRunIsMutable\(input\.testRunId\)/);
    const cleanupStart = writer.indexOf("cleanupQaE2eAnnotations");
    const managerGate = writer.indexOf("await requireTpvMarianManager(authorizationTraceId)", cleanupStart);
    const protectedGuard = writer.indexOf("assertQaEvidenceRunIsMutable(input.testRunId)", cleanupStart);
    const uuidValidation = writer.indexOf("const testRunId = validateTestRunId(input.testRunId);", cleanupStart);
    assert.ok(managerGate < protectedGuard && protectedGuard < uuidValidation, "manager authorization must precede protected-run rejection, which must precede validation and CMS access");
    assert.doesNotMatch(writer, /wixData\.(insert|update|remove)|suppressAuth/);
    assert.doesNotMatch(writer, /contactId|memberId|bookingId|email|phone|address/i);

    const draftList = config.match(/export const CMS_DRAFT_OWN_COLLECTIONS = Object\.freeze\(\[([\s\S]*?)\]\);/);
    assert.ok(draftList, "canonical draft-owned collection allowlist must exist");
    assert.match(draftList[1], /"QAE2ESimulaciones"/);
    assert.match(syncConfig, /QA_ANNOTATIONS_SYNC_ENABLED = false/);
    assert.match(writer, /annotations: result\.items\.map\(projectQaE2eAnnotation\)\.filter\(Boolean\)/);
    assert.match(writer, /annotation: safeAnnotation/);
    assert.match(policy, /authorizedBy === "WixTpvMemberRole"/);
    assert.match(policy, /collectionName === "QAE2ESimulaciones" && operation === "INSERT"/);
    assert.match(policy, /authorizedBy === "WixTpvOwnerRole"/);
    assert.match(policy, /collectionName === "QAE2ESimulaciones" && operation === "REMOVE"/);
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
