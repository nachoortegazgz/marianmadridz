import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Draft CMS removal is limited to synthetic QA collections and never fiscal or operational ledgers", async () => {
    const [policy, dataAccess, maintenance] = await Promise.all([
        readFile(new URL("../dataAccessPolicy.js", import.meta.url), "utf8"),
        readFile(new URL("../dataAccess.js", import.meta.url), "utf8"),
        readFile(new URL("../cmsMaintenance.web.js", import.meta.url), "utf8"),
    ]);
    assert.match(policy, /normalizedOperation === "REMOVE"[\s\S]*?collection !== BUSINESS_COLLECTIONS\.MOVIMIENTOS_CAJA/);
    assert.match(dataAccess, /function assertDraftSyntheticRemovalSafe\(collection, existing\)/);
    assert.doesNotMatch(dataAccess, /collection === "QAE2ESimulaciones"/);
    assert.match(dataAccess, /PROTECTED_QA_EVIDENCE_RUN_IDS = new Set\(\[[\s\S]*?TPV-1797976047595[\s\S]*?\]\)/);
    assert.match(dataAccess, /CMS_DRAFT_SYNTHETIC_REMOVE_EVIDENCE_PROTECTED/);
    assert.match(dataAccess, /existing\?\.recordNature === "qa-evidence"/);
    assert.match(dataAccess, /existing\?\.environment === "synthetic"/);
    assert.match(dataAccess, /existing\.recordSource !== "qa"/);
    assert.match(dataAccess, /existing\.fixtureId !== existing\.testRunId/);
    assert.match(dataAccess, /existing\.projectionStatus !== "not-projected"/);
    assert.match(dataAccess, /existing\.estadoEnvioAEAT !== "aislado-no-enviado"/);
    assert.match(dataAccess, /assertDraftSyntheticRemovalSafe\(collection, existing\)/);
    assert.match(maintenance, /appendTpvAudit/);
    assert.match(maintenance, /CMS_DRAFT_REMOVE_INTENT/);
    assert.match(maintenance, /CMS_DRAFT_REMOVE_CONFIRMED/);
    assert.match(maintenance, /CMS_DRAFT_REMOVE_FAILED/);
    assert.match(maintenance, /recordFingerprint/);
});
