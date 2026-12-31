import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
async function source(path) { return readFile(new URL(path, root), "utf8"); }

test("execution traces expose manager-only read access and keep operational append-only writer internal", async () => {
    const [reader, operationalWriter, config, dal, policy, internalConfig] = await Promise.all([
        source("backend/executionTraces.web.js"),
        source("backend/executionTraceWriter.js"),
        source("backend/executionTracesConfig.js"),
        source("backend/dataAccess.js"),
        source("backend/dataAccessPolicy.js"),
        source("backend/internalConfig.js"),
    ]);
    assert.ok(reader.includes("readExecutionTraces = webMethod("));
    assert.ok(reader.includes("Permissions.Anyone"));
    assert.ok(reader.includes("requireTpvMarianManager()"));
    assert.ok(reader.includes("const pageLimit = 100;"));
    assert.ok(reader.includes("const maxPages = 100;"));
    assert.ok(reader.includes("while (page.hasNext)"));
    assert.ok(reader.includes("typeof page.next !== \"function\""));
    assert.ok(reader.includes("EXECUTION_TRACE_READ_RESPONSE_INVALID"));
    assert.doesNotMatch(reader, /createExecutionTrace|cleanupSyntheticExecutionTraces|insertItem|removeSyntheticExecutionTrace/);
    assert.ok(operationalWriter.includes("appendOperationalExecutionTrace"));
    assert.ok(operationalWriter.includes('recordNature: "OPERATIONAL_TRACE"'));
    assert.equal(operationalWriter.includes("webMethod("), false);
    assert.equal(dal.includes("removeSyntheticExecutionTrace"), false);
    assert.equal(policy.includes("assertSyntheticExecutionTraceRemovalAllowed"), false);
    assert.ok(policy.includes('item.recordNature !== "OPERATIONAL_TRACE"'));
    assert.ok(policy.includes("const APPEND_ONLY_COLLECTIONS"));
    assert.ok(config.includes("EXECUTION_TRACES_SYNC_ENABLED = false"));
    assert.ok(internalConfig.includes('"TrazabilidadEjecuciones"'));
    assert.equal(dal.includes("removeQaE2eAnnotation"), false);
    assert.equal(dal.includes("QAE2ESimulaciones"), false);
});

test("execution trace projection retains historical rows while excluding unverified legacy rows and PII", async () => {
    const core = await source("backend/executionTraceCore.js");
    assert.ok(core.includes('EXECUTION_TRACE_COLLECTION = "TrazabilidadEjecuciones"'));
    assert.ok(core.includes('record?.recordNature'));
    assert.ok(core.includes('"SYNTHETIC_TEST", "OPERATIONAL_TRACE"'));
    assert.ok(core.includes("EXECUTION_TRACE_EVIDENCE_KEY_NOT_ALLOWED"));
    assert.ok(core.includes("projectExecutionTrace"));
});
