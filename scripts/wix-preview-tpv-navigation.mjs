export function hasPreviewCandidateLabel(diagnostics, label) {
    const expected = String(label || "").trim().toLowerCase();
    if (!expected || !Array.isArray(diagnostics?.frames)) return false;
    return diagnostics.frames.some((frame) =>
        Array.isArray(frame?.candidateLabels) &&
        frame.candidateLabels.some((value) => {
            const candidate = String(value || "").trim().toLowerCase();
            return candidate === expected ||
                (expected === "más..." && candidate === "más…");
        })
    );
}

export async function collectVisiblePreviewCandidateLabels(targetPage) {
    const candidates = [
        { label: "TPV", pattern: /^TPV$/i },
        { label: "Más...", pattern: /^Más(?:\.\.\.|…)?$/i },
        { label: "More...", pattern: /^More(?:\.\.\.|…)?$/i },
        { label: "Sign in", pattern: /^(?:sign in|log in|iniciar sesión|acceder)$/i },
    ];
    const roles = ["button", "link", "menuitem", "tab"];
    const visibleLabels = new Set();
    for (const frame of targetPage.frames()) {
        for (const role of roles) {
            for (const candidate of candidates) {
                try {
                    const locator = frame.getByRole(role, { name: candidate.pattern });
                    const count = await locator.count();
                    for (let index = 0; index < count; index += 1) {
                        if (await locator.nth(index).isVisible()) visibleLabels.add(candidate.label);
                    }
                } catch (_) {
                    // Preview frames can be detached or replaced while Wix hydrates navigation.
                }
            }
        }
    }
    return [...visibleLabels];
}

export async function navigateExternalPreviewToTpv({
    targetPage,
    clickPreviewText,
    waitForTpvFrame,
    onDirectLookupFailure = () => {},
    isDirectItemVisible = async () => false,
    directLookupTimeoutMs = 2500,
    frameTimeoutMs = 90000,
}) {
    try {
        await clickPreviewText(targetPage, /^TPV$/i, "TPV", directLookupTimeoutMs);
    } catch (error) {
        if (error?.code !== "WIX_PREVIEW_MENU_ITEM_NOT_FOUND" || error?.label !== "TPV") {
            throw error;
        }
        // A Preview snapshot can report TPV as a visible candidate while the
        // first semantic lookup races iframe hydration. Retry the direct item
        // before considering the secondary "Más..." navigation.
        if (await isDirectItemVisible(targetPage)) {
            try {
                await clickPreviewText(targetPage, /^TPV$/i, "TPV", Math.max(directLookupTimeoutMs, 10000));
            } catch (retryError) {
                if (retryError?.code !== "WIX_PREVIEW_MENU_ITEM_NOT_FOUND" || retryError?.label !== "TPV") {
                    throw retryError;
                }
                const visibleError = new Error("WIX_PREVIEW_MENU_ITEM_VISIBLE_NOT_ACTIONABLE: TPV is rendered but no actionable control was located.");
                visibleError.code = "WIX_PREVIEW_MENU_ITEM_VISIBLE_NOT_ACTIONABLE";
                visibleError.label = "TPV";
                visibleError.cause = retryError;
                throw visibleError;
            }
            return waitForTpvFrame(targetPage, frameTimeoutMs);
        }
        await onDirectLookupFailure(error);
        let openedMore = false;
        try {
            await clickPreviewText(targetPage, /^Más(?:\.\.\.|…)?$/i, "Más...");
            openedMore = true;
        } catch (fallbackError) {
            if (fallbackError?.code !== "WIX_PREVIEW_MENU_ITEM_NOT_FOUND" || fallbackError?.label !== "Más...") {
                throw fallbackError;
            }

            // Preview may hydrate the direct TPV item after the initial lookup.
            // Recheck the primary destination before surfacing a stale fallback failure.
            try {
                await clickPreviewText(targetPage, /^TPV$/i, "TPV");
            } catch (retryError) {
                if (retryError?.code === "WIX_PREVIEW_MENU_ITEM_NOT_FOUND" &&
                    retryError?.label === "TPV" &&
                    await isDirectItemVisible(targetPage)) {
                    const visibleError = new Error("WIX_PREVIEW_MENU_ITEM_VISIBLE_NOT_ACTIONABLE: TPV is rendered but no actionable control was located.");
                    visibleError.code = "WIX_PREVIEW_MENU_ITEM_VISIBLE_NOT_ACTIONABLE";
                    visibleError.label = "TPV";
                    visibleError.cause = retryError;
                    throw visibleError;
                }
                fallbackError.cause = retryError;
                throw fallbackError;
            }
        }
        if (openedMore) {
            await clickPreviewText(targetPage, /^TPV$/i, "TPV");
        }
    }
    return waitForTpvFrame(targetPage, frameTimeoutMs);
}

