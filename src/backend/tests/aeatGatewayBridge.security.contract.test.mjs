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
