import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
async function source(path) { return readFile(new URL(path, root), "utf8"); }

test("operational execution traces use the ordinary CMS DAL and remain append-only", async () => {
    const [operationalWriter, config, dal, policy, internalConfig] = await Promise.all([
        source("backend/executionTraceWriter.js"),
        source("backend/executionTracesConfig.js"),
        source("backend/dataAccess.js"),
        source("backend/dataAccessPolicy.js"),
        source("backend/internalConfig.js"),
    ]);
    await assert.rejects(
        readFile(new URL("../executionTraces.web.js", import.meta.url), "utf8"),
        (error) => error?.code === "ENOENT",
    );
    assert.ok(operationalWriter.includes("appendOperationalExecutionTrace"));
    assert.ok(operationalWriter.includes("validateExecutionSourceMarker(input.sourceMarker)"));
    assert.ok(operationalWriter.includes('recordNature: "OPERATIONAL_TRACE"'));
    assert.equal(operationalWriter.includes("webMethod("), false);
    assert.ok(config.includes("EXECUTION_TRACES_SYNC_ENABLED = false"));
    assert.ok(internalConfig.includes('"TrazabilidadEjecuciones"'));
    assert.ok(policy.includes('"TrazabilidadEjecuciones"'));
    assert.ok(policy.includes("EXECUTION_TRACE_RECORD_INVALID"));
    assert.ok(policy.includes("validateExecutionEvidence(item.evidenceJson || {})"));
    assert.ok(policy.includes("validateExecutionSourceMarker(item.sourceMarker)"));
    assert.ok(policy.includes("validateScenarioId(item.scenarioId)"));
    assert.ok(policy.includes("executionTraceId(executionId, scenarioId, status)"));
    assert.ok(policy.includes("const APPEND_ONLY_COLLECTIONS"));
    assert.doesNotMatch(dal, /removeSyntheticExecutionTrace/);
    assert.doesNotMatch(policy, /assertSyntheticExecutionTraceRemovalAllowed|EXECUTION_TRACE_CLEANUP/);
    assert.equal(dal.includes("removeQaE2eAnnotation"), false);
    assert.equal(dal.includes("QAE2ESimulaciones"), false);
});

test("execution trace projection retains legacy synthetic rows only for historical read compatibility", async () => {
    const core = await source("backend/executionTraceCore.js");
    assert.ok(core.includes('EXECUTION_TRACE_COLLECTION = "TrazabilidadEjecuciones"'));
    assert.ok(core.includes('record?.recordNature'));
    assert.ok(core.includes('"SYNTHETIC_TEST", "OPERATIONAL_TRACE"'));
    assert.ok(core.includes("EXECUTION_TRACE_EVIDENCE_KEY_NOT_ALLOWED"));
    assert.ok(core.includes("projectExecutionTrace"));
});
