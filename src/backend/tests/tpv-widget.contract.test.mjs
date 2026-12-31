import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { createWidgetBridge, MESSAGE_TYPES } from "../../public/widgetBridge.js";

const repoRoot = new URL("../../../", import.meta.url);
const repoRootPath = fileURLToPath(repoRoot);
const source = (path) => readFile(
    path.startsWith("#") ? resolve(repoRootPath, path) : new URL(path, repoRoot),
    "utf8"
);

async function waitFor(predicate, timeoutMs = 1500) {
    const startedAt = Date.now();
    while (!predicate()) {
        if (Date.now() - startedAt > timeoutMs) {
            throw new Error("TPV_BRIDGE_TEST_TIMEOUT");
        }
        await new Promise((resolveWait) => setTimeout(resolveWait, 5));
    }
}

function createWidgetHarness() {
    let handler = null;
    const posted = [];
    return {
        posted,
        widget: {
            onMessage(callback) {
                handler = callback;
                return () => { handler = null; };
            },
            postMessage(message) {
                posted.push(message);
            },
        },
        emit(data) {
            assert.equal(typeof handler, "function", "bridge message listener must be registered");
            handler({ data });
        },
    };
}

function readyMessage(nonce, refresh = false, messageId = "ready-test") {
    return {
        type: MESSAGE_TYPES.READY,
        version: 1,
        messageId,
        payload: {
            component: "htmlTPV",
            protocolVersion: 1,
            nonce,
            ...(refresh ? { refresh: true } : {}),
        },
    };
}


test("TPV bridge executes initial handshake and explicit permission refresh with nonce continuity", async () => {
    const harness = createWidgetHarness();
    const bridgeErrors = [];
    const bridge = createWidgetBridge(harness.widget, {
        allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT],
        transport: "wix-html-component",
        handshakeTimeoutMs: 25,
        contextTimeoutMs: 500,
        contextAttemptTimeoutMs: 500,
        onContextReady: async (ready) => ({
            nonce: ready.payload.nonce,
            status: "SUCCESS",
            data: {
                component: "htmlTPV",
                protocolVersion: 1,
                contextRefresh: ready.payload.refresh === true,
            },
        }),
        onError: (error) => bridgeErrors.push(error.code),
    });

    try {
        harness.emit(readyMessage("nonce-initial", false, "ready-initial"));
        await waitFor(() => harness.posted.length === 1, 4000);
        assert.equal(harness.posted[0].type, MESSAGE_TYPES.CONTEXT);
        assert.equal(harness.posted[0].payload.nonce, "nonce-initial");
        assert.equal(harness.posted[0].payload.data.contextRefresh, false);
        assert.equal(bridge.handshakeCompleted, true);

        harness.emit(readyMessage("nonce-refresh", true, "ready-refresh"));
        await waitFor(() => harness.posted.length === 2);
        assert.equal(harness.posted[1].type, MESSAGE_TYPES.CONTEXT);
        assert.equal(harness.posted[1].payload.nonce, "nonce-refresh");
        assert.equal(harness.posted[1].payload.data.contextRefresh, true);

        await new Promise((resolveWait) => setTimeout(resolveWait, 40));
        assert.equal(bridgeErrors.includes("WIDGET_HANDSHAKE_TIMEOUT"), false,
            "a completed initial handshake and later refresh must not trip the watchdog");
    } finally {
        bridge.destroy();
    }
});

test("TPV bridge echoes and enforces the iframe peer bridge ID on context and requests", async () => {
    const harness = createWidgetHarness();
    const peerBridgeId = "tpv-bridge-peer-123456";
    let handled = 0;
    const bridge = createWidgetBridge(harness.widget, {
        allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT, "CASHIER_STATE"],
        transport: "wix-html-component",
        usePeerBridgeId: true,
        onContextReady: async (ready) => ({
            nonce: ready.payload.nonce,
            status: "SUCCESS",
            data: { component: "htmlTPV", protocolVersion: 1 },
        }),
        onWidgetMessage: async (message, reply) => {
            if (message.type === MESSAGE_TYPES.READY) return;
            handled += 1;
            reply("CASHIER_STATE_RES", { status: "SUCCESS", data: { ok: true } }, message);
        },
    });

    try {
        harness.emit({
            ...readyMessage("nonce-peer", false, "ready-peer"),
            bridgeId: peerBridgeId,
            requestId: "ready-peer",
        });
        await waitFor(() => harness.posted.length === 1);
        assert.equal(harness.posted[0].bridgeId, peerBridgeId);
        assert.equal(harness.posted[0].requestId, harness.posted[0].messageId);

        harness.emit({
            type: "CASHIER_STATE",
            version: 1,
            bridgeId: "wrong-peer-id",
            messageId: "request-wrong",
            requestId: "request-wrong",
            payload: {},
        });
        assert.equal(handled, 0, "a request from another bridge identity must be rejected");

        harness.emit({
            type: "CASHIER_STATE",
            version: 1,
            bridgeId: peerBridgeId,
            messageId: "request-without-correlation",
            payload: {},
        });
        assert.equal(handled, 0, "a request without an explicit requestId must be rejected");

        harness.emit({
            type: "CASHIER_STATE",
            version: 1,
            bridgeId: peerBridgeId,
            messageId: "request-valid",
            requestId: "request-valid",
            payload: {},
        });
        await waitFor(() => harness.posted.length === 2);
        assert.equal(handled, 1);
        assert.equal(harness.posted[1].bridgeId, peerBridgeId);
        assert.equal(harness.posted[1].messageId, "request-valid");
        assert.equal(harness.posted[1].requestId, "request-valid");
    } finally {
        bridge.destroy();
    }
});

test("TPV bridge queues a refresh received while context bootstrap is in flight", async () => {
    const harness = createWidgetHarness();
    let releaseInitial;
    let contextCalls = 0;
    const initialContext = new Promise((resolveContext) => { releaseInitial = resolveContext; });
    const bridge = createWidgetBridge(harness.widget, {
        allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT],
        transport: "wix-html-component",
        handshakeTimeoutMs: 500,
        contextTimeoutMs: 1200,
        contextAttemptTimeoutMs: 1000,
        onContextReady: async (ready) => {
            contextCalls += 1;
            if (contextCalls === 1) return initialContext;
            return {
                nonce: ready.payload.nonce,
                status: "SUCCESS",
                data: { component: "htmlTPV", protocolVersion: 1, contextRefresh: true },
            };
        },
    });

    try {
        harness.emit(readyMessage("nonce-first", false, "ready-first"));
        await waitFor(() => contextCalls === 1);
        harness.emit(readyMessage("nonce-latest", true, "ready-latest"));
        releaseInitial({
            nonce: "nonce-first",
            status: "SUCCESS",
            data: { component: "htmlTPV", protocolVersion: 1, contextRefresh: false },
        });
        await waitFor(() => harness.posted.length === 2);
        assert.equal(contextCalls, 2);
        assert.equal(harness.posted[0].payload.nonce, "nonce-first");
        assert.equal(harness.posted[1].payload.nonce, "nonce-latest");
        assert.equal(harness.posted[1].payload.data.contextRefresh, true);
    } finally {
        bridge.destroy();
    }
});

test("TPV bridge requires a 256-bit nonce before accepting READY", () => {
    const harness = createWidgetHarness();
    const bridgeErrors = [];
    const bridge = createWidgetBridge(harness.widget, {
        allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT],
        transport: "wix-html-component",
        requireNonce: true,
        onContextReady: async (ready) => ({
            nonce: ready.payload.nonce,
            status: "SUCCESS",
            data: { component: "htmlTPV", protocolVersion: 1 },
        }),
        onError: (error) => bridgeErrors.push(error.code),
    });

    try {
        harness.emit(readyMessage("a".repeat(32), false, "ready-short-nonce"));
        assert.equal(bridge.handshakeCompleted, false);
        assert.ok(bridgeErrors.includes("WIDGET_NONCE_INVALID"));

        harness.emit(readyMessage("a".repeat(64), false, "ready-valid-nonce"));
        assert.equal(bridge.handshakeCompleted, true);
    } finally {
        bridge.destroy();
    }
});

test("TPV bridge cancels a pending exponential context retry when destroyed", async () => {
    const harness = createWidgetHarness();
    let contextCalls = 0;
    let retryScheduled = false;
    const bridge = createWidgetBridge(harness.widget, {
        allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT],
        transport: "wix-html-component",
        handshakeTimeoutMs: 1000,
        contextTimeoutMs: 5000,
        contextAttemptTimeoutMs: 1000,
        onContextReady: async () => {
            contextCalls += 1;
            throw Object.assign(new Error("TEMPORARY_CONTEXT_FAILURE"), {
                code: "TEMPORARY_CONTEXT_FAILURE",
            });
        },
        onError: (error) => {
            if (error.code === "WIDGET_CONTEXT_RETRY") retryScheduled = true;
        },
    });

    harness.emit(readyMessage("b".repeat(64), false, "ready-destroy-retry"));
    await waitFor(() => retryScheduled);
    bridge.destroy();
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal(contextCalls, 1, "destroy must cancel the scheduled retry before a second bootstrap");
    assert.equal(harness.posted.length, 0, "destroyed bridge must not publish a late context");
});

