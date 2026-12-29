import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash, randomUUID } from "node:crypto";
import { createQaRecordMarker } from "./qaRecordMarker.js";
import { readFile, writeFile } from "node:fs/promises";
import { validatePublishedSiteUrl, validateWixPreviewUrl, isAllowedPublishedSiteOrigin, isWixEditorPreviewUrl } from "./published-site-url-guard.mjs";
import { navigateExternalPreviewToTpv as navigatePreviewToTpv, buildTpvPageUrl } from "./wix-preview-tpv-navigation.mjs";

function safeUrl(value) {
    try {
        const url = new URL(value);
        return url.origin + url.pathname;
    } catch (_) {
        return null;
    }
}

const runtimeTarget = String(process.env.WIX_TPV_TARGET || "published").trim();
const baseURL = runtimeTarget === "preview" || runtimeTarget === "test-site"
    ? String(process.env.WIX_PREVIEW_URL || "").trim()
    : String(process.env.WIX_RUNTIME_URL || "").trim();
const statePath = process.env.WIX_STORAGE_STATE_PATH;
const nonStaffStatePath = String(process.env.WIX_TPV_NON_STAFF_STORAGE_STATE_PATH || "").trim();
const reportPath = process.env.WIX_TPV_E2E_REPORT;
const moduleRoot = process.env.PLAYWRIGHT_MODULE_ROOT;
const tpvPagePath = process.env.WIX_TPV_PAGE_PATH || "/tpv";
const executionMode = process.env.WIX_TPV_E2E_MODE || "read-only";
const writeMode = executionMode === "e2e";
const openingCashInput = process.env.WIX_TPV_OPENING_CASH;
const testCustomerName = String(process.env.WIX_QA_CUSTOMER_NAME || "").trim();
const testCustomerEmail = String(process.env.WIX_QA_CUSTOMER_EMAIL || "").trim();
const testCustomerPhone = String(process.env.WIX_QA_CUSTOMER_PHONE || "").trim();
const testCustomerConfirmed = process.env.WIX_TPV_TEST_CUSTOMER_CONFIRMED === "YES";
const automationsGuarded = process.env.WIX_TPV_AUTOMATIONS_GUARDED === "YES";
const noCustomerNotificationsConfirmed = process.env.WIX_TPV_NO_CUSTOMER_NOTIFICATIONS === "YES";
const fictitiousTransactionsConfirmed = process.env.WIX_TPV_FICTITIOUS_TRANSACTIONS === "YES";

function parseOpeningCash(value) {
    const normalized = String(value ?? "").trim().replace(",", ".");
    const match = normalized.match(/^(0|[1-9][0-9]*)(?:\.([0-9]{1,2}))?$/);
    if (!match) {
        throw new Error("WIX_TPV_OPENING_CASH must be a non-negative amount with at most two decimals and no thousands separator");
    }
    const openingCashMinor = Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
    if (!Number.isSafeInteger(openingCashMinor) || openingCashMinor < 0) {
        throw new Error("WIX_TPV_OPENING_CASH is outside the supported integer-cent range");
    }
    return {
        minor: openingCashMinor,
        display: match[1] + "," + (match[2] || "").padEnd(2, "0"),
    };
}

const openingCash = writeMode ? parseOpeningCash(openingCashInput) : null;
const openingCashMinor = openingCash?.minor ?? null;
const authRequired = executionMode !== "bridge-smoke";
const writeAuthorization = process.env.WIX_TPV_E2E_ALLOW_WRITES === "YES";
const qaSiteConfirmed = process.env.WIX_TPV_QA_SITE_CONFIRMED === "YES";
const cmsSandboxEnabledConfirmed = process.env.WIX_TPV_CMS_SANDBOX_CONFIRMED === "YES";
const wixAppLiveWritesAcknowledged = process.env.WIX_TPV_WIX_APP_LIVE_WRITES_ACKNOWLEDGED === "YES";
const externalEffectsGuarded = process.env.WIX_TPV_EXTERNAL_EFFECTS_GUARDED === "YES";
const qaWindowReserved = process.env.WIX_TPV_QA_WINDOW_RESERVED === "YES";
const executionId = randomUUID();
const commitSha = process.env.GITHUB_SHA || null;
const sourceMarker = createQaRecordMarker({
    idempotencyKey: executionId + ":run-annotation",
    occurredAt: new Date(),
});
let recordMarkerSequence = 0;
function createRecordMarker() {
    recordMarkerSequence += 1;
    return createQaRecordMarker({
        idempotencyKey: executionId + ":" + recordMarkerSequence,
        occurredAt: new Date(),
    });
}

assert.ok(baseURL && reportPath && moduleRoot, "Missing TPV E2E configuration");
assert.ok(["published", "preview", "test-site"].includes(runtimeTarget), "WIX_TPV_TARGET must be published, preview or test-site");
const configuredRuntimeUrl = runtimeTarget === "preview" || runtimeTarget === "test-site"
    ? validateWixPreviewUrl(baseURL)
    : validatePublishedSiteUrl(baseURL);
const testSiteTarget = runtimeTarget === "test-site" && configuredRuntimeUrl.hostname === "www.marianmadrid.es" && configuredRuntimeUrl.searchParams.getAll("rc").length === 1 && configuredRuntimeUrl.searchParams.get("rc") === "test-site";
assert.ok(runtimeTarget !== "test-site" || testSiteTarget, "WIX_TEST_SITE_TARGET_INVALID");
const editorPreviewTarget = runtimeTarget === "preview" && isWixEditorPreviewUrl(configuredRuntimeUrl.href);
assert.ok(["bridge-smoke", "read-only", "e2e"].includes(executionMode), "WIX_TPV_E2E_MODE must be bridge-smoke, read-only or e2e");
assert.ok(!writeMode || runtimeTarget === "preview", "TPV_TEST_SITE_TARGET_IS_READ_ONLY");
assert.ok(!writeMode || editorPreviewTarget, "TPV_TEST_SITE_SHARED_CMS_IS_READ_ONLY_ONLY");
assert.ok(!authRequired || statePath, "Authenticated published-site TPV E2E requires WIX_STORAGE_STATE_PATH");
if (writeMode) {
    assert.ok(openingCash, "Operational write modes require an explicit WIX_TPV_OPENING_CASH amount");
    assert.match(String(commitSha || ""), /^[a-f0-9]{40}$/i, "E2E writes require an immutable GITHUB_SHA for QA evidence");
    assert.ok(writeAuthorization, "E2E writes require WIX_TPV_E2E_ALLOW_WRITES=YES");
    assert.ok(qaSiteConfirmed, "E2E writes require WIX_TPV_QA_SITE_CONFIRMED=YES for the designated QA Editor Preview");
    assert.ok(cmsSandboxEnabledConfirmed, "E2E writes require explicit confirmation that CMS Sandbox is ON in Wix Advanced Settings");
    assert.ok(wixAppLiveWritesAcknowledged, "E2E writes require explicit acknowledgement that Wix App collections remain LIVE and may affect the published site");
    assert.ok(qaWindowReserved, "E2E writes require WIX_TPV_QA_WINDOW_RESERVED=YES after reserving the cashier for QA and preventing concurrent live operations");
    assert.ok(externalEffectsGuarded, "E2E writes require WIX_TPV_EXTERNAL_EFFECTS_GUARDED=YES after guarding real charges, notifications and AEAT");
    assert.ok(automationsGuarded, "E2E writes require WIX_TPV_AUTOMATIONS_GUARDED=YES after auditing and disabling or scoping every relevant Wix Automation");
    assert.ok(noCustomerNotificationsConfirmed, "E2E writes require WIX_TPV_NO_CUSTOMER_NOTIFICATIONS=YES after verifying native Wix and app notifications are disabled or scoped to the QA identity; this flag does not disable notifications");
    assert.ok(fictitiousTransactionsConfirmed, "E2E writes require WIX_TPV_FICTITIOUS_TRANSACTIONS=YES");
    if (executionMode === "e2e") {
        assert.ok(testCustomerName, "E2E writes require WIX_QA_CUSTOMER_NAME in private secrets");
        assert.ok(testCustomerEmail, "E2E writes require WIX_QA_CUSTOMER_EMAIL in private secrets");
        assert.ok(testCustomerPhone, "E2E writes require WIX_QA_CUSTOMER_PHONE in GitHub Actions secrets");
        assert.ok(testCustomerConfirmed, "E2E writes require explicit confirmation of the designated QA customer");
    }
}
assert.ok(tpvPagePath.startsWith("/") && !tpvPagePath.startsWith("//"), "TPV page path must be site-relative");

const storageState = authRequired ? JSON.parse(await readFile(statePath, "utf8")) : null;
const nonStaffStorageState = nonStaffStatePath
    ? JSON.parse(await readFile(nonStaffStatePath, "utf8"))
    : null;
if (nonStaffStatePath) {
    assert.equal(executionMode, "read-only", "QA001_REQUIRES_READ_ONLY_MODE");
    assert.ok(nonStaffStorageState && typeof nonStaffStorageState === "object" &&
        !Array.isArray(nonStaffStorageState), "QA001_NON_STAFF_STORAGE_STATE_INVALID");
    assert.ok(Array.isArray(nonStaffStorageState.cookies) &&
        Array.isArray(nonStaffStorageState.origins), "QA001_NON_STAFF_STORAGE_STATE_INVALID");
}
if (authRequired) {
    assert.ok(Array.isArray(storageState.cookies) && Array.isArray(storageState.origins), "Invalid Playwright storageState");
}
const storageStateSummary = authRequired ? {
    cookieCount: storageState.cookies.length,
    cookieDomainCounts: Object.fromEntries(
        [...new Set(storageState.cookies.map((cookie) => String(cookie.domain || "").replace(/^\\./, "")))]
            .filter(Boolean)
            .sort()
            .map((domain) => [domain, storageState.cookies.filter((cookie) =>
                String(cookie.domain || "").replace(/^\\./, "") === domain).length])
    ),
    originCount: storageState.origins.length,
    origins: storageState.origins.map((entry) => {
        try { return new URL(entry.origin).origin; } catch (_) { return "INVALID_ORIGIN"; }
    }).sort(),
    expiredCookieCount: storageState.cookies.filter((cookie) =>
        Number(cookie.expires) > 0 && Number(cookie.expires) <= Date.now() / 1000).length,
} : null;

const require = createRequire(moduleRoot + "/@playwright/test/index.js");
const { chromium } = require("playwright");

let runtimeOrigin = null;

const report = {
    result: "FAIL",
    environment: runtimeTarget === "test-site" ? "WIX_TEST_SITE_READ_ONLY" : runtimeTarget === "preview" ? "WIX_EDITOR_PREVIEW" : "WIX_PUBLISHED_SITE",
    qaEnvironmentClassification: runtimeTarget === "test-site" ? "WIX_TEST_SITE_READ_ONLY" : runtimeTarget === "preview"
        ? "WIX_EDITOR_PREVIEW"
        : qaSiteConfirmed ? "OWNER_CONFIRMED_SYNTHETIC_QA_ON_PUBLISHED_SITE" : "PUBLISHED_SITE_QA_NOT_CONFIRMED",
    dataEnvironment: runtimeTarget === "test-site" ? "WIX_TEST_SITE_SHARED_CMS_WITH_PUBLISHED_READ_ONLY" : runtimeTarget === "preview"
        ? (cmsSandboxEnabledConfirmed ? "WIX_EDITOR_PREVIEW_SANDBOX_NATIVE_CMS_OWNER_ATTESTED" : "WIX_EDITOR_PREVIEW_NATIVE_CMS_SANDBOX_UNVERIFIED")
        : qaSiteConfirmed ? "PUBLISHED_SITE_SYNTHETIC_QA" : "PUBLISHED_SITE_QA_NOT_CONFIRMED",
    cmsDataPlane: runtimeTarget === "test-site" ? "WIX_TEST_SITE_SHARED_CMS_WITH_PUBLISHED_READ_ONLY" : runtimeTarget === "preview"
        ? (cmsSandboxEnabledConfirmed ? "WIX_EDITOR_PREVIEW_SANDBOX_NATIVE_CMS_OWNER_ATTESTED" : "WIX_EDITOR_PREVIEW_NATIVE_CMS_SANDBOX_UNVERIFIED")
        : qaSiteConfirmed ? "OWNER_CONFIRMED_SYNTHETIC_QA_ON_SITE_CMS" : "SITE_CMS_NOT_OWNER_CONFIRMED",
    siteHost: null,
    executionMode,
    readOnly: !writeMode,
    qaSiteConfirmed,
    cmsSandboxEnabledConfirmed,
    cmsSandboxEnabledRuntimeVerified: false,
    wixAppLiveWritesAcknowledged,
    wixAppDataEnvironment: runtimeTarget === "preview" || runtimeTarget === "test-site" ? "LIVE_SHARED_WITH_PUBLISHED_SITE" : "LIVE",
    wixAppCollectionsSandboxed: false,
    wixAppWritesMayAffectPublishedSite: writeMode && runtimeTarget === "preview",
    externalEffectsGuarded,
    automationsGuarded,
    noCustomerNotificationsConfirmed,
    qaWindowReserved,
    fictitiousTransactionsConfirmed,
    testCustomer: null,
    safeExecutionTrace: { markerFormat: "PRUEBA-AAAAMMDD-XXXXXXX", writesEnabled: writeMode },
    executionTraces: { collection: "TrazabilidadEjecuciones", marker: sourceMarker, executionId, records: [] },
    writeAuthorizationGate: writeMode && writeAuthorization && qaSiteConfirmed && cmsSandboxEnabledConfirmed && wixAppLiveWritesAcknowledged && qaWindowReserved && externalEffectsGuarded &&
        automationsGuarded && noCustomerNotificationsConfirmed && fictitiousTransactionsConfirmed &&
        (executionMode !== "e2e" || testCustomerConfirmed),
    openingCashMinor,
    executionId,
    commitSha,
    runtimeTarget: runtimeTarget === "test-site" ? "WIX_TEST_SITE" : runtimeTarget === "preview" ? "WIX_EDITOR_PREVIEW" : "PUBLISHED_SITE",
    recordMarkerFormat: "PRUEBA-AAAAMMDD-XXXXXXX",
    runtimeHttpStatus: null,
    tpvPageHttpStatus: null,
    tpvPageIdentity: "NOT_VERIFIED",
    runtimeHost: null,
    tpvPageHost: null,
    authenticatedBrowser: false,
    browserAuthenticationDiagnostics: {
        storageState: storageStateSummary,
        established: false,
        reason: "NOT_CHECKED",
    },
    operationalWritesAuthorized: false,
    businessWebMethodsInvoked: 0,
    paymentsInvoked: false,
    externalPaymentsInvoked: 0,
    manualOfflinePaymentsInvoked: 0,
    concurrentIdempotency: { tested: false },
    manualCashRefundInvoked: false,
    refundsInvoked: false,
    ticketZInvoked: false,
    hardwareInvoked: false,
    sessionId: null,
    operations: [],
    qa001: { executed: false, passed: false, outcome: "NOT_CONFIGURED" },
    postChecks: null,
    timestamp: new Date().toISOString(),
};