/**
 * Build the site-relative TPV URL without losing the Wix Test Site marker.
 * Published URLs intentionally receive no preview query parameters.
 */
export function buildTpvPageUrl({ tpvPagePath, startUrl, runtimeTarget }) {
    const url = new URL(tpvPagePath, startUrl);
    if (runtimeTarget === "preview" || runtimeTarget === "test-site") {
        url.searchParams.set("rc", "test-site");
    }
    return url;
}

/**
 * Reject an Editor Preview navigation that Wix redirects to sign-in.
 * URLs in diagnostics are reduced to origin + pathname to avoid leaking query tokens.
 */
export function assertPreviewContainerUrl(actualUrl, expectedUrl) {
    let actual;
    try {
        actual = new URL(actualUrl);
    } catch (_) {
        const error = new Error("WIX_PREVIEW_CONTAINER_URL_INVALID");
        error.code = "WIX_PREVIEW_CONTAINER_URL_INVALID";
        throw error;
    }

    if (actual.hostname.toLowerCase() === "users.wix.com" &&
        /^\/signin(?:\/|$)/i.test(actual.pathname)) {
        const error = new Error(
            "WIX_PREVIEW_AUTH_REQUIRED: Wix redirected the Editor Preview session to sign-in. " +
            "Refresh WIX_TPV_STORAGE_STATE_JSON with an authenticated Wix Editor session."
        );
        error.code = "WIX_PREVIEW_AUTH_REQUIRED";
        throw error;
    }

    if (actual.href !== expectedUrl) {
        const error = new Error(
            "WIX_PREVIEW_CONTAINER_URL_CHANGED: expected " +
            safePreviewUrl(expectedUrl) + ", received " + safePreviewUrl(actual.href)
        );
        error.code = "WIX_PREVIEW_CONTAINER_URL_CHANGED";
        throw error;
    }
    return true;
}

function safePreviewUrl(value) {
    try {
        const url = new URL(value);
        return url.origin + url.pathname;
    } catch (_) {
        return "INVALID_URL";
    }
}


export async function clickPreviewTextInFrames({ targetPage, pattern, label, timeoutMs = 30000, onNotFound = () => {} }) {
    const deadline = Date.now() + timeoutMs;
    const roles = ["button", "link", "menuitem", "tab"];
    while (Date.now() < deadline) {
        const visibleMatches = [];
        for (const candidate of targetPage.frames()) {
            for (const role of roles) {
                try {
                    const semantic = candidate.getByRole(role, { name: pattern });
                    const count = await semantic.count();
                    for (let index = 0; index < count; index += 1) {
                        const item = semantic.nth(index);
                        if (await item.isVisible()) visibleMatches.push(item);
                    }
                } catch (_) {
                    // Wix can replace frames during Preview hydration.
                }
            }
        }
        if (visibleMatches.length === 0) {
            for (const candidate of targetPage.frames()) {
                try {
                    const locator = candidate.getByText(pattern, { exact: true });
                    const count = await locator.count();
                    for (let index = 0; index < count; index += 1) {
                        const item = locator.nth(index);
                        if (await item.isVisible()) visibleMatches.push(item);
                    }
                } catch (_) {
                    // Cross-origin and detached frames may not expose text.
                }
            }
        }
        if (visibleMatches.length > 1) {
            const error = new Error("WIX_PREVIEW_MENU_ITEM_AMBIGUOUS: " + label);
            error.code = "WIX_PREVIEW_MENU_ITEM_AMBIGUOUS";
            error.label = label;
            throw error;
        }
        if (visibleMatches.length === 1) {
            try {
                await visibleMatches[0].click({ timeout: 5000 });
                return;
            } catch (cause) {
                const error = new Error("WIX_PREVIEW_MENU_ITEM_CLICK_FAILED: " + label + " — " + String(cause?.message || cause || "unknown"));
                error.code = "WIX_PREVIEW_MENU_ITEM_CLICK_FAILED";
                error.label = label;
                error.cause = cause;
                throw error;
            }
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
    }
    await onNotFound();
    const error = new Error("WIX_PREVIEW_MENU_ITEM_NOT_FOUND: " + label);
    error.code = "WIX_PREVIEW_MENU_ITEM_NOT_FOUND";
    error.label = label;
    throw error;
}
