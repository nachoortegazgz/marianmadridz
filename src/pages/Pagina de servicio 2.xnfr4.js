/**
 * MODULE: pages/servicio-2.js
 * VERSION: v5021-CANONICAL-CALENDAR-ROUTE
 */

import { location } from "@wix/site-location";
import wixMembersFrontend from "wix-members-frontend";
import { checkout } from "@wix/site-pricing-plans";
import { getServiceBySlugOrId } from "backend/reservas.web.js";

import {
    MESSAGE_TYPES,
    URLS,
    makeTraceId,
    _safeTrim,
    _looksLikeGuid,
    mergeLocationQuery,
    toFiniteNumber,
    _getMessageType,
    _getPayload
} from "public/mmUtils";

import { createWidgetBridge } from "public/widgetBridge";
import { decodeUrlValue, normalizeLookupValue, ensureBookingMemberSession as ensureBookingMemberSessionShared } from "public/bookingPageUtils";

const EXCLUDED_PATHS = new Set([
    "servicios",
    "service",
    "servicio",
    "servicio-2",
    "pagina-de-servicio-2",
    "pagina-de-servicio",
    "service-page",
    "service-page-2"
]);

let bridge = null;
let resolvedService = null;
let purchaseInProgress = false;
let bookingNavigationInProgress = false;
let activeBookingNavigationMessageId = "";

function text(value, fallback = "") {
    return _safeTrim(value) || fallback;
}

async function ensureMemberSession() {
    return ensureBookingMemberSessionShared({
        getMember: () => wixMembersFrontend.currentMember.getMember(),
        promptLogin: () => wixMembersFrontend.authentication.promptLogin({ mode: "login", modal: true })
    });
}

function showError(message) {
    const safeMessage = text(
        message,
        "No se pudo cargar el servicio."
    );

    console.error("[servicio-2] Error:", safeMessage);

    try {
        const banner = $w("#errorBanner");

        if (!banner) {
            return;
        }

        banner.text = `Error: ${safeMessage}`;

        if (typeof banner.show === "function") {
            banner.show();
        }
    } catch (error) {
        console.warn(
            "[servicio-2] No se pudo mostrar el error:",
            error?.message
        );
    }
}

function bridgeError(
    code,
    message,
    traceId,
    detail = null
) {
    console.error("[servicio-2] Error del bridge", {
        traceId,
        code,
        message,
        detail
    });

    showError(
        detail?.cause?.message ||
        message ||
        "No se pudo cargar el servicio."
    );
}

function serviceLookupError(result) {
    const code =
        result?.error?.code ||
        "SERVICE_LOOKUP_FAILED";

    const message =
        result?.error?.message ||
        "Servicio no encontrado.";

    const error = new Error(message);
    error.code = code;

    return error;
}

function getServiceId(service) {
    return text(service?.serviceId);
}

function getServiceSlug(service) {
    return normalizeLookupValue(service?.slug || "");
}

function normalizeCatalogEntry(data) {
    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
    ) {
        throw new Error(
            "La entrada de catálogo recibida no es válida."
        );
    }

    const catalogEntryType = text(
        data.catalogEntryType,
        "SERVICE"
    ).toUpperCase();

    const slug = getServiceSlug(data);

    if (
        !["SERVICE", "PRICING_PLAN"].includes(
            catalogEntryType
        )
    ) {
        throw new Error(
            "Tipo de catálogo no compatible."
        );
    }

    const common = {
        catalogEntryType,
        slug,
        title: text(data.title, "Servicio"),
        description: text(data.description),
        tagLine: text(data.tagLine),
        location: text(data.location),
        price: Math.max(
            0,
            toFiniteNumber(data.price)
        ),
        currency: /^[A-Z]{3}$/.test(
            text(data.currency, "EUR").toUpperCase()
        )
            ? text(data.currency, "EUR").toUpperCase()
            : "EUR",
        mainMedia: data.mainMedia || "",
        recommendations: Array.isArray(
            data.recommendations
        )
            ? data.recommendations
            : [],
        clientHidden: data.clientHidden === true
    };

    if (
        catalogEntryType === "PRICING_PLAN"
    ) {
        const pricingPlanId = text(
            data.pricingPlanId
        );

        const sessionCount = Number(
            data.sessionCount
        );

        if (!_looksLikeGuid(pricingPlanId)) {
            throw new Error(
                "El plan no tiene un identificador de Pricing Plans válido."
            );
        }

        if (
            !Number.isSafeInteger(sessionCount) ||
            sessionCount < 1
        ) {
            throw new Error(
                "El plan debe incluir un número válido de sesiones."
            );
        }

        return {
            ...common,
            pricingPlanId,
            sessionCount,
            serviceId: "",
            totalDuration: 0,
            addOnOptions: [],
            allowCombine: false,
            phase1Duration: 0,
            exposureDuration: 0,
            phase2Duration: 0,
            linkedPhases: "",
            primaryActionLabel: text(
                data.primaryActionLabel,
                "Comprar bono"
            )
        };
    }

    const serviceId = getServiceId(data);

    if (!_looksLikeGuid(serviceId)) {
        throw new Error(
            "El servicio no tiene un identificador válido."
        );
    }

    return {
        ...common,
        serviceId,
        pricingPlanId: "",
        sessionCount: 0,
        totalDuration: Math.max(
            0,
            toFiniteNumber(data.totalDuration)
        ),
        allowCombine: data.allowCombine === true,
        phase1Duration: Math.max(
            0,
            toFiniteNumber(data.phase1Duration)
        ),
        exposureDuration: Math.max(
            0,
            toFiniteNumber(data.exposureDuration)
        ),
        phase2Duration: Math.max(
            0,
            toFiniteNumber(data.phase2Duration)
        ),
        linkedPhases: text(data.linkedPhases),
        primaryActionLabel: text(
            data.primaryActionLabel,
            "Reservar cita"
        )
    };
}

