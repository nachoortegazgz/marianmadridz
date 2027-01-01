import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const read = (path) => readFile(resolve(root, path), "utf8");

test("AEAT gateway WebMethods require Wix Admin and the application admin guard", async () => {
    const source = await read("src/backend/aeatGatewayBridge.web.js");
    assert.ok(source.includes('import { requireAdmin } from "backend/security"'));

    for (const name of [
        "submitAeatFiscalRecord",
        "refreshAeatFiscalDelivery",
        "requestAeatConsulta",
        "refreshAeatConsulta",
    ]) {
        const start = source.indexOf(`export const ${name} = webMethod(`);
        const end = source.indexOf("\n);", start);
        assert.ok(start >= 0 && end > start, name + " WebMethod exists");
        const block = source.slice(start, end);
        assert.ok(block.includes("Permissions.Admin"), name + " must require Wix Admin");
        assert.ok(block.includes("await requireAdmin(options?.traceId || null)"), name + " must enforce application admin");
        assert.ok(!block.includes("Permissions.Anyone"), name + " must not be public");
    }
});

// This contract guards the public authorization boundary; the system cron stays internal.

test("AEAT outbound gateway bridge is fail-closed before CMS access or HTTP", async () => {
    const config = await read("src/backend/internalConfig.js");
    const bridge = await read("src/backend/aeatGatewayBridge.js");
    assert.match(config, /AEAT_EXTERNAL_COMMUNICATIONS_ENABLED: false/);
    assert.match(bridge, /function assertAeatExternalCommunicationsEnabled\(\)/);
    assert.match(config, /PRODUCTION_APPROVED: false/);
    assert.match(bridge, /async function gatewayRequest\([\s\S]*?assertAeatExternalCommunicationsEnabled\(\);[\s\S]*?await fetch\(/);
    for (const name of [
        "submitAeatFiscalRecordInternal",
        "refreshAeatFiscalDeliveryInternal",
        "requestAeatConsultaInternal",
        "refreshAeatConsultaInternal",
        "syncAeatFiscalGatewayInternal",
    ]) {
        const start = bridge.indexOf(`export async function ${name}(`);
        const next = bridge.indexOf("\nexport async function ", start + 1);
        const block = bridge.slice(start, next < 0 ? undefined : next);
        assert.ok(block.indexOf("assertAeatExternalCommunicationsEnabled();") >= 0, name + " must stop before side effects");
    }
});


test("AEAT gateway accepts only HTTPS hosts on the approved managed-provider suffixes", async () => {
    const bridge = await read("src/backend/aeatGatewayBridge.js");
    const secrets = await read("src/backend/mmSecrets.js");
    assert.match(bridge, /GATEWAY_HOST_SUFFIXES = Object\.freeze\(\["\.onrender\.com", "\.up\.railway\.app"\]\)/);
    assert.match(bridge, /GATEWAY_HOST_SUFFIXES\.some\(\(suffix\) =>[\s\S]*?parsed\.hostname\.endsWith\(suffix\)/);
    assert.match(bridge, /getSecretValue\(SECRETS\.AEAT_GATEWAY_URL\)/);
    assert.match(bridge, /getSecretValue\(SECRETS\.AEAT_GATEWAY_HMAC_SECRET\)/);
    assert.match(secrets, /AEAT_GATEWAY_URL: "MM_AEAT_GATEWAY_URL"/);
    assert.match(secrets, /AEAT_GATEWAY_HMAC_SECRET: "MM_AEAT_GATEWAY_HMAC_SECRET"/);
});
