import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { deriveSmokeOutcome, redactText } from "../../../scripts/wix-runtime-site-smoke.mjs";

const workflowUrl = new URL("../../../.github/workflows/wix-published-site-runtime.yml", import.meta.url);
const legacyWorkflowUrl = new URL("../../../.github/workflows/wix-tpv-preview.yml", import.meta.url);
const previewWorkflowUrl = new URL("../../../.github/workflows/wix-preview-sandbox-tpv.yml", import.meta.url);
const smokeUrl = new URL("../../../scripts/wix-runtime-site-smoke.mjs", import.meta.url);

test("published-site smoke is manual-only, anonymous and read-only", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    assert.match(workflow, /WIX_RUNTIME_URL: https:\/\/www\.marianmadrid\.es/);
    assert.match(workflow, /WIX_TPV_TARGET: published/);
    assert.match(workflow, /WIX_TPV_E2E_MODE: read-only/);
    assert.match(workflow, /WIX_STORAGE_STATE_PATH: ""/);
    assert.match(workflow, /Enforce anonymous read-only published target/);
    assert.match(workflow, /test "\$WIX_TPV_TARGET" = "published"/);
    assert.match(workflow, /test "\$WIX_TPV_E2E_MODE" = "read-only"/);
    assert.match(workflow, /test -z "\$\{WIX_STORAGE_STATE_PATH:-\}"/);
    assert.match(workflow, /node scripts\/wix-runtime-site-smoke\.mjs/);
    assert.match(workflow, /^  workflow_dispatch:/m);
    assert.doesNotMatch(workflow, /^  push:/m);
    assert.doesNotMatch(workflow, /^  pull_request:/m);
    assert.doesNotMatch(workflow, /^  schedule:/m);
    assert.doesNotMatch(workflow, /if: github\.event_name == 'workflow_dispatch' \|\| github\.ref == 'refs\/heads\/main'/);
    assert.doesNotMatch(workflow, /CLI_API_KEY|wix login|wix preview|wix publish|wix-preview-pty|--publish|WIX_PREVIEW_URL/);
});

test("published-site runtime summary tolerates incomplete smoke reports", async () => {
    const workflow = await readFile(workflowUrl, "utf8");
    for (const field of ["bookingWidgetChecks", "bookingFailures", "navigationFailures", "resourceFailures"]) {
        assert.ok(
            workflow.includes("(report." + field + " || []).length"),
            "runtime summary must default missing " + field + " to an empty array",
        );
    }
});

