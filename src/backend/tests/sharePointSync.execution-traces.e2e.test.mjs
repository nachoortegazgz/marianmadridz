import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { appendOperationalExecutionTrace } from "backend/executionTraceWriter";
import { getItem, CONSISTENCY } from "backend/dataAccess";
import { EXECUTION_TRACE_COLLECTION } from "backend/executionTraceCore";
import { runSharePointSync } from "backend/exports/sharePointSync";
import { resolveRawSourceMonthPath } from "backend/exports/rawSharePointRouting";

const COMMIT_SHA = "a".repeat(40);
const OCCURRED_AT = "2026-12-22T11:00:00.000Z";
const SOURCE_MARKER = "QA-SP-E2E-WIX-MOCK-001";

function makeEndToEndDeps(sourceRecord, options = {}) {
    const controls = new Map();
    const storedArtifacts = new Map();
    const calls = { queries: [], uploads: [], readbacks: 0 };
    return {
        sharePointSyncEnabled: true, // Test-only override; production writer config stays disabled.
        executionTracesSyncEnabled: true, // Test-only override; execution-trace export stays disabled in production.
        now: () => new Date(Date.now() + 60_000),
        monotonicNow: () => 0,
        getItem: async (_collection, id) => controls.get(id) || null,
        insertItem: async (_collection, item) => {
            if (controls.has(item._id)) throw Object.assign(new Error("already exists"), { code: "WDE0074" });
            controls.set(item._id, structuredClone(item));
            return item;
        },
        bulkPatchItems: async (_collection, ids, groups, condition) => {
            const id = ids[0];
            const current = controls.get(id);
            const filter = condition?.condition?.filter || condition?.filter || {};
            if (!current || current.controlType !== filter.controlType?.$eq ||
                current.version !== filter.version?.$eq) return { updatedItemIds: [] };
            for (const change of groups[0]) {
                if (change.action === "SET_FIELD") current[change.fieldPath] = change.value;
                if (change.action === "INCREMENT_FIELD") current[change.fieldPath] = Number(current[change.fieldPath] || 0) + change.value;
            }
            return { updatedItemIds: [id] };
        },
        queryItems: async (query) => {
            calls.queries.push(query);
            assert.equal(query.dataCollectionId, EXECUTION_TRACE_COLLECTION);
            return { items: [sourceRecord], hasNext: false };
        },
        uploadAndVerifyCanonicalArtifact: async (artifact) => {
            calls.uploads.push(artifact);
            const key = artifact.fileName;
            const expectedBytes = Buffer.from(JSON.stringify(artifact.content));
            const existing = storedArtifacts.get(key);
            if (existing) {
                if (!existing.equals(expectedBytes)) {
                    throw Object.assign(new Error("CREATE_ONLY_CONFLICT"), { code: "CREATE_ONLY_CONFLICT" });
                }
                calls.readbacks += 1;
                return { contentChecksum: createHash("sha256").update(existing).digest("hex"), alreadyExisted: true };
            }
            storedArtifacts.set(key, options.corruptReadback ? Buffer.from("tampered") : expectedBytes);
            const readback = storedArtifacts.get(key);
            calls.readbacks += 1;
            const actualChecksum = createHash("sha256").update(readback).digest("hex");
            const expectedChecksum = createHash("sha256").update(expectedBytes).digest("hex");
            if (!readback.equals(expectedBytes) || actualChecksum !== expectedChecksum) {
                throw Object.assign(new Error("C3_GRAPH_READBACK_CHECKSUM_MISMATCH"), {
                    code: "C3_GRAPH_READBACK_CHECKSUM_MISMATCH",
                });
            }
            return { contentChecksum: actualChecksum, alreadyExisted: false };
        },
        notifyOperationalAlert: async () => ({ created: true }),
        _controls: controls,
        _storedArtifacts: storedArtifacts,
        _calls: calls,
    };
}

test("execution trace SharePoint writer remains fail-closed when general sync is explicitly enabled", async () => {
    const result = await runSharePointSync({
        domains: ["executionTraces"],
        deps: {
            sharePointSyncEnabled: true,
            executionTracesSyncEnabled: false,
            now: () => new Date("2026-12-22T12:00:00.000Z"),
        },
    });
    assert.deepEqual(result, {
        status: "SKIPPED",
        reason: "EXECUTION_TRACES_SYNC_DISABLED",
        synced: 0,
    });
});

