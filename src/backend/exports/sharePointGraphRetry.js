/**
 * Bounded Microsoft Graph retry policy. Callers inject fetch/token refresh and
 * sleep so this policy is deterministic in offline tests.
 */
function retryAfterMs(response, now = Date.now()) {
    const value = response?.headers?.get?.("Retry-After");
    if (typeof value !== "string" || !value.trim()) return null;
    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(86400000, seconds * 1000);
    const date = Date.parse(value);
    return Number.isFinite(date) ? Math.min(86400000, Math.max(0, date - now)) : null;
}

export async function fetchGraphWithRetry(url, options = {}, {
    fetchFn,
    getToken,
    refreshToken,
    sleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    maxAttempts = 4,
    baseDelayMs = 500,
    maxDelayMs = 8000,
} = {}) {
    if (typeof fetchFn !== "function" || typeof getToken !== "function" ||
        typeof sleepFn !== "function" || !Number.isSafeInteger(maxAttempts) ||
        maxAttempts < 1 || maxAttempts > 6) {
        throw Object.assign(new Error("GRAPH_RETRY_CONFIGURATION_INVALID"), {
            code: "GRAPH_RETRY_CONFIGURATION_INVALID",
        });
    }
    let refreshed = false;
    let lastError;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const token = await getToken();
        let response;
        try {
            response = await fetchFn(url, {
                ...options,
                headers: { ...(options.headers || {}), Authorization: "Bearer " + token },
            });
        } catch (error) {
            lastError = error;
            if (attempt + 1 >= maxAttempts) {
                throw Object.assign(new Error("GRAPH_DELIVERY_OUTCOME_UNCERTAIN"), {
                    code: "GRAPH_DELIVERY_OUTCOME_UNCERTAIN",
                    cause: error,
                });
            }
        }
        if (response) {
            if (response.status === 401 && !refreshed && typeof refreshToken === "function") {
                refreshed = true;
                await refreshToken();
                continue;
            }
            if (response.status !== 429 && !(response.status >= 500 && response.status <= 599)) {
                return response;
            }
            if (attempt + 1 >= maxAttempts) return response;
            const serverDelay = response.status === 429 ? retryAfterMs(response) : null;
            const exponential = Math.min(maxDelayMs, baseDelayMs * (2 ** attempt));
            // Never shorten Graph's Retry-After and retry early. A long server
            // delay exceeds this synchronous Wix request's retry budget, so
            // return the 429 untouched for a higher-level deferred retry.
            if (serverDelay !== null && serverDelay > maxDelayMs) return response;
            await sleepFn(serverDelay === null ? exponential : serverDelay);
            continue;
        }
        if (attempt + 1 < maxAttempts) {
            await sleepFn(Math.min(maxDelayMs, baseDelayMs * (2 ** attempt)));
        }
    }
    throw Object.assign(new Error("GRAPH_DELIVERY_OUTCOME_UNCERTAIN"), {
        code: "GRAPH_DELIVERY_OUTCOME_UNCERTAIN",
        cause: lastError,
    });
}
