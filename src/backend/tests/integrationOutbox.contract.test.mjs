import test from "node:test";
import assert from "node:assert/strict";
import {
    assertInsertAllowed,
    assertUpdateAllowed,
    assertRemoveAllowed,
} from "backend/dataAccessPolicy";
import {
    BUSINESS_COLLECTIONS,
    DATA_ACCESS_WRITE_POLICY,
} from "backend/internalConfig";
import { readFileSync } from "node:fs";
import { wixDataMock } from "./loader.mjs";
import {
    appendC3PreparedEvent,
    appendC3VerifiedEvent,
    appendC3DeliveryFailureEvent,
    getC3ArtifactEvents,
} from "backend/exports/integrationOutbox";

const collection = BUSINESS_COLLECTIONS.REGISTRO_INTEGRACION;
const event = () => ({
    _id: "12345678-1234-8123-8123-123456789012",
    eventId: "a".repeat(64),
    eventType: "C3_PACKAGE_PREPARED",
    sourceModule: "C3_EXPORT",
    sourceCollection: "WIX_CMS",
    sourceItemId: "artifact-1",
    occurredAt: new Date("2026-11-28T10:00:00.000Z"),
    traceId: "trace-c3-test",
    correlationId: "artifact-1",
    idempotencyKey: "C3_PACKAGE_PREPARED:artifact-1",
    schemaVersion: "1",
    payload: {
        exportId: "MM-C3-ACCOUNTING-2026-Q4-V1",
        artifactId: "artifact-1",
        fileName: "MM-C3-ACCOUNTING-2026-Q4-V1-artifact-1.json",
        contentChecksum: "b".repeat(64),
        year: 2026,
        quarter: 4,
        recordCount: 0,
        dataClassification: "SYNTHETIC_TEST",
        artifactPurpose: "ACCOUNTING_REVIEW_DRAFT",
        legalUseStatus: "INTERNAL_DRAFT_ONLY",
        reconciliationStatus: "SOURCE_RECONCILIATION_REQUIRED",
    },
    payloadHash: "c".repeat(64),
    deliveryStatus: "PENDING",
    deliveryAttempts: 0,
});

test("C3 outbox accepts a schema-aligned metadata-only append event", () => {
    assert.equal(DATA_ACCESS_WRITE_POLICY.insertCollections.includes(collection), true);
    assert.doesNotThrow(() => assertInsertAllowed(collection, event()));
});

test("C3 outbox accepts sanitized immutable delivery retry evidence", () => {
    const failure = event();
    failure.eventType = "C3_PACKAGE_DELIVERY_FAILED";
    failure.sourceModule = "C3_SHAREPOINT";
    failure.idempotencyKey = "C3_PACKAGE_DELIVERY_FAILED:" + "d".repeat(64) + ":1";
    failure.deliveryStatus = "RETRYABLE_ERROR";
    failure.deliveryAttempts = 1;
    failure.payload = {
        exportId: "MM-C3-ACCOUNTING-2026-Q4-V1",
        artifactId: "d".repeat(64),
        fileName: "MM-C3-ACCOUNTING-2026-Q4-V1-test.json",
        contentChecksum: "b".repeat(64),
        errorCode: "C3_GRAPH_AUTH_FAILED",
        attemptNumber: 1,
        nextAttemptAt: "2026-12-05T05:00:00.000Z",
        year: 2026,
        quarter: 4,
        dataClassification: "SYNTHETIC_TEST",
        artifactPurpose: "ACCOUNTING_REVIEW_DRAFT",
        legalUseStatus: "INTERNAL_DRAFT_ONLY",
        reconciliationStatus: "SOURCE_RECONCILIATION_REQUIRED",
    };
    assert.doesNotThrow(() => assertInsertAllowed(collection, failure));
});

test("C3 outbox rejects PII and unknown payload fields", () => {
    const pii = event();
    pii.payload.customer = "Test Customer";
    assert.throws(() => assertInsertAllowed(collection, pii), {
        code: "CMS_INSERT_INTEGRATION_EVENT_PII_PROHIBITED",
    });

    const unknown = event();
    unknown.payload.rawInvoice = "full invoice body";
    assert.throws(() => assertInsertAllowed(collection, unknown), {
        code: "CMS_INSERT_INTEGRATION_EVENT_PAYLOAD_INVALID",
    });
});

