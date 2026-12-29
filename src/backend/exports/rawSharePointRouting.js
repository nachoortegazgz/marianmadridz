/**
 * Deterministic raw-source SharePoint path resolver.
 * Month derives from source occurrence time, never worker clock/exportedAt.
 * This module performs no I/O. The external transport may create missing year/month
 * segments only after this resolver returns an allowlisted path and the canonical
 * destination identity has been verified; ACL and writer gates remain independent.
 *
 * The approved logical layout has exactly eight first-level folders. Raw operational
 * envelopes live in a dedicated subtree below 08_Auditoria_y_Trazabilidad; labor
 * remains in its own 07_ root for future ACL isolation. No 09_ root is permitted.
 */
const DOMAIN_ROOTS = Object.freeze({
    bookings: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas",
    orders: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos",
    payments: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones",
    tpv: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV",
    cash: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos",
    closures: "03_Cierres_Z_Diarios",
    closureSummaries: "03_Cierres_Z_Diarios",
    invoices: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas",
    refunds: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos",
    inventory: "06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente",
    labor: "07_Laboral_RD8_2019/Registros_Horarios_Mensuales",
    documents: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos",
    executionTraces: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones",
});
const ISO_TIMESTAMP_WITH_OFFSET = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2}):([0-9]{2})(?:\.([0-9]{1,9}))?(Z|[+-][0-9]{2}:[0-9]{2})$/;

function invalid(code) {
    const error = new Error(code);
    error.code = code;
    return error;
}

function validateTimestamp(value) {
    if (typeof value !== "string") throw invalid("RAW_ROUTE_OCCURRED_AT_REQUIRED");
    const match = value.match(ISO_TIMESTAMP_WITH_OFFSET);
    if (!match) throw invalid("RAW_ROUTE_OCCURRED_AT_INVALID");

    const [, yearText, monthText, dayText, hourText, minuteText, secondText, , offset] = match;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const hour = Number(hourText);
    const minute = Number(minuteText);
    const second = Number(secondText);
    const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const monthDays = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const daysInMonth = monthDays[month - 1] || 0;

    if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth ||
        hour > 23 || minute > 59 || second > 59) {
        throw invalid("RAW_ROUTE_OCCURRED_AT_INVALID");
    }

    if (offset !== "Z") {
        const [offsetHours, offsetMinutes] = offset.slice(1).split(":").map(Number);
        if (offsetHours > 14 || offsetMinutes > 59 ||
            (offsetHours === 14 && offsetMinutes !== 0)) {
            throw invalid("RAW_ROUTE_OCCURRED_AT_INVALID");
        }
    }

    const instant = new Date(value);
    if (Number.isNaN(instant.getTime())) throw invalid("RAW_ROUTE_OCCURRED_AT_INVALID");
    return { instant, isoYear: year, isoMonth: month };
}

function calendarParts(timestamp, timeZone) {
    const { instant, isoYear, isoMonth } = validateTimestamp(timestamp);
    if (timeZone === undefined || timeZone === null || timeZone === "") {
        return {
            year: String(isoYear).padStart(4, "0"),
            month: String(isoMonth).padStart(2, "0"),
        };
    }
    if (typeof timeZone !== "string" || timeZone.length > 100) {
        throw invalid("RAW_ROUTE_TIME_ZONE_INVALID");
    }

    try {
        const parts = new Intl.DateTimeFormat("en", {
            calendar: "gregory",
            numberingSystem: "latn",
            timeZone,
            year: "numeric",
            month: "2-digit",
        }).formatToParts(instant);
        const year = parts.find((part) => part.type === "year")?.value;
        const month = parts.find((part) => part.type === "month")?.value;
        if (!year || !month) throw new Error("RAW_ROUTE_CALENDAR_PARTS_MISSING");
        return { year: year.padStart(4, "0"), month: month.padStart(2, "0") };
    } catch {
        throw invalid("RAW_ROUTE_TIME_ZONE_INVALID");
    }
}

export function resolveRawSourceMonthPath({ sourceDomain, occurredAt, timeZone } = {}) {
    if (typeof sourceDomain !== "string" || !Object.hasOwn(DOMAIN_ROOTS, sourceDomain)) {
        throw invalid("RAW_ROUTE_DOMAIN_NOT_ALLOWLISTED");
    }
    const { year, month } = calendarParts(occurredAt, timeZone);
    const root = DOMAIN_ROOTS[sourceDomain];
    if (sourceDomain === "labor") {
        return "07_Laboral_RD8_2019/" + year + "/Registros_Horarios_Mensuales/" + month;
    }
    return root + "/" + year + "/" + month;
}

export function getRawSourceRouteDomains() {
    return Object.keys(DOMAIN_ROOTS);
}
