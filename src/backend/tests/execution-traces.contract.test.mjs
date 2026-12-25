import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
async function source(path) { return readFile(new URL(path, root), "utf8"); }

test("execution traces use the ordinary CMS DAL, Wix permissions and append-only policy", async () => {
    const [writer, config, dal, policy, internalConfig] = await Promise.all([
        source("backend/executionTraces.web.js"),
        source("backend/executionTracesConfig.js"),
        source("backend/dataAccess.js"),
        source("backend/dataAccessPolicy.js"),
        source("backend/internalConfig.js"),
    ]);
    assert.match(writer, /createExecutionTrace = webMethod\\(\\s*Permissions\\.SiteMember/);
    assert.match(writer, /readExecutionTraces = webMethod\\(\\s*Permissions\\.Admin/);
    assert.match(writer, /insertItem\\(COLLECTION, expected\\)/);
    assert.match(writer, /sameExecutionTraceIdentity\\(readback, expected\\)/);
    assert.doesNotMatch(writer, /cleanup|remove|wixData\\.(insert|update|remove)|suppressAuth/);
    assert.match(config, /EXECUTION_TRACES_SYNC_ENABLED = false/);
    assert.match(internalConfig, /"TrazabilidadEjecuciones"/);
    assert.match(policy, /"TrazabilidadEjecuciones"/);
    assert.match(policy, /EXECUTION_TRACE_RECORD_INVALID/);
    assert.match(policy, /EXECUTION_TRACE_EVIDENCE_INVALID/);
    assert.match(policy, /EXECUTION_TRACE_SOURCE_MARKER_INVALID/);
    assert.match(policy, /const APPEND_ONLY_COLLECTIONS/);
    assert.doesNotMatch(dal, /removeQaE2eAnnotation|QAE2ESimulaciones/);
});

test("execution trace projection excludes unverified legacy rows and PII", async () => {
    const core = await source("backend/executionTraceCore.js");
    assert.match(core, /EXECUTION_TRACE_COLLECTION = "TrazabilidadEjecuciones"/);
    assert.match(core, /record\\?\\.recordNature/);
    assert.match(core, /"SYNTHETIC_TEST", "OPERATIONAL_TRACE"/);
    assert.match(core, /EXECUTION_TRACE_EVIDENCE_KEY_NOT_ALLOWED/);
    assert.match(core, /projectExecutionTrace/);
});
