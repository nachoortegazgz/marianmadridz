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

    assert.match(bookingCore, /error:\s*_toPublicError\(\s*error,\s*ERROR_CODES\.UNKNOWN_ERROR\)/);
    assert.match(citasManager, /_toPublicError\(\s*sagaResult\.error,\s*"BOOKING_CREATION_FAILED"\)/);
    assert.match(citasManager, /_toPublicError\(\s*error,\s*"CONFIRM_PAY_FAIL"\)/);
    const confirmPayment = citasManager.slice(citasManager.indexOf("export const confirmPayment"));
    assert.match(confirmPayment, /error:\s*\{\s*\.\.\._toPublicError\(\s*error,\s*"CONFIRM_PAY_FAIL"\)/);

    assert.match(security, /_toPublicError\(\s*error,\s*fallbackCode/);
    assert.doesNotMatch(security, /error\?\.message\s*\|\|/);

    assert.match(horario, /_toPublicError\(\s*error,\s*"CLOCK_REGISTER_FAILED"\)/);
    assert.match(horario, /_toPublicError\(\s*error,\s*"CLOCK_ADJUST_FAILED"\)/);
    assert.doesNotMatch(horario, /message:\s*error\?\.message/);

    assert.match(reservas, /_toPublicError\(\s*e,\s*fallbackCode/);
    assert.doesNotMatch(reservas, /message:\s*e\?\.message/);
    assert.doesNotMatch(reservas, /message:\s*catalogErrorCode\s*\?/);
});
