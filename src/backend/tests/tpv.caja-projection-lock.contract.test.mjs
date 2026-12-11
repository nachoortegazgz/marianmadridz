import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const repositoryUrl = new URL("../tpv/tpvRepository.js", import.meta.url);
const backendErrorUrl = new URL("../tpv/tpvError.js", import.meta.url);
const publicControllerUrl = new URL("../../public/tpvPageController.js", import.meta.url);

test("CajaActual projection lock reports release failure and preserves a simultaneous operation failure", async () => {
    const [repository, backendErrors, publicController] = await Promise.all([
        readFile(repositoryUrl, "utf8"),
        readFile(backendErrorUrl, "utf8"),
        readFile(publicControllerUrl, "utf8"),
    ]);
    const start = repository.indexOf("async function withCajaActualProjectionLock(");
    const end = repository.indexOf("\nfunction _isDuplicateTpvKeyError", start);
    assert.ok(start >= 0 && end > start, "CajaActual projection lock implementation exists");
    const lock = repository.slice(start, end);

    assert.match(repository, /createTpvCajaProjectionLockReleaseError/);
    assert.match(lock, /let operationError = null/);
    assert.match(lock, /operationError = error/);
    assert.match(lock, /releaseResult = await releaseFiscalLedgerLock\(lock\)/);
    assert.match(lock, /releaseError = error/);
    assert.match(lock, /operationError,\s*releaseResult,\s*releaseError,\s*traceId/);
    assert.match(lock, /operationErrorCode: operationError\?\.code \|\| null/);
    assert.match(lock, /throw lockReleaseError/);

    for (const code of [
        "TPV_CASH_REGISTER_LOCK_RELEASE_FAILED",
        "TPV_CASH_REGISTER_OPERATION_AND_LOCK_RELEASE_FAILED",
    ]) {
        assert.match(backendErrors, new RegExp(code));
        assert.match(publicController, new RegExp(code));
    }
});