let browser;
let page;
let frame;
let ownedSessionId = null;
let phase = "bootstrap";

async function persistReport() {
    report.timestamp = new Date().toISOString();
    await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n");
}

function redact(value) {
    if (Array.isArray(value)) return value.map(redact);
    if (!value || typeof value !== "object") return value;
    const result = {};
    for (const [key, nested] of Object.entries(value)) {
        if (/^(operatorId|actorId|authenticatedOperatorId|authenticatedActorId|authenticatedDisplayName|operatorDisplayName|operatorResourceId|memberId|identityId|contactId|customerContactId|displayName|firstName|lastName|customerName|email|emailHint|phone|phoneHint|token|cookie|secret)$/i.test(key)) continue;
        result[key] = redact(nested);
    }
    return result;
}

function recordOperation(name, envelope, messageId = null) {
    report.businessWebMethodsInvoked += 1;
    const operation = {
        name,
        transport: "Velo webMethod via Wix HTML Component bridge",
        httpStatus: null,
        messageId,
        applicationStatus: envelope?.status || "UNKNOWN",
        traceId: envelope?.traceId || null,
        response: redact(envelope),
    };
    report.operations.push(operation);
    return persistReport();
}

function assertSuccess(envelope, name) {
    if (envelope?.status !== "SUCCESS") {
        const code = envelope?.error?.code || envelope?.reason || "TPV_WEBMETHOD_FAILED";
        const error = new Error(name + " failed: " + code);
        error.code = code;
        error.response = redact(envelope);
        throw error;
    }
    return envelope.data ?? envelope;
}

async function persistExecutionTrace(status, evidenceJson) {
    if (!writeMode) return null;
    assert.ok(frame, "EXECUTION_TRACE_RUNTIME_FRAME_UNAVAILABLE");
    assert.match(String(commitSha || ""), /^[a-f0-9]{40}$/i, "EXECUTION_TRACE_COMMIT_SHA_REQUIRED");
    const envelope = await invokeWidget(frame, "EXECUTION_TRACE_CREATE", {
        executionId,
        scenarioId: "TPV-E2E-RUN",
        sourceMarker: sourceMarker,
        status,
        commitSha,
        executionType: "TPV_E2E",
        traceId: "execution-trace:" + executionId,
        evidenceJson,
    });
    const result = assertSuccess(envelope, "EXECUTION_TRACE_CREATE_" + status);
    assert.equal(result.status, "OK", "EXECUTION_TRACE_WRITER_DID_NOT_CONFIRM_PERSISTENCE");
    assert.ok(result.trace && result.trace.sourceMarker === sourceMarker,
        "EXECUTION_TRACE_READBACK_PROJECTION_MISSING");
    report.executionTraces.records.push({
        status,
        marker: sourceMarker,
        executionId,
        idempotent: result.idempotent === true,
        occurredAt: result.trace.occurredAt,
    });
    await persistReport();
    return result;
}

function assertPending(envelope, name) {
    if (envelope?.status !== "PENDING" || envelope?.persisted !== true ||
        envelope?.orderPersisted !== true || !envelope?.orderId ||
        !envelope?.idempotencyKey || !Number.isFinite(Number(envelope?.totalVenta))) {
        const code = envelope?.error?.code || envelope?.reason || "TPV_PENDING_SALE_NOT_PERSISTED";
        const error = new Error(name + " did not persist a pending sale: " + code);
        error.code = code;
        error.response = redact(envelope);
        throw error;
    }
    return envelope;
}

function assertPersistedPaymentOutcome(envelope, name, expectedStatus, expectedPendingMinor, expectedCount) {
    assert.ok(["PENDING", "SUCCESS"].includes(envelope?.status),
        name + " returned an unexpected envelope status: " + String(envelope?.status));
    const data = envelope?.data ?? envelope;
    assert.equal(data.persisted, true, name + " was not persisted");
    assert.equal(data.orderPersisted, true, name + " Wix order was not persisted");
    assert.equal(data.paymentPersisted, true, name + " Wix payment was not persisted");
    assert.equal(data.ledgerPersisted, true, name + " TPV ledger was not persisted");
    assert.equal(data.paymentStatus, expectedStatus);
    assert.equal(Number(data.pendingBalanceMinor), expectedPendingMinor);
    assert.equal(Array.isArray(data.paymentSelection) ? data.paymentSelection.length : -1, expectedCount);
    assert.equal(data.requiresReconciliation, false);
    return data;
}

async function previewNavigationSnapshot(targetPage) {
    const frames = await Promise.all(targetPage.frames().map(async (candidate) => {
        let candidateLabels = [];
        try {
            const bodyText = await candidate.locator("body").innerText({ timeout: 2000 });
            candidateLabels = [...new Set(bodyText.split(/\r?\n/)
                .map((value) => value.trim().replace(/\s+/g, " "))
                .filter((value) => value.length > 0 && value.length <= 40 &&
                    /^(?:más(?:\.{3}|…)?|more(?:\.{3}|…)?|tpv|log in|sign in|iniciar sesión|acceder)$/i.test(value)))]
                .slice(0, 20);
        } catch (_) {
            // Cross-origin or not-yet-hydrated frames may not expose readable text.
        }
        return {
            name: candidate.name() || null,
            url: safeUrl(candidate.url()),
            candidateLabels,
        };
    }));
    return {
        pageTitle: await targetPage.title().catch(() => null),
        pageUrl: safeUrl(targetPage.url()),
        frames,
    };
}

async function clickPreviewText(targetPage, pattern, label, timeoutMs = 30000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const visibleMatches = [];
        for (const candidate of targetPage.frames()) {
            try {
                // Prefer semantic controls; Wix Editor can expose menu items as
                // buttons/links whose accessible name is not a text-node locator.
                for (const role of ["button", "link"]) {
                    const semantic = candidate.getByRole(role, { name: pattern });
                    const count = await semantic.count();
                    for (let index = 0; index < count; index += 1) {
                        const item = semantic.nth(index);
                        if (await item.isVisible()) visibleMatches.push(item);
                    }
                }
            } catch (_) {
                // Wix can replace the menu frame while Preview hydrates.
            }
        }
        // Fall back to exact rendered text only when no semantic control matched.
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
                    // Wix can replace the menu frame while Preview hydrates.
                }
            }
        }
        if (visibleMatches.length > 1) {
            throw new Error("WIX_PREVIEW_MENU_ITEM_AMBIGUOUS: " + label);
        }
        if (visibleMatches.length === 1) {
            await visibleMatches[0].click({ timeout: 5000 });
            return;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
    }
    const diagnostics = await previewNavigationSnapshot(targetPage);
    report.previewNavigationFailure = { label, diagnostics };
    await persistReport();
    throw Object.assign(
        new Error("WIX_PREVIEW_MENU_ITEM_NOT_FOUND: " + label + " — " + JSON.stringify(diagnostics)),
        { code: "WIX_PREVIEW_MENU_ITEM_NOT_FOUND", label }
    );
}

async function navigateExternalPreviewToTpv(targetPage) {
    return navigatePreviewToTpv({
        targetPage,
        clickPreviewText,
        waitForTpvFrame,
        onDirectLookupFailure: async () => {
            report.previewNavigationFallback = {
                directTpvLookup: report.previewNavigationFailure || {
                    label: "TPV",
                    diagnostics: await previewNavigationSnapshot(targetPage),
                },
            };
            delete report.previewNavigationFailure;
            await persistReport();
        },
    });
}

async function resolveTpvParentOrigin(targetFrame) {
    const resolution = await targetFrame.evaluate(() => {
        const ancestors = Array.from(window.location.ancestorOrigins || []);
        const candidate = ancestors[0] && ancestors[0] !== "null" ? ancestors[0] : document.referrer;
        let immediateParentOrigin = null;
        let referrerOrigin = null;
        try { immediateParentOrigin = new URL(candidate).origin; } catch (_) { immediateParentOrigin = null; }
        try { referrerOrigin = document.referrer ? new URL(document.referrer).origin : null; } catch (_) { referrerOrigin = null; }
        return { ancestors, referrerOrigin, immediateParentOrigin };
    });
    const origin = resolution.immediateParentOrigin;
    report.parentOriginResolution = {
        ...resolution,
        resolvedOrigin: isAllowedPublishedSiteOrigin(origin) ? origin : null,
    };
    assert.ok(isAllowedPublishedSiteOrigin(origin), "TPV_PARENT_ORIGIN_NOT_ALLOWED: " + JSON.stringify(resolution));
    return origin;
}
async function waitForTpvFrame(targetPage, timeoutMs = 30000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        for (const candidate of targetPage.frames()) {
            try {
                if (await candidate.locator("#connLabel").count()) return candidate;
            } catch (_) {
                // A frame can be replaced while Wix hydrates the HTML Component.
            }
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
    }

    const iframeSummaries = await targetPage.locator("iframe").evaluateAll((elements) =>
        elements.map((element) => {
            let src = null;
            try {
                const url = new URL(element.src);
                src = url.origin + url.pathname;
            } catch (_) {
                src = null;
            }
            return {
                title: element.title || null,
                name: element.name || null,
                src,
                dataTestId: element.getAttribute("data-testid") || null,
            };
        })
    ).catch(() => []);
    const frameSummaries = await Promise.all(targetPage.frames().map(async (candidate) => ({
        url: safeUrl(candidate.url()),
        name: candidate.name() || null,
        hasConnLabel: await candidate.locator("#connLabel").count().catch(() => 0) > 0,
    })));
    const bodyDiagnostics = await targetPage.locator("body").evaluate((body) => {
        const text = body?.innerText || "";
        return {
            textLength: text.length,
            containsTpv: /tpv/i.test(text),
            looksLikeNotFound: /not found|no se encuentra|página no encontrada/i.test(text),
        };
    }).catch(() => ({ textLength: 0, containsTpv: false, looksLikeNotFound: false }));
    const browserCookies = await targetPage.context().cookies().catch(() => []);
    const browserCookieDomains = [...new Set(browserCookies
        .map((cookie) => String(cookie.domain || "").replace(/^\\./, ""))
        .filter(Boolean))].sort();
    const authenticationUi = await targetPage.locator("body").evaluate((body) => {
        const text = body?.innerText || "";
        return {
            passwordInputCount: document.querySelectorAll('input[type="password"]').length,
            loginFormCount: document.querySelectorAll('form[action*="login"], form[action*="signin"]').length,
            loginTextDetected: /log in|sign in|iniciar sesión|acceder a tu cuenta/i.test(text),
            bodyTextLength: text.length,
            htmlLength: document.documentElement?.outerHTML?.length || 0,
        };
    }).catch(() => null);
    report.browserAuthenticationDiagnostics = {
        storageState: storageStateSummary,
        runtimeCookieCount: browserCookies.length,
        runtimeCookieDomains: browserCookieDomains,
        authenticationUi,
        established: false,
        reason: "TPV_FRAME_NOT_FOUND_BEFORE_AUTHENTICATED_CONTEXT_HANDSHAKE",
    };
    report.widgetDiscovery = {
        pageTitle: await targetPage.title().catch(() => null),
        pageUrl: safeUrl(targetPage.url()),
        iframeCount: iframeSummaries.length,
        iframes: iframeSummaries,
        frames: frameSummaries,
        body: bodyDiagnostics,
    };
    throw Object.assign(new Error("TPV_WIDGET_FRAME_NOT_FOUND"), { code: "TPV_WIDGET_FRAME_NOT_FOUND" });
}

