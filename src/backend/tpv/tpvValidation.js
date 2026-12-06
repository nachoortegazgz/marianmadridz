import { TPV_CATALOG_APP_IDS, TPV_PAYMENT_METHOD } from "backend/internalConfig";
import { toMinorUnits } from "backend/tpv/tpvUtils";

const PAYMENT_METHODS = Object.freeze(Object.values(TPV_PAYMENT_METHOD));
const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeQuantity(value) {
    const quantity = Number(value);
    if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 100000) {
        throw new Error("TPV_INVALID_QUANTITY");
    }
    return quantity;
}

function normalizeLine(line, index) {
    if (!line || typeof line !== "object" || Array.isArray(line)) {
        throw new Error("TPV_INVALID_LINE");
    }

    const tipoLinea = String(line.tipoLinea || "").trim().toUpperCase();
    if (!["SERVICIO", "PRODUCTO"].includes(tipoLinea)) {
        throw new Error("TPV_INVALID_LINE_TYPE");
    }

    const quantity = normalizeQuantity(line.cantidad);
    const itemId = String(line.itemId || "").trim();
    if (!GUID_RE.test(itemId)) throw new Error("TPV_CATALOG_ITEM_ID_INVALID");
    const expectedAppId = tipoLinea === "PRODUCTO"
        ? TPV_CATALOG_APP_IDS.WIX_STORES
        : TPV_CATALOG_APP_IDS.WIX_BOOKINGS;
    const appId = String(line.appId || "").trim();
    if (appId !== expectedAppId) throw new Error("TPV_TAX_CATALOG_APP_NOT_ALLOWED");
    const currency = String(line.currency || "").trim().toUpperCase();
    if (currency !== "EUR") throw new Error("TPV_CATALOG_CURRENCY_MISMATCH");
    if (typeof line.taxIncludedInPrice !== "boolean") throw new Error("TPV_TAX_SETTINGS_UNAVAILABLE");
    const unitMinor = toMinorUnits(line.precioUnitario, "UNIT_PRICE");
    const discountMinor = toMinorUnits(line.descuentoImporte || 0, "DISCOUNT");
    const catalogFullPriceMinor = quantity * unitMinor;
    const taxIncludedInPrice = line.taxIncludedInPrice;

    if (!Number.isSafeInteger(catalogFullPriceMinor) || catalogFullPriceMinor <= 0) {
        throw new Error("TPV_INVALID_LINE_AMOUNT");
    }
    if (discountMinor !== 0) throw new Error("TPV_DISCOUNT_NOT_CONFIGURED");

    const taxMinor = toMinorUnits(line.impuestosImporte || 0, "TAX");
    let subtotalMinor;
    let totalMinor;

    if (taxIncludedInPrice) {
        if (line.subtotalNeto === undefined) {
            throw new Error("TPV_LINE_SUBTOTAL_REQUIRED_FOR_TAX_INCLUDED");
        }
        subtotalMinor = toMinorUnits(line.subtotalNeto, "SUBTOTAL");
        totalMinor = catalogFullPriceMinor - discountMinor;
        if (subtotalMinor + taxMinor !== totalMinor) {
            throw new Error("TPV_LINE_TOTAL_MISMATCH");
        }
    } else {
        subtotalMinor = catalogFullPriceMinor - discountMinor;
        totalMinor = subtotalMinor + taxMinor;
        if (line.subtotalNeto !== undefined &&
            toMinorUnits(line.subtotalNeto, "SUBTOTAL") !== subtotalMinor) {
            throw new Error("TPV_LINE_SUBTOTAL_MISMATCH");
        }
    }

    if (line.totalLinea !== undefined &&
        toMinorUnits(line.totalLinea, "LINE_TOTAL") !== totalMinor) {
        throw new Error("TPV_LINE_TOTAL_MISMATCH");
    }

    const varianteId = line.varianteId ? String(line.varianteId).trim() : null;
    if (varianteId && tipoLinea !== "PRODUCTO") throw new Error("TPV_VARIANT_ONLY_FOR_PRODUCTS");
    if (varianteId && !GUID_RE.test(varianteId)) throw new Error("TPV_INVALID_VARIANT_ID");

    const concepto = String(line.concepto || "").trim();
    if (!concepto || concepto.length > 400) {
        throw new Error("TPV_INVALID_CONCEPT");
    }

    return Object.freeze({
        lineaNumero: index + 1,
        tipoLinea,
        itemId,
        appId,
        currency,
        ...(varianteId ? { varianteId } : {}),
        concepto,
        cantidad: quantity,
        precioUnitario: unitMinor / 100,
        descuentoImporte: discountMinor / 100,
        subtotalNeto: subtotalMinor / 100,
        impuestosImporte: taxMinor / 100,
        totalLinea: totalMinor / 100,
        taxIncludedInPrice,
        profesionalId: line.profesionalId ? String(line.profesionalId) : null,
        stockAfectado: tipoLinea === "PRODUCTO" && line.stockAfectado === true,
        totalMinor,
    });
}

