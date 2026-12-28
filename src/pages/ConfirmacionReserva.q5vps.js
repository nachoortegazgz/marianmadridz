/*
=============================================================================
MODULE: pages/ConfirmacionReserva.q5vps.js
VERSION: v1.5-SECURE-WIDGET-BRIDGE
BASE: v1.5-SECURE-WIDGET-BRIDGE
RESPONSIBILITY: Mostrar confirmación de reserva tras éxito presencial u online.
STANDARDS: G10 ASCII Strict. Uso estricto de APIs Velo actuales.
CONTRATO: Recibe datos via lightbox.getContext(): { booking, bookingId, service, traceId }.
=============================================================================

CORRECCIONES v1.5:
  - CONF-12 (P0): createWidgetBridge comparte el protocolo version 1,
    bridgeId del peer y nonce CSPRNG de 64 hex. El iframe valida origen
    exacto, bridgeId, nonce y correlación antes de aceptar contexto.
  - CONF-13 (P1): __debug_standalone requiere localhost y doble opt-in;
    no existe bypass de handshake en Preview publicado o producción.
  - CONF-11 (P0): navegación desde el HTML vía MM_NAV. El HTML envía
    { target: "MIS_RESERVAS" | "HOME" | "RESERVA_ONLINE" } y Velo traduce
    el destino lógico a URL real usando URLS.* de mmUtils.

CORRECCIONES v1.3:
  - CONF-08 (P0): el bridge se registra antes de resolver los datos.
    onContextReady espera el payload y conserva el primer READY; ya no
    existe un postMessage legacy version 1.0 ni handshake sin nonce.
  - CONF-09 (P1): $w("#html2") envuelto en try/catch. Si el elemento
    no existe, el bridge se desactiva silenciosamente sin romper la
    página.
  - CONF-10 (P1): mapBackendResultToUI y renderConfirmation sanean
    data.totalAmount a un Number finito. Cualquier undefined/NaN
    produce "0,00 €" en lugar de "NaN €".

CORRECCIONES v1.2:
  - CONF-06: helpers seguros _safeCollapse / _safeExpand / _safeSetText.
    Algunos elementos (HtmlComponent, Image en ciertos temas, Slider)
    no exponen collapse/expand. Si el elemento no existe, $w lanza al
    acceder. Probamos collapse y caemos a hide; expand y caemos a show.
  - CONF-07: buildConfirmationWidgetPayload lee primero los campos
    enriquecidos por calendario-2.js (slotStart, firstName, addOns,
    etc.) y cae a bookingIds[], slotStart normalizado y addOns[] si los
    campos directos no existen.
=============================================================================
*/
import { lightbox } from "@wix/site-window";
import { location } from "@wix/site-location";
import { getConfirmedBookingForDisplay } from "backend/reservas.web.js";
import {
    _safeTrim,
    _toDateSafe,
    getMadridLocalStringNoZ,
    URLS,
} from "public/mmUtils";
import { createWidgetBridge, MESSAGE_TYPES as WIDGET_MESSAGE_TYPES } from "public/widgetBridge";

const ELEMENTS = {
    TITLE: "#titleText",
    BOOKING_ID: "#bookingIdText",
    SERVICE_NAME: "#serviceNameText",
    DATE_TIME: "#dateTimeText",
    STAFF_NAME: "#staffNameText",
    TOTAL_AMOUNT: "#totalAmountText",
    STATUS: "#statusText",
    BTN_HOME: "#homeButton",
    BTN_CALENDAR: "#calendarButton",
    ERROR_MSG: "#errorMessage",
};

/* El bridge valida versión, identidad del peer y nonce antes de aceptar mensajes. */

/* CONF-06: helpers seguros para collapse/expand. */
function _safeCollapse(selector) {
    try {
        const el = $w(selector);
        if (!el) return;
        if (typeof el.collapse === "function") {
            el.collapse();
        } else if (typeof el.hide === "function") {
            el.hide();
        }
    } catch (_) {
        /* elemento inexistente o no colapsable: ignorar */
    }
}

function _safeExpand(selector) {
    try {
        const el = $w(selector);
        if (!el) return;
        if (typeof el.expand === "function") {
            el.expand();
        } else if (typeof el.show === "function") {
            el.show();
        }
    } catch (_) {
        /* elemento inexistente o no expandible: ignorar */
    }
}

function _safeSetText(selector, value) {
    try {
        const el = $w(selector);
        if (el && typeof el.text !== "undefined") {
            el.text = String(value ?? "");
        }
    } catch (_) {
        /* elemento inexistente: ignorar */
    }
}

