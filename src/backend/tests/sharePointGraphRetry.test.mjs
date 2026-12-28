import test from "node:test";
import assert from "node:assert/strict";
import { fetchGraphWithRetry } from "../exports/sharePointGraphRetry.js";

const response = (status, retryAfter = null) => ({
    status,
    headers: { get: (name) => name === "Retry-After" ? retryAfter : null },
});

test("refreshes a Graph token once after 401", async () => {
    const calls = [];
    let token = "expired";
    const result = await fetchGraphWithRetry("https://graph.test/items", {}, {
        fetchFn: async (_url, options) => {
            calls.push(options.headers.Authorization);
            return response(calls.length === 1 ? 401 : 200);
        },
        getToken: async () => token,
        refreshToken: async () => { token = "fresh"; },
        sleepFn: async () => {},
    });
    assert.equal(result.status, 200);
    assert.deepEqual(calls, ["Bearer expired", "Bearer fresh"]);
});

test("honors bounded Retry-After for 429", async () => {
    const delays = [];
    let calls = 0;
    const result = await fetchGraphWithRetry("https://graph.test/items", {}, {
        fetchFn: async () => (++calls === 1 ? response(429, "3") : response(200)),
        getToken: async () => "token",
        sleepFn: async (ms) => delays.push(ms),
    });
    assert.equal(result.status, 200);
    assert.deepEqual(delays, [3000]);
});

test("returns long Graph 429 Retry-After without retrying inside a synchronous request", async () => {
    const delays = [];
    let calls = 0;
    const result = await fetchGraphWithRetry("https://graph.test/items", {}, {
        fetchFn: async () => (++calls === 1 ? response(429, "62") : response(200)),
        getToken: async () => "token",
        sleepFn: async (ms) => delays.push(ms),
        maxDelayMs: 8000,
    });
    assert.equal(result.status, 429);
    assert.equal(calls, 1);
    assert.deepEqual(delays, []);
});

test("backs off on 5xx and returns the final response at the attempt bound", async () => {
    const delays = [];
    let calls = 0;
    const result = await fetchGraphWithRetry("https://graph.test/items", {}, {
        maxAttempts: 3,
        fetchFn: async () => { calls++; return response(503); },
        getToken: async () => "token",
        sleepFn: async (ms) => delays.push(ms),
    });
    assert.equal(result.status, 503);
    assert.equal(calls, 3);
    assert.deepEqual(delays, [500, 1000]);
});

test("does not refresh a second 401", async () => {
    let refreshes = 0;
    const result = await fetchGraphWithRetry("https://graph.test/items", {}, {
        fetchFn: async () => response(401),
        getToken: async () => "token",
        refreshToken: async () => { refreshes++; },
        sleepFn: async () => {},
    });
    assert.equal(result.status, 401);
    assert.equal(refreshes, 1);
});

test("classifies exhausted network errors as uncertain", async () => {
    await assert.rejects(
        fetchGraphWithRetry("https://graph.test/items", {}, {
            maxAttempts: 2,
            fetchFn: async () => { throw new Error("socket reset"); },
            getToken: async () => "token",
            sleepFn: async () => {},
        }),
        (error) => error.code === "GRAPH_DELIVERY_OUTCOME_UNCERTAIN"
    );
});
