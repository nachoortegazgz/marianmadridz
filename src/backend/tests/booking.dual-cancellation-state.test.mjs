import test from "node:test";
import assert from "node:assert/strict";
import { assessDualCancellationState } from "../booking/dualCancellationState.js";

test("dual cancellation state accepts two active native bookings with matching CMS projections", () => {
    const result = assessDualCancellationState({
        f1NativeStatus: "CONFIRMED",
        f2NativeStatus: "CONFIRMED",
        f1ProjectionStatus: "CONFIRMED",
        f2ProjectionStatus: "CREATED",
    });
    assert.equal(result.verified, true);
    assert.equal(result.consistent, true);
});

test("dual cancellation state accepts both phases canceled and projected canceled", () => {
    const result = assessDualCancellationState({
        f1NativeStatus: "CANCELED",
        f2NativeStatus: "CANCELLED",
        f1ProjectionStatus: "CANCELED",
        f2ProjectionStatus: "CANCELED",
    });
    assert.equal(result.verified, true);
    assert.equal(result.consistent, true);
});

test("dual cancellation state rejects a canceled F1 with an active F2", () => {
    const result = assessDualCancellationState({
        f1NativeStatus: "CANCELED",
        f2NativeStatus: "CONFIRMED",
        f1ProjectionStatus: "CANCELED",
        f2ProjectionStatus: "CONFIRMED",
    });
    assert.equal(result.verified, true);
    assert.equal(result.consistent, false);
});

test("dual cancellation state rejects stale CMS cancellation projection", () => {
    const result = assessDualCancellationState({
        f1NativeStatus: "CANCELED",
        f2NativeStatus: "CANCELED",
        f1ProjectionStatus: "CONFIRMED",
        f2ProjectionStatus: "CANCELED",
    });
    assert.equal(result.verified, true);
    assert.equal(result.consistent, false);
});

test("dual cancellation state fails closed when any native or CMS status is missing", () => {
    const result = assessDualCancellationState({
        f1NativeStatus: "CANCELED",
        f2NativeStatus: "",
        f1ProjectionStatus: "CANCELED",
        f2ProjectionStatus: "CONFIRMED",
    });
    assert.equal(result.verified, false);
    assert.equal(result.consistent, false);
});