/* CONF-11: resuelve el target simbólico del HTML a URL real.
 * - MIS_RESERVAS  → URLS.MIS_RESERVAS
 * - HOME          → URLS.HOME
 * - RESERVA_ONLINE→ URLS.SERVICIOS
 * Legacy: acepta { url: "..." } limitado a rutas conocidas. */
function _resolveNavTarget(payload) {
    if (!payload || typeof payload !== "object") return "";

    if (typeof payload.target === "string") {
        const t = payload.target.toUpperCase();
        if (t === "MIS_RESERVAS") {
            return URLS.MIS_RESERVAS;
        }
        if (t === "HOME") {
            return URLS.HOME;
        }
        if (t === "RESERVA_ONLINE") {
            return URLS.SERVICIOS;
        }
        return "";
    }

    if (typeof payload.url === "string") {
        const legacyAllowed = [URLS.HOME, URLS.MIS_RESERVAS, URLS.SERVICIOS];
        return legacyAllowed.includes(payload.url) ? payload.url : "";
    }

    return "";
}

$w.onReady(async function () {
    let htmlWidget = null;
    let resolveWidgetPayload;
    let widgetPayloadResolved = false;
    const widgetPayloadReady = new Promise((resolve) => {
        resolveWidgetPayload = resolve;
    });
    const settleWidgetPayload = (payload) => {
        if (widgetPayloadResolved) return;
        widgetPayloadResolved = true;
        resolveWidgetPayload(payload);
    };

    try {
        htmlWidget = $w("#html2");
    } catch (_) {
        htmlWidget = null;
    }

    if (htmlWidget && typeof htmlWidget.onMessage === "function" &&
        typeof htmlWidget.postMessage === "function") {
        try {
            createWidgetBridge(htmlWidget, {
                component: "htmlConfirmation",
                transport: "wix-html-component",
                usePeerBridgeId: true,
                requireNonce: true,
                allowedTypes: [
                    WIDGET_MESSAGE_TYPES.READY,
                    WIDGET_MESSAGE_TYPES.CONTEXT,
                    WIDGET_MESSAGE_TYPES.NAV,
                ],
                contextTimeoutMs: 30000,
                onContextReady: async (message) => {
                    const payload = await widgetPayloadReady;
                    return {
                        ...payload,
                        component: "htmlConfirmation",
                        protocolVersion: 1,
                        nonce: message?.payload?.nonce,
                    };
                },
                onWidgetMessage: async (message) => {
                    if (message?.type !== WIDGET_MESSAGE_TYPES.NAV) return;
                    const targetUrl = _resolveNavTarget(message.payload);
                    if (!targetUrl) {
                        console.warn("[ConfirmacionReserva] MM_NAV sin target válido", {
                            payload: message.payload,
                        });
                        return;
                    }
                    try {
                        location.to(targetUrl);
                    } catch (error) {
                        console.error("[ConfirmacionReserva] location.to failed", {
                            targetUrl,
                            error: error?.message,
                        });
                    }
                },
                onError: (error) => {
                    console.warn("[ConfirmacionReserva] widget bridge", {
                        code: error?.code || "WIDGET_BRIDGE_ERROR",
                    });
                },
            });
        } catch (error) {
            console.error("[ConfirmacionReserva] No se pudo iniciar el bridge seguro", {
                code: error?.code || error?.message || "WIDGET_BRIDGE_INIT_FAILED",
            });
            settleWidgetPayload({ error: "No se pudo iniciar el canal seguro de confirmación." });
        }
    }

    let context = null;
    try {
        context = await lightbox.getContext();
    } catch (_) {
        // This page may also be reached directly after checkout, outside a lightbox.
    }

    let query = {};
    if (!context?.bookingId) {
        try {
            const queryResult = typeof location.query === "function"
                ? await location.query()
                : location.query;
            if (queryResult && typeof queryResult === "object" && !Array.isArray(queryResult)) {
                query = queryResult;
            }
        } catch (error) {
            console.warn("[ConfirmacionReserva] No se pudo leer la query de retorno", {
                message: error?.message,
            });
        }
    }

    const bookingId = _safeTrim(context?.bookingId || query?.bookingId || "");
    const displayToken = _safeTrim(query?.displayToken || "");
    if (!bookingId && !displayToken) {
        const message = "No se pudo cargar la información de la reserva.";
        settleWidgetPayload({ error: message });
        showError(message);
        return;
    }

    const displayContext = context && typeof context === "object"
        ? { ...context, bookingId: context.bookingId || bookingId }
        : { bookingId };

    try {
        let displayData;

        if (context?.booking && context?.service) {
            displayData = mapContextToUI(context.booking, context.service);
        } else {
            // The server verifies the authenticated member owns bookingId,
            // or consumes the one-time displayToken for an anonymous return.
            const result = await getConfirmedBookingForDisplay({ bookingId, displayToken });
            if (!result.ok) {
                throw new Error(result.error || "Reserva no encontrada");
            }
            displayData = mapBackendResultToUI(result.data);
        }

        const confirmationWidgetPayload = buildConfirmationWidgetPayload(
            displayContext,
            displayData
        );
        renderConfirmation(displayData);
        settleWidgetPayload(confirmationWidgetPayload);
    } catch (error) {
        console.error("[ConfirmacionReserva] Error:", error);
        const message = "Ocurrió un error al cargar la confirmación. Por favor, contacte con soporte.";
        settleWidgetPayload({ error: message });
        showError(message);
    }
});

