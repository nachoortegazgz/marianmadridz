import test from "node:test";
import assert from "node:assert/strict";
import { resolveRawSourceMonthPath, getRawSourceRouteDomains } from "../exports/rawSharePointRouting.js";

const RAW = "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/";

test("routes by the source calendar in its declared timezone without a ninth root", () => {
    const path = resolveRawSourceMonthPath({
        sourceDomain: "bookings",
        occurredAt: "2026-11-30T23:30:00Z",
        timeZone: "Europe/Madrid",
    });
    assert.equal(path, RAW + "01_Reservas/2026/12");
    assert.equal(path.split("/")[0], "08_Auditoria_y_Trazabilidad");
    assert.doesNotMatch(path, /^09_/);
});

test("preserves the ISO timestamp calendar when source timezone is absent", () => {
    assert.equal(resolveRawSourceMonthPath({
        sourceDomain: "orders",
        occurredAt: "2026-01-01T00:15:00+02:00",
    }), RAW + "02_Pedidos/2026/01");
});

test("accepts fractional seconds in source ISO timestamps", () => {
    assert.equal(resolveRawSourceMonthPath({
        sourceDomain: "orders",
        occurredAt: "2026-01-01T00:15:00.123456789+02:00",
    }), RAW + "02_Pedidos/2026/01");
});

test("routes Z closures to the daily-close legal root", () => {
    assert.equal(resolveRawSourceMonthPath({ sourceDomain: "closures", occurredAt: "2026-04-15T10:00:00Z" }), "03_Cierres_Z_Diarios/2026/04");
});

test("routes labor under the physically observed annual folder for ACL isolation", () => {
    assert.equal(resolveRawSourceMonthPath({
        sourceDomain: "labor",
        occurredAt: "2026-04-15T10:00:00+02:00",
    }), "07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales/04");
});

test("keeps inventory raw events separate from inventory-derived documents", () => {
    assert.equal(resolveRawSourceMonthPath({
        sourceDomain: "inventory",
        occurredAt: "2026-04-15T10:00:00Z",
    }), "06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/2026/04");
});

test("routes all allowlisted source domains only within the approved eight-root schema", () => {
    assert.equal(getRawSourceRouteDomains().length, 13);
    const expected = {
        bookings: RAW + "01_Reservas/2026/04",
        orders: RAW + "02_Pedidos/2026/04",
        payments: RAW + "03_Pagos_Transacciones/2026/04",
        tpv: RAW + "04_TPV/2026/04",
        cash: RAW + "05_Caja_Movimientos/2026/04",
        closures: "03_Cierres_Z_Diarios/2026/04",
        closureSummaries: "03_Cierres_Z_Diarios/2026/04",
        refunds: RAW + "06_Devoluciones_Reembolsos/2026/04",
        invoices: RAW + "07_Facturas/2026/04",
        documents: RAW + "08_Documentos/2026/04",
        executionTraces: RAW + "08_Documentos/Ejecuciones/2026/04",
    };
    for (const [sourceDomain, expectedPath] of Object.entries(expected)) {
        assert.equal(resolveRawSourceMonthPath({
            sourceDomain, occurredAt: "2026-04-15T10:00:00Z",
        }), expectedPath);
    }
    for (const sourceDomain of getRawSourceRouteDomains()) {
        const firstLevel = resolveRawSourceMonthPath({
            sourceDomain, occurredAt: "2026-04-15T10:00:00Z",
        }).split("/")[0];
        assert.ok(["01_Facturacion_Emitida", "02_Facturacion_Recibida_Proveedores",
            "03_Cierres_Z_Diarios", "04_Libros_Registro_AEAT",
            "05_Paquetes_Gestoria_Trimestral", "06_Inventario_y_Stock",
            "07_Laboral_RD8_2019", "08_Auditoria_y_Trazabilidad"].includes(firstLevel));
        assert.notEqual(firstLevel, "09_Eventos_Operativos_Raw");
    }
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
