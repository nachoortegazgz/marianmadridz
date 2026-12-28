import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function source(path) {
    return readFile(new URL(path, import.meta.url), "utf8");
}

test("public web-method error envelopes use the shared safe serializer", async () => {
    const [bookingCore, citasManager, security, horario, reservas] = await Promise.all([
        source("../booking/bookingCore.js"),
        source("../citasManager.web.js"),
        source("../security.web.js"),
        source("../horario.web.js"),
        source("../reservas.web.js"),
    ]);

    assert.match(bookingCore, /error:\s*_toPublicError\(/);
    assert.match(bookingCore, /ERROR_CODES\.UNKNOWN_ERROR/);

    const sagaErrorStart = citasManager.indexOf("const publicError = _toPublicError(");
    assert.ok(sagaErrorStart >= 0);
    const sagaErrorCall = citasManager.slice(sagaErrorStart, sagaErrorStart + 180);
    assert.match(sagaErrorCall, /sagaResult\.error/);
    assert.match(sagaErrorCall, /BOOKING_CREATION_FAILED/);

    const confirmPayment = citasManager.slice(citasManager.indexOf("export const confirmPayment"));
    assert.match(confirmPayment, /_toPublicError\(\s*error,\s*"CONFIRM_PAY_FAIL"/);

    assert.match(security, /function _handleSecurityError[\s\S]*?_toPublicError\(/);

    assert.match(horario, /_toPublicError\(\s*error,\s*"CLOCK_REGISTER_FAILED"/);
    assert.match(horario, /_toPublicError\(\s*error,\s*"CLOCK_ADJUST_FAILED"/);

    assert.match(reservas, /_toPublicError\(\s*e,\s*fallbackCode/);
    assert.match(reservas, /_toPublicError\(\s*serviceRes\?\.error,\s*catalogErrorCode/);
    assert.match(reservas, /_toPublicError\(\s*catalogErrorCode\s*\?\s*svcRes\?\.error\s*:\s*null,\s*catalogErrorCode\s*\|\|\s*"SERVICE_CONFIG_MISSING"/);
    assert.doesNotMatch(reservas, /message:\s*catalogErrorCode\s*\?\s*svcRes\.error\.message/);
});
