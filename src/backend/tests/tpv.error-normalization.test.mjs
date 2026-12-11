import test from "node:test";
import assert from "node:assert/strict";
import { normalizeTpvError } from "backend/tpv/tpvError";
import { createActionableError } from "backend/errors/actionableError";

test("TPV errors never expose raw provider messages or secrets", () => {
    const error = new Error("Authorization: Bearer secret-token; customer email person@example.test");
    error.code = "WIX_PROVIDER_FAILURE";
    const normalized = normalizeTpvError(error, "TPV_OPERATION_FAILED");

    assert.equal(normalized.code, "WIX_PROVIDER_FAILURE");
    assert.equal(normalized.technicalDetail, "WIX_PROVIDER_FAILURE");
    assert.doesNotMatch(JSON.stringify(normalized), /secret-token|person@example\.test|Authorization/);
});

test("actionable TPV errors expose public guidance but not technical detail", () => {
    const error = createActionableError({
        code: "TPV_FISCAL_CONFIG_INVALID",
        userMessage: "No se puede completar la operación.",
        technicalDetail: "private key=super-secret",
        remediation: ["Revisar la configuración fiscal."],
        contextSnapshot: { traceId: "trace-safe" },
    });
    const normalized = normalizeTpvError(error);

    assert.equal(normalized.code, "TPV_FISCAL_CONFIG_INVALID");
    assert.equal(normalized.technicalDetail, "TPV_FISCAL_CONFIG_INVALID");
    assert.deepEqual(normalized.remediation, ["Revisar la configuración fiscal."]);
    assert.doesNotMatch(JSON.stringify(normalized), /super-secret|private key/);
});

test("multi-tender batch rejection explains the supported sequential partial flow", () => {
    for (const code of ["TPV_PAYMENT_BATCH_UNSUPPORTED", "TPV_WRITE_V1_PAYMENT_BATCH_UNSUPPORTED"]) {
        const normalized = normalizeTpvError(Object.assign(new Error(code), { code }));
        assert.equal(
            normalized.userMessage,
            "Registra un único parcial por operación. Después podrás completar la misma venta con otro medio de pago."
        );
        assert.match(normalized.remediation.join(" "), /Registrar pago restante/);
    }
});

test("untrusted error strings cannot become public error codes", () => {
    const normalized = normalizeTpvError("password=secret-value", "TPV_OPERATION_FAILED");
    assert.equal(normalized.code, "TPV_OPERATION_FAILED");
    assert.equal(normalized.technicalDetail, "TPV_OPERATION_FAILED");
    assert.doesNotMatch(JSON.stringify(normalized), /secret-value|password/);
});


test("global ledger lock contention is retryable but lock release failures require reconciliation", () => {
    const busy = normalizeTpvError(Object.assign(
        new Error("TPV_LEDGER_SEQUENCE_IN_PROGRESS"),
        { code: "TPV_LEDGER_SEQUENCE_IN_PROGRESS" }
    ));
    assert.equal(busy.retryable, true);
    assert.equal(busy.requiresReconciliation, false);

    const uncertain = normalizeTpvError(Object.assign(
        new Error("TPV_LEDGER_SEQUENCE_LOCK_RELEASE_FAILED"),
        { code: "TPV_LEDGER_SEQUENCE_LOCK_RELEASE_FAILED" }
    ));
    assert.equal(uncertain.retryable, false);
    assert.equal(uncertain.requiresReconciliation, true);

    for (const code of [
        "TPV_CASH_REGISTER_LOCK_RELEASE_FAILED",
        "TPV_CASH_REGISTER_OPERATION_AND_LOCK_RELEASE_FAILED",
    ]) {
        const projectionLockError = normalizeTpvError(Object.assign(
            new Error(code),
            { code }
        ));
        assert.equal(projectionLockError.code, code);
        assert.equal(projectionLockError.retryable, false);
        assert.equal(projectionLockError.requiresReconciliation, true);
        assert.match(projectionLockError.remediation.join(" "), /CajaActual|traceId/);
        assert.doesNotMatch(JSON.stringify(projectionLockError), /provider payload|private data/);
    }
});