async function clearCapturedResponses(targetFrame) {
    await targetFrame.evaluate(() => { window.__tpvE2eResponses = []; });
}

async function waitForCapturedResponse(targetFrame, responseType, timeoutMs = 30000) {
    await targetFrame.waitForFunction(
        (type) => Array.isArray(window.__tpvE2eResponses) &&
            window.__tpvE2eResponses.some((item) => item.type === type),
        responseType,
        { timeout: timeoutMs }
    );
    const captured = await targetFrame.evaluate((type) =>
        window.__tpvE2eResponses.filter((item) => item.type === type), responseType);
    return captured[captured.length - 1];
}

async function invokeWidget(targetFrame, type, payload = {}, timeoutMs = 30000) {
    const messageId = "e2e-" + randomUUID().replace(/-/g, "");
    assert.ok(runtimeOrigin, "TPV_RUNTIME_ORIGIN_UNAVAILABLE: published-site origin was not resolved.");
    const originResolution = await targetFrame.evaluate(({ expectedParentOrigin }) => {
        const ancestorOrigins = Array.from(window.location.ancestorOrigins || []);
        const parentCandidate = ancestorOrigins[0] && ancestorOrigins[0] !== "null"
            ? ancestorOrigins[0]
            : document.referrer;
        const candidates = [...ancestorOrigins];
        if (document.referrer) candidates.push(document.referrer);
        const normalizedCandidates = candidates.flatMap((candidate) => {
            try {
                const origin = new URL(candidate).origin;
                return origin && origin !== "null" ? [origin] : [];
            } catch (_) {
                return [];
            }
        });
        let immediateParentOrigin = null;
        try {
            immediateParentOrigin = new URL(parentCandidate).origin;
        } catch (_) {
            immediateParentOrigin = null;
        }
        const resolvedOrigin = immediateParentOrigin === expectedParentOrigin
            ? immediateParentOrigin
            : null;
        return {
            candidates: [...new Set(normalizedCandidates)],
            immediateParentOrigin,
            expectedParentOrigin,
            resolvedOrigin,
            fallbackUsed: false,
        };
    }, { expectedParentOrigin: runtimeOrigin });

    report.parentOriginResolution = originResolution;
    const targetOrigin = originResolution.resolvedOrigin;
    assert.equal(targetOrigin, runtimeOrigin, "TPV_PARENT_ORIGIN_MISMATCH: parent origin must equal the validated published-site origin.");

    const envelope = await targetFrame.evaluate(({ type, payload, messageId, targetOrigin, timeoutMs }) =>
        new Promise((resolve, reject) => {
            let timer;
            const cleanup = () => {
                window.removeEventListener("message", handler);
                if (timer) clearTimeout(timer);
            };
            const handler = (event) => {
                if (event.source !== window.parent) return;
                if (event.origin && event.origin !== "null" && event.origin !== targetOrigin) return;
                const data = event.data || {};
                if (data.type !== type + "_RES" || data.messageId !== messageId) return;
                cleanup();
                resolve(data.payload || {});
            };
            window.addEventListener("message", handler);
            timer = setTimeout(() => {
                cleanup();
                reject(new Error(type + "_TIMEOUT"));
            }, timeoutMs);
            window.parent.postMessage({
                type,
                payload,
                messageId,
                version: 1,
            }, targetOrigin);
        }), { type, payload, messageId, targetOrigin, timeoutMs });

    await recordOperation(type, envelope, messageId);
    return envelope;
}

async function captureUiOperation(targetFrame, responseType, operationName) {
    const captured = await waitForCapturedResponse(targetFrame, responseType);
    await recordOperation(operationName, captured.payload, captured.messageId);
    return captured.payload;
}

function cashTotalFromMovements(items) {
    let totalMinor = 0;
    for (const item of items) {
        const amount = Number(item.amount);
        if (!Number.isFinite(amount)) throw new Error("TPV_MOVEMENT_AMOUNT_INVALID");
        const minor = Math.round(amount * 100);
        switch (String(item.movementType || "").toUpperCase()) {
            case "APERTURA":
            case "ENTRADA":
                totalMinor += minor;
                break;
            case "SALIDA":
            case "RETIRADA":
                totalMinor -= minor;
                break;
            case "ARQUEO_PARCIAL":
            case "CONTROL_X":
            case "CIERRE_Z":
            case "VENTA":
            case "DEVOLUCION":
            case "CIERRE":
                break;
            case "DEVOLUCION_EFECTIVO":
                // Correlated cash evidence; the negative COBRO tender already
                // subtracts the refund from the expected cash balance.
                break;
            case "COBRO":
                if (String(item.paymentMethod || "").toUpperCase() === "EFECTIVO") {
                    totalMinor += minor;
                }
                break;
            default:
                throw new Error("TPV_UNEXPECTED_MOVEMENT_TYPE:" + String(item.movementType || "UNKNOWN"));
        }
    }
    return totalMinor / 100;
}

const TPV_Z_PAYMENT_METHODS = Object.freeze([
    "EFECTIVO",
    "TARJETA",
    "BIZUM",
    "BONO",
    "TARJETA_REGALO",
    "OTROS",
]);

function countedByPaymentMethodFromMovements(items) {
    const totalsMinor = Object.fromEntries(TPV_Z_PAYMENT_METHODS.map((method) => [method, 0]));
    totalsMinor.EFECTIVO = Math.round(cashTotalFromMovements(items) * 100);
    for (const item of items) {
        if (String(item.movementType || "").toUpperCase() !== "COBRO") continue;
        const method = String(item.paymentMethod || "").toUpperCase();
        if (method === "EFECTIVO") continue;
        if (!Object.hasOwn(totalsMinor, method)) {
            throw new Error("TPV_UNEXPECTED_PAYMENT_METHOD:" + (method || "UNKNOWN"));
        }
        const amount = Number(item.amount);
        if (!Number.isFinite(amount)) throw new Error("TPV_PAYMENT_AMOUNT_INVALID");
        const minor = Math.round(amount * 100);
        if (!Number.isSafeInteger(minor) || !Number.isSafeInteger(totalsMinor[method] + minor)) {
            throw new Error("TPV_PAYMENT_TOTAL_INVALID:" + method);
        }
        totalsMinor[method] += minor;
    }
    return Object.fromEntries(TPV_Z_PAYMENT_METHODS.map((method) => [method, totalsMinor[method] / 100]));
}

async function inspectOwnedE2eSessionAfterFailure() {
    if (executionMode !== "e2e" || !ownedSessionId || !frame || report.ticketZInvoked === true) return;

    try {
        const stateEnvelope = await invokeWidget(frame, "CASHIER_STATE", {});
        const state = assertSuccess(stateEnvelope, "CASHIER_STATE_AFTER_FAILED_E2E_READ_ONLY");

        if (state.sessionId !== ownedSessionId) {
            report.cleanup = {
                attempted: true,
                readOnly: true,
                writerInvoked: false,
                closed: false,
                reason: "SESSION_NOT_OWNED",
                observedSessionId: state.sessionId || null,
                observedStatus: state.operationalStatus || null,
            };
            return;
        }

        if (state.operationalStatus === "CERRADA") {
            report.cleanup = {
                attempted: true,
                readOnly: true,
                writerInvoked: false,
                closed: true,
                reason: "SESSION_ALREADY_CLOSED",
                sessionId: ownedSessionId,
            };
            return;
        }

        report.cleanup = {
            attempted: true,
            readOnly: true,
            writerInvoked: false,
            closed: false,
            reason: state.closePending === true || state.operationalStatus === "CIERRE_PENDIENTE"
                ? "MANUAL_TICKET_Z_RECOUNT_REQUIRED"
                : "MANUAL_TICKET_Z_REQUIRED_AFTER_FAILED_E2E",
            sessionId: ownedSessionId,
            observedStatus: state.operationalStatus || null,
        };
    } catch (error) {
        report.cleanup = {
            attempted: true,
            readOnly: true,
            writerInvoked: false,
            closed: false,
            error: {
                code: error?.code || "FAILED_E2E_READ_ONLY_RECONCILIATION_FAILED",
                message: "READ_ONLY_SESSION_INSPECTION_FAILED",
            },
        };
    }
}

