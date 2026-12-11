import test from "node:test";
import assert from "node:assert/strict";
import { resolveRawSourceMonthPath, getRawSourceRouteDomains } from "../exports/rawSharePointRouting.js";
test("routes by source calendar month, not export time", () => {
 assert.equal(resolveRawSourceMonthPath({ sourceDomain: "bookings", occurredAt: "2026-11-30T23:30:00Z", timeZone: "Europe/Madrid" }), "09_Eventos_Operativos_Raw/01_Reservas/2026/12");
});
test("retains ISO calendar month when source timezone is absent", () => {
 assert.equal(resolveRawSourceMonthPath({ sourceDomain: "orders", occurredAt: "2026-01-01T00:15:00+02:00" }), "09_Eventos_Operativos_Raw/02_Pedidos/2026/01");
});
test("supports allowlisted domain roots and special labor hierarchy", () => {
 assert.equal(getRawSourceRouteDomains().length, 9);
 assert.equal(resolveRawSourceMonthPath({ sourceDomain: "labor", occurredAt: "2026-04-15T10:00:00+02:00" }), "07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales/04");
 assert.equal(resolveRawSourceMonthPath({ sourceDomain: "inventory", occurredAt: "2026-04-15T10:00:00Z" }), "06_Inventario_y_Stock/Movimientos_Fuente/2026/04");
});
test("rejects unknown domains and invalid or ambiguous timestamps", () => {
 assert.throws(() => resolveRawSourceMonthPath({ sourceDomain: "../other", occurredAt: "2026-01-01T00:00:00Z" }), /RAW_ROUTE_DOMAIN_NOT_ALLOWLISTED/);
 assert.throws(() => resolveRawSourceMonthPath({ sourceDomain: "bookings", occurredAt: "2026-01-01" }), /RAW_ROUTE_OCCURRED_AT_INVALID/);
 assert.throws(() => resolveRawSourceMonthPath({ sourceDomain: "bookings", occurredAt: "2026-02-30T10:00:00Z" }), /RAW_ROUTE_OCCURRED_AT_INVALID/);
 assert.throws(() => resolveRawSourceMonthPath({ sourceDomain: "bookings", occurredAt: "2026-01-01T00:00:00Z", timeZone: "../../etc" }), /RAW_ROUTE_TIME_ZONE_INVALID/);
});
test("rejects missing dates rather than falling back to worker clock", () => {
 assert.throws(() => resolveRawSourceMonthPath({ sourceDomain: "bookings" }), /RAW_ROUTE_OCCURRED_AT_REQUIRED/);
});