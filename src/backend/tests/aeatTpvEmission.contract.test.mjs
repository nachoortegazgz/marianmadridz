import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sourceUrl = new URL("../aeatTpvEmission.js", import.meta.url);
const configUrl = new URL("../internalConfig.js", import.meta.url);
const gatewayUrl = new URL("../aeatGatewayBridge.js", import.meta.url);
const salesUrl = new URL("../tpv/tpvVentas.web.js", import.meta.url);

test("AEAT TPV fiscal ledger/outbox writes are enabled only for the isolated TEST_EXTERNAL path", async () => {
    const [source, config] = await Promise.all([
        readFile(sourceUrl, "utf8"),
        readFile(configUrl, "utf8"),
    ]);
    assert.match(config, /AEAT_TPV_FISCAL_WRITES_ENABLED: false/);
    assert.match(config, /ENVIRONMENT_MODE: "TEST_EXTERNAL"/);
    assert.match(config, /PRODUCTION_APPROVED: false/);
    assert.match(config, /AEAT_EXTERNAL_COMMUNICATIONS_ENABLED: false/);
    const start = source.indexOf("export async function appendAeatFiscalRecordForTpvSale");
    assert.ok(start >= 0);
    const body = source.slice(start);
    const gate = body.indexOf('if (AEAT_TPV_FISCAL_WRITES_ENABLED !== true)');
    const secretRead = body.indexOf("config = await getFiscalIssuerConfig");
    const ledgerWrite = body.indexOf("const result = await appendAeatFiscalRecordFromBuilder");
    assert.ok(gate >= 0 && secretRead > gate && ledgerWrite > gate);
    assert.match(body, /return deferred\("AEAT_TPV_FISCAL_WRITES_DISABLED", traceId\)/);
});

test("AEAT TPV writer uses the elevated secrets reader and defers unavailable configuration", async () => {
    const source = await readFile(sourceUrl, "utf8");
    assert.match(source, /getFiscalIssuerConfig\(traceId\)/);
    assert.match(source, /AEAT_FISCAL_CONFIG_UNAVAILABLE/);
    assert.doesNotMatch(source, /CONFIG_SISTEMA_FISCAL|MapaStaff|getItem\(/);
});

test("AEAT TPV writer records an auditable missing-issuer skip without blocking the sale", async () => {
    const source = await readFile(sourceUrl, "utf8");
    assert.match(source, /SKIPPED_MISSING_ISSUER_CONFIG/);
    assert.match(source, /AEAT TPV fiscal emission skipped: issuer configuration unavailable/);
    assert.match(source, /buildVerifactuQrUrl/);
    assert.match(source, /mode: "PREVERIFACTU"/);
    assert.match(source, /snapshot: \{ \.\.\.mapped\.snapshot, qrPayload \}/);
    assert.doesNotMatch(source, /B[0-9]{8}/);
});

test("AEAT TPV writer defers zero-rate tax mapping and partial outbox failure", async () => {
    const source = await readFile(sourceUrl, "utf8");
    assert.match(source, /if \(mapped\.status !== "READY"\)/);
    assert.match(source, /mapped\.code \|\| "AEAT_TPV_SNAPSHOT_NOT_READY"/);
    assert.match(source, /result\?\.code === "AEAT_OUTBOX_ENQUEUE_PENDING"/);
    assert.match(source, /status: "PENDING_OUTBOX"/);
});

test("AEAT TPV writer is isolated from MovimientosCaja and cannot send to AEAT", async () => {
    const source = await readFile(sourceUrl, "utf8");
    assert.doesNotMatch(source, /MovimientosCaja|wix\.request|fetch\(/);
    assert.match(source, /environment: "TEST_EXTERNAL"/);
    assert.match(source, /appendAeatFiscalRecordFromBuilder/);
});

test("unexpected AEAT writer failures are logged with traceId and do not expose raw error messages", async () => {
    const source = await readFile(sourceUrl, "utf8");
    assert.match(source, /logger\.error\("AEAT TPV emission deferred"/);
    assert.match(source, /traceId,[\s\S]*?transactionId: id,[\s\S]*?errorCode/);
    assert.doesNotMatch(source, /error\?\.message/);
});

test("AEAT gateway worker, submit, refresh and consultation paths all retain the local outbox when external delivery is disabled", async () => {
    const [bridge, config] = await Promise.all([
        readFile(gatewayUrl, "utf8"),
        readFile(configUrl, "utf8"),
    ]);
    assert.match(config, /AEAT_EXTERNAL_COMMUNICATIONS_ENABLED: false/);
    assert.match(config, /PRODUCTION_APPROVED: false/);
    assert.match(bridge, /function assertAeatExternalCommunicationsEnabled\(\)[\s\S]*?AEAT_EXTERNAL_COMMUNICATIONS_ENABLED !== true[\s\S]*?AEAT_ENVIRONMENT_CONFIG\.AEAT_EXTERNAL_COMMUNICATIONS_ENABLED !== true[\s\S]*?PRODUCTION_APPROVED !== true/);
    assert.equal((bridge.match(/await fetch\(/g) || []).length, 1);
    assert.ok((bridge.match(/assertAeatExternalCommunicationsEnabled\(\);/g) || []).length >= 6);
    for (const name of [
        "submitAeatFiscalRecordInternal",
        "refreshAeatFiscalDeliveryInternal",
        "requestAeatConsultaInternal",
        "refreshAeatConsultaInternal",
        "syncAeatFiscalGatewayInternal",
    ]) {
        const start = bridge.indexOf("export async function " + name);
        assert.ok(start >= 0, name + " exists");
        const body = bridge.slice(start, start + 1400);
        assert.match(body, /assertAeatExternalCommunicationsEnabled\(\);/, name + " is fail-closed");
    }
});

test("TPV V1 success envelope records AEAT degradation as metadata, not as a payment prerequisite", async () => {
    const source = await readFile(salesUrl, "utf8");
    const start = source.indexOf("async function saleSuccessEnvelope");
    const end = source.indexOf("\n}", start);
    const body = source.slice(start, end);
    assert.match(body, /await appendAeatFiscalRecordForTpvSale\(record, traceId\)/);
    assert.match(body, /aeatStatus: aeatResult\.status/);
    assert.match(body, /aeatResult,/);
    assert.doesNotMatch(body, /if \(aeatResult|throw.*aeatResult|aeatResult\.status.*throw/);
});
