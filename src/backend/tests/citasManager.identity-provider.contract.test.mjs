import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { mocks } from "./loader.mjs";
import { getBookingMemberProfile } from "backend/citasManager.web";

test("CITAS-IDENTITY-01 member provider outages are not reported as AUTH_REQUIRED", async () => {
    mocks.members._error = new Error("Members provider unavailable");
    try {
        const response = await getBookingMemberProfile();
        assert.equal(response.status, "ERROR");
        assert.equal(response.error.code, "MEMBER_IDENTITY_PROVIDER_UNAVAILABLE");
    } finally {
        delete mocks.members._error;
        mocks.members._current = null;
    }
});

test("CITAS-IDENTITY-02 staff provider errors are not swallowed during admin ownership checks", async () => {
    const source = await readFile(new URL("../citasManager.web.js", import.meta.url), "utf8");
    const start = source.indexOf("async function _getStaffAccess(");
    const end = source.indexOf("function _validateProcessBookingPayload", start);
    assert.ok(start >= 0 && end > start);
    const staffLookup = source.slice(start, end);
    assert.doesNotMatch(staffLookup, /catch\s*\(/);

    const ownerStart = source.indexOf("async function _assertBookingOwner(");
    const ownerEnd = source.indexOf("// BOOKING LOOKUP", ownerStart);
    const ownership = source.slice(ownerStart, ownerEnd);
    assert.ok(ownership.indexOf("MEMBER_ID_MATCH") < ownership.indexOf("_getStaffAccess("));
});


test("CITAS-IDENTITY-03 confirmPayment resolves the session member before rate limiting", async () => {
    const source = await readFile(new URL("../citasManager.web.js", import.meta.url), "utf8");
    const start = source.indexOf("export const confirmPayment");
    const end = source.indexOf("export const rescheduleDualBookings", start);
    assert.ok(start >= 0 && end > start);
    const handler = source.slice(start, end);

    const memberResolution = handler.indexOf("const sessionMember = await _getCurrentMemberInfo()");
    const memberIdResolution = handler.indexOf("const sessionMemberId = _getMemberId(sessionMember)");
    const rateLimit = handler.indexOf("_rateLimitOrThrow(");
    assert.ok(memberResolution >= 0 && memberResolution < memberIdResolution);
    assert.ok(memberIdResolution < rateLimit, "identity must be resolved before consuming the rate-limit bucket");
    assert.match(handler, /"citasManager\.confirmPayment",\s*sessionMemberId/);
    assert.match(handler, /_assertBookingOwner\(cita, traceId, sessionMember\)/);
    assert.doesNotMatch(handler, /_safeTrim\(payload\?\.orderId\)\s*\|\|\s*"anon"/);
});