test("TPV bridge does not retry timed-out bootstrap reads that Wix cannot cancel", async () => {
    const harness = createWidgetHarness();
    let contextCalls = 0;
    const bridge = createWidgetBridge(harness.widget, {
        allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT],
        transport: "wix-html-component",
        handshakeTimeoutMs: 1000,
        contextTimeoutMs: 1000,
        contextAttemptTimeoutMs: 20,
        onContextReady: async () => {
            contextCalls += 1;
            return new Promise(() => {});
        },
    });

    try {
        harness.emit(readyMessage("c".repeat(64), false, "ready-context-timeout"));
        await waitFor(() => harness.posted.length === 1);
        assert.equal(contextCalls, 1, "a timed-out, non-cancellable bootstrap must not be duplicated");
        assert.equal(harness.posted[0].payload.status, "ERROR");
        assert.equal(harness.posted[0].payload.data.contextStatus, "UNAVAILABLE");
        assert.equal(harness.posted[0].payload.error.code, "WIDGET_CONTEXT_TIMEOUT");
    } finally {
        bridge.destroy();
    }
});

test("TPV bridge reports context failures without inventing custom permission state", async () => {
    const harness = createWidgetHarness();
    const bridgeErrors = [];
    let contextCalls = 0;
    const bridge = createWidgetBridge(harness.widget, {
        allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT],
        transport: "wix-html-component",
        handshakeTimeoutMs: 500,
        contextTimeoutMs: 5000,
        contextAttemptTimeoutMs: 500,
        onContextReady: async () => {
            contextCalls += 1;
            throw Object.assign(new Error("TPV_CONTEXT_UNAVAILABLE"), { code: "TPV_CONTEXT_UNAVAILABLE" });
        },
        onError: (error) => bridgeErrors.push(error.code),
    });

    try {
        harness.emit(readyMessage("nonce-denied", false, "ready-denied"));
        await waitFor(() => harness.posted.length === 1, 4000);
        assert.equal(contextCalls, 3, "context failures retry without classifying authorization errors");
        assert.equal(harness.posted[0].type, MESSAGE_TYPES.CONTEXT);
        assert.equal(harness.posted[0].payload.nonce, "nonce-denied");
        assert.equal(harness.posted[0].payload.status, "ERROR");
        assert.equal(harness.posted[0].payload.data.contextStatus, "UNAVAILABLE");
        assert.equal(Object.prototype.hasOwnProperty.call(harness.posted[0].payload.data, "access"), false);
        assert.equal(Object.prototype.hasOwnProperty.call(harness.posted[0].payload.data, "permissions"), false);
        assert.ok(bridgeErrors.includes("WIDGET_CONTEXT_FAILED"));
    } finally {
        bridge.destroy();
    }
});