/**
 * CONF-07: buildConfirmationWidgetPayload lee primero los campos
 * enriquecidos por calendario-2.js (slotStart, firstName, addOns, etc.)
 * y cae a bookingIds[], slotStart normalizado y addOns[] si los campos
 * directos no existen. Resultado: payload plano y completo que el
 * HTML #html2 puede renderizar sin transformaciones adicionales.
 */
function _toPublicBookingReference(value) {
    const raw = _safeTrim(value, 120).toUpperCase();
    if (/^MM-[A-F0-9]{12}$/.test(raw)) return raw;
    const compact = raw.replace(/-/g, "");
    return /^[A-F0-9]{32}$/.test(compact) ? `MM-${compact.slice(-12)}` : "";
}

function buildConfirmationWidgetPayload(context, displayData) {
    const booking =
        context && context.booking && typeof context.booking === "object"
            ? context.booking
            : {};
    const service =
        context && context.service && typeof context.service === "object"
            ? context.service
            : {};
    const safeText = (value, max = 200) => _safeTrim(value, max);

    const bookingIdsArr = Array.isArray(booking.bookingIds)
        ? booking.bookingIds
        : [];

    const rawBookingIdF1 = safeText(
        booking.bookingIdF1 ||
            booking.bookingId ||
            booking.id ||
            bookingIdsArr[0] ||
            displayData?.bookingId ||
            context.bookingId,
        120
    );
    const bookingIdF1 = _toPublicBookingReference(rawBookingIdF1);
    const rawBookingIdF2 = safeText(
        booking.bookingIdF2 ||
            (bookingIdsArr.length > 1 ? bookingIdsArr[1] : ""),
        120
    );
    const hasBookingIdF2 = Boolean(rawBookingIdF2);
    // F2 is internal-only; retain the dual-phase flag, never its native ID.
    const bookingIdF2 = "";

    let fecha = safeText(booking.fecha || context.fecha || "", 80);
    let hora = safeText(booking.hora || context.hora || "", 20);
    let horaF2 = safeText(booking.horaF2 || context.horaF2 || "", 20);

    if (!fecha && booking.slotStart) {
        const startStr = getMadridLocalStringNoZ(
            _toDateSafe(booking.slotStart)
        );
        if (startStr) {
            const parts = startStr.split("T");
            const d = parts[0].split("-");
            fecha = `${d[2]}/${d[1]}/${d[0]}`;
            hora = (parts[1] || "").substring(0, 5) || hora;
        }
    }
    if (!horaF2 && booking.slotF2Start) {
        const startStr = getMadridLocalStringNoZ(
            _toDateSafe(booking.slotF2Start)
        );
        if (startStr) {
            horaF2 = (startStr.split("T")[1] || "").substring(0, 5);
        }
    }

    let extrasText = safeText(
        booking.extrasText || booking.extras || context.extras || "",
        300
    );
    if (!extrasText && Array.isArray(booking.addOns)) {
        extrasText = booking.addOns
            .map((a) => a.name || a.addonId || "")
            .filter(Boolean)
            .join(", ");
    }
    if (!extrasText) extrasText = "Ninguno";

    const duracion = safeText(
        booking.duracion ||
            booking.durationMinutes ||
            service.totalDuration ||
            context.duracion ||
            "",
        40
    );

    const amount =
        booking.total ??
        booking.totalAmount ??
        displayData.totalAmount ??
        0;
    const slotValue = (value) => {
        const raw = safeText(value, 100);
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw) &&
            !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)) return raw.slice(0, 19);
        const parsed = _toDateSafe(value);
        return parsed ? getMadridLocalStringNoZ(parsed) : "";
    };

    return {
        bookingIdF1,
        bookingIdF2,
        serviceId: safeText(booking.serviceId || service.serviceId, 120),
        tituloServicio: safeText(
            service.title || displayData.serviceName || "Servicio reservado",
            160
        ),
        fecha,
        hora,
        horaF2,
        slotStart: slotValue(booking.slotStart || booking.startDate || context.slotStart),
        slotEnd: slotValue(booking.slotEnd || booking.endDate || context.slotEnd),
        slotF2Start: slotValue(booking.slotF2Start || context.slotF2Start),
        slotF2End: slotValue(booking.slotF2End || context.slotF2End),
        duracion,
        extras: extrasText,
        total: Number.isFinite(Number(amount)) ? Number(amount) : 0,
        appointmentNote: safeText(
            booking.appointmentNote ||
                context.appointmentNote ||
                context.nota,
            200
        ),
        isCombined:
            booking.isCombined === true ||
            booking.isDual === true ||
            hasBookingIdF2,
        serviceName: safeText(
            displayData.serviceName || service.title,
            160
        ),
        dateTime: safeText(displayData.dateTime, 100),
        status: safeText(displayData.status || "CONFIRMED", 40),
    };
}

