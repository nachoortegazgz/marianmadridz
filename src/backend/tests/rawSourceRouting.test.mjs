import test from "node:test";
import assert from "node:assert/strict";
import { resolveRawSourceMonthPath } from "../exports/rawSharePointRouting.js";
import { writeRawSourceEventCore } from "../exports/rawSourceWriterCore.js";
import { writeRawSourceEvent } from "../exports/rawSourceWriter.js";
import { FISCAL_EXTERNAL_INTEGRATION_READ_ONLY,
  AEAT_TPV_FISCAL_WRITES_ENABLED, LEGACY_CAJAS_FISCAL_WRITES_ENABLED } from "../internalConfig.js";

const occurredAt = "2026-12-17T10:00:00Z";
const canonical = "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/2026/12";

test("fiscal writers remain independently gated", () => {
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

test("RAW synthetic-qa writer is not blocked by the obsolete target-mode selector", async () => {
    let reservations = 0;
    let transports = 0;
    const result = await writeRawSourceEventCore({
        eventId: "evt-raw-target-mode-removed",
        environment: "synthetic-qa",
        targetMode: "PRODUCTION",
        eventType: "ORDER_CREATED",
        sourceSystem: "WIX_ECOMMERCE",
        sourceDomain: "orders",
        sourceRecordId: "order-raw-target-mode-removed",
        occurredAt,
        rawPayload: { synthetic: true },
    }, {
        outbox: { async reserveEvent(record) { reservations++; assert.equal(record.environment, "synthetic-qa"); return { created: true, item: record }; },
            async markDelivered() {} },
        transport: async () => { transports++; return { itemId: "qa-upload", readBackVerified: true }; },
    });
    assert.equal(result.status, "DELIVERED");
    assert.equal(reservations, 1);
    assert.equal(transports, 1);
});

test("unknown domains and foreign logical roots are rejected by the router", () => {
    assert.throws(() => resolveRawSourceMonthPath({ sourceDomain: "shared-documents", occurredAt }),
        (error) => error.code === "RAW_ROUTE_DOMAIN_NOT_ALLOWLISTED");
    assert.throws(() => resolveRawSourceMonthPath({ sourceDomain: "../Documentos", occurredAt }),
        (error) => error.code === "RAW_ROUTE_DOMAIN_NOT_ALLOWLISTED");
});