async function runQa001NonStaff(browserInstance) {
    if (!nonStaffStorageState) {
        report.qa001 = { executed: false, passed: false, outcome: "SKIPPED_NON_STAFF_STORAGE_STATE_NOT_CONFIGURED" };
        await persistReport();
        return;
    }
    assert.equal(executionMode, "read-only", "QA001_REQUIRES_READ_ONLY_MODE");
    const context = await browserInstance.newContext({ storageState: JSON.parse(JSON.stringify(nonStaffStorageState)) });
    try {
        await context.addInitScript(() => {
            window.__tpvE2eCaptureInstalled = true;
            window.__tpvE2eResponses = [];
            window.addEventListener("message", (event) => {
                if (event.source !== window.parent) return;
                const data = event.data || {};
                if (data.type === "MM_CONTEXT") { window.__tpvE2eContext = data.payload || {}; return; }
                if (typeof data.type === "string" && data.type.endsWith("_RES")) {
                    window.__tpvE2eResponses.push({ type: data.type, messageId: data.messageId || null, payload: data.payload || {} });
                }
            });
        });
        const qaPage = await context.newPage();
        const response = await qaPage.goto(configuredRuntimeUrl.href, { waitUntil: "commit", timeout: 90000 });
        const status = response?.status() ?? null;
        const bodyText = await qaPage.locator("body").innerText().catch(() => "");
        const denialText = /access denied|forbidden|not authorized|no autorizado|acceso denegado|no tienes permiso|sin permisos|inicia sesión para acceder|members only|members-only|page is restricted|restricted page|solo miembros|solo para miembros|página restringida/i.test(bodyText);
        if (status === 401 || status === 403 || denialText) {
            report.qa001 = { executed: true, passed: false, outcome: "NATIVE_VISIBILITY_BLOCKED_BACKEND_NOT_EXERCISED", httpStatus: status, denialTextDetected: denialText };
            await persistReport();
            return;
        }
        assert.ok(response && status >= 200 && status < 400, "QA001_PREVIEW_CONTAINER_HTTP_" + String(status));
        const qaFrame = await navigateExternalPreviewToTpv(qaPage);
        const qaParentOrigin = await resolveTpvParentOrigin(qaFrame);
        assert.equal(qaParentOrigin, runtimeOrigin, "QA001_TPV_PARENT_ORIGIN_MISMATCH");
        await qaFrame.waitForFunction(() => window.__tpvE2eContext && typeof window.__tpvE2eContext === "object", null, { timeout: 30000 });
        // MM_CONTEXT intentionally carries no authorization role. The Preview
        // Operator verifies this storage state's Wix Member/no-Bookings-Staff provenance.
        // The runner does not infer member identity from MM_CONTEXT or FORBIDDEN alone.
        const qaRuntimeContext = await qaFrame.evaluate(() => window.__tpvE2eContext || null);
        assert.ok(qaRuntimeContext && typeof qaRuntimeContext === "object", "QA001_MEMBER_CONTEXT_NOT_RESOLVED");
        const envelope = await invokeWidget(qaFrame, "CASHIER_STATE", {}, 20000);
        const serialized = JSON.stringify(envelope || {});
        const forbidden = (function containsForbiddenCode(value) {
            if (!value || typeof value !== "object") return false;
            if (value.code === "FORBIDDEN") return true;
            return Object.values(value).some(containsForbiddenCode);
        })(envelope);
        const requiresReconciliationFalse = (function containsFalseFlag(value) {
            if (!value || typeof value !== "object") return false;
            for (const [key, nested] of Object.entries(value)) {
                if (key === "requiresReconciliation" && nested === false) return true;
                if (containsFalseFlag(nested)) return true;
            }
            return false;
        })(envelope);
        assert.ok(forbidden, "QA001_NON_STAFF_BACKEND_DID_NOT_RETURN_FORBIDDEN");
        assert.ok(requiresReconciliationFalse, "QA001_FORBIDDEN_RESPONSE_MUST_SET_REQUIRES_RECONCILIATION_FALSE");
        report.qa001 = { executed: true, passed: true, outcome: "BACKEND_FORBIDDEN_NO_RECONCILIATION", httpStatus: status, readOnlyOperation: "CASHIER_STATE", forbidden: true, requiresReconciliation: false };
        await persistReport();
    } catch (error) {
        report.qa001 = { executed: true, passed: false, outcome: "FAILED", error: { code: error?.code || "QA001_FAILED", message: String(error?.message || error).slice(0, 500) } };
        await persistReport();
        throw error;
    } finally { await context.close(); }
}
async function run() {
    const startUrl = configuredRuntimeUrl;
    report.environment = runtimeTarget === "test-site" ? "WIX_TEST_SITE_READ_ONLY" : runtimeTarget === "preview"
        ? (editorPreviewTarget ? "WIX_EDITOR_PREVIEW" : "WIX_TEST_SITE_READ_ONLY")
        : "WIX_PUBLISHED_SITE";
    report.dataEnvironment = runtimeTarget === "test-site" ? "WIX_TEST_SITE_SHARED_CMS_WITH_PUBLISHED_READ_ONLY" : runtimeTarget === "preview"
        ? (editorPreviewTarget
            ? (cmsSandboxEnabledConfirmed ? "WIX_EDITOR_PREVIEW_SANDBOX_NATIVE_CMS_OWNER_ATTESTED" : "WIX_EDITOR_PREVIEW_NATIVE_CMS_SANDBOX_UNVERIFIED")
            : "WIX_TEST_SITE_SHARED_CMS_WITH_PUBLISHED_READ_ONLY")
        : qaSiteConfirmed ? "PUBLISHED_SITE_SYNTHETIC_QA" : "PUBLISHED_SITE_QA_NOT_CONFIRMED";
    report.cmsDataPlane = report.dataEnvironment;
    report.siteHost = startUrl.hostname;

    browser = await chromium.launch({
        ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
        headless: true,
    });
    const playwrightStorageState = storageState ? {
        ...storageState,
        origins: storageState.origins.map((origin) => Object.fromEntries(
            Object.entries(origin).filter(([key]) => key !== "indexedDB")
        )),
    } : null;
    const context = await browser.newContext({ ...(playwrightStorageState ? { storageState: playwrightStorageState } : {}) });
    await context.addInitScript(() => {
        if (window.__tpvE2eCaptureInstalled) return;
        window.__tpvE2eCaptureInstalled = true;
        window.__tpvE2eResponses = [];
        window.addEventListener("message", (event) => {
            if (event.source !== window.parent) return;
            const data = event.data || {};
            if (data.type === "MM_CONTEXT") { window.__tpvE2eContext = data.payload || {}; return; }
            if (typeof data.type !== "string" || !data.type.endsWith("_RES")) return;
            window.__tpvE2eResponses.push({ type: data.type, messageId: data.messageId || null, payload: data.payload || {} });
        });
    });
    page = await context.newPage();
    page.on("pageerror", (error) => {
        report.pageErrors = report.pageErrors || [];
        report.pageErrors.push(String(error?.message || error).slice(0, 500));
    });
    page.on("console", (message) => {
        if (message.type() !== "error") return;
        report.consoleErrors = report.consoleErrors || [];
        report.consoleErrors.push(message.text().slice(0, 500));
    });

    phase = "tpv-page-navigation";
    const containerResponse = await page.goto(startUrl.href, { waitUntil: "commit", timeout: 90000 });
    assert.ok(containerResponse, "Wix Preview container returned no main-document response");
    assert.ok(containerResponse.status() >= 200 && containerResponse.status() < 400, "WIX_PREVIEW_CONTAINER_HTTP_" + containerResponse.status());
    report.runtimeHttpStatus = containerResponse.status();
    report.tpvPageHttpStatus = containerResponse.status();

    if (runtimeTarget === "preview" && editorPreviewTarget) {
        const finalPreviewUrl = validateWixPreviewUrl(page.url());
        assert.equal(finalPreviewUrl.pathname, startUrl.pathname, "WIX_PREVIEW_CONTAINER_PATH_CHANGED");
        assert.equal(finalPreviewUrl.searchParams.get("metaSiteId"), startUrl.searchParams.get("metaSiteId"),
            "WIX_PREVIEW_CONTAINER_SITE_CHANGED");
        frame = await navigateExternalPreviewToTpv(page);
        report.previewNavigation = {
            topLevelUrl: finalPreviewUrl.origin + finalPreviewUrl.pathname,
            redirectedHost: finalPreviewUrl.hostname,
            topLevelUrlUnchanged: finalPreviewUrl.pathname === startUrl.pathname &&
                finalPreviewUrl.searchParams.get("metaSiteId") === startUrl.searchParams.get("metaSiteId"),
            frames: await Promise.all(page.frames().map(async (candidate) => {
                let url = null;
                try {
                    const parsed = new URL(candidate.url());
                    url = parsed.origin + parsed.pathname;
                } catch (_) { url = null; }
                return {
                    name: candidate.name() || null,
                    url,
                    hasConnLabel: await candidate.locator("#connLabel").count().catch(() => 0) > 0,
                };
            })),
        };
        runtimeOrigin = await resolveTpvParentOrigin(frame);
    } else if (runtimeTarget === "preview") {
        const tpvUrl = buildTpvPageUrl({ tpvPagePath, startUrl, runtimeTarget });
        const tpvResponse = await page.goto(tpvUrl.href, { waitUntil: "commit", timeout: 90000 });
        assert.ok(tpvResponse, "WIX_TEST_SITE_TPV_ROUTE_RETURNED_NO_RESPONSE");
        assert.ok(tpvResponse.status() >= 200 && tpvResponse.status() < 400,
            "WIX_TEST_SITE_TPV_HTTP_" + tpvResponse.status());
        const tpvFinalUrl = new URL(page.url());
        assert.equal(tpvFinalUrl.origin, startUrl.origin, "WIX_TEST_SITE_TPV_ORIGIN_CHANGED");
        assert.equal(tpvFinalUrl.searchParams.get("rc"), "test-site", "WIX_TEST_SITE_PREVIEW_MARKER_LOST");
        runtimeOrigin = tpvFinalUrl.origin;
        frame = await waitForTpvFrame(page);
    } else {
        const tpvUrl = buildTpvPageUrl({ tpvPagePath, startUrl, runtimeTarget });
        assert.equal(tpvUrl.origin, startUrl.origin, "TPV route must remain on the configured Wix origin");
        const tpvResponse = await page.goto(tpvUrl.href, { waitUntil: "commit", timeout: 90000 });
        assert.ok(tpvResponse, "TPV route returned no main-document response");
        assert.ok(tpvResponse.status() >= 200 && tpvResponse.status() < 400, "TPV HTTP " + tpvResponse.status());
        report.tpvPageHttpStatus = tpvResponse.status();
        const tpvFinalUrl = new URL(page.url());
        assert.ok(isAllowedPublishedSiteOrigin(tpvFinalUrl.origin), "TPV route redirected outside the approved Marian Madrid origin");
        if (runtimeTarget === "test-site") {
            assert.equal(tpvFinalUrl.searchParams.get("rc"), "test-site", "WIX_TEST_SITE_PREVIEW_MARKER_LOST_AFTER_REDIRECT");
        }
        runtimeOrigin = tpvFinalUrl.origin;
        frame = await waitForTpvFrame(page);
    }
    report.runtimeHost = runtimeOrigin ? new URL(runtimeOrigin).hostname : null;
    report.tpvPageHost = frame ? new URL(frame.url()).hostname : null;

    phase = "widget-handshake";
    await page.locator("body").waitFor({ state: "visible", timeout: 30000 });
    frame = await waitForTpvFrame(page);
    assert.equal(
        await frame.evaluate(() => window.__tpvE2eCaptureInstalled === true),
        true,
        "TPV_E2E_EARLY_MESSAGE_CAPTURE_NOT_INSTALLED"
    );
    if (executionMode === "bridge-smoke") {
        await frame.waitForFunction(
            () => window.__tpvE2eContext && typeof window.__tpvE2eContext === "object",
            null,
            { timeout: 45000 }
        );
    } else {
        await frame.waitForFunction(
            () => /Conectado/.test(document.querySelector("#connLabel")?.textContent || ""),
            null,
            { timeout: 90000 }
        );
        await frame.waitForFunction(
            () => window.__tpvE2eContext && typeof window.__tpvE2eContext === "object",
            null,
            { timeout: 15000 }
        );
    }
    report.tpvPageIdentity = "WIX_TPV_WIDGET";
    report.runtimeContext = await frame.evaluate(() => {
        const context = window.__tpvE2eContext || {};
        const data = context.data || {};
        return {
            status: context.status || null,
            role: data.role || null,
            protocolVersion: data.protocolVersion ?? null,
            currency: data.currency ?? null,
            timeZone: data.timeZone ?? null,
            permissionsStatus: data.permissionsStatus ?? null,
            operationalWritesAvailable: data.operationalWritesAvailable === true,
            operationalWritesUnavailableReason: data.operationalWritesUnavailableReason || null,
            capabilities: data.capabilities && typeof data.capabilities === "object"
                ? data.capabilities
                : {},
        };
    });
    if (executionMode === "bridge-smoke") {
        report.result = "PASS_BRIDGE_SMOKE";
        report.bridgeHandshake = {
            contextReceived: true,
            contextStatus: report.runtimeContext.status,
            protocolVersion: report.runtimeContext.protocolVersion,
            authenticatedRoleResolved: Boolean(report.runtimeContext.role),
        };
        report.readOnlyAssertions = {
            noBusinessWritesInvoked: report.businessWebMethodsInvoked === 0,
            noPaymentsInvoked: report.paymentsInvoked === false,
            noExternalPaymentsInvoked: report.externalPaymentsInvoked === 0,
            noRefundsInvoked: report.refundsInvoked === false,
            noTicketZInvoked: report.ticketZInvoked === false,
        };
        assert.ok(report.readOnlyAssertions.noBusinessWritesInvoked,
            "Bridge smoke unexpectedly invoked a business WebMethod");
        await persistReport();
        return;
    }
    assert.equal(report.runtimeContext.status, "SUCCESS", "TPV runtime context failed");
    assert.equal(report.runtimeContext.permissionsStatus, "SUCCESS", "TPV permissions could not be resolved");
    assert.ok(report.runtimeContext.role, "TPV role was not resolved");
    const connectionLabel = (await frame.locator("#connLabel").innerText()).trim();
    report.authenticatedBrowser = true;
    report.operationalWritesAuthorized = connectionLabel.includes("Operaciones autorizadas");
    report.connectionLabel = connectionLabel;
    if (writeMode) {
        assert.ok(report.operationalWritesAuthorized,
            "TPV is not authorized for operational writes: " + connectionLabel);
    }

    phase = "initial-cash-state";
    let stateEnvelope = await invokeWidget(frame, "CASHIER_STATE", {});
    let state = assertSuccess(stateEnvelope, "CASHIER_STATE");
    report.initialCashState = redact({
        status: state.status,
        operationalStatus: state.operationalStatus,
        canOpenSession: state.canOpenSession,
        sessionId: state.sessionId || null,
        expectedCash: state.expectedCash ?? null,
        projectionStatus: state.cajaActual?.projectionStatus || null,
    });
    if (writeMode) {
        await persistExecutionTrace("STARTED", {
            runtimeLayer: "E2E",
            cashSessionReadBack: true,
            tpvSaleReadBack: false,
            ledgerReadBack: false,
            recordCount: 0,
        });
    }
    report.uiCapabilities = await frame.evaluate(() => {
        const ids = ["openCash", "cashIn", "cashOut", "saveSale", "ticketX", "ticketZ", "refund"];
        return Object.fromEntries(ids.map((id) => {
            const element = document.getElementById(id);
            return [id, element ? {
                present: true,
                disabled: Boolean(element.disabled),
                visible: Boolean(element.getClientRects().length),
            } : { present: false }];
        }));
    });


    if (executionMode === "read-only") {
        // This path deliberately stops before SESSION_OPEN, movements, sales,
        // offline payments, refunds, Ticket X/Z or any other business mutation.
        if (state.sessionId) {
            const capabilities = report.runtimeContext.capabilities || {};
            if (capabilities.exportMovements === true) {
                phase = "read-only-ledger-query";
                const ledgerEnvelope = await invokeWidget(frame, "CASH_MOVEMENTS_EXPORT", {
                    sessionId: state.sessionId,
                    limit: 200,
                });
                const ledgerData = assertSuccess(ledgerEnvelope, "CASH_MOVEMENTS_EXPORT_READ_ONLY");
                report.readOnlyLedger = {
                    itemCount: Array.isArray(ledgerData.items) ? ledgerData.items.length : 0,
                    sessionId: state.sessionId,
                };
            } else {
                report.readOnlyLedger = { skipped: true, reason: "CAPABILITY_NOT_GRANTED" };
            }
            if (capabilities.readAudit === true) {
                phase = "read-only-audit-query";
                const auditEnvelope = await invokeWidget(frame, "AUDIT_LIST", {
                    sessionId: state.sessionId,
                    limit: 100,
                });
                const auditData = assertSuccess(auditEnvelope, "AUDIT_LIST_READ_ONLY");
                report.readOnlyAudit = {
                    itemCount: Array.isArray(auditData.items) ? auditData.items.length : 0,
                    sessionId: state.sessionId,
                };
            } else {
                report.readOnlyAudit = { skipped: true, reason: "CAPABILITY_NOT_GRANTED" };
            }
        }
        // QA-001 is a backend authorization proof, not a page-visibility smoke.
        // Require a separate non-staff MEMBER session and a real FORBIDDEN
        // response from the protected CASHIER_STATE WebMethod before passing.
        await runQa001NonStaff(browser);
        assert.equal(report.qa001.executed, true, "QA001_NOT_EXECUTED");
        assert.equal(report.qa001.passed, true, "QA001_BACKEND_FORBIDDEN_NOT_PROVEN");

        assert.equal(report.tpvPageIdentity, "WIX_TPV_WIDGET", "TPV_PAGE_NOT_RENDERED");
        report.result = "PASS";
        report.completedPhase = phase;
        const invokedMethods = report.operations.map((operation) => operation.name);
        const allowedReadOnlyMethods = new Set([
            "CASHIER_STATE",
            "CASH_MOVEMENTS_EXPORT",
            "AUDIT_LIST",
        ]);
        report.readOnlyAssertions = {
            handshakeConnected: true,
            runtimeContextResolved: report.runtimeContext.status === "SUCCESS",
            roleAndCapabilitiesResolved: Boolean(report.runtimeContext.role) &&
                report.runtimeContext.permissionsStatus === "SUCCESS",
            cashierStateRead: true,
            invokedMethods,
            noBusinessWritesInvoked: invokedMethods.every((name) => allowedReadOnlyMethods.has(name)),
            preexistingSessionUntouched: true,
        };
        assert.ok(report.readOnlyAssertions.noBusinessWritesInvoked,
            "Read-only mode invoked a non-read-only WebMethod");
        await persistReport();
        return;
    }

    let testCustomerContactId = null;
    if (executionMode === "e2e") {
        phase = "test-customer-resolution";
        const customerEnvelope = await invokeWidget(frame, "CUSTOMERS_SEARCH", {
            search: testCustomerName,
        });
        const customerData = assertSuccess(customerEnvelope, "CUSTOMERS_SEARCH_TEST_CUSTOMER");
        const normalizeName = (value) => String(value || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim()
            .replace(/\s+/g, " ")
            .toLocaleLowerCase("es");
        const matches = (Array.isArray(customerData.items) ? customerData.items : [])
            .filter((item) => normalizeName(item.displayName) === normalizeName(testCustomerName));
        assert.ok(matches.length > 0, "No Wix Contact matched the QA customer name");
        const emailAt = testCustomerEmail.lastIndexOf("@");
        assert.ok(emailAt > 0 && emailAt < testCustomerEmail.length - 1,
            "WIX_QA_CUSTOMER_EMAIL is not a valid email address");
        const expectedEmailHint = testCustomerEmail.slice(0, 1) + "•••@" + testCustomerEmail.slice(emailAt + 1);
        const phoneDigits = testCustomerPhone.replace(/\D/g, "");
        assert.ok(phoneDigits.length >= 4, "WIX_QA_CUSTOMER_PHONE must contain at least four digits");
        const expectedPhoneHint = "••••" + phoneDigits.slice(-4);
        const identityMatches = matches.filter((item) =>
            String(item.emailHint || "").toLocaleLowerCase("es") === expectedEmailHint.toLocaleLowerCase("es") &&
            item.phoneHint === expectedPhoneHint
        );
        assert.equal(identityMatches.length, 1,
            "E2E requires exactly one designated QA contact matching both private email and phone hints; found " + identityMatches.length);
        testCustomerContactId = String(identityMatches[0].identityId || "");
        assert.ok(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(testCustomerContactId),
            "QA Wix Contact ID is invalid");
        report.testCustomer = {
            label: "DESIGNATED_QA_CUSTOMER",
            contactIdSha256: createHash("sha256").update(testCustomerContactId).digest("hex"),
            contactResolved: true,
            selectedForAllSales: true,
            emailHintMatched: true,
            phoneHintMatched: true,
        };
    }

    // Preflight is read-only. Never close, alter, or adopt a session that
    // existed before this E2E run.
    if (state.operationalStatus === "ABIERTA") {
        report.result = "BLOCKED";
        report.blockReason = "PREEXISTING_OPEN_SESSION_NOT_TOUCHED";
        report.preexistingSessionId = state.sessionId || null;
        throw Object.assign(new Error("A cash session is already open; E2E will not close or modify it."), {
            code: report.blockReason,
        });
    }
    if (state.canOpenSession !== true) {
        report.result = "BLOCKED";
        report.blockReason = state.operationalStatus === "CERRADA"
            ? "SESSION_ALREADY_CLOSED_OR_NOT_REOPENABLE_TODAY"
            : "TPV_SESSION_OPEN_NOT_ALLOWED";
        throw Object.assign(new Error(report.blockReason), { code: report.blockReason });
    }

    phase = "session-open";
    await clearCapturedResponses(frame);
    await frame.locator("#openCash").click();
    await frame.locator("#openingCash").waitFor({ state: "visible", timeout: 15000 });
    await frame.locator("#openingCash").fill(openingCash.display);
    const openingMarker = createRecordMarker();
    const openingReason = withPruebaPrefix("APERTURA CONTROLADA " + executionId.slice(0, 8), openingMarker, "APERTURA CONTROLADA");
    report.openingMarker = openingMarker;
    await frame.locator("#openingReason").fill(openingReason);
    await frame.locator("#modalConfirm").click();

    const openEnvelope = await captureUiOperation(frame, "SESSION_OPEN_RES", "SESSION_OPEN");
    const openData = assertSuccess(openEnvelope, "SESSION_OPEN");
    const sessionId = String(openData.sessionId || "");
    assert.ok(sessionId, "SESSION_OPEN did not return sessionId");
    ownedSessionId = sessionId;
    report.sessionId = sessionId;
    assert.ok(openData.openingMovementId, "SESSION_OPEN did not return openingMovementId");
    assert.ok(openData.openingTransactionId, "SESSION_OPEN did not return openingTransactionId");
    assert.equal(openData.openingMovementId, openData.openingTransactionId,
        "Opening movement ID and transactionId differ");
    assert.equal(openData.persisted, true, "SESSION_OPEN did not confirm persistent read-back");
    assert.equal(Math.round(Number(openData.openingCash) * 100), openingCashMinor,
        "SESSION_OPEN persisted a different opening amount");
    report.sessionId = sessionId;
    report.openingMovementId = openData.openingMovementId;
    report.openingTransactionId = openData.openingTransactionId;

    await frame.locator("#modalConfirm").waitFor({ state: "visible", timeout: 15000 });
    await frame.waitForFunction(
        () => (document.querySelector("#modalConfirm")?.textContent || "").includes("Cerrar y continuar"),
        null,
        { timeout: 15000 }
    );
    await frame.locator("#modalConfirm").click();
    await frame.locator("#modalBackdrop").waitFor({ state: "hidden", timeout: 15000 });

    phase = "cash-movement";
    await clearCapturedResponses(frame);
    await frame.locator("#cashIn").click();
    await frame.locator("#movementAmount").waitFor({ state: "visible", timeout: 15000 });
    await frame.locator("#movementAmount").fill("1,00");
    const cashMovementMarker = createRecordMarker();
    await frame.locator("#movementConcept").fill(withPruebaPrefix("Entrada de efectivo E2E TPV", cashMovementMarker, "MOVIMIENTO CAJA"));
    report.cashMovementMarker = cashMovementMarker;
    await frame.locator("#modalConfirm").click();

    const cashEnvelope = await captureUiOperation(frame, "CASH_MOVEMENT_RES", "CASH_MOVEMENT");
    const cashData = assertSuccess(cashEnvelope, "CASH_MOVEMENT");
    assert.ok(cashData.movementId, "CASH_MOVEMENT did not return movementId");
    report.cashMovementId = cashData.movementId;

    phase = "ticket-x-after-cash-movement";
    const cashTicketEnvelope = await invokeWidget(frame, "TICKET_X", { sessionId });
    const cashTicketData = assertSuccess(cashTicketEnvelope, "TICKET_X");
    const cashTicketX = cashTicketData.ticketX || cashTicketData.data?.ticketX;
    assert.equal(cashTicketX?.ticketType, "TICKET_X");
    assert.equal(cashTicketX?.readOnly, true);
    assert.equal(cashTicketX?.closesSession, false);
    assert.equal(cashTicketX?.sessionId, sessionId);
    report.ticketXAfterCashMovement = { ticketType: cashTicketX.ticketType, expectedCash: cashTicketX.expectedCash };
    const stateAfterTicketX = assertSuccess(await invokeWidget(frame, "CASHIER_STATE", {}), "CASHIER_STATE_AFTER_TICKET_X");
    assert.equal(stateAfterTicketX.operationalStatus, "ABIERTA");
    assert.equal(stateAfterTicketX.sessionId, sessionId);
    assert.equal(Math.round(Number(stateAfterTicketX.expectedCash) * 100), openingCashMinor + 100);

    phase = "pending-sale";
    const catalogEnvelope = await invokeWidget(frame, "CATALOG_SERVICES", {});
    const catalogData = assertSuccess(catalogEnvelope, "CATALOG_SERVICES");
    const services = Array.isArray(catalogData.items) ? catalogData.items : [];
    const testService = services.find((item) =>
        item && item.tipoLinea === "SERVICIO" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(item.itemId || "")) &&
        Number.isFinite(Number(item.precioFijo)) && Number(item.precioFijo) > 0 &&
        String(item.moneda || "EUR").toUpperCase() === "EUR"
    );
    assert.ok(testService, "No fixed-price EUR service is available for the pending-sale E2E case");
    const saleIdempotencyKey = randomUUID();
    const pendingSaleMarker = createRecordMarker();
    const saleEnvelope = await invokeWidget(frame, "SALE_REGISTER", {
        sessionId,
        idempotencyKey: saleIdempotencyKey,
        recordMarker: pendingSaleMarker,
        contactId: testCustomerContactId,
        lineItems: [{ tipoLinea: "SERVICIO", itemId: testService.itemId, cantidad: 1 }],
        payments: [],
    });
    const pendingSale = assertPending(saleEnvelope, "SALE_REGISTER_PENDING");
    phase = "pending-sale-readback";
    const saleReadbackEnvelope = await invokeWidget(frame, "SALE_READBACK", {
        sessionId,
        idempotencyKey: saleIdempotencyKey,
    });
    const saleReadback = assertSuccess(saleReadbackEnvelope, "SALE_READBACK");
    assert.equal(saleReadback.recordPersisted, true);
    assert.equal(saleReadback.customerContactId, testCustomerContactId);
    assert.equal(saleReadback.orderId, pendingSale.orderId);
    assert.equal(saleReadback.status, "PENDING_PAYMENT");
    assert.equal(saleReadback.requiresReconciliation, false);
    assert.equal(saleReadback.order.externalOrderId, saleIdempotencyKey);
    assert.equal(saleReadback.order.status, "APPROVED");
    assert.equal(saleReadback.order.paymentStatus, "NOT_PAID");
    assert.equal(saleReadback.order.totalMinor, Math.round(Number(pendingSale.totalVenta) * 100));
    report.saleReadback = {
        orderId: saleReadback.orderId,
        status: saleReadback.status,
        requiresReconciliation: saleReadback.requiresReconciliation,
        wixOrderStatus: saleReadback.order.status,
        wixPaymentStatus: saleReadback.order.paymentStatus,
        totalMinor: saleReadback.order.totalMinor,
    };

    report.pendingSale = {
        recordMarker: pendingSaleMarker,
        executionId,
        idempotencyKey: pendingSale.idempotencyKey,
        orderId: pendingSale.orderId,
        orderPersisted: pendingSale.orderPersisted,
        paymentStatus: pendingSale.paymentStatus,
        totalVenta: pendingSale.totalVenta,
        medioPago: pendingSale.medioPago || null,
        persisted: pendingSale.persisted,
        replayed: pendingSale.replayed === true,
        auditPersisted: pendingSale.auditPersisted === true,
        serviceItemId: testService.itemId,
    };

    phase = "pending-sale-summary";
    const summaryEnvelope = await invokeWidget(frame, "SESSION_SUMMARY", { sessionId });
    const summary = assertSuccess(summaryEnvelope, "SESSION_SUMMARY_AFTER_PENDING_SALE");
    assert.equal(Number(summary.pendingSalesCount), 1);
    assert.equal(Math.round(Number(summary.pendingSalesGross) * 100),
        Math.round(Number(pendingSale.totalVenta) * 100));
    assert.equal(summary.reconciliationOk, true,
        "An unpaid commercial intent must remain separate from collected cash");

    phase = "sequential-partial-payments";
    report.paymentsInvoked = true;
    const partialSaleTotalMinor = Math.round(Number(pendingSale.totalVenta) * 100);
    const firstPartialMinor = Math.floor(partialSaleTotalMinor / 2);
    const secondPartialMinor = partialSaleTotalMinor - firstPartialMinor;
    assert.ok(firstPartialMinor > 0 && secondPartialMinor > 0,
        "The selected service total is too small for a two-part payment smoke test");
    const firstPartialIntentId = randomUUID();
    const firstPartialMarker = createRecordMarker();
    const firstPartialReference = withPruebaPrefix("E2E-PARTIAL-CARD-" + randomUUID().slice(0, 8).toUpperCase(), firstPartialMarker, "PAGO PARCIAL TARJETA");
    const firstPartialRequest = {
        sessionId,
        saleId: pendingSale.idempotencyKey,
        paymentIntentId: firstPartialIntentId,
        method: "TARJETA",
        amount: firstPartialMinor / 100,
        externalReference: firstPartialReference,
        externalPaymentConfirmed: true,
    };
    report.manualOfflinePaymentsInvoked += 2;
    const [firstPartialEnvelope, concurrentPartialEnvelope] = await Promise.all([
        invokeWidget(frame, "SALE_COLLECT_PAYMENT", firstPartialRequest),
        invokeWidget(frame, "SALE_COLLECT_PAYMENT", firstPartialRequest),
    ]);
    const firstPartial = assertPersistedPaymentOutcome(
        firstPartialEnvelope,
        "SALE_COLLECT_PAYMENT_CARD_PARTIAL",
        "PARTIALLY_PAID",
        secondPartialMinor,
        1
    );
    const concurrentPartial = assertPersistedPaymentOutcome(
        concurrentPartialEnvelope,
        "SALE_COLLECT_PAYMENT_CARD_CONCURRENT_REPLAY",
        "PARTIALLY_PAID",
        secondPartialMinor,
        1
    );
    assert.equal(concurrentPartial.orderId, firstPartial.orderId);
    assert.equal(concurrentPartial.paymentSelection[0].paymentId, firstPartial.paymentSelection[0].paymentId);
    assert.equal(concurrentPartial.paymentSelection[0].ledgerMovementId, firstPartial.paymentSelection[0].ledgerMovementId);
    report.concurrentIdempotency = {
        tested: true,
        operation: "SALE_COLLECT_PAYMENT",
        attempts: 2,
        samePaymentId: true,
        sameLedgerMovementId: true,
    };
    assert.equal(firstPartial.orderId, pendingSale.orderId);
    assert.equal(firstPartial.paymentSelection[0].medioPago, "TARJETA");
    assert.equal(firstPartial.paymentSelection[0].paymentIntentId, firstPartialIntentId);
    assert.equal(firstPartial.paymentSelection[0].confirmed, true);
    assert.ok(firstPartial.paymentSelection[0].paymentId);
    assert.ok(firstPartial.paymentSelection[0].ledgerMovementId);

    phase = "partial-payment-readback";
    const firstPartialReadbackEnvelope = await invokeWidget(frame, "SALE_READBACK", {
        sessionId,
        idempotencyKey: pendingSale.idempotencyKey,
    });
    const firstPartialReadback = assertSuccess(firstPartialReadbackEnvelope, "SALE_READBACK_AFTER_FIRST_PARTIAL");
    assert.equal(firstPartialReadback.orderId, pendingSale.orderId);
    assert.equal(firstPartialReadback.status, "PENDING_PAYMENT");
    assert.equal(firstPartialReadback.order.paymentStatus, "PARTIALLY_PAID");
    assert.equal(Number(firstPartialReadback.pendingBalanceMinor), secondPartialMinor);
    assert.equal(firstPartialReadback.paymentSelection.length, 1);

    phase = "partial-payment-idempotent-replay";
    const replayEnvelope = await invokeWidget(frame, "SALE_COLLECT_PAYMENT", {
        sessionId,
        saleId: pendingSale.idempotencyKey,
        paymentIntentId: firstPartialIntentId,
        method: "TARJETA",
        amount: firstPartialMinor / 100,
        externalReference: firstPartialReference,
        externalPaymentConfirmed: true,
    });
    const replay = assertPersistedPaymentOutcome(
        replayEnvelope,
        "SALE_COLLECT_PAYMENT_CARD_REPLAY",
        "PARTIALLY_PAID",
        secondPartialMinor,
        1
    );
    assert.equal(replay.orderId, pendingSale.orderId);
    assert.equal(replay.paymentSelection[0].paymentId, firstPartial.paymentSelection[0].paymentId);
    assert.equal(replay.paymentSelection[0].ledgerMovementId, firstPartial.paymentSelection[0].ledgerMovementId);

    phase = "partial-payment-final-bizum";
    const secondPartialIntentId = randomUUID();
    const secondPartialMarker = createRecordMarker();
    const secondPartialReference = withPruebaPrefix("E2E-PARTIAL-BIZUM-" + randomUUID().slice(0, 8).toUpperCase(), secondPartialMarker, "PAGO PARCIAL BIZUM");
    report.manualOfflinePaymentsInvoked += 1;
    const secondPartialEnvelope = await invokeWidget(frame, "SALE_COLLECT_PAYMENT", {
        sessionId,
        saleId: pendingSale.idempotencyKey,
        paymentIntentId: secondPartialIntentId,
        method: "BIZUM",
        amount: secondPartialMinor / 100,
        externalReference: secondPartialReference,
        externalPaymentConfirmed: true,
    });
    const completedPartialSale = assertSuccess(secondPartialEnvelope, "SALE_COLLECT_PAYMENT_BIZUM_FINAL");
    assert.equal(completedPartialSale.persisted, true);
    assert.equal(completedPartialSale.orderPersisted, true);
    assert.equal(completedPartialSale.paymentPersisted, true);
    assert.equal(completedPartialSale.ledgerPersisted, true);
    assert.equal(completedPartialSale.auditPersisted, true);
    assert.equal(completedPartialSale.paymentStatus, "PAID");
    assert.equal(Number(completedPartialSale.pendingBalanceMinor), 0);
    assert.equal(completedPartialSale.orderId, pendingSale.orderId);
    assert.equal(completedPartialSale.paymentSelection.length, 2);
    assert.deepEqual(
        completedPartialSale.paymentSelection.map((payment) => payment.paymentIntentId).sort(),
        [firstPartialIntentId, secondPartialIntentId].sort()
    );
    assert.equal(
        completedPartialSale.paymentSelection.reduce((sum, payment) => sum + Number(payment.amountMinor), 0),
        partialSaleTotalMinor
    );

    phase = "partial-sale-final-readback";
    const completedPartialReadbackEnvelope = await invokeWidget(frame, "SALE_READBACK", {
        sessionId,
        idempotencyKey: pendingSale.idempotencyKey,
    });
    const completedPartialReadback = assertSuccess(completedPartialReadbackEnvelope, "SALE_READBACK_AFTER_FINAL_PARTIAL");
    assert.equal(completedPartialReadback.orderId, pendingSale.orderId);
    assert.equal(completedPartialReadback.status, "CONFIRMADA");
    assert.equal(completedPartialReadback.order.paymentStatus, "PAID");
    assert.equal(completedPartialReadback.requiresReconciliation, false);
    assert.equal(completedPartialReadback.paymentSelection.length, 2);
    assert.equal(completedPartialReadback.paymentSelection[0].paymentId, firstPartial.paymentSelection[0].paymentId);
    assert.equal(completedPartialReadback.paymentSelection[1].paymentId, completedPartialSale.paymentSelection[1].paymentId);
    report.partialSale = {
        saleId: pendingSale.idempotencyKey,
        orderId: pendingSale.orderId,
        totalMinor: partialSaleTotalMinor,
        firstPartialMinor,
        secondPartialMinor,
        firstPaymentId: firstPartial.paymentSelection[0].paymentId,
        secondPaymentId: completedPartialSale.paymentSelection[1].paymentId,
        firstLedgerMovementId: firstPartial.paymentSelection[0].ledgerMovementId,
        secondLedgerMovementId: completedPartialSale.paymentSelection[1].ledgerMovementId,
        replayPreservedSinglePayment: replay.paymentSelection.length === 1,
        finalPaymentStatus: completedPartialSale.paymentStatus,
        pendingBalanceMinor: completedPartialSale.pendingBalanceMinor,
    };

    phase = "cash-sale-register";
    report.paymentsInvoked = true;
    const cashSaleIdempotencyKey = randomUUID();
    const cashSaleMarker = createRecordMarker();
    report.manualOfflinePaymentsInvoked += 1;
    const cashSaleEnvelope = await invokeWidget(frame, "SALE_REGISTER", {
        sessionId,
        idempotencyKey: cashSaleIdempotencyKey,
        recordMarker: cashSaleMarker,
        contactId: testCustomerContactId,
        lineItems: [{ tipoLinea: "SERVICIO", itemId: testService.itemId, cantidad: 1 }],
        payments: [{
            method: "EFECTIVO",
            amount: Number(pendingSale.totalVenta),
            change: 0,
        }],
    });
    const cashSale = assertSuccess(cashSaleEnvelope, "SALE_REGISTER_CASH");
    assert.equal(cashSale.orderPersisted, true);
    assert.equal(cashSale.paymentPersisted, true);
    assert.equal(cashSale.ledgerPersisted, true);
    assert.equal(cashSale.auditPersisted, true);
    assert.ok(cashSale.orderId, "Cash sale Wix orderId missing");
    assert.equal(cashSale.paymentStatus, "PAID");
    assert.ok(cashSale.paymentId, "Wix offline cash paymentId missing");
    assert.ok(cashSale.ledgerMovementId, "TPV cash payment ledgerMovementId missing");
    report.cashSale = {
        recordMarker: cashSaleMarker,
        executionId,
        idempotencyKey: cashSaleIdempotencyKey,
        orderId: cashSale.orderId,
        paymentId: cashSale.paymentId,
        ledgerMovementId: cashSale.ledgerMovementId,
        paymentStatus: cashSale.paymentStatus,
        totalVenta: cashSale.totalVenta,
        auditPersisted: cashSale.auditPersisted === true,
    };

    phase = "cash-sale-readback";
    const cashSaleReadbackEnvelope = await invokeWidget(frame, "SALE_READBACK", {
        sessionId,
        idempotencyKey: cashSaleIdempotencyKey,
    });
    const cashSaleReadback = assertSuccess(cashSaleReadbackEnvelope, "SALE_READBACK_CASH");
    assert.equal(cashSaleReadback.recordPersisted, true);
    assert.equal(cashSaleReadback.customerContactId, testCustomerContactId);
    assert.equal(cashSaleReadback.orderId, cashSale.orderId);
    assert.equal(cashSaleReadback.status, "CONFIRMADA");
    assert.equal(cashSaleReadback.requiresReconciliation, false);
    assert.equal(cashSaleReadback.order.externalOrderId, cashSaleIdempotencyKey);
    assert.equal(cashSaleReadback.order.status, "APPROVED");
    assert.equal(cashSaleReadback.order.paymentStatus, "PAID");
    assert.equal(cashSaleReadback.paymentSelection.length, 1);
    assert.equal(cashSaleReadback.paymentSelection[0].medioPago, "EFECTIVO");
    assert.equal(cashSaleReadback.paymentSelection[0].confirmed, true);
    assert.equal(Math.round(Number(cashSaleReadback.paymentSelection[0].importe) * 100),
        Math.round(Number(cashSale.totalVenta) * 100));
    assert.equal(Math.round(Number(cashSaleReadback.paymentSelection[0].importeCambio) * 100), 0);
    assert.equal(Math.round(Number(cashSaleReadback.paymentSelection[0].importeAplicado) * 100),
        Math.round(Number(cashSale.totalVenta) * 100));
    assert.ok(/^TPV_[a-f0-9]{64}$/i.test(cashSaleReadback.paymentSelection[0].ledgerMovementId));
    report.cashSaleReadback = {
        orderId: cashSaleReadback.orderId,
        orderPaymentStatus: cashSaleReadback.order.paymentStatus,
        paymentId: cashSaleReadback.paymentSelection[0].paymentId,
        ledgerMovementId: cashSaleReadback.paymentSelection[0].ledgerMovementId,
    };

    phase = "cash-refund-options";
    const refundOptionsEnvelope = await invokeWidget(frame, "REFUND_OPTIONS", {
        saleId: cashSale.saleId,
        sessionId,
    });
    const refundOptions = assertSuccess(refundOptionsEnvelope, "REFUND_OPTIONS_CASH_SALE");
    const refundableLine = (Array.isArray(refundOptions.lineItems) ? refundOptions.lineItems : [])
        .find((item) => Number(item.availableRefundQuantity) >= 1 && item.lineItemId);
    assert.ok(refundableLine, "Cash sale has no Wix-refundable line item");
    const refundLineItems = [{
        lineItemId: String(refundableLine.lineItemId),
        quantity: 1,
    }];

    phase = "cash-refund-calculate";
    const refundQuoteEnvelope = await invokeWidget(frame, "REFUND_CALCULATE", {
        saleId: cashSale.saleId,
        sessionId,
        lineItems: refundLineItems,
    });
    const refundQuote = assertSuccess(refundQuoteEnvelope, "REFUND_CALCULATE_CASH_SALE");
    assert.ok(Number.isSafeInteger(Number(refundQuote.amountMinor)) && Number(refundQuote.amountMinor) > 0,
        "Cash refund quote must be a positive integer number of cents");

    const refundIdempotencyKey = randomUUID();
    const refundMarker = createRecordMarker();
    const refundReason = withPruebaPrefix("Devolución ficticia E2E", refundMarker, "DEVOLUCION E2E");
    const refundPayload = {
        saleId: cashSale.saleId,
        sessionId,
        idempotencyKey: refundIdempotencyKey,
        lineItems: refundQuote.lineItems,
        expectedAmountMinor: Number(refundQuote.amountMinor),
        reason: refundReason,
        cashReturnedConfirmed: true,
    };

    phase = "cash-refund";
    const refundEnvelope = await invokeWidget(frame, "REFUND", refundPayload);
    const refundData = assertSuccess(refundEnvelope, "REFUND_CASH_SALE");
    assert.equal(refundData.persisted, true);
    assert.equal(refundData.requiresReconciliation, false);
    assert.equal(refundData.paymentMethod, "EFECTIVO");
    assert.equal(Number(refundData.amountMinor), Number(refundQuote.amountMinor));
    assert.equal(refundData.reason, refundReason);
    assert.ok(refundData.refundId, "Cash refund refundId missing");
    assert.ok(refundData.wixRefundId, "Wix cash refund reference missing");
    report.refundsInvoked = true;
    report.manualCashRefundInvoked = true;

    phase = "cash-refund-idempotent-replay";
    const refundReplayEnvelope = await invokeWidget(frame, "REFUND", refundPayload);
    const refundReplay = assertSuccess(refundReplayEnvelope, "REFUND_CASH_SALE_IDEMPOTENT_REPLAY");
    assert.equal(refundReplay.refundId, refundData.refundId);
    assert.equal(refundReplay.wixRefundId, refundData.wixRefundId);
    assert.equal(refundReplay.replayed, true);
    assert.equal(Number(refundReplay.amountMinor), Number(refundData.amountMinor));

    phase = "cash-refund-ledger-readback";
    const refundLedgerEnvelope = await invokeWidget(frame, "CASH_MOVEMENTS_EXPORT", { sessionId });
    const refundLedger = assertSuccess(refundLedgerEnvelope, "CASH_MOVEMENTS_EXPORT_AFTER_REFUND");
    const refundLedgerItems = Array.isArray(refundLedger.items) ? refundLedger.items : [];
    const refundLedgerRecords = refundLedgerItems.filter((item) =>
        item.movementType === "DEVOLUCION" && item.reference === cashSale.saleId
    );
    const refundCashMovements = refundLedgerItems.filter((item) =>
        item.movementType === "DEVOLUCION_EFECTIVO" && item.reference === cashSale.saleId
    );
    const refundPaymentRows = refundLedgerItems.filter((item) =>
        item.movementType === "COBRO" &&
        item.reference === cashSale.saleId &&
        item.paymentMethod === "EFECTIVO" &&
        Number(item.amount) < 0
    );
    assert.equal(refundLedgerRecords.length, 1, "Refund record must be persisted exactly once");
    assert.equal(refundCashMovements.length, 1, "Correlated cash refund movement must be persisted exactly once");
    assert.equal(refundPaymentRows.length, 1, "Negative cash refund tender must be persisted exactly once");
    const refundMovement = refundLedgerRecords[0];
    const refundCashMovement = refundCashMovements[0];
    const refundPaymentRow = refundPaymentRows[0];
    for (const [label, item] of [
        ["refund", refundMovement],
        ["cash movement", refundCashMovement],
        ["negative payment", refundPaymentRow],
    ]) {
        assert.ok(item.transactionId, "Cash " + label + " transactionId missing");
        assert.equal(item.movementId, item.transactionId);
    }
    assert.equal(Math.round(Number(refundMovement.amount) * 100), Number(refundData.amountMinor));
    assert.equal(Math.round(Number(refundCashMovement.amount) * 100), Number(refundData.amountMinor));
    assert.equal(Math.round(Number(refundPaymentRow.amount) * 100), -Number(refundData.amountMinor));
    report.refund = {
        refundId: refundData.refundId,
        wixRefundId: refundData.wixRefundId,
        saleId: refundData.saleId,
        amountMinor: Number(refundData.amountMinor),
        paymentMethod: refundData.paymentMethod,
        reasonMarker: refundMarker,
        persisted: refundData.persisted === true,
        requiresReconciliation: refundData.requiresReconciliation === true,
        idempotentReplay: refundReplay.replayed === true,
        cashReturnedConfirmed: true,
        syntheticCashReturn: true,
        refundMovementId: refundMovement.movementId,
        refundTransactionId: refundMovement.transactionId,
        cashMovementId: refundCashMovement.movementId,
        cashMovementTransactionId: refundCashMovement.transactionId,
        negativePaymentId: refundPaymentRow.movementId,
        negativePaymentTransactionId: refundPaymentRow.transactionId,
    };

    async function registerManualOfflineSale(method, prefix) {
        const idempotencyKey = randomUUID();
        const recordMarker = createRecordMarker();
        const externalReference = withPruebaPrefix(prefix + "-" + randomUUID().slice(0, 8).toUpperCase(), recordMarker, "PAGO " + prefix);
        report.manualOfflinePaymentsInvoked += 1;
        const envelope = await invokeWidget(frame, "SALE_REGISTER", {
            sessionId,
            idempotencyKey,
            recordMarker,
            contactId: testCustomerContactId,
            lineItems: [{ tipoLinea: "SERVICIO", itemId: testService.itemId, cantidad: 1 }],
            payments: [{
                method,
                amount: Number(pendingSale.totalVenta),
                change: 0,
                externalReference,
                externalPaymentConfirmed: true,
            }],
        });
        const sale = assertSuccess(envelope, "SALE_REGISTER_" + method);
        assert.equal(sale.orderPersisted, true);
        assert.equal(sale.paymentPersisted, true);
        assert.equal(sale.ledgerPersisted, true);
        assert.equal(sale.paymentStatus, "PAID");
        assert.ok(sale.paymentId, method + " Wix offline paymentId missing");
        assert.ok(sale.ledgerMovementId, method + " TPV ledgerMovementId missing");

        const readbackEnvelope = await invokeWidget(frame, "SALE_READBACK", {
            sessionId,
            idempotencyKey,
        });
        const readback = assertSuccess(readbackEnvelope, "SALE_READBACK_" + method);
        assert.equal(readback.recordPersisted, true);
        assert.equal(readback.customerContactId, testCustomerContactId);
        assert.equal(readback.order.paymentStatus, "PAID");
        assert.equal(readback.paymentSelection[0].medioPago, method);
        assert.equal(readback.paymentSelection[0].externalReference, externalReference);
        assert.equal(readback.paymentSelection[0].externalPaymentConfirmed, true);
        assert.equal(readback.paymentSelection[0].confirmed, true);
        return {
            recordMarker,
            executionId,
            idempotencyKey,
            orderId: sale.orderId,
            paymentId: sale.paymentId,
            ledgerMovementId: sale.ledgerMovementId,
            externalReference,
            paymentStatus: sale.paymentStatus,
            totalVenta: sale.totalVenta,
        };
    }

    phase = "card-offline-sale";
    report.cardSale = await registerManualOfflineSale("TARJETA", "E2E-CARD");

    phase = "bizum-offline-sale";
    report.bizumSale = await registerManualOfflineSale("BIZUM", "E2E-BIZUM");

    phase = "cashier-projection-readback-after-offline-sales";
    const cashierStateAfterOfflineSalesEnvelope = await invokeWidget(frame, "CASHIER_STATE", {});
    const cashierStateAfterOfflineSales = assertSuccess(cashierStateAfterOfflineSalesEnvelope, "CASHIER_STATE_AFTER_OFFLINE_SALES");
    const cajaAfterOfflineSales = cashierStateAfterOfflineSales.cajaActual;
    assert.equal(Number(cajaAfterOfflineSales.salesCount), 4);
    assert.equal(
        Math.round(Number(cajaAfterOfflineSales.cashAmount) * 100),
        openingCashMinor + 100 + Math.round(Number(cashSale.totalVenta) * 100) - Number(refundData.amountMinor)
    );
    assert.equal(
        Math.round(Number(cajaAfterOfflineSales.cardAmount) * 100),
        Math.round(Number(report.cardSale.totalVenta) * 100) + firstPartialMinor
    );
    assert.equal(
        Math.round(Number(cajaAfterOfflineSales.bizumAmount) * 100),
        Math.round(Number(report.bizumSale.totalVenta) * 100) + secondPartialMinor
    );
    report.cashierProjection = {
        salesCount: Number(cajaAfterOfflineSales.salesCount),
        cashAmount: cajaAfterOfflineSales.cashAmount,
        cashRefundMinor: Number(refundData.amountMinor),
        cardAmount: cajaAfterOfflineSales.cardAmount,
        bizumAmount: cajaAfterOfflineSales.bizumAmount,
        expectedCash: cajaAfterOfflineSales.expectedCash,
    };

    phase = "ticket-x";
    await clearCapturedResponses(frame);
    await frame.locator("#ticketX").click();
    const ticketEnvelope = await captureUiOperation(frame, "TICKET_X_RES", "TICKET_X");
    const ticketData = assertSuccess(ticketEnvelope, "TICKET_X");
    const ticketX = ticketData.ticketX || ticketData.data?.ticketX;
    assert.equal(ticketX?.ticketType, "TICKET_X");
    assert.equal(ticketX?.sessionId, sessionId);
    assert.equal(ticketX?.readOnly, true);
    assert.equal(ticketX?.closesSession, false);
    assert.equal(ticketX?.cashIn, 1);
    assert.equal(ticketX?.cashOut, 0);
    assert.equal(ticketX?.reconciliationOk, true);
    report.ticketX = {
        ticketType: ticketX.ticketType,
        sessionId: ticketX.sessionId,
        nOperaciones: ticketX.nOperaciones,
        closesSession: ticketX.closesSession,
    };
    await frame.locator("#modalConfirm").click();
    await frame.locator("#modalBackdrop").waitFor({ state: "hidden", timeout: 15000 });

    phase = "pre-close-ledger-query";
    const beforeCloseEnvelope = await invokeWidget(frame, "CASH_MOVEMENTS_EXPORT", { sessionId });
    const beforeClose = assertSuccess(beforeCloseEnvelope, "CASH_MOVEMENTS_EXPORT_BEFORE_CLOSE");
    const beforeItems = Array.isArray(beforeClose.items) ? beforeClose.items : [];
    const openingItem = beforeItems.find((item) => item.movementId === openData.openingMovementId);
    const cashItem = beforeItems.find((item) => item.movementId === cashData.movementId);
    assert.ok(openingItem, "Opening movement was not found in the post-write ledger query");
    assert.ok(cashItem, "Cash movement was not found in the post-write ledger query");
    assert.ok(openingItem.transactionId, "Opening transactionId missing from ledger query");
    assert.ok(cashItem.transactionId, "Cash movement transactionId missing from ledger query");
    assert.equal(openingItem.movementId, openingItem.transactionId);
    assert.equal(cashItem.movementId, cashItem.transactionId);
    const expectedCash = cashTotalFromMovements(beforeItems);
    const expectedCashMinor = openingCashMinor + 100 + Math.round(Number(cashSale.totalVenta) * 100) - Number(refundData.amountMinor);
    assert.equal(Math.round(expectedCash * 100), expectedCashMinor,
        "Expected cash differs from the 300€ opening, 1€ cash-in and confirmed cash sale");

    const countedByPaymentMethod = countedByPaymentMethodFromMovements(beforeItems);
    assert.equal(Math.round(Number(countedByPaymentMethod.EFECTIVO) * 100), expectedCashMinor);
    assert.equal(
        Math.round(Number(countedByPaymentMethod.TARJETA) * 100),
        Math.round(Number(cajaAfterOfflineSales.cardAmount) * 100)
    );
    assert.equal(
        Math.round(Number(countedByPaymentMethod.BIZUM) * 100),
        Math.round(Number(cajaAfterOfflineSales.bizumAmount) * 100)
    );

    phase = "ticket-z-first-count";
    const ticketZIdempotencyKey = randomUUID();
    const ticketZMarker = createRecordMarker();
    const firstCountByPaymentMethod = {
        ...countedByPaymentMethod,
        EFECTIVO: (expectedCashMinor - 1) / 100,
    };
    const firstCountEnvelope = await invokeWidget(frame, "TICKET_Z", {
        sessionId,
        idempotencyKey: ticketZIdempotencyKey,
        recordMarker: ticketZMarker,
        countAttempt: 1,
        countedByPaymentMethod: firstCountByPaymentMethod,
        cashWithdrawn: 0,
        differenceReason: "",
    });
    const firstCountData = assertSuccess(firstCountEnvelope, "TICKET_Z_FIRST_COUNT");
    assert.equal(firstCountData.sessionId, sessionId);
    assert.equal(firstCountData.recountRequired, true);
    assert.equal(firstCountData.closed, false);
    assert.equal(firstCountData.countAttempt, 1);
    assert.equal(firstCountData.operationalStatus, "CIERRE_PENDIENTE");
    assert.equal(Math.round(Number(firstCountData.differenceByPaymentMethod.EFECTIVO) * 100), -1);

    phase = "ticket-z-second-count";
    const finalCountPayload = {
        sessionId,
        idempotencyKey: ticketZIdempotencyKey,
        recordMarker: ticketZMarker,
        countAttempt: 2,
        countedByPaymentMethod,
        cashWithdrawn: 0,
        differenceReason: "",
    };
    const ticketZEnvelope = await invokeWidget(frame, "TICKET_Z", finalCountPayload);
    const ticketZData = assertSuccess(ticketZEnvelope, "TICKET_Z_SECOND_COUNT");
    assert.equal(ticketZData.sessionId, sessionId);
    assert.equal(ticketZData.closed, true);
    assert.equal(ticketZData.countAttempt, 2);
    assert.equal(Number(ticketZData.cashWithdrawn), 0);
    assert.equal(Math.round(Number(ticketZData.fundCash) * 100), expectedCashMinor);
    assert.equal(Math.round(Number(ticketZData.expectedCash) * 100), expectedCashMinor);
    assert.equal(Math.round(Number(ticketZData.countedCash) * 100), expectedCashMinor);
    assert.equal(Math.round(Number(ticketZData.difference) * 100), 0);
    assert.equal(
        Math.round(Number(ticketZData.firstCountedByPaymentMethod.EFECTIVO) * 100),
        expectedCashMinor - 1
    );
    assert.equal(
        Math.round(Number(ticketZData.secondCountedByPaymentMethod.EFECTIVO) * 100),
        expectedCashMinor
    );
    assert.deepEqual(ticketZData.countedByPaymentMethod, countedByPaymentMethod);
    for (const method of TPV_Z_PAYMENT_METHODS) {
        assert.equal(
            Math.round(Number(ticketZData.differenceByPaymentMethod[method]) * 100),
            0,
            "Ticket Z payment-method difference is non-zero: " + method
        );
    }
    report.ticketZInvoked = true;

    phase = "ticket-z-idempotent-replay";
    const ticketZReplayEnvelope = await invokeWidget(frame, "TICKET_Z", finalCountPayload);
    const ticketZReplay = assertSuccess(ticketZReplayEnvelope, "TICKET_Z_IDEMPOTENT_REPLAY");
    assert.equal(ticketZReplay.reportId, ticketZData.reportId);
    assert.equal(ticketZReplay.closed, true);
    assert.equal(ticketZReplay.replayed, true);
    report.ticketZ = {
        reportId: ticketZData.reportId,
        sessionId: ticketZData.sessionId,
        expectedCash: ticketZData.expectedCash,
        countedCash: ticketZData.countedCash,
        difference: ticketZData.difference,
        expectedByPaymentMethod: ticketZData.expectedByPaymentMethod,
        countedByPaymentMethod: ticketZData.countedByPaymentMethod,
        differenceByPaymentMethod: ticketZData.differenceByPaymentMethod,
        firstCountedByPaymentMethod: ticketZData.firstCountedByPaymentMethod,
        secondCountedByPaymentMethod: ticketZData.secondCountedByPaymentMethod,
        firstCountRequiredRecount: firstCountData.recountRequired,
        idempotentReplay: ticketZReplay.replayed === true,
        countAttempt: ticketZData.countAttempt,
        cashWithdrawn: ticketZData.cashWithdrawn,
        fundCash: ticketZData.fundCash,
        pendingSalesCount: ticketZData.pendingSalesCount,
        closed: ticketZData.closed,
    };

    phase = "post-close-state-query";
    const finalStateEnvelope = await invokeWidget(frame, "CASHIER_STATE", {});
    const finalState = assertSuccess(finalStateEnvelope, "CASHIER_STATE_AFTER_CLOSE");
    assert.equal(finalState.operationalStatus, "CERRADA");
    assert.equal(finalState.sessionId, sessionId);
    report.cleanup = {
        attempted: false,
        readOnly: true,
        writerInvoked: false,
        closed: finalState.operationalStatus === "CERRADA",
        reason: "SESSION_CLOSED_BY_TICKET_Z_READBACK",
        sessionId,
    };
    assert.equal(report.cleanup.closed, true, "TICKET_Z_CLEANUP_NOT_CLOSED");

    phase = "post-close-ledger-query";
    const finalLedgerEnvelope = await invokeWidget(frame, "CASH_MOVEMENTS_EXPORT", { sessionId });
    const finalLedger = assertSuccess(finalLedgerEnvelope, "CASH_MOVEMENTS_EXPORT_AFTER_CLOSE");
    const finalItems = Array.isArray(finalLedger.items) ? finalLedger.items : [];
    const closingItem = finalItems.find((item) => item.movementType === "CIERRE");
    assert.ok(closingItem, "Closing movement was not found in the post-close ledger query");
    const ticketZLedgerItem = finalItems.find((item) => item.movementType === "CIERRE_Z" && item.reference === ticketZData.reportId);
    assert.ok(ticketZLedgerItem, "Ticket Z record was not found in the post-close ledger query");
    assert.equal(ticketZLedgerItem.sessionId, sessionId);
    assert.ok(ticketZLedgerItem.transactionId, "Ticket Z transactionId missing from ledger query");
    assert.ok(closingItem.transactionId, "Closing transactionId missing from ledger query");
    assert.equal(closingItem.movementId, closingItem.transactionId);
    for (const item of finalItems) {
        assert.ok(item.transactionId, "Ledger item has no transactionId: " + item.movementId);
        assert.ok(Number.isSafeInteger(Number(item.sequenceNumber)) && Number(item.sequenceNumber) > 0,
            "Ledger item has invalid sequenceNumber: " + item.movementId);
        assert.match(String(item.hash || ""), /^[a-f0-9]{64}$/i,
            "Ledger item has invalid hash: " + item.movementId);
    }

    phase = "audit-query";
    const auditEnvelope = await invokeWidget(frame, "AUDIT_LIST", { sessionId, limit: 100 });
    const auditData = assertSuccess(auditEnvelope, "AUDIT_LIST");
    const auditItems = Array.isArray(auditData.items) ? auditData.items : [];
    const ticketAudit = auditItems.find((item) => item.action === "TICKET_X_GENERATED");
    const firstCountAudit = auditItems.find((item) => item.action === "TICKET_Z_COUNT_ATTEMPT_1");
    const secondCountAudit = auditItems.find((item) => item.action === "TICKET_Z_COUNT_ATTEMPT_2");
    const closeAudit = auditItems.find((item) => item.action === "TICKET_Z_CLOSED");
    assert.ok(ticketAudit?.id, "Ticket X audit record not found");
    assert.ok(firstCountAudit?.id, "Ticket Z first-count audit record not found");
    assert.ok(secondCountAudit?.id, "Ticket Z second-count audit record not found");
    assert.ok(closeAudit?.id, "Ticket Z audit record not found");
    report.ticketZ.firstCountAuditId = firstCountAudit.id;
    report.ticketZ.secondCountAuditId = secondCountAudit.id;
    const saleAudit = auditItems.find((item) => item.action === "VENTA_TPV_REGISTRADA" && item.entityId === saleIdempotencyKey);
    const orderAudit = auditItems.find((item) => item.action === "PEDIDO_WIX_TPV_VINCULADO" && item.entityId === saleIdempotencyKey);
    assert.ok(saleAudit?.id, "Sale audit record not found");
    assert.ok(orderAudit?.id, "Wix order link audit record not found");
    const cashSaleAudit = auditItems.find((item) => item.action === "VENTA_TPV_REGISTRADA" && item.entityId === cashSaleIdempotencyKey);
    const cashOrderAudit = auditItems.find((item) => item.action === "PEDIDO_WIX_TPV_VINCULADO" && item.entityId === cashSaleIdempotencyKey);
    const cashPaymentAudit = auditItems.find((item) => item.action === "PAGO_TPV_CONFIRMADO" && item.entityId === cashSaleIdempotencyKey);
    const partialPaymentAudits = auditItems.filter((item) =>
        item.action === "PAGO_TPV_CONFIRMADO" && item.entityId === pendingSale.idempotencyKey
    );
    assert.equal(partialPaymentAudits.length, 2, "Both partial payments must have one idempotent audit event");
    assert.ok(cashSaleAudit?.id, "Cash sale audit record not found");
    assert.ok(cashOrderAudit?.id, "Cash Wix order link audit record not found");
    assert.ok(cashPaymentAudit?.id, "Cash payment audit record not found");

    report.postChecks = {
        cashRegisterStatus: finalState.operationalStatus,
        sessionId: finalState.sessionId,
        movementCount: finalItems.length,
        movements: finalItems.map((item) => ({
            _id: item.movementId,
            transactionId: item.transactionId,
            movementType: item.movementType,
            amount: item.amount,
            sequenceNumber: item.sequenceNumber,
            hash: item.hash,
            previousRecordHash: item.previousRecordHash || null,
            traceId: item.traceId || null,
        })),
        ticketXAuditId: ticketAudit.id,
        closeAuditId: closeAudit.id,
        saleAuditId: saleAudit.id,
        orderAuditId: orderAudit.id,
        ticketZReportId: ticketZData.reportId,
        pendingSalesCount: Number(ticketZData.pendingSalesCount || 0),
        cashSaleAuditId: auditItems.find((item) => item.action === "VENTA_TPV_REGISTRADA" && item.entityId === cashSaleIdempotencyKey)?.id || null,
        cashOrderAuditId: auditItems.find((item) => item.action === "PEDIDO_WIX_TPV_VINCULADO" && item.entityId === cashSaleIdempotencyKey)?.id || null,
        cashPaymentAuditId: auditItems.find((item) => item.action === "PAGO_TPV_CONFIRMADO" && item.entityId === cashSaleIdempotencyKey)?.id || null,
        partialPaymentAuditIds: partialPaymentAudits.map((item) => item.id),
        auditActions: auditItems.map((item) => item.action),
    };

    report.result = "PASS";
    report.completedPhase = phase;
    report.acceptance = {
        openingCashMinor,
        cashInMinor: 100,
        pendingSalePersisted: true,
        sequentialPartialPaymentsPersisted: true,
        partialPaymentReplayIdempotent: true,
        concurrentIdempotencyVerified: report.concurrentIdempotency?.tested === true &&
            report.concurrentIdempotency?.samePaymentId === true &&
            report.concurrentIdempotency?.sameLedgerMovementId === true,
        cashSalePersisted: true,
        cashPaymentPersisted: true,
        cardSalePersisted: true,
        bizumSalePersisted: true,
        manualOfflinePaymentsReconciled: true,
        manualCashRefundReconciled: report.refund?.persisted === true &&
            report.refund?.requiresReconciliation === false,
        refundIdempotentReplay: report.refund?.idempotentReplay === true,
        noExternalPaymentGatewayInvoked: report.externalPaymentsInvoked === 0,
        testCustomerResolved: report.testCustomer?.contactResolved === true,
        expectedCashMinor,
        ticketXVerified: true,
        ticketZVerified: true,
        ticketZRecountVerified: report.ticketZ?.firstCountRequiredRecount === true &&
            report.ticketZ?.countAttempt === 2,
        ticketZIdempotentReplay: report.ticketZ?.idempotentReplay === true,
        ticketZAllPaymentMethodsReconciled: TPV_Z_PAYMENT_METHODS.every((method) =>
            Math.round(Number(report.ticketZ?.differenceByPaymentMethod?.[method]) * 100) === 0
        ),
        sessionClosed: true,
        cleanupClosed: report.cleanup?.closed === true,
    };
    if (writeMode) {
        await persistExecutionTrace("PASS", {
            runtimeLayer: "E2E",
            cashSessionReadBack: true,
            tpvSaleReadBack: true,
            ledgerReadBack: true,
            recordCount: Number(report.postChecks.movementCount || 0),
        });
    }
    await persistReport();
}