async function resolveServiceLookup() {
    let query =
        typeof location.query === "function"
            ? await location.query()
            : location.query;

    if (
        !query ||
        typeof query !== "object" ||
        Array.isArray(query)
    ) {
        query = {};
    }

    try {
        query = mergeLocationQuery(query, location.url);
    } catch (error) {
        console.warn(
            "[servicio-2] No se pudo leer la query de la URL",
            {
                message: error?.message
            }
        );
    }

    // Explicit URL parameters are authoritative. Wix's query object can also
    // contain route/query values supplied by the editor; do not let those
    // shadow the current dynamic service-page slug.
    try {
        if (typeof location.url === "string" && location.url.trim()) {
            const urlParams = new URL(location.url).searchParams;
            const explicitServiceId = text(urlParams.get("serviceId"));
            if (explicitServiceId && _looksLikeGuid(explicitServiceId)) {
                return explicitServiceId.toLowerCase();
            }
            const explicitSlug = normalizeLookupValue(urlParams.get("slug"));
            if (explicitSlug) {
                return explicitSlug;
            }
        }
    } catch (error) {
        console.warn("[servicio-2] No se pudieron resolver los parámetros explícitos de URL", {
            message: error?.message
        });
    }

    // Dynamic page path identifies the currently selected catalog item. It
    // takes precedence over query() fallback values that may belong to a
    // previous Wix route.
    const path = await location.path();
    const segments = Array.isArray(path) ? path : [];
    const lastSegment = normalizeLookupValue(segments[segments.length - 1]);
    if (lastSegment) {
        const excludedValue = lastSegment.toLowerCase().trim();
        if (!EXCLUDED_PATHS.has(excludedValue)) {
            return lastSegment;
        }
    }

    // Keep Wix query fallback for Preview/editor routes that do not expose
    // the dynamic item slug in location.path().
    const queryServiceId = text(query?.serviceId);
    if (queryServiceId && _looksLikeGuid(queryServiceId)) {
        return queryServiceId.toLowerCase();
    }

    const querySlug = normalizeLookupValue(query?.slug);
    return querySlug || null;
}
function buildBookingUrl(service) {
    if (
        service.catalogEntryType !== "SERVICE" ||
        !_looksLikeGuid(getServiceId(service))
    ) {
        throw new Error(
            "Solo los servicios reservables pueden abrir el calendario de citas."
        );
    }

    const serviceId = getServiceId(service);
    const slug = getServiceSlug(service);

    const base = text(URLS?.CALENDARIO_2);

    if (!base.startsWith("/") || base.startsWith("//")) {
        throw new Error("La ruta canonica del calendario no esta configurada.");
    }

    const query = new URLSearchParams({
        serviceId,
        referral: "service_list_widget"
    });
    if (slug) query.set("slug", slug);

    return `${base}?${query.toString()}`;
}

function getServicesUrl() {
    return text(
        URLS?.SERVICIOS,
        "/reserva-online"
    );
}

