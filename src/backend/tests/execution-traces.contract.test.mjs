import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
async function source(path) { return readFile(new URL(path, root), "utf8"); }

test("execution traces use the ordinary CMS DAL, Wix permissions and append-only policy", async () => {
    const [writer, operationalWriter, config, dal, policy, internalConfig] = await Promise.all([
        source("backend/executionTraces.web.js"),
        source("backend/executionTraceWriter.js"),
        source("backend/executionTracesConfig.js"),
        source("backend/dataAccess.js"),
        source("backend/dataAccessPolicy.js"),
        source("backend/internalConfig.js"),
    ]);
    assert.ok(writer.includes("createExecutionTrace = webMethod("));
    assert.ok(writer.includes("Permissions.Anyone"));
    assert.ok(writer.includes("requireTpvStaffCollaboratorAccess()"));
    assert.ok(writer.includes("readExecutionTraces = webMethod("));
    assert.ok(writer.includes("const pageLimit = 100;"));
    assert.ok(writer.includes("const maxPages = 20;"));
    assert.ok(writer.includes("while (page.hasNext)"));
    assert.ok(writer.includes("typeof page.next !== \"function\""));
    assert.ok(writer.includes("EXECUTION_TRACE_READ_RESPONSE_INVALID"));
    assert.ok(writer.includes("cleanupSyntheticExecutionTraces = webMethod("));
    assert.equal((writer.match(/requireTpvMarianManager\(\)/g) || []).length, 2);
    assert.ok(writer.includes("insertItem(COLLECTION, expected)"));
    assert.ok(writer.includes("sameExecutionTraceIdentity(readback, expected)"));
    assert.ok(operationalWriter.includes("appendOperationalExecutionTrace"));
    assert.ok(operationalWriter.includes("validateExecutionSourceMarker(input.sourceMarker)"));
    assert.ok(operationalWriter.includes('recordNature: "OPERATIONAL_TRACE"'));
    assert.equal(operationalWriter.includes("webMethod("), false);
    assert.ok(writer.includes("removeSyntheticExecutionTrace("));
    assert.equal(writer.includes("removeById("), false);
    assert.ok(config.includes("EXECUTION_TRACES_SYNC_ENABLED = false"));
    assert.ok(internalConfig.includes('"TrazabilidadEjecuciones"'));
    assert.ok(policy.includes('"TrazabilidadEjecuciones"'));
    assert.ok(policy.includes("EXECUTION_TRACE_RECORD_INVALID"));
    assert.ok(policy.includes("validateExecutionEvidence(item.evidenceJson || {})"));
    assert.ok(policy.includes("validateExecutionSourceMarker(item.sourceMarker)"));
    assert.ok(policy.includes("validateScenarioId(item.scenarioId)"));
    assert.ok(policy.includes("executionTraceId(executionId, scenarioId, status)"));
    assert.ok(policy.includes("const APPEND_ONLY_COLLECTIONS"));
    assert.ok(dal.includes("removeSyntheticExecutionTrace"));
    assert.ok(policy.includes("assertSyntheticExecutionTraceRemovalAllowed"));
    assert.ok(policy.includes('existingItem.recordNature !== "SYNTHETIC_TEST"'));
    assert.ok(policy.includes('existingItem.environment !== "RUNTIME"'));
    assert.equal(dal.includes("removeQaE2eAnnotation"), false);
    assert.equal(dal.includes("QAE2ESimulaciones"), false);
});

test("execution trace projection excludes unverified legacy rows and PII", async () => {
    const core = await source("backend/executionTraceCore.js");
    assert.ok(core.includes('EXECUTION_TRACE_COLLECTION = "TrazabilidadEjecuciones"'));
    assert.ok(core.includes('record?.recordNature'));
    assert.ok(core.includes('"SYNTHETIC_TEST", "OPERATIONAL_TRACE"'));
    assert.ok(core.includes("EXECUTION_TRACE_EVIDENCE_KEY_NOT_ALLOWED"));
    assert.ok(core.includes("projectExecutionTrace"));
});
