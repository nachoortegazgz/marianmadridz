import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const source = readFileSync(join(root, "src/backend/migrations/seedFiscalSystemConfig.web.js"), "utf8");

test("fiscal config seeder exposes admin WebMethods and uses canonical DAL", () => {
    assert.match(source, /import \{ webMethod, Permissions \} from "wix-web-module"/);
    assert.match(source, /export const upsertFiscalSystemConfig = webMethod\(\s*Permissions\.Admin/);
    assert.match(source, /export const getFiscalSystemConfig = webMethod\(\s*Permissions\.Admin/);
    assert.match(source, /dalQuery\(MAPA_STAFF\)[\s\S]*?\.consistent\(\)/);
    assert.match(source, /await dalInsert\(MAPA_STAFF, record\)/);
    assert.match(source, /await dalUpdate\(MAPA_STAFF, record\)/);
    assert.match(source, /isValidNifOrEuVat\(normalizedTaxId\)/);
    assert.doesNotMatch(source, /SYNTHETIC_TEST_ES|SYNTHETIC_TAX_ID/);
    assert.doesNotMatch(source, /wixData\.(insert|update|save)/);
});

test("fiscal config seeder cannot enable fiscal writers", () => {
    assert.match(source, /const CONFIG_ID = "CONFIG_SISTEMA_FISCAL"/);
    assert.match(source, /_id: CONFIG_ID/);
    assert.doesNotMatch(source, /LEDGER_WRITES_ENABLED\s*=\s*true/);
    assert.doesNotMatch(source, /ACCOUNTING_LEDGER_WRITES_ENABLED\s*=\s*true/);
});
