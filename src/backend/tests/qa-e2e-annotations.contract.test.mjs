import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);

async function source(path) {
    return readFile(new URL(path, root), "utf8");
}

test("QA E2E annotations are an admin-only, PII-free CMS maintenance writer", async () => {
    const writer = await source("src/backend/qaE2eAnnotations.web.js");
    const config = await source("src/backend/internalConfig.js");
    const policy = await source("src/backend/dataAccessPolicy.js");

    assert.match(writer, /webMethod\(\s*Permissions\.Admin/);
    assert.match(writer, /requireMarianManager\(/);
    assert.match(writer, /adminDraftInsertItem\(COLLECTION/);
    assert.match(writer, /adminDraftRemoveItem\(COLLECTION/);
    assert.match(writer, /CONSISTENCY\.STRONG/);
    assert.match(writer, /sameIdentity\(readback, expected\)/);
    assert.match(writer, /QA_E2E_CLEANUP_SCOPE_MISMATCH/);
    assert.doesNotMatch(writer, /wixData\.(insert|update|remove)|suppressAuth/);
    assert.doesNotMatch(writer, /contactId|memberId|bookingId|email|phone|address/i);

    const draftList = config.match(/export const CMS_DRAFT_OWN_COLLECTIONS = Object\.freeze\(\[([\s\S]*?)\]\);/);
    assert.ok(draftList, "canonical draft-owned collection allowlist must exist");
    assert.match(draftList[1], /"QAE2ESimulaciones"/);
    const writePolicyStart = config.indexOf("export const DATA_ACCESS_WRITE_POLICY");
    const writePolicyEnd = config.indexOf("// Estados de proyeccion", writePolicyStart);
    assert.ok(writePolicyStart >= 0 && writePolicyEnd > writePolicyStart);
    assert.doesNotMatch(config.slice(writePolicyStart, writePolicyEnd), /QAE2ESimulaciones/);
    assert.match(writer, /JSON\.stringify\(existing\?\.evidenceJson \|\| \{\}\)/);
});

test("QA E2E annotations accept only fixed metadata and allowlisted scalar evidence", async () => {
    const writer = await source("src/backend/qaE2eAnnotations.web.js");
    assert.match(writer, /const ENVIRONMENT = "WIX_LIVE_CMS"/);
    assert.match(writer, /const RECORD_NATURE = "SYNTHETIC_TEST"/);
    assert.match(writer, /const SCHEMA_VERSION = "1"/);
    assert.match(writer, /ALLOWED_EVIDENCE_KEYS/);
    assert.match(writer, /QA_E2E_EVIDENCE_KEY_NOT_ALLOWED/);
    assert.match(writer, /QA_E2E_TEST_RUN_ID_INVALID/);
    assert.match(writer, /QA_E2E_COMMIT_SHA_INVALID/);
    assert.match(writer, /QA_E2E_IDEMPOTENCY_CONFLICT/);
});