function normalizePayments(pagos, totalMinor) {
    if (pagos === undefined || pagos === null) {
        return {
            pagos: Object.freeze([]),
            importePagadoMinor: 0,
            efectivoRecibidoMinor: 0,
            cambioEntregadoMinor: 0,
            paymentBreakdownMinor: Object.freeze(Object.fromEntries(PAYMENT_METHODS.map((method) => [method, 0]))),
        };
    }
    if (!Array.isArray(pagos)) {
        throw new Error("TPV_INVALID_PAYMENTS");
    }
    if (pagos.length > 1) throw new Error("TPV_PAYMENT_BATCH_UNSUPPORTED");

    let importePagadoMinor = 0;
    let efectivoRecibidoMinor = 0;
    let cambioEntregadoMinor = 0;
    const paymentBreakdownMinor = Object.fromEntries(
        PAYMENT_METHODS.map((method) => [method, 0])
    );
    const normalized = pagos.map((pago) => {
        const medioPago = String(pago?.medioPago || "").trim().toUpperCase();
        if (!PAYMENT_METHODS.includes(medioPago)) {
            throw new Error("TPV_INVALID_PAYMENT_METHOD");
        }
        const importeMinor = toMinorUnits(pago?.importe, "PAYMENT_AMOUNT");
        if (importeMinor <= 0) {
            throw new Error("TPV_INVALID_PAYMENT_AMOUNT");
        }
        const importeCambioMinor = toMinorUnits(pago?.importeCambio || 0, "CHANGE_AMOUNT");
        if (importeCambioMinor > 0 && medioPago !== "EFECTIVO") {
            throw new Error("TPV_CHANGE_REQUIRES_CASH");
        }
        if (importeCambioMinor > importeMinor) {
            throw new Error("TPV_CHANGE_EXCEEDS_CASH_RECEIVED");
        }
        const externalReference = medioPago === "EFECTIVO"
            ? null
            : String(pago?.externalReference || "").trim();
        const externalPaymentConfirmed = medioPago === "EFECTIVO"
            ? null
            : pago?.externalPaymentConfirmed === true;
        if (["TARJETA", "BIZUM"].includes(medioPago)) {
            if (externalReference.length < 4 || externalReference.length > 100) {
                throw new Error("TPV_EXTERNAL_PAYMENT_REFERENCE_REQUIRED");
            }
            if (externalPaymentConfirmed !== true) {
                throw new Error("TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED");
            }
            if (importeCambioMinor !== 0) {
                throw new Error("TPV_EXTERNAL_PAYMENT_CHANGE_UNSUPPORTED");
            }
        }
        const importeAplicadoMinor = importeMinor - importeCambioMinor;
        if (importeAplicadoMinor <= 0) {
            throw new Error("TPV_INVALID_APPLIED_PAYMENT_AMOUNT");
        }
        importePagadoMinor += importeAplicadoMinor;
        paymentBreakdownMinor[medioPago] += importeAplicadoMinor;
        if (medioPago === "EFECTIVO") {
            efectivoRecibidoMinor += importeMinor;
            cambioEntregadoMinor += importeCambioMinor;
        }
        return Object.freeze({
            medioPago,
            importe: importeMinor / 100,
            importeCambio: importeCambioMinor / 100,
            importeAplicado: importeAplicadoMinor / 100,
            externalReference,
            externalPaymentConfirmed,
        });
    });

    if (importePagadoMinor > totalMinor) {
        throw new Error("TPV_OVERPAYMENT");
    }

    return {
        pagos: Object.freeze(normalized),
        importePagadoMinor,
        efectivoRecibidoMinor,
        cambioEntregadoMinor,
        paymentBreakdownMinor: Object.freeze(paymentBreakdownMinor),
    };
}

/**
 * Validates the report's sale DTO without persisting it or initiating a payment.
 * All arithmetic is checked in minor currency units; tax is never inferred.
 */
export function validateSaleDraft(input = {}) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new Error("TPV_INVALID_SALE");
    }
    if (!Array.isArray(input.lineas) || input.lineas.length === 0) {
        throw new Error("TPV_LINES_REQUIRED");
    }

    const lineas = input.lineas.map(normalizeLine);
    const subtotalMinor = lineas.reduce((sum, line) => sum + toMinorUnits(line.subtotalNeto, "SUBTOTAL"), 0);
    const taxMinor = lineas.reduce((sum, line) => sum + toMinorUnits(line.impuestosImporte, "TAX"), 0);
    const totalMinor = lineas.reduce((sum, line) => sum + line.totalMinor, 0);

    if (input.subtotalNeto !== undefined &&
        toMinorUnits(input.subtotalNeto, "SUBTOTAL") !== subtotalMinor) {
        throw new Error("TPV_SALE_SUBTOTAL_MISMATCH");
    }
    if (input.impuestosTotal !== undefined &&
        toMinorUnits(input.impuestosTotal, "TAX_TOTAL") !== taxMinor) {
        throw new Error("TPV_SALE_TAX_MISMATCH");
    }
    if (input.totalVenta !== undefined &&
        toMinorUnits(input.totalVenta, "SALE_TOTAL") !== totalMinor) {
        throw new Error("TPV_SALE_TOTAL_MISMATCH");
    }

    const paymentResult = normalizePayments(input.pagos, totalMinor);
    const importePendienteMinor = totalMinor - paymentResult.importePagadoMinor;
    const paymentBreakdown = Object.freeze(Object.fromEntries(
        PAYMENT_METHODS.map((method) => [method, paymentResult.paymentBreakdownMinor[method] / 100])
    ));

    return Object.freeze({
        currency: "EUR",
        lineas,
        pagos: paymentResult.pagos,
        subtotalNeto: subtotalMinor / 100,
        impuestosTotal: taxMinor / 100,
        totalVenta: totalMinor / 100,
        importeAsignado: paymentResult.importePagadoMinor / 100,
        importePendienteAsignacion: importePendienteMinor / 100,
        desgloseMediosSeleccionados: paymentBreakdown,
        efectivoDeclarado: paymentResult.efectivoRecibidoMinor / 100,
        cambioDeclarado: paymentResult.cambioEntregadoMinor / 100,
        efectivoAsignado: paymentResult.paymentBreakdownMinor.EFECTIVO / 100,
        estadoVenta: "PENDIENTE_CONFIRMACION",
        estadoPago: "NO_VERIFICADO",
        paymentVerified: false,
        persisted: false,
    });
}