async function loadService(
    lookupValue,
    traceId
) {
    const normalizedLookup =
        normalizeLookupValue(
            lookupValue
        );

    if (!normalizedLookup) {
        throw serviceLookupError({
            error: {
                code: "EMPTY_SERVICE_LOOKUP",
                message:
                    "No se recibió el identificador del servicio."
            }
        });
    }

    const result =
        await getServiceBySlugOrId(
            normalizedLookup
        );

    if (
        !result ||
        result.status !== "SUCCESS" ||
        !result.data ||
        typeof result.data !== "object"
    ) {
        throw serviceLookupError(result);
    }

    const service =
        normalizeCatalogEntry(
            result.data
        );

    console.info(
        "[servicio-2] Servicio cargado",
        {
            traceId,
            lookupValue: normalizedLookup,
            serviceId: service.serviceId,
            slug: service.slug,
            catalogEntryType:
                service.catalogEntryType
        }
    );

    return service;
}

async function handlePricingPlanPurchase(
    service,
    traceId,
    reply
) {
    if (purchaseInProgress) {
        reply(MESSAGE_TYPES.BOOK, {
            status: "ERROR",
            error: {
                code: "PURCHASE_IN_PROGRESS",
                message:
                    "Ya hay una compra en curso."
            }
        });

        return;
    }

    purchaseInProgress = true;

    try {
        const memberReady = await ensureMemberSession();
        if (!memberReady) {
            reply(MESSAGE_TYPES.BOOK, {
                status: "ERROR",
                error: {
                    code: "AUTH_REQUIRED",
                    message: "Inicia sesión para comprar el bono."
                }
            });
            showError("Inicia sesión para comprar el bono y vuelve a intentarlo.");
            return;
        }

        const purchase =
            await checkout.startOnlinePurchase(
                service.pricingPlanId
            );

        const orderId = text(
            purchase?.order?._id ||
            purchase?._id
        );

        if (!purchase || !orderId) {
            throw new Error(
                "La compra no devolvió una confirmación válida."
            );
        }

        console.info(
            "[servicio-2] Compra de plan iniciada",
            {
                traceId,
                pricingPlanId:
                    service.pricingPlanId,
                orderId
            }
        );

        reply(MESSAGE_TYPES.BOOK, {
            status: "SUCCESS",
            data: {
                catalogEntryType:
                    "PRICING_PLAN",
                title: service.title,
                sessionCount:
                    service.sessionCount,
                orderId
            }
        });
    } catch (error) {
        console.warn(
            "[servicio-2] Fallo en compra de plan",
            {
                traceId,
                pricingPlanId:
                    service.pricingPlanId,
                code: text(
                    error?.code,
                    "PRICING_PLAN_PURCHASE_FAILED"
                )
            }
        );

        reply(MESSAGE_TYPES.BOOK, {
            status: "ERROR",
            error: {
                code:
                    "PRICING_PLAN_PURCHASE_FAILED",
                message:
                    "No se ha podido completar la compra. Inténtalo de nuevo."
            }
        });

        showError(
            "No se ha podido completar la compra del bono. Inténtalo de nuevo."
        );
    } finally {
        purchaseInProgress = false;
    }
}

