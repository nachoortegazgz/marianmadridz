/**
 * MODULE: public/widgetBridge.js
 * VERSION: v5014-LIVE-CALENDAR-ROUTE
 * APIS: TextEncoder, URL.
 * DOC: https://developer.mozilla.org/en-US/docs/Web/API/TextEncoder
 *      https://developer.mozilla.org/en-US/docs/Web/API/URL
 *
 * CONTEXTO WIX: el HtmlComponent se ejecuta en un iframe sandboxed. En Preview se
 * ha observado origin opaco ("null"); la API onMessage documenta event.data, pero
 * no define event.origin como propiedad autenticadora del evento.
 * Seguridad: el transporte Wix HtmlComponent entrega un evento wrapper cuya API
 * documenta event.data, no un MessageEvent con origen autenticable. En ese transporte
 * la identidad del emisor la delimita el propio widgetElement.onMessage; se omite
 * event.origin y se mantienen allowlist, protocolo y límites de transporte.
 * El modo estricto por origen sigue siendo el predeterminado para otros transportes.
 */
export const PROTOCOL_VERSION = 1;
export const MESSAGE_TYPES = Object.freeze({
    READY: "MM_READY", CONTEXT: "MM_CONTEXT", AVAIL: "MM_AVAIL",
    SELECT: "MM_SELECT", BOOK: "MM_BOOK", NAV: "MM_NAV", PROFILE: "MM_PROFILE"
});
export const PROTOCOL_URLS = Object.freeze({
    HOME: "/",
    SERVICIOS: "/reserva-online",
    ADMIN_PANEL: "/zona-marian",
    MIS_RESERVAS: "/my-bookings",
    CALENDARIO_2: "/booking-calendar",
    PRIVACY_POLICY: "/politica-privacidad-texto"
});
export const PROTOCOL_UI = Object.freeze({
    FRONTEND_API_TIMEOUT_MS: 210000,
    HANDSHAKE_TIMEOUT_MS: 30000,
    CONTEXT_TIMEOUT_MS: 120000,
    CONTEXT_ATTEMPT_TIMEOUT_MS: 30000,
    CONTEXT_ATTEMPTS: 3,
    RETRY_BASE_DELAY_MS: 500,
    RETRY_MAX_DELAY_MS: 4000
});
const RESPONSE_TYPE_SUFFIX = "_RES";
const RESPONSE_TYPE_PATTERN = /^[A-Z][A-Z0-9_]{0,38}_RES$/;
const ADMIN_RESPONSE_TYPE = "MM_ADMIN_RESPONSE";
const REFRESH_READY_FLAG = "refresh";
const MAX_TYPE_LENGTH = 40;
const MAX_MESSAGE_ID_LENGTH = 120;
const MAX_MESSAGE_BYTES = 100000;
const MAX_PAYLOAD_KEYS = 400;
const DEFAULT_ALLOWED_ORIGIN_SUFFIXES = Object.freeze([".parastorage.com", ".wix.com", ".wixsite.com", ".marianmadrid.es"]);
const OPAQUE_ORIGIN_PREFIXES = Object.freeze(["blob:", "data:", "filesystem:"]);
export const WIDGET_ERROR_CODE = Object.freeze({
    INVALID_WIDGET: "WIDGET_INVALID_HTML_COMPONENT",
    DESTROYED: "WIDGET_BRIDGE_DESTROYED",
    ORIGIN_REJECTED: "WIDGET_ORIGIN_REJECTED",
    ORIGIN_OPAQUE_REJECTED: "WIDGET_ORIGIN_OPAQUE_REJECTED",
    MESSAGE_TOO_LARGE: "WIDGET_MESSAGE_TOO_LARGE",
    PAYLOAD_TOO_COMPLEX: "WIDGET_PAYLOAD_TOO_COMPLEX",
    TYPE_MISSING: "WIDGET_MESSAGE_TYPE_MISSING",
    TYPE_NOT_ALLOWED: "WIDGET_MESSAGE_TYPE_NOT_ALLOWED",
    VERSION_UNSUPPORTED: "WIDGET_PROTOCOL_VERSION_UNSUPPORTED",
    MESSAGE_REJECTED: "WIDGET_MESSAGE_REJECTED",
    MESSAGE_ID_INVALID: "WIDGET_MESSAGE_ID_INVALID",
    NONCE_INVALID: "WIDGET_NONCE_INVALID",
    HANDSHAKE_TIMEOUT: "WIDGET_HANDSHAKE_TIMEOUT",
    CONTEXT_TIMEOUT: "WIDGET_CONTEXT_TIMEOUT",
    CONTEXT_FAILED: "WIDGET_CONTEXT_FAILED",
    LISTENER_FAILED: "WIDGET_MESSAGE_LISTENER_FAILED",
    HANDLER_FAILED: "WIDGET_MESSAGE_HANDLER_FAILED",
    CONSUMER_ERROR_HANDLER_FAILED: "WIDGET_ERROR_HANDLER_FAILED"
});
const DEFAULT_ALLOWED_TYPES = Object.freeze(Object.values(MESSAGE_TYPES));
const textEncoder = typeof TextEncoder === "function" ? new TextEncoder() : null;
let instanceCounter = 0;

