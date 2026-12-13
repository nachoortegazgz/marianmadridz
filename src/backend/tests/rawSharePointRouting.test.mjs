import test from "node:test";
import assert from "node:assert/strict";
import { resolveRawSourceMonthPath, getRawSourceRouteDomains } from "../exports/rawSharePointRouting.js";

test("routes by the source calendar in its declared timezone", () => {
    assert.equal(resolveRawSourceMonthPath({
        sourceDomain: "bookings",
        occurredAt: "2026-11-30T23:30:00Z",
        timeZone: "Europe/Madrid",
    }), "09_Eventos_Operativos_Raw/01_Reservas/2026/12");
});

test("preserves the ISO timestamp calendar when source timezone is absent", () => {
    assert.equal(resolveRawSourceMonthPath({
        sourceDomain: "orders",
        occurredAt: "2026-01-01T00:15:00+02:00",
    }), "09_Eventos_Operativos_Raw/02_Pedidos/2026/01");
});

test("accepts fractional seconds in source ISO timestamps", () => {
    assert.equal(resolveRawSourceMonthPath({
        sourceDomain: "orders",
        occurredAt: "2026-01-01T00:15:00.123456789+02:00",
    }), "09_Eventos_Operativos_Raw/02_Pedidos/2026/01");
});

test("routes labor into its separate proposed hierarchy", () => {
    assert.equal(resolveRawSourceMonthPath({
        sourceDomain: "labor",
        occurredAt: "2026-04-15T10:00:00+02:00",
    }), "07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales/04");
});

test("supports the complete allowlist including invoices and inventory", () => {
    assert.equal(getRawSourceRouteDomains().length, 10);
    assert.equal(resolveRawSourceMonthPath({
        sourceDomain: "invoices",
        occurredAt: "2026-04-15T10:00:00Z",
    }), "09_Eventos_Operativos_Raw/07_Facturas/2026/04");
    assert.equal(resolveRawSourceMonthPath({
        sourceDomain: "inventory",
        occurredAt: "2026-04-15T10:00:00Z",
    }), "06_Inventario_y_Stock/Movimientos_Fuente/2026/04");
});

test("rejects unknown domains and ambiguous or impossible timestamps", () => {
    assert.throws(() => resolveRawSourceMonthPath({
        sourceDomain: "../other", occurredAt: "2026-01-01T00:00:00Z",
    }), (error) => error.code === "RAW_ROUTE_DOMAIN_NOT_ALLOWLISTED");

    for (const occurredAt of [
        "2026-01-01",
        "2026-02-30T10:00:00Z",
        "2026-01-01T24:00:00Z",
        "2026-01-01T00:00:00+14:01",
        "2026-01-01T00:00:00+01:60",
    ]) {
        assert.throws(() => resolveRawSourceMonthPath({
            sourceDomain: "bookings", occurredAt,
        }), (error) => error.code === "RAW_ROUTE_OCCURRED_AT_INVALID");
    }
});

test("rejects missing dates and invalid timezones without falling back to worker time", () => {
    assert.throws(() => resolveRawSourceMonthPath({ sourceDomain: "bookings" }),
        (error) => error.code === "RAW_ROUTE_OCCURRED_AT_REQUIRED");
    assert.throws(() => resolveRawSourceMonthPath({
        sourceDomain: "bookings",
        occurredAt: "2026-01-01T00:00:00Z",
        timeZone: "../../etc",
    }), (error) => error.code === "RAW_ROUTE_TIME_ZONE_INVALID");
});