test("TPV page attaches the shared controller to the existing #htmlTPV component", async () => {
    const page = await source("src/pages/TPV.yl5th.js");
    const controller = await source("src/public/tpvPageController.js");
    const bridge = await source("src/public/widgetBridge.js");
    const html = await source("#htmlTPV.txt");
    assert.match(html, /function resolveParentOrigin/);
    assert.match(html, /window\.parent\.postMessage\(\{\s*\.\.\.message,\s*payload\s*\},\s*PARENT_ORIGIN\)/);
    assert.doesNotMatch(html, /window\.parent\.postMessage\([^;]*,\s*["']\*["']\)/);
    assert.match(html, /"https:\/\/www\.marianmadrid\.es"/);
    assert.match(html, /"https:\/\/marianmadrid\.es"/);
    const originResolver = html.slice(
        html.indexOf("function resolveParentOrigin()"),
        html.indexOf("const PARENT_ORIGIN = resolveParentOrigin()")
    );
    assert.match(originResolver, /isTrustedParentOrigin\(origin\)/);
    assert.match(html, /TRUSTED_WIX_PARENT_SUFFIXES/);
    assert.match(html, /parsed\.protocol !== "https:"/);
    assert.match(originResolver, /ancestorOrigins\?\.\[0\], document\.referrer/);
    assert.match(originResolver, /return null;/);
    assert.match(html, /function isParentMessageAllowed\(event\)/);
    assert.match(html, /event\?\.source !== window\.parent/);
    assert.match(html, /origin === "null"/);
    assert.match(html, /if \(!origin \|\| origin === "null"\) return false/);
    assert.doesNotMatch(originResolver, /PREVIEW_FALLBACK_ORIGIN|PARENT_ORIGIN_CANDIDATES/);
    assert.doesNotMatch(html, /nachoortegazgz-marianmadrid\.editor\.wix\.com/);
    assert.doesNotMatch(html, /return PARENT_ORIGIN_ALLOWLIST\[0\]/);
    assert.match(page, /\$w\("#htmlTPV"\)/);
    assert.match(page, /initializeTpvPage\(widget\)/);
    assert.match(controller, /export function initializeTpvPage\(widget\)/);
    assert.match(controller, /createWidgetBridge/);
    assert.match(controller, /transport: "wix-html-component"/);
    assert.doesNotMatch(controller, /allowOpaqueOrigin: true/);
    assert.doesNotMatch(controller, /ALLOWED_ORIGIN\s*=\s*["']\*["']/);
    assert.match(bridge, /widgetElement\.onMessage/);
    assert.match(bridge, /widgetElement\.postMessage/);
});

test("TPV controller imports operational WebMethods and no longer imports the separate test runtime", async () => {
    const controller = await source("src/public/tpvPageController.js");
    const html = await source("#htmlTPV.txt");
    const modules = {
        "src/backend/tpv/tpvCaja.web.js": ["obtenerEstadoCaja", "abrirSesionCaja"],
        "src/backend/tpv/tpvVentas.web.js": ["validarVentaBorrador", "registrarVenta"],
        "src/backend/tpv/tpvMovimientos.web.js": ["registrarMovimientoCaja"],
        "src/backend/tpv/tpvExport.web.js": ["exportarMovimientosCaja", "exportarAuditoriaTPV"],
        "src/backend/tpv/tpvCierres.web.js": ["obtenerResumenCaja", "generarTicketX", "generarCierreZ"],
        "src/backend/tpv/tpvAuditoria.web.js": ["obtenerAuditoriaTPV"],
        "src/backend/tpv/tpvCatalogo.web.js": ["obtenerServicios", "obtenerProductos", "obtenerVariantesProducto", "buscarClientesTPV"],
        "src/backend/tpv/tpvUtils.web.js": ["obtenerConfiguracionTPV"],
    };
    for (const [path, names] of Object.entries(modules)) {
        const content = await source(path);
        const moduleName = path.split("/").pop().replace(".js", "");
        assert.ok(controller.includes('from "backend/tpv/' + moduleName + '"'), "controller must import " + moduleName);
        for (const name of names) {
            assert.match(content, new RegExp("export const " + name + " = webMethod\\("), path + " must export " + name);
            assert.ok(controller.includes(name), "controller must consume " + name);
        }
    }
    assert.doesNotMatch(controller, /tpvTestRuntime\.web|registrarVentaPrueba|testRuntimeAvailable/);
    const nativeCommerce = await source("src/backend/tpv/tpvNativeCommerce.js");
    assert.doesNotMatch(controller, /PAYMENT_SIMULATE|tpvPaymentSimulation/);
    assert.doesNotMatch(html, /simulatePayment|paymentSimulationResult|PAYMENT_SIMULATE/);
    assert.match(nativeCommerce, /addTpvNativeOfflinePayment/);
    assert.match(nativeCommerce, /offlinePayment: true/);
});

test("TPV controller dispatches widget requests to canonical backend methods", async () => {
    const controller = await source("src/public/tpvPageController.js");
    const html = await source("#htmlTPV.txt");
    const types = [
        "CASHIER_STATE", "SESSION_OPEN", "CATALOG_SERVICES", "CATALOG_PRODUCTS", "CATALOG_VARIANTS",
        "CUSTOMERS_SEARCH", "SALE_REGISTER", "SALE_VALIDATE", "CASH_MOVEMENT",
        "TICKET_X", "TICKET_Z", "SESSION_SUMMARY", "AUDIT_LIST",
        "CASH_MOVEMENTS_EXPORT", "AUDIT_EXPORT",
    ];
    for (const type of types) {
        assert.ok(controller.includes('"' + type + '"'), "controller must dispatch " + type);
        assert.ok(html.includes('"' + type + '"'), "HTML widget must send " + type);
        assert.ok(html.includes(type + "_RES") || html.includes('const responseType = type + "_RES"'),
            "HTML widget must receive " + type + "_RES");
    }
    assert.doesNotMatch(controller, /accessOnly|refreshScope/);


    assert.match(html, /function applyCatalogBootstrap\(bootstrap\)[\s\S]*?renderCatalog\(catalogResult\.data\.items\)/);
    assert.match(html, /loadCatalog\(state\.catalogKind \|\| "SERVICES"\)/);
    assert.match(html, /renderSession\(cashier\.data\)/);
    assert.match(html, /contactId: state\.customerIdentityId \|\| null/);
    assert.match(html, /externalPaymentReference/);
    assert.match(html, /externalPaymentConfirmed/);
    assert.match(html, /externalPaymentConfirmed: true/);
    assert.doesNotMatch(html, /simulatePayment|paymentSimulationResult|PAYMENT_SIMULATE/);
    assert.match(controller, /case "CASHIER_STATE":[\s\S]*?return obtenerEstadoCaja\(\)/);
    assert.doesNotMatch(controller, /CASHIER_BOOTSTRAP|inicializarCaja/);
    assert.match(controller, /case "SALE_VALIDATE":[\s\S]*?return validarVentaBorrador\(\{[\s\S]*?lineas,[\s\S]*?pagos: normalizeSalePayments\(payload\.payments\)/);
    assert.match(controller, /case "SALE_REGISTER":[\s\S]*?return registrarVenta\(\{/);
    assert.match(controller, /case "AUDIT_LIST":[\s\S]*?return obtenerAuditoriaTPVLista\(/);
    assert.match(controller, /case "REFUND":[\s\S]*?return solicitarDevolucionTPV\(/);
    assert.doesNotMatch(controller, /registrarDevolucion/);
    assert.match(controller, /reply\(message\.type \+ "_RES", result, message\)/);
    assert.match(controller, /idempotencyKey\(message, payload\)/);
    assert.match(controller, /saleUuidV4Key\(payload\.idempotencyKey\)/);
    assert.doesNotMatch(controller, /tpvTestRuntime\.web|registrarVentaPrueba/);
    assert.match(html, /state\.saleQuote\.saleReady !== true/);
    assert.doesNotMatch(html, /state\.capabilities/);
    assert.match(controller, /pagos: normalizeSalePayments\(payload\.payments\)/);
    assert.match(html, /Efectivo, tarjeta con datáfono externo o Bizum/);
    assert.match(controller, /toMinorUnitsExact\(amount, 2, true\)/);
});

test("TPV widget gates manager-only controls using server-resolved access context", async () => {
    const html = await source("#htmlTPV.txt");
    const controller = await source("src/public/tpvPageController.js");
    const sales = await source("src/backend/tpv/tpvVentas.web.js");
    assert.doesNotMatch(controller, /obtenerPermisosTPV|TPV_PERMISSION_READ_FAILED/);
    assert.doesNotMatch(html, /obtenerPermisosTPV|BUTTON_CAPABILITIES/);
    assert.doesNotMatch(controller, /(?:^|[^A-Z_])SESSION_CLOSE(?:[^A-Z_]|$)|cerrarSesionCaja/);
    assert.doesNotMatch(html, /operationalWritesAvailable|permissionsStatus|accessState|accessCanOperate/);
    assert.match(controller, /getTpvAccessContext/);
    assert.match(controller, /access: accessResult/);
    assert.match(html, /CONTROL_CAPABILITY_BY_ID/);
    assert.match(html, /state\.access\?\.authorized === true/);
    assert.match(html, /state\.access\?\.isManager === true/);
    assert.match(html, /element\.hidden = !hasAccess \|\| !capabilityGranted/);
    assert.match(html, /\.cash-sync-banner\[hidden\], \.session-bar\[hidden\], \.grid\[hidden\] \{ display: none !important; \}/);
    assert.match(html, /if \(mainGrid\) mainGrid\.hidden = !hasAccess/);
    assert.match(html, /if \(hadAccess && !state\.access\.authorized\) clearUnauthorizedUiState\(\)/);
    assert.match(html, /function clearUnauthorizedUiState\(\)/);
    assert.match(html, /closeModal\(\)/);
    assert.match(html, /sessionStorage\.removeItem\("tpv_last_sale"\)/);
    assert.match(html, /sessionStorage\.removeItem\("tpv_last_receipt"\)/);
    assert.match(html, /state\.quoteSequence \+= 1/);
    assert.match(html, /refresh\.hidden = !hasAccess/);
    assert.doesNotMatch(html, /perfil activo de Bookings Staff autorizado/);
    assert.match(html, /exportZCurrent/);
    assert.match(html, /exportZMonthly/);
    assert.match(html, /exportZCurrent"\)\.onclick[\s\S]*?Z_CLOSURES_EXPORT/);
    assert.match(html, /exportZMonthly"\)\.onclick[\s\S]*?Z_MONTHLY_EXPORT/);
    assert.match(html, /zExportMonthGroup\.hidden = state\.access\?\.canExport !== true/);
    const sessionRequiredStart = html.indexOf("const SESSION_REQUIRED_CONTROLS");
    const managerOnlyStart = html.indexOf("const CONTROL_CAPABILITY_BY_ID", sessionRequiredStart);
    assert.ok(sessionRequiredStart >= 0 && managerOnlyStart > sessionRequiredStart);
    assert.doesNotMatch(html.slice(sessionRequiredStart, managerOnlyStart), /exportZCurrent/);
    assert.match(html, /exportZCurrent\.disabled = state\.access\?\.canExport !== true \|\| state\.busy \|\| !state\.session\?\.sessionId/);
    assert.ok(html.includes('!/^\\d{4}-\\d{2}$/.test'));
    assert.doesNotMatch(html, /id="refund"[^>]*disabled/);
    assert.match(html, /\$\("refund"\)\.onclick = \(\) => \{/);
    assert.match(html, /Devolución en efectivo/);
    assert.match(controller, /case "REFUND":[\s\S]*?return solicitarDevolucionTPV\(/);
    assert.doesNotMatch(html, /PERMANENTLY_DISABLED|data-requires-tpv-write/);
    assert.doesNotMatch(html, /state\.capabilities|BUTTON_CAPABILITIES/);
    assert.match(html, /function updateControlAvailability\(\)/);
    assert.match(html, /closePendingAction = id === "ticketZ" && isClosePending/);
    assert.match(html, /element\.disabled = !hasAccess \|\| !capabilityGranted \|\| state\.busy/);
    assert.match(html, /requiresSession && !isOpen/);
    assert.match(html, /customerIdentityId: null/);
    assert.doesNotMatch(html, /INVENTORY_POLICY_NOT_CONFIGURED/);
    assert.match(html, /await keyedAction\("REFUND_" \+ saleId, "REFUND"/);
    assert.match(html, /state\.saleQuote\.saleReady !== true/);
    assert.match(html, /saleData\?\.persisted !== true/);
    assert.match(html, /function openModal\(title, bodyMarkup, onConfirm\)/);
    assert.match(html, /const outcome = await onConfirm\(\);[\s\S]*?catch \(e\) \{\s*error\(e\)/);
    assert.match(html, /call\("SALE_READBACK"/);
    assert.match(html, /TPV_SALE_NOT_PERSISTED/);
    assert.match(html, /addTicketLine\("Total de venta", money\(sale\.totalVenta \|\| 0\)\)/);
    assert.match(html, /sessionStorage\.setItem\(storageKey, key\)/);
    assert.match(html, /if \(!saleError\?\.outcomeUnknown && !saleError\?\.operationMayContinue && !saleError\?\.requiresReconciliation && saleError\?\.code !== "TPV_TIMEOUT"\) throw saleError/);
    assert.match(html, /response\.status === "PENDING"[\s\S]*?resolve\(\{[\s\S]*?\.\.\.response,[\s\S]*?data: response\.data \?\? null/);
    assert.doesNotMatch(html, /rejectStructured\(\{ code: response\.reason/);
    assert.match(html, /Efectivo, tarjeta con datáfono externo o Bizum/);
    assert.match(controller, /Cash requires physical receipt; card\/Bizum require an external reference and explicit operator confirmation/);
    assert.doesNotMatch(html, /Importe de prueba añadido|Cambio simulado|Total simulado|pago simulado/);
    assert.doesNotMatch(html, /MODO CONSULTA|accessState/);
    assert.match(html, /canOperateTpv/);
    assert.doesNotMatch(html, /testRuntimeAvailable|testReady|testCatalogReady|testPersisted|PRUEBA INTERNA|TPV_TEST_/);
    assert.match(sales, /PENDING_PAYMENT/);
    assert.match(sales, /saleReady: saleReadinessBlockers\.length === 0/);
    assert.doesNotMatch(html, /environment|previewOnly|syntheticOnly|realPaymentsEnabled|fiscalWritesEnabled|SANDBOX|PRODUCTION|LIVE/);
    assert.match(html, /call\("SALE_VALIDATE"/);
    assert.match(html, /type: "MM_READY"/);
    assert.match(html, /data\.type !== "MM_CONTEXT"/);
    assert.doesNotMatch(html, /fetch\s*\(|XMLHttpRequest|wix-data|suppressAuth/i);
    assert.doesNotMatch(html, /createPayment|capturePayment|processRefund/i);
});


test("TPV reads CajaActual on startup and bootstraps only through explicit SESSION_OPEN", async () => {
    const html = await source("#htmlTPV.txt");
    const repository = await source("src/backend/tpv/tpvRepository.js");
    const core = await source("src/backend/tpv/tpvCajaReconciliationCore.js");
    const caja = await source("src/backend/tpv/tpvCaja.web.js");
    assert.match(html, /async function initializeWidgetAfterHandshake\(context\)[\s\S]*?refreshCashState\(\)\.catch/);
    assert.match(html, /context\?\.data\?\.bootstrap/);
    assert.doesNotMatch(html, /CASHIER_BOOTSTRAP|projectionStatus === "NOT_INITIALIZED"|capabilities\?\.issueTicketZ === true/);
    assert.match(repository, /buildCanonicalTpvCajaBootstrap\(/);
    assert.match(core, /cashRegisterStatus: "CERRADA",[\s\S]*?openedAt: null,[\s\S]*?closedAt: null,[\s\S]*?openingCashAmount: 0/);
    assert.match(core, /conceptOperations: \{[\s\S]*?tpvRuntime: \{[\s\S]*?sessionId: null/);
    const bootstrapStart = core.indexOf("export function buildCanonicalTpvCajaBootstrap(");
    const bootstrapEnd = core.indexOf("\nexport function buildCanonicalUnverifiedCajaProjection", bootstrapStart);
    const bootstrap = core.slice(bootstrapStart, bootstrapEnd);
    assert.doesNotMatch(bootstrap, /^\s{8}sessionId:/m);
    assert.match(bootstrap, /salesCount: 0/);
    assert.match(html, /async function executeSynchronizedCall\(type, payload, responseType\)[\s\S]*?await refreshCashState\(\);[\s\S]*?result = await callRaw\(type, payload, responseType\);[\s\S]*?await refreshCashState\(\)/);
    assert.match(html, /async function runOperation\(fn\)[\s\S]*?return await fn\(\)/);
    assert.doesNotMatch(html, /setInterval\s*\(/);
    assert.doesNotMatch(html, /id="refreshCatalog"|refreshCatalog/);
    assert.match(html, /function refreshContextOnReturn\(\)/);
    assert.match(html, /refresh: true/);
    assert.match(repository, /export async function initializeTpvCaja\(traceId = null\)[\s\S]*?_getCajaActual\(\)/);
    assert.match(repository, /saved = await insertItem\(BUSINESS_COLLECTIONS\.MOVIMIENTOS_CAJA, ledgerItem\)/);
    assert.match(repository, /await _projectPersistedTpvEvent\([\s\S]*?collection, record, item\._id, item\.hash, key, false/);
    assert.match(repository, /await updateItem\(BUSINESS_COLLECTIONS\.CAJA_ACTUAL, next\)/);
    assert.match(caja, /await initializeTpvCaja\(traceId\);[\s\S]*?withTpvSessionLock/);
    assert.match(caja, /const session = await latestTpvSession\(\)/);
    assert.match(caja, /await buildTpvSessionSummary\(session\)/);
});

test("TPV open session revalidates CajaActual preview and generates an opening receipt", async () => {
    const html = await source("#htmlTPV.txt");
    const caja = await source("src/backend/tpv/tpvCaja.web.js");
    const cierres = await source("src/backend/tpv/tpvCierres.web.js");

    assert.match(html, /nextSessionPreview/);
    assert.match(html, /expectedSessionId/);
    assert.match(html, /latest\?\.canOpenSession !== true/);
    assert.match(html, /latest\?\.authenticatedOperatorId !== authenticatedOperatorId/);
    assert.match(html, /const receipt = opened\.openingReceipt/);
    assert.match(html, /openingReceiptHtml\(receipt\)/);
    assert.match(html, /receipt\.ticketType !== "APERTURA_CAJA"/);
    assert.match(html, /Cerrar y continuar/);
    assert.match(html, /No repitas la apertura/);
    assert.match(caja, /input\.expectedSessionId/);
    assert.match(caja, /TPV_SESSION_PREVIEW_STALE/);
    assert.match(caja, /movementType: "APERTURA"/);
    assert.match(caja, /openingReceipt: \{/);
    assert.match(cierres, /ticketType: "TICKET_X"/);
    const ticketXMethod = cierres.slice(cierres.indexOf("export const generarTicketX"), cierres.indexOf("export const generarCierreZ"));
    assert.doesNotMatch(ticketXMethod, /withTpvSessionLock/);
    assert.doesNotMatch(ticketXMethod, /queryTpvRecords/);
    assert.match(ticketXMethod, /totals\.ticketCount \+ totals\.pendingSalesCount \+ totals\.movementCount/);
    assert.doesNotMatch(caja, /registrarArqueoParcial/);
    assert.doesNotMatch(caja, /export const inicializarCaja = webMethod/);
    assert.match(cierres, /issuedByMemberId: operator\.operatorId/);
    assert.match(cierres, /readOnly: true,[\s\S]*?closesSession: false/);
});

test("TPV HTML component JavaScript parses without syntax errors", async () => {
    const html = await source("#htmlTPV.txt");
    const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
    assert.ok(scripts.length > 0, "HTML component must contain a script block");
    for (const match of scripts) {
        assert.doesNotThrow(() => new Script(match[1], { filename: "#htmlTPV.txt" }));
    }
});

test("TPV request timeouts explicitly cover long write and read-back paths", async () => {
    const html = await source("#htmlTPV.txt");
    const start = html.indexOf("const OPERATION_TIMEOUTS_MS");
    const end = html.indexOf("function operationTimeoutMs", start);
    assert.ok(start >= 0 && end > start, "operation timeout map must exist");
    const timeoutMap = html.slice(start, end);
    const expected = {
        SESSION_OPEN: 60000,
        SALE_REGISTER: 45000,
        SALE_READBACK: 45000,
        CASH_MOVEMENT: 45000,
        SALE_COLLECT_PAYMENT: 60000,
        SALE_CANCEL_PENDING: 60000,
        REFUND: 60000,
        TICKET_Z: 55000,
    };
    for (const [operation, timeoutMs] of Object.entries(expected)) {
        assert.match(timeoutMap, new RegExp(operation + ": " + timeoutMs));
    }
    assert.match(html, /code: "TPV_TIMEOUT", outcomeUnknown: true, operationMayContinue: true, retryable: false, requiresReconciliation: true/);
    assert.doesNotMatch(html.slice(start, end), /FRONTEND_API_TIMEOUT_MS/);
});

test("TPV handshake nonce is 256-bit CSPRNG-only and fails closed without crypto", async () => {
    const html = await source("#htmlTPV.txt");
    const nonceFactorySource = html.match(/function createSecureNonce\(\) \{[\s\S]*?\n  \}/)?.[0];
    assert.ok(nonceFactorySource, "secure handshake nonce factory must exist");
    assert.match(html, /const HANDSHAKE_NONCE = createSecureNonce\(\)/);
    assert.match(nonceFactorySource, /new Uint8Array\(32\)/);
    assert.match(nonceFactorySource, /cryptoApi\.getRandomValues\(bytes\)/);
    assert.doesNotMatch(nonceFactorySource, /Math\.random|randomUUID/);

    const nonceFactory = new Script("(" + nonceFactorySource + ")").runInNewContext({
        crypto: {
            getRandomValues(bytes) {
                for (let index = 0; index < bytes.length; index += 1) bytes[index] = index;
                return bytes;
            },
        },
        Uint8Array,
    });
    const nonce = nonceFactory();
    assert.equal(nonce.length, 64);
    assert.match(nonce, /^[a-f0-9]{64}$/);

    const unavailableFactory = new Script("(" + nonceFactorySource + ")").runInNewContext({ Uint8Array });
    assert.equal(unavailableFactory(), null);
    assert.match(html, /TPV_SECURE_NONCE_UNAVAILABLE/);
});

test("TPV invalidates prepared payments after ticket edits and keeps a persistent warning until re-entry", async () => {
    const html = await source("#htmlTPV.txt");
    assert.match(html, /function invalidatePreparedPayments\(\)[\s\S]*?state\.payments = \[\][\s\S]*?state\.paymentInvalidated = true/);
    assert.match(html, /invalidatePreparedPayments\(\);[\s\S]*?state\.items\.push/);
    assert.match(html, /if \(state\.paymentInvalidated\)[\s\S]*?pago anterior se ha invalidado/);
    assert.match(html, /const changeMinor = tenderedMinor - appliedMinor/);
});

test("TPV Ticket Z renders a persisted operational close receipt after projection confirmation", async () => {
    const html = await source("#htmlTPV.txt");
    assert.match(html, /function ticketZReceiptHtml\(ticket, differenceReason = ""\)/);
    assert.match(html, /Conciliación por medio de pago[\s\S]*?esc\(method\.label\)\} · esperado[\s\S]*?esc\(method\.label\)\} · conteo definitivo[\s\S]*?esc\(method\.label\)\} · diferencia/);
    assert.match(html, /ticket\.closed === true && ticket\.operationalStatus === "CERRADA"/);
    assert.match(html, /ticketZReceiptHtml\(closed, closed\.differenceReason \|\| differenceReason\)/);
    assert.match(html, /\$\("printTicketZ"\)\.onclick = \(\) => window\.print\(\)/);
    assert.match(html, /return \{ keepOpen: true \};[\s\S]*?Cierre Z registrado y comprobante generado/);
});

test("TPV bridge permits the context response and retries READY until a valid context arrives", async () => {
    const controller = await source("src/public/tpvPageController.js");
    const bridge = await source("src/public/widgetBridge.js");
    const html = await source("#htmlTPV.txt");

    assert.match(controller, /allowedTypes:\s*\[MESSAGE_TYPES\.READY,\s*MESSAGE_TYPES\.CONTEXT,\s*\.\.\.REQUEST_TYPES\]/);
    assert.match(controller, /receivedType: typeof detail\.receivedType/);
    assert.match(controller, /controllerBuild: CONTROLLER_BUILD/);
    assert.match(controller, /const CONTROLLER_BUILD = "TPV_BRIDGE_SESSION_OPEN_BOOTSTRAP_[0-9-]+";/);
    assert.ok(controller.includes("onError: (error, reportedDetail)"));
    assert.ok(controller.includes('reportedDetail && typeof reportedDetail === "object"'));
    assert.match(controller, /attemptedType: typeof detail\.attemptedType/);
    assert.match(controller, /allowedTypes,/);
    assert.match(controller, /activeBridges\.set\(widget, bridge\)/);
    assert.match(controller, /return bridge;/);
    assert.match(controller, /causeCode: typeof detail\.causeCode/);
    assert.match(controller, /handshakeTimeoutMs:\s*65000/);
    assert.match(controller, /usePeerBridgeId: true/);
    assert.match(controller, /requireNonce: true/);
    assert.match(bridge, /let pendingContextMessage = null, lastReadyNonce = null, peerBridgeId = null/);
    assert.match(bridge, /WIDGET_SECURE_RANDOM_UNAVAILABLE/);
    assert.match(bridge, /new Uint8Array\(32\)/);
    assert.doesNotMatch(bridge, /Math\.random\(\)/);
    assert.match(bridge, /sourceBridgeId !== peerBridgeId/);
    assert.match(bridge, /outboundBridgeId = usePeerBridgeId && peerBridgeId \? peerBridgeId : bridgeId/);
    assert.match(bridge, /requestId: correlationId/);
    assert.match(html, /message\.version !== BRIDGE_PROTOCOL_VERSION/);
    assert.match(html, /message\.bridgeId !== BRIDGE_ID/);
    assert.match(html, /!safeBridgeId\(message\.requestId\)/);
    assert.doesNotMatch(html, /data\.type === "MM_ACCESS_UPDATED"/);
    assert.match(html, /confirmButton\.disabled = true/);
    assert.match(html, /confirmButton\.removeAttribute\("aria-busy"\)/);
    assert.match(html, /function assertOpenCashSession\(\)/);
    assert.match(html, /assertOpenCashSession\(\);[\s\S]*?const result = await call\("TICKET_X"/);

    assert.match(controller, /readContextSource\(obtenerConfiguracionTPV, "TPV_CONFIGURATION_UNAVAILABLE"\)/);
    assert.match(controller, /const contextStatus = "SUCCESS"/);
    assert.match(controller, /configurationStatus: config\.status/);
    assert.match(controller, /configurationError: config\.error \|\| null/);
    assert.match(html, /Conectado · configuración parcial/);
    assert.match(html, /configurationUnavailable/);
    assert.doesNotMatch(controller, /authorizationBoundary|WIX_AUTH_TOKEN_SUBJECT_TYPE_USER_OR_MEMBER/);
    assert.match(bridge, /const isRefresh = message\.payload\?\.\[REFRESH_READY_FLAG\] === true/);
    assert.match(bridge, /const REFRESH_READY_FLAG = "refresh"/);
    assert.doesNotMatch(bridge, /isPermanentContextError|ACCESS_DENIED|CAJERO_ROLE_REQUIRED|TPV_CONTEXT_REQUIRED/);
    assert.match(bridge, /const fallbackContext = \{/);
    assert.match(bridge, /refreshContext\(\)/);
    assert.match(bridge, /pendingContextMessage = null, lastReadyNonce = null/);
    assert.match(bridge, /if \(contextInFlight\)[\s\S]*?pendingContextMessage = message/);
    assert.match(bridge, /lastReadyNonce = typeof message\.payload\?\.nonce/);
    assert.match(bridge, /nonce: lastReadyNonce/);
    assert.match(bridge, /WIDGET_CONTEXT_NONCE_REQUIRED/);
    assert.match(html, /function safeBridgeId\(value\)/);
    const messageValidator = html.match(/function isValidMessage\(message\) \{[\s\S]*?\n  \}/)?.[0];
    assert.ok(messageValidator, "central MM_CONTEXT validator must exist");
    assert.match(messageValidator, /message\.bridgeId !== BRIDGE_ID/);
    assert.match(messageValidator, /safeBridgeId\(message\.messageId\)/);
    assert.match(messageValidator, /receivedNonce !== HANDSHAKE_NONCE/);
    assert.match(bridge, /allowedTypes: Array\.from\(allowedTypes\)/);
    assert.match(bridge, /receivedType: extracted\.type \?\? null,[\s\S]{0,180}allowedTypes: Array\.from\(allowedTypes\)/);
    assert.match(bridge, /function isAllowedType\(type\)[\s\S]*?allowedTypes\.has\(type\)/);
    assert.match(bridge, /send\(MESSAGE_TYPES\.CONTEXT, context, message\.messageId \|\| null\)/);
    assert.match(html, /TPV_CASH_MOVEMENT_NOT_CONFIRMED/);
    assert.match(html, /ticket\.readOnly !== true \|\| ticket\.closesSession !== false/);
    assert.match(html, /TPV_TICKET_Z_CLOSE_NOT_CONFIRMED/);
    assert.match(html, /TPV_TICKET_Z_PROJECTION_NOT_CONFIRMED/);
    assert.match(html, /refreshed\?\.operationalStatus !== "CERRADA"/);
    assert.match(html, /const HANDSHAKE_RETRY_BASE_MS = 250/);
    assert.match(html, /const HANDSHAKE_RETRY_MAX_MS = 4000/);
    assert.match(html, /const HANDSHAKE_RETRY_BUDGET_MS = 60000/);
    assert.match(html, /function handshakeRetryDelayMs\(attempt\)/);
    const retryDelaySource = html.match(/function handshakeRetryDelayMs\(attempt\) \{[\s\S]*?\n  \}/)?.[0];
    assert.ok(retryDelaySource, "handshake retry delay function must exist");
    const retryDelay = new Script("(" + retryDelaySource + ")").runInNewContext({
        HANDSHAKE_RETRY_BASE_MS: 250,
        HANDSHAKE_RETRY_MAX_MS: 4000,
    });
    assert.deepEqual([1, 2, 3, 4, 5, 6].map(retryDelay), [250, 500, 1000, 2000, 4000, 4000]);
    const retryBudgetMs = Number(html.match(/const HANDSHAKE_RETRY_BUDGET_MS = (\d+)/)?.[1]);
    const watchdogMs = Number(controller.match(/handshakeTimeoutMs: (\d+)/)?.[1]);
    assert.ok(retryBudgetMs > 0 && watchdogMs > 0);
    assert.equal(retryBudgetMs + 5000, watchdogMs,
        "iframe retries must stop five seconds before the Velo watchdog");
    assert.match(html, /function failHandshake\(\)/);
    assert.match(html, /const remainingBudgetMs = HANDSHAKE_RETRY_BUDGET_MS/);
    assert.match(html, /handshakeStartedAt = Date\.now\(\)/);
    assert.match(html, /function sendHandshake\(\)[\s\S]*?type: "MM_READY"/);
    assert.match(html, /data\.type !== "MM_CONTEXT"/);
    assert.match(html, /context\.data\?\.component === "htmlTPV"/);
    assert.match(html, /context\.data\?\.protocolVersion === BRIDGE_PROTOCOL_VERSION/);
    assert.match(html, /state\.session\?\.operationalStatus === "ABIERTA"/,
        "cash payment controls must use the backend's ABIERTA session enum");
    assert.doesNotMatch(html, /state\.session(?:\?\.|\.)status !== "OPEN"/,
        "sale and cash controls must not compare the backend session status with OPEN");
    assert.match(html, /if \(connected\) \{\s*if \(configurationUnavailable\) \{\s*error\(context\.data\?\.configurationError[\s\S]*?initializeWidgetAfterHandshake\(context\)/);
    assert.match(html, /async function initializeWidgetAfterHandshake\(context\)[\s\S]*?applyCatalogBootstrap\(bootstrap\)/);
    assert.match(html, /function applyCatalogBootstrap\(bootstrap\)[\s\S]*?renderCatalog\(catalogResult\.data\.items\)[\s\S]*?loadCatalog\(state\.catalogKind \|\| "SERVICES"\)/);
    assert.doesNotMatch(html, /function init\(\)[\s\S]*?loadCatalog\("SERVICES"\)/);
});

test("TPV controller and HTML widget expose the same operation allowlist", async () => {
    const controller = await source("src/public/tpvPageController.js");
    const html = await source("#htmlTPV.txt");
    const captureTypes = (pattern, text) => {
        const match = text.match(pattern);
        assert.ok(match, "operation allowlist must be present");
        return [...match[1].matchAll(/"([A-Z][A-Z0-9_]+)"/g)].map((item) => item[1]).sort();
    };
    const controllerTypes = captureTypes(
        /const REQUEST_TYPES = Object\.freeze\(\[([\s\S]*?)\]\);/,
        controller
    );
    const readTypes = captureTypes(
        /const READ_OPERATIONS = Object\.freeze\(new Set\(\[([\s\S]*?)\]\)\);/,
        html
    );
    const writeTypes = captureTypes(
        /const WRITE_OPERATIONS = Object\.freeze\(new Set\(\[([\s\S]*?)\]\)\);/,
        html
    );
    const widgetTypes = [...readTypes, ...writeTypes];
    assert.ok(widgetTypes.every((type) => controllerTypes.includes(type)),
        "every widget operation must be accepted by the controller");
    assert.ok(controllerTypes.includes("Z_CLOSURES_EXPORT"));
    assert.ok(controllerTypes.includes("Z_MONTHLY_EXPORT"));
    assert.doesNotMatch(html, /AUXILIARY_WRITE_OPERATIONS|EXECUTION_TRACE_CREATE/);
    const synchronizedMatch = html.match(/const STATE_SYNCHRONIZED_OPERATIONS = new Set\(\[([\s\S]*?)\]\);/);
    assert.ok(synchronizedMatch, "state synchronization allowlist must be present");
    assert.doesNotMatch(synchronizedMatch[1], /QA_ANNOTATION_CREATE/);
});

test("TPV acknowledges READY before loading context and keeps the UI deadline aligned", async () => {
    const controller = await source("src/public/tpvPageController.js");
    const html = await source("#htmlTPV.txt");

    assert.match(controller, /contextTimeoutMs: PROTOCOL_UI\.CONTEXT_TIMEOUT_MS/);
    assert.match(controller, /contextAttemptTimeoutMs: PROTOCOL_UI\.CONTEXT_ATTEMPT_TIMEOUT_MS/);
    assert.match(controller, /if \(message\.type === MESSAGE_TYPES\.READY\) \{[\s\S]*?reply\(MESSAGE_TYPES\.CONTEXT, \{[\s\S]*?status: "PENDING"[\s\S]*?contextTimeoutMs: PROTOCOL_UI\.CONTEXT_TIMEOUT_MS/);
    assert.match(html, /context\.status === "PENDING"[\s\S]*?context\.data\?\.contextTimeoutMs[\s\S]*?waitTimeoutMs/);
    assert.match(html, /TPV_CONTEXT_LOAD_TIMEOUT/);
    const pendingHandlerStart = html.indexOf('if (context.status === "PENDING"');
    const permissionsApply = html.indexOf("applyNativeWixContext(context)", pendingHandlerStart);
    assert.ok(pendingHandlerStart >= 0 && permissionsApply > pendingHandlerStart);
    assert.match(html.slice(pendingHandlerStart, permissionsApply), /return;/);
    assert.doesNotMatch(html.slice(pendingHandlerStart, permissionsApply), /initializeWidgetAfterHandshake/);
});

test("TPV uncertain-operation alerts persist and are announced accessibly", async () => {
    const html = await source("#htmlTPV.txt");

    assert.match(html, /id="toast"[^>]*role="status"[^>]*aria-live="polite"[^>]*aria-atomic="true"/);
    assert.match(html, /function toast\(msg, options = \{\}\)[\s\S]*?persistent \? "alert" : "status"[\s\S]*?if \(persistent\) return/);
    assert.match(html, /e\.operationMayContinue \|\| e\.requiresReconciliation/);
    assert.match(html, /id="toastDismiss"[^>]*aria-label="Cerrar aviso"/);
});

test("widget bridge reports the rejected type and active allowlist", () => {
    let receive;
    let reported;
    const widget = {
        onMessage(handler) {
            receive = handler;
            return () => { receive = null; };
        },
        postMessage() {},
    };
    const allowedTypes = [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT, "CASHIER_STATE"];
    const bridge = createWidgetBridge(widget, {
        allowedTypes,
        allowedOrigin: "https://tpv.example.test",
        allowOpaqueOrigin: false,
        onError: (error) => { reported = error; },
    });

    receive({
        origin: "https://tpv.example.test",
        data: { type: "UNLISTED_REQUEST", version: 1, messageId: "rejected-12345678" },
    });

    assert.equal(reported?.code, "WIDGET_MESSAGE_TYPE_NOT_ALLOWED");
    assert.equal(reported?.detail?.receivedType, "UNLISTED_REQUEST");
    assert.deepEqual(reported?.detail?.allowedTypes, allowedTypes);
    bridge.destroy();
});


test("widget bridge rejects a non-allowlisted origin before parsing the message", () => {
    let receive;
    let reported;
    const widget = {
        onMessage(handler) { receive = handler; return () => { receive = null; }; },
        postMessage() {},
    };
    const bridge = createWidgetBridge(widget, {
        allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT],
        allowedOrigin: "https://tpv.example.test",
        allowOpaqueOrigin: false,
        onError: (error) => { reported = error; },
    });
    receive({
        origin: "https://evil.example.test",
        data: { type: MESSAGE_TYPES.READY, version: 1, messageId: "bad-origin-123456" },
    });
    assert.equal(reported?.code, "WIDGET_ORIGIN_REJECTED");
    assert.equal(bridge.handshakeCompleted, false);
    bridge.destroy();
});

test("widget bridge rejects opaque origins when strict TPV origin policy is active", () => {
    let receive;
    let reported;
    const widget = {
        onMessage(handler) { receive = handler; return () => { receive = null; }; },
        postMessage() {},
    };
    const bridge = createWidgetBridge(widget, {
        allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT],
        allowedOrigin: "https://tpv.example.test",
        allowOpaqueOrigin: false,
        onError: (error) => { reported = error; },
    });
    receive({
        origin: "null",
        data: { type: MESSAGE_TYPES.READY, version: 1, messageId: "opaque-origin-123456" },
    });
    assert.equal(reported?.code, "WIDGET_ORIGIN_OPAQUE_REJECTED");
    assert.equal(bridge.handshakeCompleted, false);
    bridge.destroy();
});

test("TPV bridge trusts the Wix HtmlComponent transport boundary while preserving message allowlists", () => {
    let receive;
    let reported = [];
    const widget = {
        onMessage(handler) { receive = handler; return () => { receive = null; }; },
        postMessage() {},
    };
    const bridge = createWidgetBridge(widget, {
        allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT],
        allowedOrigin: "https://tpv.example.test",
        transport: "wix-html-component",
        onError: (error) => { reported.push(error.code); },
    });

    receive({ origin: "https://unrelated.example.test", data: { type: MESSAGE_TYPES.READY, version: 1, messageId: "tpv-opaque-ready-123" } });
    assert.equal(bridge.handshakeCompleted, true);

    receive({ origin: "null", data: { type: "UNLISTED_REQUEST", version: 1 } });
    assert.ok(reported.includes("WIDGET_MESSAGE_TYPE_NOT_ALLOWED"));
    assert.equal(bridge.handshakeCompleted, true);
    bridge.destroy();
});

test("widget bridge publishes MM_CONTEXT after MM_READY when both directions are allowed", async () => {
    const sent = [];
    let receive;
    const widget = {
        onMessage(handler) {
            receive = handler;
            return () => { receive = null; };
        },
        postMessage(message) {
            sent.push(message);
        },
    };
    const bridge = createWidgetBridge(widget, {
        allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT],
        allowedOrigin: "https://tpv.example.test",
        transport: "wix-html-component",
        handshakeTimeoutMs: 1000,
        onContextReady: async () => ({
            status: "SUCCESS",
            data: { component: "htmlTPV", protocolVersion: 1 },
            error: null,
        }),
    });

    receive({
        origin: "null",
        data: { type: MESSAGE_TYPES.READY, version: 1, messageId: "tpv-ready-12345678" },
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    const contextMessage = sent.find((message) => message.type === MESSAGE_TYPES.CONTEXT);
    assert.ok(contextMessage, "bridge must send MM_CONTEXT after READY");
    assert.equal(contextMessage.payload.status, "SUCCESS");
    assert.equal(contextMessage.messageId, "tpv-ready-12345678");
    bridge.destroy();
});


test("TPV widget buttons are capability-aligned with authenticated backend operations and native collections", async () => {
    const [html, controller, caja, cierres, catalog, config, repository] = await Promise.all([
        source("#htmlTPV.txt"),
        source("src/public/tpvPageController.js"),
        source("src/backend/tpv/tpvCaja.web.js"),
        source("src/backend/tpv/tpvCierres.web.js"),
        source("src/backend/tpv/tpvCatalogo.web.js"),
        source("src/backend/internalConfig.js"),
        source("src/backend/tpv/tpvRepository.js"),
    ]);

    // CASHIER_STATE is read-only. The first explicit SESSION_OPEN bootstraps
    // the canonical CajaActual projection before opening the operational session.
    assert.match(html, /Apertura de caja: sesión, movimiento, recibo y continuidad/);
    assert.match(html, /Usuario autenticado: /);
    assert.match(html, /Operador de sesión: /);
    assert.match(html, /call\("CASHIER_STATE", \{\}, "CASHIER_STATE_RES"\)/);
    assert.match(html, /expectedSessionId,/);
    assert.match(controller, /TPV_SESSION_PREVIEW_REQUIRED/);
    assert.match(controller, /expectedSessionId,/);
    const cashStateStart = caja.indexOf("export const obtenerEstadoCaja = webMethod(");
    const cashStateEnd = caja.indexOf("\nexport const abrirSesionCaja = webMethod(", cashStateStart);
    assert.ok(cashStateStart >= 0 && cashStateEnd > cashStateStart);
    const cashStateReader = caja.slice(cashStateStart, cashStateEnd);
    assert.ok(cashStateReader.includes("await readTpvCajaSnapshot()"));
    assert.ok(!cashStateReader.includes("initializeTpvCaja("));
    assert.match(cashStateReader, /projectionStatus: "NOT_INITIALIZED"/);
    assert.ok(caja.indexOf("await initializeTpvCaja(traceId);") < caja.indexOf("withTpvSessionLock("));
    assert.match(caja, /nextSessionPreview/);
    assert.match(caja, /TPV_SESSION_PREVIEW_REQUIRED/);
    assert.match(caja, /TPV_SESSION_PREVIEW_STALE/);
    assert.match(repository, /export async function readTpvCajaSnapshot\(\)/);
    assert.match(repository, /projectionStatus: session \? "CANONICAL" : \(canonicalBootstrap \? "CANONICAL_BOOTSTRAP" : "LEGACY_UNVERIFIED"\)/);
    assert.match(repository, /canStartSession: !session\?\.closePending && \(canonicalBootstrap \|\| legacyOpenable/);
    assert.match(caja, /cajaActual\.canStartSession === true/);
    assert.match(repository, /function _isLegacyUnverifiedProjection\(caja\)/);
    assert.match(repository, /function _assertTpvCajaLockable\(caja, allowLegacyProjection = false\)/);
    assert.match(repository, /allowLegacyProjection = false/);
    assert.match(caja, /withTpvSessionLock\(sessionId, traceId, async \(\) => \{[\s\S]*?\{ allowLegacyProjection: true \}\)/);
    assert.match(repository, /monetarySnapshotReused: false/);
    assert.match(repository, /posPaymentStatus: null/);
    assert.match(repository, /transactionId: null/);
    assert.match(repository, /ticketTotal: null/);

    // The page has no secondary capability/role endpoint; controls depend on session and domain state.
    assert.doesNotMatch(controller, /obtenerPermisosTPV|TPV_PERMISSION_READ_FAILED/);
    assert.doesNotMatch(html, /accessState|operationalWritesAvailable|BUTTON_CAPABILITIES/);
    assert.match(html, /canOperateTpv: capabilities\?\.canOperateTpv === true/);
    assert.match(html, /CONTROL_CAPABILITY_BY_ID/);
    assert.match(html, /SESSION_REQUIRED_CONTROLS/);
    assert.match(html, /"printLast"/);
    assert.match(html, /\$\("printLast"\)\.onclick = \(\) =>/);
    assert.match(html, /TICKET DE VENTA · COPIA/);
    assert.match(html, /TICKET DE DEVOLUCIÓN · COPIA/);
    assert.match(html, /tpv_last_receipt/);
    assert.match(html, /\$\("ticketX"\)\.onclick = \(\) => runOperation/);
    assert.match(html, /\$\("cashSummary"\)\.onclick = async \(\) =>/);
    assert.match(html, /\$\("audit"\)\.onclick = async \(\) =>/);

    // Ticket X is a non-closing snapshot, with session, date and operator data;
    // it must not write audit or economic ledgers.
    assert.match(cierres, /ticketType: "TICKET_X"/);
    assert.match(cierres, /sessionDate,/);
    assert.match(cierres, /openedAt: openedAt\.toISOString\(\)/);
    assert.match(cierres, /issuedByMemberId: operator\.operatorId/);
    assert.match(cierres, /readOnly: true,[\s\S]*?closesSession: false/);
    assert.match(cierres, /cashIn: fromMinorUnits\(totals\.cashInMinor\)/);
    assert.match(cierres, /cashOut: fromMinorUnits\(totals\.cashOutMinor\)/);
    assert.match(cierres, /reconciliationOk: totals\.reconciliationOk === true/);
    assert.match(cierres, /incidences:/);
    const ticketXMethod = cierres.slice(cierres.indexOf("export const generarTicketX"), cierres.indexOf("export const generarCierreZ"));
    assert.doesNotMatch(ticketXMethod, /appendTpvAudit|insertTpvEvent|withTpvSessionLock/);
    assert.doesNotMatch(repository, /ARQUEO_PARCIAL|PARTIAL_CASH_COUNT|registrarArqueoParcial/);
    assert.match(html, /ticketXReceiptHtml/);
    assert.match(html, /Imprimir \/ Guardar PDF/);
    assert.match(html, /INFORMATIVO · NO CIERRA LA CAJA/);

    // Native source ownership: Bookings for services/staff, Stores Catalog V3
    // for products, native Contacts for customer search; custom ledgers for TPV.
    assert.match(catalog, /from "@wix\/bookings"/);
    assert.match(catalog, /from "@wix\/stores"/);
    assert.match(config, /CAJA_ACTUAL: "CajaActual"/);
    assert.match(config, /MOVIMIENTOS_CAJA: "MovimientosCaja"/);
    assert.match(config, /TRANSACCIONES_TPV: "TransaccionesTPV"/);
    assert.match(config, /CONTROL_OPERATIVO: "ControlOperativo"/);
    assert.match(config, /HISTORICO_CIERRES_Z: "HistoricoCierresZ"/);
    assert.match(repository, /BUSINESS_COLLECTIONS\.CAJA_ACTUAL/);
    assert.match(repository, /BUSINESS_COLLECTIONS\.MOVIMIENTOS_CAJA/);
    assert.match(repository, /BUSINESS_COLLECTIONS\.TRANSACCIONES_TPV/);
    assert.match(repository, /OPERATIONAL_COLLECTIONS\.CONTROL_OPERATIVO/);

    // Bonus and gift-card methods remain disabled; cash/card/Bizum are enabled only with the backend capability and a valid quote.
    assert.match(html, /data-method="EFECTIVO" disabled/);
    assert.match(html, /data-method="TARJETA" disabled/);
    assert.match(html, /data-method="BIZUM" disabled/);
    assert.match(html, /data-method="BONO" disabled/);
    assert.match(html, /data-method="TARJETA_REGALO" disabled/);
    assert.match(html, /data-method="OTROS" disabled/);
    assert.match(html, /Efectivo, tarjeta con datáfono externo o Bizum/);
    assert.match(html, /button\.disabled = !canPreparePayment \|\| !\["EFECTIVO", "TARJETA", "BIZUM"\]\.includes\(button\.dataset\.method\)/);
});


test("TPV clears an open manager-only modal when manager capability is revoked without revoking staff access", async () => {
    const html = await source("#htmlTPV.txt");
    const clearStart = html.indexOf("function clearManagerOnlyUiState()");
    const applyStart = html.indexOf("function applyNativeWixContext(context)");
    assert.ok(clearStart >= 0 && applyStart > clearStart);
    const clear = html.slice(clearStart, applyStart);
    const applyEnd = html.indexOf("window.addEventListener", applyStart);
    const apply = html.slice(applyStart, applyEnd);
    assert.match(clear, /modalReturnFocus = null/);
    assert.match(clear, /closeModal\(\)/);
    assert.match(clear, /\$\("modalBody"\)\.replaceChildren\(\)/);
    assert.match(clear, /\$\("modalConfirm"\)\.onclick = closeModal/);
    assert.match(clear, /\$\("modalCancel"\)\.onclick = closeModal/);
    assert.match(apply, /const hadManager = state\.access\?\.isManager === true/);
    assert.match(apply, /else if \(hadManager && !state\.access\.isManager\) clearManagerOnlyUiState\(\)/);
    assert.match(apply, /renderPaymentSummary\(\)[\s\S]*?updateControlAvailability\(\)/);
    assert.match(html, /CONTROL_CAPABILITY_BY_ID/);
});

test("TPV applies native Wix context before starting bootstrap", async () => {
    const html = await source("#htmlTPV.txt");
    const handlerStart = html.indexOf('window.addEventListener("message", (event)');
    const handlerEnd = html.indexOf("  /* ---------- Inicialización ---------- */", handlerStart);
    assert.ok(handlerStart >= 0 && handlerEnd > handlerStart, "MM_CONTEXT handler exists");
    const handler = html.slice(handlerStart, handlerEnd);
    const applyIndex = handler.indexOf("applyNativeWixContext(context);");
    const connectedIndex = handler.indexOf("const connected =");
    assert.ok(applyIndex >= 0 && connectedIndex > applyIndex,
        "initial context permissions are applied before connected/refresh branching");
    assert.equal((handler.match(/applyNativeWixContext\(context\);/g) || []).length, 1,
        "native Wix context is applied once for each accepted MM_CONTEXT");
    assert.doesNotMatch(html, /state\.permissions = accessState|accessCanOperate|operationalWritesAvailable|accessState/);
    assert.match(html, /function applyNativeWixContext\(context\)/);
    assert.doesNotMatch(html, /contextEstablished/, "strict-mode MM_CONTEXT handler must not assign an undeclared state variable");
});


test("TPV controller rejects empty opening cash while allowing explicit zero and forwards service paging", async () => {
    const controller = await source("src/public/tpvPageController.js");
    assert.match(controller, /function numeric\(value, field, \{ allowZero = true, allowEmpty = allowZero \} = \{\}\)/);
    assert.match(controller, /openingCash: payload\.openingCash === undefined[\s\S]*?\? undefined/);
    assert.match(controller, /TPV_VALUE_TOO_LONG: SIMPLE_VALIDATION_ERROR/);
    assert.doesNotMatch(controller, /TPV_VALUE_TOO_LONG:[\s\S]{0,180}requiresReconciliation: true/);
    assert.match(controller, /case "CATALOG_SERVICES":[\s\S]*?limit: boundedInteger\(payload\.limit \?\? 100, "CATALOG_LIMIT", 1, 100\)[\s\S]*?offset: boundedInteger\(payload\.offset \?\? 0, "CATALOG_OFFSET", 0, Number\.MAX_SAFE_INTEGER\)/);
});

test("TPV HTML normalizes solution fallback and advertises external card and Bizum methods", async () => {
    const html = await source("#htmlTPV.txt");
    assert.match(html, /Array\.isArray\(sourceError\.remediation\)[\s\S]*?sourceError\.solution \? \[String\(sourceError\.solution\)\] : \[\]/);
    assert.match(html, /TPV_PAYMENT_METHOD_UNSUPPORTED:[\s\S]*?Efectivo, Tarjeta externa o Bizum externo/);
});

test("widget bridge refresh invokes context publication without sending a READY message to the iframe", async () => {
    const bridgeSource = await source("src/public/widgetBridge.js");
    assert.match(bridgeSource, /const component = String\(settings\.component \|\| "widget"\)\.trim\(\)/);
    assert.match(bridgeSource, /component,\s*protocolVersion: PROTOCOL_VERSION,\s*nonce: lastReadyNonce/);
    assert.match(bridgeSource, /return publishContext\(Object\.freeze\(\{/);
    const start = bridgeSource.indexOf("refreshContext()");
    const end = bridgeSource.indexOf("destroy()", start);
    const refresh = bridgeSource.slice(start, end);
    assert.doesNotMatch(refresh, /send\(MESSAGE_TYPES\.READY/);
});

test("widget bridge refresh republishes context using the configured component", async () => {
    const sent = [];
    let receive;
    const widget = {
        onMessage(handler) { receive = handler; return () => { receive = null; }; },
        postMessage(message) { sent.push(message); },
    };
    const bridge = createWidgetBridge(widget, {
        component: "htmlCustomService",
        allowedTypes: [MESSAGE_TYPES.READY, MESSAGE_TYPES.CONTEXT],
        transport: "wix-html-component",
        onContextReady: async () => ({
            status: "SUCCESS",
            data: { component: "htmlCustomService", protocolVersion: 1 },
            error: null,
        }),
    });
    receive({
        origin: "null",
        data: {
            type: MESSAGE_TYPES.READY,
            version: 1,
            messageId: "service-ready-12345678",
            payload: { nonce: "service-nonce-12345678" },
        },
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const beforeRefresh = sent.length;
    await bridge.refreshContext();
    const afterRefresh = sent.slice(beforeRefresh);
    assert.equal(afterRefresh.length, 1);
    assert.equal(afterRefresh[0].type, MESSAGE_TYPES.CONTEXT);
    assert.equal(afterRefresh[0].payload.data.component, "htmlCustomService");
    assert.notEqual(afterRefresh[0].type, MESSAGE_TYPES.READY);
    bridge.destroy();
});


test("calendar availability API timeout is bounded to the configured Wix web-method window", async () => {
    const [bridge, calendarPage] = await Promise.all([
        source("src/public/widgetBridge.js"),
        source("src/pages/Calendario de reservas 2.q39h6.js"),
    ]);
    assert.match(bridge, /FRONTEND_API_TIMEOUT_MS:\s*65000/);
    assert.equal((calendarPage.match(/CALENDAR_FRONTEND_API_TIMEOUT_MS = 90000/g) || []).length, 1);
    assert.equal((calendarPage.match(/CALENDAR_FRONTEND_API_TIMEOUT_MS,/g) || []).length, 3);
    assert.doesNotMatch(bridge, /FRONTEND_API_TIMEOUT_MS:\s*210000/);
    assert.doesNotMatch(calendarPage, /UI\?\.FRONTEND_API_TIMEOUT_MS \|\| 210000/);
});

test("TPV bridge validates context envelope once without duplicate handshake gates", async () => {
    const widget = await readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8");
    const handlerStart = widget.indexOf('window.addEventListener("message", (event) => {', widget.indexOf("function applyNativeWixContext"));
    const handlerEnd = widget.indexOf("\n  /* ---------- Inicialización ---------- */", handlerStart);
    assert.ok(handlerStart >= 0 && handlerEnd > handlerStart);
    const handler = widget.slice(handlerStart, handlerEnd);
    assert.ok(handler.includes("if (!isParentMessageAllowed(event)) return;"));
    assert.ok(handler.includes("if (!isValidMessage(data)) return;"));
    assert.ok(!handler.includes("Nonce de handshake inválido"));
    assert.ok(!handler.includes("data.bridgeId !== BRIDGE_ID"));
    assert.ok(!handler.includes("safeBridgeId(data.messageId)"));
    assert.ok(widget.includes("function isValidMessage(message)"));
    assert.ok(widget.includes("receivedNonce !== HANDSHAKE_NONCE"));
});


test("TPV modal has an accessible name and description, traps keyboard focus, supports Escape and restores focus", async () => {
    const html = await source("#htmlTPV.txt");
    assert.match(html, /<section id="modalDialog" class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle" aria-describedby="modalBody" tabindex="-1">/);
    assert.match(html, /function getModalFocusableElements\(\)/);
    assert.match(html, /function handleModalKeydown\(event\)/);
    assert.match(html, /event\.key === "Escape"[\s\S]*?if \(\$\("modalConfirm"\)\.disabled\) return;[\s\S]*?closeModal\(\)/);
    assert.match(html, /document\.addEventListener\("keydown", handleModalKeydown, true\)/);
    assert.match(html, /event\.key !== "Tab"/);
    assert.match(html, /event\.shiftKey[\s\S]*?last\.focus\(\)/);
    assert.match(html, /!event\.shiftKey[\s\S]*?first\.focus\(\)/);
    assert.match(html, /modalReturnFocus = document\.activeElement/);
    assert.match(html, /returnFocus\.isConnected[\s\S]*?returnFocus\.focus\(\)/);
    assert.match(html, /\(focusable\[0\] \|\| \$\("modalDialog"\)\)\.focus\(\)/);
});


test("TPV payment numeric keypad is accessible, touch-sized and writes only to the existing payment amount input", async () => {
    const html = await source("#htmlTPV.txt");
    assert.match(html, /id="numericPadPanel"/);
    assert.match(html, /id="numericPad" class="numeric-pad" role="group" aria-label="Teclado numérico del importe"/);
    for (const key of ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "decimal", "backspace", "clear"]) {
        assert.match(html, new RegExp('data-payment-key="' + key + '"'));
    }
    assert.match(html, /\$\("numericPad"\)\.querySelectorAll\("button\[data-payment-key\]"\)\.forEach/);
    assert.match(html, /input\.dispatchEvent\(new Event\("input", \{ bubbles: true \}\)\)/);
    assert.match(html, /separatorIndex >= 0 && value\.length - separatorIndex > 2/);
    assert.match(html, /\$\("numericPadPanel"\)\.hidden = !canPreparePayment/);
    assert.match(html, /button\.disabled = !canPreparePayment/);
    assert.match(html, /\.numeric-key \{[\s\S]*?min-height: clamp\(48px, 6vw, 64px\)/);
    assert.match(html, /\.numeric-key-clear \{ grid-column: 1 \/ -1/);
    assert.doesNotMatch(html, /data-payment-key="[^"]+"[^>]*data-method=/);
    assert.match(html, /const PAYMENT_METHODS = \["EFECTIVO", "TARJETA", "BIZUM"\]/);
});
