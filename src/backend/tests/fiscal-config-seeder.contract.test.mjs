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
    assert.match(source, /export const upsertFiscalSystemConfig = webMethod\(\s*Permissions\.SiteMember/);
    assert.match(source, /export const getFiscalSystemConfig = webMethod\(\s*Permissions\.SiteMember/);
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

test("fiscal config seeder validates and persists the optional SIF payload", () => {
    assert.ok(source.includes("async (taxId, legalName, traceId, productionActivationAt, sifConfig)"));
    assert.ok(source.includes("function _normalizeSifConfig(sifConfig, traceId)"));
    for (const field of [
        "sistemaInformaticoNombre",
        "idSistemaInformatico",
        "verifactuVersion",
        "numeroInstalacion",
        "tipoUsoPosibleSoloVerifactu",
        "tipoUsoPosibleMultiOT",
        "indicadorMultiplesOT",
        "fechaInicioVerifactu",
    ]) {
        assert.ok(source.includes('"' + field + '"'), "missing SIF field " + field);
    }
    assert.ok(source.includes("FISCAL_SIF_CONFIG_FIELDS_INVALID"));
    assert.match(source, /idSistemaInformatico.*?\^\[A-Z0-9\]\{2\}\$/s);
    assert.ok(source.includes("FISCAL_SIF_SOFTWARE_ID_INVALID"));
    assert.ok(source.includes("FISCAL_SIF_CONFIG_FIELD_INVALID"));
    assert.ok(source.includes("FISCAL_SIF_CONFIG_DATE_INVALID"));
    assert.ok(source.includes('["S", "SI", "TRUE", "1"].includes(token)'));
    assert.ok(source.includes('["N", "NO", "FALSE", "0"].includes(token)'));
    assert.ok(source.includes("Object.assign(record, sifConfig)"));
    assert.ok(source.includes("SIF_CONFIG_FIELDS.every"));
    assert.ok(source.includes("if (sifConfig === undefined || sifConfig === null) return null"));
});