test("Wix DAL -> QA-marked execution annotation -> canonical SharePoint writer E2E (mocked)", async () => {
    const created = await appendOperationalExecutionTrace({
        executionId: "7f5a1b2c-3d4e-4f60-8a91-1234567890ab",
        executionType: "SHAREPOINT_E2E",
        scenarioId: "QA-SP-E2E-001",
        status: "PASS",
        environment: "CI",
        commitSha: COMMIT_SHA,
        traceId: "QA-SP-E2E-WIX-MOCK-001",
        sourceMarker: SOURCE_MARKER,
        occurredAt: OCCURRED_AT,
        evidenceJson: {
            runtimeLayer: "E2E",
            recordCount: 1,
            graphReadBack: true,
            libraryReadBack: true,
        },
    });
    assert.equal(created.status, "OK");
    assert.equal(created.idempotent, false);
    assert.equal(created.trace.recordNature, "OPERATIONAL_TRACE");
    assert.equal(created.trace.environment, "CI");
    assert.equal(created.trace.sourceMarker, SOURCE_MARKER);

    const duplicate = await appendOperationalExecutionTrace({
        executionId: "7f5a1b2c-3d4e-4f60-8a91-1234567890ab",
        executionType: "SHAREPOINT_E2E",
        scenarioId: "QA-SP-E2E-001",
        status: "PASS",
        environment: "CI",
        commitSha: COMMIT_SHA,
        traceId: "QA-SP-E2E-WIX-MOCK-001",
        sourceMarker: SOURCE_MARKER,
        occurredAt: OCCURRED_AT,
        evidenceJson: {
            runtimeLayer: "E2E",
            recordCount: 1,
            graphReadBack: true,
            libraryReadBack: true,
        },
    });
    assert.equal(duplicate.status, "OK");
    assert.equal(duplicate.idempotent, true);

    const traceId = "TRACE_7f5a1b2c3d4e4f608a911234567890ab_QA-SP-E2E-001_PASS";
    const persisted = await getItem(EXECUTION_TRACE_COLLECTION, traceId, CONSISTENCY.STRONG);
    assert.ok(persisted, "the real Wix DAL writer must persist the annotation in the mocked CMS");
    assert.equal(persisted.sourceMarker, SOURCE_MARKER);
    assert.equal(persisted.recordNature, "OPERATIONAL_TRACE");

    const deps = makeEndToEndDeps(persisted);
    const first = await runSharePointSync({ domains: ["executionTraces"], deps });
    assert.equal(first.status, "SUCCESS", JSON.stringify(first));
    assert.equal(first.synced, 1);
    assert.equal(first.domains.executionTraces.status, "SUCCESS");
    assert.equal(deps._calls.queries.length, 1);
    assert.equal(deps._calls.uploads.length, 1);
    assert.equal(deps._calls.readbacks, 1);
    assert.equal(deps._storedArtifacts.size, 1);

    const artifact = deps._calls.uploads[0];
    assert.equal(artifact.content.sourceDomain, "executionTraces");
    assert.equal(artifact.content.sourceReference.platform, "WIX");
    assert.equal(artifact.content.sourceReference.sourceName, EXECUTION_TRACE_COLLECTION);
    assert.equal(artifact.content.sourceReference.sourceApi, "backend/dataAccess.queryItems");
    assert.match(artifact.content.sourceRecordRef, /^[a-f0-9]{64}$/);
    assert.equal(artifact.content.executionTrace.sourceMarker, SOURCE_MARKER);
    assert.equal(artifact.content.executionTrace.environment, "CI");
    assert.equal(artifact.content.executionTrace.recordNature, "OPERATIONAL_TRACE");
    assert.equal(JSON.stringify(artifact.content).includes("email"), false);
    assert.equal(JSON.stringify(artifact.content).includes("phone"), false);
    assert.ok(resolveRawSourceMonthPath({
        sourceDomain: artifact.sourceDomain,
        occurredAt: artifact.occurredAt,
        timeZone: artifact.timeZone,
    }).startsWith("08_Auditoria_y_Trazabilidad/"));
    assert.ok(deps._controls.has("SHAREPOINT_SYNC_CURSOR_executionTraces"));

    const replay = await runSharePointSync({ domains: ["executionTraces"], deps });
    assert.equal(replay.status, "SUCCESS", JSON.stringify(replay));
    assert.equal(replay.synced, 0);
    assert.equal(deps._storedArtifacts.size, 1);
    assert.equal(deps._calls.uploads.length, 1);
});

test("execution trace sync fails closed on a corrupted Graph read-back checksum", async () => {
    const created = await appendOperationalExecutionTrace({
        executionId: "8f5a1b2c-3d4e-4f60-8a91-1234567890ab",
        executionType: "SHAREPOINT_E2E",
        scenarioId: "QA-SP-E2E-002",
        status: "PASS",
        environment: "CI",
        commitSha: COMMIT_SHA,
        traceId: "QA-SP-E2E-WIX-MOCK-002",
        sourceMarker: "QA-SP-E2E-WIX-MOCK-002",
        occurredAt: OCCURRED_AT,
        evidenceJson: { runtimeLayer: "E2E", graphReadBack: true },
    });
    assert.equal(created.status, "OK");
    const id = "TRACE_8f5a1b2c3d4e4f608a911234567890ab_QA-SP-E2E-002_PASS";
    const persisted = await getItem(EXECUTION_TRACE_COLLECTION, id, CONSISTENCY.STRONG);
    assert.ok(persisted);

    const deps = makeEndToEndDeps(persisted, { corruptReadback: true });
    const result = await runSharePointSync({ domains: ["executionTraces"], deps });
    assert.equal(result.status, "FAILED", JSON.stringify(result));
    assert.equal(result.domains.executionTraces.status, "FAILED_CLOSED");
    assert.equal(result.domains.executionTraces.code, "C3_GRAPH_READBACK_CHECKSUM_MISMATCH");
    assert.equal(deps._controls.has("SHAREPOINT_SYNC_CURSOR_executionTraces"), false);
});