function safeObject(value) { return value && typeof value === "object" && !Array.isArray(value) ? value : {}; }
function safeType(value) { return String(value ?? "").trim().toUpperCase().slice(0, MAX_TYPE_LENGTH); }
function safeMessageId(value) {
    const n = String(value ?? "").trim();
    if (!n || n.length > MAX_MESSAGE_ID_LENGTH || !/^[a-zA-Z0-9._:-]+$/.test(n)) return "";
    return n;
}
function toProtocolVersion(value) {
    if (value === undefined || value === null || value === "") return PROTOCOL_VERSION;
    const p = Number(value);
    return Number.isInteger(p) && p > 0 ? p : null;
}
function estimateBytes(value) {
    try {
        const s = JSON.stringify(value);
        if (typeof s !== "string") return MAX_MESSAGE_BYTES + 1;
        return textEncoder ? textEncoder.encode(s).length : s.length;
    } catch (_) { return MAX_MESSAGE_BYTES + 1; }
}
function countKeys(value) {
    if (!value || typeof value !== "object") return 0;
    let total = 0; const stack = [value];
    while (stack.length > 0 && total <= MAX_PAYLOAD_KEYS) {
        const cur = stack.pop();
        if (!cur || typeof cur !== "object") continue;
        const keys = Object.keys(cur); total += keys.length;
        for (const key of keys) { const child = cur[key]; if (child && typeof child === "object") stack.push(child); }
    }
    return total;
}
function isResponseType(type) { return RESPONSE_TYPE_PATTERN.test(type); }
function getResponseTypeBase(type) { return isResponseType(type) ? type.slice(0, -RESPONSE_TYPE_SUFFIX.length) : ""; }
function normalizeOriginSuffix(value) {
    const s = String(value ?? "").trim().toLowerCase().replace(/^\.+/, "");
    return s ? `.${s}` : "";
}
function resolveOriginPolicy(options) {
    const exact = String(options.allowedOrigin ?? "").trim().toLowerCase().replace(/\/$/, "");
    if (exact) return Object.freeze({ mode: "exact", exact, suffixes: Object.freeze([]), allowOpaqueOrigin: options.allowOpaqueOrigin === true });
    const custom = Array.isArray(options.allowedOriginSuffixes) ? options.allowedOriginSuffixes.map(normalizeOriginSuffix).filter(Boolean) : [];
    return Object.freeze({
        mode: options.strictOrigin === false ? "off" : "suffix",
        exact: "",
        suffixes: Object.freeze(custom.length > 0 ? custom : DEFAULT_ALLOWED_ORIGIN_SUFFIXES),
        allowOpaqueOrigin: options.allowOpaqueOrigin === true
    });
}
function classifyOrigin(rawOrigin) {
    const origin = String(rawOrigin ?? "").trim().toLowerCase();
    if (!origin || origin === "null") return { opaque: true, value: origin };
    return { opaque: OPAQUE_ORIGIN_PREFIXES.some((p) => origin.startsWith(p)), value: origin };
}
function getOriginHost(origin) {
    try { return new URL(origin).hostname.toLowerCase(); }
    catch (_) { return origin.replace(/^[a-z0-9+.-]+:\/\//i, "").split("/")[0].toLowerCase(); }
}
function isOriginAllowed(origin, policy) {
    if (policy.mode === "off") return true;
    if (policy.mode === "exact") return origin === policy.exact;
    const host = getOriginHost(origin);
    return policy.suffixes.some((suffix) => { const base = suffix.slice(1); return host === base || host.endsWith(suffix); });
}
function withManagedTimeout(promise, timeoutMs, code, timers) {
    return new Promise((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
            if (settled) return;
            settled = true; timers.delete(timer);
            const error = new Error(code); error.code = code; reject(error);
        }, Math.max(1, Number(timeoutMs) || 1));
        timers.add(timer);
        Promise.resolve(promise).then(
            (v) => { if (settled) return; settled = true; clearTimeout(timer); timers.delete(timer); resolve(v); },
            (e) => { if (settled) return; settled = true; clearTimeout(timer); timers.delete(timer); reject(e); }
        );
    });
}

