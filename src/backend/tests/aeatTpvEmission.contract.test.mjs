import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sourceUrl = new URL("../aeatTpvEmission.js", import.meta.url);
const configUrl = new URL("../internalConfig.js", import.meta.url);

test("AEAT TPV fiscal ledger/outbox writer is disabled before any configuration read or write", async () => {
    const [source, config] = await Promise.all([
        readFile(sourceUrl, "utf8"),
        readFile(configUrl, "utf8"),
    ]);
    assert.match(config, /AEAT_TPV_FISCAL_WRITES_ENABLED = false/);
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
    assert.match(source, /getItem\([\s\S]*?BUSINESS_COLLECTIONS\.MAPA_STAFF[\s\S]*?CONFIG_SISTEMA_FISCAL/);
    assert.match(source, /catch \(error\) \{\s*return deferred\("AEAT_FISCAL_CONFIG_COLLECTION_UNAVAILABLE"/);
    assert.match(source, /if \(!config\) return deferred\("AEAT_FISCAL_CONFIG_MISSING_OR_INCOMPLETE"/);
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