try {
    await run();
    process.stdout.write(JSON.stringify(report, null, 2) + "\n");
} catch (error) {
    await inspectOwnedE2eSessionAfterFailure();
    if (report.result !== "BLOCKED") report.result = "FAIL";
    report.failedPhase = phase;
    report.error = {
        code: error?.code || "TPV_PUBLISHED_SITE_E2E_FAILED",
        message: String(error?.message || error).slice(0, 1000),
        response: redact(error?.response || null),
    };
    if (writeMode && frame && runtimeOrigin) {
        try {
            const errorCode = String(error?.code || "TPV_E2E_FAILED")
                .toUpperCase().replace(/[^A-Z0-9_]/g, "_").slice(0, 80);
            await persistExecutionTrace(report.result === "BLOCKED" ? "BLOCKED" : "FAIL", {
                runtimeLayer: "E2E",
                cashSessionReadBack: Boolean(report.initialCashState),
                tpvSaleReadBack: Boolean(report.pendingSale || report.cashSale),
                ledgerReadBack: Boolean(report.postChecks?.movementCount),
                recordCount: report.operations.length,
                errorCode: errorCode.length >= 2 ? errorCode : "TPV_E2E_FAILED",
            });
        } catch (annotationError) {
            report.executionTraces.errorCode = String(annotationError?.code || annotationError?.message || "EXECUTION_TRACE_PERSIST_FAILED")
                .toUpperCase().replace(/[^A-Z0-9_]/g, "_").slice(0, 80);
        }
    }
    await persistReport();
    process.stderr.write(JSON.stringify(report, null, 2) + "\n");
    throw error;
} finally {
    await browser?.close();
    await persistReport();
}