test("Wix Test Site workflow requires an explicit execution mode and gates manual QA writes", async () => {
    const workflow = await readFile(previewWorkflowUrl, "utf8");
    assert.match(workflow, /^  workflow_dispatch:/m);
    assert.doesNotMatch(workflow, /^  push:\n    branches:\n      - main\n    paths:\n      - '\.github\/workflows\/wix-preview-sandbox-tpv\.yml'/m);
    assert.doesNotMatch(workflow, /^  pull_request:/m);
    assert.match(workflow, /WIX_TPV_TARGET: preview/);
    assert.match(workflow, /WIX_PREVIEW_URL:.*marianmadrid[.]es.*rc=test-site/);
    assert.match(workflow, /execution_mode:/);
    assert.match(workflow, /WIX_TPV_E2E_MODE: \\$\\{\\{ inputs\\.execution_mode \\}\\}/);
    assert.doesNotMatch(workflow, /WIX_TPV_E2E_MODE: \\$\\{\\{ inputs\\.execution_mode \\|\\|/);
    assert.match(workflow, /- e2e/);
    assert.match(workflow, /WIX_TPV_E2E_MODE: \$\{\{ inputs\.execution_mode \}\}/);
    assert.match(workflow, /WIX_TPV_E2E_ALLOW_WRITES:/);
    assert.ok(workflow.includes("WIX_TPV_E2E_ALLOW_WRITES: ${{ inputs.execution_mode == 'e2e' && 'YES' || '' }}"));
    for (const input of [
        "confirm_qa_test_site", "confirm_qa_window_reserved",
        "confirm_external_effects_guarded", "confirm_automations_guarded",
        "confirm_no_customer_notifications", "confirm_fictitious_transactions", "confirm_test_customer",
    ]) {
        assert.match(workflow, new RegExp(input + ":"));
        assert.match(workflow, new RegExp(input + ":[\\s\\S]*?default: false"));
    }
    const confirmationBindings = {
        WIX_TPV_QA_SITE_CONFIRMED: "confirm_qa_test_site",
        WIX_TPV_QA_WINDOW_RESERVED: "confirm_qa_window_reserved",
        WIX_TPV_EXTERNAL_EFFECTS_GUARDED: "confirm_external_effects_guarded",
        WIX_TPV_AUTOMATIONS_GUARDED: "confirm_automations_guarded",
        WIX_TPV_NO_CUSTOMER_NOTIFICATIONS: "confirm_no_customer_notifications",
        WIX_TPV_FICTITIOUS_TRANSACTIONS: "confirm_fictitious_transactions",
        WIX_TPV_TEST_CUSTOMER_CONFIRMED: "confirm_test_customer",
    };
    for (const [envName, inputName] of Object.entries(confirmationBindings)) {
        assert.ok(workflow.includes(envName + ": ${{ inputs." + inputName + " && 'YES' || '' }}"));
    }
    assert.match(workflow, /WIX_TPV_OPENING_CASH:/);
    assert.match(workflow, /Test Site/);
    assert.match(workflow, /Preview uses the Wix Test Site and sandbox CMS/);
    assert.match(workflow, /report\.qaWindowReserved/);
    assert.match(workflow, /report\.cleanup\?\.attempted/);
    assert.match(workflow, /report\.cleanup\?\.closed/);
    assert.match(workflow, /report\.externalEffectsGuarded/);
    assert.match(workflow, /report\.noCustomerNotificationsConfirmed/);
    assert.match(workflow, /CLI_API_KEY: \$\{\{ secrets\.CLI_API_KEY \}\}/);
    assert.match(workflow, /wix login --api-key "\$CLI_API_KEY"/);
    assert.match(workflow, /wix whoami >\/dev\/null/);
    assert.match(workflow, /secrets\.WIX_TPV_STORAGE_STATE_JSON/);
    assert.match(workflow, /WIX_QA_CUSTOMER_NAME: \$\{\{ secrets\.WIX_QA_CUSTOMER_NAME \}\}/);
    assert.match(workflow, /WIX_QA_CUSTOMER_EMAIL: \$\{\{ secrets\.WIX_QA_CUSTOMER_EMAIL \}\}/);
    assert.match(workflow, /WIX_QA_CUSTOMER_PHONE: \$\{\{ secrets\.WIX_QA_CUSTOMER_PHONE \}\}/);
    assert.match(workflow, /PREVIEW_STORAGE_STATE=VALIDATED/);
    assert.match(workflow, /Initialize private Test Site storage path/);
    assert.match(workflow, /WIX_STORAGE_STATE_PATH=\$RUNNER_TEMP\/mm-preview\/storage-state\.json/);
    assert.doesNotMatch(workflow, /WIX_STORAGE_STATE_PATH:\s*\$\{\{\s*runner\.temp/);
    assert.match(workflow, /Remove private Test Site storage state/);
    assert.match(workflow, /node scripts\/wix-published-site-tpv-e2e\.mjs/);
    assert.match(workflow, /case "\$WIX_TPV_E2E_MODE" in read-only\|e2e/);
    assert.doesNotMatch(workflow, /^  pull_request:/m);
});


test("TPV Preview secret validation runs in a step, never in job-level conditions", async () => {
    const workflow = await readFile(previewWorkflowUrl, "utf8");
    const jobsSection = workflow.split(/^jobs:\s*$/m)[1] || "";
    const jobHeaderEnd = jobsSection.indexOf("\n    steps:");
    const jobHeader = jobHeaderEnd >= 0 ? jobsSection.slice(0, jobHeaderEnd) : jobsSection;
    assert.doesNotMatch(jobHeader, /\bif:.*secrets\./);
    assert.match(workflow, /- name: Validate and materialize private Test Site storage state[\s\S]*?env:[\s\S]*?WIX_TPV_STORAGE_STATE_JSON: \$\{\{ secrets\.WIX_TPV_STORAGE_STATE_JSON \}\}/);
    assert.ok(workflow.includes("- name: Validate and materialize required non-staff MEMBER storage state\n        if: inputs.execution_mode == 'read-only'"));
    assert.match(workflow, /case "\$WIX_TPV_E2E_MODE" in read-only\|e2e/);
    assert.match(workflow, /TEST_SITE_RUNTIME_BLOCKED: expected https:/);
    assert.match(workflow, /PREVIEW_RUNTIME_BLOCKED: GitHub Actions secret WIX_TPV_STORAGE_STATE_JSON is not configured/);
});

test("obsolete Wix Preview workflow is absent", async () => {
    await assert.rejects(access(legacyWorkflowUrl), { code: "ENOENT" });
});

test("retired Wix Preview authentication, smoke and publish tooling stays absent", async () => {
    const retiredPaths = [
        "../../../scripts/wix-preview-smoke.mjs",
        "../../../scripts/generate-wix-preview-storage-state.mjs",
        "../../../scripts/wix-preview-authenticated.mjs",
        "../../../scripts/generate-storage-state.js",
        "../../../scripts/wix-publish-pty.py",
        "../../../docs/PLAYWRIGHT-EDGE-AUTH.md",
    ];
    for (const relativePath of retiredPaths) {
        const url = new URL(relativePath, import.meta.url);
        await assert.rejects(access(url), { code: "ENOENT" }, relativePath + " must remain retired");
    }
});

test("retired editor Playwright configuration and Wix Preview runtime harness stay absent", async () => {
    const retiredPaths = [
        "../../../playwright.config.js",
        "../../../tests/README-playwright.md",
        "../../../tests/auth.setup.js",
        "../../../tests/wix-editor.spec.js",
        "../../../tests/runtime/runtime-all.spec.js",
        "../../../tests/runtime/caja-concurrency.spec.js",
    ];
    for (const relativePath of retiredPaths) {
        const url = new URL(relativePath, import.meta.url);
        await assert.rejects(access(url), { code: "ENOENT" }, relativePath + " must remain retired");
    }
});

test("published-site smoke is HTTPS-only, allowlisted and does not use authenticated state", async () => {
    const smoke = await readFile(smokeUrl, "utf8");
    assert.match(smoke, /process\.env\.WIX_RUNTIME_URL \|\| ""/);
    assert.doesNotMatch(smoke, /process\.env\.WIX_PREVIEW_URL/);
    assert.match(smoke, /WIX_RUNTIME_URL_HOST_NOT_ALLOWED/);
    assert.match(smoke, /PUBLISHED_SITE_SMOKE_TARGET_MUST_BE_PUBLISHED/);
    assert.match(smoke, /LIVE_SITE_SMOKE_MUST_BE_READ_ONLY/);
    assert.match(smoke, /PUBLISHED_SITE_SMOKE_MUST_NOT_USE_AUTHENTICATED_STORAGE_STATE/);
    assert.match(smoke, /runtimeTarget: "PUBLISHED_SITE_READ_ONLY"/);
    assert.match(smoke, /const storageStatePath = String\(process\.env\.WIX_STORAGE_STATE_PATH \|\| ""\)\.trim\(\)/);
    assert.match(smoke, /assert\.equal\(storageStatePath, "", "PUBLISHED_SITE_SMOKE_MUST_NOT_USE_AUTHENTICATED_STORAGE_STATE"\)/);
    assert.doesNotMatch(smoke, /storageState\s*:/);
    assert.doesNotMatch(smoke, /WIX_EDITOR_PREVIEW|WIX_PREVIEW_URL/);
});

test("public site smoke reports an undetected booking widget separately from site navigation", () => {
    const outcome = deriveSmokeOutcome({
        pageCount: 1,
        pageErrors: [],
        navigationFailures: [],
        resourceFailures: [],
        bookingWidgetChecks: [],
        bookingFailures: [],
    });
    assert.deepEqual(outcome, {
        result: "PASS_SITE_SMOKE",
        bookingWidgetStatus: "NOT_DETECTED",
    });
});

test("detected booking widget failures remain a smoke failure", () => {
    const outcome = deriveSmokeOutcome({
        pageCount: 1,
        pageErrors: [],
        navigationFailures: [],
        resourceFailures: [],
        bookingWidgetChecks: [{ route: "/reservas" }],
        bookingFailures: [{ reason: "BOOKING_WIDGET_NOT_READY" }],
    });
    assert.deepEqual(outcome, {
        result: "FAIL_SITE_SMOKE",
        bookingWidgetStatus: "FAIL",
    });
});

test("detected and ready booking widget is reported separately from site navigation", () => {
    const outcome = deriveSmokeOutcome({
        pageCount: 1,
        pageErrors: [],
        navigationFailures: [],
        resourceFailures: [],
        bookingWidgetChecks: [{ route: "/reservas" }],
        bookingFailures: [],
    });
    assert.deepEqual(outcome, {
        result: "PASS_SITE_SMOKE",
        bookingWidgetStatus: "READY",
    });
});

test("runtime evidence redacts credentials, email addresses, keys and URLs", () => {
    const evidence = redactText(
        "Bearer eyJhbGciOi.test user@example.com sk_live_123456 https://example.test/path?token=secret"
    );
    assert.doesNotMatch(evidence, /eyJhbGciOi\.test|user@example\.com|sk_live_123456|token=secret/);
    assert.match(evidence, /\[REDACTED_AUTH\]/);
    assert.match(evidence, /\[REDACTED_EMAIL\]/);
    assert.match(evidence, /\[REDACTED_KEY\]/);
    assert.match(evidence, /\[REDACTED_URL\]/);
});

test("booking widget probe errors fail even when readiness check could not be recorded", () => {
    const outcome = deriveSmokeOutcome({
        pageCount: 1,
        pageErrors: [],
        navigationFailures: [],
        resourceFailures: [],
        bookingWidgetChecks: [],
        bookingFailures: [{ reason: "BOOKING_WIDGET_CHECK_FAILED" }],
    });
    assert.deepEqual(outcome, {
        result: "FAIL_SITE_SMOKE",
        bookingWidgetStatus: "FAIL",
    });
});

const bookingRuntimeWorkflowUrl = new URL("../../../.github/workflows/wix-booking-preview-runtime.yml", import.meta.url);
const bookingRuntimeRunnerUrl = new URL("../../../scripts/wix-booking-preview-runtime-e2e.mjs", import.meta.url);

test("booking Runtime E2E is manual-only and requires explicit sandbox-write approval", async () => {
    const workflow = await readFile(bookingRuntimeWorkflowUrl, "utf8");
    assert.match(workflow, /^  workflow_dispatch:/m);
    assert.doesNotMatch(workflow, /^  push:/m);
    assert.doesNotMatch(workflow, /^  pull_request:/m);
    assert.match(workflow, /confirm_sandbox_writes:/);
    assert.match(workflow, /confirm_notifications_guarded:/);
    assert.match(workflow, /this workflow cannot inspect or change routing/);
    assert.match(workflow, /default: false/);
    assert.match(workflow, /if: inputs\.confirm_sandbox_writes == true && inputs\.confirm_notifications_guarded == true/);
    assert.match(workflow, /WIX_BOOKING_NOTIFICATIONS_ATTESTED: YES/);
    assert.match(workflow, /WIX_BOOKING_TARGET: preview/);
    assert.match(workflow, /WIX_BOOKING_E2E_MODE: sandbox-write/);
    assert.match(workflow, /default: "https:\/\/www\.marianmadrid\.es\/\?rc=test-site"/);
    assert.match(workflow, /secrets\.WIX_BOOKING_MEMBER_STORAGE_STATE_JSON/);
    assert.match(workflow, /secrets\.WIX_BOOKING_STORAGE_STATE_JSON \|\| secrets\.WIX_BOOKING_MEMBER_STORAGE_STATE_JSON/);
    assert.match(workflow, /secrets\.WIX_BOOKING_TEST_NAME/);
    assert.match(workflow, /secrets\.WIX_BOOKING_TEST_EMAIL/);
    assert.match(workflow, /secrets\.WIX_BOOKING_TEST_PHONE/);
    assert.match(workflow, /BOOKING_TEST_IDENTITY_SECRETS=VALIDATED/);
    assert.match(workflow, /Payment mode: .*report\.paymentMode/);
    assert.match(workflow, /Test identity verified: .*report\.testIdentityVerified/);
    assert.match(workflow, /Notification routing: .*report\.notificationRouting/);
    assert.match(workflow, /Remove private QA member state/);
    assert.match(workflow, /Initialize private QA member state path/);
    assert.match(workflow, /WIX_BOOKING_STORAGE_STATE_PATH=\$RUNNER_TEMP\/mm-booking-preview\/storage-state\.json/);
    assert.doesNotMatch(workflow, /WIX_BOOKING_STORAGE_STATE_PATH:\s*\$\{\{\s*runner\.temp/);
    assert.doesNotMatch(workflow, /wix publish|--publish|WIX_RUNTIME_URL|WIX_TPV_E2E_ALLOW_WRITES/);
});

test("booking Runtime runner is Preview-only, discovers both service types and enforces the secret-backed QA identity", async () => {
    const runner = await readFile(bookingRuntimeRunnerUrl, "utf8");
    assert.match(runner, /assert\.equal\(runtimeTarget, "preview"/);
    assert.match(runner, /assert\.equal\(executionMode, "sandbox-write"/);
    assert.match(runner, /BOOKING_RUNTIME_NOTIFICATION_ROUTING_NOT_ATTESTED/);
    assert.match(runner, /hostname, "www\.marianmadrid\.es"/);
    assert.match(runner, /searchParams\.get\("rc"\), "test-site", label \+ "_MUST_IDENTIFY_PREVIEW_SANDBOX"/);
    assert.match(runner, /async function discoverBookingRoutes/);
    assert.match(runner, /SIMPLE_BOOKING_ROUTE_NOT_DISCOVERED/);
    assert.match(runner, /DUAL_BOOKING_ROUTE_NOT_DISCOVERED/);
    assert.match(runner, /window === window\.parent/);
    assert.match(runner, /event\.source !== window\.parent/);
    assert.match(runner, /message\.status, "SUCCESS"/);
    assert.match(runner, /message\.bookingIds\.length, testCase\.dual \? 2 : 1/);
    assert.match(runner, /message\.requiresPayment, false/);
    assert.match(runner, /message\.channelType, "PRESENCIAL"/);
    assert.match(runner, /BOOKING_TEST_NAME_SECRET_REQUIRED/);
    assert.match(runner, /BOOKING_TEST_EMAIL_SECRET_INVALID/);
    assert.match(runner, /BOOKING_TEST_PHONE_SECRET_INVALID/);
    assert.match(runner, /_QA_IDENTITY_MISMATCH/);
    assert.match(runner, /paymentMode: "PRESENCIAL_OFFLINE; PAYMENT_FLOW_NOT_TESTED; NO_REAL_CHARGE"/);
    assert.match(runner, /PAYMENT_FLOW_NOT_TESTED/);
    assert.match(runner, /MANUAL_ATTESTATION; NATIVE_WIX_BOOKINGS_SETTINGS_NOT_VERIFIED/);
    assert.match(runner, /PAYMENT_REQUEST_OBSERVED/);
    assert.match(runner, /cleanup: "RETAINED_IN_PREVIEW_SANDBOX_FOR_MANUAL_INSPECTION"/);
    assert.doesNotMatch(runner, /value="ONLINE"|channelType:\s*"ONLINE"|wix\.publish|GenUI/);
});

test("canonical npm test discovers offline test files only and never executes Runtime runners through Wix mocks", async () => {
    const runAllUrl = new URL("./run-all.mjs", import.meta.url);
    const suiteRunnerUrl = new URL("./suiteRunner.mjs", import.meta.url);
    const [runAll, suiteRunner] = await Promise.all([
        readFile(runAllUrl, "utf8"),
        readFile(suiteRunnerUrl, "utf8"),
    ]);
    assert.ok(runAll.includes("OFFLINE: ejecuta exclusivamente suites *.test.mjs"));
    assert.ok(runAll.includes("f.endsWith('.test.mjs')"));
    assert.ok(!runAll.includes("f.endsWith('.runner.mjs')"));
    assert.ok(runAll.includes("f.startsWith('_dbg')"));
    assert.ok(runAll.includes("runSuites"));
    assert.ok(runAll.includes('mode: "all"'));
    assert.ok(suiteRunner.includes("loaderUrl"));
    assert.ok(suiteRunner.includes('pathToFileURL(join(here, "loader.mjs"))'));
    assert.ok(suiteRunner.includes("tests > 0 && fail === 0 && pass > 0"));
});

test("Layer 1 and Layer 2 have disjoint suite membership; AEAT fiscal ledger runs in Layer 2", async () => {
    const [layer1Source, layer2Source] = await Promise.all([
        readFile(new URL("./run-layer1.mjs", import.meta.url), "utf8"),
        readFile(new URL("./run-layer2.mjs", import.meta.url), "utf8"),
    ]);
    const extractSuites = (source, label) => {
        const match = source.match(/const suites = \[([\s\S]*?)\];/);
        assert.ok(match, label + " must declare its suite list");
        return [...match[1].matchAll(/"([^"]+\.test\.mjs)"/g)].map(([, name]) => name);
    };
    const layer1Suites = extractSuites(layer1Source, "Layer 1");
    const layer2Suites = extractSuites(layer2Source, "Layer 2");
    const overlap = layer1Suites.filter((suite) => layer2Suites.includes(suite));
    assert.deepEqual(overlap, [], "a test suite must execute in only one layer gate");
    assert.ok(layer2Suites.includes("aeatFiscalLedger.test.mjs"));
    assert.ok(!layer1Suites.includes("aeatFiscalLedger.test.mjs"));
});

test("backend offline quality workflow publishes per-check job summary without claiming Wix Runtime", async () => {
    const workflowUrl = new URL("../../../.github/workflows/backend-offline-quality.yml", import.meta.url);
    const workflow = await readFile(workflowUrl, "utf8");
    assert.match(workflow, /name: Publish offline quality summary/);
    assert.ok(workflow.includes("if: always()"));
    assert.ok(workflow.includes("$GITHUB_STEP_SUMMARY"));
    for (const stepId of ["package-lock", "runner-syntax", "critical-deps", "install-deps", "npm-audit", "verifactu-compat", "layer1", "layer2", "offline-suite", "verify-cart", "verify-transactions", "verify-tpv", "eslint"]) {
        assert.ok(workflow.includes("steps." + stepId + ".outcome"), "missing observed outcome for " + stepId);
    }
    assert.ok(workflow.includes("no ejecuta Wix Preview/Runtime"));
    assert.ok(workflow.includes("no escribe en CMS"));
});

test("active non-fiscal workflows use explicit Bash, traceable run names and immutable action refs", async () => {
    const paths = [
        "../../../.github/workflows/backend-offline-quality.yml",
        "../../../.github/workflows/wix-booking-preview-runtime.yml",
        "../../../.github/workflows/wix-preview-sandbox-tpv.yml",
        "../../../.github/workflows/wix-published-site-runtime.yml",
        "../../../.github/workflows/secret-scan.yml",
    ];
    for (const relativePath of paths) {
        const workflow = await readFile(new URL(relativePath, import.meta.url), "utf8");
        assert.match(workflow, /^run-name: /m, relativePath + " must identify each run");
        assert.match(workflow, /^defaults:\n  run:\n    shell: bash$/m, relativePath + " must use explicit Bash with pipefail");
        assert.doesNotMatch(workflow, /^  pull_request_target:/m, relativePath + " must not use privileged pull_request_target");
        assert.match(workflow, /persist-credentials: false/, relativePath + " must not persist checkout credentials");
        const actionLines = workflow.match(/^\s+uses:\s+[^\n]+$/gm) || [];
        assert.ok(actionLines.length > 0, relativePath + " must declare its external actions");
        for (const actionLine of actionLines) {
            assert.match(actionLine, /@[0-9a-f]{40}(?:\s+#.*)?$/, "action must be pinned to a full commit SHA: " + actionLine.trim());
        }
    }
});

test("security and offline quality commit statuses distinguish cancellation from failure", async () => {
    const secretScan = await readFile(new URL("../../../.github/workflows/secret-scan.yml", import.meta.url), "utf8");
    assert.match(secretScan, /name: Publish secret scanning summary/);
    assert.match(secretScan, /\$GITHUB_STEP_SUMMARY/);
    assert.match(secretScan, /steps\.gitleaks\.outcome/);
    assert.match(secretScan, /job\.status == 'cancelled' && 'error'/);

    const backendQuality = await readFile(new URL("../../../.github/workflows/backend-offline-quality.yml", import.meta.url), "utf8");
    assert.match(backendQuality, /job\.status == 'cancelled' && 'error'/);
    assert.match(backendQuality, /Backend quality gates cancelled/);
});


test("Wix Runtime workflows propagate the isolated Playwright module path through GITHUB_ENV", async () => {
    const paths = [
        "../../../.github/workflows/wix-booking-preview-runtime.yml",
        "../../../.github/workflows/wix-preview-sandbox-tpv.yml",
        "../../../.github/workflows/wix-published-site-runtime.yml",
    ];
    for (const relativePath of paths) {
        const workflow = await readFile(new URL(relativePath, import.meta.url), "utf8");
        const exportsPlaywrightPathDirectly = workflow.includes(
            'echo "PLAYWRIGHT_MODULE_ROOT=$RUNNER_TEMP/playwright/node_modules" >> "$GITHUB_ENV"',
        );
        const exportsPlaywrightPathViaVariable =
            workflow.includes('PLAYWRIGHT_MODULE_ROOT="$RUNNER_TEMP/playwright/node_modules"') &&
            workflow.includes('echo "PLAYWRIGHT_MODULE_ROOT=$PLAYWRIGHT_MODULE_ROOT" >> "$GITHUB_ENV"');
        assert.ok(
            exportsPlaywrightPathDirectly || exportsPlaywrightPathViaVariable,
            relativePath + " must export the isolated Playwright path between steps",
        );
        assert.ok(
            !workflow.includes("PLAYWRIGHT_MODULE_ROOT: ${{ runner.temp }}"),
            relativePath + " must not redeclare the runner path in a step env expression",
        );
        assert.ok(
            workflow.includes('test -n "${PLAYWRIGHT_MODULE_ROOT:-}"'),
            relativePath + " must fail clearly if the propagated Playwright path is missing",
        );
    }
});


test("project index and Runtime runbook accurately describe current read-only entrypoints", async () => {
    const indexUrl = new URL("../../../docs/INDEX.md", import.meta.url);
    const runbookUrl = new URL("../../../docs/PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md", import.meta.url);
    const stateUrl = new URL("../../../docs/STATE-NOW.md", import.meta.url);
    const [index, runbook, state] = await Promise.all([
        readFile(indexUrl, "utf8"),
        readFile(runbookUrl, "utf8"),
        readFile(stateUrl, "utf8"),
    ]);

    assert.match(index, /\[STATE-NOW\]/);
    assert.match(index, /Backend Velo.*TPV v3/);
    assert.match(index, /Preview Sandbox reservas simples\/duales/);
    assert.match(index, /Auditorías y evidencias fechadas/);

    assert.match(runbook, /No ejecutar `wix preview` ni `wix publish` como prueba/);
    assert.match(runbook, /workflows manuales de Preview/);
    assert.match(runbook, /wix preview/);
    assert.doesNotMatch(runbook, /Wix CLI Preview y su workflow han sido retirados del repositorio/);

    const functionalHead = state.match(/Baseline funcional previo a barreras de seguridad verificado:\*\* `([a-f0-9]{40})`/);
    assert.ok(functionalHead, "STATE-NOW must identify the verified functional baseline");
    assert.equal(functionalHead[1], "b4c6b495c49b4bcf462686b06608d0c91e8d7220");
    assert.match(state, /misma colección física `MovimientosCaja`/);
    assert.match(state, /No hay dos colecciones físicas ni una caja unificada/);
    assert.match(state, /Release comercial permanece \*\*NO-GO\*\*/);
});
