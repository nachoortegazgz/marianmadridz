import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { createAeatTpvEmissionService } from "../aeatTpvEmission.js";
import { appendAeatFiscalRecordFromBuilder } from "../aeatFiscalLedger.js";
import { wixDataMock } from "./loader.mjs";

const sourceUrl = new URL("../aeatTpvEmission.js", import.meta.url);
const configUrl = new URL("../internalConfig.js", import.meta.url);
const gatewayUrl = new URL("../aeatGatewayBridge.js", import.meta.url);
const salesUrl = new URL("../tpv/tpvVentas.web.js", import.meta.url);

test("AEAT TPV fiscal ledger/outbox writer is fail-closed for MVP", async () => {
    const [source, config] = await Promise.all([
        readFile(sourceUrl, "utf8"),
        readFile(configUrl, "utf8"),
    ]);
    assert.match(config, /AEAT_TPV_FISCAL_WRITES_ENABLED: false/);
    assert.match(config, /ENVIRONMENT_MODE: "TEST_EXTERNAL"/);
    assert.match(config, /PRODUCTION_APPROVED: false/);
    assert.match(config, /AEAT_EXTERNAL_COMMUNICATIONS_ENABLED: false/);
    const start = source.indexOf("return async function appendAeatFiscalRecordForTpvSale");
    assert.ok(start >= 0);
    const body = source.slice(start);
    const gate = body.indexOf('if (fiscalWritesEnabled !== true)');
    const secretRead = body.indexOf("config = await readIssuerConfig");
    const ledgerWrite = body.indexOf("const result = await appendFiscalRecord");
    assert.ok(gate >= 0 && secretRead > gate && ledgerWrite > gate);
    assert.match(body, /return deferred\("AEAT_TPV_FISCAL_WRITES_DISABLED", traceId\)/);
});

test("AEAT TPV writer uses the elevated secrets reader and defers unavailable configuration", async () => {
    const source = await readFile(sourceUrl, "utf8");
    assert.match(source, /readIssuerConfig = getFiscalIssuerConfig/);
    assert.match(source, /readIssuerConfig\(traceId\)/);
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

test("AEAT TPV TEST_EXTERNAL emission persists real ledger XML and exports it for the pinned official XSD validator", async () => {
    wixDataMock._reset();
    const issuer = {
        source: "WIX_SECRETS_MANAGER", taxId: "12345678Z",
        legalName: "EMISOR QA VALIDO", domicilioFiscal: "Zaragoza, España",
    };
    const sifConfig = {
        source: "WIX_SECRETS_MANAGER", taxId: issuer.taxId, legalName: issuer.legalName,
        sistemaInformaticoNombre: "MarianMadridSIF", idSistemaInformatico: "MM",
        verifactuVersion: "1.0.0", numeroInstalacion: "QA-0001",
        tipoUsoPosibleSoloVerifactu: false, tipoUsoPosibleMultiOT: false,
        indicadorMultiplesOT: false, fechaInicioVerifactu: "2027-01-01",
    };
    const service = createAeatTpvEmissionService({
        fiscalWritesEnabled: true,
        readIssuerConfig: async () => ({ issuer, sifConfig }),
        appendFiscalRecord: appendAeatFiscalRecordFromBuilder,
        now: () => new Date("2027-01-02T10:00:00.000Z"),
    });
    const saleRecord = {
        _id: "PRUEBA-AEAT-TPV-20270102-0001",
        status: "CONFIRMADA", orderPaymentStatus: "PAID",
        requiresReconciliation: false, confirmedAt: "2027-01-02T09:00:00.000Z",
        totalVentaMinor: 12100, totalVenta: 121,
        paymentSelection: [{
            confirmed: true, ledgerMovementId: "PRUEBA-TPV-PAYMENT-0001",
            paymentIntentId: "PRUEBA-TPV-INTENT-0001", amountMinor: 12100,
        }],
        lineas: [{
            _id: "PRUEBA-TPV-LINE-0001", concepto: "Servicio peluquería QA",
            subtotalNeto: 100, impuestosImporte: 21,
            desgloseImpuestos: [{ rate: 0.21, taxableAmount: 100, taxAmount: 21 }],
        }],
    };
    const result = await service(saleRecord, "PRUEBA-AEAT-XSD-BRIDGE-20270102");
    assert.equal(result.status, "APPENDED_TEST_EXTERNAL", JSON.stringify(result));
    assert.equal(result.ledgerPersisted, true);
    assert.equal(result.outboxPersisted, true);
    const ledger = wixDataMock._store.get("AeatFiscalLedger") || [];
    const outbox = wixDataMock._store.get("AeatFiscalOutbox") || [];
    assert.equal(ledger.length, 1);
    assert.equal(outbox.length, 1);
    assert.equal(ledger[0].environment, "TEST_EXTERNAL");
    assert.match(ledger[0].payloadXml, /^<sf:RegistroAlta xmlns:sf=/);
    assert.equal(ledger[0].snapshot.qrPayload.mode, "PREVERIFACTU");
    assert.equal(ledger[0].snapshot.qrPayload.environment, "TEST_EXTERNAL");
    assert.equal(outbox[0].deliveryStatus, "PENDING");
    assert.equal(outbox[0].deliveryAttempts, 0);
    assert.equal(outbox[0].consultationStatus, "NOT_REQUESTED");
    assert.equal(wixDataMock._calls.some((call) => call.op === "fetch"), false);
    const outputPath = process.env.AEAT_TPV_XSD_BRIDGE_XML_PATH;
    if (outputPath) await writeFile(outputPath, ledger[0].payloadXml, { encoding: "utf8", mode: 0o600 });
});
