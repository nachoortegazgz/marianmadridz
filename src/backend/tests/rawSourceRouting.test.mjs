import test from "node:test";
import assert from "node:assert/strict";
import { resolveRawSourceMonthPath } from "../exports/rawSharePointRouting.js";
import { writeRawSourceEventCore } from "../exports/rawSourceWriterCore.js";
import { writeRawSourceEvent } from "../exports/rawSourceWriter.js";
import { EXPORT_TARGET_MODE, FISCAL_EXTERNAL_INTEGRATION_READ_ONLY,
  AEAT_TPV_FISCAL_WRITES_ENABLED, LEGACY_CAJAS_FISCAL_WRITES_ENABLED } from "../internalConfig.js";

const occurredAt = "2026-12-17T10:00:00Z";
const canonical = "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/2026/12";

test("RAW export remains on the synthetic target and fiscal writers remain gated", () => {
    assert.equal(EXPORT_TARGET_MODE, "QA_SINTETICO");
    assert.equal(FISCAL_EXTERNAL_INTEGRATION_READ_ONLY, true);
    assert.equal(AEAT_TPV_FISCAL_WRITES_ENABLED, false);
    assert.equal(LEGACY_CAJAS_FISCAL_WRITES_ENABLED, false);
});

test("native RAW writer reserves events without a mode or temporary-window gate", async () => {
    let reservations = 0;
    const result = await writeRawSourceEvent({
        eventId: "evt-raw-writer-boundary",
        eventType: "ORDER_CREATED",
        sourceSystem: "WIX_ECOMMERCE",
        sourceDomain: "orders",
        sourceRecordId: "order-raw-writer-boundary",
        occurredAt,
        rawPayload: { synthetic: true },
    }, {
        outbox: {
            async reserveEvent(record) {
                reservations++;
                assert.equal(record.environment, "synthetic-qa");
                return { created: false, item: { status: "PENDING" } };
            },
            async markDelivered() {},
        },
    });
    assert.equal(reservations, 1);
    assert.equal(result.status, "DUPLICATE");
});

test("PRODUCTION mode routes only to the canonical library-relative root, without a QA subtree", () => {
    const path = resolveRawSourceMonthPath({ sourceDomain: "bookings", occurredAt, targetMode: "PRODUCTION" });
    assert.equal(path, canonical);
    assert.doesNotMatch(path, /_QA_SINTETICO/i);
    assert.doesNotMatch(path, /Documentos compartidos|Shared Documents|Documentos/i);
});

test("QA_SINTETICO mode uses the same canonical physical layout; QA is a policy mode, not a path prefix", () => {
    const path = resolveRawSourceMonthPath({ sourceDomain: "bookings", occurredAt, targetMode: "QA_SINTETICO" });
    assert.equal(path, canonical);
    assert.doesNotMatch(path, /_QA_SINTETICO/i);
});

test("a production-target write is denied with 403 before outbox or transport and alerts ControlOperativo", async () => {
    let reservations = 0;
    let transports = 0;
    const alerts = [];
    const result = await writeRawSourceEventCore({
        eventId: "evt-production-blocked",
        environment: "synthetic-qa",
        targetMode: "PRODUCTION",
    }, {
        outbox: { async reserveEvent() { reservations++; return { created: true }; } },
        transport: async () => { transports++; return { itemId: "unexpected", readBackVerified: true }; },
        notifyOperationalAlert: async (alert) => {
            alerts.push(alert);
            return { created: true, duplicate: false };
        },
    });
    assert.equal(result.status, "NOT_QUEUED");
    assert.equal(result.errorCode, "RAW_EXPORT_TARGET_MODE_FORBIDDEN");
    assert.equal(result.httpStatus, 403);
    assert.equal(result.alertPersisted, true);
    assert.equal(reservations, 0);
    assert.equal(transports, 0);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].alertType, "RAW_EXPORT_PRODUCTION_BLOCKED_BY_QA_MODE");
    assert.equal(alerts[0].severity, "ERROR");
});

test("unknown domains and foreign logical roots are rejected by the router", () => {
    assert.throws(() => resolveRawSourceMonthPath({ sourceDomain: "shared-documents", occurredAt }),
        (error) => error.code === "RAW_ROUTE_DOMAIN_NOT_ALLOWLISTED");
    assert.throws(() => resolveRawSourceMonthPath({ sourceDomain: "../Documentos", occurredAt }),
        (error) => error.code === "RAW_ROUTE_DOMAIN_NOT_ALLOWLISTED");
});