test("C3 outbox validates hashes, status, schema version and attempt count", () => {
    for (const [field, value] of [
        ["eventId", "not-a-hash"],
        ["payloadHash", "bad"],
        ["deliveryStatus", "SENT_MAYBE"],
        ["schemaVersion", 1],
        ["deliveryAttempts", -1],
    ]) {
        const candidate = event();
        candidate[field] = value;
        assert.throws(() => assertInsertAllowed(collection, candidate), undefined, field);
    }
});

test("C3 outbox is append-only at the data access policy boundary", () => {
    assert.equal(DATA_ACCESS_WRITE_POLICY.updateCollections.includes(collection), false);
    assert.equal(DATA_ACCESS_WRITE_POLICY.removeCollections.includes(collection), false);
    assert.throws(() => assertUpdateAllowed(collection, event()), {
        code: "LEDGER_APPEND_ONLY",
    });
    assert.throws(() => assertRemoveAllowed(collection, event()._id), {
        code: "LEDGER_APPEND_ONLY",
    });
});

test("C3 outbox uses deterministic IDs, verifies duplicate hashes and pages oldest-first", () => {
    const source = readFileSync(new URL("../exports/integrationOutbox.js", import.meta.url), "utf8");
    const core = readFileSync(new URL("../exports/exportCore.js", import.meta.url), "utf8");
    assert.match(source, /uuidV8FromHash\(eventId\)/);
    assert.match(source, /getItem\(COLLECTION, item\._id, CONSISTENCY\.STRONG\)/);
    assert.match(source, /existing\.payloadHash !== payloadHash/);
    assert.match(source, /insertItem\(COLLECTION, item\)/);
    assert.match(source, /offset:\s*boundedOffset/);
    assert.match(source, /order\.asc\("occurredAt"\)/);
    assert.match(core, /listAllC3IntegrationEvents/);
    assert.match(core, /C3_OUTBOX_SCAN_LIMIT_EXCEEDED/);
});


test("C3 outbox writers reject invalid numeric metadata and incomplete delivery read-back before insert", async () => {
    const manifest = {
        exportId: "MM-C3-ACCOUNTING-2026-Q4-V1",
        artifactId: "a".repeat(64),
        contentChecksum: "b".repeat(64),
        period: { year: 2026, quarter: 4 },
        recordCount: 0,
    };
    await assert.rejects(
        appendC3PreparedEvent({ manifest: { ...manifest, recordCount: "not-a-count" }, traceId: "trace-c3-invalid-count" }),
        { code: "C3_OUTBOX_PERIOD_INVALID" }
    );
    await assert.rejects(
        appendC3VerifiedEvent({
            manifest: { ...manifest, period: { year: "not-a-year", quarter: 4 } },
            delivery: { itemId: "sp-item-1", fileName: "package.json", contentChecksum: manifest.contentChecksum },
            traceId: "trace-c3-invalid-period",
        }),
        { code: "C3_OUTBOX_PERIOD_INVALID" }
    );
    await assert.rejects(
        appendC3VerifiedEvent({
            manifest,
            delivery: { itemId: "sp-item-1", contentChecksum: manifest.contentChecksum },
            traceId: "trace-c3-missing-filename",
        }),
        { code: "C3_OUTBOX_DELIVERY_INVALID" }
    );
    await assert.rejects(
        appendC3DeliveryFailureEvent({
            prepared: {
                traceId: "trace-c3-invalid-failure",
                payload: { ...manifest, year: "invalid", quarter: 4, fileName: "package.json" },
            },
            errorCode: "C3_GRAPH_AUTH_FAILED",
            attemptNumber: 1,
        }),
        { code: "C3_OUTBOX_PERIOD_INVALID" }
    );
    await assert.rejects(
        appendC3DeliveryFailureEvent({
            prepared: {
                traceId: "trace-c3-boolean-attempt",
                payload: {
                    exportId: manifest.exportId,
                    artifactId: manifest.artifactId,
                    contentChecksum: manifest.contentChecksum,
                    year: manifest.period.year,
                    quarter: manifest.period.quarter,
                    recordCount: manifest.recordCount,
                    fileName: "package.json",
                },
            },
            errorCode: "C3_GRAPH_AUTH_FAILED",
            attemptNumber: true,
        }),
        { code: "C3_OUTBOX_DELIVERY_FAILURE_INVALID" }
    );
    await assert.rejects(
        appendC3DeliveryFailureEvent({
            prepared: {
                traceId: "trace-c3-invalid-retry-date",
                payload: {
                    exportId: manifest.exportId,
                    artifactId: manifest.artifactId,
                    contentChecksum: manifest.contentChecksum,
                    year: manifest.period.year,
                    quarter: manifest.period.quarter,
                    recordCount: manifest.recordCount,
                    fileName: "package.json",
                },
            },
            errorCode: "C3_GRAPH_AUTH_FAILED",
            attemptNumber: 1,
            nextAttemptAt: 123,
        }),
        { code: "C3_OUTBOX_DELIVERY_FAILURE_INVALID" }
    );
});

