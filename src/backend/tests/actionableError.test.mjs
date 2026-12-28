import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import {
    createActionableError,
    isActionableError,
    toPublicShape,
} from "../errors/actionableError.js";

test("createActionableError validates required fields and exposes safe public shape", () => {
    const error = createActionableError({
        code: "LEDGER_APPEND_ONLY",
        userMessage: "Los ledgers no se modifican.",
        technicalDetail: "Internal collection details",
        remediation: ["Registrar un asiento rectificativo."],
        contextSnapshot: { collection: "MovimientosCaja", nif: "12345678Z" },
        retryable: false,
    });
    assert.equal(isActionableError(error), true);
    assert.deepEqual(toPublicShape(error), {
        code: "LEDGER_APPEND_ONLY",
        userMessage: "Los ledgers no se modifican.",
        remediation: ["Registrar un asiento rectificativo."],
    });
    assert.equal(error.contextSnapshot.nif, "[REDACTED]");
    assert.equal("technicalDetail" in toPublicShape(error), false);
});

test("createActionableError rejects missing contract fields", () => {
    assert.throws(() => createActionableError({ userMessage: "x", remediation: ["y"] }), /ACTIONABLE_ERROR_CODE_REQUIRED/);
    assert.throws(() => createActionableError({ code: "X", userMessage: "x".repeat(121), remediation: ["y"] }), /ACTIONABLE_ERROR_USER_MESSAGE_INVALID/);
    assert.throws(() => createActionableError({ code: "X", userMessage: "x", remediation: [] }), /ACTIONABLE_ERROR_REMEDIATION_REQUIRED/);
});

test("isActionableError rejects ordinary errors", () => {
    assert.equal(isActionableError(new Error("ordinary")), false);
    assert.equal(toPublicShape(new Error("ordinary")), null);
});


test("context snapshots redact email, phone, NIE, CIF and NIF embedded in strings", () => {
    const error = createActionableError({
        code: "PII_TEST",
        userMessage: "Context sanitized",
        remediation: ["Review safely"],
        contextSnapshot: {
            note: "Contact ana@example.invalid or call +34 612 345 678",
            identity: "NIE X1234567L; CIF B12345674; NIF 12345678Z",
            nested: ["mobile 699123456"],
            apiKey: "sensitive",
        },
    });
    const serialized = JSON.stringify(error.contextSnapshot);
    for (const raw of ["ana@example.invalid", "+34 612 345 678", "X1234567L", "B12345674", "12345678Z", "699123456", "sensitive"]) {
        assert.equal(serialized.includes(raw), false, "must redact " + raw);
    }
    assert.equal(error.contextSnapshot.apiKey, "[REDACTED]");
    assert.equal(toPublicShape(error).code, "PII_TEST");
});

const { wixDataMock } = await import("./loader.mjs");
const auditModule = await import("backend/audit.js");

test("audit persistence stores sanitized data rather than raw PII or secrets", async () => {
    wixDataMock._reset();
    await auditModule.logAuditEvent("QA_SANITIZE", "INFO", "synthetic audit", {
        note: "ana@example.invalid called +34 612 345 678",
        tax: "X1234567L B12345674 12345678Z",
        apiKey: "top-secret-value",
    }, "trace-sanitization");
    const rows = wixDataMock._store.get("ControlOperativo") || [];
    assert.equal(rows.length, 1);
    const stored = JSON.stringify(rows[0].payload.data);
    for (const raw of ["ana@example.invalid", "+34 612 345 678", "X1234567L", "B12345674", "12345678Z", "top-secret-value"]) {
        assert.equal(stored.includes(raw), false, "must not persist " + raw);
    }
    assert.equal(rows[0].payload.data.apiKey, "[REDACTED]");
    wixDataMock._reset();
});

test("synthetic execution trace cleanup paginates all pages before removal", () => {
    const source = readFileSync(new URL("../executionTraces.web.js", import.meta.url), "utf8");
    const cleanup = source.slice(source.indexOf("export const cleanupSyntheticExecutionTraces"));
    assert.ok(cleanup.includes("while (page.hasNext)"));
    assert.ok(cleanup.includes("page = await page.next()"));
    assert.ok(cleanup.includes("maxPages = 20"));
    assert.ok(cleanup.indexOf("for (const item of items)") < cleanup.indexOf("const removed = []"));
});

test("operational alert deduplication survives concurrent duplicate delivery", async () => {
    wixDataMock._reset();
    const base = {
        alertType: "QA_CONCURRENT_ALERT",
        severity: "ERROR",
        message: "Synthetic concurrent alert",
        data: { count: 1 },
        dedupeKey: "qa-concurrent-alert",
    };

    const [first, second] = await Promise.all([
        auditModule.notifyOperationalAlert({ ...base, traceId: "trace-a" }),
        auditModule.notifyOperationalAlert({ ...base, traceId: "trace-b" }),
    ]);

    assert.equal(Number(first.created === true) + Number(second.created === true), 1);
    assert.equal(Number(first.duplicate === true) + Number(second.duplicate === true), 1);
    const rows = wixDataMock._store.get("ControlOperativo") || [];
    assert.equal(rows.filter((row) => row.eventType === "QA_CONCURRENT_ALERT").length, 1);
    wixDataMock._reset();
});

test("audit persistence failure is propagated as a typed failure", async () => {
    wixDataMock._reset();
    wixDataMock._insertErrors.set("ControlOperativo", new Error("synthetic CMS failure"));
    await assert.rejects(
        () => auditModule.logAuditEvent(
            "QA_AUDIT_PERSISTENCE_FAILURE",
            "INFO",
            "synthetic audit",
            { count: 1 },
            "trace-audit-failure",
        ),
        (error) => error?.code === "AUDIT_PERSISTENCE_FAILED",
    );
    wixDataMock._reset();
});
