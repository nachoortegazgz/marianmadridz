/**
 * Deterministic raw-source SharePoint routing.
 * Month derives from source occurrence time, never worker clock/exportedAt.
 * This module resolves allowlisted paths only; it performs no I/O.
 */
const DOMAIN_ROOTS = Object.freeze({
 bookings: "09_Eventos_Operativos_Raw/01_Reservas",
 orders: "09_Eventos_Operativos_Raw/02_Pedidos",
 payments: "09_Eventos_Operativos_Raw/03_Pagos_Transacciones",
 tpv: "09_Eventos_Operativos_Raw/04_TPV",
 cash: "09_Eventos_Operativos_Raw/05_Caja_Movimientos",
 refunds: "09_Eventos_Operativos_Raw/06_Devoluciones_Reembolsos",
 inventory: "06_Inventario_y_Stock/Movimientos_Fuente",
 labor: "07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales",
 documents: "09_Eventos_Operativos_Raw/08_Documentos",
});
const ISO_TIMESTAMP_WITH_OFFSET = /^([0-9]{4})-([0-9]{2})-([0-9]{2})T([0-9]{2}):([0-9]{2}):([0-9]{2})(?:\\.([0-9]{1,9}))?(Z|[+-][0-9]{2}:[0-9]{2})$/;
function invalid(code) { const error = new Error(code); error.code = code; return error; }
function validateTimestamp(value) {
 if (typeof value !== "string") throw invalid("RAW_ROUTE_OCCURRED_AT_REQUIRED");
 const match = value.match(ISO_TIMESTAMP_WITH_OFFSET);
 if (!match) throw invalid("RAW_ROUTE_OCCURRED_AT_INVALID");
 const [, y, mo, d, h, mi, s, , offset] = match;
 const year = Number(y), month = Number(mo), day = Number(d), hour = Number(h), minute = Number(mi), second = Number(s);
 const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);\n const monthDays = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];\n const days = monthDays[month - 1] || 0;
 if (year < 1 || month < 1 || month > 12 || day < 1 || day > days || hour > 23 || minute > 59 || second > 59) throw invalid("RAW_ROUTE_OCCURRED_AT_INVALID");
 if (offset !== "Z") { const [oh, om] = offset.slice(1).split(":").map(Number); if (oh > 14 || om > 59 || (oh === 14 && om !== 0)) throw invalid("RAW_ROUTE_OCCURRED_AT_INVALID"); }
 const instant = new Date(value);
 if (Number.isNaN(instant.getTime())) throw invalid("RAW_ROUTE_OCCURRED_AT_INVALID");
 return { instant, isoYear: year, isoMonth: month };
}
function calendarParts(timestamp, timeZone) {
 const { instant, isoYear, isoMonth } = validateTimestamp(timestamp);
 if (timeZone === undefined || timeZone === null || timeZone === "") return { year: String(isoYear).padStart(4, "0"), month: String(isoMonth).padStart(2, "0") };
 if (typeof timeZone !== "string" || timeZone.length > 100) throw invalid("RAW_ROUTE_TIME_ZONE_INVALID");
 try {
  const parts = new Intl.DateTimeFormat("en", { timeZone, year: "numeric", month: "2-digit" }).formatToParts(instant);
  const year = parts.find((part) => part.type === "year")?.value, month = parts.find((part) => part.type === "month")?.value;
  if (!year || !month) throw new Error("calendar parts missing");
  return { year: year.padStart(4, "0"), month: month.padStart(2, "0") };
 } catch (_) { throw invalid("RAW_ROUTE_TIME_ZONE_INVALID"); }
}
export function resolveRawSourceMonthPath({ sourceDomain, occurredAt, timeZone } = {}) {
 if (typeof sourceDomain !== "string" || !Object.hasOwn(DOMAIN_ROOTS, sourceDomain)) throw invalid("RAW_ROUTE_DOMAIN_NOT_ALLOWLISTED");
 const { year, month } = calendarParts(occurredAt, timeZone), root = DOMAIN_ROOTS[sourceDomain];
 if (sourceDomain === "labor") return root.replace("/AAAA/", "/" + year + "/") + "/" + month;
 return root + "/" + year + "/" + month;
}
export function getRawSourceRouteDomains() { return Object.keys(DOMAIN_ROOTS); }