$w.onReady(async () => {
    const traceId = makeTraceId(
        "servicio"
    );

    let widget;

    try {
        widget = $w(
            "#htmlWidgetCustomService"
        );
    } catch (error) {
        showError(
            "El widget del servicio no está disponible."
        );
        return;
    }

    if (
        !widget ||
        typeof widget.postMessage !==
            "function" ||
        typeof widget.onMessage !==
            "function"
    ) {
        showError(
            "El widget del servicio no está disponible."
        );
        return;
    }

    try {
        // Instalar el listener antes de resolver URL/CMS evita perder MM_READY.
        bridge = createWidgetBridge(
            widget,
            {
                component: "htmlWidgetCustomService",
                traceId,
                requireBridgeId: true,
                transport: "wix-html-component",
                requireNonce: true,
                allowSingleCorrelationId: true,
                handshakeTimeoutMs: 60000,
                contextTimeoutMs: 120000,
                contextAttemptTimeoutMs: 45000,

                onContextReady: async (readyMessage) => {
                    let lookupValue;
                    try {
                        lookupValue = await resolveServiceLookup();
                    } catch (error) {
                        error.code = error.code || "SERVICE_URL_RESOLUTION_FAILED";
                        throw error;
                    }

                    if (!lookupValue) {
                        const error = new Error("No se pudo localizar el servicio en la URL.");
                        error.code = "SERVICE_IDENTIFIER_MISSING";
                        throw error;
                    }

                    resolvedService = await loadService(lookupValue, traceId);
                    return {
                        ...resolvedService,
                        nonce: readyMessage?.payload?.nonce || null
                    };
                },

                onWidgetMessage: async (
                    message,
                    reply
                ) => {
                    const type =
                        _getMessageType(
                            message
                        );

                    if (
                        type ===
                            MESSAGE_TYPES.READY ||
                        type ===
                            MESSAGE_TYPES.CONTEXT
                    ) {
                        return;
                    }

                    const payload =
                        _getPayload(
                            message
                        );

                    if (
                        type === MESSAGE_TYPES.BOOK &&
                        (!bridge || message.bridgeId !== bridge.bridgeId)
                    ) {
                        reply(MESSAGE_TYPES.BOOK, {
                            status: "ERROR",
                            error: {
                                code: "WIDGET_BRIDGE_ID_INVALID",
                                message: "La solicitud de reserva no pertenece a esta sesión del widget."
                            }
                        });
                        return;
                    }

                    if (!resolvedService) {
                        if (
                            type ===
                            MESSAGE_TYPES.BOOK
                        ) {
                            reply(
                                MESSAGE_TYPES.BOOK,
                                {
                                    status:
                                        "ERROR",
                                    error: {
                                        code:
                                            "SERVICE_NOT_READY",
                                        message:
                                            "El servicio aún se está cargando."
                                    }
                                }
                            );
                        }

                        return;
                    }

                    if (
                        type ===
                        MESSAGE_TYPES.BOOK
                    ) {
                        if (
                            resolvedService.catalogEntryType ===
                            "PRICING_PLAN"
                        ) {
                            await handlePricingPlanPurchase(
                                resolvedService,
                                traceId,
                                reply
                            );

                            return;
                        }

                        try {
                            const bookingUrl = buildBookingUrl(resolvedService);
                            const messageId = text(message?.messageId || message?.requestId);

                            if (bookingNavigationInProgress) {
                                if (messageId && messageId === activeBookingNavigationMessageId) {
                                    return;
                                }
                                reply(MESSAGE_TYPES.BOOK, {
                                    status: "ERROR",
                                    error: {
                                        code: "BOOKING_NAVIGATION_IN_PROGRESS",
                                        message: "La apertura del calendario ya está en curso."
                                    }
                                });
                                return;
                            }

                            bookingNavigationInProgress = true;
                            activeBookingNavigationMessageId = messageId;
                            reply(MESSAGE_TYPES.BOOK, {
                                status: "SUCCESS",
                                data: {
                                    serviceId: resolvedService.serviceId,
                                    bookingUrl
                                }
                            });

                            try {
                                await location.to(bookingUrl);
                            } catch (navigationError) {
                                bookingNavigationInProgress = false;
                                activeBookingNavigationMessageId = "";
                                throw navigationError;
                            }
                        } catch (error) {
                            console.warn(
                                "[servicio-2] Reserva inválida",
                                {
                                    traceId,
                                    code:
                                        error?.code,
                                    message:
                                        error?.message
                                }
                            );

                            reply(
                                MESSAGE_TYPES.BOOK,
                                {
                                    status:
                                        "ERROR",
                                    error: {
                                        code:
                                            error?.code ||
                                            "BOOKING_NAVIGATION_FAILED",
                                        message:
                                            "No se pudo abrir la reserva."
                                    }
                                }
                            );
                        }

                        return;
                    }

                    if (
                        type ===
                        MESSAGE_TYPES.NAV
                    ) {
                        const target =
                            text(
                                payload?.target
                            ).toUpperCase();

                        if (
                            !target ||
                            target ===
                                "SERVICIOS"
                        ) {
                            await location.to(
                                getServicesUrl()
                            );
                        }
                    }
                },

                onError: (
                    error,
                    detail
                ) => {
                    bridgeError(
                        error?.code,
                        error?.message,
                        traceId,
                        detail
                    );
                }
            }
        );

        if (!bridge) {
            showError(
                "No se pudo inicializar el widget del servicio."
            );
        }
    } catch (error) {
        console.error(
            "[servicio-2] Error de inicialización",
            {
                traceId,
                code: error?.code,
                message: error?.message
            }
        );

        showError(
            error?.message ||
            "No se pudo cargar el servicio."
        );
    }
});