export function createWidgetBridge(widgetElement, options = {}) {
    if (!widgetElement || typeof widgetElement.onMessage !== "function" || typeof widgetElement.postMessage !== "function") {
        const error = new TypeError(WIDGET_ERROR_CODE.INVALID_WIDGET);
        error.code = WIDGET_ERROR_CODE.INVALID_WIDGET; throw error;
    }
    const settings = safeObject(options);
    const component = String(settings.component || "widget").trim();
    if (!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(component)) {
        const error = new TypeError("WIDGET_COMPONENT_INVALID");
        error.code = "WIDGET_COMPONENT_INVALID";
        throw error;
    }
    const cryptoApi = globalThis.crypto;
    if (!cryptoApi || typeof cryptoApi.getRandomValues !== "function") {
        const error = new Error("WIDGET_SECURE_RANDOM_UNAVAILABLE");
        error.code = "WIDGET_SECURE_RANDOM_UNAVAILABLE";
        throw error;
    }
    const bridgeBytes = new Uint8Array(32);
    try {
        cryptoApi.getRandomValues(bridgeBytes);
    } catch (_) {
        const error = new Error("WIDGET_SECURE_RANDOM_UNAVAILABLE");
        error.code = "WIDGET_SECURE_RANDOM_UNAVAILABLE";
        throw error;
    }
    instanceCounter += 1;
    const bridgeId = "wbridge-" + Array.from(bridgeBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    const wixHtmlComponentTransport = settings.transport === "wix-html-component";
    const originPolicy = resolveOriginPolicy(settings);
    const allowedTypes = new Set(
        Array.isArray(settings.allowedTypes) && settings.allowedTypes.length > 0
            ? settings.allowedTypes.map(safeType).filter(Boolean)
            : DEFAULT_ALLOWED_TYPES
    );
    const handshakeTimeoutMs = Number(settings.handshakeTimeoutMs) > 0 ? Number(settings.handshakeTimeoutMs) : PROTOCOL_UI.HANDSHAKE_TIMEOUT_MS;
    const contextTimeoutMs = Number(settings.contextTimeoutMs) > 0 ? Number(settings.contextTimeoutMs) : PROTOCOL_UI.CONTEXT_TIMEOUT_MS;
    const requireBridgeId = settings.requireBridgeId === true;
    const requireNonce = settings.requireNonce === true;
    const usePeerBridgeId = settings.usePeerBridgeId === true;
    const contextAttemptTimeoutMs = Number(settings.contextAttemptTimeoutMs) > 0 ? Number(settings.contextAttemptTimeoutMs) : PROTOCOL_UI.CONTEXT_ATTEMPT_TIMEOUT_MS;
    const onWidgetMessage = typeof settings.onWidgetMessage === "function" ? settings.onWidgetMessage : null;
    const onContextReady = typeof settings.onContextReady === "function" ? settings.onContextReady : null;
    const onError = typeof settings.onError === "function" ? settings.onError : () => {};
    let destroyed = false, sequence = 0, handshakeCompleted = false, contextInFlight = false;
    let pendingContextMessage = null, lastReadyNonce = null, peerBridgeId = null, bridge = null, handshakeTimer = null;
    let retryDelayTimer = null, retryDelayResolve = null;
    const listeners = new Set(), timers = new Set();

    function isAllowedType(type) {
        if (allowedTypes.has(type) || type === ADMIN_RESPONSE_TYPE) return true;
        const base = getResponseTypeBase(type);
        return Boolean(base) && allowedTypes.has(base);
    }
    function reportError(code, detail = null, cause = null) {
        const error = new Error(code); error.code = code; error.bridgeId = bridgeId;
        if (cause) error.cause = cause;
        if (detail !== null && detail !== undefined) error.detail = detail;
        try { onError(error, detail); } catch (_) { /* no romper entrega */ }
        return error;
    }
    function clearAllTimers() {
        timers.forEach((timer) => clearTimeout(timer));
        timers.clear();
        handshakeTimer = null;
        if (retryDelayTimer !== null) {
            clearTimeout(retryDelayTimer);
            retryDelayTimer = null;
            const resume = retryDelayResolve;
            retryDelayResolve = null;
            if (resume) resume();
        }
    }
    function waitForRetry(delayMs) {
        return new Promise((resolve) => {
            if (destroyed) {
                resolve();
                return;
            }
            retryDelayResolve = resolve;
            retryDelayTimer = setTimeout(() => {
                retryDelayTimer = null;
                retryDelayResolve = null;
                resolve();
            }, Math.max(0, Number(delayMs) || 0));
        });
    }

    function extractEvent(event) {
        if (!wixHtmlComponentTransport) {
            const classified = classifyOrigin(event?.origin);
            if (classified.opaque) {
                if (!originPolicy.allowOpaqueOrigin) {
                    reportError(WIDGET_ERROR_CODE.ORIGIN_OPAQUE_REJECTED, { origin: classified.value });
                    return null;
                }
            } else if (originPolicy.mode !== "off" && !isOriginAllowed(classified.value, originPolicy)) {
                reportError(WIDGET_ERROR_CODE.ORIGIN_REJECTED, { origin: classified.value });
                return null;
            }
        }
        const message = safeObject(event?.data);
        if (estimateBytes(message) > MAX_MESSAGE_BYTES) { reportError(WIDGET_ERROR_CODE.MESSAGE_TOO_LARGE); return null; }
        if (countKeys(message) > MAX_PAYLOAD_KEYS) { reportError(WIDGET_ERROR_CODE.PAYLOAD_TOO_COMPLEX); return null; }
        return message;
    }
    function normalizeMessage(source) {
        const type = safeType(source.type);
        if (!type) return { message: null, code: WIDGET_ERROR_CODE.TYPE_MISSING };
        if (!isAllowedType(type)) return { message: null, code: WIDGET_ERROR_CODE.TYPE_NOT_ALLOWED };
        const version = toProtocolVersion(source.version);
        if (version !== PROTOCOL_VERSION) return { message: null, code: WIDGET_ERROR_CODE.VERSION_UNSUPPORTED };
        const payload = safeObject(source.payload);
        if (requireNonce) {
            const nonce = typeof payload.nonce === "string" ? payload.nonce.trim() : "";
            if (type === MESSAGE_TYPES.READY) {
                if (!/^[a-f0-9]{64}$/i.test(nonce)) {
                    return { message: null, code: WIDGET_ERROR_CODE.NONCE_INVALID };
                }
            } else if (!lastReadyNonce || nonce !== lastReadyNonce) {
                return { message: null, code: WIDGET_ERROR_CODE.NONCE_INVALID };
            }
        }
        const sourceBridgeId = safeMessageId(source.bridgeId);
        if (usePeerBridgeId) {
            if (type === MESSAGE_TYPES.READY) {
                if (!sourceBridgeId) return { message: null, code: "WIDGET_BRIDGE_ID_REQUIRED" };
            } else if (!peerBridgeId || sourceBridgeId !== peerBridgeId) {
                return { message: null, code: "WIDGET_BRIDGE_ID_INVALID" };
            }
        } else if (requireBridgeId && type !== MESSAGE_TYPES.READY && safeMessageId(source.bridgeId) !== bridgeId) {
            return { message: null, code: "WIDGET_BRIDGE_ID_INVALID" };
        }
        const messageId = safeMessageId(source.messageId);
        const requestId = safeMessageId(source.requestId) || messageId;
        const requiresCorrelation = type !== MESSAGE_TYPES.READY;
        if (requiresCorrelation && (!messageId || !requestId)) return { message: null, code: WIDGET_ERROR_CODE.MESSAGE_ID_INVALID };
        return {
            message: Object.freeze({ type, payload: Object.freeze(payload), messageId, requestId, version: PROTOCOL_VERSION, bridgeId: sourceBridgeId || bridgeId }),
            code: null
        };
    }
    function notifyListeners(message) {
        listeners.forEach((listener) => { try { listener(message, bridge); } catch (error) { reportError(WIDGET_ERROR_CODE.LISTENER_FAILED, null, error); } });
    }
    function nextMessageId() { sequence += 1; return safeMessageId(`${bridgeId}-${Date.now().toString(36)}-${sequence.toString(36)}`); }
    function send(type, payload = {}, messageId = null) {
        if (destroyed) { const e = new Error(WIDGET_ERROR_CODE.DESTROYED); e.code = WIDGET_ERROR_CODE.DESTROYED; throw e; }
        const normalizedType = safeType(type);
        if (!isAllowedType(normalizedType)) {
            const error = new Error(WIDGET_ERROR_CODE.TYPE_NOT_ALLOWED);
            error.code = WIDGET_ERROR_CODE.TYPE_NOT_ALLOWED;
            error.detail = {
                attemptedType: normalizedType,
                allowedTypes: Array.from(allowedTypes),
            };
            throw error;
        }
        const correlationId = safeMessageId(messageId) || nextMessageId();
        const outboundBridgeId = usePeerBridgeId && peerBridgeId ? peerBridgeId : bridgeId;
        const message = Object.freeze({ type: normalizedType, payload: safeObject(payload), messageId: correlationId, requestId: correlationId, version: PROTOCOL_VERSION, bridgeId: outboundBridgeId });
        if (estimateBytes(message) > MAX_MESSAGE_BYTES) { const e = new Error(WIDGET_ERROR_CODE.MESSAGE_TOO_LARGE); e.code = WIDGET_ERROR_CODE.MESSAGE_TOO_LARGE; throw e; }
        widgetElement.postMessage(message); return message.messageId;
    }
    function resolveCorrelationId(requestMessage) {
        if (!requestMessage) return "";
        if (typeof requestMessage === "string") return safeMessageId(requestMessage);
        if (typeof requestMessage !== "object") return "";
        return safeMessageId(requestMessage.messageId) || safeMessageId(requestMessage.requestId);
    }
    function reply(type, payload = {}, requestMessage = null) {
        const responsePayload = { ...safeObject(payload) };
        if (requireNonce && typeof lastReadyNonce === "string" && lastReadyNonce) {
            responsePayload.nonce = lastReadyNonce;
        }
        return send(type, responsePayload, resolveCorrelationId(requestMessage) || null);
    }
    function postMessage(payload = {}, type = MESSAGE_TYPES.CONTEXT) { return send(type, payload); }
    async function publishContext(message) {
        if (!onContextReady || destroyed) return;
        if (contextInFlight) {
            if (message?.payload?.[REFRESH_READY_FLAG] === true) {
                // Preserve the latest explicit refresh instead of silently dropping it.
                pendingContextMessage = message;
            }
            return;
        }
        contextInFlight = true;
        try {
            const loadContextWithRetry = async () => {
                let lastError = null;
                for (let attempt = 1; attempt <= PROTOCOL_UI.CONTEXT_ATTEMPTS; attempt += 1) {
                    if (destroyed) return null;
                    try {
                        const context = await withManagedTimeout(
                            Promise.resolve().then(() => onContextReady(message, bridge)),
                            contextAttemptTimeoutMs,
                            WIDGET_ERROR_CODE.CONTEXT_TIMEOUT,
                            timers
                        );
                        if (context === undefined || context === null) {
                            const error = new Error(WIDGET_ERROR_CODE.CONTEXT_FAILED);
                            error.code = WIDGET_ERROR_CODE.CONTEXT_FAILED;
                            throw error;
                        }
                        return context;
                    } catch (cause) {
                        lastError = cause;
                        // Timed-out Wix WebMethods cannot be cancelled. Do not start a
                        // second bootstrap while the first set of reads may still be running.
                        if (
                            attempt >= PROTOCOL_UI.CONTEXT_ATTEMPTS ||
                            destroyed ||
                            cause?.code === WIDGET_ERROR_CODE.CONTEXT_TIMEOUT
                        ) {
                            throw cause;
                        }
                        const delayMs = Math.min(
                            PROTOCOL_UI.RETRY_BASE_DELAY_MS * (2 ** (attempt - 1)),
                            PROTOCOL_UI.RETRY_MAX_DELAY_MS
                        );
                        try {
                            onError(Object.assign(new Error("WIDGET_CONTEXT_RETRY"), {
                                code: "WIDGET_CONTEXT_RETRY",
                                attempt,
                                nextAttempt: attempt + 1,
                                delayMs,
                                cause
                            }));
                        } catch (_) { /* el log no debe bloquear el reintento */ }
                        await waitForRetry(delayMs);
                    }
                }
                throw lastError || new Error(WIDGET_ERROR_CODE.CONTEXT_FAILED);
            };
            const context = await withManagedTimeout(
                loadContextWithRetry(),
                contextTimeoutMs,
                WIDGET_ERROR_CODE.CONTEXT_TIMEOUT,
                timers
            );
            if (destroyed || context === undefined || context === null) return;
            send(MESSAGE_TYPES.CONTEXT, context, message.messageId || null);
        } catch (cause) {
            const code = cause?.code === WIDGET_ERROR_CODE.CONTEXT_TIMEOUT ? WIDGET_ERROR_CODE.CONTEXT_TIMEOUT : WIDGET_ERROR_CODE.CONTEXT_FAILED;
            const fallbackContext = {
                nonce: typeof message?.payload?.nonce === "string" ? message.payload.nonce : null,
                status: "ERROR",
                data: {
                    component,
                    protocolVersion: PROTOCOL_VERSION,
                    contextRefresh: message?.payload?.[REFRESH_READY_FLAG] === true,
                    contextStatus: "UNAVAILABLE"
                },
                error: {
                    code: cause?.code || code,
                    message: cause?.message || code
                }
            };
            try {
                send(MESSAGE_TYPES.CONTEXT, fallbackContext, message.messageId || null);
            } catch (_) {
                // El transporte ya está fallando; no lanzar un segundo error.
            }
            reportError(code, {
                causeCode: cause?.code || null,
                causeMessage: cause?.message || String(cause),
                causeDetail: cause?.detail || null,
                causeStack: cause?.stack || null,
            }, cause);
        } finally {
            contextInFlight = false;
            const pending = pendingContextMessage;
            pendingContextMessage = null;
            if (pending && !destroyed) void publishContext(pending);
        }
    }
    function armHandshakeWatchdog() {
        if (!onContextReady || handshakeTimeoutMs <= 0) return;
        handshakeTimer = setTimeout(() => {
            timers.delete(handshakeTimer); handshakeTimer = null;
            if (destroyed || handshakeCompleted) return;
            reportError(WIDGET_ERROR_CODE.HANDSHAKE_TIMEOUT, { bridgeId });
        }, handshakeTimeoutMs);
        timers.add(handshakeTimer);
    }
    const unsubscribeWidget = widgetElement.onMessage((event) => {
        if (destroyed) return;
        try {
            const extracted = extractEvent(event); if (!extracted) return;
            const normalized = normalizeMessage(extracted);
            if (!normalized.message) {
                reportError(normalized.code || WIDGET_ERROR_CODE.MESSAGE_REJECTED, {
                    receivedType: extracted.type ?? null,
                    receivedVersion: extracted.version ?? null,
                    allowedTypes: Array.from(allowedTypes),
                });
                return;
            }
            const message = normalized.message;
            if (message.type === MESSAGE_TYPES.READY) {
                if (usePeerBridgeId) peerBridgeId = message.bridgeId;
                lastReadyNonce = typeof message.payload?.nonce === "string"
                    ? message.payload.nonce
                    : null;
                const isRefresh = message.payload?.[REFRESH_READY_FLAG] === true;
                if (handshakeCompleted && !isRefresh) return;
                handshakeCompleted = true;
                if (handshakeTimer !== null) {
                    clearTimeout(handshakeTimer);
                    timers.delete(handshakeTimer);
                    handshakeTimer = null;
                }
            }
            notifyListeners(message);
            if (onWidgetMessage) {
                const replyToMessage = (responseType, payload = {}, requestMessage = message) => {
                    const candidate = requestMessage && typeof requestMessage === "object" && (requestMessage.messageId || requestMessage.requestId) ? requestMessage : message;
                    return reply(responseType, payload, candidate);
                };
                Promise.resolve().then(() => onWidgetMessage(message, replyToMessage, bridge)).catch((error) => { reportError(error?.code || WIDGET_ERROR_CODE.HANDLER_FAILED, null, error); });
            }
            if (message.type === MESSAGE_TYPES.READY) void publishContext(message);
        } catch (error) { reportError(error?.code || WIDGET_ERROR_CODE.HANDLER_FAILED, null, error); }
    });
    armHandshakeWatchdog();
    bridge = Object.freeze({
        type: "WIX_HTML_COMPONENT_BRIDGE", bridgeId, protocolVersion: PROTOCOL_VERSION,
        get peerBridgeId() { return peerBridgeId; },
        widget: widgetElement, originPolicyMode: originPolicy.mode,
        allowedTypes: Object.freeze(Array.from(allowedTypes)),
        get destroyed() { return destroyed; },
        get handshakeCompleted() { return handshakeCompleted; },
        send, reply, postMessage,
        refreshContext() {
            if (!lastReadyNonce) {
                const error = new Error("WIDGET_CONTEXT_NONCE_REQUIRED");
                error.code = "WIDGET_CONTEXT_NONCE_REQUIRED";
                throw error;
            }
            const messageId = nextMessageId();
            return publishContext(Object.freeze({
                type: MESSAGE_TYPES.READY,
                payload: Object.freeze({
                    component,
                    protocolVersion: PROTOCOL_VERSION,
                    nonce: lastReadyNonce,
                    [REFRESH_READY_FLAG]: true,
                    refresh: true,
                }),
                messageId,
                requestId: messageId,
                version: PROTOCOL_VERSION,
                bridgeId: peerBridgeId || bridgeId,
            }));
        },
        destroy() {
            if (destroyed) return;
            destroyed = true; listeners.clear(); clearAllTimers();
            if (typeof unsubscribeWidget === "function") { try { unsubscribeWidget(); } catch (_) {} }
        }
    });
    return bridge;
}
export default createWidgetBridge;