function mapContextToUI(booking, service) {
    const slotStart =
        booking.slotStart || booking.startDate || booking.slotF1?.localStartDate;
    return {
        bookingId: _toPublicBookingReference(booking.bookingId || booking.id),
        serviceName: service?.title || "Servicio Reservado",
        dateTime: formatDateTime(slotStart),
        totalAmount: booking.total ?? booking.totalAmount ?? service?.price ?? 0,
        status: "CONFIRMED",
    };
}

function mapBackendResultToUI(data) {
    /* CONF-10: saneo defensivo. El backend puede no devolver totalAmount. */
    const safeAmount = Number.isFinite(Number(data && data.totalAmount))
        ? Number(data.totalAmount)
        : 0;
    return {
        bookingId: _toPublicBookingReference(data && data.bookingReference),
        serviceName: "Servicio Confirmado",
        dateTime: formatDateTime(data && data.slotStart),
        totalAmount: safeAmount,
        status: (data && data.bookingStatus) || "CONFIRMED",
    };
}

function renderConfirmation(data) {
    _safeSetText(ELEMENTS.TITLE, "¡Reserva Confirmada!");
    _safeSetText(
        ELEMENTS.BOOKING_ID,
        `Referencia: ${_safeTrim(data && data.bookingId)}`
    );
    _safeSetText(ELEMENTS.SERVICE_NAME, data && data.serviceName);
    _safeSetText(ELEMENTS.DATE_TIME, data && data.dateTime);
    /* La asignación de profesional es información interna: nunca mostrarla. */
    _safeCollapse(ELEMENTS.STAFF_NAME);

    /* CONF-10: formateo de moneda tolerante a undefined/NaN. */
    const rawAmount = Number(data && data.totalAmount);
    const safeAmount = Number.isFinite(rawAmount) ? rawAmount : 0;
    const formatter = new Intl.NumberFormat("es-ES", {
        style: "currency",
        currency: "EUR",
    });
    _safeSetText(ELEMENTS.TOTAL_AMOUNT, formatter.format(safeAmount));
    _safeSetText(ELEMENTS.STATUS, "Estado: Confirmado");

    _safeCollapse(ELEMENTS.ERROR_MSG);
}

function formatDateTime(dateInput) {
    if (!dateInput) return "Fecha por confirmar";
    const date = _toDateSafe(dateInput);
    if (!date) return "Fecha inválida";
    const madridString = getMadridLocalStringNoZ(date);
    const [datePart, timePart] = madridString.split("T");
    const [year, month, day] = datePart.split("-");
    return `${day}/${month}/${year} a las ${(timePart || "").substring(0, 5)}`;
}

function showError(message) {
    _safeSetText(ELEMENTS.TITLE, "Error");
    _safeSetText(ELEMENTS.ERROR_MSG, message);
    _safeExpand(ELEMENTS.ERROR_MSG);

    _safeCollapse(ELEMENTS.BOOKING_ID);
    _safeCollapse(ELEMENTS.SERVICE_NAME);
    _safeCollapse(ELEMENTS.DATE_TIME);
    _safeCollapse(ELEMENTS.STAFF_NAME);
    _safeCollapse(ELEMENTS.TOTAL_AMOUNT);
    _safeCollapse(ELEMENTS.STATUS);
}

// =============================================================================
// EVENT HANDLERS
// =============================================================================

export function homeButton_click(event) {
    location.to(URLS.HOME);
}

export function calendarButton_click(event) {
    location.to(URLS.SERVICIOS);
}