test("C3 export and automatic delivery share an internal core while the outbox remains immutable", () => {
    const service = readFileSync(new URL("../exports/exportService.web.js", import.meta.url), "utf8");
    const core = readFileSync(new URL("../exports/exportCore.js", import.meta.url), "utf8");
    const outbox = readFileSync(new URL("../exports/integrationOutbox.js", import.meta.url), "utf8");
    assert.match(service, /prepareExternalRegistryPackageInternal/);
    assert.match(service, /PENDING_DELIVERY/);
    assert.match(core, /appendC3PreparedEvent/);
    assert.match(core, /uploadAndVerifySharePointPackage/);
    assert.match(core, /appendC3VerifiedEvent/);
    assert.match(core, /runC3QuarterlyAutomationInternal/);
    assert.match(core, /appendC3DeliveryFailureEvent/);
    assert.match(outbox, /C3_PACKAGE_DELIVERY_FAILED/);
    assert.match(core + service, /getSharePointConfigurationStatus/);
    assert.doesNotMatch(core + service, /Sites\.ReadWrite\.All/);
});


test("C3 Outbox appends immutable PENDING and VERIFIED events for the same artifact", async () => {
    const previousRows = wixDataMock._store.get(collection);
    wixDataMock._seed(collection, []);
    const manifest = {
        exportId: "MM-C3-ACCOUNTING-2026-Q4-V1",
        artifactId: "a".repeat(64),
        contentChecksum: "b".repeat(64),
        period: { year: 2026, quarter: 4 },
        recordCount: 0,
        dataClassification: "SYNTHETIC_TEST",
        artifactPurpose: "ACCOUNTING_REVIEW_DRAFT",
        legalUseStatus: "INTERNAL_DRAFT_ONLY",
        reconciliationStatus: "SOURCE_RECONCILIATION_REQUIRED",
    };
    try {
        const prepared = await appendC3PreparedEvent({ manifest, traceId: "trace-c3-state" });
        assert.equal(prepared.event.deliveryStatus, "PENDING");
        const verified = await appendC3VerifiedEvent({
            manifest,
            delivery: {
                itemId: "sharepoint-item-qa",
                fileName: "MM-C3-ACCOUNTING-2026-Q4-V1-" + manifest.artifactId + ".json",
                contentChecksum: manifest.contentChecksum,
                webUrl: "https://sharepoint.example.test/qa",
            },
            traceId: "trace-c3-state",
        });
        assert.equal(verified.event.deliveryStatus, "VERIFIED");
        const state = await getC3ArtifactEvents(manifest.artifactId);
        assert.equal(state.prepared.deliveryStatus, "PENDING");
        assert.equal(state.verified.deliveryStatus, "VERIFIED");
        assert.equal(wixDataMock._store.get(collection).length, 2);
        assert.equal(wixDataMock._calls.filter((call) => call.op === "update" && call.collection === collection).length, 0);
    } finally {
        if (previousRows === undefined) wixDataMock._store.delete(collection);
        else wixDataMock._seed(collection, previousRows);
    }
});
