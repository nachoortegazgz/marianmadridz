import test from "node:test";
import assert from "node:assert/strict";
import { createFiscalIssuerConfigReader } from "../secretAccess.js";
import { __test__ as eventLogTest } from "../eventLog.js";

const validConfig = {
    nifEmisor: "B12345674",
    razonSocial: "MARIAN MADRID SL",
    domicilioFiscal: "Zaragoza, España",
    softwareName: "MarianMadridSIF",
    softwareVersion: "1.0.0",
    softwareId: "MM",
    installationNumber: "0001",
    verifactuOnlyUse: false,
    multiTaxpayerUse: false,
    multipleTaxpayersIndicator: false,
    fechaInicioVerifactu: "2027-01-01",
    series: { F1: "F1", F2: "F2" },
};

test("FISCAL-SECRETS-01 reads and normalizes issuer plus SIF config from Wix Secrets Manager", async () => {
    const calls = [];
    const read = createFiscalIssuerConfigReader({ readSecret: async (name) => {
        calls.push(name);
        return JSON.stringify(validConfig);
    }});
    const result = await read("trace-fiscal-01");
    assert.deepEqual(calls, ["MM_FISCAL_ISSUER_CONFIG"]);
    assert.equal(result.issuer.source, "WIX_SECRETS_MANAGER");
    assert.equal(result.issuer.taxId, validConfig.nifEmisor);
    assert.equal(result.issuer.legalName, validConfig.razonSocial);
    assert.equal(result.sifConfig.sistemaInformaticoNombre, validConfig.softwareName);
    assert.equal(result.sifConfig.idSistemaInformatico, "MM");
    assert.deepEqual(result.series, { F1: "F1", F2: "F2" });
});


test("FISCAL-SECRETS-04 preserves multiTaxpayerUse and maps it to the AEAT S/N contract", async () => {
    for (const [enabled, expected] of [[true, "S"], [false, "N"]]) {
        const read = createFiscalIssuerConfigReader({
            readSecret: async () => JSON.stringify({
                ...validConfig,
                multiTaxpayerUse: enabled,
            }),
        });
        const result = await read(`trace-multi-taxpayer-${expected}`);
        assert.equal(result.sifConfig.tipoUsoPosibleMultiOT, enabled);

        const systemInfo = eventLogTest.buildFiscalSystemConfig(result.sifConfig);
        assert.equal(systemInfo.tipoUsoPosibleMultiOT, expected);
    }
});

test("FISCAL-SECRETS-05 maps multipleTaxpayersIndicator to the AEAT S/N contract", async () => {
    for (const [enabled, expected] of [[true, "S"], [false, "N"]]) {
        const read = createFiscalIssuerConfigReader({
            readSecret: async () => JSON.stringify({
                ...validConfig,
                multipleTaxpayersIndicator: enabled,
            }),
        });
        const result = await read(`trace-multiple-ots-${expected}`);
        assert.equal(result.sifConfig.indicadorMultiplesOT, enabled);

        const systemInfo = eventLogTest.buildFiscalSystemConfig(result.sifConfig);
        assert.equal(systemInfo.indicadorMultiplesOT, expected);
    }
});

test("FISCAL-SECRETS-02 fails closed on missing, malformed and incomplete secrets", async () => {
    const missing = createFiscalIssuerConfigReader({ readSecret: async () => { throw new Error("not found"); } });
    await assert.rejects(missing("trace-missing"), { code: "FISCAL_ISSUER_SECRET_UNAVAILABLE" });
    const malformed = createFiscalIssuerConfigReader({ readSecret: async () => "{" });
    await assert.rejects(malformed("trace-json"), { code: "FISCAL_ISSUER_SECRET_JSON_INVALID" });
    const incomplete = createFiscalIssuerConfigReader({ readSecret: async () => JSON.stringify({ ...validConfig, series: { F1: "F1" } }) });
    await assert.rejects(incomplete("trace-incomplete"), { code: "FISCAL_ISSUER_CONFIG_SERIES_INVALID" });
});

test("FISCAL-SECRETS-03 uses a short bounded cache and refreshes after expiry", async () => {
    let clock = 1000;
    let calls = 0;
    const read = createFiscalIssuerConfigReader({
        now: () => clock,
        ttlMs: 1000,
        readSecret: async () => { calls += 1; return JSON.stringify(validConfig); },
    });
    await read("one");
    await read("two");
    assert.equal(calls, 1);
    clock = 2001;
    await read("three");
    assert.equal(calls, 2);
});
